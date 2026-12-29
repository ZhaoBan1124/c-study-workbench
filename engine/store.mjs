import {table,capture,replaceTables,plain,requireData,isRow,isText,validateTables,profileSession} from './companion.mjs';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,lstatSync,readdirSync,rmdirSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
import {check, text, parseItem, parseLibrary, newScratch, grade, theory, coding, shuffle} from './library.mjs';

const stringify = JSON.stringify;
const parse = JSON.parse;
const summary = ({id,kind,group,title})=>({id,kind,group,title});
const fresh = q=>({source:q?.kind==='lesson'?q.example:'',input:q?.kind==='lesson'?q.input:'',
  notes:'',answers:[],star:false,status:'new'});
const byId=(rows)=>Object.fromEntries(rows.map(row=>[row.item,parse(row.body)]));
const defaults={language:'en',theme:'system',accent:'blue',zoom:100,window:'auto',hz:0,smooth:true,assist:0,wrap:true,grading:'instant'};
// One local collection per file. A repeated question can belong to multiple
// collections without duplicating its answers or study history.
function makeCatalog(db,schema){
  db.exec(`CREATE TABLE IF NOT EXISTS ${schema}.bank_catalog(
     seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,filename TEXT NOT NULL,created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS ${schema}.bank_members(
     bank TEXT NOT NULL,item TEXT NOT NULL,PRIMARY KEY(bank,item));
    CREATE INDEX IF NOT EXISTS ${schema}.bank_item ON bank_members(item)`);
}
function recordBank(db,schema,name,ids,id=randomUUID(),created=Date.now()){
  const filename=typeof name==='string'?name.split(/[/\\]/).pop().replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,255):'';
  const members=schema+'.bank_members';
  const keys=[...new Set(ids)];
  if(!keys.length)return;
  // Same filename and exactly the same items is a retry or an enrichment.
  // Files with only some shared items remain independently removable.
  if(created&&db.prepare(`SELECT 1 FROM ${schema}.bank_catalog b
      WHERE filename=? AND created>0 AND (SELECT count(*) FROM ${members} WHERE bank=b.id)=?
      AND NOT EXISTS(SELECT item FROM ${members} WHERE bank=b.id EXCEPT SELECT value FROM json_each(?))
      LIMIT 1`).get(filename,keys.length,JSON.stringify(keys)))return;
  db.prepare(`INSERT INTO ${schema}.bank_catalog(id,filename,created) VALUES(?,?,?)`).run(id,filename,created);
  const add=db.prepare(`INSERT INTO ${members}(bank,item) VALUES(?,?)`);
  for(const key of keys)add.run(id,key);
}
function seedCatalog(db,schema,raw){
  makeCatalog(db,schema);
  const missing=db.prepare(`SELECT * FROM (${raw}) q WHERE NOT EXISTS(
      SELECT 1 FROM ${schema}.bank_members m WHERE m.item=q.item)`).all();
  if(!missing.length)return;
  // 2.9.2 kept a batch key but no filename. For older data only the
  // original groups are recoverable. Never guess a file name or date.
  const buckets=new Map();
  for(const r of missing){
    const key=r.batch&&r.batch!=='previous'?'batch:'+r.batch:'group:'+JSON.parse(r.body).group;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(r.item);
  }
  db.exec('BEGIN IMMEDIATE');
  try{
    for(const keys of buckets.values())recordBank(db,schema,'',keys,randomUUID(),0);
    db.exec('COMMIT');
  }catch(err){db.exec('ROLLBACK');throw err}
}
function listBanks(db,schema,active){
  const sets=new Map(db.prepare(`SELECT id,seq,filename,created FROM ${schema}.bank_catalog
    ORDER BY seq DESC`).all().map(row=>[row.id,{...row,items:[],shared:0,inUse:false}]));
  const current=new Set(active);
  for(const {bank,item,shared} of db.prepare(`SELECT bank,item,EXISTS(
      SELECT 1 FROM ${schema}.bank_members n WHERE n.item=m.item AND n.bank<>m.bank) AS shared
      FROM ${schema}.bank_members m ORDER BY m.rowid`).all()){
    const group=sets.get(bank);
    group.items.push(item);
    if(shared)group.shared++;
    else if(current.has(item))group.inUse=true;
  }
  return [...sets.values()];
}
function deleteBankRows(db,schema,request,active,remove){
  const {id,confirmed,exclusive}=request||{};
  check(confirmed===true&&typeof id==='string'&&id.length===36&&Number.isSafeInteger(exclusive)&&exclusive>=0,'Confirm which library to delete first.');
  const entry=db.prepare(`SELECT id FROM ${schema}.bank_catalog WHERE id=?`).get(id);
  check(entry,'Library not found. Reopen Manage libraries.');
  const unique=db.prepare(`SELECT item FROM ${schema}.bank_members m WHERE bank=?
    AND NOT EXISTS(SELECT 1 FROM ${schema}.bank_members n WHERE n.item=m.item AND n.bank<>m.bank)`).all(id);
  const ids=new Set(unique.map(r=>r.item));
  check(ids.size===exclusive,'The library changed. Reopen Manage libraries and check the item count.');
  check(!active.some(item=>ids.has(item)),'An exam in progress uses this library. Submit it before deleting the library.');
  remove(ids);
  db.prepare(`DELETE FROM ${schema}.bank_members WHERE bank=?`).run(id);
  db.prepare(`DELETE FROM ${schema}.bank_catalog WHERE id=?`).run(id);
  return [...ids];
}
// Use rollback journals for the one operation spanning two database files.
// No progress or question writes are attempted if either journal is busy.
function editBankAndProgress(db,schema,fn){
  const mode=()=>db.prepare('PRAGMA main.journal_mode').get().journal_mode;
  const wal=mode()==='wal';
  try{
    if(wal)db.exec('PRAGMA main.journal_mode=DELETE');
    if(schema!=='main'){
      db.exec(`PRAGMA ${schema}.synchronous=FULL; PRAGMA ${schema}.secure_delete=ON`);
      const other=db.prepare(`PRAGMA ${schema}.journal_mode`).get().journal_mode;
      check(mode()==='delete'&&other==='delete','The library is in use. Try again shortly.');
    }
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value}
    catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
  }finally{
    // WAL is also selected at the next normal startup.
    if(wal){try{db.exec('PRAGMA main.journal_mode=WAL')}catch{}}
  }
}

export class Desk {
  constructor(folder,{skipAutomatic=false}={}){
    mkdirSync(folder,{recursive:true});
    this.libraryRoot=join(folder,'libraries');
    this.libraryDb=null;
    this.db=new DatabaseSync(join(folder,'workbench.sqlite3'));
    this.db.exec(`
      PRAGMA foreign_keys=ON;
      PRAGMA secure_delete=ON;
      PRAGMA busy_timeout=3000;
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS profile(
        id TEXT PRIMARY KEY, name TEXT NOT NULL, folded TEXT UNIQUE NOT NULL,
        salt BLOB NOT NULL, signature BLOB NOT NULL, prefs TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS local(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS removed_library(owner TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS draft(
        owner TEXT NOT NULL, item TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(owner,item)
      );
      CREATE TABLE IF NOT EXISTS event(
        id INTEGER PRIMARY KEY, owner TEXT NOT NULL, item TEXT NOT NULL, time INTEGER NOT NULL,
        kind TEXT NOT NULL, verdict TEXT NOT NULL, body TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS events ON event(owner,id);
      CREATE TABLE IF NOT EXISTS daily_lesson(owner TEXT NOT NULL,item TEXT NOT NULL,day TEXT NOT NULL,time INTEGER NOT NULL,PRIMARY KEY(owner,item,day));
      CREATE INDEX IF NOT EXISTS event_day ON event(owner,time);
      CREATE TABLE IF NOT EXISTS exam(owner TEXT PRIMARY KEY, body TEXT NOT NULL);
      PRAGMA user_version=2;`);
    this.legacy=!!this.one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library'");
    for(const row of this.many('SELECT owner FROM removed_library'))this.finishRemoval(row.owner);
    // A pre-upgrade library is split one owner at a time. If a folder is
    // locked, leave its original rows intact and retry when the owner signs in.
    if(this.legacy){
      for(const {owner} of this.many('SELECT DISTINCT owner FROM library JOIN profile ON profile.id=library.owner')){
        try{this.openLibrary(owner).close()}catch{}
      }
      if(!this.one('SELECT 1 FROM library LIMIT 1')){
        this.db.exec('DROP TABLE library');
        this.legacy=false;
        try{this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')}catch{}
      }
    }
    this.attempts=0; this.nextTry=0;
    this.owner=skipAutomatic?null:this.setting('automatic')||null;
    if(this.owner&&!this.one('SELECT id FROM profile WHERE id=?',this.owner)) this.owner=null;
    if(this.owner){
      try{this.libraryDb=this.openLibrary(this.owner)}
      catch{this.owner=null;this.setting('automatic','')}
    }
    this.session=randomUUID();
  }
  close(){this.libraryDb?.close();this.libraryDb=null;this.db.close()}
  libraryLocation(owner,create=false){
    const error='Unable to open the library for this profile. Check the library folder and try again.';
    check(typeof owner==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(owner),error);
    const folder=join(this.libraryRoot,owner);
    for(const dir of [this.libraryRoot,folder]){
      if(create)mkdirSync(dir,{recursive:true});
      const info=lstatSync(dir,{throwIfNoEntry:false});
      if(!info)return null;
      check(info.isDirectory()&&!info.isSymbolicLink(),error);
    }
    const file=join(folder,'library.sqlite3');
    for(const suffix of ['','-shm','-wal','-journal']){
      const stat=lstatSync(file+suffix,{throwIfNoEntry:false});
      check(!stat||(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1),error);
    }
    return {folder,file};
  }
  openLibrary(owner){
    const {file}=this.libraryLocation(owner,true);
    const lib=new DatabaseSync(file);
    try{
      lib.exec(`PRAGMA synchronous=FULL;
        PRAGMA secure_delete=ON;
        PRAGMA busy_timeout=3000;
        CREATE TABLE IF NOT EXISTS identity(owner TEXT PRIMARY KEY);
        CREATE TABLE IF NOT EXISTS library(item TEXT PRIMARY KEY,body TEXT NOT NULL,batch TEXT NOT NULL);`);
      if(!lib.prepare('SELECT owner FROM identity').get())lib.prepare('INSERT INTO identity VALUES(?)').run(owner);
      check(lib.prepare('SELECT owner FROM identity').get().owner===owner,'This library belongs to a different profile.');
      if(this.legacy){
        const old=this.many('SELECT item,body FROM library WHERE owner=? ORDER BY rowid',owner);
        if(old.length){
          const add=lib.prepare("INSERT OR IGNORE INTO library VALUES(?,?,'previous')");
          const get=lib.prepare('SELECT body FROM library WHERE item=?');
          lib.exec('BEGIN IMMEDIATE');
          for(const row of old)add.run(row.item,row.body);
          lib.exec('COMMIT');
          // Only retire records after the dedicated file has committed and
          // all originals have been verified. Interrupted retries are safe.
          check(old.every(row=>get.get(row.item)?.body===row.body),'The original library is still safe. Check the copied questions and try again.');
          const move=()=>{
            const rows=this.many('SELECT item,body FROM library WHERE owner=? ORDER BY rowid',owner);
            check(rows.length===old.length&&rows.every((q,i)=>q.item===old[i].item&&q.body===old[i].body),
              'The original library is still safe. Check the copied questions and try again.');
            this.write('DELETE FROM library WHERE owner=?',owner);
          };
          if(this.db.isTransaction)move();else this.transaction(move);
        }
      }
      seedCatalog(lib,'main','SELECT item,body,batch FROM library ORDER BY rowid');
      return lib;
    }catch(err){
      if(lib.isTransaction)lib.exec('ROLLBACK');
      lib.close();
      throw err;
    }
  }
  checkRemoval(owner){
    const data=this.libraryLocation(owner);
    if(!data)return null;
    const files=readdirSync(data.folder,{withFileTypes:true});
    check(files.every(f=>f.isFile()&&!f.isSymbolicLink()&&/^library\.sqlite3(?:-wal|-shm|-journal)?$/.test(f.name)),
      'Unexpected files in this library folder. Move them elsewhere before deleting the account.');
    return {folder:data.folder,files:files.map(f=>join(data.folder,f.name))};
  }
  finishRemoval(owner){
    try{
      if(this.one('SELECT 1 FROM profile WHERE id=?',owner))return false;
      const data=this.checkRemoval(owner);
      if(data){
        for(const file of data.files)unlinkSync(file);
        rmdirSync(data.folder);
      }
      this.write('DELETE FROM removed_library WHERE owner=?',owner);
      return true;
    }catch{return false}
  }
  one(sql,...args){return this.db.prepare(sql).get(...args)}
  many(sql,...args){return this.db.prepare(sql).all(...args)}
  write(sql,...args){return this.db.prepare(sql).run(...args)}
  setting(key,value){
    if(value===undefined)return this.one('SELECT value FROM local WHERE key=?',key)?.value;
    this.write('INSERT OR REPLACE INTO local VALUES(?,?)',key,value);
  }
  transaction(fn){
    this.db.exec('BEGIN IMMEDIATE');
    try{const value=fn();this.db.exec('COMMIT');return value}
    catch(error){this.db.exec('ROLLBACK');throw error}
  }
  sign({name,password,create,automatic,language}){
    check(!this.owner,'Sign out before changing profiles.');
    check(Date.now()>=this.nextTry,'Please wait a few seconds before trying again.');
    const clean=text(name,80,true).trim().normalize('NFC');
    const folded=clean.normalize('NFKC').toLowerCase();
    check(!/[\p{C}]/u.test(clean)&&Array.from(clean).length<=32,'Use a name of up to 32 characters.');
    check(typeof password==='string'&&password.length>=8&&password.length<=128,'Use 8 to 128 characters for your password.');
    const row=this.one('SELECT * FROM profile WHERE folded=?',folded);
    const salt=row?.salt||randomBytes(16);
    const sig=scryptSync(password,salt,64);
    const id=row?.id||randomUUID();
    let lib;
    try{this.transaction(()=>{
      if(create===true){
        check(!row,'That name is already in use.');
        this.write('INSERT INTO profile VALUES(?,?,?,?,?,?)',id,clean,folded,salt,sig,stringify({...defaults,language:language==='zh'?'zh':'en'}));
      }else if(!row||!timingSafeEqual(sig,row.signature)){
        if(++this.attempts>=5)this.nextTry=Date.now()+5000;
        check(false,'Check your name and password.');
      }
      lib=this.openLibrary(id);
      this.setting('automatic',automatic===true?id:'');
      // The sign-in language is independent of the signed-in profile.
      if(language==='en'||language==='zh')this.setting('language',language);
    })}catch(err){
      lib?.close();
      if(create===true&&!row&&!this.one('SELECT 1 FROM profile WHERE id=?',id))this.finishRemoval(id);
      throw err;
    }
    this.libraryDb=lib;
    this.attempts=this.nextTry=0;
    this.owner=id;this.session=randomUUID();
    if(create===true)this.life.created();
    return this.home();
  }
  checkExam(removing,keep){
    const paper=this.currentExam();
    check(!this.grading&&(!paper||!paper.sealed&&paper.until>Date.now()),'Your exam is being submitted or graded. Please wait.');
    if(!paper)return;
    check(!removing,'Submit your unfinished exam before deleting this account.');
    check(keep===paper.key,'Your exam status changed. Check the exam before continuing.');
  }
  deleteCurrent(data){
    const owner=this.owner;
    check(owner,'Sign in first.');
    check(!this.grading,'Wait for grading to finish.');
    check(data?.confirmed===true&&Object.keys(data).every(k=>k==='current'||k==='confirmed'),'Confirm deletion of your current account.');
    check(Date.now()>=this.nextTry,'Please wait a few seconds before trying again.');
    const row=this.one('SELECT salt,signature FROM profile WHERE id=?',owner);
    const password=data.current;
    if(!row||typeof password!=='string'||password.length<8||password.length>128||
       !timingSafeEqual(scryptSync(password,row.salt,64),row.signature)){
      if(++this.attempts>=5)this.nextTry=Date.now()+5000;
      check(false,'Check your current password.');
    }
    this.checkExam(true);
    this.checkRemoval(owner);
    this.transaction(()=>{
      this.write('INSERT INTO removed_library VALUES(?)',owner);
      if(this.legacy)this.write('DELETE FROM library WHERE owner=?',owner);
      // These tables are shared by all local profiles. Never drop a table
      // or remove the database file when one account is deleted.
      for(const table of ['daily_lesson','event','exam','draft']){
        this.write('DELETE FROM '+table+' WHERE owner=?',owner);
      }
      this.write("DELETE FROM local WHERE key=?",'releaseState:'+owner);
      this.write("DELETE FROM local WHERE key='automatic' AND value=?",owner);
      check(this.write('DELETE FROM profile WHERE id=?',owner).changes===1,'Sign in first.');
    });
    this.libraryDb.close();this.libraryDb=null;
    this.owner=null;this.session=randomUUID();this.attempts=this.nextTry=0;
    try{this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')}catch{}
    return {...this.home(),deleted:true,cleanupPending:!this.finishRemoval(owner)};
  }
  signOut(keepExam){
    this.checkExam(false,keepExam);
    this.life.leave();this.setting('automatic','');this.libraryDb?.close();this.libraryDb=null;this.owner=null;this.session=randomUUID();
    return this.home();
  }
  preferences(prefs){
    check(this.owner,'Sign in first.');
    const current=this.one('SELECT prefs FROM profile WHERE id=?',this.owner);
    const saved=this.cleanPrefs({...parse(current.prefs),...prefs});
    this.write('UPDATE profile SET prefs=? WHERE id=?',stringify(saved),this.owner);
    return saved;
  }
  cleanPrefs(prefs){
    const p={...defaults,...prefs};
    const [width,height]=String(p.window).split('x').map(Number);
    check(['en','zh'].includes(p.language)&&['system','light','dark'].includes(p.theme)
      && ['blue','teal','violet','rose','amber','slate','sky','leaf'].includes(p.accent)
      && Number.isInteger(p.zoom)&&p.zoom>=65&&p.zoom<=175
      && (p.window==='auto'||p.window==='max'||(typeof p.window==='string'&&/^\d{3,4}x\d{3,4}$/.test(p.window)&&width>=800&&width<=7680&&height>=540&&height<=4320))
      && Number.isInteger(p.hz)&&(p.hz===0||p.hz>=30&&p.hz<=320)
      && typeof p.wrap==='boolean'&&['instant','set'].includes(p.grading)
      && typeof p.smooth==='boolean'&&[0,1,2].includes(p.assist),'Choose values from the settings panel.');
    return Object.fromEntries(Object.keys(defaults).map(k=>[k,p[k]]));
  }
  get life(){
    const key='releaseState:'+this.owner;
    return profileSession(()=>this.setting(key),text=>this.setting(key,text));
  }
  transferSpec(){
    const current={scoped:true};
    return {
      drafts:table('draft','item body','sj',current),
      history:table('event','item time kind verdict body','sissj',current),
      days:table('daily_lesson','item day time','ssi',current),
      papers:table('exam','body','j',current),
      items:table('imported.library','item body batch','sjs'),
      banks:table('imported.bank_catalog','seq id filename created','issi'),
      members:table('imported.bank_members','bank item','ss')
    };
  }
  withLibrary(work){
    const source=this.libraryLocation(this.owner);
    requireData(source&&this.owner&&this.libraryDb);
    this.write('ATTACH DATABASE ? AS imported',source.file);
    try{
      requireData(this.one('SELECT owner FROM imported.identity')?.owner===this.owner);
      return work();
    }finally{this.db.exec('DETACH DATABASE imported')}
  }
  snapshot(){
    const prefs=this.one('SELECT prefs FROM profile WHERE id=?',this.owner);
    return {prefs:parse(prefs.prefs),rows:this.withLibrary(()=>capture(this.db,this.transferSpec(),this.owner))};
  }
  validateSnapshot(data){
    requireData(isRow(data?.prefs));
    this.cleanPrefs(data.prefs);
    const r=data.rows;
    validateTables(this.transferSpec(),r);
    const ids=new Set(['@scratch']);
    for(const row of r.items){
      const q=plain(row[1]);
      requireData(isRow(q)&&q.id===row[0]&&!ids.has(q.id));
      for(const key of ['samples','tests'])if(Array.isArray(q[key])){
        for(const sample of q[key])delete sample.source;
      }
      const item=parseItem(q);
      requireData(item.id===row[0]);
      row[1]=stringify(item);ids.add(q.id);
    }
    for(const [id,body]of r.drafts)requireData(ids.has(id)&&isRow(plain(body)));
    for(const [,stamp,kind,,body]of r.history)requireData(stamp>=0&&kind.length<40&&isRow(plain(body)));
    requireData(r.papers.length<=1);
    if(r.papers.length){
      const e=plain(r.papers[0][0]);
      requireData(isRow(e)&&isText(e.key)&&!e.sealed&&Number.isSafeInteger(e.until)&&Array.isArray(e.ids)&&e.ids.length>0&&
        e.ids.every(id=>id!=='@scratch'&&ids.has(id))&&Array.isArray(e.answers)&&e.answers.length===e.ids.length&&Array.isArray(e.flags)&&e.flags.length===e.ids.length);
    }
    return {questions:r.items.length,libraries:r.banks.length,history:r.history.length,exams:r.history.filter(t=>t[2]==='exam').length+r.papers.length,active:!!r.papers.length};
  }
  restoreSnapshot(data){
    this.validateSnapshot(data);
    const prefs=this.cleanPrefs(data.prefs);
    this.withLibrary(()=>editBankAndProgress(this.db,'imported',()=>{
      requireData(this.write('UPDATE profile SET prefs=? WHERE id=?',stringify(prefs),this.owner).changes===1);
      replaceTables(this.db,this.transferSpec(),data.rows,this.owner);
      this.life.record({page:'home'});
      this.life.handled();this.life.seen();
    }));
  }
  libraryGroups(){
    check(this.owner&&this.libraryDb,'Sign in first.');
    return listBanks(this.libraryDb,'main',this.currentExam()?.ids||[]);
  }
  removeLibrary(request){
    check(this.owner&&this.libraryDb,'Sign in first.');
    check(!this.grading,'Stop the program or wait for grading to finish.');
    const source=this.libraryLocation(this.owner);
    check(source,'Library not found. Reopen Manage libraries.');
    this.write('ATTACH DATABASE ? AS imported',source.file);
    try{
      const removed=editBankAndProgress(this.db,'imported',()=>{
        check(this.one('SELECT owner FROM imported.identity')?.owner===this.owner,'This library belongs to a different profile.');
        return deleteBankRows(this.db,'imported',request,this.currentExam()?.ids||[],ids=>{
          if(!ids.size)return;
          const erase=this.db.prepare('DELETE FROM imported.library WHERE item=?');
          const related=['draft','event','daily_lesson'].map(table=>
            this.db.prepare('DELETE FROM '+table+' WHERE owner=? AND item=?'));
          for(const id of ids){
            check(erase.run(id).changes===1,'The library changed. Reopen Manage libraries and check the item count.');
            for(const statement of related)statement.run(this.owner,id);
          }
          // Keep scores and all other exam entries at their original positions.
          for(const row of this.many("SELECT id,body FROM event WHERE owner=? AND kind='exam'",this.owner)){
            const e=parse(row.body);
            if(!e.ids.some(id=>ids.has(id)))continue;
            for(const [i,id] of e.ids.entries())if(ids.has(id)){
              e.ids[i]=null;e.answers[i]=null;
              if(e.records?.[i])e.records[i]=null;
            }
            this.write('UPDATE event SET body=? WHERE id=? AND owner=?',stringify(e),row.id,this.owner);
          }
        });
      });
      return {removed};
    }finally{this.db.exec('DETACH DATABASE imported')}
  }
  import(data,filename=''){
    const lib=this.libraryDb;
    check(this.owner&&lib,'Sign in first.');
    const batch=parseLibrary(data),id=randomUUID();
    const find=lib.prepare('SELECT body FROM library WHERE item=?');
    const put=lib.prepare('INSERT INTO library VALUES(?,?,?)');
    const fill=lib.prepare('UPDATE library SET body=? WHERE item=?');
    let inserted=0,skipped=0,updated=0;
    lib.exec('BEGIN IMMEDIATE');
    try{
      for(const q of batch){
        const old=find.get(q.id);
        if(!old){put.run(q.id,stringify(q),id);inserted++;continue}
        const prior=parse(old.body);
        if(!prior.explanation?.trim())prior.explanation='';
        // Only add an explanation to a previously unexplained item. Never
        // overwrite answers, nonempty explanations or progress on a retry.
        check(stringify({...prior,explanation:q.explanation})===stringify(q)&&
          (!prior.explanation||!q.explanation||q.explanation===prior.explanation),
          'An ID belongs to a different item. Use a new ID for the changed item.');
        if(!prior.explanation&&q.explanation){fill.run(stringify(q),q.id);updated++}
        else skipped++;
      }
      recordBank(lib,'main',filename,batch.map(q=>q.id),id);
      lib.exec('COMMIT');
      return {inserted,skipped,...(updated?{updated}:{})};
    }catch(error){lib.exec('ROLLBACK');throw error}
  }
  list(){
    if(!this.owner||!this.libraryDb)return [];
    const drafts=new Map(this.many(`SELECT item,json_extract(body,'$.star') AS star,
      json_extract(body,'$.status') AS status,json_extract(body,'$.pending') AS pending
      FROM draft WHERE owner=?`,this.owner).map(r=>[r.item,r]));
    return this.libraryDb.prepare('SELECT item,body FROM library ORDER BY rowid').all().map(row=>{
      const {star,status,pending}=drafts.get(row.item)||{};
      const q=parse(row.body);
      return {...summary(q),star:!!star,status:status||'new',searchText:q.prompt.slice(0,2000),pending:!!pending};
    });
  }
  home(){
    const signed=!!this.owner;
    const base={signed,session:this.session,exists:!!this.one('SELECT 1 FROM profile LIMIT 1'),
      language:this.setting('language')||'en'};
    if(!signed)return base;
    const {name,prefs}=this.one('SELECT name,prefs FROM profile WHERE id=?',this.owner);
    const active=this.currentExam();
    return {...base,name,prefs:{...defaults,...parse(prefs)},items:this.list(),
      automatic:this.setting('automatic')===this.owner,
      exam:active?{key:active.key,count:active.ids.length,until:active.until,answered:active.answers.filter(a=>Array.isArray(a)?a.some(x=>String(x).trim()):a.trim()).length}:null,
      latest:this.many("SELECT id,time,verdict FROM event WHERE owner=? AND kind='exam' ORDER BY id DESC LIMIT 30",this.owner),
      stats:this.one(`SELECT count(*) attempts,coalesce(sum(verdict IN ('AC','PASS','DONE')),0) passed
        FROM event WHERE owner=? AND kind IN ('judge','quiz','lesson','exam-item')`,this.owner)};
  }
  item(id){
    if(id==='@scratch')return newScratch();
    const row=this.libraryDb?.prepare('SELECT body FROM library WHERE item=?').get(text(id,64,true));
    check(row,'This item is not in your library.');
    const item=parse(row.body);
    if(!item.explanation?.trim())item.explanation='';
    return item;
  }
  state(q){
    const row=this.one('SELECT body FROM draft WHERE owner=? AND item=?',this.owner,q.id);
    return row?parse(row.body):fresh(q);
  }
  save(q,state){
    this.write('INSERT OR REPLACE INTO draft VALUES(?,?,?)',this.owner,q.id,stringify(state));
  }
  edit(id,patch){
    const q=this.item(id), saved=this.state(q);
    if(patch.reset===true){
      saved.status='new';saved.answers=[];saved.pending=false;delete saved.lastGrade;
    }
    if(typeof patch.star==='boolean')saved.star=patch.star;
    for(const [key,size] of [['input',65536],['source',16384],['notes',32000]]){
      if(Object.hasOwn(patch,key))saved[key]=text(patch[key],size);
    }
    if(patch.answers!==undefined){
      grade(q,patch.answers);
      // Only edited fields are posted. A fresh try may reproduce the previous
      // answer before the debounce timer flushes the intermediate empty field.
      check(Array.isArray(patch.answers)&&
        (q.kind!=='boolean'||patch.answers.length<=1&&patch.answers.every(v=>typeof v==='boolean')));
      saved.pending=patch.answers.some(v=>String(v).trim());
      delete saved.lastGrade;
      saved.answers=patch.answers;
    }
    this.save(q,saved);return saved;
  }
  addEvent(item,kind,verdict,body){
    return Number(this.write('INSERT INTO event(owner,item,time,kind,verdict,body) VALUES (?,?,?,?,?,?)',
      this.owner,item,Date.now(),kind,verdict,stringify(body)).lastInsertRowid);
  }
  mark(q,kind,answer){
    const state=this.state(q);
    const lesson=q.kind==='lesson'&&kind==='lesson';
    const pass=lesson||grade(q,answer);
    const verdict=lesson?'DONE':pass?'PASS':'FAIL';
    state.status=pass?'passed':'wrong';
    if(!lesson&&kind==='quiz'){
      state.answers=answer;state.pending=false;state.lastGrade=verdict;
    }
    this.save(q,state);this.addEvent(q.id,kind,verdict,{answer});
    return verdict;
  }
  gradeSet(ids){
    check(Array.isArray(ids)&&ids.length<=2500&&new Set(ids).size===ids.length,'Invalid question selection.');
    return this.transaction(()=>{
      const results=[];
      for(const id of ids){
        const q=this.item(id);
        if(!theory.includes(q.kind))continue;
        const st=this.state(q),a=st.answers;
        if(!st.pending||!a?.length||q.kind==='fill'&&(a.length!==q.answers.length||a.some(x=>!x.trim())))continue;
        results.push({id,title:q.title,verdict:this.mark(q,'quiz',a)});
      }
      return results;
    });
  }
  visit(id){
    const q=this.item(id);
    check(q.kind==='lesson','Choose a lesson.');
    this.write("INSERT OR REPLACE INTO daily_lesson VALUES(?,?,date('now','localtime'),?)",this.owner,id,Date.now());
    return {ok:true};
  }
  activity(){
    const recent="time >= CAST(strftime('%s','now','localtime','start of day','-6 days','utc') AS INTEGER)*1000";
    const visits=this.many('SELECT day,time,item FROM daily_lesson WHERE owner=? AND '+recent,this.owner);
    const events=this.many("SELECT id,item,time,kind,verdict,date(time/1000,'unixepoch','localtime') day FROM event WHERE owner=? AND kind IN ('judge','quiz','lesson','exam-item') AND "+recent+" ORDER BY id DESC",this.owner);
    return {events,visits};
  }
  recordRun(q,mode,result,source,input){
    this.transaction(()=>{
      const state=this.state(q);
      if(mode==='judge'){
        state.status=result.verdict==='AC'?'passed':'wrong';
        this.save(q,state);
      }
      const {verdict,ms,passed,total,log}=result;
      this.addEvent(q.id,mode,verdict,{source,input,ms,passed,total,log:log.slice(0,8192),
        firstOutput:result.cases[0]?.stdout.slice(0,4096)||''});
    });
  }
  history(item='',before=Number.MAX_SAFE_INTEGER){
    check(Number.isSafeInteger(before),'Invalid history page.');
    const rows=this.many(`SELECT id,item,time,kind,verdict FROM event
       WHERE owner=? AND (?='' OR item=?) AND id<? ORDER BY id DESC LIMIT 51`,this.owner,item,item,before);
    return {rows:rows.slice(0,50),more:rows.length>50};
  }
  detail(id){
    const row=this.one('SELECT * FROM event WHERE owner=? AND id=?',this.owner,id);
    check(row,'No such record.');
    return {item:row.item,time:row.time,kind:row.kind,verdict:row.verdict,...parse(row.body)};
  }
  currentExam(){
    const value=this.one('SELECT body FROM exam WHERE owner=?',this.owner);
    return value?parse(value.body):null;
  }
  examView(e){
    const items=e.ids.map(id=>{
      const q=this.item(id);
      return {...summary(q),prompt:q.prompt,choices:q.choices,blanks:q.kind==='fill'?q.answers.length:0,
        ...(coding.includes(q.kind)?{driver:q.driver,samples:q.samples.map(({name,input,output})=>({name,input,output}))}:{})};
    });
    return {...e,items,now:Date.now()};
  }
  startExam({groups=[],types=[],minutes,count=20,includeTheory=true,includeCode=false,codeGroups=[],codeTypes=[],codeCount=2}){
    check(!this.currentExam(),'Finish the current exam first.');
    check(Number.isInteger(minutes)&&minutes>0&&minutes<=240,'Choose 1–100 questions and 1–240 minutes.');
    check(includeTheory===true||includeCode===true,'Select groups and question types.');
    const all=this.list();
    const draw=(groups,types,allowed,max,n)=>{
      check(Number.isInteger(n)&&n>0&&n<=max,'Choose a valid question count.');
      check(Array.isArray(groups)&&Array.isArray(types)&&types.every(k=>allowed.includes(k)),'Select groups and question types.');
      const pool=new Map(),seen=new Set();
      for(const q of shuffle(all.filter(q=>allowed.includes(q.kind)&&types.includes(q.kind)&&groups.includes(q.group)))){
        const item=this.item(q.id);
        const identity=stringify([q.kind,item.prompt.trim(),item.choices,item.driver,item.samples,item.tests]);
        if(seen.has(identity))continue;
        seen.add(identity);
        if(!pool.has(q.kind))pool.set(q.kind,[]);
        pool.get(q.kind).push(q.id);
      }
      const buckets=shuffle([...pool.values()]),list=[];
      while(buckets.length&&list.length<n){
        const batch=buckets.shift();
        list.push(batch.pop());
        if(batch.length)buckets.push(batch);
      }
      check(list.length,'No questions match these filters.');
      return list;
    };
    const theoryIds=includeTheory?draw(groups,types,theory,100,count):[];
    const codeIds=includeCode?draw(codeGroups,codeTypes,coding,30,codeCount):[];
    const ids=[...theoryIds,...codeIds];
    const exam={key:randomUUID(),ids,answers:ids.map((_,i)=>i<theoryIds.length?[]:''),flags:ids.map(()=>false),pos:0,until:Date.now()+60000*minutes};
    this.write('INSERT INTO exam VALUES(?,?)',this.owner,stringify(exam));
    return this.examView(exam);
  }
  examAction({key,index,next,answer,flag,finish=false}={}){
    const e=this.currentExam();
    if(!e&&key){
      const last=this.one("SELECT id,body FROM event WHERE owner=? AND kind='exam' ORDER BY id DESC LIMIT 1",this.owner);
      const result=last&&parse(last.body);
      if(result?.paperKey===key)return {...result,record:last.id,done:true};
    }
    check(e&&(!key||key===e.key),'This exam has already closed.');
    if(e.sealed)return {sealed:true,key:e.key};
    const expired=Date.now()>=e.until;
    if(!expired&&index!==undefined){
      check(Number.isInteger(index)&&index>=0&&index<e.ids.length,'Unknown question.');
      if(answer!==undefined){
        const q=this.item(e.ids[index]);
        if(coding.includes(q.kind))e.answers[index]=text(answer,131072);
        else {
          if(q.kind==='boolean')check(Array.isArray(answer)&&answer.length<=1&&answer.every(v=>typeof v==='boolean'));
          grade(q,answer);e.answers[index]=answer;
        }
      }
      if(typeof flag==='boolean')e.flags[index]=flag;
      if(Number.isInteger(next)&&next>=0&&next<e.ids.length)e.pos=next;
    }
    if(!expired&&!finish){
      this.write('UPDATE exam SET body=? WHERE owner=?',stringify(e),this.owner);
      return this.examView(e);
    }
    e.expired=expired;e.sealed=Math.min(e.until,Date.now());
    if(e.answers.some(a=>typeof a==='string'&&a.trim())){
      this.write('UPDATE exam SET body=? WHERE owner=?',stringify(e),this.owner);
      return {sealed:true,key:e.key};
    }
    return this.commitPaper(e,[]);
  }
  async gradePending(key,judge){
    if(this.grading)return this.grading;
    const e=this.currentExam(),owner=this.owner;
    check(e?.sealed&&key===e.key,'This exam has already closed.');
    this.grading=(async()=>{
      const records=[];
      for(const [i,id] of e.ids.entries()){
        const source=e.answers[i];
        if(typeof source!=='string'||!source.trim())continue;
        const q=this.item(id);
        const r=Buffer.byteLength(source)>16384?{verdict:'CE',log:'Source exceeds 16 KiB.',passed:0,total:q.tests.length+q.samples.length,cases:[]}:await judge.run(q,source,'judge');
        const problem=r.cases.find(x=>x.verdict!=='AC');
        records[i]={verdict:r.verdict,passed:r.passed,total:r.total,ms:r.ms||0,log:(r.log||'').slice(0,8192),
          input:problem?.input.slice(0,4096)||'',firstOutput:problem?.stdout.slice(0,4096)||'',expected:problem?.output?.slice(0,4096)||''};
      }
      check(this.owner===owner&&this.currentExam()?.key===key,'This exam has already closed.');
      return this.commitPaper(e,records);
    })();
    try{return await this.grading}finally{this.grading=null}
  }
  commitPaper(e,records){
    return this.transaction(()=>{
      const results=e.ids.map((id,i)=>{
        const q=this.item(id);
        if(!coding.includes(q.kind))return this.mark(q,'exam-item',e.answers[i]);
        const outcome=records[i]||{verdict:'SKIP',passed:0,total:q.samples.length+q.tests.length};
        const state=this.state(q);
        state.status=outcome.verdict==='AC'?'passed':'wrong';
        this.save(q,state);
        this.addEvent(q.id,'exam-item',outcome.verdict,{source:e.answers[i],...outcome});
        return outcome.verdict;
      });
      const score=Math.round(100*results.filter(r=>r==='PASS'||r==='AC').length/results.length);
      this.write('DELETE FROM exam WHERE owner=?',this.owner);
      const result={score,paperKey:e.key,ids:e.ids,answers:e.answers,results,expired:e.expired,records,ended:e.sealed};
      const record=this.addEvent('@exam','exam',score+'%',result);
      return {...result,record,done:true};
    });
  }
}

import {profile,fullCount} from './checkpoints.mjs';
import {parseLibrary,courseItem,storedCourseItem,scratchpad,InputError} from './library.mjs';
import {table,capture,replaceTables,plain,requireData,isRow,validateTables,profileSession} from './companion.mjs';
import {examPool,programPool,balancedPick,examScore} from './exam-pool.mjs';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import {randomInt,randomUUID,createHash} from 'node:crypto';
import {deflateRawSync,inflateRawSync} from 'node:zlib';

const txt=JSON.stringify, parse=JSON.parse;
const valid=(cond,msg)=>{if(!cond)throw Error(msg)};
const localTypes=['判断题','单选题','多选题','填空题'];
const compact=x=>String(x).trim().replace(/\r\n?/g,'\n');
const normAnswer=(q,v)=>{
  if(q.type==='填空题')return (Array.isArray(v)?v:[v??'']).map(compact);
  if(q.type==='多选题')return [...new Set((Array.isArray(v)?v:[v]).filter(Boolean).map(s=>compact(s).toUpperCase()))].sort();
  return compact(v??'').toUpperCase();
};
export function correct(q,v){
  if(q.discussion)return null;
  const a=normAnswer(q,v);
  if(q.type==='填空题'){
    const accepted=q.answer;
    return a.length===accepted.length&&accepted.every((options,i)=>a[i]!==''&&options.includes(a[i]));
  }
  if(q.type==='多选题')return a.length>0&&txt(a)===txt(normAnswer(q,q.answer));
  return a!==''&&(q.accept||[q.answer]).includes(a);
}
const complete=(q,v)=>{
  const a=normAnswer(q,v);
  if(q.type==='填空题')return a.length===q.answer.length&&a.every(Boolean);
  if(q.type==='多选题')return a.length>0&&a.every(c=>q.options[c.charCodeAt(0)-65]&&c.length===1);
  if(q.type==='判断题')return ['T','F'].includes(a);
  return a.length===1&&!!q.options[a.charCodeAt(0)-65];
};
const literal=v=>typeof v==='string'||typeof v==='boolean'||Number.isFinite(v);
function customQuestion(row){
  const formats={'true-false':'判断题',single:'单选题',multiple:'多选题',fill:'填空题'};
  if(row&&typeof row.type==='string'&&Object.hasOwn(formats,row.type))row={...row,type:formats[row.type]};
  valid(row&&localTypes.includes(row.type),'请使用判断题、单选题、多选题或填空题。');
  // Validate the JSON shape before converting scalar text. Objects must never
  // silently turn into a valid-looking prompt or a graded '[object Object]'.
  valid(typeof row.stem==='string'&&row.stem.trim()&&row.stem.length<=24000,'题干不能为空，最多 24000 字。');
  const notes=[row.explanation,row.analysis,row['解析'],row['题目解析']].filter(v=>v!=null);
  valid(notes.every(v=>typeof v==='string'&&v.length<=24000),'解析应为不超过 24000 字的文本。');
  const supplied=[...new Set(notes.map(compact).filter(Boolean))];
  valid(supplied.length<=1,'同一道题提供了不同的解析，请只保留一份。');
  valid(['group','topic','no'].every(k=>row[k]==null||typeof row[k]==='string'||Number.isFinite(row[k])),'题目分组、知识点和题号应为文本或数字。');
  const {type}=row, stem=compact(row.stem), explanation=supplied[0]||'';
  const group='补充 · '+(compact(row.group??'').slice(0,40)||'个人导入');
  const topic=compact(row.topic??'').slice(0,60)||'个人练习';
  let options=[],answer=row.answer;
  if(type==='填空题'){
    answer=(Array.isArray(answer)?answer:[answer]).map(v=>(Array.isArray(v)?v:[v]).map(x=>literal(x)?compact(x):''));
    valid(answer.length&&answer.length<=20&&answer.every(a=>a.length&&a.every(s=>s&&s.length<=1000)),'填空题每个空都要提供非空参考答案。');
  }else if(type==='判断题'){
    options=['正确','错误'];answer=answer===true?'T':answer===false?'F':typeof answer==='string'?compact(answer).toUpperCase():'';
    valid(['T','F'].includes(answer),'判断题答案应为 T 或 F。');
  }else{
    valid(Array.isArray(row.options)&&row.options.length>=2&&row.options.length<=12,'选择题应有 2 至 12 个选项。');
    options=row.options.map(x=>literal(x)?compact(x):'');
    valid(options.every(v=>v.length>0&&v.length<=8000),'不能有空白或过长的选项。');
    if(type==='多选题'&&typeof answer==='string')answer=answer.replace(/[\s,，]/g,'').split('');
    valid(type==='多选题'?Array.isArray(answer)&&answer.every(v=>typeof v==='string'&&compact(v).length===1):typeof answer==='string','选择题答案不匹配，请用 A、B 等选项字母。');
    answer=normAnswer({type},answer);
    valid(complete({type,options},answer)&&(type!=='多选题'||answer.length>=2),'选择题答案不匹配，请用 A、B 等选项字母。');
  }
  const id='u-'+createHash('sha256').update(txt([group,stem,type,options,answer])).digest('hex').slice(0,18);
  return {id,group,topic,stem,type,options,answer,explanation,author:'个人资料',source:group,origin:'个人导入',points:1,no:compact(row.no??'').slice(0,30)||id.slice(-5)};
}
function shuffle(array){
  for(let i=array.length-1;i>0;i--){const j=randomInt(i+1);[array[i],array[j]]=[array[j],array[i]]}
  return array;
}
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
  valid(confirmed===true&&typeof id==='string'&&id.length===36&&Number.isSafeInteger(exclusive)&&exclusive>=0,'请先确认要删除的题库。');
  const entry=db.prepare(`SELECT id FROM ${schema}.bank_catalog WHERE id=?`).get(id);
  valid(entry,'找不到该题库，请重新打开题库管理。');
  const unique=db.prepare(`SELECT item FROM ${schema}.bank_members m WHERE bank=?
    AND NOT EXISTS(SELECT 1 FROM ${schema}.bank_members n WHERE n.item=m.item AND n.bank<>m.bank)`).all(id);
  const ids=new Set(unique.map(r=>r.item));
  valid(ids.size===exclusive,'题库内容已变化，请重新打开题库管理并确认。');
  valid(!active.some(item=>ids.has(item)),'有未交卷的考试正在使用这份题库，请交卷后再删除。');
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
      valid(mode()==='delete'&&other==='delete','题库暂时被占用，请稍后重试。');
    }
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value}
    catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
  }finally{
    // WAL is also selected at the next normal startup.
    if(wal){try{db.exec('PRAGMA main.journal_mode=WAL')}catch{}}
  }
}

export class Study {
  constructor(dbfile,bank,kind,owner=null){
    this.kind=kind;this.builtIn=bank.slice();
    this.db=new DatabaseSync(dbfile);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON;');
    this.db.exec([
      'CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS custom(id TEXT PRIMARY KEY,q TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS flags(qid TEXT PRIMARY KEY,starred INTEGER DEFAULT 0,stamp INTEGER)',
      'CREATE TABLE IF NOT EXISTS drafts(qid TEXT PRIMARY KEY,code TEXT NOT NULL,stamp INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,qid TEXT NOT NULL,mode TEXT NOT NULL,ts INTEGER NOT NULL,answer TEXT NOT NULL,ok INTEGER,verdict TEXT NOT NULL,ms REAL NOT NULL DEFAULT 0,passed INTEGER,total INTEGER,exam INTEGER,details BLOB)',
      'CREATE INDEX IF NOT EXISTS attempt_q ON attempts(qid,id DESC)',
      // A per-question boundary hides prior results from progress, never from the attempt log.
      'CREATE TABLE IF NOT EXISTS progress_resets(qid TEXT PRIMARY KEY,through_id INTEGER NOT NULL)',
      // RC 2 stored unanswered items with ok=0. Preserve the complete audit trail and
      // ignore these rows before computing counts or finding the latest scored try.
      "CREATE TEMP VIEW IF NOT EXISTS current_attempts AS SELECT a.* FROM attempts a LEFT JOIN progress_resets r ON r.qid=a.qid WHERE a.id>COALESCE(r.through_id,0) AND a.verdict<>'SKIP'",
      "CREATE TABLE IF NOT EXISTS learning(lesson TEXT PRIMARY KEY,draft TEXT NOT NULL DEFAULT '{}',choice INTEGER,quiz INTEGER NOT NULL DEFAULT 0,passed INTEGER NOT NULL DEFAULT 0,bookmark INTEGER NOT NULL DEFAULT 0,updated INTEGER NOT NULL)",
      'CREATE TABLE IF NOT EXISTS learning_plan(qid TEXT PRIMARY KEY,plan TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS learning_order(qid TEXT PRIMARY KEY,steps TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS study_days(day TEXT NOT NULL,lesson TEXT NOT NULL,kind TEXT NOT NULL,ts INTEGER NOT NULL,PRIMARY KEY(day,lesson,kind))',
      'CREATE TABLE IF NOT EXISTS exams(id INTEGER PRIMARY KEY,info TEXT NOT NULL,finished INTEGER DEFAULT 0)',
      'PRAGMA user_version=1'].join(';'));
    if(!this.all('PRAGMA table_info(drafts)').some(r=>r.name==='stdin'))this.db.exec("ALTER TABLE drafts ADD COLUMN stdin TEXT NOT NULL DEFAULT ''");
    if(!this.all('PRAGMA table_info(learning)').some(r=>r.name==='cleared'))this.db.exec('ALTER TABLE learning ADD COLUMN cleared INTEGER NOT NULL DEFAULT 0');
    // The login service supplies the owner. In-memory tests and standalone
    // progress backups keep their self-contained custom table.
    this.customTable='main.custom';
    this.owner=owner;
    try{
      if(owner){
        const folder=path.dirname(dbfile);
        valid(path.basename(folder)===owner&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(owner),'账号目录无效。');
        this.libraryFile=path.join(folder,'导入题库.sqlite3');
        if(fs.existsSync(this.libraryFile)||this.one('SELECT 1 FROM main.custom LIMIT 1'))this.openLibrary();
      }
      if(!owner)seedCatalog(this.db,'main','SELECT id AS item,q AS body FROM main.custom ORDER BY rowid');
      this.bank=[...bank,...this.all('SELECT q FROM '+this.customTable+' ORDER BY rowid').map(r=>parse(r.q))];
    }catch(err){this.db.close();throw err}
    this.index=new Map(this.bank.map(q=>[q.id,q]));
    valid(this.bank.length===this.index.size,'题库中有重复的题号。');
  }
  one(sql,...p){return this.db.prepare(sql).get(...p)}
  all(sql,...p){return this.db.prepare(sql).all(...p)}
  run(sql,...p){return this.db.prepare(sql).run(...p)}
  transaction(fn){
    this.db.exec('BEGIN IMMEDIATE');
    try{const x=fn();this.db.exec('COMMIT');return x}catch(e){this.db.exec('ROLLBACK');throw e}
  }
  get(id){if(id==='@scratch')return scratchpad;const q=this.index.get(id);valid(q,'找不到这道题。');return q}
  set(key,value){
    const data=txt(value);
    valid(typeof data==='string'&&['ui','session','editor','workspace','pendingResult'].includes(key),'保存的数据格式不正确。');
    // A single practice set can contain an entire imported batch, including
    // multi-blank responses. Use the local transport budget for this one key.
    if(key==='session')valid(Buffer.byteLength(data)<=3*1024*1024-64,'本组练习的作答内容接近 3 MiB 上限，请缩短输入或按题集分组练习。');
    else valid(data.length<=220000,'保存的数据格式不正确。');
    this.run('INSERT OR REPLACE INTO kv VALUES(?,?)',key,data);return {ok:true};
  }
  openLibrary(){
    if(!this.libraryFile||this.customTable==='imports.custom')return;
    const fail='无法打开当前账号的导入题库，请保留学习数据并检查账号文件夹。';
    const folder=path.dirname(this.libraryFile);
    for(const part of [path.dirname(folder),folder]){
      const info=fs.lstatSync(part);valid(info.isDirectory()&&!info.isSymbolicLink(),fail);
    }
    for(const suffix of ['','-shm','-wal','-journal']){
      const f=fs.lstatSync(this.libraryFile+suffix,{throwIfNoEntry:false});
      valid(!f||(f.isFile()&&!f.isSymbolicLink()&&f.nlink===1),fail);
    }
    this.run('ATTACH DATABASE ? AS imports',this.libraryFile);
    try{
      this.db.exec(`PRAGMA imports.synchronous=FULL;
        CREATE TABLE IF NOT EXISTS imports.owner(id TEXT PRIMARY KEY);
        CREATE TABLE IF NOT EXISTS imports.custom(id TEXT PRIMARY KEY,q TEXT NOT NULL,batch TEXT NOT NULL)`);
      if(!this.one('SELECT id FROM imports.owner'))this.run('INSERT INTO imports.owner VALUES(?)',this.owner);
      valid(this.one('SELECT id FROM imports.owner').id===this.owner,fail);
      // Never rely on a multi-database atomic commit with a WAL database.
      // Copy first, verify after commit, then retire only the old per-user rows.
      if(this.one('SELECT 1 FROM main.custom LIMIT 1')){
        const bundled=this.one("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name='bank_catalog'");
        makeCatalog(this.db,'imports');
        this.transaction(()=>{
          this.run("INSERT OR IGNORE INTO imports.custom(id,q,batch) SELECT id,q,'previous' FROM main.custom ORDER BY rowid");
          if(bundled){
            this.run('INSERT OR IGNORE INTO imports.bank_catalog(id,filename,created) SELECT id,filename,created FROM main.bank_catalog ORDER BY seq');
            this.run('INSERT OR IGNORE INTO imports.bank_members SELECT * FROM main.bank_members ORDER BY rowid');
          }
        });
        this.transaction(()=>{
          valid(!this.one(`SELECT 1 FROM main.custom old LEFT JOIN imports.custom new ON old.id=new.id
             WHERE new.q IS NULL OR old.q<>new.q LIMIT 1`),fail);
          if(bundled){
            valid(!this.one('SELECT id,filename,created FROM main.bank_catalog EXCEPT SELECT id,filename,created FROM imports.bank_catalog LIMIT 1'),fail);
            valid(!this.one('SELECT * FROM main.bank_members EXCEPT SELECT * FROM imports.bank_members LIMIT 1'),fail);
            this.run('DELETE FROM main.bank_members');this.run('DELETE FROM main.bank_catalog');
          }
          this.run('DELETE FROM main.custom');
        });
      }
      seedCatalog(this.db,'imports','SELECT id AS item,q AS body,batch FROM imports.custom ORDER BY rowid');
      this.customTable='imports.custom';
    }catch(err){
      this.db.exec('DETACH DATABASE imports');throw err;
    }
  }
  // A single progress backup still contains all the user's imported questions.
  backupTo(file){
    valid(!fs.existsSync(file),'备份文件已存在，请重新生成。');
    this.run('VACUUM main INTO ?',file);
    if(this.customTable!=='imports.custom')return;
    let complete=false;
    try{
      this.run('ATTACH DATABASE ? AS saved',file);
      try{
        this.transaction(()=>{
          makeCatalog(this.db,'saved');
          this.run('INSERT INTO saved.bank_catalog SELECT * FROM imports.bank_catalog');
          this.run('INSERT INTO saved.bank_members SELECT * FROM imports.bank_members ORDER BY rowid');
          valid(!this.one('SELECT * FROM imports.bank_members EXCEPT SELECT * FROM saved.bank_members LIMIT 1'),'未能完整备份导入题库。');
          this.run('INSERT INTO saved.custom(id,q) SELECT id,q FROM imports.custom ORDER BY rowid');
          valid(!this.one('SELECT id,q FROM imports.custom EXCEPT SELECT id,q FROM saved.custom LIMIT 1'),'未能完整备份导入题库。');
        });
        valid(this.one('PRAGMA saved.quick_check').quick_check==='ok','未能完整备份导入题库。');
        complete=true;
      }finally{this.db.exec('DETACH DATABASE saved')}
    }finally{
      if(!complete&&fs.lstatSync(file,{throwIfNoEntry:false})?.isFile())fs.unlinkSync(file);
    }
  }

  libraryGroups(){
    if(this.libraryFile&&this.customTable!=='imports.custom')return [];
    return listBanks(this.db,this.libraryFile?'imports':'main',this.examItems());
  }
  examItems(){
    return this.all('SELECT info FROM exams WHERE finished=0').flatMap(row=>parse(row.info).ids);
  }
  removeLibrary(request){
    valid(!this.grading,'请先结束当前评测。');
    valid(!this.libraryFile||this.customTable==='imports.custom','找不到该题库，请重新打开题库管理。');
    const schema=this.libraryFile?'imports':'main';
    const removed=editBankAndProgress(this.db,schema,()=>deleteBankRows(this.db,schema,request,this.examItems(),ids=>{
      if(!ids.size)return;
      const tables=['attempts','flags','progress_resets','drafts','learning_plan'];
      const statements=tables.map(t=>this.db.prepare('DELETE FROM '+t+' WHERE qid=?'));
      const drop=this.db.prepare('DELETE FROM '+this.customTable+' WHERE id=?');
      for(const id of ids){
        valid(id.startsWith('u-')&&drop.run(id).changes===1,'题库内容已变化，请重新打开题库管理并确认。');
        for(const statement of statements)statement.run(id);
      }
      const saved=this.one("SELECT v FROM kv WHERE k='session'");
      if(saved){
        const s=parse(saved.v);
        if(Array.isArray(s?.ids)&&s.ids.some(id=>ids.has(id))){
          const current=s.ids[s.pos];
          s.ids=s.ids.filter(id=>!ids.has(id));
          if(!s.ids.length)this.run("DELETE FROM kv WHERE k='session'");
          else{
            s.pos=s.ids.includes(current)?s.ids.indexOf(current):Math.min(s.pos||0,s.ids.length-1);
            for(const k of ['values','shown','peek','retry'])if(s[k]&&typeof s[k]==='object')
              for(const id of ids)delete s[k][id];
            this.set('session',s);
          }
        }
      }
      // Retain the original score and the answers to every unaffected question.
      for(const row of this.all('SELECT id,info FROM exams WHERE finished=1')){
        const paper=parse(row.info);
        if(!paper.ids.some(id=>ids.has(id)))continue;
        paper.originalCount??=paper.ids.length;
        for(const id of paper.ids)if(ids.has(id)){
          delete paper.answers[id];delete paper.keys[id];
          if(paper.codeResults)delete paper.codeResults[id];
        }
        paper.ids=paper.ids.filter(id=>!ids.has(id));
        paper.flags=(paper.flags||[]).filter(id=>!ids.has(id));
        this.run('UPDATE exams SET info=? WHERE id=?',txt(paper),row.id);
      }
    }));
    for(const id of removed)this.index.delete(id);
    this.bank=this.bank.filter(q=>this.index.has(q.id));
    return {removed};
  }
  get life(){
    return profileSession(()=>this.one("SELECT v FROM kv WHERE k='releaseState'")?.v,
      text=>this.run("INSERT OR REPLACE INTO kv VALUES('releaseState',?)",text));
  }
  transferSpec(){
    const source={readable:this.customTable==='imports.custom'};
    return {
      prefs:table('kv','k v','sj',{condition:" WHERE k IN ('ui','editor','session','workspace','pendingResult')"}),
      flags:table('flags','qid starred stamp','siI'),
      drafts:table('drafts','qid code stamp stdin','ssis'),
      history:table('attempts','id qid mode ts answer ok verdict ms passed total exam details','issijIsnIIIB'),
      resets:table('progress_resets','qid through_id','si'),
      learning:table('learning','lesson draft choice quiz passed bookmark updated cleared','sjIiiiii'),
      plans:table('learning_plan','qid plan','ss'),
      steps:table('learning_order','qid steps','sj'),
      days:table('study_days','day lesson kind ts','sssi'),
      papers:table('exams','id info finished','iji'),
      items:table('imports.custom','id q batch','sjs',source),
      banks:table('imports.bank_catalog','seq id filename created','issi',source),
      members:table('imports.bank_members','bank item','ss',source)
    };
  }
  snapshot(language){
    return {language,rows:capture(this.db,this.transferSpec())};
  }
  validateSnapshot(data){
    requireData(['en','zh-CN'].includes(data?.language));
    const r=data.rows;
    validateTables(this.transferSpec(),r);
    const ids=new Set([...this.builtIn.map(q=>q.id),'@scratch']);
    for(const [key,body] of r.items){
      const q=plain(body);
      requireData(isRow(q)&&q.id===key&&!ids.has(key)&&q.group?.startsWith('补充 · '));
      const normalized=q.portable?storedCourseItem(q.portable):customQuestion({...q,group:q.group.slice('补充 · '.length)});
      requireData(normalized.id===key);
      if(q.portable)requireData(txt(normalized)===txt(q));
      ids.add(key);
    }
    for(const [key,text] of r.prefs){
      requireData(['ui','session','editor','workspace','pendingResult'].includes(key));
      const value=plain(text);
      if(key==='ui')requireData(isRow(value));
    }
    for(const [id] of [...r.drafts,...r.flags])requireData(ids.has(id));
    for(const [id,,mode,, , , , , , , ,detail]of r.history){
      requireData(id>0&&mode.length<40);
      if(detail!==null)requireData(isRow(plain(inflateRawSync(Buffer.from(detail,'base64'),{maxOutputLength:32*1024*1024}).toString('utf8'))));
    }
    let active=0;
    for(const [id,body,done]of r.papers){
      const paper=plain(body);
      requireData(isRow(paper)&&paper.id===id&&[0,1].includes(done)&&Array.isArray(paper.ids)&&isRow(paper.answers)&&Array.isArray(paper.flags));
      if(!done){
        requireData(++active===1&&paper.ids.length>0&&paper.ids.every(key=>key!=='@scratch'&&ids.has(key))&&Number.isSafeInteger(paper.end)&&!paper.pendingAt);
      }
    }
    return {questions:r.items.length,libraries:r.banks.length,history:r.history.length,exams:r.papers.length,active:!!active};
  }
  initializeFromBackup(data){
    this.validateSnapshot(data);
    this.openLibrary();
    requireData(this.customTable==='imports.custom'&&!this.one('SELECT 1 FROM attempts LIMIT 1')&&!this.one('SELECT 1 FROM imports.custom LIMIT 1'));
    const imported=data.rows.items.map(([,body])=>plain(body));
    editBankAndProgress(this.db,'imports',()=>replaceTables(this.db,this.transferSpec(),data.rows));
    this.bank=[...this.builtIn,...imported];this.index=new Map(this.bank.map(q=>[q.id,q]));
  }
  restoreSnapshot(data,accounts){
    this.validateSnapshot(data);
    const items=data.rows.items.map(([key,text])=>{
      const q=plain(text);
      const item=q.portable?storedCourseItem(q.portable):customQuestion({...q,group:q.group.slice('补充 · '.length)});
      requireData(item.id===key);return item;
    });
    const bank=[...this.builtIn,...items],index=new Map(bank.map(q=>[q.id,q]));
    this.openLibrary();
    requireData(this.owner&&accounts.active?.id===this.owner&&this.customTable==='imports.custom');
    this.run('ATTACH DATABASE ? AS signin',path.join(accounts.folder,'账号.sqlite3'));
    try{
      this.db.exec('PRAGMA signin.synchronous=FULL');
      requireData(this.one('PRAGMA signin.journal_mode').journal_mode==='delete');
      editBankAndProgress(this.db,'imports',()=>{
        requireData(this.one('SELECT id FROM imports.owner')?.id===this.owner);
        requireData(this.one('SELECT id FROM signin.users WHERE id=?',this.owner));
        this.db.exec("CREATE TABLE IF NOT EXISTS signin.display_language(user_id TEXT PRIMARY KEY,lang TEXT NOT NULL CHECK(lang IN ('zh-CN','en')))");
        this.run('INSERT OR REPLACE INTO signin.display_language VALUES(?,?)',this.owner,data.language);
        replaceTables(this.db,this.transferSpec(),data.rows);
        this.life.record({page:'home'});
        this.life.handled();this.life.seen();
      });
      this.bank=bank;this.index=index;
    }finally{this.db.exec('DETACH DATABASE signin')}
  }
  supplement(rows,filename=''){
    const portable=rows?.format==='c-study/v1';
    if(portable){
      try{rows=parseLibrary(rows).map(courseItem)}
      catch(e){if(e instanceof InputError)throw Error('题库格式不正确，请核对题号、必填字段、选项与答案。');throw e}
    }
    valid(this.kind!=='code'&&Array.isArray(rows)&&rows.length>0&&rows.length<=(portable?2500:1000),'请导入包含 1 至 1000 道题的 JSON 数组。');
    const fresh=new Map(),enriched=new Map(),ids=new Set();
    rows.forEach((row,i)=>{
      try{
        const q=portable?row:customQuestion(row),existing=this.index.get(q.id);ids.add(q.id);
        if(existing){
          if(portable){
            const prev=existing.portable;
            valid(prev&&txt({...prev,explanation:''})===txt({...q.portable,explanation:''})&&(!existing.explanation||!q.explanation||q.explanation===existing.explanation),'此题号已用于其他内容，请改用新的题号。');
            if(!existing.explanation&&q.explanation)enriched.set(q.id,q);
            return;
          }
          if(!existing.explanation&&q.explanation&&!enriched.has(q.id))
            enriched.set(q.id,{...existing,explanation:q.explanation});
        }else if(!fresh.has(q.id)||(!fresh.get(q.id).explanation&&q.explanation))fresh.set(q.id,q);
      }catch(e){throw Error('第 '+(i+1)+' 条 · '+e.message)}
    });
    if(ids.size){
      this.openLibrary();
      const batch=randomUUID();
      this.transaction(()=>{
        for(const q of fresh.values()){
          if(this.libraryFile)this.run('INSERT INTO imports.custom VALUES(?,?,?)',q.id,txt(q),batch);
          else this.run('INSERT INTO main.custom VALUES(?,?)',q.id,txt(q));
        }
        recordBank(this.db,this.libraryFile?'imports':'main',filename,ids,batch);
        for(const q of enriched.values())this.run('UPDATE '+this.customTable+' SET q=? WHERE id=?',txt(q),q.id);
      });
      for(const q of fresh.values()){this.bank.push(q);this.index.set(q.id,q)}
      for(const q of enriched.values())Object.assign(this.index.get(q.id),q);
    }
    return {...(portable?{open:rows[0].id}:{}),added:fresh.size,skipped:rows.length-fresh.size-enriched.size,...(enriched.size?{updated:enriched.size}:{})};
  }
  star(id,active){
    this.get(id);this.run('INSERT OR REPLACE INTO flags VALUES(?,?,?)',id,active?1:0,Date.now());return {ok:true};
  }
  draft(id,code,input=''){
    this.get(id);valid(this.kind!=='theory'&&!!this.get(id).lab&&typeof code==='string'&&Buffer.byteLength(code)<=131072,'草稿过大，最多 128 KiB。');
    valid(typeof input==='string'&&Buffer.byteLength(input)<=65536,'自定义输入超过 64 KiB，请缩短后保存。');
    let ts=Date.now();this.run('INSERT OR REPLACE INTO drafts(qid,code,stamp,stdin) VALUES(?,?,?,?)',id,code,ts,input);return {ts};
  }
  record(id,mode,answer,ok,verdict,ms=0,passed=null,total=null,exam=null,details=null){
    const r=this.run('INSERT INTO attempts(qid,mode,ts,answer,ok,verdict,ms,passed,total,exam,details) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      id,mode,Date.now(),txt(answer),ok==null?null:+ok,verdict,Math.min(86400000,Math.max(0,+ms||0)),passed,total,exam,
      details?deflateRawSync(Buffer.from(txt(details))):null);
    return r.lastInsertRowid;
  }
  visit(lesson,kind){
    this.run("INSERT OR REPLACE INTO study_days VALUES(date(?/1000,'unixepoch','localtime'),?,?,?)",Date.now(),lesson,kind,Date.now());
    return {ok:true};
  }
  activity(day){
    valid(/^\d{4}-\d\d-\d\d$/.test(day),'无效日期。');
    const rows=this.all("SELECT id,qid,mode,ts,verdict,ok,passed,total,exam FROM current_attempts WHERE ok IS NOT NULL AND date(ts/1000,'unixepoch','localtime')=? ORDER BY id DESC",day);
    const lessons=this.all('SELECT lesson,kind,ts FROM study_days WHERE day=? ORDER BY ts DESC',day);
    return {day,rows,lessons};
  }
  checkSet({rows,scope='practice'}){
    valid(Array.isArray(rows)&&rows.length&&rows.length<=this.bank.length,'请先完成本题作答。');
    const seen=new Set(),results={};
    this.transaction(()=>{
      for(const {id,value} of rows){
        const q=this.get(id);
        valid(!q.lab&&!seen.has(id)&&complete(q,value),'请先完成本题作答。');
        seen.add(id);
        const normalized=normAnswer(q,value),pass=correct(q,normalized);
        const verdict=pass==null?'DISCUSSION':pass?'AC':'WA';
        this.record(id,'practice',normalized,pass,verdict);
        results[id]=verdict;
      }
      // A batch graded in Mistakes or Saved must not replace unsubmitted work
      // in the regular chapter. Graded answers are refreshed when it resumes.
      const row=scope==='practice'&&this.one("SELECT v FROM kv WHERE k='session'");
      if(row){
        const saved=parse(row.v);
        if(saved?.scope==='practice'&&saved.shown&&saved.values&&Array.isArray(saved.ids)){
          for(const {id,value} of rows)if(saved.ids.includes(id)){
            saved.values[id]=value;saved.shown[id]=results[id];
          }
          this.set('session',saved);
        }
      }
    });
    return {results,progress:this.progress()};
  }
  answer(b){
    valid(this.kind!=='code','该功能仅用于理论题。');
    const q=this.get(b.id);
    valid(!q.lab,'请用本地判题检查编程题。');
    valid(q.discussion||complete(q,b.value),'请先完成本题作答。');
    const a=normAnswer(q,b.value),pass=correct(q,a);
    const attempt=this.record(q.id,'practice',a,pass,pass==null?'DISCUSSION':pass?'AC':'WA',b.ms);
    return {attempt,pass,progress:this.progress()};
  }
  logCode(id,mode,code,r){
    const pass=mode==='judge'?r.verdict==='AC':null;
    if(pass)valid(r.mode==='judge'&&r.total>0&&r.passed===r.total&&r.total===fullCount(this.get(id))&&r.cases.length===r.total&&r.cases.every(t=>t.verdict==='AC'),'评测未完成，请重新判题。');
    return this.record(id,mode,code,pass,r.verdict,r.ms,r.passed,r.total,null,r);
  }
  resetQuestion(id){
    const q=this.get(id);
    return this.transaction(()=>{
      const end=this.one('SELECT COALESCE(MAX(id),0) AS n FROM attempts WHERE qid=?',id).n;
      this.run('INSERT OR REPLACE INTO progress_resets(qid,through_id) VALUES(?,?)',id,end);
      if(!q.lab){
        const saved=this.one("SELECT v FROM kv WHERE k='session'");
        if(saved){
          const state=parse(saved.v);
          if(state&&Array.isArray(state.ids)&&state.ids.includes(id)){
            for(const k of ['values','shown','peek','retry'])if(state[k]&&typeof state[k]==='object')delete state[k][id];
            this.set('session',state);
          }
        }
      }
      return {progress:this.progress()};
    });
  }
  progress(){
    const stats=this.all("WITH s AS (SELECT qid,COUNT(*) tries,SUM(ok) wins,MAX(ts) recent,MAX(id) lastid FROM current_attempts WHERE ok IS NOT NULL GROUP BY qid) SELECT s.*,a.ok,a.verdict,a.total FROM s JOIN attempts a ON a.id=s.lastid");
    return {stats,seen:this.all("SELECT DISTINCT qid FROM current_attempts WHERE verdict='DISCUSSION'").map(r=>r.qid),stars:this.all('SELECT qid FROM flags WHERE starred=1 ORDER BY stamp DESC').map(r=>r.qid),
      days:this.all("SELECT date(ts/1000,'unixepoch','localtime') day,COUNT(*) n,SUM(ok) pass, SUM(mode='judge' OR (mode='exam' AND total IS NOT NULL)) programs, SUM(CASE WHEN mode='judge' OR (mode='exam' AND total IS NOT NULL) THEN ok ELSE 0 END) programPass FROM current_attempts WHERE ok IS NOT NULL GROUP BY day ORDER BY day DESC LIMIT 60"),
      courseDays:this.all('SELECT day,COUNT(DISTINCT lesson) n FROM study_days GROUP BY day ORDER BY day DESC LIMIT 8'),
      drafts:this.all('SELECT qid,stamp FROM drafts ORDER BY stamp DESC')};
  }
  practiceSession(saved){
    if(saved===undefined){
      const row=this.one("SELECT v FROM kv WHERE k='session'");
      if(!row)return null;
      saved=parse(row.v);
    }
    if(saved?.scope!=='practice'||!Array.isArray(saved.ids)||!isRow(saved.shown)||!isRow(saved.values))return saved;
    // A chapter owns the question order, cursor and any unfinished answers.
    // Only already graded slots follow the latest real attempt. This also
    // repairs snapshots saved by earlier versions without modifying history.
    const latest=this.db.prepare(`SELECT answer,verdict FROM current_attempts
      WHERE qid=? AND ok IS NOT NULL AND mode IN ('practice','exam')
      ORDER BY id DESC LIMIT 1`);
    for(const id of saved.ids){
      if(typeof id!=='string'||!['AC','WA'].includes(saved.shown[id]))continue;
      const q=this.index.get(id);
      if(!q||q.lab||q.discussion)continue;
      const row=latest.get(id);
      if(!row||!['AC','WA'].includes(row.verdict))continue;
      saved.shown[id]=row.verdict;
      saved.values[id]=parse(row.answer);
    }
    return saved;
  }
  state(){
    const active=this.kind!=='code'?this.active():null;
    const prefs=Object.fromEntries(this.all("SELECT * FROM kv WHERE k<>'releaseState'").map(({k,v})=>[k,parse(v)]));
    if(prefs.session)this.practiceSession(prefs.session);
    return {kind:this.kind,bank:this.bank.map(q=>{
      const {localDriver,extraDriver,tests,portable,...view}=q;
      return tests?{...view,testCount:fullCount(q)-q.samples.length,judgePlan:profile(q),localDriver:localDriver!==view.driver+'\n'?localDriver:undefined,extraDriver}:view;
    }),prefs,
      progress:this.progress(),active,exams:this.examList(),now:Date.now()};
  }
  history({id='',mode='',offset=0,limit=30,excludeSkipped=false}){
    limit=Math.min(100,Math.max(1,Number(limit)||30));offset=Math.max(0,Number(offset)||0);
    let where=' WHERE 1=1',args=[];
    if(id){where+=' AND qid=?';args.push(id)}
    if(mode==='unanswered')where+=" AND mode='exam' AND verdict='SKIP'";
    else{
      if(mode){where+=' AND mode=?';args.push(mode)}
      if(mode==='exam'||excludeSkipped)where+=" AND verdict<>'SKIP'";
    }
    const count=this.one('SELECT COUNT(*) AS n FROM attempts'+where,...args).n;
    const items=this.all('SELECT id,qid,mode,ts,ok,verdict,ms,passed,total,exam FROM attempts'+where+' ORDER BY id DESC LIMIT ? OFFSET ?',...args,limit,offset);
    for(const item of items)if(item.verdict==='SKIP')item.ok=null;
    return {items,count};
  }
  detail(id){
    const row=this.one('SELECT * FROM attempts WHERE id=?',Number(id));
    valid(row,'找不到这条记录。');row.answer=parse(row.answer);
    if(row.verdict==='SKIP')row.ok=null;
    if(row.mode==='exam'&&row.exam){
      const record=this.one('SELECT info FROM exams WHERE id=? AND finished=1',row.exam);
      if(record){const ex=parse(record.info);row.examCount=ex.originalCount??ex.ids.length}
    }
    if(row.details)row.details=parse(inflateRawSync(row.details).toString('utf8'));
    if(this.one('SELECT 1 FROM progress_resets WHERE qid=? AND through_id>=?',row.qid,row.id))row.beforeReset=true;
    return row;
  }
  examList(){
    if(this.kind==='code')return [];
    return this.all('SELECT info FROM exams WHERE finished=1 ORDER BY id DESC LIMIT 100').map(r=>{
      const {id,start,ended,score,ids,right,skips,originalCount}=parse(r.info);return {id,start,ended,score,count:originalCount??ids.length,right,skips};
    });
  }
  pendingResult(){
    const row=this.one("SELECT v FROM kv WHERE k='pendingResult'");
    return row?Number(parse(row.v))||0:0;
  }
  active(){
    const row=this.one('SELECT info FROM exams WHERE finished=0 ORDER BY id DESC LIMIT 1');
    if(!row)return null;
    const ex=parse(row.info);
    if(ex.pendingAt)return ex;
    if(Date.now()>=ex.end){const r=this.finish(ex,true);return r.ended?null:r}
    return ex;
  }
  exam(id){
    const r=this.one('SELECT info FROM exams WHERE id=?',Number(id));valid(r,'模拟考试记录不存在。');
    return parse(r.info);
  }
  startExam({group='',type='',groups,types,count=30,minutes=40,includeCaution=false,includeTheory=true,includeCode=false,codeSets,codeKinds,codeCount=2}){
    valid(this.kind!=='code'&&(includeTheory===true||includeCode===true),'筛选后没有可用于模考的题目。');
    const current=this.active();if(current)return current;
    if(!includeTheory)count=0;
    if(!includeCode)codeCount=0;
    valid(Number.isInteger(count)&&count>=(includeTheory?1:0)&&count<=200&&Number.isInteger(codeCount)&&codeCount>=(includeCode?1:0)&&codeCount<=30&&Number.isInteger(minutes)&&minutes>=1&&minutes<=240,'请检查题量和考试时长。');
    const checked=(arr,single,key)=>{
      const options=new Set(this.bank.filter(q=>!q.lab).map(q=>q[key]));
      const chosen=arr===undefined?(single?[single]:null):arr;
      if(chosen===null)return null;
      valid(Array.isArray(chosen)&&chosen.length>0&&chosen.every(v=>typeof v==='string'&&options.has(v)),key==='group'?'请选择有效的题目范围。':'请选择有效的题型。');
      return [...new Set(chosen)];
    };
    const filter={includeTheory,includeCode,groups:includeTheory?checked(groups,group,'group'):null,types:includeTheory?checked(types,type,'type'):null,includeCaution:includeCaution===true};
    const ids=includeTheory?balancedPick(examPool(this.bank,filter),count,id=>this.get(id).type,shuffle):[];
    valid(!includeTheory||ids.length,'筛选后没有可用于模考的题目。');
    if(includeCode){
      const opts=new Set(this.bank.filter(q=>q.lab&&!q.lesson).flatMap(q=>[q,...(q.testSources||[])].map(s=>s.lab)));
      valid(codeSets==null||Array.isArray(codeSets)&&codeSets.length&&codeSets.every(v=>opts.has(Number(v))),'请选择有效的题目范围。');
      valid(codeKinds==null||Array.isArray(codeKinds)&&codeKinds.length&&codeKinds.every(v=>v==='function'||v==='program'),'请选择有效的题型。');
      filter.codeSets=codeSets?.map(Number);filter.codeKinds=codeKinds;
      const pool=programPool(this.bank,filter);
      valid(pool.length>0,'筛选后没有可用于模考的题目。');
      ids.push(...balancedPick(pool,codeCount,id=>this.get(id).prototype?'function':'program',shuffle));
    }
    const start=Date.now(),info={start,end:start+minutes*60000,ids,answers:{},flags:[],pos:0,minutes,filter};
    return this.transaction(()=>{
      const row=this.run('INSERT INTO exams(info) VALUES(?)',txt(info));info.id=row.lastInsertRowid;
      this.run('UPDATE exams SET info=? WHERE id=?',txt(info),info.id);return info;
    });
  }
  saveExam(b,submit=false){
    const ex=this.exam(b.id);
    if(ex.ended||ex.pendingAt)return ex;
    if(Date.now()>=ex.end)return this.finish(ex,true);
    if(b.qid&&ex.ids.includes(b.qid)&&b.value!==undefined){
      const q=this.get(b.qid);
      if(q.lab){
        valid(typeof b.value==='string'&&!b.value.includes('\0')&&Buffer.byteLength(b.value)<=131072,'草稿过大，最多 128 KiB。');
        ex.answers[b.qid]=b.value;
      }else{
        valid(txt(b.value).length<=42000,'答案过长。');
        ex.answers[b.qid]=normAnswer(q,b.value);
      }
    }
    if(Number.isInteger(b.pos)&&b.pos>=0&&b.pos<ex.ids.length)ex.pos=b.pos;
    if(Array.isArray(b.flags))ex.flags=ex.ids.filter(v=>b.flags.includes(v));
    if(submit)return this.finish(ex,false);
    this.run('UPDATE exams SET info=? WHERE id=?',txt(ex),ex.id);return ex;
  }
  finish(ex,timeout,results=null){
    if(ex.ended)return ex;
    const prior=this.exam(ex.id);
    if(prior.ended)return prior;
    if(!results&&ex.ids.some(id=>this.get(id).lab&&ex.answers[id]?.trim())){
      if(prior.pendingAt)return prior;
      // Seal the last saved paper before any slow compilation. It survives a restart.
      ex.pendingAt=Math.min(Date.now(),ex.end);ex.timeout=timeout;
      this.run('UPDATE exams SET info=? WHERE id=?',txt(ex),ex.id);
      return ex;
    }
    return this.transaction(()=>{
      const orig=this.exam(ex.id);if(orig.ended)return orig;
      ex.ended=ex.pendingAt||Math.min(Date.now(),ex.end);delete ex.pendingAt;
      ex.timeout=timeout;ex.right=0;ex.skips=0;ex.keys={};ex.codeResults={};
      for(const id of ex.ids){
        const q=this.get(id),v=ex.answers[id],skip=q.lab?!v?.trim():!complete(q,v);
        const result=results?.get(id);
        if(q.lab&&!skip)valid(result,'试卷正在评测。');
        const ok=!skip&&(q.lab?result.verdict==='AC'&&result.total===fullCount(q)&&result.passed===result.total:correct(q,v)===true);
        if(ok)ex.right++;if(skip)ex.skips++;
        ex.keys[id]=skip?'SKIP':ok?'AC':result?.verdict||'WA';
        const attempt=this.record(id,'exam',v??'',skip?null:ok,ex.keys[id],result?.ms||0,q.lab?result?.passed||0:null,q.lab?result?.total??fullCount(q):null,ex.id,result);
        if(q.lab)ex.codeResults[id]={attempt,passed:result?.passed||0,total:result?.total??fullCount(q),log:result?.log?.slice(0,3000)||''};
      }
      ex.score=examScore(ex.right,ex.ids.length);
      this.run('UPDATE exams SET info=?,finished=1 WHERE id=?',txt(ex),ex.id);
      if(timeout)this.set('pendingResult',ex.id);
      return ex;
    });
  }
  async gradePending(id,judge){
    const ex=this.exam(id);
    if(ex.ended||!ex.pendingAt)return ex;
    if(this.grading)return this.grading;
    this.grading=(async()=>{
      const results=new Map();
      for(const qid of ex.ids){
        const q=this.get(qid),source=ex.answers[qid];
        if(!q.lab||!source?.trim())continue;
        const r=Buffer.byteLength(source)>16384?{mode:'judge',verdict:'CE',log:'Source exceeds the 16 KiB limit.',passed:0,total:fullCount(q),cases:[],ms:0,compileMs:0}:await judge.run(q,source,'judge');
        results.set(qid,r);
      }
      return this.finish(ex,ex.timeout,results);
    })();
    try{return await this.grading}finally{this.grading=null}
  }
  close(){this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');this.db.close()}
}
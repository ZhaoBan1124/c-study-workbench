import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
import {check, text, parseLibrary, newScratch, grade, theory, shuffle} from './library.mjs';

const stringify = JSON.stringify;
const parse = JSON.parse;
const summary = ({id,kind,group,title})=>({id,kind,group,title});
const fresh = q=>({source:q?.kind==='lesson'?q.example:'',input:q?.kind==='lesson'?q.input:'',
  notes:'',answers:[],star:false,status:'new'});
const byId=(rows)=>Object.fromEntries(rows.map(row=>[row.item,parse(row.body)]));
const defaults={language:'en',theme:'system',accent:'blue',zoom:100,window:'auto',hz:0,smooth:true,assist:0};
export class Desk {
  constructor(folder){
    mkdirSync(folder,{recursive:true});
    this.db=new DatabaseSync(join(folder,'workbench.sqlite3'));
    this.db.exec(`
      PRAGMA foreign_keys=ON;
      PRAGMA busy_timeout=3000;
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS profile(
        id TEXT PRIMARY KEY, name TEXT NOT NULL, folded TEXT UNIQUE NOT NULL,
        salt BLOB NOT NULL, signature BLOB NOT NULL, prefs TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS local(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS library(
        owner TEXT NOT NULL, item TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(owner,item)
      );
      CREATE TABLE IF NOT EXISTS draft(
        owner TEXT NOT NULL, item TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(owner,item)
      );
      CREATE TABLE IF NOT EXISTS event(
        id INTEGER PRIMARY KEY, owner TEXT NOT NULL, item TEXT NOT NULL, time INTEGER NOT NULL,
        kind TEXT NOT NULL, verdict TEXT NOT NULL, body TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS events ON event(owner,id);
      CREATE TABLE IF NOT EXISTS exam(owner TEXT PRIMARY KEY, body TEXT NOT NULL);
      PRAGMA user_version=1;`);
    this.attempts=0; this.nextTry=0;
    this.owner=this.setting('automatic')||null;
    if(this.owner&&!this.one('SELECT id FROM profile WHERE id=?',this.owner)) this.owner=null;
    this.session=randomUUID();
  }
  close(){this.db.close()}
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
    this.transaction(()=>{
      if(create===true){
        check(!row,'That name is already in use.');
        this.write('INSERT INTO profile VALUES(?,?,?,?,?,?)',id,clean,folded,salt,sig,stringify({...defaults,language:language==='zh'?'zh':'en'}));
      }else if(!row||!timingSafeEqual(sig,row.signature)){
        if(++this.attempts>=5)this.nextTry=Date.now()+5000;
        check(false,'Check your name and password.');
      }
      this.setting('automatic',automatic===true?id:'');
    });
    this.attempts=this.nextTry=0;
    this.owner=id;this.session=randomUUID();
    return this.home();
  }
  signOut(){
    this.setting('automatic','');this.owner=null;this.session=randomUUID();
    return this.home();
  }
  preferences(prefs){
    const p={...defaults,...prefs};
    const [width,height]=String(p.window).split('x').map(Number);
    check(['en','zh'].includes(p.language)&&['system','light','dark'].includes(p.theme)
      && ['blue','teal','violet','rose','amber','slate','sky','leaf'].includes(p.accent)
      && Number.isInteger(p.zoom)&&p.zoom>=65&&p.zoom<=175
      && (p.window==='auto'||p.window==='max'||(typeof p.window==='string'&&/^\d{3,4}x\d{3,4}$/.test(p.window)&&width>=800&&width<=7680&&height>=540&&height<=4320))
      && Number.isInteger(p.hz)&&(p.hz===0||p.hz>=30&&p.hz<=320)
      && typeof p.smooth==='boolean'&&[0,1,2].includes(p.assist),'Choose values from the settings panel.');
    const saved=Object.fromEntries(Object.keys(defaults).map(k=>[k,p[k]]));
    this.write('UPDATE profile SET prefs=? WHERE id=?',stringify(saved),this.owner);
    this.setting('language',saved.language);
    return saved;
  }
  import(data){
    const batch=parseLibrary(data);
    return this.transaction(()=>{
      let inserted=0,skipped=0;
      for(const q of batch){
        const old=this.one('SELECT body FROM library WHERE owner=? AND item=?',this.owner,q.id);
        if(old){
          check(old.body===stringify(q),'An ID belongs to a different item. Use a new ID for the changed item.');
          skipped++;
        }else{
          this.write('INSERT INTO library VALUES(?,?,?)',this.owner,q.id,stringify(q));inserted++;
        }
      }
      return {inserted,skipped};
    });
  }
  list(){
    return this.many(`SELECT l.body, d.body AS progress FROM library l
       LEFT JOIN draft d ON d.owner=l.owner AND d.item=l.item WHERE l.owner=? ORDER BY l.rowid`,this.owner)
      .map(row=>{
        const {star=false,status='new'}=parse(row.progress||'{}');
        return {...summary(parse(row.body)),star,status};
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
      exam:active?{count:active.ids.length,until:active.until}:null,
      stats:this.one(`SELECT count(*) attempts,coalesce(sum(verdict IN ('AC','PASS','DONE')),0) passed
        FROM event WHERE owner=? AND kind IN ('judge','quiz','lesson','exam-item')`,this.owner)};
  }
  item(id){
    if(id==='@scratch')return newScratch();
    const row=this.one('SELECT body FROM library WHERE owner=? AND item=?',this.owner,text(id,64,true));
    check(row,'This item is not in your library.');
    return parse(row.body);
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
      saved.status='new';saved.answers=[];
    }
    if(typeof patch.star==='boolean')saved.star=patch.star;
    for(const [key,size] of [['input',65536],['source',16384],['notes',32000]]){
      if(Object.hasOwn(patch,key))saved[key]=text(patch[key],size);
    }
    if(patch.answers!==undefined){
      grade(q,patch.answers);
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
    if(!lesson)state.answers=answer;
    this.save(q,state);this.addEvent(q.id,kind,verdict,{answer});
    return verdict;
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
      return {...summary(q),prompt:q.prompt,choices:q.choices,blanks:q.kind==='fill'?q.answers.length:0};
    });
    return {...e,items,now:Date.now()};
  }
  startExam({groups,types,minutes,count}){
    check(!this.currentExam(),'Finish the current exam first.');
    check(Number.isInteger(count)&&count>0&&count<=100&&Number.isInteger(minutes)&&minutes>0&&minutes<=240,'Choose 1–100 questions and 1–240 minutes.');
    check(Array.isArray(groups)&&Array.isArray(types),'Select groups and question types.');
    const candidates=this.list().filter(q=>theory.includes(q.kind)&&types.includes(q.kind)&&groups.includes(q.group));
    check(candidates.length,'No questions match these filters.');
    const ids=shuffle(candidates.map(q=>q.id)).slice(0,count);
    const exam={key:randomUUID(),ids,answers:ids.map(()=>[]),flags:ids.map(()=>false),pos:0,until:Date.now()+60000*minutes};
    this.write('INSERT INTO exam VALUES(?,?)',this.owner,stringify(exam));
    return this.examView(exam);
  }
  examAction({key,index,next,answer,flag,finish=false}={}){
    return this.transaction(()=>{
      const e=this.currentExam();
      check(e&&(!key||key===e.key),'This exam has already closed.');
      const expired=Date.now()>=e.until;
      if(!expired&&index!==undefined){
        check(Number.isInteger(index)&&index>=0&&index<e.ids.length,'Unknown question.');
        if(answer!==undefined){grade(this.item(e.ids[index]),answer);e.answers[index]=answer}
        if(typeof flag==='boolean')e.flags[index]=flag;
        if(Number.isInteger(next)&&next>=0&&next<e.ids.length)e.pos=next;
      }
      if(!expired&&!finish){
        this.write('UPDATE exam SET body=? WHERE owner=?',stringify(e),this.owner);
        return this.examView(e);
      }
      const results=e.ids.map((id,i)=>this.mark(this.item(id),'exam-item',e.answers[i]));
      const score=Math.round(100*results.filter(r=>r==='PASS').length/results.length);
      this.write('DELETE FROM exam WHERE owner=?',this.owner);
      const result={score,ids:e.ids,answers:e.answers,results,expired};
      const record=this.addEvent('@exam','exam',score+'%',result);
      return {...result,record,done:true};
    });
  }
}

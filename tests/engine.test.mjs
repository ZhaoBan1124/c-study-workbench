import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,readdirSync,mkdtempSync,rmSync,realpathSync,existsSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {start,profileDirectory,portableProfile} from '../engine/server.mjs';
import {services,compareVersions,latestRelease} from '../engine/companion.mjs';
import {Desk} from '../engine/store.mjs';
import {Study} from '../engine/storage.mjs';
import {convertWorkbench} from '../engine/transition.mjs';
import {examScore,examTotals} from '../engine/exam-pool.mjs';
import {submissionChecks} from '../engine/checkpoints.mjs';
import {Judge,compare} from '../engine/judge.mjs';
import {parseLibrary,grade} from '../engine/library.mjs';
import {FrameClock} from '../ui/frame.js';
import {releaseStage,matchScore,similarRanges,bestMatches} from '../ui/study-tools.js';
import {library,source} from './fixtures.mjs';
import {contractWarning} from '../ui/intent.mjs';
const temp=(t,dispose)=>{
  const dir=mkdtempSync(join(tmpdir(),'cw-qa-'));
  t.after(()=>{dispose();const absolute=realpathSync.native(dir);if(dirname(absolute)!==realpathSync.native(tmpdir())||!/^cw-qa-[a-z0-9]{6}$/i.test(basename(absolute)))throw Error('Unexpected temporary folder');rmSync(absolute,{recursive:true,force:true,maxRetries:4})});
  return dir;
};
test('legacy account reader, independent profiles and offline persistence',t=>{
  let db;
  const root=temp(t,()=>db?.close());
  db=new Desk(root);
  const alice={name:'Ink',password:randomUUID(),create:true,automatic:true};
  assert.equal(db.home().exists,false);
  assert.deepEqual(db.sign(alice).items,[]);
  assert.equal(db.item('@scratch').kind,'scratch');
  assert.deepEqual(db.import(library()),{inserted:7,skipped:0});
  assert.deepEqual(db.import(library()),{inserted:0,skipped:7});
  db.edit('ribbon',{star:true,notes:'polish',source,input:'2'});
  db.preferences({language:'zh',hz:30,assist:2});
  assert.equal(db.mark(db.item('ink'),'quiz',[0]),'FAIL');
  assert.equal(db.list().find(i=>i.id==='ink').status,'wrong');
  db.edit('ink',{reset:true});
  assert.equal(db.history().rows.length,1);
  db.close();db=new Desk(root);
  assert.equal(db.home().prefs.hz,30);
  assert.equal(db.home().signed,true);
  assert.equal(db.state(db.item('ribbon')).notes,'polish');
  db.signOut();db.sign({...alice,name:'Everyday',password:randomUUID()});
  assert.deepEqual(db.list(),[]);
  assert.equal(db.history().rows.length,0);
  assert.throws(()=>db.item('ribbon'));
  db.signOut();
  assert.throws(()=>db.sign({...alice,create:false,password:randomUUID()}));
  db.sign({...alice,create:false,automatic:false});
  assert.equal(db.state(db.item('ribbon')).source,source);
  db.close();db=new Desk(root);
  assert.equal(db.home().signed,false);
});
test('invalid import or conflicting ID rolls back the entire batch',t=>{
  let desk;desk=new Desk(temp(t,()=>desk?.close()));
  desk.sign({create:true,name:'QA',password:randomUUID()});
  const first=library().items[0];
  desk.import({format:'c-study/v1',items:[first]});
  assert.throws(()=>desk.import({format:'c-study/v1',items:[library().items[1],{...first,prompt:'changed'}]}));
  assert.equal(desk.list().length,1);
  for(const obj of [
    {items:[]},{format:'c-study/v1',items:[first,first]},
    {format:'c-study/v1',items:[{...first,extra:'x'}]},
    {format:'c-study/v1',items:[{...first,example:'a'.repeat(16385)}]},
    {format:'c-study/v1',items:[{...library().items[2],answers:[0,0]}]},
    {format:'c-study/v1',items:[{...library().items[5],tests:[],samples:[]}]}
  ])assert.throws(()=>parseLibrary(obj));
});
test('four answer formats, exact matching and alternative spellings',()=>{
  const [,a,b,c,d]=parseLibrary(library());
  for(const [q,v,w] of [[a,[1],[0]],[b,[2,0],[2]],[c,[false],[]],[d,[' Satin ','dusk'],['satin','Dusk']]]){
    assert.equal(grade(q,v),true);assert.equal(grade(q,w),false);
  }
  assert.equal(compare('glaze\r\n','glaze'),true);
  assert.equal(compare('glaze ','glaze'),false);
  assert.equal(compare('glaze','glaze',true),false);
  assert.equal(compare('glaze\n\n','glaze'),false);
});
test('exam filtering, resume, grading and timer expiry',t=>{
  let db;db=new Desk(temp(t,()=>db?.close()));
  db.sign({create:true,name:'Exam',password:randomUUID()});db.import(library());
  const spec={groups:['Studio','Workshop'],types:['choice','boolean'],minutes:10,count:99};
  let exam=db.startExam(spec);
  assert.equal(exam.items.length,2);assert(!exam.items.some(i=>'answers' in i));
  assert.throws(()=>db.startExam(spec));
  for(const [i,q] of exam.items.entries())db.examAction({key:exam.key,index:i,flag:true,answer:q.kind==='boolean'?[false]:[1]});
  assert.deepEqual(db.examAction().flags,[true,true]);
  const result=db.examAction({finish:true});
  assert.equal(result.score,100);
  assert.equal(db.detail(result.record).ids.length,2);
  exam=db.startExam({...spec,groups:['Studio']});
  assert.equal(exam.ids.length,1);
  const expired=db.currentExam();expired.until=Date.now()-500;
  db.write('UPDATE exam SET body=? WHERE owner=?',JSON.stringify(expired),db.owner);
  const closed=db.examAction({key:exam.key,index:0,answer:[1]});
  assert.equal(closed.expired,true);
  assert.equal(closed.score,0);assert(!db.currentExam());
});
test('frame pacing honors 30, 60, 165 and 320 Hz targets',()=>{
  for(const hz of [30,60,165,320]){
    let callback,frames=0;
    const clock=new FrameClock(fn=>{callback=fn;return 1},()=>{});
    clock.configure(hz,320);
    function tick(){frames++;clock.request(tick)}
    clock.request(tick);
    for(let i=0;i<3200;i++)callback(i*1000/320);
    assert(Math.abs(frames-10*hz)<=1);
  }
});
test('Clang C17 and isolated execution across programs, drivers and all verdicts',async t=>{
  const judge=new Judge();t.after(()=>judge.close());
  const [q,fn]=parseLibrary(library()).slice(-2);
  const cases=[
    [q,source,'judge','AC'],[fn,fn.solution,'judge','AC'],[q,source.replace('ribbon','brim'),'judge','WA'],
    [q,'int main(void) {','judge','CE'],[q,'int main(void){return 3;}','judge','RE'],
    [q,'int main(void){for(;;){} }','judge','TLE'],
    [q,'#include <stdio.h>\nint main(void){ for(int i=0;i<140000;i++)putchar(42); }','judge','RE'],
    [q,source,'sample','AC'],[q,source,'inspect','CHECKED']
  ];
  for(const [item,code,mode,verdict] of cases){
    const v=await judge.run(item,code,mode);
    assert.equal(v.verdict,verdict);
    if(verdict==='AC')assert.equal(v.passed,v.total);
  }
  const out=await judge.run(q,source,'custom','84');
  assert.equal(out.verdict,'OK');assert.equal(out.cases[0].stdout,'ribbon.84\n');
  const abort=new AbortController();
  const run=judge.run(q,'int main(void){for(;;){} }','custom','',abort.signal);
  setTimeout(()=>abort.abort(),30);
  await assert.rejects(run);
  assert.equal((await judge.run(fn,fn.solution,'judge')).verdict,'AC');
});
test('local HTTP workflow uses the released catalogue, templates and an isolated session',async t=>{
  let app;app=await start(temp(t,()=>app?.close()));
  const post=async(path,data={},session='')=>{
    const r=await fetch(app.url+'api/'+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:new URL(app.url).origin,'X-Study':'local','X-Study-Session':session},body:JSON.stringify(data)});
    return {status:r.status,value:await r.json()};
  };
  assert.equal((await post('auth/boot')).value.first,true);
  const session=(await post('auth/register',{name:'Workshop',password:randomUUID()})).value.ticket;
  assert(session);
  const call=async(path,data={})=>{const r=await post(path,data,session);assert.equal(r.status,200,path+' '+(r.value?.error||''));return r.value};
  const state=await call('state');
  assert.equal(state.bank.length,433);
  assert.equal((await call('libraries')).length,0);
  assert.equal((await call('import',{rows:library(),filename:'Workshop.json'})).added,7);
  const {bank}=await call('state');
  const byKey=k=>bank.find(q=>q.imported&&q.no===k);
  assert.equal(bank.length,440);
  assert.equal((await call('answer',{id:byKey('ink').id,value:'B'})).pass,true);
  const run=await call('run',{id:byKey('ribbon').id,mode:'judge',code:source,input:''});
  assert.equal(run.result.verdict,'AC');
  const pin=byKey('pin');
  assert.equal((await call('run',{id:pin.id,mode:'judge',code:pin.reference,input:''})).result.verdict,'AC');
  assert.equal((await call('history')).count,3);
  const [b]=await call('libraries');
  assert.equal(b.items.length,7);
  await call('library/delete',{id:b.id,confirmed:true,exclusive:7});
  assert.equal((await call('state')).bank.length,433);
  await call('auth/exit');
  assert.equal((await post('history',{},session)).status,401);
});

test('batch feedback grades changed answers once and keeps profiles separate',t=>{
  let db;db=new Desk(temp(t,()=>db?.close()));
  db.sign({create:true,name:'Offline desk',password:randomUUID()});db.import(library());
  db.edit('ink',{answers:[1]});db.edit('thread',{answers:[0,2]});db.edit('glaze',{answers:['satin','']});
  const keys=['ink','thread','glaze'];
  assert.equal(db.history().rows.length,0);
  assert.deepEqual(db.gradeSet(keys).map(r=>r.verdict),['PASS','PASS']);
  assert.equal(db.gradeSet(keys).length,0);
  db.edit('glaze',{answers:['satin','dusk']});assert.equal(db.gradeSet(keys)[0].verdict,'PASS');
  db.visit('palette');db.visit('palette');assert.equal(db.activity().visits.length,1);
  assert.equal(db.activity().events.length,3);
  db.edit('glaze',{answers:['satin','dusk']});
  assert.equal(db.gradeSet(keys).length,1);
  assert.equal(db.gradeSet(keys).length,0);
  db.signOut();db.sign({create:true,name:'Second desk',password:randomUUID()});
  assert.deepEqual(db.activity(),{events:[],visits:[]});
});
test('combined exams seal edits before grading, survive restart and do not replace practice',async t=>{
  let db;const folder=temp(t,()=>db?.close());
  const judge=new Judge();t.after(()=>judge.close());
  db=new Desk(folder);
  const localPassword=randomUUID();
  db.sign({create:true,name:'Test board',automatic:true,password:localPassword});db.import(library());
  db.edit('ribbon',{source:'// practice',notes:'Keep these notes.'});
  db.edit('ink',{answers:[0]});
  const spec={includeCode:true,groups:['Studio'],types:['choice'],count:1,
    codeGroups:['Studio','Workshop'],codeTypes:['program','function'],codeCount:2,minutes:20};
  const exam=db.startExam(spec);
  assert.equal(exam.ids.length,3);
  assert(exam.items.every(q=>!('answers' in q)&&!('tests' in q)&&!('solution' in q)));
  for(const [index,id] of exam.ids.entries()){
    db.examAction({key:exam.key,index,next:index,answer:id==='ink'?[1]:db.item(id).solution});
  }
  assert.equal(db.history().rows.length,0);
  assert(db.examAction({key:exam.key,finish:true}).sealed);
  db.close();db=new Desk(folder);
  assert.equal(db.currentExam().pos,2);
  assert(db.examAction({key:exam.key,index:0,answer:[0]}).sealed);
  const verifyBlocked=()=>{
    assert.throws(()=>db.signOut(exam.key));
    assert.throws(()=>db.deleteCurrent({confirmed:true,current:localPassword}));
    assert.equal(db.currentExam().key,exam.key);
  };
  verifyBlocked();
  const pending=db.gradePending(exam.key,judge);
  verifyBlocked();
  const [first,other]=await Promise.all([pending,db.gradePending(exam.key,judge)]);
  assert.equal(first.score,100);assert.equal(first.record,other.record);
  assert.equal(db.history().rows.length,4);
  assert.equal(db.examAction({key:exam.key,finish:true}).record,first.record);
  assert.equal(db.state(db.item('ribbon')).source,'// practice');
  assert.equal(db.state(db.item('ribbon')).notes,'Keep these notes.');
  assert.deepEqual(db.state(db.item('ink')).answers,[0]);
  const single=db.startExam({...spec,includeTheory:false,codeTypes:['function']});
  assert.equal(single.items.length,1);
  db.examAction({key:single.key,index:0,answer:'int peg(int n){ return n; }'});
  const saved=db.currentExam();saved.until=Date.now()-50;
  db.write('UPDATE exam SET body=? WHERE owner=?',JSON.stringify(saved),db.owner);
  assert(db.examAction({key:single.key,index:0,answer:db.item('pin').solution}).sealed);
  const late=await db.gradePending(single.key,judge);
  assert(late.expired);assert.deepEqual(late.results,['WA']);assert.equal(late.score,0);
  assert(!db.currentExam());
});
test('hints distinguish an unrelated call from comments and strings',()=>{
  const spec={fn:true,expectsPrint:false,expectsRead:false,mainSupplied:true,en:true};
  for(const source of ['int peg(int n){puts','int peg(int n){printf("tag");return n;}','int peg(int n){scanf\n}']){
    assert(contractWarning({...spec,source}).intent);
  }
  assert.equal(contractWarning({...spec,source:'int peg(int n){/* puts */ const char *s="printf";return n;}'}),null);
  assert.equal(contractWarning({...spec,expectsPrint:true,source:'void line(){puts("ok");}'}),null);
});

test('uneven display callbacks keep their phase without duplicate paints or a long backlog',()=>{
  for(const hz of [30,48,60,75,90,100,120,144,165]){
    let fn,delivered=0,available=0,last=-1;
    const clock=new FrameClock(f=>{fn=f;return 1},()=>{});
    clock.configure(hz,165);
    function animate(t){
      assert(t>last);last=t;delivered++;
      clock.request(animate);
    }
    clock.request(animate);
    for(let i=0;i<1650;i++){
      if(i%19===1||i%19>=15||i%23===8)continue;
      available++;fn(i*1000/165);
    }
    const expected=Math.min(hz,available/10);
    assert(Math.abs(delivered/10-expected)<=1,hz+' Hz after uneven callbacks');
    const count=delivered;
    fn(25000);fn(25000);assert.equal(delivered,count+1);
    clock.configure(30,165);
    const start=delivered;
    for(let i=0;i<165;i++)fn(26000+1000*i/165);
    assert(Math.abs(delivered-start-30)<=1);
  }
});

test('multi-syllable search, alternative readings, tones, typos and exact text offsets',()=>{
 for(const [name,queries] of [
   ['自动换行',['zidonghuanhang','zidonghuanxing','zdhh','zidnghaunhang']],
   ['运行',['yunxing','yùn xíng']],['打印一行文字',['yihang','dǎ yìn']],
   ['刷新率',['shuaxinlv','shuāxīnlǜ','shuā xīn lǜ','shuaxinlü']],
   ['重置',['chongzhi','zhongzhi']],['设置',['shezhi','sz']],
   ['Practice notes',['pratice','prcatice','practcie']],['Settings',['setings','setitngs']]
 ]){
    for(const query of queries)assert(matchScore(name,query)>0,name+' '+query);
 }
 for(const [value,key] of [['一行','yihang'],['自动换行','zdhh'],['刷新率','shuaxinlv'],['重置','chongzhi']]){
    const input='😃 '+value+' + '+value+'!';
    const hits=similarRanges(input,key);
    assert.deepEqual(hits.map(r=>input.slice(r.from,r.to)),[value,value]);
 }
 const group=['Settings','Setings'];
 assert.deepEqual(bestMatches(group,t=>matchScore(t,'settings')),['Settings']);
 assert.deepEqual(bestMatches(group.slice(1),t=>matchScore(t,'settings')),['Setings']);
 assert.deepEqual(bestMatches(group,t=>matchScore(t,'nonexistent11')),[]);
 assert(!matchScore('运行','zzzzzzzz'));
});

test('confirmed deletion removes exactly one local profile and clears its saved state',t=>{
  let db;
  const dir=temp(t,()=>db?.close());
  db=new Desk(dir);
  const keep={name:'Mint',password:randomUUID(),create:true,automatic:true};
  const drop={name:'Slate',password:randomUUID(),create:true,automatic:true};
  const seed=user=>{
    db.sign(user);db.import(library());
    db.edit('ribbon',{star:true,source,input:'m',notes:user.name});
    db.edit('@scratch',{source,input:'m',notes:user.name});
    db.mark(db.item('ink'),'quiz',[1]);db.visit('palette');
    db.startExam({groups:[db.item('ink').group],types:['choice'],minutes:12,count:1});
    return db.owner;
  };
  const first=seed(keep);
  const before=db.home();
  assert.throws(()=>db.signOut(),/exam status changed/i);
  assert.throws(()=>db.signOut('old-key'),/exam status changed/i);
  db.signOut(before.exam.key);
  const second=seed(drop),session=db.session;
  const confirm={confirmed:true,current:drop.password};
  const tally=owner=>{
    const result=['draft','event','daily_lesson','exam'].map(k=>db.one('SELECT count(*) AS n FROM '+k+' WHERE owner=?',owner).n);
    const file=join(dir,'libraries',owner,'library.sqlite3');
    if(!existsSync(file))return result.concat(0);
    const lib=new DatabaseSync(file,{readOnly:true});
    try{return result.concat(lib.prepare('SELECT count(*) AS n FROM library').get().n)}
    finally{lib.close()}
  };
  const activeCounts=tally(second);
  assert(activeCounts.every(x=>x>0));
  assert.throws(()=>db.deleteCurrent(confirm),/unfinished exam/);
  assert.deepEqual(tally(second),activeCounts);
  assert.equal(db.session,session);
  db.examAction({finish:true});
  const counts=tally(second);
  assert.equal(counts[3],0);
  assert(counts[1]>activeCounts[1]);
  for(const payload of [{current:drop.password},{confirmed:true,current:keep.password},{...confirm,id:first}])
    assert.throws(()=>db.deleteCurrent(payload));
  db.db.exec("CREATE TEMP TRIGGER reject_change BEFORE DELETE ON profile BEGIN SELECT RAISE(ABORT,'test'); END");
  assert.throws(()=>db.deleteCurrent(confirm));
  assert.equal(db.session,session);
  assert.deepEqual(tally(second),counts);
  db.db.exec('DROP TRIGGER reject_change');
  const result=db.deleteCurrent(confirm);
  assert(result.deleted&&!result.signed&&result.exists);assert.notEqual(db.session,session);
  assert(!db.setting('automatic'));assert(tally(second).every(x=>x===0));
  assert.deepEqual(tally(first),activeCounts);
  assert(!db.one('SELECT 1 FROM profile WHERE id=?',second));
  db.close();db=new Desk(dir);assert(!db.home().signed);
  assert.throws(()=>db.sign({...drop,create:false}));
  const remaining=db.sign({...keep,create:false});
  assert.deepEqual(remaining.items,before.items);assert.deepEqual(remaining.stats,before.stats);
  assert.equal(db.state(db.item('ribbon')).notes,keep.name);
  assert.equal(db.currentExam().key,before.exam.key);
  db.signOut(before.exam.key);const fresh=db.sign(drop);
  assert(!fresh.items.length&&!fresh.exam&&!fresh.stats.attempts&&fresh.session!==session);
  assert.equal(db.state(db.item('@scratch')).notes,'');
  db.deleteCurrent(confirm);
  db.sign({...keep,create:false});
  assert.throws(()=>db.deleteCurrent({confirmed:true,current:keep.password}),/unfinished exam/);
  db.examAction({finish:true});
  assert.equal(db.deleteCurrent({confirmed:true,current:keep.password}).exists,false);
  assert.equal(db.one('PRAGMA integrity_check').integrity_check,'ok');
});

test('optional explanations, per-owner files, rollback and deletion recovery',t=>{
  let db;const dir=temp(t,()=>db?.close());
  db=new Desk(dir);
  const person=label=>({name:label,password:randomUUID(),create:true,automatic:true});
  const first=person('Indigo'),next=person('Sienna');
  const pack=(...items)=>({format:'c-study/v1',items});
  const q={...library().items[1],prompt:'Profile A only',explanation:undefined};
  db.sign(first);
  const a=db.owner,file=id=>join(dir,'libraries',id,'library.sqlite3');
  for(const content of [undefined,null,'','   ','\t\n']){
    assert.equal(parseLibrary(pack({...q,explanation:content}))[0].explanation,'');
  }
  assert.throws(()=>parseLibrary(pack({...q,explanation:[]})));
  assert.throws(()=>parseLibrary(pack({...q,explanation:'one',analysis:'two'})));
  assert.equal(db.import(pack(q)).inserted,1);
  db.edit(q.id,{star:true,notes:'preserve'});
  assert.equal(db.item(q.id).explanation,'');
  const explain='The answer is second.\n<safe text> & symbols';
  const withText={...q,explanation:explain};
  assert.throws(()=>db.import(pack(withText,{...library().items[2],answers:['bad']})));
  assert.equal(db.item(q.id).explanation,'');
  assert.deepEqual(db.import(pack({...q,'解析':explain})),{inserted:0,updated:1,skipped:0});
  assert.equal(db.item(q.id).explanation,explain);
  assert.throws(()=>db.import(pack({...q,explanation:'different'})));
  assert.equal(db.import(pack(q)).skipped,1);
  assert.equal(db.state(q).notes,'preserve');
  assert.equal(db.state(q).star,true);
  assert(existsSync(file(a)));
  assert(!db.one("SELECT 1 FROM sqlite_master WHERE name='library'"));
  assert(!readFileSync(join(dir,'workbench.sqlite3')).includes(Buffer.from(q.prompt)));
  db.signOut();assert.equal(db.libraryDb,null);
  db.sign(next);const b=db.owner;assert.notEqual(a,b);
  assert.equal(db.home().items.length,0);assert.throws(()=>db.item(q.id));
  const other={...q,prompt:'Only visible to B',analysis:'independent'};
  db.import(pack(other));assert.equal(db.item(q.id).explanation,'independent');
  assert.notEqual(file(a),file(b));assert(!readFileSync(file(b)).includes(Buffer.from(q.prompt)));
  assert(!readFileSync(file(a)).includes(Buffer.from(other.prompt)));
  db.close();db=new Desk(dir);
  assert.equal(db.owner,b);assert.equal(db.item(q.id).prompt,other.prompt);
  const sentinel=join(dirname(file(b)),'manual.txt');
  writeFileSync(sentinel,'keep');
  const remove={confirmed:true,current:next.password};
  assert.throws(()=>db.deleteCurrent(remove));
  assert.equal(readFileSync(sentinel,'utf8'),'keep');unlinkSync(sentinel);
  db.finishRemoval=()=>false;
  assert.equal(db.deleteCurrent(remove).cleanupPending,true);assert(existsSync(file(b)));
  db.close();db=new Desk(dir);
  assert(!existsSync(dirname(file(b)))&&existsSync(file(a)));
  assert(!db.home().signed);
  db.sign(next);assert.equal(db.list().length,0);db.signOut();
  db.sign({...first,create:false});
  assert.equal(db.item(q.id).explanation,explain);
  assert.equal(db.item(q.id).prompt,q.prompt);
});

test('older shared question table is split without exchanging IDs or progress',t=>{
  let db;const dir=temp(t,()=>db?.close());db=new Desk(dir);
  const users=['Cobalt','Ochre'].map(name=>({name,password:randomUUID(),create:true}));
  const owners=users.map(spec=>{db.sign(spec);const id=db.owner;db.signOut();return id});
  db.db.exec('CREATE TABLE library(owner TEXT NOT NULL,item TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(owner,item))');
  const base=parseLibrary(library())[1];
  for(const [i,user] of users.entries()){
    const row={...base,title:user.name,prompt:'Migrated '+user.name,explanation:'Reason '+i};
    db.write('INSERT INTO library VALUES(?,?,?)',owners[i],base.id,JSON.stringify(row));
    db.write('INSERT INTO draft VALUES(?,?,?)',owners[i],base.id,JSON.stringify({notes:'Plan '+i}));
  }
  db.close();db=new Desk(dir);
  assert(!db.one("SELECT 1 FROM sqlite_master WHERE name='library'"));
  for(const [i,user] of users.entries()){
    db.sign({...user,create:false});
    assert.equal(db.item(base.id).explanation,'Reason '+i);
    assert.equal(db.state(base).notes,'Plan '+i);
    assert.equal(db.list()[0].title,user.name);db.signOut();
  }
});

test('overlapping libraries retain shared items, mixed exam results and other profiles',t=>{
  let desk;const dir=temp(t,()=>desk?.close());desk=new Desk(dir);
  const [first,second]=['Tea','Coffee'].map(name=>({name,password:randomUUID(),create:true}));
  const pack=(...items)=>({format:'c-study/v1',items});
  const [,a,shared,b]=library().items;
  const remove=bank=>({id:bank.id,exclusive:bank.items.length-bank.shared,confirmed:true});
  desk.sign(first);assert.deepEqual(desk.libraryGroups(),[]);
  const label='Local exercise.json';
  desk.import(pack(a,shared),label);
  const stale=remove(desk.libraryGroups()[0]);
  desk.import(pack(b,shared),label);
  desk.import(pack(shared,b),label);
  const [keep,drop]=desk.libraryGroups();
  assert.equal(desk.libraryGroups().length,2);
  assert.equal(keep.filename,label);assert.equal(keep.shared,1);
  assert.equal(drop.filename,label);assert.equal(drop.shared,1);
  assert.notEqual(keep.seq,drop.seq);assert.notEqual(keep.id,drop.id);
  for(const bad of [stale,{},null,{...remove(drop),confirmed:false},{...remove(drop),id:'@scratch'}]){
    assert.throws(()=>desk.removeLibrary(bad));
  }
  const before=desk.libraryGroups();assert.throws(()=>desk.import(pack({...b,prompt:'Other'}),'failed.json'));
  assert.deepEqual(before,desk.libraryGroups());
  for(const item of [a,b,shared]){
    desk.edit(item.id,{star:true,notes:item.title});
    desk.mark(desk.item(item.id),'quiz',item.answers);
  }
  const paper=desk.startExam({groups:['Studio','Workshop'],types:['choice','multiple','boolean'],count:3,minutes:40});
  assert.deepEqual(new Set(paper.ids),new Set([a.id,shared.id,b.id]));
  assert(desk.libraryGroups().every(entry=>entry.inUse));
  assert.throws(()=>desk.removeLibrary(remove(drop)));
  for(const [i,id] of paper.ids.entries())desk.examAction({key:paper.key,index:i,answer:desk.item(id).answers});
  const result=desk.examAction({key:paper.key,finish:true});
  const keepProgress=desk.history(shared.id);
  assert.equal(result.score,100);
  desk.signOut();desk.sign(second);
  desk.import(pack(a,shared),label);
  desk.edit(a.id,{notes:'Separate profile',star:true});
  const alone=desk.libraryGroups();
  assert.throws(()=>desk.removeLibrary(remove(drop)));
  desk.signOut();desk.sign({...first,create:false});
  desk.db.exec("CREATE TEMP TRIGGER interrupted_removal BEFORE DELETE ON main.event BEGIN SELECT RAISE(ABORT,'interrupted cleanup'); END");
  assert.throws(()=>desk.removeLibrary(remove(drop)),/interrupted cleanup/);
  desk.db.exec('DROP TRIGGER interrupted_removal');
  assert.deepEqual(desk.libraryGroups(),before);
  assert.equal(desk.item(a.id).prompt,a.prompt);assert.equal(desk.state(a).star,true);
  assert.deepEqual(desk.removeLibrary(remove(drop)).removed,[a.id]);
  assert.throws(()=>desk.removeLibrary(remove(drop)));assert.throws(()=>desk.item(a.id));
  assert.equal(desk.libraryGroups()[0].shared,0);
  assert.equal(desk.history(a.id).rows.length,0);assert.deepEqual(desk.history(shared.id),keepProgress);
  assert.equal(desk.state(shared).notes,shared.title);
  const review=desk.detail(result.record);
  assert.equal(review.score,100);assert.equal(review.ids[paper.ids.indexOf(a.id)],null);
  assert.equal(review.answers[paper.ids.indexOf(a.id)],null);
  assert.deepEqual(review.answers[paper.ids.indexOf(shared.id)],result.answers[paper.ids.indexOf(shared.id)]);
  desk.close();desk=new Desk(dir);desk.sign({...second,create:false});
  assert.deepEqual(desk.libraryGroups(),alone);assert.equal(desk.state(a).notes,'Separate profile');
  desk.signOut();desk.sign({...first,create:false});
  assert.equal(desk.list().length,2);assert.equal(desk.state(b).star,true);
  desk.removeLibrary(remove(desk.libraryGroups()[0]));
  assert.deepEqual(desk.list(),[]);assert.deepEqual(desk.libraryGroups(),[]);
  desk.import(pack(a),'New.json');assert.equal(desk.state(a).star,false);
  assert.equal(desk.state(a).notes,'');assert.equal(desk.history(a.id).rows.length,0);
});

test('upgrade recovers older batch boundaries and handles a fully shared library',t=>{
  let desk;const dir=temp(t,()=>desk?.close());desk=new Desk(dir);
  const user={name:'Lime',create:true,password:randomUUID()};
  desk.sign(user);
  const all=library(),first={...all,items:all.items.slice(0,3)},second={...all,items:all.items.slice(3)};
  const lesson=first.items[0];
  desk.import(first);desk.import(second);desk.visit(lesson.id);
  desk.libraryDb.exec('DROP TABLE bank_members;DROP TABLE bank_catalog');
  desk.close();desk=new Desk(dir);desk.sign({...user,create:false});
  const prior=desk.libraryGroups();
  assert.equal(prior.length,2);assert(prior.every(x=>x.created===0));
  desk.import(first,'Shared.json');
  const file=desk.libraryGroups()[0];assert.equal(file.shared,3);
  const saved=desk.activity().visits;
  assert.equal(saved.length,1);
  desk.removeLibrary({id:file.id,confirmed:true,exclusive:0});
  assert.deepEqual(desk.libraryGroups(),prior);assert.deepEqual(desk.activity().visits,saved);
  desk.removeLibrary({id:prior[1].id,confirmed:true,exclusive:3});
  assert.equal(desk.activity().visits.length,0);assert.equal(desk.list().length,4);
  assert.equal(desk.item(second.items.at(-1).id).solution,second.items.at(-1).solution);
});

test('release stage is independent of the checked out branch',()=>{
  assert.equal(releaseStage('v2.9.6-Demo').label,'Demo');
  assert.equal(releaseStage('2.9.5-demo').label,'Demo');
  assert.equal(releaseStage('v3.0.0-rc.1').label,'RC 1');
  assert.equal(releaseStage('v3.0.0').label,'Main');
});

test('setup languages and display settings stay with the selected account',t=>{
  let db;
  const root=temp(t,()=>db?.close());
  db=new Desk(root);
  const a={name:'First',password:randomUUID(),language:'en'};
  const b={name:'Second',password:randomUUID(),language:'zh'};
  db.sign({...a,create:true});
  db.preferences({language:'zh',theme:'dark',zoom:135,hz:30,wrap:false,grading:'set'});
  const before=db.preferences({accent:'teal'});
  assert.equal(before.zoom,135);
  assert.equal(db.signOut().language,'en');
  let initial=db.sign({...b,create:true}).prefs;
  assert.equal(initial.zoom,100);assert.equal(initial.theme,'system');
  const other=db.preferences({language:'en',theme:'light',accent:'violet',assist:2,zoom:80});
  assert.equal(db.signOut().language,'zh');
  assert.deepEqual(db.sign(a).prefs,before);db.signOut();
  db.close();db=new Desk(root);
  assert.deepEqual(db.sign(b).prefs,other);
  db.deleteCurrent({current:b.password,confirmed:true});
  assert.deepEqual(db.sign({...b,create:true}).prefs,initial);
  db.signOut();assert.deepEqual(db.sign(a).prefs,before);
});

test('stable, development and preview profiles stay separate, including a preview upgrade',t=>{
  const root=temp(t,()=>{});
  const legacy=join(root,'CStudyWorkbenchDemo','profiles');
  const preview=join(root,'CStudyWorkbenchPreview','profiles');
  const stable=profileDirectory(root,'stable');
  assert.equal(profileDirectory(root,'preview'),preview);
  new Desk(legacy).close();
  assert.equal(profileDirectory(root,'preview'),legacy);
  assert.notEqual(stable,legacy);assert.notEqual(stable,preview);
  new Desk(preview).close();
  assert.equal(profileDirectory(root,'preview'),preview);
  assert.notEqual(profileDirectory(root,'development'),preview);
});
test('portable release keeps accounts, backups and per-account libraries without sharing writes with previews',t=>{
  const root=temp(t,()=>{});
  const prior=profileDirectory(root,'preview'),stable=profileDirectory(root,'stable');
  assert.equal(portableProfile(root),stable);
  assert(!existsSync(stable));
  const owners=[randomUUID(),randomUUID()];
  const create=(name,value)=>{
    const f=join(prior,name);mkdirSync(dirname(f),{recursive:true});
    const db=new DatabaseSync(f);
    db.exec('CREATE TABLE data(v TEXT)');
    db.prepare('INSERT INTO data VALUES(?)').run(value);
    db.close();
  };
  create('账号.sqlite3','catalog');
  create('workbench.sqlite3','legacy');
  create('libraries/'+owners[0]+'/library.sqlite3','original');
  for(const id of owners){
    for(const name of ['进度','导入题库','学习记录-20261201150000-abcd'])create('用户/'+id+'/'+name+'.sqlite3',id);
  }
  writeFileSync(join(prior,'用户',owners[0],'other.txt'),'not a database');
  writeFileSync(join(prior,'local.json'),JSON.stringify({pid:process.pid}));
  assert.throws(()=>portableProfile(root),/Close the previous/);
  unlinkSync(join(prior,'local.json'));
  assert.equal(portableProfile(root),stable);
  const check=(name,value)=>{
    const f=join(stable,name);assert(existsSync(f));
    const db=new DatabaseSync(f,{readOnly:true});
    try{assert.equal(db.prepare('SELECT v FROM data').get().v,value)}finally{db.close()}
  };
  check('账号.sqlite3','catalog');check('workbench.sqlite3','legacy');
  check('libraries/'+owners[0]+'/library.sqlite3','original');
  assert(!existsSync(join(stable,'用户',owners[0],'other.txt')));
  for(const id of owners){
    for(const name of ['进度','导入题库','学习记录-20261201150000-abcd'])check('用户/'+id+'/'+name+'.sqlite3',id);
  }
  const preview=new DatabaseSync(join(prior,'账号.sqlite3'));preview.exec("UPDATE data SET v='changed'");preview.close();
  assert.equal(portableProfile(root),stable);
  check('账号.sqlite3','catalog');
});
test('invalid portable source never commits an incomplete upgrade or replaces an existing profile',t=>{
  const root=temp(t,()=>{}),prior=join(root,'CStudyWorkbenchDemo','profiles');
  const stable=profileDirectory(root,'stable');
  mkdirSync(prior,{recursive:true});writeFileSync(join(prior,'workbench.sqlite3'),'not a database');
  assert.throws(()=>portableProfile(root));
  assert.equal(readFileSync(join(prior,'workbench.sqlite3'),'utf8'),'not a database');
  assert(!existsSync(stable));assert.deepEqual(readdirSync(dirname(stable)),[]);
  mkdirSync(stable);writeFileSync(join(stable,'keep.txt'),'keep');
  assert.equal(portableProfile(root),stable);
  assert.equal(readFileSync(join(stable,'keep.txt'),'utf8'),'keep');
});
test('release selection uses numeric versions and rejects drafts and unrelated tags',async()=>{
  assert.equal(compareVersions('3.0.0-rc.2','3.0.0-rc.10'),-1);
  assert.equal(compareVersions('3.0.0','3.0.0-rc.10'),1);
  let requests=0;
  const get=async url=>{
    assert.equal(url,'https://api.github.com/repos/ZhaoBan1124/c-study-workbench/releases?per_page=50');
    requests++;
    return {ok:true,json:async()=>[
      {draft:true,tag_name:'v9.0.0',prerelease:false},{draft:false,tag_name:'wrong',prerelease:false},
      {draft:false,tag_name:'v3.0.0',prerelease:false},{draft:false,tag_name:'v3.1.0-rc.1',prerelease:true}]};
  };
  assert.deepEqual(await latestRelease(get,'3.0.0'),{latest:'3.0.0',newer:false});
  assert.deepEqual(await latestRelease(get,'3.0.0-rc.1'),{latest:'3.1.0-rc.1',newer:true});
  assert.equal(requests,2);
});
test('transfer requires the backup password, the preview ticket and a clean transaction',async t=>{
  let db;
  const root=temp(t,()=>db?.close());
  db=new Desk(root);
  const session=services('workbench',()=>({life:db.life,session:db.session,name:'Sample',
    busy:()=>false,exam:()=>db.currentExam(),read:()=>db.snapshot(),
    validate:data=>db.validateSnapshot(data),replace:data=>db.restoreSnapshot(data)}));
  t.after(()=>session.clear());
  const a={name:'One',password:randomUUID()},b={name:'Two',password:randomUUID()};
  const secret=randomUUID();
  db.sign({...a,create:true});db.import(library(),'Sample.json');
  db.edit('ribbon',{source,notes:'Keep my note',star:true});db.preferences({zoom:110});
  const previous=db.snapshot();
  const {file}=await session.call('export',{secret});assert(file);
  assert.equal((await session.call('preview',{secret:randomUUID(),file})).issue,'unlock');
  const pending=await session.call('preview',{secret,file});
  assert(pending.ticket);assert.equal(pending.info.libraries,1);
  db.signOut();db.sign({...b,create:true});
  const empty=db.snapshot();
  assert.equal((await session.call('restore',{confirmed:true,ticket:pending.ticket})).issue,'expired');
  assert.deepEqual(db.snapshot(),empty);
  db.signOut();db.sign(a);db.edit('ribbon',{notes:'After export'});
  db.preferences({zoom:130});const edited=db.snapshot();
  const preview=()=>session.call('preview',{file,secret});
  const restore=async()=>session.call('restore',{ticket:(await preview()).ticket,confirmed:true});
  db.db.exec("CREATE TEMP TRIGGER refused BEFORE INSERT ON draft BEGIN SELECT RAISE(ABORT,'stop'); END");
  assert.equal((await restore()).issue,'storage');assert.deepEqual(db.snapshot(),edited);
  db.db.exec('DROP TRIGGER temp.refused');
  assert.deepEqual(await restore(),{ok:true});
  assert.deepEqual(db.snapshot(),previous);
  db.signOut();db.sign(b);assert.deepEqual(db.snapshot(),empty);
});

test('first sign-in preserves the right RC learning data, including active exams and offline backups',async t=>{
 let app,legacy;
 const root=temp(t,()=>{app?.close();legacy?.close()});
 const before=process.env.LOCALAPPDATA;process.env.LOCALAPPDATA=join(root,'local');
 t.after(()=>{if(before==null)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=before});
 const accounts=['First student','Other student'].map(name=>({name,password:randomUUID()}));
 legacy=new Desk(root);
 const pass=randomUUID(),papers=[];
 let previous;
 for(const [i,u]of accounts.entries()){
    legacy.sign({...u,create:true});
    legacy.preferences({language:i?'en':'zh',theme:i?'light':'dark'});
    legacy.import(library(),'Learning.json');
    legacy.edit('ribbon',{source,notes:'Test '+i,star:true,input:String(i+10)});
    legacy.edit('@scratch',{source,input:'39',notes:'scratch note'});
    legacy.edit('ink',{answers:[1]});
    legacy.mark(legacy.item('ink'),'quiz',[1]);
    legacy.visit('palette');
    const backup=services('workbench',()=>({session:legacy.session,life:legacy.life,name:u.name,busy:()=>false,exam:()=>false,read:()=>legacy.snapshot()}));
    previous=await backup.call('export',{secret:pass});assert(previous.file);backup.clear();
    const paper=legacy.startExam({count:1,minutes:60,groups:['Studio'],types:['choice']});
    legacy.examAction({key:paper.key,index:0,answer:[1],flag:true});
    papers.push(paper);legacy.signOut(paper.key);
 }
 legacy.close();legacy=null;
 let ticket='';
 async function api(path,data={},status=200){
   const res=await fetch(app.url+'api/'+path,{method:'POST',headers:{Origin:new URL(app.url).origin,'Content-Type':'application/json','X-Study':'local','X-Study-Session':ticket},body:JSON.stringify(data)});
   const j=await res.json();assert.equal(res.status,status,path+' '+(j.error||''));if(j.ticket&&path.startsWith('auth/'))ticket=j.ticket;return j;
 }
 app=await start(root);
 assert.equal((await api('auth/boot')).first,false);
 await api('auth/login',{...accounts[0],password:randomUUID()},400);
 for(const i of [1,0,1]){
    await api('auth/login',accounts[i]);
    const st=await api('state');
    const code=st.bank.find(q=>q.no==='ribbon'),ink=st.bank.find(q=>q.no==='ink');
    assert.equal(st.bank.length,440);
    assert.equal(st.prefs.ui.theme,i?'light':'dark');
    assert.equal((await api('auth/language')).language,i?'en':'zh-CN');
    assert(st.progress.stars.includes(code.id));
    assert.equal((await api('draft/load',{id:code.id})).plan,'Test '+i);
    assert.equal((await api('draft/load',{id:'@scratch'})).stdin,'39');
    assert.equal(st.active.end,papers[i].until);
    assert.deepEqual(st.active.flags,[ink.id]);assert.equal(st.active.answers[ink.id],'B');
    assert.equal((await api('workspace/preview',{file:previous.file,secret:pass})).issue,'paper');
    await api('auth/exit',{keepExam:st.active.id});
    app.close();app=await start(root);ticket='';
 }
 await api('auth/register',{name:'Fresh profile',password:randomUUID()});
 const preview=await api('workspace/preview',{file:previous.file,secret:pass});
 assert.equal(preview.info.libraries,1);
 assert((await api('workspace/restore',{ticket:preview.ticket,confirmed:true})).ok);
 const state=await api('state');assert.equal(state.bank.length,440);
 const data=await api('workspace/export',{secret:pass});assert(data.download);
 const download=await fetch(app.url+'archive/'+data.download);
 assert.equal(download.status,200);const file=Buffer.from(await download.arrayBuffer()).toString('base64');
 assert.equal((await fetch(app.url+'archive/'+data.download)).status,404);
 const valid=await api('workspace/preview',{file,secret:pass});
 assert.equal(valid.info.questions,7);
 assert((await api('workspace/restore',{ticket:valid.ticket,confirmed:true})).ok);
 assert.equal((await api('state')).bank.length,440);
});

const theoryBank=JSON.parse(readFileSync(new URL('../engine/theory.json',import.meta.url),'utf8'));
const chapter=theoryBank.filter(q=>q.group.startsWith('第 2 '));
test('mixed and chapter scores use one denominator, independently of source points',t=>{
  const programs=JSON.parse(readFileSync(new URL('../engine/problems.json',import.meta.url),'utf8'));
  const source=theoryBank.find(q=>q.points===2&&q.no==='2-10'&&!q.discussion&&!q.caution);
  const group=[source,...chapter,...theoryBank.filter(q=>q!==source&&!chapter.includes(q)&&!q.discussion&&!q.caution)];
  const seen=new Set(),pool=group.filter(q=>!seen.has(q.stem)&&seen.add(q.stem)).slice(0,30);
  const db=new Study(':memory:',[...pool,...programs],'suite');t.after(()=>db.close());
  const mixed=db.startExam({includeCode:true,count:30,codeCount:2});
  assert.equal(mixed.ids.length,32);assert.equal(source.points,2);
  const result=db.saveExam({id:mixed.id,qid:source.id,value:source.answer},true);
  assert.equal(result.score,3.1);
  assert.deepEqual(examTotals(result),{total:32,answered:1,right:1,wrong:0,skips:31});
  const paper=db.startExam({group:chapter[0].group,count:30}),q=chapter.find(q=>q.no==='2-9');
  assert.equal(paper.ids.length,13);assert.equal(q.points,1);
  const second=db.saveExam({id:paper.id,qid:q.id,value:q.answer},true);
  assert.equal(second.score,7.7);
  assert.deepEqual(examTotals(second),{total:13,answered:1,right:1,wrong:0,skips:12});
  assert.equal(db.history({}).count,45);
  assert.equal(db.history({mode:'exam'}).count,2);
  assert.equal(db.history({mode:'unanswered'}).count,43);
  assert.equal(db.history({excludeSkipped:true}).count,2);
  assert.equal(db.detail(db.history({mode:'exam'}).items[0].id).examCount,13);
  assert.equal(db.one("SELECT count(*) n FROM attempts WHERE verdict='SKIP' AND ok IS NOT NULL").n,0);
  assert.deepEqual(db.progress().days.map(r=>[r.n,r.pass,r.programs]),[[2,2,0]]);
  for(const report of db.examList())assert.equal(examTotals(report).answered,1);
  // A second finish, a legacy backup and a reset must not inflate the totals.
  assert.equal(db.saveExam({id:paper.id},true).score,7.7);
  db.run("UPDATE attempts SET ok=0 WHERE verdict='SKIP'");
  const {stats,days}=db.progress();
  assert.equal(stats.length,2);assert(stats.every(r=>r.tries===1&&r.ok===1));
  assert.equal(db.activity(days[0].day).rows.length,2);
  assert.equal(db.detail(db.history({mode:'unanswered'}).items[0].id).ok,null);
  db.resetQuestion(q.id);
  assert.equal(db.progress().stats.length,1);assert.equal(db.exam(paper.id).score,7.7);
  assert.equal(db.history({}).count,45);
});
test('a skipped item never overwrites an earlier right or wrong answer, even on timeout',t=>{
  const db=new Study(':memory:',chapter,'suite');t.after(()=>db.close());
  const [a,b,c]=chapter;
  const wrong=q=>['A','B','C','D'].find(x=>!(q.accept||[q.answer]).includes(x));
  assert(db.answer({id:a.id,value:a.answer}).pass);
  assert(!db.answer({id:b.id,value:wrong(b)}).pass);
  const before=db.progress();
  const paper=db.startExam({count:13});
  db.run('UPDATE exams SET info=? WHERE id=?',JSON.stringify({...paper,end:Date.now()-1}),paper.id);
  assert.equal(db.active(),null);
  const finished=db.exam(paper.id);
  assert(finished.timeout);assert.equal(finished.skips,13);assert.equal(finished.score,0);
  assert.equal(db.pendingResult(),paper.id);assert.deepEqual(db.progress(),before);
  const next=db.startExam({count:13});
  db.saveExam({id:next.id,qid:a.id,value:a.answer});
  const submitted=db.saveExam({id:next.id,qid:c.id,value:wrong(c)},true);
  assert.deepEqual(examTotals(submitted),{total:13,answered:2,right:1,wrong:1,skips:11});
  assert.equal(db.progress().stats.find(r=>r.qid===b.id).tries,1);
  assert.equal(db.progress().stats.find(r=>r.qid===b.id).ok,0);
  assert.equal(db.progress().days[0].n,4);
});
test('partial blanks, multiple choices, deleted libraries and single final rounding',t=>{
  const db=new Study(':memory:',chapter.slice(0,1),'suite');t.after(()=>db.close());
  db.supplement([{type:'fill',stem:'Two blanks',answer:[['1'],['2']]},
    {type:'multiple',stem:'Pick two',options:['a','b','c'],answer:['A','C']}]);
  const [shelf]=db.libraryGroups(),fill=db.bank.find(x=>x.type==='填空题'),multi=db.bank.find(x=>x.type==='多选题');
  const p=db.startExam({count:3}),request={id:shelf.id,exclusive:2,confirmed:true};
  assert.throws(()=>db.removeLibrary(request));
  db.saveExam({id:p.id,qid:fill.id,value:['1',' ']});
  db.saveExam({id:p.id,qid:multi.id,value:['C','A']});
  const f=db.saveExam({id:p.id,qid:chapter[0].id,value:chapter[0].answer},true);
  assert.equal(f.score,66.7);assert.equal(f.keys[fill.id],'SKIP');
  assert.equal(db.progress().stats.length,2);
  db.removeLibrary(request);
  const saved=db.exam(p.id);
  assert.equal(saved.ids.length,1);assert.equal(saved.score,66.7);
  assert.deepEqual(examTotals(saved),{total:3,answered:2,right:2,wrong:0,skips:1});
  assert.equal(db.detail(db.history({}).items[0].id).examCount,3);
  for(let total=1;total<=230;total++)for(let right=0;right<=total;right++){
    assert.equal(examScore(right,total),Number((100*right/total).toFixed(1)));
  }
});

test('legacy theory answers distinguish false and option zero from no answer',t=>{
  let legacy;
  const db=new Study(':memory:',[],'suite');
  const root=temp(t,()=>{legacy?.close();db.close()});
  legacy=new Desk(root);
  legacy.sign({name:'Old profile',password:randomUUID(),create:true});
  legacy.import(library());
  const paper=legacy.startExam({minutes:5,count:4,groups:['Workshop','Studio'],types:['choice','multiple','boolean','fill']});
  const {key,ids}=paper;
  legacy.examAction({key,index:ids.indexOf('stamp'),answer:[false]});
  legacy.examAction({key,index:ids.indexOf('ink'),answer:[0]});
  const saved=legacy.examAction({key,finish:true});
  const {history,papers}=convertWorkbench(legacy.snapshot(),db).rows;
  const result=JSON.parse(papers[0][1]);
  assert.equal(result.score,saved.score);
  assert.deepEqual(examTotals(result),{total:4,answered:2,right:1,wrong:1,skips:2});
  assert.deepEqual(history.filter(row=>row[6]==='SKIP').map(row=>row[5]),[null,null]);
});

function chapterSession(q,answer,verdict){
 const ids=chapter.map(item=>item.id);
 return {scope:'practice',ids,pos:ids.indexOf(q.id),group:q.group,type:'',random:false,
   shown:verdict?{[q.id]:verdict}:{},values:{[q.id]:answer},peek:{}};
}
test('resume corrects a stale chapter on reopen, including a different answer with the same verdict',t=>{
 let db;
 const file=join(temp(t,()=>db?.close()),'chapter.sqlite3');
 db=new Study(file,chapter,'suite');
 const q=chapter[1],id=q.id;
 assert.equal(q.answer,'D');
 db.answer({id:chapter[0].id,value:chapter[0].answer});
 const first=db.answer({id,value:'A'});
 const prior=chapterSession(q,'A','WA');
 db.set('session',prior);
 db.answer({id,value:'B'});
 assert.equal(db.practiceSession().values[id],'B');
 assert.equal(db.practiceSession().shown[id],'WA');
 db.answer({id,value:q.answer});
 db.close();db=new Study(file,chapter,'suite');
 const before=db.history({});
 const {prefs,progress}=db.state();
 assert.equal(prefs.session.pos,1);
 assert.deepEqual(prefs.session.ids,prior.ids);
 assert.equal(prefs.session.shown[id],'AC');
 assert.equal(prefs.session.values[id],q.answer);
 assert.equal(progress.stats.find(row=>row.qid===id).tries,3);
 assert.equal(progress.stats.find(row=>row.qid===id).wins,1);
 assert.equal(db.detail(first.attempt).answer,'A');
 assert.deepEqual(db.history({}),before);
 assert.equal(db.detail(first.attempt).verdict,'WA');
 db.resetQuestion(id);
 assert(!Object.hasOwn(db.practiceSession().shown,id));
 assert(!Object.hasOwn(db.practiceSession().values,id));
 assert.equal(db.detail(first.attempt).beforeReset,true);
});
test('targeted grading preserves unfinished answers, restarts, previews and retries',t=>{
 const db=new Study(':memory:',chapter,'suite');t.after(()=>db.close());
 const q=chapter[1],id=q.id;
 db.answer({id,value:'A'});
 for(const scope of ['wrong','stars']){
   for(const extra of [{},{peek:{[id]:true}},{retry:{[id]:true}},{fresh:true,values:{}}]){
     const session={...chapterSession(q,'B'),...extra};
     db.set('session',session);
     db.checkSet({scope,rows:[{id,value:q.answer}]});
     assert.deepEqual(db.state().prefs.session,session);
   }
 }
 db.set('session',chapterSession(q,'A','WA'));
 db.checkSet({scope:'wrong',rows:[{id,value:'D'}]});
 assert.equal(db.practiceSession().values[id],'D');
 db.set('session',chapterSession(q,'A'));
 db.checkSet({scope:'practice',rows:[{id,value:'A'}]});
 assert.equal(db.practiceSession().shown[id],'WA');
 const exam=db.startExam({count:13});
 const complete=db.saveExam({id:exam.id,qid:id,value:'D'},true);
 assert.equal(db.practiceSession().shown[id],'AC');
 const blank=db.startExam({count:13});db.saveExam({id:blank.id},true);
 assert.equal(db.practiceSession().values[id],'D');
 assert.deepEqual(db.exam(exam.id),complete);
});
test('reconciliation follows the item ID and keeps ordered arrays and pending blanks',t=>{
 const db=new Study(':memory:',[],'suite');t.after(()=>db.close());
 db.supplement(library());
 const multi=db.bank.find(q=>q.no==='thread'),fill=db.bank.find(q=>q.no==='glaze');
 const a=multi.id,b=fill.id;
 db.set('session',{scope:'practice',ids:[a,b],pos:0,values:{[a]:['B'],[b]:['first','']},shown:{[a]:'WA'},peek:{}});
 db.checkSet({scope:'stars',rows:[{id:a,value:['C','A']},{id:b,value:['satin','dusk']}]});
 assert.deepEqual(db.practiceSession().values,{[a]:['A','C'],[b]:['first','']});
 assert.deepEqual(db.practiceSession().shown,{[a]:'AC'});
 db.set('session',{scope:'practice',ids:[a,b],pos:1,values:{[b]:['old','wrong']},shown:{[b]:'WA'},peek:{}});
 assert.deepEqual(db.practiceSession().values[b],['satin','dusk']);
 const first=db.libraryGroups()[0];
 db.removeLibrary({id:first.id,exclusive:first.items.length,confirmed:true});
 assert.equal(db.practiceSession(),null);
 assert.equal(db.history({}).count,0);
});

const programs302=JSON.parse(readFileSync(new URL('../engine/problems.json',import.meta.url),'utf8'));
const byID=id=>programs302.find(q=>q.id===id);
const cmain=body=>'#include <stdio.h>\nint main(void){'+body+' return 0;}';
const digitsShortcut=cmain('printf("152 = 2 + 5*10 + 1*100");');
const hardcoded=id=>cmain('puts('+JSON.stringify(byID(id).tests[0].output)+');');

test('fixed calculations require value-dependent output, literal printing remains valid where requested',async t=>{
 const j=new Judge();t.after(()=>j.close());
 const q=byID('2_7_2');
 assert.deepEqual(submissionChecks(q,digitsShortcut),submissionChecks(q,digitsShortcut.replaceAll('\n','\r\n')));
 const broken=[
   digitsShortcut,
   cmain('/* int n=152; printf("%d",n%10); */ puts("152 = 2 + 5*10 + 1*100");'),
   cmain('int n=152; if(n!=152)return 1; printf("%d = 2 + 5*10 + 1*100",n);'),
   cmain('int x=152; printf("%d = %d + %d*10 + %d*100",x,2,5,1);'),
   cmain('puts("152 = " "2 + 5*10 + 1*100");'),
   cmain('int n=152;printf("%d = %d + %d*10 + %d*100",n,n%10,5,n/100);'),
   cmain('int n=152; printf("%d = %d + %d*10 + %d*100",n,n%10,n/10%10,1);')
 ];
 for(const code of broken){
   const r=await j.run(q,code);
   assert.equal(r.verdict,'WA');assert.equal(r.total,4);assert.equal(r.passed,1);
   assert(r.cases.slice(1).every(c=>c.hidden&&c.check==='recalculate'&&!('output' in c)&&!('stdout' in c)));
 }
 const variants=[
   cmain('int n=152;printf("152 = %d + %d*10 + %d*100",n%10,n/10%10,n/100);'),
   cmain('/* 中文注释 */ int a=0x98,b=a/100; printf("%d = %d + %d*10 + %d*100",a,a%10,(a-b*100)/10,b);'),
   '#define NUM 0230U\n'+cmain('unsigned x=NUM;printf("%u = %u + %u*10 + %u*100",x,x%10,x/10%10,x/100);'),
   'static int ones(int x){return x-10*(x/10);}\n'+cmain('const int n=152;printf("%d = %d + %d*10 + %d*100",n,ones(n),ones(n/10),n/100);'),
   cmain('char a[]="152";printf("%s = %c + %c*10 + %c*100",a,a[2],a[1],a[0]);')
 ];
 for(const code of variants){
   const r=await j.run(q,code);assert.equal(r.verdict,'AC',JSON.stringify(r));assert.equal(r.passed,4);
 }
 for(const id of ['2_7_1','2_7_3'])assert.equal((await j.run(byID(id),hardcoded(id))).verdict,'WA');
 for(const id of ['1_7_1','1_7_2','1_7_3'])assert.equal((await j.run(byID(id),hardcoded(id))).verdict,'AC');
 for(const mode of ['custom','sample']){
   const r=await j.run(q,digitsShortcut,mode);
   assert.equal(r.verdict,'OK');assert.equal(r.total,1);assert.equal(r.cases[0].stdout,q.tests[0].output);
 }
 assert.equal((await j.run(q,digitsShortcut,'inspect')).verdict,'CHECKED');
 await assert.rejects(j.run({samples:[],tests:[]},digitsShortcut,'judge'));
});

test('driver completion, function contracts and explicit rules are enforced at grading time',async t=>{
 const j=new Judge();t.after(()=>j.close());
 const square=byID('5_6_4'),rev=byID('7_6_10');
 const invalid=[
   ['5_6_4','int IsSquare(int n){if(n<0)return 0;for(int k=0;k<=46340;k++)if(k*k==n)return 2;return 0;}'],
   ['5_6_11','double fact(int n){double x=2;while(n>1)x*=n--;return x;}'],
   ['5_6_8','#include <stdlib.h>\nint max(int x,int y){printf("max = %d\\n",x>y?x:y);exit(0);}'],
   ['7_6_10','#include <string.h>\nvoid f(char *p){int n=strlen(p);for(int i=0;i<n/2;i++){char t=p[i];p[i]=p[n-i-1];p[n-i-1]=t;}}'],
   ['7_6_10','void f(char *p){typedef char Text[20];Text a;int n=0;while(p[n]){a[n]=p[n];n++;}for(int i=0;i<n;++i)p[i]=a[n-1-i];}'],
   ['7_6_10','void f(char*p){int n=0;while(p[n])n++;while(n)putchar(p[--n]);*p=0;}'],
   ['7_6_4','#include <stdlib.h>\nint cmp(const void*x,const void*y){return *(const int*)x-*(const int*)y;}void sort(int a[],int n){qsort(a,n,sizeof(int),cmp);}'],
   ['2_7_14',cmain('int n;scanf("%d",&n);int a[]={2,6,14,30,62,126,254,510,1022,2046};printf("result = %d",a[n-1]);')],
   ['2_7_14',cmain('int n;scanf("%d",&n);int a[]={0,2,6,14,30,62,126,254,510,1022,2046};printf("result = %d",a[n]);')]
 ];
 for(const [id,code] of invalid){
   const r=await j.run(byID(id),code);
   assert.equal(r.verdict,'WA',id+' '+JSON.stringify(r));assert(r.passed<r.total);
   assert(r.cases.some(t=>t.issue==='method'||t.issue==='contract'||t.issue==='driver'));
 }
 const indexed='void f(char *p){/* strlen and char temp[20] are forbidden */int n=0;while(p[n])n++;for(int i=0;i<n/2;i++){char t=p[i];p[i]=p[n-i-1];p[n-i-1]=t;}}';
 assert.equal((await j.run(rev,indexed)).verdict,'AC');
 assert.equal((await j.run(square,square.reference)).verdict,'AC');
});

test('withheld inputs and expected values never appear in results, attempts or progress',async t=>{
 const j=new Judge(),q=byID('2_7_4');
 const db=new Study(':memory:',[q],'suite');t.after(()=>{j.close();db.close()});
 const sample=cmain('int a,b,c,d;scanf("%d%d%d%d",&a,&b,&c,&d);printf("Sum = 10; Average = 2.5");');
 const only=await j.run(q,sample,'sample');db.logCode(q.id,'sample',sample,only);
 assert.equal(db.progress().stats.length,0);
 const r=await j.run(q,sample);
 assert.equal(r.verdict,'WA');assert.equal(r.total,11);
 const id=db.logCode(q.id,'judge',sample,r);
 assert.equal(db.progress().stats[0].ok,0);
 const v=db.detail(id).details;
 assert.equal(v.cases[0].output,q.samples[0].output);
 assert(v.cases.slice(1).every(c=>c.hidden&&['input','output','stdout','stderr','alternatives'].every(k=>!(k in c))));
 const snapshot=db.state().bank[0];assert(!('tests' in snapshot));assert.equal(snapshot.testCount,10);
 assert.throws(()=>db.logCode(q.id,'judge',sample,{...r,verdict:'AC'}));
 const valid=await j.run(q,q.reference);
 db.logCode(q.id,'judge',q.reference,valid);assert.equal(db.progress().stats[0].ok,1);
});

test('exam submission uses identical calculation checks and preserves earlier scores',async t=>{
 const j=new Judge(),q=byID('2_7_2'),db=new Study(':memory:',[q],'suite');
 t.after(()=>{j.close();db.close()});
 const submit=async code=>{
   const ex=db.startExam({includeCode:true,includeTheory:false,codeCount:1});
   db.saveExam({id:ex.id,qid:q.id,value:code},true);
   return db.gradePending(ex.id,j);
 };
 const bad=await submit(digitsShortcut);
 assert.equal(bad.score,0);assert.equal(bad.keys[q.id],'WA');assert.equal(bad.codeResults[q.id].total,4);
 const good=await submit(q.reference);
 assert.equal(good.score,100);assert.equal(good.codeResults[q.id].passed,4);
 assert.equal(db.exam(bad.id).score,0);
});

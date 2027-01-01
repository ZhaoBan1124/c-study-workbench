import {fullCount,profile} from './checkpoints.mjs';
// Local workbook. Quiz and mini-program progress never enters attempts or exam pools.
import {curriculum,unitByKey} from './course-data.mjs';
const requireValue=(ok,msg='无效的课程数据。')=>{if(!ok)throw Error(msg)};
function unit(id){
 const u=unitByKey.get(id);
 requireValue(u,'找不到这节课。');return u;
}
function openLesson(db,id){
 unit(id);
 db.run('INSERT INTO learning(lesson,updated) VALUES(?,?) ON CONFLICT(lesson) DO UPDATE SET updated=excluded.updated',id,Date.now());
}
const record=(db,id)=>db.one('SELECT lesson,choice,quiz,passed,bookmark,cleared FROM learning WHERE lesson=?',id);
export function visitCourse(db,b){
 unit(b.id);return db.visit(b.id,'read');
}
export function readCourse(db,b){
 const last=db.one('SELECT lesson FROM learning ORDER BY updated DESC,rowid DESC LIMIT 1');
 const id=b.id||((last&&unitByKey.has(last.lesson))?last.lesson:curriculum.lessons[0].key);
 openLesson(db,id);
 return {id,judgePlan:profile({lessonKey:id}),draft:JSON.parse(db.one('SELECT draft FROM learning WHERE lesson=?',id).draft),
    progress:db.all('SELECT lesson,choice,quiz,passed,bookmark,cleared FROM learning ORDER BY updated DESC'),
    plans:db.all('SELECT qid FROM learning_plan WHERE plan<>?','').map(x=>x.qid)};
}
const field=(s,n,name)=>{
 requireValue(typeof s==='string'&&!s.includes('\0')&&Buffer.byteLength(s)<=n,name+'的内容无效或超过 '+n/1024+' KiB。请先另存长文本。');return s;
};
export function saveCourse(db,b){
 const {id,draft:d}=b;
 const item=unit(id);
 requireValue(d&&['read','work','labs'].includes(d.tab));
 const v={tab:d.tab,plan:field(d.plan,16384,'构思笔记'),demo:field(d.demo,32768,'示例代码'),code:field(d.code,32768,'练习代码'),
   demoIn:field(d.demoIn,65536,'示例输入'),input:field(d.input,65536,'练习输入'),
   step:Number.isInteger(d.step)&&d.step>=0&&d.step<item.walk.length?d.step:0};
 // Unedited bundled examples are derived again in the selected language. Preserve edited text verbatim.
 if(b.exampleUnchanged===true)delete v.demo;
 const r=db.run('UPDATE learning SET draft=?,updated=? WHERE lesson=?',JSON.stringify(v),Date.now(),id);
 requireValue(r.changes===1,'请先打开课程后再保存。');return {ok:true};
}
export function resetLesson(db,b){
  const u=unit(b.id);
  return db.transaction(()=>{
     const row=db.one('SELECT draft FROM learning WHERE lesson=?',u.key);
     requireValue(row,'请先打开课程后再保存。');
     const draft=JSON.parse(row.draft);
     draft.step=0;
     db.run('UPDATE learning SET quiz=0, choice=NULL, passed=0, cleared=1, draft=?, updated=? WHERE lesson=?',JSON.stringify(draft),Date.now(),u.key);
     return record(db,u.key);
  });
}
export function markCourse(db,b){
 const u=unit(b.id);
 if(b.op==='bookmark'){
    requireValue(typeof b.on==='boolean');
    db.run('UPDATE learning SET bookmark=? WHERE lesson=?',+b.on,b.id);
 }else if(b.op==='quiz'){
    requireValue(Number.isInteger(b.choice)&&b.choice>=0&&b.choice<u.quiz.options.length,'请先选一个答案。');
    db.visit(u.key,'quiz');
    db.run('UPDATE learning SET cleared=0,choice=?,quiz=max(quiz,?) WHERE lesson=?',b.choice,+(u.quiz.answer===b.choice),b.id);
 }else throw Error('未知的学习操作。');
 const r=record(db,b.id);requireValue(r);return r;
}
export function coursePlan(db,b){
 requireValue(db.get(b.qid)?.lab||b.order===undefined,'请选择实验题。');
 if(b.plan===undefined){
   const plan=db.one('SELECT plan FROM learning_plan WHERE qid=?',b.qid)?.plan||'';
   const row=db.one('SELECT steps FROM learning_order WHERE qid=?',b.qid);
   return row?{plan,order:JSON.parse(row.steps)}:{plan};
 }
 const ref=db.get(b.qid);
 const plan=field(b.plan,ref.scratch||ref.imported||!ref.lab?131072:16384,'实验笔记');
 const order=b.order;
 let state;
 if(order!=null){
    const n=order.order?.length;
    const sequence=items=>Array.isArray(items)&&items.length<=n&&new Set(items).size===items.length&&
       items.every(i=>Number.isInteger(i)&&i>=0&&i<n);
    requireValue(n>0&&n<=100&&sequence(order.order)&&sequence(order.selected),'步骤顺序无效，请重新排列。');
    state={order:order.order,selected:order.selected,checked:order.checked===true,show:order.show===true};
 }
 db.transaction(()=>{
   if(plan)db.run('INSERT OR REPLACE INTO learning_plan(qid,plan) VALUES(?,?)',b.qid,plan);
   else db.run('DELETE FROM learning_plan WHERE qid=?',b.qid);
   // Notebook saves omit order and must not erase an exercise in progress.
   if(state)db.run('INSERT OR REPLACE INTO learning_order(qid,steps) VALUES(?,?)',b.qid,JSON.stringify(state));
   else if(order===null)db.run('DELETE FROM learning_order WHERE qid=?',b.qid);
 });
 return {ok:true};
}
export function courseTask(b){
 const u=unit(b.id);
 requireValue(['demo','custom','judge'].includes(b.mode),'无效的练习模式。');
 const tests=u.cases.map((t,i)=>({...t,source:'教程自测',name:'本地自测 '+(i+1)}));
 return {mode:b.mode==='judge'?'judge':'custom',q:{lessonKey:u.key,samples:[],tests,localDriver:b.mode==='demo'?undefined:u.driver}};
}
export function courseResult(db,b,result){
 db.visit(b.id,b.mode==='demo'?'example':'work');
 if(b.mode==='judge'&&result.verdict==='AC'&&result.passed===fullCount(courseTask(b).q)&&result.total===result.passed){
   db.run('UPDATE learning SET cleared=0,passed=1 WHERE lesson=?',b.id);
 }
 return {result,item:record(db,b.id)};
}

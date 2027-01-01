import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';
const base=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../engine/',import.meta.url));
const {courseTask}=await import(pathToFileURL(resolve(base,'course.mjs')));
const {fullCount,checkpoints,profile}=await import(pathToFileURL(resolve(base,'checkpoints.mjs')));
const {Judge}=await import(pathToFileURL(resolve(base,'judge.mjs')));
const {curriculum}=await import(pathToFileURL(resolve(base,'course-data.mjs')));
const {correct}=await import(pathToFileURL(resolve(base,'storage.mjs')));
const read=name=>JSON.parse(readFileSync(resolve(base,name+'.json'),'utf8'));
const programs=read('problems'),quiz=read('theory');
assert.equal(quiz.length,319);
assert.equal(programs.length,114);
assert.equal(programs.filter(q=>!!q.prototype).length,36);
assert.equal(curriculum.lessons.length,72);
const bank=[...quiz,...programs];
assert.equal(new Set(bank.map(q=>q.id)).size,433);
for(const item of bank){
 assert(!item.id.startsWith('u-')&&item.author?.trim()&&item.explanation?.trim());
 for(const row of [item,...(item.testSources||[])])assert(!row.url&&!row.filename&&!row.portable);
}
for(const q of quiz){
 assert(q.accept.includes(q.answer));
 for(const answer of q.accept)assert.equal(correct(q,answer),q.discussion?null:true);
 if(!q.discussion)assert.equal(correct(q,''),false);
}
console.log('Verified all 433 item IDs, credits, explanations and theory keys');
const judge=new Judge();
const problems=[];
let total=0,demos=0,practices=0,lessonTotal=0;
function validatePlan(q){
  const plan=profile(q);
  assert(plan);
  if(plan.kind==='varied')assert(plan.extra>=4);
  if(plan.kind==='recalculate')assert.equal(plan.probes,3);
  for(const seed of [0,1,17,65537,0xffffffff]){
    const a=checkpoints(q,seed);
    assert.equal(a.extra.length+a.probes.length,plan.added);
    const ids=new Set([...q.samples,...q.tests].map(t=>t.input));
    for(const t of a.extra){
      assert(!ids.has(t.input));ids.add(t.input);
      assert.equal(typeof t.output,'string');assert(!/NaN|undefined|Infinity/.test(t.output));
    }
  }
}
const counts={};
for(const q of programs){
  validatePlan(q);const k=profile(q).kind;counts[k]=(counts[k]||0)+1;
}
assert.deepEqual(counts,{text:3,recalculate:3,varied:102,exhaustive:6});
assert.equal(programs.reduce((n,q)=>n+q.samples.length+q.tests.length,0),967);
try{
 for(const q of programs){
    const outcome=await judge.run(q,q.reference,'judge');
    total+=outcome.passed;
    if(outcome.verdict!=='AC'||outcome.passed!==fullCount(q))problems.push([q.id,outcome.verdict,outcome.passed,outcome.cases.find(t=>t.verdict!=='AC')?.check]);
 }
 console.log('Program tests passed',total,'of',programs.reduce((n,q)=>n+fullCount(q),0));
 for(const q of curriculum.lessons){
    assert(q.targets.every(id=>programs.some(t=>t.id===id)));
    const run=await judge.run({tests:[q.demo],samples:[]},q.example,'judge');
    if(run.verdict==='AC')demos++;else problems.push([q.key,'example',run.verdict]);
    const task=courseTask({mode:'judge',id:q.key}).q;
    validatePlan(task);
    const exercise=await judge.run(task,q.solution,'judge');
    lessonTotal+=exercise.passed;
    if(exercise.verdict==='AC'&&exercise.passed===fullCount(task))practices++;else problems.push([q.key,'exercise',exercise.verdict]);
 }
}finally{judge.close()}
console.log('Lesson examples',demos,'exercises',practices);
assert.deepEqual(problems,[]);
assert.equal(total,1417);
assert.equal(lessonTotal,560);
console.log('Lesson check points passed',lessonTotal);
console.log('PASS complete course and C17 reference runs');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';
const base=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../engine/',import.meta.url));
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
let total=0,demos=0,practices=0;
try{
 for(const q of programs){
    const outcome=await judge.run(q,q.reference,'judge');
    total+=outcome.passed;
    if(outcome.verdict!=='AC'||outcome.passed!==q.samples.length+q.tests.length)problems.push([q.id,outcome.verdict,outcome.passed]);
 }
 console.log('Program tests passed',total,'of 967');
 for(const q of curriculum.lessons){
    assert(q.targets.every(id=>programs.some(t=>t.id===id)));
    const run=await judge.run({tests:[q.demo],samples:[]},q.example,'judge');
    if(run.verdict==='AC')demos++;else problems.push([q.key,'example',run.verdict]);
    const exercise=await judge.run({tests:q.cases,samples:[],localDriver:q.driver},q.solution,'judge');
    if(exercise.verdict==='AC')practices++;else problems.push([q.key,'exercise',exercise.verdict]);
 }
}finally{judge.close()}
console.log('Lesson examples',demos,'exercises',practices);
assert.deepEqual(problems,[]);
assert.equal(total,967);
console.log('PASS complete course and C17 reference runs');

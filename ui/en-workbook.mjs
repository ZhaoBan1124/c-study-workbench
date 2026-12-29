// Rebuild the learning edition from the original examples, test inputs, solution logic and quiz keys.
import {curriculum} from '../engine/course-data.mjs';
import {lessons} from './lessons.mjs';
import {traceData} from './trace-data.mjs';
import {sourceComments} from './en-local-data.mjs';
import chapters from './en-chapters.json' with {type:'json'};
import text from './en-course.json' with {type:'json'};
import problems from './en-problems.json' with {type:'json'};
export function englishCourse(){
 const traces=new Map(),coaching=new Map(),plans=new Map();
 for(const [id,original] of lessons){
   const e=problems[id];
   coaching.set(id,{kind:original.kind,...e.coach});
   plans.set(id,e.plan);
 }
 const data={
   chapters:curriculum.chapters.map((_,i)=>chapters[i+1]),
   lessons:curriculum.lessons.map(u=>{
     const {frames,quiz,...view}=text[u.key];
     const rows=traceData.get(u.key);
     if(rows.length!==frames.length||rows.length!==view.walk.length)throw Error('Trace count for '+u.key);
     traces.set(u.key,rows.map((r,i)=>({...r,source:r.source.replaceAll('、',', '),detail:frames[i]})));
     const item={...u,...view,quiz:{...u.quiz,...quiz}};
     for(const field of ['example','driver','solution'])if(u[field])item[field]=sourceComments(u[field]);
     // Only identical, unmodified built-in examples may follow the display language.
     if(item.example!==u.example)item.alternateExample=u.example;
     return item;
   })
 };
 return {curriculum:data,unitByKey:new Map(data.lessons.map(u=>[u.key,u])),traceData:traces,lessons:coaching,plans};
}

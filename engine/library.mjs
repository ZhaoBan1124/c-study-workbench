// Explicitly selected files only. The fixed course bank is never user input.
import {createHash} from 'node:crypto';
export const theory = ['choice', 'multiple', 'boolean', 'fill'];
export const coding = ['program', 'function'];
export const kinds = [...theory, ...coding, 'lesson'];
export const MAX_BYTES = 8 * 1024 * 1024;
export class InputError extends Error {}
export function check(value, message='Invalid input.'){
  if(!value) throw new InputError(message);
}
export function text(value, size, required=false) {
  check(typeof value==='string' && Buffer.byteLength(value)<=size && !value.includes('\0') && value.isWellFormed(), 'Check text length and encoding.');
  if(required) check(value.trim(), 'A required field is empty.');
  return value.replace(/\r\n?/g,'\n');
}
function record(value, fields) {
  check(value && typeof value==='object' && !Array.isArray(value), 'Expected a JSON object.');
  check(Object.keys(value).every(k=>fields.includes(k)), 'The file contains an unsupported field.');
}
function array(items, min, max, validate) {
  check(Array.isArray(items) && items.length>=min && items.length<=max, 'Unexpected number of entries.');
  return items.map(validate);
}
function distinct(items) {
  check(new Set(items).size===items.length,'Duplicate entries are not allowed.');
  return items;
}
function cases(data,source) {
  return array(data,0,48,(item,i)=>{
    record(item,['input','output','name','alternatives']);
    return {name:text(item.name??String(i+1),128,true),source,
      input:text(item.input??'',65536),output:text(item.output,131072),
      alternatives:array(item.alternatives??[],0,8,s=>text(s,131072))};
  });
}
export function parseItem(item) {
  const basic=['id','kind','group','title','prompt','explanation','analysis','解析','题目解析','hints'];
  const kind=item?.kind;
  check(kinds.includes(kind),'Unsupported item type.');
  const fields=theory.includes(kind)?(kind==='fill'||kind==='boolean'?['answers']:['choices','answers']):
    kind==='lesson'?['example','input','steps']:
    ['samples','tests','starter','solution','strictEnd',...(kind==='function'?['driver']:[])];
  record(item,[...basic,...fields]);
  const id=text(item.id,64,true);
  check(/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id),'Use a short letter or number ID.');
  const notes=[item.explanation,item.analysis,item['解析'],item['题目解析']].filter(v=>v!=null).map(v=>text(v,64000)).filter(v=>v.trim());
  check(new Set(notes).size<=1,'This item has conflicting explanations. Keep just one.');
  const q={id,kind,title:text(item.title,240,true),group:text(item.group,96,true),
    prompt:text(item.prompt,64000,true),explanation:notes[0]||'',
    hints:array(item.hints??[],0,24,h=>text(h,4096,true))};
  if(kind==='lesson'){
    q.example=text(item.example??'',16384);q.input=text(item.input??'',65536);
    q.steps=array(item.steps??[],0,128,x=>text(x,4096,true));
  }else if(coding.includes(kind)){
    q.samples=cases(item.samples??[],'sample');
    q.tests=cases(item.tests??[],'local');
    q.solution=text(item.solution??'',16384);
    q.starter=text(item.starter??'',16384);
    if(kind==='function')q.driver=text(item.driver,16384,true);
    check(q.samples.length+q.tests.length>0,'Add a sample or a local test.');
    check(item.strictEnd===undefined||typeof item.strictEnd==='boolean','strictEnd must be a boolean.');
    q.strictEnd=!!item.strictEnd;
  }else if(kind==='fill'){
    // Each inner list holds alternatives for a single blank, in display order.
    q.answers=array(item.answers,1,24,x=>array(x,1,12,a=>text(a,1024,true).trim()));
  }else if(kind==='boolean'){
    q.answers=array(item.answers,1,1,v=>{check(typeof v==='boolean','Use true or false.');return v});
  }else{
    q.choices=distinct(array(item.choices,2,26,x=>text(x,4096,true).trim()));
    q.answers=distinct(array(item.answers,1,kind==='choice'?1:q.choices.length,x=>{
      check(Number.isInteger(x)&&x>=0&&x<q.choices.length,'Answer index is outside the list of choices.');
      return x;
    })).sort((a,b)=>a-b);
  }
  return q;
}
export function parseLibrary(data){
  record(data,['format','items']);
  check(data.format==='c-study/v1','Choose a c-study/v1 JSON file.');
  check(Buffer.byteLength(JSON.stringify(data))<=MAX_BYTES,'The import limit is 8 MiB.');
  const result=array(data.items,1,2500,(x,i)=>{
    try{return parseItem(x)}catch(e){
      if(e instanceof InputError) throw new InputError('Item '+(i+1)+'. '+e.message);
      throw e;
    }
  });
  distinct(result.map(q=>q.id));
  return result;
}
export function grade(q,answer) {
  check(theory.includes(q.kind),'This item does not accept quiz answers.');
  if(q.kind==='fill'){
    const values=array(answer,0,q.answers.length,v=>text(v,1024).trim());
    return q.answers.length===values.length && q.answers.every((options,index)=>options.includes(values[index]));
  }
  if(q.kind==='boolean')return Array.isArray(answer)&&answer.length===1&&answer[0]===q.answers[0];
  const values=distinct(array(answer,0,q.choices.length,v=>{
    check(Number.isInteger(v)&&v>=0&&v<q.choices.length,'Invalid choice.');return v;
  })).sort((a,b)=>a-b);
  return values.length===q.answers.length && q.answers.every((n,i)=>values[i]===n);
}
export function newScratch() {
  return {id:'@scratch',kind:'scratch',group:'',title:'',prompt:'',samples:[],tests:[],hints:[]};
}
export function shuffle(values) {
  const result=[...values];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

// Convert legacy c-study/v1 items without trusting any imported internal flags.
export function courseItem(q){
  const {id:foreign,kind,title,group,prompt,explanation}=q;
  const id='u-v1-'+createHash('sha256').update(foreign).digest('hex').slice(0,24);
  const base={id, no:foreign, group:'补充 · '+group, topic:title, points:1,
    explanation, origin:'个人导入', author:'个人资料',source:'补充 · '+group, imported:true, portable:q};
  if(theory.includes(kind)){
    const options=kind==='boolean'?['正确','错误']:q.choices||[];
    const type={choice:'单选题',multiple:'多选题',boolean:'判断题',fill:'填空题'}[kind];
    const values=q.answers.map(i=>kind==='boolean'?(i?'T':'F'):kind==='fill'?i:String.fromCharCode(65+i));
    const answer=['choice','boolean'].includes(kind)?values[0]:values;
    return {...base,type,options,answer,stem:prompt};
  }
  const lesson=kind==='lesson',fn=kind==='function';
  return {...base,lab:lesson?16:15,lesson,title,type:lesson?'课程':fn?'函数题':'编程题',task:prompt,
    starter:lesson?q.example:q.starter,exampleInput:lesson?q.input:'',hints:lesson?q.steps:q.hints,
    input:'',output:'',reference:q.solution||'',samples:q.samples||[],tests:q.tests||[],
    strictEnd:q.strictEnd||false,driver:q.driver,localDriver:q.driver,prototype:fn?'function':'',pageLimit:''};
}
export function storedCourseItem(value){
 const q=structuredClone(value);
 for(const name of ['samples','tests'])if(Array.isArray(q[name]))for(const row of q[name])delete row.source;
 return courseItem(parseItem(q));
}
export const scratchpad=Object.freeze({id:'@scratch',lab:99,scratch:true,group:'',no:'',topic:'C17',
  title:'自由编程',samples:[],tests:[],starter:'#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n'});

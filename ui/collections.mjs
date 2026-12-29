// A question has one durable ID. Source views may point to that ID with a
// different number, points or limit. Nothing here creates an extra attempt.
export const LAB_COUNT=9;
export const SET_COUNT=14;
export const isTest=id=>Number(id)>LAB_COUNT&&Number(id)<=SET_COUNT;
const tests=[
 ['测试 1','分支','Test 1','Decisions'],
 ['测试 2','循环','Test 2','Loops'],
 ['测试 3','函数','Test 3','Functions'],
 ['测试 4','数组','Test 4','Arrays'],
 ['阶段测试 1','综合','Progress test 1','Mixed topics']
];
export function setName(group,en=false){
 if(+group===15)return en?'Imported programs':'导入的编程题';
 if(+group===16)return en?'Imported lessons':'导入的课程';
 if(+group===99)return en?'Scratchpad':'自由编程';
 return isTest(group)?(tests[group-10]?.[en?2:0]||''):(en?'Lab ':'实验 ')+group;
}
export function setTitle(group,en=false,lab=''){
 const description=isTest(group)?tests[group-10]?.[en?3:1]:lab;
 const text=setName(group,en);
 return description&&group!==14?text+' · '+description:text;
}
export const sourceNumber=(s,en=false)=>setName(s.lab,en)+(s.no?' · '+s.no:'');
export const allSources=q=>[q,...(q.testSources||[])];
export const fromSet=(q,group)=>q.lab===group?q:q.testSources?.find(x=>x.lab===group);
export function setRows(bank,group){
 const rows=[];
 for(const question of bank){
    if(!question.lab)continue;
    const source=fromSet(question,group);
    if(source)rows.push({question,source});
 }
 if(isTest(group))rows.sort((a,b)=>a.source.no.localeCompare(b.source.no,'en',{numeric:true}));
 return rows;
}
export function sourceText(s,en){
 const parts=[setName(s.lab,en),setTitle(s.lab,en),s.no,s.source];
 if(en&&isTest(s.lab))parts.push(s.lab===14?'Stage test 1':'Unit test '+(s.lab-9));
 return parts.join(' ');
}
export function sourceMatch(q,tokens,en){
 if(!q.lab)return null;
 const common=[q.title,q.task,q.topic,q.original?.title,q.original?.topic,q.original?.task].join(' ').toLowerCase();
 const list=allSources(q);
 return list.find(s=>{
   const raw=fromSet(q.original||q,s.lab);
   const value=[common,sourceText(s,en),sourceText(raw||s,!en)].join(' ').toLowerCase();
   return tokens.every(k=>value.includes(k)||value.replace(/\s+/g,'').includes(k));
 });
}

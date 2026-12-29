import {english as en} from './locale.mjs';
import {contractWarning,ioFacts} from './intent.mjs';

const t=(cn,us)=>en?us:cn;
const profiles=new WeakMap();
const loop=/\b(?:for|while|do)\b/;
const branch=/\bif\b|\bswitch\b|\?/;
const returns=/\breturn\s+[^;]+;/;
const assigns=/(?:\*\s*\w+|\w+\s*\[[^\]]*\]|\w+\s*->\s*\w+)\s*(?:[-+*/%]?=|\+\+|--)(?!=)/;
export function taskProfile(q,inspect){
 if(profiles.has(q))return profiles.get(q);
 const example=q.reference||'',fn=!!q.prototype;
 const data=inspect(example);
 const info={fn,read:data.read,print:data.write,parts:new Map()};
 for(const f of data.fns){
   const part=ioFacts(f.body);
   info.parts.set(f.name,{name:f.name,read:part.reads.length>0,print:part.writes.length>0,writeBack:/^\s*void\b/.test(f.decl)});
 }
 profiles.set(q,info);return info;
}
export function inspectIntent(q,src,facts,profile,lesson){
 const note=contractWarning({
   source:src,fn:profile.fn,mainSupplied:profile.fn,en,expectsRead:profile.read,expectsPrint:profile.print,
   method:lesson.method,writeBack:/^\s*void\b/.test(q.prototype||''),
   scope:pos=>{
     if(!profile.fn)return;
     const current=facts.fns.find(f=>f.from<pos&&pos<f.to);
     if(current)return profile.parts.get(current.name);
     return profile.parts.size===1?profile.parts.values().next().value:undefined;
   }
 });
 if(note){
   if(q.id==='5_6_3'||q.id==='5_6_11'){
     note.advice+=' '+t('fact 只求一个 n 的阶乘。让乘积从 1 开始，算完再返回。0 和 1 的阶乘都是 1。',
       'fact handles one factorial. Start with a product of 1 and return it after multiplying. Both 0! and 1! are 1.');
   }
   return note;
 }
 return null;
}
export function detailStages({q,lesson,facts,found,entry,needsPrint,hasRead,missingReturn,logic,result,action}){
 const steps=[],add=(label,ok)=>{steps.push([label,!!ok]);return steps.length-1};
 const fn=!!q.prototype;
 const body=facts.fns.map(f=>f.body).join('\n');
 const recur=facts.fns.some(f=>new RegExp('\\b'+f.name+'\\s*\\(').test(f.body));
 const logicSeen=logic||recur;
 const product=/\*=|[^*/]\*(?![=*/])/.test(body.replace(/^\s*(?:const\s+)?(?:int|double|float|long|char)\s*\*/gm,''));
 const specialFact=['5_6_3','5_6_11'].includes(q.id);
 const entryStep=add(fn?t('函数接口','Function interface'):t('程序入口','Entry point'),entry);
 const input=hasRead?add(t('读取输入','Read input'),facts.read):null;
 if(fn&&found.length>1){
   for(const [i,m] of [...q.prototype.matchAll(/(\w+)\s*\(([^)]*)\)/g)].entries()){
     const f=found[i];
     add(m[1],f&&f.body.replace(/\breturn\s+0\s*;|[;\s]/g,'').length>0);
   }
 }
 const actionStart=steps.length;
 if(specialFact){
   add(recur?t('递归出口','Base case'):t('初值与零阶乘','Initial value and 0!'),/\breturn\s+1(?:\.0*)?\s*;|=\s*1(?:\.0*)?\s*[;,]/.test(body));
   add(recur?t('缩小参数','Reduce n'):t('遍历因子','Visit factors'),recur?/\b\w+\s*-\s*1\b|--/.test(body):loop.test(body));
   add(t('累乘','Multiply factors'),product);
 }else if(lesson.kind==='nested'){
   add(t('确定范围','Set the range'),loop.test(body)||recur||/\bqsort\b/.test(body)||facts.write&&q.lab===1);
   add(t('逐项处理','Process each item'),logicSeen||facts.write&&q.lab===1);
 }else if(lesson.kind==='recursive'){
   add(t('终止条件','Stopping condition'),branch.test(body)||loop.test(body));
   add(t('递推关系','Recurrence'),logicSeen);
 }else if(lesson.kind==='pointer'){
   add(t('读取参数','Read parameters'),!!body&&found.some(f=>f?.params?.split(',').some(p=>{
      const id=p.match(/(\w+)\s*(?:\[\])?$/)?.[1];
      return id&&new RegExp('\\b'+id+'\\b').test(body);
   })));
 }else if(lesson.kind!=='fixed')add(action,logicSeen);
 const output=needsPrint?add(t('输出结果','Write output'),result):null;
 if(fn){
   const mustReturn=[...q.prototype.matchAll(/(?:^|;)\s*([^;]+?)\s*\(/g)].some(m=>!/^void\b/.test(m[1].trim()));
   if(mustReturn)add(t('返回值','Return value'),!missingReturn&&found.some(f=>f&&returns.test(f.body)&&!facts.shell));
   if(!mustReturn&&!needsPrint)add(t('写回参数','Update arguments'),assigns.test(body)||/\b(?:memcpy|strcpy|qsort|memmove|strncpy|strcat)\s*\(/.test(body)||logicSeen);
 }
 const check=add(t('本地通过','Pass tests'),false);
 const indices={entry:entryStep,input:input??actionStart,output:output??Math.max(0,check-1),logic:actionStart};
 const later=steps.slice(0,-1).findIndex(([,hit],i)=>!hit&&steps.slice(i+1,-1).some(([,ok])=>ok));
 const seenAfter=later>=0?steps.slice(later+1,-1).filter(([,ok])=>ok).at(-1)?.[0]:'';
 const order=later<0?'':t('先写“'+seenAfter+'”也可以。保留已经写好的部分，接下来补“'+steps[later][0]+'”。',
   'It’s fine to start with “'+seenAfter+'”. Keep that part and work on “'+steps[later][0]+'” next.');
 return {steps,indices,order,logicSeen,specialFact,recur,product};
}
export function factorialAdvice(q,flow,facts){
 if(!flow.specialFact||!facts.fns.length||facts.shell)return;
 const first=facts.fns.find(f=>f.name==='fact');
 if(!first)return;
 const body=first.body;
 const detail=(re,title,advice)=>{
   const m=re.exec(body);if(!m)return;
   return {title,advice,line:facts.line(first.from+1+facts.clean.slice(first.from+1,first.to).indexOf(body)+m.index),intent:true,lock:true};
 };
 const zero=body.match(/\b([a-zA-Z_]\w*)\s*=\s*0(?:\.0+)?\s*;/);
 if(zero&&(new RegExp('\\b'+zero[1]+'\\s*(?:\\*=|=\\s*'+zero[1]+'\\s*\\*)')).test(body))
   return detail(/\b\w+\s*=\s*0/,t('累乘不能从 0 开始','A product cannot start at 0'),
      t('0 乘任何数都还是 0。把累乘变量初始化为 1，再用 n = 0 和 n = 3 检查结果应为 1 和 6。','Multiplying by 0 keeps the product at 0. Start at 1 and trace n = 0 and n = 3. You should get 1 and 6.'));
 const sum=detail(/\+=/,t('确认累加与累乘的分工','Check what belongs in fact'),
    t('这里需要返回一个阶乘。若这行在累加各项，请检查调用方是否已经完成了求和。用 fact(3) 对照 3 × 2 × 1。','The return value is one factorial. If this line adds terms, check what the caller already sums. Trace fact(3) against 3 × 2 × 1.'));
 if(sum&&!flow.product)return sum;
 if(flow.recur&&!branch.test(body))return detail(/\bfact\s*\(/,t('递归前先留一个出口','Give the recursion a base case'),
    t('每次调用都要更接近出口。在下一次调用之前，先处理 n 为 0 或 1 时不必继续计算的情况。','Every recursive call must move closer to an exit. Handle 0 and 1 before calling fact again.'));
 if(loop.test(body)&&!flow.product&&!flow.recur)return detail(loop,t('每轮要更新乘积','Update the running product'),
    t('循环已经写了。用 n = 4 列一张表，因子从 2 到 4 时，乘积应依次为 2、6、24。检查循环体中哪一行改变了乘积。','The loop is in place. For n = 4, the factors 2, 3 and 4 give running products of 2, 6 and 24. Which line updates the product?'));
}

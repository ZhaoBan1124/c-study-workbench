// Data overlays are keyed by the original course IDs, never by their position on the screen.
import terms from './en-terms.json' with {type:'json'};
import theory from './en-theory.json' with {type:'json'};
import problems from './en-problems.json' with {type:'json'};
export const english=true;
export const languageOptions=[['zh-CN','简体中文'],['en','English']];
const labels={
 '补充':'Personal','个人练习':'Personal practice','个人导入':'Personal import','个人资料':'Personal material',
 '判断题':'True/false','单选题':'Single choice','多选题':'Select all that apply','填空题':'Fill in the blanks',
 '课程':'Lesson','自由编程':'Scratchpad','编程题':'Full program','函数题':'Function only','本地测试':'Local test','页面样例':'Sample case','固定输出':'Fixed output',
 '自定义':'Custom','自定义输入':'Custom input','教程自测':'Practice test'
};
export function label(v){
 if(typeof v!=='string')return v;
 if(v.startsWith('补充 · '))return 'Personal · '+(v==='补充 · 个人导入'?'Imported':v.slice(5));
 if(Object.hasOwn(labels,v))return labels[v];
 if(Object.hasOwn(terms,v))return terms[v];
 const category=v.match(/^(常规|边界|特殊) (\d+)$/);
 if(category)return ({'常规':'Typical case','边界':'Boundary case','特殊':'Special case'})[category[1]]+' '+category[2];
 return v.replace(/^测试 (\d+)( · 半分边界)?$/,(_,n,t)=>'Test '+n+(t?' · Half-cent tie':''))
  .replace(/^样例 (\d+)$/,'Sample $1').replace(/^(\d+) 的阶乘$/,'Factorial of $1').replace(/^本地自测 (\d+)$/,'Practice test $1');
}
// Replace fixed teaching comments only. Never run this over saved code or literal I/O.
export function sourceComments(src){
 return src?.replace(/(\/\/\s*|\/\*\s*)([^\r\n]*?)(\s*\*\/|(?=\r?$))/gm,(_,a,b,c)=>a+(Object.hasOwn(terms,b)?terms[b]:b)+c);
}
export function localBank(bank){
 return bank.map(raw=>{
    let copy;
    if(raw.id.startsWith('u-')){
      copy={...raw,author:label(raw.author),source:label(raw.source),
       topic:raw.topic==='个人练习'?'Personal practice':raw.topic};
      if(raw.type==='判断题')copy.options=['True','False'];
    }else{
      const q=raw.lab?problems[raw.id]:theory[raw.id];
      if(!q)throw Error('Missing English content for '+raw.id);
      copy={...raw,topic:label(raw.topic),source:label(raw.source),author:label(raw.author)};
      for(const k of raw.lab?['title','task','input','output','explanation','pitfall']:['stem','options','explanation']){
        if(Object.hasOwn(q,k))copy[k]=q[k];
      }
      if(raw.lab){
         for(const k of ['note','pageLimit'])if(raw[k])copy[k]=label(raw[k]);
         for(const k of ['reference','starter','driver','localDriver','extraDriver'])if(raw[k])copy[k]=sourceComments(raw[k]);
         if(raw.testSources)copy.testSources=raw.testSources.map(item=>({
             ...item,source:label(item.source),title:q.title,author:label(item.author),pageLimit:label(item.pageLimit)
         }));
         copy.samples=raw.samples.map(row=>({...row,name:label(row.name)}));
      }else copy.origin=label(raw.origin);
    }
    // Exam identity and related-problem scoring must use the exact source text in both languages.
    Object.defineProperty(copy,'original',{value:raw});
    return copy;
 });
}

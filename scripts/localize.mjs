// Localize source literals during the build. Never translate a rendered DOM or any user data.
import {parse} from 'acorn';
import {readFileSync} from 'node:fs';
import {basename} from 'node:path';
const files='login.js main.js ui.js editing.js display.js motion.js suite.js reports.js colors.mjs developers.js help.js quiz.js coding.js assist.js learn.js walkthrough.js workbook.js hints.mjs c-steps.mjs c-library.mjs'.split(' ');
const read=f=>readFileSync(f,'utf8');
const hasText=v=>/[\p{Script=Han}，。、]/u.test(v);
const tags=/<\/?(?:a|aside|article|button|div|li|ol|h[1-6]|label|footer|header|section|span|pre|br|code|p|small|summary|details|fieldset|legend|textarea|input|i|b|strong|time|em|kbd|option|select|nav|img|main|form|ul|svg|progress|meter|s|mark|hr|output|table|tr|th|td|thead|tbody|figcaption)(?=[\s/>])[^>]*>/gi;
const attribute=/\b((?:title|placeholder|aria-label|aria-description|aria-valuetext|alt|data-tip)=")([^"]*)"/g;
const marker=/⟬(\d+)⟭/g;
// Keep stable storage keys and comparisons with raw server metadata in either bundle.
function identifier(s,owner){
 if(['判断题','单选题','多选题','填空题','客观题综合练习','页面样例','个人导入','页面判对记录'].includes(s))return true;
 if(['自定义','函数','本地测试','教程自测','练习题'].includes(s)&&owner?.type==='BinaryExpression'&&['===','!==','==','!='].includes(owner.operator))return true;
 if(s==='第 2'||s==='补充')return true;
 if(s==='第 '&&owner?.type==='CallExpression'&&owner.callee?.property?.name==='startsWith')return true;
 return false;
}
function chunks(value,lookup){
 if(!hasText(value))return value;
 const part=v=>{
   if(!hasText(v))return v;
   const core=v.trim();if(!core)return v;
   const markers=[];
   const key=core.replace(marker,(_,n)=>{markers.push(n);return '{'+markers.length+'}'});
   const translated=lookup(key);
   let count=0;const seen=new Set();
   const ret=translated.replace(/\{(\d+)\}/g,(_,i)=>{
     if(!markers[i-1]||seen.has(i))throw Error('Invalid interpolation in '+key);
     seen.add(i);count++;return '⟬'+markers[i-1]+'⟭';
   });
   if(count!==markers.length)throw Error('Missing interpolation in '+key+' → '+translated);
   return v.replace(core,()=>ret).replace(/^[ \u3000]+(?=[.,;!?])/,'').replace(/^ {2,}/,' ').replace(/ {2,}$/,' ');
 };
 const attrs=text=>text.replace(attribute,(_,before,value)=>before+part(value)+'"');
 if(/^(?:\s*[\w-]+=|disabled\s+title=)/.test(value)&&value.includes('="')&&!value.includes('>'))return attrs(value);
 let start=0,out='';
 for(const match of value.matchAll(tags)){
   out+=part(value.slice(start,match.index))+attrs(match[0]);
   start=match.index+match[0].length;
 }
 return out+part(value.slice(start));
}
const quote=v=>JSON.stringify(v).slice(1,-1).replaceAll('`','\\`').replaceAll('${','\\${');
export function translateSource(file,lookup,source=read('ui/'+file)){
 const tree=parse(source,{sourceType:'module',ecmaVersion:'latest',locations:true});
 function process(node,parent){
   const raw=()=>source.slice(node.start,node.end);
   // The English help articles have their own structure, examples and reading order.
   if(file==='help.js'&&node.type==='LogicalExpression'&&node.operator==='||'&&node.left.name==='userGuide')return 'userGuide';
   const lookupHere=key=>lookup(key,file,node.loc.start.line);
   if(node.type==='Literal'&&typeof node.value==='string'){
     if(!hasText(node.value)||identifier(node.value,parent))return raw();
     const v=chunks(node.value,lookupHere);
     return v===node.value?raw():JSON.stringify(v);
   }
   if(node.type==='TemplateLiteral'){
     if(parent?.type==='TaggedTemplateExpression'){
       if(file!=='c-library.mjs'||node.expressions.length)throw Error(file+' tagged template');
       const rows=node.quasis[0].value.raw.split('\n');
       // In the signature table preserve the C prototypes and example argument syntax.
       return '`'+rows.map(row=>row.split('|').map((field,i)=>i?chunks(field,lookupHere):field).join('|')).join('\n')+'`';
     }
     const literals=node.quasis.map((v,i)=>v.value.cooked+(i<node.expressions.length?'⟬'+i+'⟭':'')).join('');
     const values=node.expressions.map(e=>process(e,node));
     const text=chunks(literals,lookupHere);
     return '`'+quote(text).replace(marker,(_,i)=>'${'+values[i]+'}')+'`';
   }
   if(!hasText(raw()))return raw();
   let result='',last=node.start;
   const children=Object.values(node).flatMap(c=>Array.isArray(c)?c:[c])
    .filter(c=>c?.type&&typeof c.start==='number').sort((a,b)=>a.start-b.start);
   for(const child of children){
     if(child.start<last)continue;
     result+=source.slice(last,child.start)+process(child,node);last=child.end;
   }
   return result+source.slice(last,node.end);
 }
 return process(tree);
}
export function inventory(){
 const list=new Map();
 for(const file of files)translateSource(file,(key,f,n)=>{
   if(!list.has(key))list.set(key,[]);
   list.get(key).push([f,n]);
   return key;
 });
 return [...list.entries()];
}
export function englishPlugin(modules,strings){
 return {name:'study-english',setup(b){
    b.onLoad({filter:/[\\/](?:ui|engine)[\\/][^\\/]+\.(m?js|json)$/},args=>{
       const id=basename(args.path);
       if(Object.hasOwn(modules,id))return {loader:'js',contents:modules[id]};
       if(!files.includes(id))return;
       const contents=translateSource(id,(key,f,n)=>{
          if(!Object.hasOwn(strings,key))throw Error(f+':'+n+' has no English text for '+key);
          if(/[\p{Script=Han}]/u.test(strings[key]))throw Error(f+':'+n+' untranslated '+key);
          return strings[key];
       },read(args.path));
       return {loader:'js',contents};
    });
 }};
}

import {wording} from './locale.mjs';
import {functions,headers,controls,callExample,interfaces} from './c-library.mjs';

const opens='([{', closes=')]}';
const isId=c=>!!c&&/[a-zA-Z_0-9]/.test(c);
const inputNames=new Set('scanf fscanf getchar fgetc getc fgets fread'.split(' '));
const outputNames=new Set('putchar printf puts fputs fprintf fwrite fputc putc'.split(' '));
const callStage=name=>inputNames.has(name)?'input':outputNames.has(name)?'output':'logic';
const decl=/\b(?:void|int|char|short|long|float|double|unsigned|signed|bool|size_t|struct\s+\w+)\s*\**\s*$/;
export function scanC(src){
 // Maintain offsets in UTF-16 so suggestions and CodeMirror refer to the same character.
 const plain=src.split(''),clean=plain.slice(),stack=[],groups=[],lines=[0],strings=[];
 let state='',start=0,firstBad=null,escaped=false;
 for(let i=0;i<src.length;i++){
   const ch=src[i],after=src[i+1];
   if(ch==='\n')lines.push(i+1);
   if(state==='//'||state==='/*'){
     if(state==='//'&&ch==='\n'){if(src[i-1]!=='\\')state='';continue}
     if(ch!=='\n')clean[i]=plain[i]=' ';
     if(state==='/*'&&ch==='*'&&after==='/'){clean[i+1]=plain[i+1]=' ';i++;state=''}
     continue;
   }
   if(state){
     if(ch!=='\n')clean[i]=' ';
     if(escaped){escaped=false;continue}
     if(ch==='\\'){escaped=true;continue}
     if(ch===state||ch==='\n'){
       if(ch==='\n')firstBad??={type:state,pos:start};
       strings.push({from:start,to:i+1,kind:state});state='';
     }
     continue;
   }
   if(ch==='/'&&(after==='/'||after==='*')){
     state=ch+after;start=i;clean[i]=clean[i+1]=plain[i]=plain[i+1]=' ';i++;continue
   }
   if(ch==='"'||ch==="'"){state=ch;start=i;clean[i]=' ';continue}
   if(opens.includes(ch)){
     let j=i-1;while(j>=0&&/\s/.test(clean[j]))j--;
     const end=j+1;while(isId(clean[j]))j--;
     const name=src.slice(j+1,end);
     const prefix=clean.slice(Math.max(0,j-65),j+1).join('');
     const group={name,at:i,from:j+1,ch,end:null,commas:[],semi:[],declaration:decl.test(prefix),depth:stack.length};
     groups.push(group);stack.push(group);
   }else if(closes.includes(ch)){
     if(!stack.length||stack.at(-1).ch!==opens[closes.indexOf(ch)]){firstBad??={type:ch,pos:i};continue}
     const g=stack.pop();g.end=i;
   }else if(stack.length&&stack.at(-1).ch==='('){
     if(ch===',')stack.at(-1).commas.push(i);
     if(ch===';')stack.at(-1).semi.push(i);
   }
 }
 const lineAt=pos=>{let a=0,b=lines.length;while(a+1<b){const m=(a+b)>>1;if(lines[m]<=pos)a=m;else b=m}return a+1};
 return {plain:plain.join(''),clean:clean.join(''),stack,state,start,strings,groups,lines,lineAt,firstBad};
}
export const hintHeaders=Object.freeze({
 'stdio.h':'printf、scanf、getchar 等标准输入输出函数',
 'math.h':'sqrt、pow、fabs 等数学函数','string.h':'strlen、strcmp 等字符串函数',
 'stdlib.h':'malloc、free、abs 等通用函数','ctype.h':'字符分类及大小写转换函数','stdbool.h':'bool、true 和 false',
 'limits.h':'各整数类型的数值范围','stddef.h':'size_t、NULL 等常见定义','time.h':'日期和时间函数'
});
const sampleHeader=q=>{
 if(q?.prototype)return 'stdio.h';
 return q?.reference?.match(/^\s*#\s*include\s*<([^>]+)>/m)?.[1]||'stdio.h';
};
function drafting(stage,line,title,advice,extra={}){
 return {stage,line,title,advice,partial:true,lock:true,example:'',why:'',...extra};
}
function directive(q,raw,line){
 const r=raw.trim(),m=/^#\s*(\w*)(.*)$/.exec(r);if(!m)return null;
 const word=m[1],body=m[2].trim();
 if(['define','ifdef','ifndef','undef'].includes(word)&&!body)
   return drafting('header',line,'补全 #'+word+' 指令','指令后还需要标识符。预处理指令单独占一行。');
 if(word&&word!=='include'&&!('include'.startsWith(word)||/^incl/i.test(word)))return null;
 const name0=body.replace(/^[<"《＜]/,'').split(/[>"》＞\s]/)[0];
 const name=headers.find(h=>name0&&h.startsWith(name0))||sampleHeader(q);
 const example='#include <'+name+'>';
 const help=(title,t)=>drafting('header',line,title,t,{example,why:hintHeaders[name]?'这个头文件提供'+hintHeaders[name]+'的声明。':'预处理器会在编译前读取该头文件提供的声明。',evidence:'检查第 '+line+' 行的头文件指令。'});
 if(word!=='include')return help('写完整的 #include 指令',!word?'在 # 后写 include，表示引入头文件。':'请先把 '+word+' 补成小写 include，检查字母和拼写。');
 if(!body)return help('补上头文件的尖括号','在 #include 后输入英文 < 和 >，再把头文件名放在中间。标准输入输出使用 stdio.h。');
 if(/^[_A-Z]\w*$/.test(body))return null;
 if(!/^["<]/.test(body))return help('检查头文件的开头','标准头文件名要放在英文尖括号内，例如 <stdio.h>。检查是否错用了中文符号。');
 const end=body[0]==='<'?'>':'"',pos=body.indexOf(end,1);
 if(pos<0){
   if(!name0)return help('填写头文件名并补上 '+end,`在 ${body[0]} 后写头文件名，例如 ${name}，最后用 ${end} 闭合。`);
   if(headers.includes(name0))return help('补上头文件末尾的 '+end,`文件名 ${name0} 已完整，在后面输入 ${end}。预处理指令行尾不加分号。`);
   return help('写完头文件名和 '+end,'现在读到 '+name0+'。'+(name.startsWith(name0)?'可补成 '+name+'，再输入 '+end+'。':'确认文件名包含 .h，并补上结束符 '+end+'。'));
 }
 const file=body.slice(1,pos).trim();
 if(!file)return help('填写头文件名','两个定界符之间还没有文件名。把光标移到中间，标准输入输出头文件名为 stdio.h。');
 if(!file.includes('.')||headers.some(h=>h!==file&&h.startsWith(file)))return help('补全头文件名','检查 '+file+' 的文件名和 .h 后缀。'+(name.startsWith(file)?'你可能要写 '+name+'。':''));
 if(body.slice(pos+1).trim())return help('结束这一行预处理指令','头文件的结束符之后不要写分号或其他语句。请换行后再写代码。');
 if(/^(?:stdi|studio|stdoi|sdtio|stdlo|stdio[.]h[.]h|stdlo[.]h|stido)(?:\.h)?$/i.test(file)||headers.some(h=>h.toLowerCase()===file.toLowerCase()&&file!==h))
   return help('核对头文件的拼写','文件名需要准确匹配。标准输入输出头文件拼作 stdio.h，留意字母顺序和大小写。');
 return null;
}
const paramsOf=(g,plain,end=g.end??plain.length)=>{
 const parts=[],points=[g.at,...g.commas.filter(x=>x<end),end];
 for(let i=1;i<points.length;i++)parts.push(plain.slice(points[i-1]+1,points[i]).trim());
 return parts;
};
const fmtAt={printf:0,scanf:0,sprintf:1,sscanf:1,fprintf:1,fscanf:1,snprintf:2};
export function formatFields(text,read=false){
 const specs=[];let partial='';
 const re=read?/^%(?:\*)?\d*(?:hh|ll|[hljztL])?(?:[diuoxXfFeEgGaAcspn]|\[\^?\]?[^\]]*\])/:/^%[-+ #0]*(?:\*|\d+)?(?:\.(?:\*|\d*))?(?:hh|ll|[hljztL])?[diuoxXfFeEgGaAcspn]/;
 for(let i=0;i<text.length;i++){
  if(text[i]!=='%')continue;
  if(text[i+1]==='%'){i++;continue}
  const m=re.exec(text.slice(i));
  if(!m){partial=text.slice(i,i+9);break}
  const token=m[0];i+=token.length-1;
  if(read&&token[1]==='*')continue;
  if(!read)for(const star of token.match(/\*/g)||[])specs.push(star);
  specs.push(token);
 }
 return {specs,partial};
}
function callProblem(g,ctx,lib){
 const f=lib.get(g.name),ctl=Object.hasOwn(controls,g.name)||g.name==='switch';
 if(g.declaration||(!f&&!ctl)||g.ch!=='(')return null;
 const line=ctx.lineAt(g.from),args=paramsOf(g,ctx.plain),blank=args.length===1&&args[0]==='';
 const stage=callStage(g.name);
 const explain=(title,advice,extra={})=>drafting(stage,line,title,advice,{example:f?callExample(f):'',why:f?.tip||controls[g.name]?.[1]||'',evidence:f?f.signature:'',...extra});
 if(ctl){
  if(g.name==='for'&&g.semi.length!==2)return explain('补全 for 的三个部分','圆括号内用两个英文分号分隔初始化、条件和步进。目前有 '+g.semi.length+' 个分号。',{example:'for (int i = 0; i < n; ++i)'});
  if(blank&&g.name!=='for')return explain(g.name==='sizeof'?'填写 sizeof 的操作数':`填写 ${g.name} 的条件`,g.name==='sizeof'?'括号中应写一个类型名或一个表达式。':'把判断表达式写进圆括号。例如 x > 0。相等比较使用两个等号。');
  if(g.end==null)return explain('闭合 '+g.name+' 的圆括号','先完成括号内的表达式，末尾补上英文 )。');
  return null;
 }
 const min=f.params.length-Number(f.variadic);
 if(blank&&min)return explain(`填写 ${g.name} 的第一个参数`,Object.hasOwn(fmtAt,g.name)&&fmtAt[g.name]===0?'先在圆括号里写一对英文双引号，里面填写格式串。需要一个整数时用 %d。':'第一个参数应当是 '+f.params[0]+'。检查函数声明中的参数顺序。');
 const missing=args.findIndex(a=>!a||/^(?:&|\*|\+|-|!|~)$/.test(a));
 if(missing>=0&&!blank)return explain(`补完 ${g.name} 的第 ${missing+1} 个参数`,args[missing]==='&'?'取地址符 & 后还要写接收数据的变量名，例如 &n。':'逗号之后还需要一个实参。结合函数声明核对第 '+(missing+1)+' 个位置。');
 if(Object.hasOwn(fmtAt,g.name)){
   const i=fmtAt[g.name],spec=args[i],reading=g.name.endsWith('scanf');
   if(spec&&/^"(?:[^"\\]|\\.)*"$/.test(spec)){
     const body=spec.slice(1,-1);
     if(body==='')return explain(`填写 ${g.name} 的格式串`,reading?'写出要读取的类型。例如 %d 读一个整数，%lf 读一个 double。':'双引号中还没有内容。可写要输出的文字，或用 %d、%.2f 等占位符。',{lock:false});
     const {specs,partial}=formatFields(body,reading);
     if(partial)return explain('完成格式说明符','检查 '+partial+'。% 后需要转换字母。整数用 %d，输出一个百分号用 %% 。');
     const actual=args.length-i-1;
     if(actual<specs.length)return explain('补充 '+g.name+' 的实参',wording.expectedArgs(specs.length,actual)+(reading?'给 '+specs[actual]+' 提供接收地址，普通变量前加 &。':'在格式串后用英文逗号分隔，再填写 '+specs[actual]+' 对应的值。'));
     if(actual>specs.length)return explain('核对格式串与实参数量',wording.expectedArgs(specs.length,actual)+'核对是否多了参数或漏写了占位符。',{lock:false});
   }
 }
 if(!blank&&args.length<min)return explain('补充 '+g.name+' 的参数','现在有 '+args.length+' 个参数，还需要 '+f.params[args.length]+'。');
 if(!f.variadic&&!blank&&args.length>min)return explain(`核对 ${g.name} 的参数个数`,'函数需要 '+min+' 个实参，检查是否有多余逗号或实参。');
 if(g.end==null)return explain('闭合 '+g.name+' 的圆括号','检查最后一个实参，然后在末尾补上英文 )。独立的函数调用语句还需要分号。');
 const before=ctx.clean.slice(0,g.from).split(/[;{}\n]/).at(-1).trim();
 const after=ctx.clean.slice(g.end+1).trimStart();
 if(!before&&(!after||after[0]==='}'))return explain('检查入口中的语句 · 缺少分号','这条 '+g.name+' 调用已闭合。在 ) 后面补英文分号，结束当前语句。',{example:callExample(f)+';',lock:false});
 return null;
}


function paramType(text){
 // For function parameters T a[] and T *a are equivalent. Top-level const on
 // a value parameter is irrelevant; const on a pointee is significant.
 const found=/^\s*(const\s+)?(struct\s+[A-Za-z_]\w*|long\s+long|(?:unsigned\s+)?(?:int|short|long|char)|double|float|bool|void)\b\s*((?:\*\s*)*)(?:[A-Za-z_]\w*)?\s*(\[[^\]]*\])?\s*$/.exec(text);
 if(!found)return null;
 const ptr=found[3].replace(/\s/g,'')+(found[4]?'*':'');
 return (ptr&&found[1]?'const ':'')+found[2].replace(/\s+/g,' ')+ptr;
}
function checkParameters(fn,g,ctx,n){
 const params=paramsOf(g,ctx.plain);
 const advice=(title,content)=>drafting('entry',n,title,content,{example:fn.signature,why:'裁判按照题面声明调用你的函数。形参名可以改变，返回类型、形参顺序和指针层数必须兼容。'});
 if(params.length!==fn.params.length||params.some(v=>!v)){
    return advice('核对函数形参 · '+fn.name,wording.params(fn.name,fn.params.length,params.filter(Boolean).length));
 }
 for(let j=0;j<params.length;j++){
   const need=paramType(fn.params[j]),got=paramType(params[j]);
   if(!need||!got)continue;
   if(got!==need)return advice('核对函数形参类型',`第 ${j+1} 个参数需要 ${need}，当前为 ${got}。请核对类型、const 和星号。`);
   if(/^(?:const\s+)?(?:char|int|double|float|bool|struct\s+\w+)\s*\**$/.test(params[j]))
     return advice('给形参补上名字','这是函数定义，第 '+(j+1)+' 个形参需要名字，函数体通过它使用传入的值。');
 }
 return null;
}
function blockProblem(ctx){
 const clean=ctx.clean;
 const line=pos=>ctx.lineAt(pos);
 const issue=(re,title,help)=>{
   const m=re.exec(clean);if(!m)return null;
   return drafting('syntax',line(m.index),title,help,{lock:false});
 };
 const checked=issue(/(?:\b(?:int|float|double|char|short|long|bool|size_t)\s*\**\s*)?\b[a-zA-Z_]\w*\s*=(?!=)\s*;/,
 '补上赋值的右侧','等号右边需要一个值或表达式，例如把计数器初始化为 0。')||
 issue(/\b(?:int|char|long|float|double|size_t|bool)\s*;/,'声明缺少变量名','类型名和分号之间需要变量名。先确认数据的含义，再为变量取名。')||
 issue(/\b(?:if|while|for|switch)\s*\([^{};]*[+\-*/<>=!%|&]\s*\)/,'完成判断表达式','比较或运算符右侧还需要一个值。检查是否漏写了边界或变量。');
 if(checked){
  // Quoted values were masked, so rule out a string or character on the right.
  const raw=ctx.plain.split('\n')[checked.line-1]||'';
  if(!/["']/.test(raw)&&!/[+\-]{2}\s*\)/.test(raw))return checked;
 }
 for(const g of ctx.groups){
   if(g.ch!=='('||!g.declaration||g.end==null)continue;
   const idx=ctx.groups.find(k=>k.ch==='{'&&k.at>g.end&&!ctx.clean.slice(g.end+1,k.at).trim());
   if(!idx)continue;
   const before=ctx.clean.slice(0,g.from).split(/[;}\n]/).at(-1).trim();
   const ret=/\breturn\s*;/.exec(clean.slice(idx.at+1,idx.end??clean.length));
   if(ret&&!/\bvoid\s*$/.test(before)&&!ctx.plain.slice(idx.at+1+ret.index,idx.at+1+ret.index+ret[0].length).match(/["']/))
     return drafting('output',line(idx.at+1+ret.index),'给 return 补上结果',g.name+' 需要返回一个值。把结果表达式写在 return 与分号之间，核对它与函数的返回类型。');
 }
 return null;
}

function entryProblem(q,ctx,where,required){
 const flat=ctx.clean.replace(/^[ \t]*#.*$/gm,t=>' '.repeat(t.length));
 const head=flat.trim();
 if(!head)return null;
 if(!q.prototype){
   const m=/\bmain\s*\(/.exec(flat);
   if(!m){
     if(/^(?:i|in|int|int\s+m(?:a(?:i(?:n)?)?)?)$/.test(head)){
       const hasMain=/main$/.test(head);
       return drafting('entry',where,hasMain?'给 main 补上圆括号':'写完程序入口的名字',hasMain?'在 main 后写 (void)，表示入口不接收参数。':'完整程序的入口名称为 main，返回类型写 int。先把这一部分写完整。',{example:'int main(void)'});
     }
   }else{
     const g=ctx.groups.find(x=>x.from===m.index&&x.name==='main'&&x.ch==='(');
     if(g){
       const n=ctx.lineAt(g.from),args=flat.slice(g.at+1,g.end??flat.length).trim();
       if(g.end==null||/^(v|vo|voi)$/.test(args))return drafting('entry',n,'补全 main 的参数部分','本题无需命令行参数，可在圆括号中写 void。确认右括号 ) 已写好。',{example:'int main(void)'});
       if(/^void\s+main\b/.test(head))return drafting('entry',n,'修改 main 的返回类型','本地 C17 环境中 main 返回 int。没有参数时可写 int main(void)。',{example:'int main(void)'});
       const rest=flat.slice(g.end+1).trim();
       if(!rest||rest===';')return drafting('entry',n,'给 main 添加函数体','在参数右括号后使用一对花括号。只加分号会变成函数声明。',{example:'int main(void) {\n    \n}'});
     }
   }
 }else{
   if(!head.includes('(')&&required.length){
     const want=required.find(x=>x.signature.startsWith(head))||required[0];
     return drafting('entry',where,'先写完 '+want.name+' 的函数头','本题由裁判负责调用。先写返回类型和函数名，再逐个补齐形参。',{example:want.signature});
   }
   for(const fn of required){
     const g=ctx.groups.find(x=>x.name===fn.name&&x.ch==='('&&x.declaration);
     if(!g)continue;
     const n=ctx.lineAt(g.from);
     const begin=flat.slice(0,g.from).split(/[;{}]/).at(-1).trim().replace(/^(?:static\s+|inline\s+)+/,'').replace(/\s+/g,' ').replace(/\s*\*/g,'*');
     const type=fn.signature.split('(')[0].slice(0,-fn.name.length).trim().replace(/\s*\*/g,'*');
     if(begin&&/^(?:int|float|double|char\*?|bool|long|void)$/.test(begin)&&begin!==type&&!(type==='bool'&&begin==='int'))
       return drafting('entry',n,`核对 ${fn.name} 的返回类型`,'接口要求 '+type+'，你写的是 '+begin+'。返回类型要与裁判声明一致。',{example:fn.signature});
     if(g.end==null)return drafting('entry',n,`补全 ${fn.name} 的参数表`,'按顺序写出每个形参的类型和名字，用英文逗号分隔。核对指针星号和数组下标。',{example:fn.signature});
     const params=checkParameters(fn,g,ctx,n);if(params)return params;
     const rest=flat.slice(g.end+1).trim();
     if(!rest||rest===';')return drafting('entry',n,'开始定义 '+fn.name,'声明之后需要用花括号写出函数体。函数题只写要求的实现，裁判负责调用。',{example:fn.signature+' {\n    \n}'});
   }
 }
 return null;
}
function fragment(ctx,position,lib){
 const n=ctx.lineAt(position),raw=ctx.clean.slice(ctx.lines[n-1],position);
 const segment=raw.split(/[;{}]/).at(-1).trim();
 const rest=ctx.clean.slice(position,ctx.lines[n]??ctx.clean.length);
 if(!segment||!/^\s*(?:}|$)/.test(rest))return null;
 const word=segment.match(/[A-Za-z_]\w*$/)?.[0];
 if(word&&(lib.has(word)||Object.hasOwn(controls,word))){
    const fn=lib.get(word);
    if(!decl.test(segment.slice(0,-word.length)))
      return drafting(callStage(word),n,`给 ${word} 添加圆括号`,fn?word==='printf'?'函数名已经写好。接着输入 ()，在里面放一对英文双引号，先把要输出的文字写在引号内。':word==='scanf'?'先写 ()，把带有占位符的双引号放在里面。再用逗号分隔接收地址，例如已经声明的 int 变量 n 的地址为 &n。':
       '函数名写好了。接着输入英文 ( 和 )，'+(fn.params.length?'第一个实参对应 '+fn.params[0]+'。':'这个函数没有参数，括号内留空。'):'在括号中写控制表达式，注意使用英文标点。',{example:word==='printf'?'printf("text");':fn?callExample(fn):'',why:fn?.tip||controls[word]?.[1],evidence:fn?.signature||''});
 }
 if(!ctx.groups.some(x=>x.ch==='{'&&x.at<position&&(x.end==null||x.end>=position)))return null;
 if(/^(?:unsigned\s+|signed\s+|const\s+)?(?:int|double|char|long(?: long)?|short|float|bool|size_t)\s*\**$/.test(segment))
   return drafting('logic',n,'补全变量声明','类型之后还需要变量名。按题意选择初值，多项声明用英文逗号分隔，最后加分号。',{example:'int count = 0;'});
 if(/^(?:int|double|char|long|short|float|bool|size_t)\b[^;=]*\w$/.test(segment))
   return drafting('logic',n,'写完这条声明','如果只声明变量，请补英文分号。需要初始化时，在变量名后写 = 和初值。');
 if(/^return\b/.test(segment))return drafting('output',n,'写完 return 语句',segment==='return'?'有返回值的函数需要在 return 后写一个结果表达式，再加分号。void 函数可以直接写 return;。':'检查返回值表达式是否完整，末尾加英文分号。');
 if(/^(?:if|while|for|switch)\b.*\)$/.test(segment))
   return drafting('logic',n,'补上控制语句的执行部分','条件后需要一条语句或一对花括号。注意不要在条件右括号后误加分号。');
 if(/(?:[+\-*/%=&|<>^!?:,])$/.test(segment)&&!/(?:\+\+|--|:)$/.test(segment))
   return drafting('logic',n,'完成当前表达式','末尾的 '+segment.at(-1)+' 后还需要操作数或值。补全表达式后再结束这条语句。');
 if(/^(?:printf|scanf|puts|putchar|getchar|fgets|sqrt|strlen|pow|strcmp|for|while|return|int|double|float)$/.test(word||''))return null;
 if(word&&word.length>=2&&segment===word){
  const names=[...lib.keys(),'int','float','double','while','for','if','return'];
  const next=names.find(x=>x.startsWith(word)&&x!==word);
  if(next)return drafting(callStage(next),n,'先完成当前标识符','你正在写 '+word+'。如果打算使用 '+next+'，先补全名字，再检查后续符号。',{example:lib.has(next)?callExample(lib.get(next)):next});
 }
 return null;
}
export function unfinished(q,src,position=src.length){
 const ctx=scanC(src),caret=Math.min(src.length,Math.max(0,position)),line=ctx.lineAt(caret);
 const rows=ctx.plain.split('\n');
 for(let i=0;i<rows.length;i++){
   const r=rows[i];
   if(!/^\s*#/.test(r))continue;
   const issue=directive(q,r,i+1);
   if(issue)return issue;
 }
 const open=ctx.state&&ctx.state!=='//'?{type:ctx.state,pos:ctx.start}:null;
 const bad=ctx.firstBad&&['"',"'"].includes(ctx.firstBad.type)?ctx.firstBad:open;
 if(bad){
   const comment=bad.type==='/*',str=bad.type==='"';
   return drafting('syntax',ctx.lineAt(bad.pos),comment?'闭合多行注释':str?'补齐字符串的双引号':'补齐字符常量的单引号',
     comment?'在注释末尾写 */。注释里的括号和分号不会执行。':str?'使用成对的英文双引号。换行请写 \\n，字符串中的双引号需要转义。':'字符常量用一对英文单引号包住一个字符或一个转义序列。',{example:comment?'/* 说明 */':str?'"text\\n"':"'A'"});
 }
 const required=interfaces(q),lib=new Map([...functions,...required.map(f=>[f.name,f])]);
 const head=entryProblem(q,ctx,line,required);if(head)return head;
 if(ctx.firstBad&&closes.includes(ctx.firstBad.type)){
   const token=ctx.firstBad.type;
   const inside=ctx.stack.at(-1);
   if(inside&&inside.ch==='('&&lib.has(inside.name)){
      const issue=callProblem(inside,ctx,lib);if(issue)return issue;
   }
   return drafting('syntax',ctx.lineAt(ctx.firstBad.pos),'检查配对的括号','这个 '+token+' 与前面配对的符号不符。先核对本行中最里面的括号。',{lock:false});
 }
 const candidate=fragment(ctx,caret,lib);
 const groups=ctx.groups.filter(g=>g.name&&g.ch==='('&&(lib.has(g.name)||Object.hasOwn(controls,g.name)));
 // Check the innermost active argument before interpreting its outer expression.
 for(let i=groups.length-1;i>=0;i--){
   const g=groups[i];
   if(g.at>=caret||g.end!=null&&g.end<caret)continue;
   const note=callProblem(g,ctx,lib);if(note)return note;
 }
 if(candidate)return candidate;
 for(const g of groups){
   const note=callProblem(g,ctx,lib);if(note)return note;
 }
 const block=blockProblem(ctx);if(block)return block;
 const pending=/\b(for|if|while|switch)\s*\([^(){}]*\)\s*\{\s*\}/.exec(ctx.clean);
 if(pending&&!ctx.plain.slice(pending.index,pending.index+pending[0].length).includes('/*')){
    const isLoop=/^(for|while)$/.test(pending[1]);
    return drafting('logic',ctx.lineAt(pending.index),'填写 '+pending[1]+' 的执行内容',isLoop?'当前循环体还是空的。先写每轮要重复的操作，再确认循环变量最终能让条件变为假。':'条件后的分支是空的。写清条件成立时需要执行哪条语句，必要时再处理其他分支。',{lock:false});
 }
 const openGroup=ctx.stack.at(-1);
 if(openGroup&&openGroup.ch==='[')return drafting('logic',ctx.lineAt(openGroup.at),'补全数组下标','检查下标或数组长度，再写英文右方括号 ]。下标从 0 开始。');
 if(openGroup&&openGroup.ch==='(')return drafting('syntax',ctx.lineAt(openGroup.at),'先补齐代码结构','这对圆括号还没有结束。先检查括号中的表达式，再补英文 )。');
 if(openGroup&&openGroup.ch==='{'){
    const hasBody=ctx.plain.slice(openGroup.at+1).trim();
    return drafting('syntax',ctx.lineAt(openGroup.at),'先补齐代码结构 · 函数体或代码块',hasBody?'为这里的左花括号配对。先结束里面的语句，再补上对应的 }。':'已写下左花括号。把光标放在新的一行，先添加对应的右花括号 }，再在中间实现功能。',{example:'{\n    \n}'});
 }
 return null;
}

import {caseAdvice,judgeText} from './judge-view.mjs';
import {taskProfile,inspectIntent,detailStages,factorialAdvice} from './coach.mjs';
import {wording} from './locale.mjs';
import {label as localLabel} from './locale.mjs';
import {unfinished,scanC} from './c-steps.mjs';
import {cppLanguage} from '@codemirror/lang-cpp';
import {lessons} from './lessons.mjs';

// Only inspect the current document. Comments and string literals
// are not evidence that a function has been implemented.
function inspect(src){
 const lines=[0];for(let i=0;i<src.length;i++)if(src[i]==='\n')lines.push(i+1);
 const line=pos=>{let lo=0,hi=lines.length;while(lo+1<hi){const m=(lo+hi)>>1;if(lines[m]<=pos)lo=m;else hi=m}return lo+1};
 const tree=cppLanguage.parser.parse(src);
 const masked=src.split(''),without=src.split(''),calls=[],fns=[],issues=[];
 const blank=(a,b,also)=>{for(let k=a;k<b;k++)if(masked[k]!=='\n'){masked[k]=' ';if(also)without[k]=' '}};
 tree.iterate({enter(n){
    const kind=n.name,raw=()=>src.slice(n.from,n.to);
    if(kind.endsWith('Comment')){blank(n.from,n.to,true);return false}
    if(['String','CharLiteral','RawString','SystemLibString'].includes(kind)){blank(n.from,n.to,false);return false}
    if(kind==='CallExpression'){
      const head=n.node.firstChild;
      if(head&&head.name==='Identifier')calls.push({name:src.slice(head.from,head.to),line:line(head.from),code:raw().slice(0,700),from:n.from,to:n.to});
    }
    if(kind==='FunctionDefinition'){
      const body=n.node.getChild('CompoundStatement');
      if(body){
        const decl=src.slice(n.from,body.from);
        const found=decl.match(/([a-zA-Z_]\w*)\s*\(([^()]*)\)\s*$/);
        if(found)fns.push({name:found[1],params:found[2].trim(),decl,line:line(n.from),from:body.from,to:body.to});
      }
    }
    if(n.type.isError)issues.push({line:line(n.from),pos:n.from});
 }});
 const clean=masked.join(''),visible=without.join('');
 // When a declaration is half typed, the tolerant parser may not recognize it yet.
 for(const f of fns)f.body=clean.slice(f.from+1,f.to-(clean[f.to-1]==='}'?1:0)).trim();
 const occupied=visible.replace(/^\s*#.*$/gm,'').trim();
 let broken=null,stack=[];
 const pairs={')':'(',']':'[','}':'{'};
 for(let i=0;i<clean.length;i++){
  const c=clean[i];
  if('([{'.includes(c)){stack.push([c,i]);continue}
  if(!')]}'.includes(c))continue;
  if(stack.at(-1)?.[0]!==pairs[c]){broken={line:line(i),reason:'这个 '+c+' 与前面的括号不匹配，先从这里向上检查。'};break}stack.pop();
 }
 if(!broken&&stack.length){const [c,i]=stack.at(-1);broken={line:line(i),reason:'这里的 '+c+' 还缺对应的右括号。先补齐这一层再继续。'}}
 const has=(r)=>calls.some(c=>r.test(c.name));
 const read=has(/^(?:scanf|fscanf|fgets|getchar|getc|fgetc|fread|gets|read|gets_s|fgetchar)$/);
 const write=has(/^(?:printf|puts|putchar|putc|fputs|fputc|fprintf|fwrite|write|vprintf)$/);
 const first=r=>{const m=r.exec(clean);return m?line(m.index):0};
 const shell=fns.length>0&&fns.every(f=>!f.body.replace(/\breturn\s+0\s*;|[;\s]/g,''));
 return {clean,visible,occupied,calls,fns,issues,line,first,read,write,broken,shell};
}
const requiredFns=q=>[...q.prototype.matchAll(/(\w+)\s*\(([^)]*)\)/g)].map(m=>({name:m[1],params:m[2]}));
function diagHelp(log){
 const item=log.match(/(?:answer|main)\.c:(\d+):(\d+): (?:fatal )?error:\s*([^\n]+)/);
 const err=item?.[3]||log.split('\n').find(s=>s.includes('error:'))||log.split('\n')[0];
 let tip='从第一条诊断开始，先修复它再编译，后面的错误可能会随之消失。';
 if(/expected ';'/.test(err))tip='检查这一行和它的上一条完整语句，尤其是变量声明、赋值和函数调用结尾的英文分号。';
 else if(/file not found|not found.*header/i.test(err))tip='头文件没有找到。核对尖括号中的英文拼写和 .h 后缀，标准输入输出对应 stdio.h，数学函数对应 math.h。';
 else if(/use of undeclared identifier .(?:printf|scanf|puts|getchar|putchar)./.test(err))tip='先核对输入输出函数的名字和括号，再检查文件开头是否已正确引入 stdio.h。';
 else if(/undeclared identifier/.test(err))tip='核对这个名字的拼写和大小写，确认它已经在当前作用域内声明。';
 else if(/undeclared (?:library )?function|implicit function declaration/.test(err))tip='先检查函数名，再看是否缺少头文件或函数声明。printf 和 scanf 需要 stdio.h，sqrt 和 pow 需要 math.h。';
 else if(/redefinition of 'main'/.test(err))tip='裁判或当前源文件已提供 main。请只保留一个程序入口。';
 else if(/conflicting types|incompatible|too (few|many)/.test(err))tip='逐项比对函数声明、实参个数、指针层数与返回类型。调用时不写类型名。';
 else if(/expected expression|expected identifier/.test(err))tip='查看运算符左右是否都有操作数，并检查函数名、逗号和括号是否完整。';
 else if(/expected ['"]?[)}\]]/.test(err))tip='从提示位置向前找尚未闭合的括号。常见情况是 if 条件、函数调用或循环体缺半边。';
 else if(/undefined symbol: main|undefined reference to .main/.test(log))tip='需要一个可识别的 main 函数定义，注意拼写为 main，不能写成 mian。';
 else if(/undefined symbol|undefined reference/.test(log))tip='声明让编译器知道函数签名，链接时仍要有函数体。检查是否漏写了一个指定函数。';
 else if(/invalid character|unexpected character|unterminated|missing terminating/.test(log))tip='核对英文引号是否成对，是否误用了中文分号、括号或引号，或把换行写进了未闭合的字符串。';
 return {title:'先修复编译问题',advice:tip,evidence:err.slice(0,240),line:item?Number(item[1]):0};
}
function failedCase(q,r){
 const bad=r.cases.find(t=>!['OK','AC'].includes(t.verdict));
 if(!bad)return null;
 if(bad.hidden||bad.issue)return {title:judgeText[bad.check]||judgeText.check,
    advice:caseAdvice(bad,q),evidence:wording.passedRatio(r.passed,r.total)};
 const prefix=localLabel(bad.source)+' · '+localLabel(bad.name);
 if(bad.verdict==='TLE')return {title:'找出没有结束的路径',advice:'写出循环的初值、继续条件和每轮变化。检查 continue 之前是否漏了更新、读入失败后是否继续循环，递归是否越来越接近出口。',evidence:prefix+' 超过本地时间限制。',test:bad};
 if(bad.verdict==='RE'){
  const text=bad.error||'';
  const advice=/输出|output/i.test(text)?'检查打印语句是否放在不会停止的循环中，或是否把本应在循环外打印的结果重复打印。':/栈|stack/i.test(text)?'检查递归调用能否到达基例。再检查函数内是否放置了过大的局部数组。':/退出码|exit code/i.test(text)?'检查 main 的返回值以及输入失败时提前退出的分支，正常结束通常返回 0。':'对照这个输入手算，重点检查分母为零、数组下标、指针目标以及整数运算范围。';
  return {title:'先排查运行错误',advice,evidence:prefix+' · '+text,test:bad};
 }
 if(bad.verdict!=='WA')return null;
 const norm=x=>x.replace(/\r\n?/g,'\n'),a=norm(bad.stdout),b=norm(bad.output);
 let ix=0;while(ix<a.length&&ix<b.length&&a[ix]===b[ix])ix++;
 let advice='';
 if(a.trim().replace(/\s+/g,' ')===b.trim().replace(/\s+/g,' ')||a.replace(/\s/g,'')===b.replace(/\s/g,'')){
   advice='非空白内容相同。逐行检查缩进、列宽、分隔空格和末尾换行，可点击结果区的眼睛图标显示空白。';
 }else if(!a.trim())advice='这个用例没有产生预期文字。检查输出语句是否在永远进入不了的分支里，或是否过早返回。';
 else if(!b)advice='这组输入不应该打印任何内容，检查是否额外输出了提示文字或空行。';
 else if(a.trim().toLowerCase()===b.trim().toLowerCase())advice='结果内容很接近，先核对大小写。字符串比较会区分大写、小写和标点。';
 else if(a.includes(b.trim())&&b.trim())advice='已经出现了需要的答案，但有额外文字。检查调试输出、输入提示和重复打印。';
 else if(a.split('\n').length!==b.split('\n').length&&b.includes('\n')&&Math.abs(a.split('\n').length-b.split('\n').length)>1)advice='输出行数有差异。检查循环边界、空行和换行语句的位置。';
 else advice=q.pitfall;
 const head=b.slice(0,ix).split('\n');
 return {title:'针对首个未通过用例调整',advice,evidence:`${prefix}，首处差异在输出第 ${head.length} 行、第 ${Array.from(head.at(-1)).length+1} 列。`,test:bad};
}
function localWarning(q,f){
 const find=(re,title,advice)=>{
  const n=f.first(re);
  return n?{title,advice,line:n,evidence:'根据当前代码的写法，这里值得先检查。'}:null;
 };
 const punct=find(/[；，｛｝（）“”]/,'检查中文标点','C 语法中的分号、括号和字符串定界符需要使用英文半角符号。字符串里面的中文文字可以保留。');
 if(punct)return punct;
 if(!q.prototype){
  const bad=f.calls.find(c=>c.name==='scanf'&&/^scanf\s*\(\s*"(?:\s*%[difu]|%lf)"\s*,\s*\w+\s*\)$/.test(c.code));
  if(bad&&!/\b(?:int|float|double|long)\s*\*/.test(f.clean))return {title:'核对读入变量的地址',advice:'如果传入的是普通数值变量，scanf 需要它的地址。变量名前应有 &。已经是指针或数组时处理方式不同。',line:bad.line};
 }
 if(q.id==='2_7_4'){
   const z=find(/\/\s*4(?![\w.])/,'检查平均值的小数部分','如果分子是整数，除以整数 4 会先截断。让一个操作数在除法发生前变为浮点数，再试 1 2 3 4。');
   const dividend=f.clean.match(/(\w+)\s*\/\s*4(?![\w.])/);
   const hasFloatOperand=/\(\s*(?:double|float)\s*\)\s*(?:\w+|\([^()]*\))\s*\/\s*4/.test(f.clean)||dividend&&new RegExp('\\b(?:double|float)\\s+[^;=]*?\\b'+dividend[1]+'\\b').test(f.clean);
   if(z&&!hasFloatOperand)return z;
 }
 if(['2_7_3','2_7_13'].includes(q.id)){
   const z=find(/\b5\s*\/\s*9(?![.\d])/,'留意整数相除','5/9 会先得到整数 0。先乘温度差，或使用浮点常量，再按题意输出。');if(z)return z;
 }
 if(['2_7_14','4_7_6','4_7_15','9_6_1','3_7_4','5_6_15','4_7_17'].includes(q.id)){
   const z=find(/\^/,'检查乘方符号','C 中 ^ 表示按位异或。固定的平方、立方可用连乘，其他幂可以用递推或题目允许的数学函数。');if(z)return z;
 }
 if(q.id==='7_6_10'&&f.calls.some(c=>/^str(?:len|cpy|cat|chr|rev)/.test(c.name)))return {title:'留意题目的函数限制',advice:'这道题限制调用字符串处理函数。可以让另一个指针向后扫描到结束字符，再从两端向中间交换。',line:f.calls.find(c=>c.name.startsWith('str'))?.line};
 if(['3_7_3','10_7_3'].includes(q.id)&&f.calls.some(c=>c.name==='scanf'&&/"\s+%c/.test(c.code)))return {title:'保留待统计的空白',advice:'%c 前的空格会跳过换行和普通空格，影响计数。考虑逐个调用 getchar。'};
 if(q.id==='10_7_2'){
   const issue=find(/\b(?:grade|score|mark|x|s)\s*>\s*(?:85|60)\b/,'检查证书的分界点','把恰好 85 分和 60 分代入判断。两个分数都应进入较高一档，核对是否漏掉了等号。');
   if(issue)return issue;
 }
 if(q.id==='10_7_3'){
   const countRead=f.calls.find(c=>c.name==='scanf'&&/"\s*%[di](?:\\n|\s)+"/.test(c.code));
   if(countRead)return {line:countRead.line,title:'只读完字符数所在行',advice:'格式串结尾的空白会一直读到下一个非空白字符。数据如果以空格开头，就会漏计。先读 N，再单独消耗第一行的换行。'};
 }
 if(q.id==='11_7_5'){
   const wrong=f.calls.find(c=>c.name==='printf'&&/=\s*%4d/.test(c.code));
   if(wrong)return {line:wrong.line,title:'检查乘积的对齐方向',advice:'%4d 会在数字左边补空格。题目要求乘积靠左，在字段宽度前加上左对齐标志。'};
 }
 if(q.id==='12_6_2'){
   const abs=f.calls.find(c=>c.name==='abs'&&/abs\s*\(\s*[Nn]\s*\)/.test(c.code));
   if(abs)return {line:abs.line,title:'试试最小的 int',advice:'最小 int 的绝对值可能超过 int 上限。可以先对 10 取余，再只对这一位取绝对值。'};
 }
 if(['13_7_3','13_7_4','13_7_5'].includes(q.id)){
   const word=f.calls.find(c=>c.name==='scanf'&&/"\s*%\d*s/.test(c.code));
   if(word&&!f.calls.some(c=>['fgets','getchar'].includes(c.name)))return {line:word.line,title:'整行中可能有空格',advice:'%s 遇到空白就会停止。例如 a b a 只会读到第一个 a。试用 fgets 读完整行，只去掉行尾的换行。'};
 }
 if(q.id==='14_6_2'){
   const end=f.calls.find(c=>c.name==='printf'&&/"%d"/.test(c.code));
   if(end&&!f.calls.some(c=>c.name==='putchar'||c.name==='puts'||c.name==='printf'&&/["%d] /.test(c.code)))return {line:end.line,title:'核对数字后面的空格',advice:'每个数字后都要跟一个空格，最后一个数字也一样。先写出 n 等于 1 的输出，把行末空格标出来。'};
 }
 if(q.id==='14_7_3'){
   const narrow=f.calls.find(c=>c.name==='printf'&&/^\s*printf\s*\(\s*"%d(?: |\\n)?"/.test(c.code));
   if(narrow&&!f.calls.some(c=>c.name==='putchar'))return {line:narrow.line,title:'每个素数要占六列',advice:'把期望输出当成十个六列宽的格子。用 %6d 让数字右对齐，字段之间不再单独补空格。'};
 }
 if(q.id==='6_7_7'&&/\b(?:int|long)\s+\w+\s*\[\s*9\s*\]/.test(f.clean))return {title:'给新元素预留位置',advice:'原序列最多 9 个元素。如果在原数组内插入新值，请至少保留 10 个位置。'};
 return null;
}
const clueRules={
 fixed:['输出文字',/printf|puts|putchar|fwrite/],branch:['分支判断',/\bif\b|\bswitch\b|\?|[<>]|==|!=/],
 digits:['数位处理',/%|\/\s*10\b|\bpow\b|\[[^\]]*\]|getchar|putchar/],
 swap:['比较或交换',/[<>]|\bwhile\b|\bfor\b|\bswap\s*\(/],array:['数组操作',/\[|\bmalloc\b|\bcalloc\b|\bstrcmp\b|\*\w+\+\+/],
 nested:['循环或枚举',/\b(?:for|while|do)\b/],loop:['循环或遍历',/\b(?:for|while|do)\b|\b(?:str\w+|qsort)\s*\(/],
 math:['数值计算',/[+\-*\/%]|\b(?:pow|sqrt|hypot|abs|fmod)\s*\(/],struct:['成员操作',/->|\.\s*[a-zA-Z_]\w*|\bstruct\b/],
 pointer:['指针写回',/\*\s*\w+\s*=|\w+\s*\[\s*0\s*\]\s*=/],recursive:['递归或迭代',/\b(?:for|while|do)\b/]
};
export function guide(q,src,previous=null,caret=src.length){
 const lesson=lessons.get(q.id);
 if(!lesson)throw Error('未找到对应题目的提示。');
 const stages=[],fn=!!q.prototype;
 const fresh=previous&&previous.source===src?previous:null;
 const make=(title,advice,extra={})=>({lesson,stages,title,advice,sourceChanged:!!previous&&!fresh,...extra});
 if(src.length>16384||new TextEncoder().encode(src).length>16384)return make('先缩短代码','本地判题源码上限为 16 KiB。先整理重复的函数、数据和注释，再重新分析。');
 const facts=inspect(src),names=fn?requiredFns(q):[{name:'main',params:''}];
 // A partially written statement can make the tolerant syntax tree drop
 // the enclosing function. A fully closed declarator and its opening brace
 // still establish the function's role. Ignore calls, prototypes and comments.
 if(names.some(n=>!facts.fns.some(f=>f.name===n.name))){
    const ctx=scanC(src);
    for(const n of names){
      if(facts.fns.some(f=>f.name===n.name))continue;
      const matched=[...ctx.clean.matchAll(/^[ \t]*((?:(?:extern|static|inline|const|signed|unsigned|long|short)\s+)*(?:int|double|float|void|char|bool|long|struct\s+\w+)\s+\**\s*(\w+)\s*\(([^();{}]*)\)\s*)\{/gm)].find(m=>m[2]===n.name);
      if(!matched)continue;
      const from=matched.index+matched[0].length-1;
      const end=ctx.groups.find(g=>g.at===from&&g.ch==='{')?.end??ctx.clean.length;
      facts.fns.push({name:n.name,line:ctx.lineAt(matched.index),from,to:Math.min(end+1,src.length),decl:matched[1],params:matched[3].trim(),body:ctx.clean.slice(from+1,end).trim()});
    }
 }
 const found=names.map(p=>facts.fns.find(f=>p.name===f.name));
 const entry=found.every(Boolean);
 const profile=taskProfile(q,inspect),hasRead=profile.read;
 const scaffold=facts.shell||!facts.occupied||src.trim()===q.starter.trim();
 const main=facts.fns.find(f=>f.name==='main');
 const [action,pattern]=clueRules[lesson.kind];
 const stripped=facts.fns.map(v=>v.body).join('\n').replace(/\breturn\s+0\s*;/g,'');
 const logic=entry&&!scaffold&&(pattern.test(stripped)||(lesson.kind==='recursive'&&facts.calls.some(c=>names.some(z=>z.name===c.name)))||lesson.kind==='math'&&/\breturn\s+[^;]+;/.test(stripped));
 const needsPrint=profile.print;
 const missingReturn=fn?names.find((p,i)=>found[i]&&!found[i].decl.trim().startsWith('void')&&!/\breturn\s+[^;]+;/.test(found[i].body)):null;
 const result=needsPrint?facts.write:fn&&entry&&!missingReturn&&!scaffold;
 const flow=detailStages({q,lesson,facts,found,entry,needsPrint,hasRead,missingReturn,logic,result,action});
 stages.push(...flow.steps);
 const evidence=fn?wording.detected(found.filter(Boolean).length,names.length):
  [[main?'已找到 main':'',facts.read?'已看到读取输入':'',facts.write?'已看到输出':''].filter(Boolean).join('，')].filter(Boolean).map(x=>x+'。').join('');
 const out=(title,advice,extra={})=>make(title,advice,{evidence,...extra,
    order:extra.done||extra.shell||extra.blank||extra.intent||extra.partial?'':flow.order});
 if(fresh?.mode==='judge'&&!fresh.judgeVersion&&q.judgePlan?.added)
  return out(judgeText.previous,judgeText.legacy);
 if(fresh?.mode==='judge'&&fresh.verdict==='AC'){
  stages.forEach(row=>row[1]=true);
  const constraint=q.id==='7_6_10'&&facts.calls.some(c=>/^str/.test(c.name))?'虽然输出匹配，但题目不允许调用字符串处理函数。请改用指针逐个查找结束符。':
    lesson.kind==='recursive'&&!facts.calls.some(c=>names.some(n=>n.name===c.name))?'输出已经匹配。题目建议用递归，再试着找出函数可以直接返回的最小输入。':
    '试着不用参考代码讲清关键步骤，再手算下面的边界。输出通过后也要对照题目要求的写法。';
  return out('这份代码已通过本地测试',constraint,{evidence:wording.passed(fresh.total),done:true});
 }
 if(fresh?.mode==='judge'&&fresh.cases?.some(t=>t.issue||t.hidden&&t.verdict!=='AC')){
   const fail=failedCase(q,fresh);if(fail)return make(fail.title,fail.advice,fail);
 }
 const drafting=unfinished(q,src,caret);
 const intent=inspectIntent(q,src,facts,profile,lesson);
 if(intent&&drafting?.stage!=='header'){
   const failure=fresh&&['WA','RE','TLE'].includes(fresh.verdict)?failedCase(q,fresh):null;
   return out(intent.title,intent.advice,{...intent,evidence:lesson.ask,test:failure?.test});
 }
 if(drafting&&(!fresh||fresh.verdict==='CE'&&drafting.lock)){
   // An unfinished construct must never count as completed work.
   if(drafting.stage==='header')stages.unshift(['头文件',false]);
   // A partially typed token only invalidates its own stage. Earlier or later
   // completed statements stay visible when learners work out of order.
   if(drafting.stage!=='header'){
     const idx=flow.indices[drafting.stage];
     if(idx!=null&&stages[idx])stages[idx][1]=false;
   }
   return out(drafting.title,drafting.advice,drafting);
 }
 if(fresh?.verdict==='CE')return make('检查编译',q.pitfall,{...diagHelp(fresh.log)});
 if(fresh&&['WA','RE','TLE'].includes(fresh.verdict)){
   const fail=failedCase(q,fresh);if(fail)return make(fail.title,fail.advice,fail);
 }
 if(!facts.occupied){
   if(facts.visible.trim()&&!fn)return out('补上程序入口','在预处理指令或注释之后另起一行，先定义 main。圆括号里写 void，花括号中写执行语句。',{example:'int main(void) {\n    return 0;\n}',evidence:''});
   return out('先拆解这道题',lesson.ask,{blank:true,evidence:fn?wording.functionList(names.map(n=>n.name)):hasRead?'先分清输入、处理和输出，再动手编写 main。':'这是无输入题，直接从输出要求入手。'});
 }
 if(fn&&main)return out('去掉多余的主函数','本题的裁判已经提供 main。只需提交 '+names.map(n=>n.name).join('、')+' 的定义，避免重复入口。',{line:main.line});
 if(facts.broken)return out('先补齐代码结构',facts.broken.reason,{line:facts.broken.line});
 const warning=localWarning(q,facts);if(warning)return out(warning.title,warning.advice,warning);
 if(!fn&&!entry&&/\bmain\s*\([^)]*\)\s*\{/.test(facts.clean)&&facts.issues.length)return out('检查入口中的语句','已经写出 main。检查函数调用的末尾是否缺少英文分号，或括号内是否还缺少表达式。',{line:facts.issues[0].line});
 if(!entry){
   const absent=names.filter((n,i)=>!found[i]).map(n=>n.name);
   return out(fn?'补全函数定义':'检查程序入口',fn?wording.functionList(absent,true):'当前题需要完整的 C 程序。请检查 main 的拼写、参数括号和函数体，或使用“初始模板”。',{line:facts.issues[0]?.line});
 }
 if(fn){
   const count=v=>!v||v==='void'?0:v.split(',').length;
   const bad=names.findIndex((v,i)=>count(v.params)!==count(found[i].params));
   if(bad>=0)return out('核对函数形参',names[bad].name+' 的参数数量和题面接口不同，请检查参数个数、顺序及指针。',{line:found[bad].line});
 }
 if(scaffold)return out('开始编写函数体',lesson.ask+(fn?' 先看参数提供了哪些数据，确认是返回结果还是修改调用者的变量。':hasRead?' 先为题目给出的输入选择合适类型，再写读入语句。':' 先在函数体内写出第一条计算或输出语句。'),{shell:true,evidence:fn?'已识别所需接口，函数体还需要补充。':'已经有程序入口，可以开始写题目的具体逻辑。'});
 if(facts.issues.length&&facts.issues[0].line>0){
   return out('检查未写完的语句','附近可能有尚未完成的语句。检查分号、引号和运算符两侧，再用编译诊断核实。',{line:facts.issues[0].line});
 }
 if(fn&&found.some(f=>!f.body)){
   const v=found.find(f=>!f.body);return out('继续实现 '+v.name,lesson.method,{line:v.line});
 }
 if(hasRead&&!facts.read)return out('补充输入步骤',lesson.start+' '+q.input,{line:main.line});
 if(fn&&missingReturn&&/\breturn\s*;/.test(found[names.indexOf(missingReturn)].body))return out('给 return 补上结果','该函数需要返回一个值，检查 return 后面的表达式。',{line:found[names.indexOf(missingReturn)].line});
 const specific=factorialAdvice(q,flow,facts);if(specific)return out(specific.title,specific.advice,specific);
 if(!flow.logicSeen&&lesson.kind!=='fixed'&&!(q.lab===1&&facts.write))return out('下一步检查'+action,lesson.method,{evidence:evidence+'若用了其他写法，可直接测试。'});
 if(missingReturn)return out(`检查 ${missingReturn.name} 的返回值`,'这个函数需要返回结果。检查所有正常路径能否把算出的数值交回调用者，而不只是在屏幕上打印。',{line:found[names.indexOf(missingReturn)].line});
 if(!result)return out(needsPrint?'补全输出':'检查返回结果',needsPrint?'还没看到常用输出调用，按题面核对这一部分。'+q.output:'检查是否把结果真正写回到调用者可见的位置。'+lesson.method);
 if(fresh?.verdict==='AC'||fresh?.mode==='sample'&&fresh.verdict==='OK')return out('样例已通过，接下来验证边界',lesson.probe,{evidence:'当前代码通过了样例或固定测试。还可以点击本地判题。'});
 if(fresh?.verdict==='OK')return out('自定义运行已完成','自定义运行只检验能否执行。先将输出与手算结果对照，再运行样例和完整本地测试。');
 return out('可以开始验证了',lesson.probe,{evidence:evidence+'还需实际运行确认结果。'});
}

// Enrich structural advice with a diagnostic from a syntax-only Clang run.
export function withDiagnostics(note,source,report){
 if(!report||report.source!==source||!report.log||note.done||note.test||note.lock)return note;
 const row=report.log.match(/(?:answer|main)\.c:(\d+):(\d+): (?:fatal )?(error|warning):\s*([^\n]+)/);
 if(!row)return note;
 const [,where,col,level,msg]=row;
 const userLine=source.split('\n')[Number(where)-1]||'';
 let title,advice;
 if(level==='error'){
  const t=diagHelp(report.log);
  title=t.title;advice=t.advice;
 }else if(/format specifies type|conversion specifier|format string/.test(msg)){
  title='核对格式串与实参';
  advice=/scanf/.test(userLine)?'看第 '+col+' 列附近的接收参数。%d 要对应 int *，%f 对应 float *，%lf 对应 double *。普通数值变量前面通常要写 &，字符数组名可以直接传入。':'检查占位符的个数、顺序和变量类型。例如 %d 用来打印 int，%.2f 用来打印保留两位小数的浮点数。';
 }else if(/uninitialized/.test(msg)){
  title='先给变量一个初值';advice='检查该变量在第一次读取前是否已被赋值。计数器和求和常从 0 开始，求积从 1 开始，最值可从第一项开始。';
 }else if(/non-void function/.test(msg)){
  title='检查返回路径';advice='这个函数需要返回值。列出所有 if 分支，确认每条正常执行路径都能走到一个类型匹配的 return。';
 }else if(/assignment as a condition/.test(msg)){
  title='核对条件中的等号';advice='一个等号会赋值并使用赋值结果进行判断。若你需要比较两个值，请检查是否应写两个等号。';
 }else if(/division by zero|remainder by zero/.test(msg)){
  title='先处理分母为零';advice='在除法或取余之前检查分母。零值的处理要符合题意，不能先做除法再分支。';
 }else if(/out of bounds|array index|past the end/.test(msg)){
  title='检查下标边界';advice='数组从下标 0 开始，长度 n 的数组最后一项下标为 n−1。请核对循环条件和访问位置。';
 }else if(/chained comparison/.test(msg)){
  title='把连比拆开';advice='C 会先把左侧比较算成 0 或 1。要判断一个区间，请分别比较两个边界，再用 && 合并。';
 }else if(/empty body|misleading indentation/.test(msg)){
  title='核对条件和循环的控制范围';advice='检查括号后是否多写了分号。缩进不能指定控制范围，多个语句应放在花括号内。';
 }else return note;
 return {...note,title,advice,evidence:msg.slice(0,225),line:Number(where),diagnosed:true};
}

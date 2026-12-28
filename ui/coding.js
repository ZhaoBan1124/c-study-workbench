import {contractWarning,ioFacts,codeMask} from './intent.mjs';
import {EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, highlightSpecialChars} from '@codemirror/view';
import {EditorState, Prec, Compartment} from '@codemirror/state';
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands';
import {indentOnInput,bracketMatching,syntaxHighlighting,defaultHighlightStyle,foldGutter,foldKeymap,syntaxTree} from '@codemirror/language';
import {autocompletion,closeBrackets,closeCompletion,acceptCompletion,completionStatus,closeBracketsKeymap,completionKeymap} from '@codemirror/autocomplete';
import {cpp} from '@codemirror/lang-cpp';
import {oneDark} from '@codemirror/theme-one-dark';
import {A,L,$,$$,ic,esc,button,tool,actions,api,decodeMessage,catchUI,toast,copyText,confirmEdit} from './ui.js';
import {isDark,applyPrefs} from './display.js';
import {createCodeEditor,disposeCodeEditor,bindText,stepCode,editTools,replaceText} from './editing.js';

const calls={
  printf:'(const char *format, ...)',scanf:'(const char *format, ...)',puts:'(const char *s)',getchar:'(void)',
  putchar:'(int c)',fgets:'(char *s, int size, FILE *stream)',strlen:'(const char *s)',strcmp:'(const char *a, const char *b)',
  strncpy:'(char *dest, const char *src, size_t n)',strcpy:'(char *dest, const char *src)',strchr:'(const char *s, int c)',
  strstr:'(const char *text, const char *part)',memcpy:'(void *dest, const void *src, size_t n)',memset:'(void *s, int c, size_t n)',
  malloc:'(size_t bytes)',free:'(void *p)',calloc:'(size_t count, size_t size)',realloc:'(void *p, size_t size)',
  abs:'(int n)',fabs:'(double x)',sqrt:'(double x)',pow:'(double base, double exponent)',sin:'(double x)',cos:'(double x)',
  log:'(double x)',round:'(double x)',floor:'(double x)',ceil:'(double x)',tolower:'(int c)',toupper:'(int c)',
  isdigit:'(int c)',isalpha:'(int c)',isspace:'(int c)',qsort:'(void *a, size_t n, size_t size, int (*cmp)(const void *, const void *))'
};
const keywords='auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while main NULL EOF size_t stdin stdout stderr'.split(' ');
const baseTemplate='#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n';
const translation={
  '已停止运行':'Run stopped.',
  '运行超时':'Time limit exceeded.',
  '正在评测，请等待本次完成。':'Wait for the current tests to finish.',
  '未知运行模式':'Choose how to run your program.',
  '请填写有效的 C 源码，最多 16 KiB。':'Enter valid C source code up to 16 KiB.',
  '输入最多为 64 KiB。':'Input is limited to 64 KiB.',
  '编译器诊断过长，已停止。':'The compiler produced too many diagnostics.',
  '没有生成可运行模块。':'The compiler did not produce an executable module.',
  '编译产物超过 4 MiB。':'The compiled program exceeds 4 MiB.',
  '程序越界访问了内存。':'Memory access was out of bounds.',
  '标准输出和错误输出合计超过 128 KiB，已中止。':'Standard output and error exceeded 128 KiB.',
  '本地环境不提供程序请求的外部接口。':'A requested external interface is unavailable.',
  '触发了运行时检查。请检查除零、数组越界、空指针或有符号溢出。':'A runtime check failed. Look for division by zero, an invalid index, a null pointer or signed overflow.',
  '调用栈已用尽，请检查递归终止条件。':'Stack exhausted. Check the recursion base case.',
  '内存访问越界或超过内存限制。':'The program exceeded a memory limit or used an invalid address.',
  '导入数量超过本地上限。':'The module requests too many imports.',
  '编译超过 15 秒，已中止。':'Compilation took longer than 15 seconds.',
  '模块加载失败。':'Unable to load the module.',
  '整组输出超过 1 MiB，本次评测已停止。':'The run produced more than 1 MiB of output.'
};
export function message(s){
  if(!s)return '';
  if(A.lang==='zh')return decodeMessage(s);
  // Only translate our own messages. Preserve native compiler diagnostics,
  // string literals in source excerpts, and all program output as entered.
  if(Object.hasOwn(translation,s))return translation[s];
  return s.replace(/^程序返回了非零退出码 (-?\d+)。$/,'Exited with status $1.')
    .replace(/^本次执行超过 (\d+(?:\.\d+)?) ms，已终止。$/,'Time limit of $1 ms exceeded.')
    .replace(/^编译器退出。/,'Compiler exited. ').replace(/\n… 诊断已截断$/,'\n… Additional diagnostics omitted');
}
function masked(source){
  return source.replace(/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"(?:\\.|[^"\\\n])*(?:"|$)|'(?:\\.|[^'\\\n])*(?:'|$)/gm,m=>m.replace(/[^\n]/g,' '));
}
function contract(q){
  const fn=q.kind==='function',known=!!q.solution?.trim(),demo=ioFacts(q.solution||'');
  const cases=[...(q.samples||[]),...(q.tests||[])];
  const entry=q.starter?.match(/\b([a-zA-Z_]\w*)\s*\([^;{}()]*\)\s*\{/);
  return {fn,known,entry:entry?.[1],expectsRead:known?!!demo.reads.length:!fn&&cases.length?cases.some(s=>s.input!==''):undefined,
    expectsPrint:known?!!demo.writes.length:!fn&&cases.some(s=>s.output!=='')?true:undefined,
    writeBack:fn&&/^\s*void\b/.test(q.starter||q.solution||''),mainSupplied:fn&&/\bmain\s*\(/.test(codeMask(q.driver||''))};
}
export function progressHints(src,q){
 const spec=contract(q),mask=codeMask(src),io=ioFacts(src),ref=codeMask(q.solution||'');
 const stage=[];
 const add=(title,ok)=>stage.push({title,ok});
 add(spec.fn?L('Function body','函数体'):L('Program entry','程序入口'),spec.fn?/\w+\s*\([^;{}]*\)\s*\{/.test(mask):/\bmain\s*\([^;{}]*\)\s*\{/.test(mask));
 if(spec.expectsRead)add(L('Input','读取输入'),!!io.reads.length&&/\)\s*[;){]/.test(mask));
 if(/\b(for|while|do)\b/.test(ref))add(L('Iteration or equivalent','遍历或等价算法'),/\b(for|while|do|qsort|bsearch)\b/.test(mask)||!!spec.entry&&mask.split(spec.entry).length>=3);
 if(/\b(if|switch)\b|\?/.test(ref))add(L('Check the cases','分类判断'),/\b(if|switch)\b|\?|[<>]|==|!=/.test(mask));
 if(spec.writeBack&&!spec.expectsPrint)add(L('Update arguments','写回参数'),/(?:\*\s*\w+|\w+\s*\[[^\]]+\])\s*(?:[-+*]?=)(?!=)/.test(mask));
 if(spec.fn&&!spec.writeBack)add(L('Return a value','返回结果'),/\breturn\s+[^;]+;/.test(mask));
 if(spec.expectsPrint)add(L('Output','输出'),io.writes.some(x=>/^\s*\([^;]*\)\s*;/.test(mask.slice(x.index+x.name.length))));
 return stage;
}
export function diagnose(src,q){
  if(!src.trim())return q.kind==='function'?L('Read the function declaration. Copy its name, return type and parameters exactly.','先看函数声明，照着写出返回类型、函数名和参数。'):
    L('Start with the headers you need. For terminal input or output, type #include <stdio.h> on its own line.','先确定需要哪些头文件。使用标准输入输出时，单独写一行 #include <stdio.h>。');
  const clean=masked(src),lines=src.split('\n');
  for(const [i,line] of clean.split('\n').entries()){
    const item=lines[i];
    const value=line.trim();
    if(/^#\s*include\b/.test(value)&&/^\s*#\s*include\s*"[^"\n]+"\s*(?:(?:\/\/|\/\*).*)?$/.test(item))continue;
    if(!/^#/.test(value))continue;
    if(/^#\s*(?:i(?:n(?:c(?:l(?:u(?:d(?:e)?)?)?)?)?)?)?$/.test(value))return L('Finish this directive with a header name in angle brackets, for example #include <stdio.h>.','这行还没写完。请用尖括号补全头文件名，例如 #include <stdio.h>。');
    if(/^#\s*include\b/.test(value)){
      const original=item;
      if(!/^\s*#\s*include\s*(?:<[^>\n]+>|"[^"\n]+")\s*(?:(?:\/\/|\/\*).*)?$/.test(original)){
        return L('Check the header name and closing delimiter on line ','核对这一行的头文件名和右括号，第 ')+(i+1)+L('. Do not add a semicolon.',' 行末无需分号。');
      }
    }
  }
  const spec=contract(q);
  const warn=contractWarning({...spec,source:src,en:A.lang!=='zh'});
  if(warn)return L('Line ','第 ')+warn.line+L(' · ',' 行 · ')+warn.title+'\n'+warn.advice;
  if(spec.fn&&spec.entry&&clean.includes('{')&&!new RegExp('\\b'+spec.entry+'\\s*\\(').test(clean))
    return L('Check the required function name and parameters. The starter names the function ','先核对指定函数名和形参。模板中的函数名为 ')+spec.entry+'.';
  if(q.kind!=='function'&&!/\bmain\s*\(/.test(clean))return L('Declare the entry point with int main(void). Use braces for the function body.','声明入口 int main(void)，用一对花括号围住函数体。');
  const stack=[];
  for(const c of clean){
    if('([{'.includes(c))stack.push(c);
    if(')]}'.includes(c)&&stack.pop()!=='([{'[')]}'.indexOf(c)])return L('A closing bracket does not match its opener. Start with the innermost pair.','右括号与左括号不匹配，先核对最内层。');
  }
  if(stack.length)return L('Close the open delimiter ','先补齐尚未闭合的符号 ')+stack.at(-1);
  if(/\bscanf\s*\(\s*,\s*[a-zA-Z_]\w*\s*\)/.test(clean))return L('Check the destination in scanf. Use & for a scalar variable. An array name already points to its first element here.','检查 scanf 的目标。普通变量要传地址，数组名在此处已指向首元素。');
  if(/(?:\bmain\s*\([^)]*\)|\w+\s*\([^)]*\))\s*\{\s*(?:return\s+0\s*;)?\s*\}/.test(clean))return L('The function is still empty. Write down one input, the calculation it needs and the exact output.','函数体还没有实际操作。写下一个输入、它需要的计算和预期输出。');
  const steps=progressHints(src,q),pos=steps.findIndex(s=>!s.ok);
  if(pos>=0){
    const ahead=steps.slice(pos+1).filter(x=>x.ok).at(-1);
    const reply=ahead?L('It’s fine to start with “'+ahead.title+'”. Keep that part. ','先写“'+ahead.title+'”也可以。先保留这一部分。'):'';
    return reply+L('Next, check “'+steps[pos].title+'”. ','接下来检查“'+steps[pos].title+'”。')+
      (q.hints?.[pos]||q.hints?.[0]||L('Trace a small example, then verify the result locally. Equivalent algorithms are fine.','用最小样例跟踪变量，再实际运行验证。使用等价写法也可以。'));
  }
  return L('Run a small input you can work through by hand. Check the first differing line, including spaces and line breaks.','用能手算的小数据运行，对照第一处差异，留意空格和换行。');
}
function suggestions(ctx){
  const word=ctx.matchBefore(/[a-zA-Z_]\w*/);
  const node=syntaxTree(ctx.state).resolveInner(ctx.pos,-1).name;
  if(/Comment|String|CharLiteral/.test(node))return null;
  const line=ctx.state.doc.lineAt(ctx.pos);
  const prefix=line.text.slice(0,ctx.pos-line.from);
  if(/^\s*#\s*\w*$/.test(prefix))return {from:word?.from??ctx.pos,options:[{label:'include',type:'keyword'},{label:'define',type:'keyword'}]};
  const inc=prefix.match(/^\s*#\s*include\s*<([\w.]*)$/);
  if(inc)return {from:ctx.pos-inc[1].length,options:['stdio','string','math','ctype','limits','stddef','stdint','stdbool','stdlib'].map(n=>({label:n+'.h',apply:n+'.h'+(line.text[ctx.pos-line.from]==='>'?'':'>')}))};
  if(!word&&!ctx.explicit)return null;
  const local=Array.from(masked(ctx.state.doc.toString()).matchAll(/\b(?:int|float|double|char|void|long|short|size_t)\s+\**\s*([A-Za-z_]\w*)/g),x=>x[1]);
  const options=[...new Set([...Object.keys(calls),...keywords,...local])].filter(name=>name!==word?.text)
    .map(label=>({label,type:Object.hasOwn(calls,label)?'function':keywords.includes(label)?'keyword':'variable'}));
  return {from:word?.from??ctx.pos,options,validFor:/^\w*$/};
}
// A pending completion request can outlive a toggle. Retain the field
// while disabled so late editor callbacks always see a valid state.
const assistPack=mode=>[
  autocompletion({override:mode?[suggestions]:[],activateOnTyping:!!mode,
    activateOnTypingDelay:50,interactionDelay:0,defaultKeymap:false}),
  ...(mode?[closeBrackets(),keymap.of(closeBracketsKeymap)]:[])
];
const assistLabel=()=>[L('Assist off','辅助关'),L('Complete','自动补全'),L('Complete + hints','补全与增强')][A.home.prefs.assist];
const palette=()=>isDark()?[oneDark]:[];
export const controls=()=>`<div class="row wrap">
  <button id="assistMode" class="splitBtn" type="button" data-act="assist" title="${L('Cycle through completion modes','切换辅助模式')}"><span>${ic('Braces',16)}${esc(assistLabel())}</span><span>${ic('Lightbulb',16)}</span></button>
  ${tool('wrap',A.home.prefs.wrap?L('Disable word wrap','关闭自动换行'):L('Enable word wrap','开启自动换行'),'WrapText','aria-pressed="'+A.home.prefs.wrap+'"')}
  ${tool('saveCode',L('Save code','保存代码'),'Save')}
  ${tool('undo',L('Undo','撤销')+' · Ctrl+Z','Undo2')}${tool('redoCode',L('Redo','重做')+' · Ctrl+Y','Redo2')}
  ${tool('copyCode',L('Copy code','复制代码'),'Copy')}${tool('clearCode',L('Clear code','清空代码'),'RotateCcw')}
</div>`;
const box=(title,content,cls='')=>`<div class="output-block ${cls}"><div class="muted">${esc(title)}</div><pre>${esc(content)}</pre></div>`;
export function sampleMarkup(q){
  return q.samples?.map((c,i)=>`<section class="sample"><div class="row spread"><h3>${L('Sample ','样例 ')}${i+1}</h3>${button('sampleIn',L('Use input','载入输入'),'ArrowDownToLine','small','data-index="'+i+'"')}</div>
    ${box(L('Input','输入'),c.input)}${box(L('Expected output','预期输出'),c.output)}</section>`).join('')||'';
}
export function workspace(q) {
  const problem=['program','function'].includes(q.kind);
  return `<section class="editPanel card">
    <header class="pad-head row spread wrap"><div class="row"><strong class="mono">${q.kind==='function'?'answer.c':'main.c'}</strong><span class="tag">C17</span></div>${controls()}</header>
    <div id="editor"></div><div id="usage" class="usage" hidden></div>
    <div class="pad-head mid row spread wrap">
      <div class="row">${button('starter',q.kind==='lesson'?L('Restore example','恢复示例'):L('Starter template','初始模板'),'FileCode2','ghost small')}
        ${button('inspect',L('Check syntax','检查语法'),'CheckCheck','ghost small')}</div>
      <div class="row runButtons">
        ${button('stop',L('Stop','停止'),'Square','danger small','hidden')}
        ${button('run',L('Run','运行代码'),'Play',problem?'small':'primary small','title="Ctrl+Enter"')}
        ${problem&&q.samples.length?button('samples',L('Samples','测试样例'),'ListChecks','small'):''}
        ${problem?button('judge',L('Run all tests','本地判题'),'Check','primary small'):''}
      </div>
    </div>
    <div class="io">
      <div class="textPad"><div class="row spread wrap"><strong>${L('Input','自定义输入')}</strong>${editTools('stdin')}</div>
        <textarea id="stdin" spellcheck="false" aria-label="${L('Custom input','自定义输入')}" placeholder="${L('Type or paste standard input','在此输入或粘贴测试数据')}"></textarea>
      </div>
      <div class="output"><div class="row spread"><strong>${L('Output','运行结果')}</strong><small id="time"></small></div>
        <div id="result" aria-live="polite"><p class="muted">${L('Run your code to see the output here.','运行后在这里查看结果。')}</p></div>
      </div>
    </div>
  </section>`;
}
export const labels=()=>({
  AC:L('Accepted','答案正确'),WA:L('Wrong answer','答案错误'),CE:L('Compilation error','编译错误'),
  RE:L('Runtime error','运行错误'),TLE:L('Time limit exceeded','运行超时'),OK:L('Finished','运行完成'),CHECKED:L('No syntax errors','语法检查通过'),
  SKIP:L('Not answered','未答'),PASS:L('Correct','正确'),FAIL:L('Incorrect','错误'),DONE:L('Complete','已完成')
});
function showResult(result){
  const {verdict,log,ms,cases,passed,total,compileMs,mode}=result;
  const color=v=>['OK','AC','CHECKED'].includes(v)?'ok':'bad';
  $('#time').textContent=ms!=null?ms.toFixed(2)+' ms':'';
  $('#result').innerHTML=`<div class="row wrap ${color(verdict)}"><b>${esc(labels()[verdict]||verdict)}</b>
    ${mode==='judge'||mode==='sample'?`<strong>${passed} / ${total}</strong>`:''}
    <small class="muted">${L('Build','编译')} ${Math.round(compileMs||0)} ms</small></div>
    ${log?`<pre class="log">${esc(message(log))}</pre>`:''}
    ${cases.map((c,i)=>{
      const report=`${c.error?`<p class="bad">${esc(message(c.error))}</p>`:''}
          ${mode==='custom'?'':box(L('Input','输入'),c.input)+box(L('Expected','预期'),c.output)}
          ${box(L('Standard output','标准输出'),c.stdout)}${c.stderr?box(L('Standard error','错误输出'),c.stderr):''}`;
      return mode==='custom'?report:`<details ${i===0||c.verdict!=='AC'?'open':''}><summary class="${color(c.verdict)}">${esc(c.verdict)}　${c.source==='sample'?L('Sample','样例'):L('Local test','本地用例')} ${esc(c.name)} · ${c.ms} ms</summary>${report}</details>`;
    }).join('')}`;
}
export function mountCode(q,draft,save){
  const mode=new Compartment(),colors=new Compartment(),wrap=new Compartment();
  const usage=$('#usage'),taskContract=contract(q);
  const input=$('#stdin');
  input.value=draft.input;
  bindText(input,'in/'+q.id);
  const changed=field=>{
    if($('#result')?.dataset.finished)$('#time').textContent=L('Edits since last run','修改后请重新运行');
    save(field);
    A.updateHint?.();
  };
  const guide=state=>{
    const pos=state.selection.main.head, line=state.doc.lineAt(pos);
    const found=/([A-Za-z_]\w*)(?:\([^;{}]*)?$/.exec(line.text.slice(0,pos-line.from));
    const name=found?.[1];
    const node=syntaxTree(state).resolveInner(pos,-1).name;
    const conflict=taskContract.expectsPrint===false&&/^(?:printf|puts|putchar)$/.test(name)||
      taskContract.expectsRead===false&&/^(?:scanf|getchar|fgets)$/.test(name);
    const on=!conflict&&A.home.prefs.assist===2&&Object.hasOwn(calls,name)&&!/Comment|String|CharLiteral/.test(node);
    usage.hidden=!on;usage.textContent=on?name+calls[name]:'';
    if(on&&!found[0].includes('(')&&state.doc.sliceString(pos,pos+1)!=='(')usage.textContent+='   ·   Tab';
  };
  function insertCall(view){
    const {state}=view,sel=state.selection.main,pos=sel.head,line=state.doc.lineAt(pos);
    if(!sel.empty||A.home.prefs.assist!==2||usage.hidden||state.doc.sliceString(pos,pos+1)==='(')return false;
    const name=/\b([A-Za-z_]\w*)$/.exec(line.text.slice(0,pos-line.from))?.[1];
    if(!Object.hasOwn(calls,name))return false;
    const quoted=['printf','scanf','puts'].includes(name);
    view.dispatch({changes:{from:pos,insert:quoted?'("")':'()'},selection:{anchor:pos+(quoted?2:1)},userEvent:'input.complete'});
    return true;
  }
  const view=createCodeEditor($('#editor'),'code/'+q.id,draft.source,[
    wrap.of(A.home.prefs.wrap?EditorView.lineWrapping:[]),lineNumbers(),highlightActiveLineGutter(),highlightSpecialChars(),history(),foldGutter(),drawSelection(),
    EditorState.allowMultipleSelections.of(true),indentOnInput(),syntaxHighlighting(defaultHighlightStyle,{fallback:true}),
    bracketMatching(),highlightActiveLine(),cpp(),colors.of(palette()),mode.of(assistPack(A.home.prefs.assist)),
    EditorView.contentAttributes.of({'aria-label':L('C source','C 语言源码'),spellcheck:'false',autocorrect:'off'}),
    Prec.highest(keymap.of([
      {key:'Ctrl-Enter',run:()=>{actions.run().catch(catchUI);return true}},
      {key:'Ctrl-s',run:()=>{A.saveTarget(view.contentDOM).then(()=>toast(L('Draft saved','草稿已保存'))).catch(catchUI);return true}},
      {key:'Enter',run:v=>!!A.home.prefs.assist&&completionStatus(v.state)==='active'&&acceptCompletion(v)},
      {key:'Tab',run:insertCall}
    ])),
    keymap.of([...completionKeymap,...defaultKeymap,...historyKeymap,...foldKeymap,indentWithTab]),
    EditorView.updateListener.of(u=>{
      if(u.docChanged||u.selectionSet)guide(u.state);
      if(u.docChanged){draft.source=u.state.doc.toString();changed("source")}
    })
  ]);
  guide(view.state);
  const read=()=>view.state.doc.toString();
  input.addEventListener('input',()=>{draft.input=input.value;changed("input")});
  input.addEventListener('keydown',e=>{
    if(e.ctrlKey&&e.key==='Enter'&&!e.isComposing){e.preventDefault();actions.run().catch(catchUI)}
  });
  A.source=read;
  A.updateTheme=()=>{view.dispatch({effects:colors.reconfigure(palette())});A.updateBar()};
  const substitute=async value=>{
    if(read()===value)return;
    if(read().length&&!await confirmEdit(L('Replace the current code?','替换当前代码？'),L('You can undo this change with Ctrl+Z.','这次替换可用 Ctrl+Z 撤销。'),L('Replace','替换')))return;
    view.dispatch({changes:{from:0,to:view.state.doc.length,insert:value},selection:{anchor:value.length},userEvent:'input.paste'});
    view.focus();
  };
  async function run(mode){
    if(A.busy)return;
    const source=read(),stdin=input.value;
    if(!source.trim()){toast(L('Enter some code first.','请先输入代码。'));view.focus();return}
    A.busy=true;
    const buttons=$$('[data-act=inspect],.runButtons button');
    for(const b of buttons){const stop=b.dataset.act==='stop';b.hidden=stop?false:b.hidden;b.disabled=!stop}
    const result=$('#result');
    result.textContent=L('Compiling…','正在编译…');$('#time').textContent='';delete result.dataset.finished;
    try{
      await A.flush();
      const out=await api('run',{id:q.id,mode,source,input:stdin});
      showResult(out);result.dataset.finished='1';
      if(source!==read()||stdin!==input.value)$('#time').textContent=L('Edits since last run','修改后请重新运行');
      if(mode==='judge'){
        draft.status=out.verdict==='AC'?'passed':'wrong';A.updateStatus?.();
      }
      if(mode!=='inspect')A.refreshHistory?.();
    }catch(err){result.textContent=err.message}
    finally{A.busy=false;for(const b of buttons){b.disabled=false;b.hidden=b.dataset.act==='stop'}}
  }
  Object.assign(actions,{
    wrap:async b=>{
      await applyPrefs({wrap:!A.home.prefs.wrap});
      if(!b.isConnected)return;
      const enabled=A.home.prefs.wrap;
      b.setAttribute('aria-pressed',String(enabled));b.title=enabled?L('Disable word wrap','关闭自动换行'):L('Enable word wrap','开启自动换行');b.setAttribute('aria-label',b.title);
      view.dispatch({effects:wrap.reconfigure(enabled?EditorView.lineWrapping:[])});view.requestMeasure();
    },
    assist:async b=>{
      const assist=(A.home.prefs.assist+1)%3;
      const write=applyPrefs({assist});
      if(completionStatus(view.state))closeCompletion(view);
      // Restore focus in the click handler itself. An asynchronous save must
      // never move it out of the input or notes field the user has moved to.
      b.querySelector('span').innerHTML=ic('Braces',16)+esc(assistLabel());
      b.dataset.mode=String(assist);
      view.dispatch({effects:mode.reconfigure(assistPack(assist))});
      guide(view.state);view.focus();
      await write;
    },
    starter:()=>substitute(q.kind==='lesson'?q.example:(q.starter||(q.kind==='function'?'':baseTemplate))),
    sampleIn:b=>replaceText(input,q.samples[Number(b.dataset.index)].input),
    undo:()=>stepCode(view,false),redoCode:()=>stepCode(view,true),copyCode:()=>copyText(read()),
    clearCode:()=>substitute(''),solution:()=>substitute(q.solution),stop:()=>api('stop'),
    run:()=>run('custom'),inspect:()=>run('inspect'),samples:()=>run('sample'),judge:()=>run('judge')
  });
  $('#assistMode').dataset.mode=String(A.home.prefs.assist);
  if(q.kind==='function'&&!q.starter)$('[data-act=starter]').hidden=true;
  return ()=>{
    disposeCodeEditor(view);A.source=null;A.updateTheme=A.updateBar;
    for(const key of ['starter','sampleIn','undo','redoCode','copyCode','clearCode','solution','stop','run','inspect','samples','judge','assist','wrap'])delete actions[key];
  };
}

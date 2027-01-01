import {caseAdvice,judgeText} from './judge-view.mjs';
import {wrapButton} from './paper.js';
import {createCodeEditor,disposeCodeEditor,editTools,bindText,replaceText} from './editing.js';
import {requestPaint} from './frame.js';
import {wording} from './locale.mjs';
import {EditorView,keymap,placeholder} from '@codemirror/view';
import {EditorState,Compartment,Prec} from '@codemirror/state';
import {indentUnit} from '@codemirror/language';
import {indentWithTab,isolateHistory} from '@codemirror/commands';
import {basicSetup} from 'codemirror';
import {oneDark} from '@codemirror/theme-one-dark';
import {cpp} from '@codemirror/lang-cpp';
import {unfinished} from './c-steps.mjs';
import {withDiagnostics} from './hints.mjs';
import {assistance,resetAssistance} from './assist.js';
import {A,$,$$,ic,esc,act,tool,badge,dur,api,pref,toast,copyText,dialog,close,catchUI} from './ui.js';

const value=(v,fall='（空）')=>`<pre class="coursePre">${v?esc(v):'<i>'+fall+'</i>'}</pre>`;
const block=(s,v)=>`<div class="courseCell"><small>${s}</small>${value(v)}</div>`;
export const ioPair=(t,title='预期输出')=>`<div class="courseIO">${block('输入',t.input)}${block(title,t.output)}</div>`;
const suggestions={CE:'先找诊断里的第一处错误，检查指出的位置和上一行。函数题只提交要求的函数定义。',
 RE:'先排查数组下标、指针、除数和 main 的返回值，用最小输入重试。',
 TLE:'写下每轮后循环变量的值，确认它会离开条件范围。递归时核对参数是否接近出口。',
 WA:'先对照第一处不同的字符，再检查空格、换行和小数位。'};
function mismatch(a,b){
 const norm=s=>s.replace(/\r\n?/g,'\n').replace(/\n$/,'');
 const actual=Array.from(norm(a)),expected=Array.from(norm(b));
 let line=1,col=1;
 for(let i=0;i<Math.max(actual.length,expected.length);i++){
   if(actual[i]!==expected[i]){
     const name=x=>x==null?'输出结束':x==='\n'?'换行':x===' '?'空格':x==='\t'?'制表符':'“'+esc(x)+'”';
     return `<div class="delta">第 ${line} 行第 ${col} 列，期望${name(expected[i])}，实际为${name(actual[i])}。</div>`;
   }
   if(actual[i]==='\n'){line++;col=1}else col++;
 }
 return '';
}
function tipBox(note){
 return `<div class="courseDiagnostic"><div class="row spread wrap"><b>${ic('Lightbulb',16)} ${esc(note.title)}</b>
 ${note.line?act('courseLocate',`定位第 ${note.line} 行`,'link','data-line="'+note.line+'"'):''}</div>
 <p>${esc(note.advice)}</p>${note.example?value(note.example):''}${note.why?'<p>'+esc(note.why)+'</p>':''}</div>`;
}
function feedback(r,mark,source,unit){
 const note=r.verdict==='CE'?unfinished(unit,source):null;
 const translated=r.log?withDiagnostics(note||{},source,{source,log:r.log}):{};
 const head=`<div class="row spread wrap">${badge(r.verdict)}<span class="fine">${mark?wording.passedRatio(r.passed,r.total)+' · ':''}编译 ${dur(r.compileMs)} · 运行 ${dur(r.ms)}</span></div>`;
 const tip=suggestions[r.verdict];
 const first=r.cases.find(x=>x.verdict!=='AC'&&x.verdict!=='OK');
 return head+(translated.advice?tipBox(translated):note?tipBox(note):tip?`<p class="benchTip">${tip}</p>`:'')+(r.log?value(r.log):'')+
  (mark&&r.verdict==='AC'?'<p class="passNote">本课编程自测已通过。试着关掉提示，隔一天从空白重写一遍。</p>':'')+
  r.cases.map(x=>{
   if(x.hidden||x.issue)return `<details class="benchCase" ${x===first?'open':''}><summary>${esc(judgeText[x.check]||judgeText.check)} ${badge(x.verdict)}<span>${dur(x.ms)}</span></summary>
    <p class="benchTip">${esc(caseAdvice(x,unit))}</p></details>`;
   const content=`${mark?ioPair(x):''}${block('实际输出',x.stdout)}${x.verdict==='WA'?mismatch(x.stdout,x.output):''}${x.error?block('错误信息',x.error):''}${x.stderr?block('标准错误',x.stderr):''}`;
   if(!mark)return content;
   return `<details class="benchCase" ${x===first?'open':''}><summary>${esc(x.name)} ${badge(x.verdict)}<span>${dur(x.ms)}</span></summary>${content}</details>`;
  }).join('');
}
function modeButton(){
 const level=[1,2].includes(A.ui.cAssist)?A.ui.cAssist:0;
 return act('courseAssist',ic('Braces',15)+['补全关','补全','增强'][level],'btn plain small '+(level?'isBlue':''),'title="跟编程练习共用设置。依次切换为 Enter 补全、增强提示、关闭。"');
}
export function benchHTML(u,d,judgePlan){
 const task=d.tab==='work',input=task?d.input:d.demoIn;
 const lines=Math.min(18,Math.max(task?13:7,(task?d.code:d.demo).trimEnd().split('\n').length));
 return `<section class="bench" aria-label="${task?'独立练习编辑器':'可编辑示例'}">
  <div class="row spread benchBanner"><div class="row">${ic('FileCode2',17)}<b>${task&&u.driver?'answer.c':'main.c'}</b><span class="fine">C17</span></div>
  <div class="row benchTools">${modeButton()}${wrapButton()}${tool('saveCourseCode','Save','保存代码 · Ctrl+S')}${editTools('editor','undo redo')}${tool('courseHelp','Lightbulb','分析当前代码，给出提示')}${tool('courseCopy','Copy','复制当前代码') }${tool('courseReset','RotateCcw',task?'清空本次练习代码和自定义输入':'恢复原始示例与输入')}</div></div>
  <div id="editor" style="--demoRows:${lines}"></div>
  <div class="benchFooter">
    <div class="benchInputs ${task?'one':''}"><div class="benchEntry"><label for="benchIn"><small>${task?'自定义输入':'示例输入 · 可修改'}</small></label><div class="textPad benchPad"><textarea id="benchIn"  spellcheck="false" placeholder="${task?'按题意填写，或留空':u.demo.input?'输入测试数据':'本例无需输入'}" rows="${Math.min(5,Math.max(2,input.split('\n').length))}">${esc(input)}</textarea>${editTools('benchIn')}</div></div>
    ${task?'':block('原示例预期输出',u.demo.output)}</div>
    <div class="row spread wrap benchBtns">
     <span class="fine">${task?wording.checks(u.cases.length+(judgePlan?.added||0)):'Ctrl + Enter'}</span>
     <div class="row wrap">${act('courseRun',ic('Play',15)+(task?'自定义运行':'运行示例'),'btn '+(task?'':'primary'),'data-run="'+(task?'custom':'demo')+'" title="Ctrl + Enter"')}
     ${task?act('courseRun',ic('CheckCheck',16)+'提交自测','btn primary','data-run="judge" title="Ctrl + Shift + Enter"'):''}
     ${act('courseStop',ic('Square',14)+'停止','btn danger','hidden')}</div>
    </div>
    <div id="courseOutput" aria-live="polite" hidden></div>
  </div>
 </section>`;
}
const theme=()=>document.documentElement.dataset.theme==='dark'?oneDark:[];
const wrap=()=>A.ui.wrap===0?[]:EditorView.lineWrapping;
const level=()=>[1,2].includes(A.ui.cAssist)?A.ui.cAssist:0;
export function mountBench({u,d,changed,flush,progress}){
 const task=d.tab==='work',cf=task?'code':'demo',sf=task?'input':'demoIn';
 const out=$('#courseOutput'),stdin=$('#benchIn'),panel=$('.bench');
 const themeSlot=new Compartment(),wrapSlot=new Compartment(),helpSlot=new Compartment();
 let running='',rev=0,live=true,canceled=false,pending=false;
 const area=panel.closest('.scrollPage'),station=panel.parentElement;
 const fit=new ResizeObserver(()=>{
   if(!live)return;
   const end=area.querySelector('.learnBottom'),content=area.querySelector('#courseContent');
   const bottom=end?end.offsetHeight+parseFloat(getComputedStyle(end).marginTop):0;
   const gap=content?parseFloat(getComputedStyle(content).paddingBottom):0;
   const available=Math.floor(area.clientHeight-bottom-gap-26);
   station.style.setProperty('--stationRoom',Math.max(320,available)+'px');
   station.classList.toggle('fits',available>=348);
   station.classList.toggle('shortRoom',available<500);
 });
 fit.observe(station);fit.observe(area);if($('.learnBottom',area))fit.observe($('.learnBottom',area));
 const cmd=fn=>()=>{Promise.resolve().then(fn).catch(catchUI);return true};
 const keys=Prec.highest(keymap.of([
   {key:'Mod-Enter',run:cmd(()=>execute(task?'custom':'demo'))},
   {key:'Mod-Shift-Enter',run:cmd(()=>execute(task?'judge':'demo'))},
   {key:'Mod-s',run:cmd(async()=>{await flush();toast('当前课程草稿已保存')})},indentWithTab
 ]));
 const edit=()=>{
   ++rev;changed();
   for(const el of $$('[data-act=courseLocate]',out))el.disabled=true;
   if(!out.hidden&&!running&&!$('.staleOutput',out)){
     out.insertAdjacentHTML('afterbegin','<p class="staleOutput">内容已变更。下方为上一次运行的结果。</p>');
   }
 };
 const help=()=>assistance(level(),task?u:{});
 const editor=createCodeEditor($('#editor'),'course:'+u.key+':'+cf,d[cf],[
   helpSlot.of(help()),keys,basicSetup,cpp(),placeholder(task?(u.driver?'只编写函数定义，裁判已提供 main':'从 #include 开始，自己写一份完整程序'):'在这里改写示例'),
   indentUnit.of('    '),EditorState.tabSize.of(4),themeSlot.of(theme()),wrapSlot.of(wrap()),
   EditorView.contentAttributes.of({'aria-label':task?'教程练习代码':'教程示例代码',spellcheck:'false','aria-multiline':'true'}),
   EditorView.updateListener.of(update=>{if(update.docChanged){d[cf]=update.state.doc.toString();edit()}})
 ]);
 const ensureEditor=()=>{
   if(!live||!editor.hasFocus)return;
   const frame=area.getBoundingClientRect(),canvas=panel.querySelector('#editor').getBoundingClientRect();
   const top=panel.querySelector('.benchBanner').getBoundingClientRect().top;
   if(canvas.bottom-top+16>frame.height)return;
   if(top<frame.top||canvas.bottom>frame.bottom)area.scrollTop+=(top-frame.top-8)/(area.getBoundingClientRect().height/area.clientHeight||1);
 };
 editor.contentDOM.addEventListener('focus',()=>requestPaint(ensureEditor));
 stdin.value=d[sf];bindText(stdin,'course:'+u.key+':'+sf);
 stdin.oninput=()=>{d[sf]=stdin.value;edit()};
 stdin.onkeydown=e=>{
   if(e.ctrlKey&&e.key==='Enter'&&!e.repeat&&!e.isComposing&&e.keyCode!==229&&!e.altKey){
     e.preventDefault();execute(task?(e.shiftKey?'judge':'custom'):'demo').catch(catchUI);
   }
 };
 function buttons(){
   for(const el of $$('[data-act=courseRun],[data-act=courseReset],[data-act=courseHelp]',panel))el.disabled=!!running;
   const stop=$('[data-act=courseStop]',panel);stop.hidden=!running;stop.disabled=false;
 }
 const ensureVisible=()=>{const area=panel.closest('.scrollPage');if(!area)return;
    const footer=out.closest('.benchFooter');
    if(footer&&getComputedStyle(footer).overflowY==='auto'){
      const a=footer.getBoundingClientRect(),o=out.getBoundingClientRect();
      footer.scrollTop+=Math.max(0,o.top+Math.min(o.height,a.height-26)-a.bottom+12);
      if(station.getBoundingClientRect().top>area.getBoundingClientRect().top+15)station.scrollIntoView({block:'nearest'});
      return;
    }
    const a=area.getBoundingClientRect(),o=out.getBoundingClientRect();
    if(o.top<a.top+8)area.scrollTop+=o.top-a.top-50;
    else area.scrollTop+=Math.max(0,o.top+Math.min(o.height,245)-a.bottom+23);
 };
 async function execute(mode){
   if(!live||running)return;
   if(!d[cf].trim()){toast('先在代码区写下你的程序。');editor.focus();return}
   const runId=running=crypto.randomUUID(),start=rev,source=d[cf],input=d[sf];
   canceled=false;pending=true;buttons();out.hidden=false;out.innerHTML='<span class="fine">正在本机编译和运行…</span>';
   try{
     await flush();
     pending=false;
     if(!live||!running)return;
     if(canceled){out.textContent='本次运行已停止。';return}
     const result=await api('learn/run',{id:u.key,runId,mode,code:source,input});
     if(!live)return;
     if(result.item)progress(result.item);
     out.innerHTML=result.stopped?'本次运行已停止。':feedback(result.result,mode==='judge',source,task?u:{});
     if(rev!==start){
       out.insertAdjacentHTML('afterbegin','<p class="staleOutput">运行期间内容已修改，请重新运行。</p>');
       for(const el of $$('[data-act=courseLocate]',out))el.disabled=true;
     }
   }catch(err){out.innerHTML='<span class="bad">'+esc(err.message)+'</span>'}
   finally{running='';if(live){buttons();requestPaint(ensureVisible)}}
 }
 function reset(){
   const code=task?'':u.example,input=task?u.cases[0].input:u.demo.input;
   if(d[cf]===code&&d[sf]===input){toast(task?'练习已经清空':'已经是原始示例');return}
   dialog(task?'清空练习代码？':'恢复原始示例？',
    `<p>${task?'将清空这道练习的代码，并恢复第一个自测输入。笔记与以往通过状态会保留。':'当前改写的代码和输入将被原始示例覆盖。'}</p><div class="row courseConfirm">${act('close','取消')}${act('courseResetOK',task?'确认清空':'确认恢复','btn danger')}</div>`,'courseResetDialog');
 }
 function resetOK(){
    if(!live||running)return;
    close();
    const source=task?'':u.example,changedCode=d[cf]!==source;
    if(changedCode)editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:source},selection:{anchor:0},annotations:isolateHistory.of('full')});
    replaceText(stdin,task?u.cases[0].input:u.demo.input,!changedCode);
    out.hidden=true;out.textContent='';if(changedCode)editor.focus();
 }
 return {
   get busy(){return !!running},execute,reset,resetOK,copy:()=>copyText(d[cf]),
   locate:num=>{
     const row=editor.state.doc.line(Math.min(Math.max(1,num),editor.state.doc.lines));
     editor.dispatch({selection:{anchor:row.from,head:row.to},effects:EditorView.scrollIntoView(row.from,{y:'center'})});
     editor.focus();
     const box=panel.getBoundingClientRect(),frame=area.getBoundingClientRect();
     if(box.top<frame.top||box.top+115>frame.bottom)area.scrollTop+=box.top-frame.top-12;
   },
   explain:()=>{
     if(!live||running)return;
     if(new TextEncoder().encode(d[cf]).length>16384){toast('请把代码缩短到 16 KiB 以内再分析。',true);return}
     const note=d[cf].trim()?unfinished(task?u:{},d[cf],editor.state.selection.main.head):null;
     const next=task?{title:'回到本题的第一步',advice:u.steps[0]}:{title:'先在纸上试算',advice:u.walk[0].join('。')};
     out.hidden=false;out.innerHTML=tipBox(note||next)+'<p class="fine">这是本地提示。完整语法与输出请通过编译运行核对。</p>';
     requestPaint(ensureVisible);
   },
   setInput:i=>{if(!running&&u.cases[i])replaceText(stdin,u.cases[i].input)},
   stop:async el=>{if(!running)return;el.disabled=true;canceled=true;if(!pending)await api('stop',{runId:running})},
   assist:el=>{resetAssistance(editor);A.ui.cAssist=(level()+1)%3;editor.dispatch({effects:helpSlot.reconfigure(help())});el.outerHTML=modeButton();editor.focus();return pref('ui',A.ui)},
   update:()=>{editor.dispatch({effects:[themeSlot.reconfigure(theme()),wrapSlot.reconfigure(wrap())]});editor.requestMeasure()},
   destroy:()=>{live=false;fit.disconnect();stdin.oninput=null;stdin.onkeydown=null;disposeCodeEditor(editor)}
 };
}

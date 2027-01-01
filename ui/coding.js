import {policy,judgeText,caseAdvice} from './judge-view.mjs';
import {wrapButton} from './paper.js';
import {createCodeEditor,disposeCodeEditor,stepCode,editTools,bindText,replaceText} from './editing.js';
import {isTest,setTitle,setName,setRows,sourceNumber,allSources,fromSet} from './collections.mjs';
import {requestPaint} from './frame.js';
import {wording} from './locale.mjs';
import {assistance,resetAssistance} from './assist.js';
import {EditorView,keymap,placeholder} from '@codemirror/view';
import {basicSetup} from 'codemirror';
import {EditorState,Compartment,Prec} from '@codemirror/state';
import {indentUnit} from '@codemirror/language';
import {indentWithTab,isolateHistory} from '@codemirror/commands';
import {cpp} from '@codemirror/lang-cpp';
import {oneDark} from '@codemirror/theme-one-dark';
import {A,sourceLink,dismissRail,$,$$,ic,act,esc,tool,actions,inputs,root,modal,dialog,close,choose,pref,api,toast,sync,drawNav,bar,empty,listTitle,span,status,stateIcon,badge,rich,highlight,favBtn,updateProgress,catchUI,dateStr,dur,timeStr,copyText,verdicts,english} from './ui.js';
import {history,historyFor,summary} from './reports.js';
import {guide,withDiagnostics} from './hints.mjs';
import {resetTool} from './ui.js';
import {label as localLabel,english as enUI} from './locale.mjs';
const labs=['','编程环境','简单程序','分支结构','循环结构','函数设计','数组','指针与数组','结构体','指针与函数'];
let q,editor,theme,wrap,assistMode,checkingTimer,run=null,saveTimer,stamp=0,dirty=false,queue=Promise.resolve(),saveError=null;
let assistNoticeTimer;
let section='statement',consoleTab='custom',sample=0,caseIndex=0,historyPage=0,expanded=false,space=false,showDriver=false,showLocal=false;
let filter='',folded=false,opened=1;
const inputsById=new Map(),results=new Map();
let hintLevel=0,hintTimer,focusedHint=null,lintCache=null,lintPending=false,lintToken=0,lintNote='';
let note=null;
function notebookState(n,message){
 if(n!==note)return;
 const status=$('#notebookStatus');
 if(status)status.textContent=message;
}
async function saveNotebook(n=note){
 if(!n)return;
 clearTimeout(n.timer);
 if(n.writing){await n.writing;return saveNotebook(n)}
 if(n.version===n.saved)return;
 const v=n.version;
 notebookState(n,'正在保存');
 n.writing=api('learn/plan',{qid:n.id,plan:n.text},true);
 try{await n.writing;n.saved=v;if(v===n.version)notebookState(n,'已保存')}
 catch(error){notebookState(n,'保存失败');throw error}
 finally{n.writing=null}
 if(n.version!==v)await saveNotebook(n);
}
function notebook(el){
 const n=note;
 el.innerHTML=statementHeader()+`<section class="coursePlan studyNotes" data-note-panel>
  <div class="row spread wrap"><label for="codePlan"><strong>${ic('NotebookPen',17)} 我的构思</strong></label>
  <div class="row"><small id="notebookStatus" role="status">${n.saved===n.version?'已保存':'待保存'}</small>
  ${act('saveNotebook',ic('Save',15)+'保存','btn small')}</div></div>
  <div class="textPad planPad"><textarea id="codePlan" rows="12" maxlength="${q.imported||q.scratch?32000:4000}" placeholder="记录思路、边界情况和测试计划…"></textarea>
  <div class="row padFooter">${editTools('codePlan')}<small id="planSize"></small></div></div>
  <small>${q.scratch||q.imported?'保存在当前账号。':'与基础学习中的同一道题共用笔记。'}</small></section>`;
 const box=$('#codePlan');
 box.value=n.text;bindText(box,'plan:'+n.id);
 const measure=()=>{$('#planSize').textContent=box.value.length+' / '+box.maxLength};
 measure();
 box.oninput=()=>{
   measure();n.text=box.value;n.version++;notebookState(n,'待保存');
   clearTimeout(n.timer);n.timer=setTimeout(()=>saveNotebook(n).catch(catchUI),350);
 };
}
actions.saveNotebook=async()=>{await saveNotebook();toast('构思已保存')};
actions.saveProgram=async()=>{await flush();toast('草稿已保存在本地')};
const flushPage=()=>Promise.all([flush(),saveNotebook()]);
const getSource=()=>editor?.state.doc.toString()??'';
const currentResult=()=>results.get(q.id);
function matchesEditor(r,code=getSource()){
 if(!r||r.source!==code)return false;
 if(r.mode!=='custom'||!r.cases?.length)return true;
 const norm=s=>String(s??'').replace(/\r\n?/g,'\n');
 return norm(r.cases[0].input)===norm(inputsById.get(q.id)??q.samples[0]?.input);
}
const themeFor=()=>document.documentElement.dataset.theme==='dark'?oneDark:[];
const wrapFor=()=>A.ui.wrap===0?[]:EditorView.lineWrapping;

const unitName=z=>sourceNumber(z,enUI);
const selected=(id,name)=>act('sourceTab',name,'subTab '+(section===id?'active':''),'data-tab="'+id+'"');
const runner=(id,label)=>act('consoleTab',label,'subTab '+(consoleTab===id?'active':''),'data-tab="'+id+'"');
function saved(msg,icon='CheckCheck',cls=''){
 const el=$('#saved');if(!el)return;el.hidden=!msg;if(!msg){el.innerHTML='';return}el.className='row '+cls;el.innerHTML=ic(icon,14)+'<span>'+esc(msg)+'</span>';
}
function size(){
 if($('#size'))$('#size').textContent=(new TextEncoder().encode(getSource()).length/1024).toFixed(1)+' / 16 KiB';
}
function scheduleSave(){
  dirty=true;stamp++;lintNote='';clearTimeout(saveTimer);clearTimeout(hintTimer);clearTimeout(checkingTimer);
  lintToken++;lintPending=false;
  if(section==='hints'){
    hintLevel=0;
    hintTimer=setTimeout(()=>paintHints(true),110);
    checkingTimer=setTimeout(()=>{if(editor&&section==='hints'&&!run&&!focusedHint?.lock)lintHints(false)},680);
  }
  saved('正在编辑','PenLine');size();
  if($('#stale'))$('#stale').hidden=matchesEditor(currentResult());
  const locate=$('#consoleBody [data-act=locate]');
  if(locate)locate.disabled=currentResult()?.source!==getSource();
  saveTimer=setTimeout(()=>flush().catch(catchUI),480);
}
async function flush(){
 clearTimeout(saveTimer);
 if(editor&&dirty){
   const id=q.id,code=getSource(),rev=stamp,input=inputsById.get(id)??q.samples[0]?.input??'';dirty=false;saveError=null;
   queue=queue.then(()=>api('draft/save',{id,code,input},new TextEncoder().encode(code+input).length<45000)).then(r=>{
     A.drafts[id]=r.ts;if(q.id===id&&stamp===rev){saved('已保存');const t=$('.pItem.chosen .empty');if(t)t.outerHTML=stateIcon(id)}
   }).catch(e=>{
     if(q.id===id&&stamp===rev){dirty=true;saveError=e;saved('保存失败','TriangleAlert','bad')}
   });
 }
 await queue;if(saveError)throw saveError;
 if(editor&&dirty)return flush();
}
const modeNumber=()=>[1,2].includes(A.ui.cAssist)?A.ui.cAssist:0;
const modes=['关闭补全','自动补全','补全与用法增强'];
const modeMessage=['已关闭补全和用法提示','自动补全已开启 · ↑↓ 选择，Enter 接受','增强已开启 · 输入函数名看用法，Tab 插入'];
function assistButton(){
 const i=modeNumber();
 return act('cycleAssist','<span>'+ic('Keyboard',15)+'补全</span><span>'+ic('CodeXml',15)+'增强</span>','assistToggle',
   'id="assistToggle" data-mode="'+i+'" aria-label="编程辅助 · '+modes[i]+'，点击切换到'+modes[(i+1)%3]+'" title="'+modes[i]+' · 点击切换到'+modes[(i+1)%3]+'"');
}
actions.cycleAssist=el=>{
 if(!editor)return;
 const next=(modeNumber()+1)%3;
 resetAssistance(editor);
 A.ui.cAssist=next;
 editor.dispatch({effects:assistMode.reconfigure(assistance(next,q))});
 el.outerHTML=assistButton();editor.focus();editor.requestMeasure();
 clearTimeout(assistNoticeTimer);const n=$('#assistNotice');if(n){
   n.textContent=modeMessage[next];assistNoticeTimer=setTimeout(()=>{n.textContent=''},2300);
 }
 return pref('ui',A.ui);
};
function mount(code){
 if(editor)disposeCodeEditor(editor);
 theme=new Compartment();wrap=new Compartment();assistMode=new Compartment();
 const shortcuts=Prec.highest(keymap.of([
  {key:'Mod-Enter',run:()=>{execute('custom').catch(catchUI);return true}},
  {key:'Mod-Shift-Enter',run:()=>{execute('judge').catch(catchUI);return true}},
  {key:'Mod-s',run:()=>{flush().then(()=>toast('草稿已保存在本地')).catch(catchUI);return true}},
  indentWithTab
 ]));
 editor=createCodeEditor($('#editor'),'program:'+q.id,code,[
   assistMode.of(assistance(modeNumber(),q)),shortcuts,basicSetup,cpp(),placeholder('在这里编写 C 代码，或点击上方的「初始模板」'),indentUnit.of('    '),EditorState.tabSize.of(4),theme.of(themeFor()),wrap.of(wrapFor()),
   EditorView.contentAttributes.of({'aria-label':'C 语言代码编辑器',spellcheck:'false','aria-multiline':'true'}),
   EditorView.updateListener.of(u=>{if(u.docChanged)scheduleSave();else if(u.selectionSet&&section==='hints'){
     clearTimeout(hintTimer);hintTimer=setTimeout(()=>paintHints(false),90);
   }if(u.selectionSet||u.docChanged)lineInfo()})
 ]);
 dirty=false;saveError=null;stamp++;saved(A.drafts[q.id]?'已保存':'',A.drafts[q.id]?'CheckCheck':'');
 size();lineInfo();
}
function lineInfo(){
 if(!editor||!$('#lineInfo'))return;
 const {state}=editor,p=state.selection.main.head,l=state.doc.lineAt(p);
 $('#lineInfo').textContent='行 '+l.number+'，列 '+(p-l.from+1);
}
function replaceCode(text){
 if(!editor)return;
 const marker=text.indexOf('/* 请补全函数体 */'),pos=marker>=0?text.indexOf('\n',marker)+5:Math.max(0,text.indexOf('{\n    \n')+6);
 const anchor=text===q.starter&&pos>0&&pos<=text.length?pos:0;
 editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:text},annotations:isolateHistory.of('full'),selection:{anchor},scrollIntoView:true});editor.focus();
}
const visible=z=>(filter==='ok'?status(z.id)==='good':filter==='rest'?status(z.id)!=='good':filter==='tried'?status(z.id)==='bad':true);
let currentSet=1,testsOpen=false;
const currentSource=()=>fromSet(q,currentSet)||q;
const units=()=>A.groups.filter(id=>isTest(id)===testsOpen);
const unitTitle=i=>setTitle(i,enUI,labs[i]);
function neighbor(direction){
 if(!q)return;
 const lane=A.groups.filter(i=>isTest(i)===isTest(currentSet));
 const rows=lane.flatMap(i=>setRows(A.bank,i));
 const pos=rows.findIndex(r=>r.question.id===q.id&&r.source.lab===currentSet);
 if(pos<0)return;
 for(let i=pos+direction;i>=0&&i<rows.length;i+=direction)if(visible(rows[i].question))return rows[i];
}
function syncPager(){
 for(const [name,dir] of [['programPrev',-1],['programNext',1]]){
   const btn=$('[data-act="'+name+'"]');if(!btn)continue;
   const dst=neighbor(dir);btn.disabled=!dst;
   btn.title=dst?unitName(dst.source)+' '+dst.question.title:(filter?'筛选范围内':'')+(dir===1?'已到最后一题':'已是第一题');
 }
}
function railHTML(){
 const qbtn=({question:z,source:s})=>{
   const shared=s!==z;
   const label=s.no+' '+z.title+(shared?' · '+unitName(z):'');
   const badge=shared?'<small class="reuseTag">'+setName(z.lab,enUI)+'</small>':A.stars.has(z.id)?ic('Star',12,'starred'):'';
   return act('problem',stateIcon(z.id)+`<span class="pNumber">${esc(s.no)}</span><span class="ellip">${esc(z.title)}</span>`+badge,
    'pItem '+(z.id===q.id&&currentSet===s.lab?'chosen':''),`data-id="${z.id}" data-set="${s.lab}" title="${esc(label)}" aria-label="${esc(label)}"`);
 };
 const entries=units().map(i=>{
   const group=setRows(A.bank,i),show=group.filter(r=>visible(r.question));
   const ac=group.filter(r=>status(r.question.id)==='good').length;
   if(!show.length)return '';
   return act('lab',ic(opened===i?'ChevronDown':'ChevronRight',15)+`<span class="ellip">${esc(unitTitle(i))}</span><small>${ac}/${group.length}</small>`,'labButton '+(i===currentSet?'inside':''),'data-lab="'+i+'" aria-expanded="'+(opened===i)+'" title="'+esc(unitTitle(i))+'"')+(opened===i?'<div class="subQuestions">'+show.map(qbtn).join('')+'</div>':'');
 }).join('');
 const done=A.bank.filter(z=>status(z.id)==='good').length;
 const lane=(on,title,k)=>act('codeCatalog',title,'segBtn '+(on?'on':''),'data-lane="'+k+'" aria-pressed="'+on+'"');
 return `<div class="railHead"><strong>题目集</strong><span class="muted">${wording.questions(A.bank.length)}</span></div>
 ${act('scratchpad',ic('Terminal',15)+'自由编程','railScratch'+(q.scratch?' chosen':''),'aria-pressed="'+!!q.scratch+'"')}
 <div class="codeCatalog seg">${lane(!testsOpen,enUI?'Labs':'实验','labs')}${lane(testsOpen,'测试','tests')}</div>
 <div class="progFilter">${choose('pFilter',[['','全部题目'],['rest','待完成'],['tried','未通过'],['ok','已通过']],filter,'按练习进度筛选')}</div>
 <div class="railBody pBody">${testsOpen?'<div class="sourceNote">标有实验编号的题目共用原题和进度。</div>':''}${entries||'<div class="padded fine">没有匹配的题目</div>'}</div>
 <div class="labTotal"><div class="row spread"><span title="按每道题最后一次完整判题统计，保留历史成绩。">当前通过</span><span><b>${done}</b> / ${A.bank.length}</span></div>${bar(done,A.bank.length)}</div>`;
}
function otherOrigins(){
 if(!q.testSources?.length)return '';
 const other=allSources(q).filter(s=>s.lab!==currentSet);
 return `<div class="otherOrigins row wrap"><span>${ic('GitBranch',14)} 同题来源</span>
   ${other.map(s=>act('problem',esc(unitName(s)),'link','data-set="'+s.lab+'" data-id="'+q.id+'" title="'+esc(s.source)+'"')).join('')}
 </div>`;
}
function rail(ensure=false){
 const el=$('.labRail');if(!el)return;const y=$('.pBody')?.scrollTop||0;
 syncPager();el.innerHTML=railHTML();$('.pBody').scrollTop=y;
 if(ensure)requestPaint(()=>{
   const btn=$('.pItem.chosen')||$('.labButton[data-lab="'+opened+'"]');
   if(btn){const box=$('.pBody'),r=btn.getBoundingClientRect(),b=box.getBoundingClientRect();if(r.bottom>b.bottom||r.top<b.top)btn.scrollIntoView({block:'nearest'})}
 });
}
function passMark(){
 if(status(q.id)!=='good')return '';
 const previous=A.stats[q.id]?.total;
 if(q.judgePlan?.added&&Number.isInteger(previous)&&previous<q.samples.length+q.testCount)
    return '<span class="priorMark">'+ic('History',14)+esc(judgeText.previous)+'</span>';
 return '<span class="good">'+ic('CircleCheck',14)+' 已通过</span>';
}
function ruleNote(p){
 const plan=p.judgePlan;
 if(!plan)return p.imported?'<div class="inlineHint">'+ic('Info',15)+esc(judgeText.listing)+'</div>':'';
 const message=policy(plan);
 return message?'<div class="judgeNote">'+ic('ShieldCheck',16)+'<span><b>'+esc(judgeText.check)+'</b> '+esc(message)+'</span></div>':'';
}
function statementHeader(){
 if(q.scratch)return `<div class="row pTitle"><h2>自由编程</h2></div>`;
 const s=currentSource();
 return `<div class="row spread pTitle"><h2>${esc(currentSource().no+' '+q.title)}</h2><div class="row titleActions"><span id="resetSlot">${status(q.id)!=='empty'||currentResult()?resetTool('code',q.id):''}</span>${favBtn(q.id)}</div></div>
 <div class="qmeta row wrap"><span class="pill">${esc(localLabel(q.type))}</span><span>${wording.points(s.points)}</span><span>${esc(q.topic)}</span>${A.suite&&!q.imported?act('studyProblem',ic('GraduationCap',15)+'跳转到学习','link problemLesson','data-id="'+q.id+'"'):''}${passMark()}</div>${otherOrigins()}`;
}
const box=(t,cls='')=>`<pre class="ioBox ${cls}">${t===''?'<i>（空）</i>':esc(t)}</pre>`;
function sampleBlock(d,i){
 return `<section class="sampleBlock"><div class="row spread"><h4>样例 ${i+1}</h4>${act('putSample',ic('ArrowRightFromLine',14)+'用作输入','link','data-index="'+i+'"')}</div>
 <div class="ioPair"><div><label>输入${tool('sampleCopy','Copy','复制输入','','data-index="'+i+'" data-kind="input"')}</label>${box(d.input)}</div>
 <div><label>输出${tool('sampleCopy','Copy','复制输出','','data-index="'+i+'" data-kind="output"')}</label>${box(d.output)}</div></div></section>`
}
function driverBlock(){
 if(!q.prototype)return '';
 return `<h3 class="subheading">函数接口</h3>${highlight(q.prototype)}
 <div class="inlineHint">${ic('Info',15)}<span>只编写上面的函数。提交时会自动拼接裁判程序。</span></div>
 <details class="driver" ${showDriver?'open':''}><summary>${ic('FileCode2',16)}裁判测试程序样例</summary>${highlight(q.driver,true)}</details>
 ${q.note?`<div class="notice">${ic('Info',15)}<span>${esc(q.note)}</span></div>`:''}
 ${q.localDriver||q.extraDriver?`<details class="driver"><summary>${ic('Braces',16)}查看本地裁判代码</summary>${highlight(q.extraDriver||q.localDriver,true)}</details>`:''}`;
}
function sourceArea(){
 $('#pTabs').innerHTML=`${selected('statement',ic('BookOpenText',16)+'题目描述')}${act('coach',ic('Lightbulb',16)+'提示','subTab '+(section==='hints'?'active':''),'id="coachBtn" aria-controls="statement" aria-pressed="'+(section==='hints')+'"')}${selected('solution',ic('BookOpen',16)+'参考解析')}${selected('past',ic('History',16)+'历史')}${A.suite?selected('notebook',ic('NotebookPen',16)+'草稿本'):''}`;
 const el=$('#statement');
 if(q.scratch||q.imported){
    if(q.scratch||q.lesson)$('#pTabs [data-tab=solution]')?.remove();
    $('#coachBtn')?.remove();
    if(section==='hints'||section==='solution'&&(q.scratch||q.lesson))section='statement';
    if(q.scratch)$('#pTabs [data-tab=statement]').textContent='运行与保存';
 }
 for(const button of $$('#pTabs .subTab')){
   const caption=button.textContent.trim();
   button.title=caption;button.setAttribute('aria-label',caption);
 }
 const coach=$('#coachBtn');
 if(coach){
   coach.setAttribute('aria-pressed',String(section==='hints'));
   coach.title=section==='hints'?'根据当前代码重新分析':'按当前代码给出提示';
 }
 if(section==='notebook'&&note)return notebook(el);
 if(section==='hints'){el.innerHTML=statementHeader()+'<div id="hintPanel"></div>';paintHints(true);return}
 if(section==='past'){el.innerHTML=statementHeader()+'<div id="pastRuns"></div>';historyPage=0;loadRuns().catch(catchUI);return}
 if(q.scratch){
    el.innerHTML=statementHeader()+`<p class="statementText">写一段独立的 C 程序。可以从空白开始，也可以点击上方的“初始模板”。</p>
      <div class="scratchGuide">
      <p>在下方输入测试数据，按 <kbd>Ctrl + Enter</kbd> 运行代码。代码、输入和草稿本按当前账号自动保存。</p>
      <p>可从“历史”重新查看代码和输出。自由编程不参与判题、练习统计或模拟考试。</p></div>`;
 }else if(q.imported){
    el.innerHTML=statementHeader()+(section==='solution'?
       `<h3 class="subheading">参考解析</h3><p class="solutionText">${esc(q.explanation||'无')}</p>${q.reference?highlight(q.reference,true):''}`:
       `<div class="statementText">${esc(q.task)}</div>${ruleNote(q)}
       ${q.driver?highlight(q.driver,true):''}
       ${q.hints?.map((v,i)=>'<details class="scratchGuide"><summary>'+esc(String(i+1))+ '</summary><p>'+esc(v)+'</p></details>').join('')||''}
       ${q.lesson?'<p class="statementText">'+esc(q.explanation||'')+'</p>':q.samples.map(sampleBlock).join('')}`);
 }else if(section==='solution'){
   el.innerHTML=statementHeader()+`<h3 class="subheading">解题思路</h3>
    <p class="solutionText">${esc(q.explanation)}</p>
    <div class="notice">${ic('Lightbulb',17)}<div><b>易错点</b><br>${esc(q.pitfall)}</div></div>
    <div class="row spread solTitle"><h3>参考代码</h3><div class="row">${act('copyRef',ic('Copy',15)+'复制','btn small') }${act('useRef','载入编辑器','btn small')}</div></div>
    ${highlight(q.reference,true)}
    <div class="inlineHint">${ic('ShieldCheck',15)}<span>${wording.verified(q.samples.length+q.testCount)}</span></div>
    ${A.suite?act('related',ic('BookOpenText',16)+'关联理论练习','btn small related','data-id="'+q.id+'"'):''}
    <h3 class="subheading">练习要点</h3>
    <p>${esc(q.prototype?'先核对参数与返回类型，再写最小输入和边界输入的处理。':'先用一组输入手算，再运行代码。试着写出会走另一条分支或触发边界的输入。')}</p>
    ${ruleNote(q)}<p class="fine">${esc(judgeText.description)}</p>`;
 }else{
   const hasSamples=q.samples.length;
   el.innerHTML=statementHeader()+`<div class="statementText">${esc(q.task)}</div>${ruleNote(q)}${q.tableExample?box(q.tableExample,'tableExample'):''}
   ${driverBlock()}
   <h3 class="subheading">输入格式</h3><p>${esc(q.input)}</p>
   <h3 class="subheading">输出格式</h3><p>${esc(q.output.split('\n')[0])}</p>${q.output.includes('\n')?box(q.output.split('\n').slice(1).join('\n')):''}
   ${hasSamples?q.samples.map(sampleBlock).join(''):'<div class="inlineHint">'+ic('Info',15)+'<span>页面只给出输出要求，没有成对样例。可运行本地固定输出测试。</span></div>'}
   ${A.suite?act('related',ic('BookOpenText',16)+'关联理论练习','btn small related','data-id="'+q.id+'"'):''}
   <div class="pFacts">
   <div><b>题面限制</b><span>${esc(currentSource().pageLimit)}</span></div>
   <div><b>${wording.limits}</b><span>1200 ms / 例　64 MiB　源码 16 KiB</span></div>
   <div><b>用例组成</b><span>${q.judgePlan&&q.samples.length?judgeText.breakdown(q.samples.length,q.testCount):wording.cases(q.samples.length,q.testCount)}${q.judgePlan?.kind==='exhaustive'?' · '+judgeText.available:''}</span></div>
   <div><b>出题信息</b><span>${esc(currentSource().author)}</span></div>
   <div><b>题目集</b><span>${esc(currentSource().source)}</span></div></div>
   <p class="disclaimer">题面按课程页面整理。自编数据仅供本地测试，不是 PTA 官方测试数据。${q.strictEnd?'请严格保留题目要求的行尾空格或换行。':'内部空格和换行按题面比较，允许末尾相差一个换行。'}</p>
   ${sourceLink(q,currentSource())?`<button type="button" class="fine row originalLink" data-act="copyCodeOrigin" data-id="${esc(q.id)}">复制题目来源链接 ${ic('Copy',14)}</button>`:''}`;
 }
 el.scrollTop=0;
}
async function loadRuns(){
 let id=q.id,pageAtStart=historyPage;const {items,count}=await api('history',{id,limit:12,offset:historyPage*12,excludeSkipped:true});
 if(!$('#pastRuns')||q.id!==id||pageAtStart!==historyPage)return;
 $('#pastRuns').innerHTML=historyFor(items)+(count>12?`<div class="row spread padded">${tool('runPrev','ChevronLeft','上一页','',historyPage?'':'disabled')}<small>${historyPage+1} / ${Math.ceil(count/12)}</small>${tool('runNext','ChevronRight','下一页','',(historyPage+1)*12>=count?'disabled':'')}</div>`:'');
}
actions.runPrev=el=>{el.disabled=true;historyPage=Math.max(0,historyPage-1);return loadRuns()};
actions.runNext=el=>{el.disabled=true;historyPage++;return loadRuns()};
function layout(){
 const i=A.bank.indexOf(q);
 root.innerHTML=`<div id="codingApp" class="${expanded?'editorMax':''}">
 <aside class="rail labRail"></aside>
 <div class="workArea">
 <div class="workTitle row spread"><div class="row">${tool('side',A.sideClosed?'PanelLeftOpen':'PanelLeftClose','切换题目目录','', 'id="railToggle"')}<span>${esc(q.scratch?localLabel("C17"):unitTitle(currentSet))}</span>${ic('ChevronRight',14)}<strong class="ellip">${esc(currentSource().no+' '+q.title)}</strong></div>
 <div class="row pager" ${q.scratch?'hidden':''}>${act('programPrev',ic('ChevronLeft',15)+'上一题','btn plain small',i?'':'disabled')}<span class="pagerSlash"></span>${act('programNext','下一题'+ic('ChevronRight',15),'btn plain small',i===A.bank.length-1?'disabled':'')}</div></div>
 <div class="split" id="split" style="--left:${A.ui.left||43}%">
 <article class="paper problemPanel"><div id="pTabs" class="subTabs"></div><div id="statement"></div></article>
 <div class="gutter xg" id="xg" title="拖动调整分栏，双击还原"></div>
 <section class="paper editPanel" id="editPanel">
 <div class="editorHead row spread"><div class="row"><span class="language">${ic('Braces',16)} C17</span><small>Clang · WASM</small></div>
 <div class="row editTools">${act('starter',ic('FileCode2',16)+'<span>初始模板</span>','insertTemplate','title="插入本题初始模板" aria-label="初始模板"')}${assistButton()}${wrapButton()}${tool('saveProgram','Save','保存代码 · Ctrl+S')}<span class="miniDivide"></span>${tool('undo','Undo2','撤销 · Ctrl+Z','','aria-keyshortcuts="Control+Z"') }${tool('redoCode','Redo2','重做 · Ctrl+Y / Ctrl+Shift+Z','','aria-keyshortcuts="Control+Y Control+Shift+Z"')}${tool('resetCode','RotateCcw','清空代码') }${tool('copyCode','Copy','复制代码') }${tool('expandEditor',expanded?'Minimize2':'Maximize2','切换编辑器全屏','', 'id="expandEditor"')}</div></div>
 <div id="editor"></div><div id="signatureHelp" hidden></div>
 <div class="row spread editorInfo"><span id="assistNotice" role="status"></span><div class="row"><span id="lineInfo"></span><span id="saved" class="row" hidden></span></div><div class="row"><span id="size"></span><span>UTF-8</span><span>Tab 4</span></div></div>
 <div class="gutter yg" id="yg" title="拖动调整测试面板，双击还原"></div>
 <section id="consoleBox" style="--bottom:${A.ui.bottom||30}%"><div class="subTabs" id="consoleHead"></div><div id="consoleBody"></div></section>
 <footer class="runBar" id="runBar"></footer>
 </section></div></div></div>`;
 rail(true);sourceArea();consolePanel();drawActions();resizeBars();
}
function drawActions(){
 const el=$('#runBar');if(!el)return;
 if(!run&&(q.scratch||q.lesson)){
    el.innerHTML=`<span class="row isolate">${ic('ShieldCheck',16)} 本地运行</span>${act('runCustom',ic('Play',15)+'运行代码','btn primary','title="Ctrl+Enter"')}`;
    return;
 }
 el.innerHTML=run?`<span class="row busy"><i class="spinner"></i>正在本地编译与运行…</span>${act('stopRun',ic('Square',13)+'停止','btn danger')}`:
 `<span class="row isolate" title="仅在本机编译和运行，不连接 PTA">${ic('ShieldCheck',16)}<span>本地运行</span></span>
 <div class="row">${act('runCustom',ic('Play',15)+'运行代码','btn','title="运行自定义输入 · Ctrl+Enter"') }${act('runSamples',ic('ListChecks',16)+(q.samples.length?'测试样例':'固定测试'),'btn','title="编译并测试所有题面样例或固定输出"') }${act('judge',ic('Send',15)+wording.runAll,'btn primary','title="仅提交至本地 · Ctrl+Shift+Enter"')}</div>`;
}
function markWhitespace(s){return space?s.replace(/ /g,'·').replace(/\t/g,'⇥').replace(/\n/g,'↵\n'):s}
function firstMismatch(a,b,needNL=false){
 a=a.replace(/\r\n?/g,'\n');b=b.replace(/\r\n?/g,'\n');
 if(needNL&&b){if(!b.endsWith('\n'))b+='\n'}else{a=a.replace(/\n$/,'');b=b.replace(/\n$/,'')}
 if(a===b)return '';
 a=Array.from(a);b=Array.from(b);
 let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
 const head=a.slice(0,i).join('').split('\n');
 const describe=c=>c===undefined?'结束':c===' '?'空格':c==='\n'?'换行':c==='\t'?'制表符':'“'+c+'”';
 return '首个差异在第 '+head.length+' 行、第 '+(Array.from(head.at(-1)).length+1)+' 列。预期 '+describe(b[i])+'，实际 '+describe(a[i])+'。';
}
function outputDetail(t,strict,p,sampleOnly){
 if(t.hidden){
   const msg=caseAdvice(t,p),heading=judgeText[t.check]||judgeText.hidden;
   return `<div class="judgeNote ${t.verdict==='AC'?'verified':'failed'}">
      ${ic(t.verdict==='AC'?'CircleCheck':'Lightbulb',16)}<span><strong>${esc(heading)}</strong> · ${esc(msg)}</span>
      ${t.ms>0?'<small>'+dur(t.ms)+'</small>':''}</div>`;
 }
 const f=t.input??'';
 const custom=t.output===undefined;
 return `<div class="testLine"><div class="row wrap">${sampleOnly&&t.verdict==='AC'?'<span class="pill">'+esc(judgeText.matched)+'</span>':badge(t.verdict,true)}<small>${esc(localLabel(t.source))} · ${esc(localLabel(t.name))}</small></div><span class="fine">${dur(t.ms)}</span></div>
 ${t.error?'<div class="caseError">'+esc(t.error)+'</div>':''}
 ${t.issue?'<div class="judgeNote failed">'+ic('Lightbulb',16)+'<span>'+esc(caseAdvice(t,p))+'</span></div>':t.verdict==='WA'?'<div class="caseError">'+esc(firstMismatch(t.stdout,t.output,strict))+'</div>':''}
 <div class="ioResult"><div><label>输入</label>${box(markWhitespace(f))}</div>${custom?'':`<div><label>预期输出</label>${box(markWhitespace(t.output))}</div>`}
 <div><label>实际输出</label>${box(markWhitespace(t.stdout))}</div></div>
 ${t.alternatives?.length?'<p class="fine">本地也接受 '+esc(t.alternatives.join('、'))+'（半分边界）。</p>':''}
 ${t.stderr?'<label>标准错误</label>'+box(t.stderr):''}`;
}
function revealSelectedCase(root){
 const item=root?.querySelector('.caseTabs .chosen');
 if(!item)return;
 const tabs=item.parentElement;
 tabs.scrollLeft=Math.max(0,item.offsetLeft-(tabs.clientWidth-item.offsetWidth)/2);
}
function resultX(r,sel,target,p){
 let t=r.cases[sel];
 let ce=r.verdict==='CE';
 let meta=wording.result(r.mode,r.passed,r.total);
 const matched=r.mode==='sample'&&['AC','OK'].includes(r.verdict);
 const prior=r.mode==='judge'&&!r.judgeVersion&&p.judgePlan?.added;
 const title=matched?judgeText.matched:(enUI?r.verdict:english[r.verdict]||r.verdict);
 const category=(d,i)=>d.hidden?judgeText.case(d.check,['varied','local'].includes(d.check)?i+1-p.samples.length:r.cases.slice(0,i+1).filter(x=>x.check===d.check).length):
   (d.source==='页面样例'?'样例 ':d.source==='自定义'?'输入':'本地 ')+(d.source==='自定义'?'':d.source==='页面样例'?i+1:i+1-p.samples.length);
 return `<div class="resultHeadline row spread"><div class="row wrap">${badge(matched?'OK':r.verdict)}<b>${esc(title)}</b>
 <span>${meta}</span></div>${!ce&&!t?.hidden?tool(target+'Space','Eye','显示或隐藏空格与换行符',space?'starred':''):''}</div>
 ${prior||matched?'<div class="judgeNote">'+ic('Info',15)+'<span>'+esc(prior?judgeText.legacy:judgeText.sample)+'</span></div>':''}
 <div class="resultFine">编译 ${r.compileMs} ms　${ce?'':('运行 '+dur(r.ms)+'　单例上限 '+r.limitMs+' ms')}${r.cases.length>0&&r.cases.length<r.total?'　已中止后续测试':''}</div>
 ${r.log?`<details class="diagnostics" ${ce||!t?'open':''}><summary>${ce?'编译诊断':'编译信息'}${ce&&target==='live'?act('locate','定位行号','link',r.source===getSource()?'':'disabled title="代码已修改，请重新编译"'):''}</summary>${box(r.log,'compileLog')}</details>`:''}
 ${t?`<div class="caseTabs">${r.cases.map((d,i)=>act(target+'Case',category(d,i),'caseButton '+(d.verdict==='AC'||d.verdict==='OK'?'caseOk':'caseFail')+(sel===i?' chosen':''),'data-index="'+i+'" title="'+esc(d.hidden?judgeText[d.check]:localLabel(d.name))+'"')).join('')}</div>${outputDetail(t,p.strictEnd,p,r.mode==='sample')}`:''}`;
}
function consolePanel(){
 requestAnimationFrame(()=>revealSelectedCase($('#consoleBody')));
 const head=$('#consoleHead');if(!head)return;
 let r=currentResult();
 const detail=q.samples.length?q.samples[sample]:q.tests?.[0];
 head.innerHTML=runner('custom',ic('Terminal',15)+'自定义输入')+(q.samples.length?runner('sample','样例 ('+q.samples.length+')'):'')+runner('result','评测结果'+(r?'<i class="dot '+(['AC','OK'].includes(r.verdict)?'good':'bad')+'"></i>':''))+tool('collapse',folded?'ChevronUp':'ChevronDown',folded?'展开测试区':'收起测试区','toEnd');
 $('#consoleBox').classList.toggle('folded',folded);
 const body=$('#consoleBody');body.scrollTop=0;
 if(consoleTab==='custom'){
   body.innerHTML=`<div class="textPad inputPad"><textarea id="stdin" aria-label="自定义输入" spellcheck="false" placeholder="在此输入测试数据，保留空格和换行…"></textarea><div class="row inputTools">${editTools('stdin','undo redo copy')}<span class="fine">标准输入 · Ctrl + Enter 运行</span><div class="row inputRight">${q.samples.length?act('fillFirst','载入样例','link'):''}${act('clearInput','清空','link')}</div></div></div>`;
   // HTML parsing removes the first LF in a textarea. Assign the raw input after parsing.
   $('#stdin').value=inputsById.get(q.id)??q.samples[0]?.input??'';
   const stdin=$('#stdin');
   bindText(stdin,'stdin:'+q.id);
   stdin.oninput=()=>{inputsById.set(q.id,stdin.value);scheduleSave()};
 }else if(consoleTab==='sample'&&detail){
   body.innerHTML=`<div class="row spread wrap"><div class="row">${q.samples.map((_,i)=>act('pickSample','样例 '+(i+1),'caseButton '+(sample===i?'chosen':''),'data-index="'+i+'"')).join('')}</div>${act('putSample','用作自定义输入','link','data-index="'+sample+'"')}</div>
    <div class="ioPair"><div><label>输入</label>${box(detail.input)}</div><div><label>预期输出</label>${box(detail.output)}</div></div>`;
 }else{
   body.innerHTML=run?'<div class="runWait"><i class="spinner"></i>本地正在编译和执行，请稍候…</div>':
    r?'<div id="stale" class="fine" '+(matchesEditor(r)?'hidden':'')+'>代码或自定义输入已变化，以下是上次运行结果。</div>'+resultX(r,caseIndex,'live',q):
    '<div class="runWait">运行代码后，编译信息和执行结果会显示在这里。</div>';
 }
 editor?.requestMeasure();
}

let codeInstalled=false,stopRequested=null;
async function execute(mode){
 if(run||!editor||!q||changingProblem||A.leaving)return;
 if(q.scratch||q.lesson)mode='custom';
 let input=inputsById.get(q.id)??q.samples[0]?.input??'';
 if(mode==='custom'&&$('#stdin'))input=$('#stdin').value;
 inputsById.set(q.id,input);
 const code=getSource(),runId=crypto.randomUUID(),id=q.id;
 if(!code.trim())throw Error('请先输入代码。');
 if(new TextEncoder().encode(code).length>16384)throw Error('源码超过 16 KiB，请精简后再编译。');
 run=runId;folded=false;consoleTab='result';
 drawActions();consolePanel();
 try{
   await flush();if(run!==runId)return;
   if(stopRequested===runId){toast('已停止，本次不计入记录');return}
   const x=await api('run',{id,mode,input,code,runId});
   if(x.stopped){toast('已停止，本次不计入记录');return}
   results.set(id,{...x.result,source:code});
   updateProgress(x.progress);
   if($('#resetSlot'))$('#resetSlot').innerHTML=resetTool('code',id);
   caseIndex=Math.max(0,x.result.cases.findIndex(t=>!['AC','OK'].includes(t.verdict)));
   const v=x.result.verdict;
   if(v==='AC'&&mode==='judge')toast(currentSource().no+' 本地测试全部通过');
   if(section==='past')await loadRuns();
   if($('#statement .qmeta')){$('.qmeta')?.querySelector('.good,.priorMark')?.remove();$('.qmeta')?.insertAdjacentHTML('beforeend',passMark())}
   rail();
 }catch(e){toast(e.message||String(e),true)}
 finally{run=null;stopRequested=null;drawActions();consolePanel();if(section==='hints')paintHints(true)}
}
actions.runCustom=()=>execute('custom');
actions.runSamples=()=>execute('sample');
actions.judge=()=>execute('judge');
actions.stopRun=async el=>{if(!run)return;el.disabled=true;stopRequested=run;try{await api('stop',{runId:run})}finally{el.disabled=false}};
actions.locate=ev=>{
 if(!editor||currentResult()?.source!==getSource())return toast('代码已修改，请重新编译后定位。');
 const m=currentResult()?.log?.match(/(?:answer|main)\.c:(\d+):(\d+):/);
 if(!m)return toast('本条诊断没有可定位的编辑器行号。');
 const ln=editor.state.doc.line(Math.max(1,Math.min(editor.state.doc.lines,+m[1])));
 editor.dispatch({selection:{anchor:Math.min(ln.to,ln.from+(+m[2])-1)},scrollIntoView:true});editor.focus();
};
actions.consoleTab=el=>{consoleTab=el.dataset.tab;folded=false;consolePanel()};
actions.collapse=()=>{folded=!folded;consolePanel()};
actions.liveCase=el=>{caseIndex=+el.dataset.index;consolePanel()};
actions.liveSpace=()=>{space=!space;consolePanel()};
actions.putSample=el=>{
 const idx=+(el.dataset.index||0);if(!q.samples[idx])return;
 sample=idx;
 if(consoleTab!=='custom'||folded||!$('#stdin')){consoleTab='custom';folded=false;consolePanel()}
 replaceText($('#stdin'),q.samples[idx].input);
};
actions.sampleCopy=el=>copyText(q.samples[+el.dataset.index][el.dataset.kind]);
actions.pickSample=el=>{sample=+el.dataset.index;consolePanel()};
actions.fillFirst=()=>actions.putSample({dataset:{index:sample}});
actions.clearInput=()=>replaceText($('#stdin'),'');
actions.sourceTab=el=>{if(note&&section==='notebook')saveNotebook().catch(catchUI);clearTimeout(checkingTimer);clearTimeout(hintTimer);section=el.dataset.tab;sourceArea()};
actions.copyRef=()=>copyText(q.reference);
actions.copyCode=()=>copyText(getSource());
actions.copyCodeOrigin=button=>{
 if(button.dataset.id!==q?.id)return;
 const href=sourceLink(q,currentSource());
 if(href)return copyText(href);
};
actions.expandEditor=()=>{
 if(!editor||!$('#codingApp'))return;
 expanded=!expanded;$('#codingApp').classList.toggle('editorMax',expanded);const el=$('#expandEditor');el.innerHTML=ic(expanded?'Minimize2':'Maximize2');editor.requestMeasure()
};
actions.undo=()=>stepCode(editor,false);
actions.redoCode=()=>stepCode(editor,true);
let pendingCode=null;
function requestCode(text,label){
 if(run)return toast('请等本轮评测结束。');
 const before=getSource();
 if(before.length===0){if(!text)return toast('编辑器已经为空');return replaceCode(text)}
 if(before===text&&text!==q.starter)return toast('编辑器已是该内容');
 pendingCode={id:q.id,text,before};
 dialog(label,`<p class="textNote">编辑器里已有内容。${text?'继续会替换当前代码。':'继续会清空当前代码。'}取消可保留原文，确认后也可以按 Ctrl+Z 撤销。历史提交会保留。</p><div class="dialogFoot">${act('close','取消','btn')}${act('replaceCode',text?'确认替换':'确认清空','btn primary')}</div>`,'smallModal');
}
actions.replaceCode=()=>{const next=pendingCode;pendingCode=null;close();
 if(!next||next.id!==q.id||next.before!==getSource())return toast('代码已变化，请重新确认。',true);
 replaceCode(next.text);
};
actions.useRef=()=>requestCode(q.reference,'载入参考代码');
actions.starter=()=>requestCode(q.starter,'插入初始模板');
actions.resetCode=()=>requestCode('','清空代码');
function resizeBars(){
 const panel=$('#editPanel'),split=$('#split');
 function apply(key,v){
   if(key==='left')split.style.setProperty('--left',v+'%');
   else $('#consoleBox').style.setProperty('--bottom',v+'%');
   A.ui[key]=v;editor?.requestMeasure();
 }
 for(const [sel,key] of [['#xg','left'],['#yg','bottom']]){
  const b=$(sel);
  b.ondblclick=()=>{apply(key,key==='left'?43:30);pref('ui',A.ui)};
  b.onpointerdown=e=>{
   if(e.button!==0)return;
   e.preventDefault();b.setPointerCapture(e.pointerId);
   if(key==='bottom'&&folded){folded=false;consolePanel()}
   const r=(key==='left'?split:panel).getBoundingClientRect();
   b.classList.add('drag');document.body.classList.add('dragging');
   b.onpointermove=ev=>{
     let amount=key==='left'?100*(ev.clientX-r.left)/r.width:100*(r.bottom-ev.clientY-66)/r.height;
     apply(key,Math.round(Math.min(key==='left'?65:60,Math.max(key==='left'?25:18,amount))));
   };
   b.onlostpointercapture=()=>{b.classList.remove('drag');document.body.classList.remove('dragging');b.onpointermove=null;pref('ui',A.ui)};
  }
 }
}
function uiUpdate(){
 if(!editor)return;
 const effects=[theme.reconfigure(themeFor()),wrap.reconfigure(wrapFor())];
 if(editor.hasFocus&&$('#signatureHelp')&&!$('#signatureHelp').hidden)
   effects.push(EditorView.scrollIntoView(editor.state.selection.main.head,{y:'nearest',yMargin:8}));
 editor.dispatch({effects});editor.requestMeasure();
}
function starList(){
 const ids=[...A.stars];
 root.innerHTML=`<div class="scrollPage"><div class="wide">
 <div class="pagehead"><div><h1>我的收藏</h1><p>已收藏 ${ids.length} 道编程题</p></div>${act('goStudy','回到练习','btn')}</div>
 <div class="paper bookmarkList">${ids.length?ids.map(id=>{
 const p=A.byId.get(id);
 return `<div class="row starRow">${stateIcon(id)}${act('openQ',`<div class="fine">${unitName(p)} · ${esc(localLabel(p.type))} · ${esc(p.topic)}</div><strong>${esc(p.title)}</strong>`,'found','data-id="'+id+'"') }${favBtn(id)}</div>`
 }).join(''):empty('还没有收藏题目','在题目标题右侧点亮星标，随时回到这里继续练习。','Star',act('goStudy','开始练习','btn primary'))}</div>
 </div></div>`;
}
let stored,storedPos=0;
function snapshot(){
 const q=A.byId.get(stored.qid),r=stored.details;
 dialog('历史提交 · '+unitName(q),`<div id="pastDetail"><div class="row spread"><strong>${esc(q.title)}</strong><span class="fine">${dateStr(stored.ts)}</span></div>
 ${r?resultX(r,storedPos,'past',q):''}<div class="row spread solTitle"><h3>当时的代码</h3>${act('pastCopy',ic('Copy',14)+'复制','btn small')}</div>
 ${highlight(stored.answer,true)}
 <div class="dialogFoot">${act('close','关闭','btn')}${act('pastLoad','载入该次代码','btn primary')}</div></div>`,'recordModal');
 requestAnimationFrame(()=>revealSelectedCase($('#pastDetail')));
}
A.showCodeDetail=(r,p)=>{stored=r;storedPos=Math.max(0,r.details?.cases.findIndex(c=>c.verdict!=='AC')??0);snapshot()};
actions.pastCopy=()=>copyText(stored.answer);
actions.pastSpace=()=>{space=!space;snapshot()};
actions.pastCase=el=>{storedPos=+el.dataset.index;snapshot()};
actions.pastLoad=async()=>{
 close();if(!editor||q.id!==stored.qid){if(A.route)await A.route('open',stored.qid);else await jump(stored.qid)}if(!editor||q?.id!==stored.qid)return;requestCode(stored.answer,'载入历史提交');
};
async function leave(prepare){
 if(run){toast('本轮评测正在执行，可先点“停止”。');return false}
 await flushPage();
 await prepare?.();
 clearTimeout(hintTimer);clearTimeout(checkingTimer);clearTimeout(assistNoticeTimer);focusedHint=null;pendingCode=null;lintCache=null;lintNote='';lintToken++;lintPending=false;disposeCodeEditor(editor);editor=null;expanded=false;return true;
}
let changingProblem=false;
async function jump(id,sourceSet){
 const pending=A.byId.get(id);
 if(!pending?.lab||changingProblem||A.leaving)return;
 const area=$('#codingApp'),previous=area?.inert;
 changingProblem=true;
 if(area)area.inert=true;
 let draft;
 try{
    if(!await leave(async()=>{draft=await api('draft/load',{id})}))return;
 }catch(e){
    if(!editor){
       A.view='practice';drawNav();
       root.innerHTML=empty('读取草稿失败','草稿仍保存在本机，可重新打开此题。','TriangleAlert',
          act('openQ','重试','btn primary','data-id="'+id+'" data-origin="'+(Number(sourceSet)||pending.lab)+'"'));
       toast(e.message||String(e),true);return;
    }
    throw e;
 }finally{
    changingProblem=false;
    if(area?.isConnected)area.inert=previous;
 }
 A.view='practice';drawNav();
 q=pending;
 note={id,text:draft.plan||'',version:0,saved:0,timer:0,writing:null};
 currentSet=fromSet(q,Number(sourceSet))?.lab||q.lab;testsOpen=isTest(currentSet);
 if(draft.stdin!=null||q.exampleInput!=null)inputsById.set(id,draft.stdin??q.exampleInput);
 if(draft.feedback&&!results.has(id))results.set(id,{...draft.feedback,source:draft.code});
 A.prefs.editor={id,set:currentSet};pref('editor',A.prefs.editor);
 A.companion?.mark({page:'code',id}).catch(()=>{});
 section='statement';folded=false;consoleTab='custom';sample=0;
 caseIndex=Math.max(0,currentResult()?.cases?.findIndex(t=>!['OK','AC'].includes(t.verdict))??0);
 if(A.returnState?.view==='code'){
    const previous=A.returnState;
    if(['statement','solution','hints','past','notebook'].includes(previous.section))section=previous.section;
    if(['custom','sample','result'].includes(previous.consoleTab))consoleTab=previous.consoleTab;
    sample=Math.max(0,Math.min(q.samples.length-1,+previous.sample||0));caseIndex=Math.max(0,Math.min((currentResult()?.cases?.length||1)-1,+previous.caseIndex||0));
 }
 opened=currentSet;expanded=false;showDriver=false;
 const prior=A.returnState;
 if(prior?.view==='code'){
   filter=['rest','tried','ok'].includes(prior.filter)?prior.filter:'';
   testsOpen=!!prior.testsOpen;
   opened=prior.opened===0||units().includes(prior.opened)?prior.opened:currentSet;
   folded=!!prior.folded;expanded=!!prior.expanded;space=!!prior.space;
   showDriver=!!prior.showDriver;showLocal=!!prior.showLocal;
 }else if(filter&&!visible(q))filter='';
 hintLevel=0;layout();mount(draft.code??(q.imported?q.starter:''));
 if(consoleTab==='result')consolePanel();
 if(A.returnState?.section==='hints')paintHints(false);
 if(Number.isSafeInteger(A.returnState?.caret)&&editor)editor.dispatch({selection:{anchor:Math.max(0,Math.min(A.returnState.caret,editor.state.doc.length))},scrollIntoView:true});
 if(section==='hints')paintHints(true);
}
async function navigate(view){
 if(view==='practice')return jump(q?.id||A.prefs.editor?.id||A.bank[0].id);
 if(!(await leave()))return;
 A.view=view;drawNav();
 if(view==='stars')return starList();
 if(view==='records')return history();
 if(view==='stats')return summary();
}
actions.codeCatalog=el=>{
 testsOpen=el.dataset.lane==='tests';
 opened=isTest(currentSet)===testsOpen?currentSet:units()[0];
 rail(true);$('.pBody').scrollTop=0;
};

actions.problem=el=>{dismissRail();return jump(el.dataset.id,el.dataset.set)};
function followProblem(delta){
 const r=neighbor(delta);if(r)return jump(r.question.id,r.source.lab);
}
actions.programPrev=()=>followProblem(-1);
actions.programNext=()=>followProblem(1);
actions.lab=el=>{const i=Number(el.dataset.lab);opened=opened===i?0:i;rail();requestPaint(()=>{
 let b=$('.labButton[data-lab="'+i+'"]');if(!b)return;
 const r=b.getBoundingClientRect(),panel=$('.pBody'),br=panel.getBoundingClientRect();
 if(r.bottom+55>br.bottom||r.top<br.top)b.scrollIntoView({block:'start'})
})};
inputs.pFilter=el=>{filter=el.value;rail(true)};
export function launch(target='',sourceSet=0){
 A.resetCurrent=async(kind,id)=>{
   if(kind!=='code'||q?.id!==id||!editor)return false;
   if(run)throw Error('本轮评测正在执行，可先点“停止”。');
   const result=await api('progress/reset',{id});
   updateProgress(result.progress);results.delete(id);
   if(q?.id!==id||!editor)return false;
   caseIndex=0;consoleTab='custom';hintLevel=0;lintCache=null;focusedHint=null;lintNote='';
   const top=$('#statement').scrollTop;
   sourceArea();$('#statement').scrollTop=top;rail();consolePanel();
   return true;
 };
 A.languageState=()=>{if(run||changingProblem)throw Error('请先完成当前保存或评测。');return {view:'code',section,consoleTab,sample,caseIndex,filter,testsOpen,opened,folded,expanded,space,showDriver,showLocal,caret:editor?.state.selection.main.head}};
 A.teardown=async prepare=>{if(changingProblem)return false;return leave(prepare)};
 A.accountTask=()=>!!run||changingProblem;
 A.labName=unitTitle;A.flush=flushPage;A.saveFocused=target=>target?.id==='codePlan'?saveNotebook():flush();A.jump=jump;A.navigate=navigate;A.onUI=uiUpdate;
 A.onSide=()=>{if($('#railToggle'))$('#railToggle').innerHTML=ic(A.sideClosed?'PanelLeftOpen':'PanelLeftClose',18);editor?.requestMeasure()};
 A.onStar=()=>{if(A.view==='stars')starList();else if(A.view==='practice')rail()};
 A.openGroup=group=>jump(setRows(A.bank,Number(group))[0]?.question.id,group);
 A.keys=e=>{if(!editor)return;if(e.key==='Escape'&&expanded)actions.expandEditor();if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();execute(e.shiftKey?'judge':'custom').catch(catchUI)}};
 if(!codeInstalled){codeInstalled=true;
 document.addEventListener('keydown',e=>{
  if(editor&&!modal.open&&!e.isComposing&&e.keyCode!==229&&!e.repeat&&e.ctrlKey&&e.key==='Enter'&&e.target.id==='stdin'){e.preventDefault();execute(e.shiftKey?'judge':'custom').catch(catchUI)}
  if(editor&&!e.defaultPrevented&&e.key==='Escape'&&expanded&&!modal.open&&e.target.closest?.('#codingApp .cm-editor'))actions.expandEditor();
 });
 window.addEventListener('pagehide',()=>{if(editor)flushPage().catch(()=>{})});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&editor)flushPage().catch(catchUI)});
 }
 const id=target||(A.byId.get(A.prefs.editor?.id)?.lab?A.prefs.editor.id:A.bank[0].id);
 return jump(id,sourceSet||(!target&&A.prefs.editor?.set));
}


function markWhitespaceHint(value){
 const v=String(value??'');
 return v.slice(0,180).replace(/ /g,'·').replace(/\t/g,'⇥').replace(/\n/g,'↵\n')+(v.length>180?'…':'');
}
function paintHints(top){
 const panel=$('#hintPanel');
 if(!editor||!panel||section!=='hints')return;
 const code=getSource();
 const previous=currentResult(),fresh=matchesEditor(previous,code);
 const checked=!fresh&&lintCache?.source===code;
 const note=withDiagnostics(guide(q,code,fresh?previous:null,editor.state.selection.main.head),code,checked?lintCache:null),savedPos=$('#statement').scrollTop;
 const context=fresh?(previous.mode==='judge'?'已结合这份代码的本地判题结果。':previous.mode==='custom'?'已结合本次自定义输入的运行结果。':'已结合这份代码的样例或固定测试结果。'):
   previous?'代码或自定义输入已修改，请重新运行验证。':'按当前代码给出建议，可用本地判题验证。';
 const details=fresh||note.blank||note.shell||note.lock?'':lintPending?'正在本地检查语法…':checked?(lintCache.verdict==='CE'?'本地语法检查发现问题':lintCache.log?'本地语法检查有提醒':'本地语法检查通过'):lintNote||(lintCache?'已改动，点“重新分析”检查新语法。':'');
 focusedHint=note;
 const steps=note.stages.map(([name,ok])=>`<span class="${ok?'hit':''}">${ic(ok?'CircleCheck':'CircleDashed',14)}${esc(name)}</span>`).join('');
 const levels=(note.partial?
   [['为什么',note.why||'先完成这个位置的语法，编译器才能正确理解下文。'],['检查方法',`在第 ${note.line} 行核对英文符号、变量名和参数顺序，再观察本页更新。`]]:
   [...(!note.done&&!note.test&&note.title!=='可以开始验证了'?[['起步',note.lesson.start]]:[]),
    ['再想一步',note.lesson.method],['跟踪中间值',note.lesson.trace],['手算验证',note.lesson.probe],['常见错误',q.pitfall],['题目核对',q.prototype?'对照接口 '+q.prototype+' 检查返回类型、参数顺序和写回位置。':q.output]])
   .filter(([,s])=>s&&s!==note.advice);
 if(!note.partial&&!note.test&&![note.advice,note.evidence].includes(note.lesson.ask)&&!note.done&&!note.shell&&!note.blank&&note.title!=='可以开始验证了')levels.unshift(['回到题意',note.lesson.ask]);
 if(note.test)levels.unshift(['对照检查',note.lesson.trace]);
 const seenHints=new Set([note.advice,note.evidence]);
 for(let i=0;i<levels.length;i++){const tip=levels[i][1];if(seenHints.has(tip)){levels.splice(i--,1);continue}seenHints.add(tip)}
 const n=Math.min(levels.length,hintLevel);
 panel.innerHTML=`<div class="guideHeading row spread"><h3>${ic('Lightbulb',19)} 解题提示</h3>${act('hintCheck',ic('RefreshCw',14)+'重新分析','link')}</div>
 <div class="stepList" aria-label="已识别的代码结构">${steps}</div>
 ${details?`<div class="syntaxState">${ic('Braces',14)}${esc(details)}</div>`:''}
 <div class="progressNote">${context}</div>
 <section class="coachCard">
 <div class="row spread"><h4>${esc(note.title)}</h4>${note.line?act('hintLine',`第 ${note.line} 行 `+ic('ArrowRight',14),'link'):''}</div>
 <div class="evidence">${esc(note.evidence||'')}</div>
 ${note.order?'<p class="orderAdvice">'+esc(note.order)+'</p>':''}
 <p>${esc(note.advice)}</p>
 ${note.example?`<pre class="hintExample" aria-label="局部写法">${esc(note.example)}</pre>`:''}
 ${note.blank||note.shell?`<p class="guideFirst">${esc(q.prototype?'按给定函数接口实现，main 由裁判提供。':q.input)}</p>`:''}
 ${note.test?`<div class="hintTest"><div class="row spread"><b>这组输入需要复查</b>${act('hintInspect','查看差异','link')}</div>${box(note.test.input.slice(0,400))}${note.test.verdict==='WA'?`<p class="fine">· 代表空格，↵ 代表换行</p><div class="hintPair"><div><b>预期</b>${box(markWhitespaceHint(note.test.output))}</div><div><b>实际</b>${box(markWhitespaceHint(note.test.stdout))}</div></div>`:''}</div>`:''}
 </section>
 ${checked&&lintCache.log?`<details class="guideLog"><summary>查看本地编译诊断</summary>${box(lintCache.log,'compileLog')}</details>`:''}
 ${levels.slice(0,n).map(([label,t])=>`<section class="guideExtra"><strong>${esc(label)}</strong><p>${esc(t)}</p></section>`).join('')}
 <div class="row wrap hintFoot">${n<levels.length?act('moreHint','再给一点提示'+ic('ChevronDown',15),'btn small tint'):act('lessHint','收起提示','btn small')}
 ${act('hintBack','回到题目','btn small')}${note.blank?act('starter','插入模板','btn small'):''}</div>
 <div class="coachFine">${ic('HardDrive',14)} 仅读取本题代码和本地运行反馈。编辑时自动更新。</div>`;
 if(top)$('#statement').scrollTop=0;else $('#statement').scrollTop=savedPos;
}
actions.coach=()=>{
 if(expanded)actions.expandEditor();
 if(section!=='hints'){section='hints';hintLevel=0;sourceArea()}
 lintHints();
 if(innerWidth<700)$('.problemPanel').scrollIntoView({block:'start'});
};
actions.moreHint=()=>{++hintLevel;paintHints(false);$('.guideExtra:last-of-type')?.scrollIntoView({block:'nearest'})};
actions.lessHint=()=>{hintLevel=0;paintHints(true)};
actions.hintBack=()=>{clearTimeout(checkingTimer);section='statement';sourceArea()};
async function lintHints(toTop=true){
 if(!editor||section!=='hints')return;
 clearTimeout(checkingTimer);
 paintHints(toTop);
 if(focusedHint?.lock)return;
 const code=getSource(),ver=currentResult(),tag=++lintToken;
 lintNote='';lintPending=false;
 if(!code.trim()||code===q.starter||run||matchesEditor(ver,code)||new TextEncoder().encode(code).length>16384){
   paintHints(toTop);return
 }
 if(lintCache?.source===code){paintHints(toTop);return}
 lintPending=true;paintHints(toTop);
 try{
  const res=await api('assist',{id:q.id,code});
  if(tag!==lintToken)return;
  if(res.skipped)lintNote='编译器正忙，可稍后重新分析。';
  else lintCache={...res,source:code};
 }catch(e){if(tag===lintToken)lintNote='暂时无法检查语法，先按代码结构提示。'}
 finally{if(tag===lintToken){lintPending=false;paintHints(false)}}
}
actions.hintCheck=()=>lintHints();
actions.hintLine=()=>{
 if(!editor)return;paintHints(false);if(!focusedHint?.line)return;
 const l=editor.state.doc.line(Math.min(Math.max(focusedHint.line,1),editor.state.doc.lines));
 editor.dispatch({selection:{anchor:l.from,head:l.to},scrollIntoView:true});editor.focus();
};
actions.hintInspect=()=>{
 const pos=currentResult()?.cases.indexOf(focusedHint?.test)??-1;
 if(pos<0)return;
 caseIndex=pos;consoleTab='result';folded=false;consolePanel();
};

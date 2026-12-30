import {track,sourceLink} from './ui.js';
import {matchScore,queryParts,bestMatches} from './study-tools.js';
import {bindText,forgetEdits} from './editing.js';
import {assumption} from './assumptions.mjs';
import {english as isEnglish} from './locale.mjs';
import {revealAnswer} from './motion.js';
import {wording} from './locale.mjs';
import {label as localLabel} from './locale.mjs';
import {closePaperCode,writePaperCode,codeQuestion,examWeight,examSheet,resultDetails,configurePaper,collectExam,setupFields,examNote,refreshExam,prepareExamPicker} from './paper.js';
import {A,resetTool,dismissRail,$,$$,act,ic,esc,tool,actions,inputs,root,modal,choose,pref,savePref,dialog,close,api,toast,drawNav,sync,pct,dateStr,bar,empty,listTitle,span,status,stateIcon,badge,rich,highlight,favBtn,updateProgress,timeStr,catchUI} from './ui.js';
import {history,summary,labelOf,historyCursor} from './reports.js';

let clockInstalled=false,session,exam=null,paper=null,reportId=0,gridPage=0,shownAt=0,autoTimer,answerBusy=false,timeoutWorking=false,savedQueue=Promise.resolve(),examSaveError=null;
const pendingAnswers=new Map();
const blankSessions=new WeakMap();
let blankSerial=0;
function blankPrefix(id){
 if(exam)return 'paper:'+exam.id+':'+id+':';
 if(!blankSessions.has(session))blankSessions.set(session,++blankSerial);
 return 'fill:'+blankSessions.get(session)+':'+id+':';
}
let savedVersion=0,examSaving=false;
const groups=()=>[['','全部题目'],...A.groups.map(g=>[g,localLabel(g)])];
const types=()=>[['','全部题型'],...A.types.map(t=>[t,localLabel(t)])];
const current=()=>A.byId.get(session?.ids?.[session.pos]);
const idsIn=(group='',type='',scope='practice')=>{
 let qs=A.bank.filter(q=>(!group||q.group===group)&&(!type||q.type===type));
 if(scope==='wrong')qs=qs.filter(q=>A.stats[q.id]&&(!A.stats[q.id].ok||session?.oldErrors&&A.stats[q.id].tries>A.stats[q.id].wins));
 if(scope==='stars')qs=qs.filter(q=>A.stars.has(q.id));
 return qs.map(q=>q.id);
};
function reset(group='',type='',scope='practice',random=false,id=''){
 clearTimeout(autoTimer);
 let ids=idsIn(group,type,scope);
 if(random){
   for(let j=ids.length-1;j;j--){let i=Math.floor(Math.random()*(j+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
   if(ids.length>1&&ids[0]===current()?.id)[ids[0],ids[1]]=[ids[1],ids[0]];
 }
 const oldErrors=!!session?.oldErrors;
 session={ids,pos:Math.max(0,ids.indexOf(id)),group,type,scope,random,oldErrors,values:{},shown:{},peek:{}};
 gridPage=Math.floor(session.pos/30);shownAt=Date.now();
}
const stash=()=>{if(!exam&&!paper&&session?.scope==='practice')return pref('session',session)};
const setNav=v=>{A.view=v;drawNav()};
const getValue=id=>session.values[id];
const batch=()=>!paper&&!exam&&session?.scope!=='attempt'&&A.ui.grading==='set';
const pending=()=>session.ids.filter(id=>!isDone(id)&&answered(A.byId.get(id),getValue(id)));
const isDone=id=>paper||session.shown[id]!=null||session.peek[id];
function answered(q,v){
 if(q.lab)return typeof v==='string'&&!!v.trim();
 if(q.type==='填空题')return Array.isArray(v)&&v.filter(x=>x?.trim()).length===q.answer.length;
 return Array.isArray(v)?v.length>0:!!v;
}
const label=(q,i)=>q.type==='判断题'?'TF'[i]:String.fromCharCode(65+i);
function makeLeft(){
 const item=(g,name,num,icon='')=>{
   const qs=A.bank.filter(q=>!g||q.group===g),count=qs.filter(q=>A.stats[q.id]).length;
   return act('group',`${icon?ic(icon,17):'<small>'+num+'</small>'}<span class="ellip">${esc(name)}</span><span class="mutecount">${qs.length}</span>`,
     'sideItem '+(session.group===g?'sel':''),`data-group="${esc(g)}" title="${esc(name)}，已练 ${count}/${qs.length}"`)
 };
 let course='',sets='',extra='';
 A.groups.forEach(g=>{
   if(g.startsWith('第 ')){const [n,name]=localLabel(g).split(' · ');course+=item(g,name,n.match(/\d+/)[0].padStart(2,'0'))}
   else if(g.startsWith('补充'))extra+=item(g,localLabel(g).split(' · ').slice(1).join(' · '),'','Folder');
   else if(g!=='客观题综合练习')sets+=item(g,localLabel(g),'','FileText');
 });
 return `<aside class="rail theoryRail"><div class="railHead"><strong>题目集</strong><span class="muted">${wording.questions(A.bank.length)}</span></div>
 <div class="railBody">${item('','全部题目','','Layers')}${item('客观题综合练习',localLabel('客观题综合练习'),'','BookOpenText')}
 <div class="railLabel">章节练习</div>${course}<div class="railLabel">单元测试</div>${sets}
 ${extra?'<div class="railLabel">个人补充</div>'+extra:''}</div>
 <div class="railBottom">${act('browse',ic('List',16)+'浏览题库','sideItem') }</div></aside>`
}
function activeState(id){
 if(paper)return paper.keys[id]==='AC'?'good':paper.keys[id]==='SKIP'?'skipped':'bad';
 if(exam)return answered(A.byId.get(id),getValue(id))?'filled':'';
 if(session.peek[id]&&session.shown[id]==null)return 'peeked';
 if(session.shown[id])return session.shown[id]==='AC'?'good':session.shown[id]==='DISCUSSION'?'peeked':'bad';
 if(batch())return answered(A.byId.get(id),getValue(id))?'filled':'';
 if(session.fresh||session.retry?.[id])return '';
 return A.stats[id]?status(id):A.progress.seen?.includes(id)?'peeked':'';
}
function answerSheet(){
 const item=current(),fill=item.type==='填空题';
 const keyNames=item.lab?'C17':fill?'Tab':item.type==='判断题'?'T / F':'A – '+label(item,item.options.length-1);
 const ids=session.ids,total=ids.length;
 const answeredN=ids.filter(id=>['filled','good','bad','peeked'].includes(activeState(id))).length;
 const pages=Math.ceil(total/30),good=ids.filter(id=>activeState(id)==='good').length,bad=ids.filter(id=>activeState(id)==='bad').length;
 let from=gridPage*30;
 return `<aside id="sheet"><section class="paper sheetInside">
 <div class="sheetTop row spread"><h3>${paper?'本次得分':exam?'考试进度':'练习进度'}</h3><strong class="accent">${paper?paper.score+' 分':pct(answeredN,total)+'%'}</strong></div>
 ${bar(paper?paper.right:answeredN,paper?.originalCount??total)}
 ${paper?examSheet(paper):`<div class="row spread sheetCount"><span>已答 <b>${answeredN}</b> / ${total}</span><span>${exam||batch()?wording.remaining(total-answeredN):`正确率 <b>${good+bad?pct(good,good+bad)+'%':'—'}</b>`}</span></div>`}
 ${exam?`<div class="sheetRule">${wording.examRule(total)}</div>`:''}
 ${!exam&&!paper&&good+bad?`<div class="sheetRule practiceBasis">${wording.practiceBasis(good,good+bad)}</div>`:''}
 <div class="divider"></div>
 <div class="row spread"><h3>答题卡</h3>${pages>1?`<div class="row pageArrows">${tool('sheetPrev','ChevronLeft','上一页题号','',gridPage?'':'disabled')}<span>${gridPage+1}/${pages}</span>${tool('sheetNext','ChevronRight','下一页题号','',gridPage+1<pages?'':'disabled')}</div>`:`<span class="fine">${wording.questions(total)}</span>`}</div>
 <div class="gridNum">${ids.slice(from,from+30).map((id,i)=>{
   const q=A.byId.get(id),p=from+i;
   return act('at',p+1,'nbtn '+activeState(id)+(session.pos===p?' current':'')+(exam?.flags.includes(id)?' flagged':''),`data-pos="${p}" title="${esc(span(q)+' '+listTitle(q))}" aria-label="第 ${p+1} 题"`)
 }).join('')}</div>
 <div class="legend">${(exam?[['filled','已答'],['','未答'],['flagged','标记']]:paper?[['good','正确'],['bad','错误'],['skipped','未答']]:batch()?[['filled','待批改'],['good','正确'],['bad','错误'],['','未答']]:[['good','正确'],['bad','错误'],['','未答']]).map(([s,l])=>`<span><i class="${s}"></i>${l}</span>`).join('')}</div>
 <div class="sheetActions">${batch()?act('checkPractice','统一判分','btn primary block gradeSet',pending().length?'':'disabled'):''}
 ${exam?act('finishExam','结束并交卷','btn primary block'):paper?act('examHome','返回考试结果','btn block'):act('restart',ic('RotateCcw',15)+'重新练习','btn block restartBtn')}</div>
 </section>
 ${!exam&&!paper?`<section class="paper keyTips"><h4>${ic('Keyboard',16)} 快捷键</h4>
 <div><span>${fill?'切换填空':'选择答案'}</span><kbd>${esc(keyNames)}</kbd></div><div><span>提交 / 下一题</span><kbd>Enter</kbd></div><div><span>切换题目</span><kbd>← →</kbd></div></section>`:''}
 </aside>`;
}
function sourceNote(q){
 const source=q.original||q;
 if(source.origin==='个人导入')return '此题来自当前账号的导入题库。';
 return '参考答案及解析根据题意独立编写。';
}
function questionBody(q){
 if(q.lab)return codeQuestion(q,exam||paper,!!paper,session.pos);
 const scope=assumption(q.id,isEnglish);
 const value=getValue(q.id),done=!!isDone(q.id),one=q.type!=='多选题',canSubmit=answered(q,value)||q.discussion;
 const inHistory=session.scope==='attempt',frozen=inHistory||done||answerBusy;
 const chosen=Array.isArray(value)?value:[value];
 const right=q.accept||[q.answer].flat();
 function option(text,i){
    const letter=label(q,i),checked=chosen.includes(letter),state=done&&!q.discussion?(right.includes(letter)?'correct':checked?'incorrect':''):'';
    const nl=q.type==='判断题',title=text;
    return act('opt',`<span class="letter">${nl?ic(i?'X':'Check',20):letter}</span><div class="optContent">${/\n/.test(title)?rich(title):esc(title)}</div>${state?ic(state==='correct'?'CircleCheck':'CircleX',19,'suffix'):checked?ic('Check',18,'suffix'):''}`,'option '+state+(checked?' selected':'')+(one?'':' multi'),`data-ans="${letter}" aria-pressed="${checked}" ${frozen?'disabled':''}`)
 }
 const body=q.type==='填空题'?`<div class="blanks">${q.answer.map((_,i)=>`<label>第 ${i+1} 空<input class="blankField" data-blank="${i}" placeholder="请输入答案" maxlength="1000" value="${esc(value?.[i])}" ${frozen?'disabled':''}></label>`).join('')}</div>`:
 `<div class="options ${q.type==='判断题'?'tf':''}">${q.options.map(option).join('')}</div>`;
 let detail='';
 if(done){
   const verdict=paper?paper.keys[q.id]:session.shown[q.id];
   detail=`<section class="analysis"><div class="row wrap">${verdict?badge(verdict,false,true):'<span class="pill">查看解析 · 未计分</span>'}
    <span>${q.discussion?'常见选法':'参考答案'} <b class="good">${esc(q.accept?.length>1?q.accept.join(' 或 '):labelOf(q,q.answer))}</b></span>
    ${value!=null?`<span>你的答案 <b>${esc(labelOf(q,value))}</b></span>`:''}</div>
    <div class="row why">${ic('Lightbulb',18)}<b>解题解析</b><span class="tag">${esc(q.topic)}</span></div>
    <div class="textNote questionExplanation">${esc(q.explanation||'无')}</div>
    ${q.caution?`<div class="caution">${ic('Info',15)}${q.discussion?'本题选项存在争议，仅作讨论，不计入正确率。':'口径提示 · 作答时注意题设条件和 C 语言版本。'}</div>`:''}
    ${q.id.startsWith('u-')&&!q.explanation?'':`<p class="fine">${sourceNote(q)}</p>`}
    ${A.suite&&!paper?act('related',ic('CodeXml',16)+'关联编程练习','btn small related','data-id="'+q.id+'"'):''}
    </section>`;
 }
 const subButtons=inHistory?act('attemptBack',ic('ChevronLeft',16)+'返回学习记录','btn'):exam?act('flag',ic('Flag',16)+(exam.flags.includes(q.id)?'已标记':'标记此题'),'btn '+(exam.flags.includes(q.id)?'tint':'')):
    paper?'':done?act('redo',ic('RotateCcw',16)+'重做本题','btn'):batch()?'':act('reveal',ic('Lightbulb',16)+'查看解析','btn plain');
 const last=session.pos===session.ids.length-1;
 const navBtns=inHistory?act('openQ','练习本题'+ic('ArrowRight',16),'btn primary','data-id="'+q.id+'"'):`${act('prev',ic('ChevronLeft',16)+'上一题','btn',session.pos?'':'disabled')}
 ${!exam&&!done&&!batch()&&(q.discussion||q.type==='多选题'||q.type==='填空题')?act('answer',q.discussion?'查看讨论':'提交答案','btn primary submitAns',!canSubmit||frozen?'disabled':''):''}
 ${act('next',last?(exam?'交卷':paper?'返回结果':batch()&&pending().length?'统一判分':'练习小结'):'下一题'+ic('ChevronRight',16),'btn '+(done||exam||batch()&&last?'primary':''))}`;
 return `<article id="question" class="paper question">
 <div class="qHead row spread"><div class="row wrap"><span class="qNo">${esc(q.no)}</span><span class="pill">${esc(localLabel(q.type))}</span>${exam||paper||session.examCount?examWeight(paper?.originalCount??session.examCount??session.ids.length):`<span class="fine">${wording.points(q.points)}</span>`}${q.discussion?'<span class="pill amber">讨论题</span>':''}</div>
 <div class="row">${exam?resetTool('exam',q.id):(A.stats[q.id]||A.progress.seen?.includes(q.id)||!paper&&!inHistory&&(done||getValue(q.id)!=null)?resetTool('theory',q.id):'')}${!exam?tool('theoryNote','NotebookPen','题目笔记'):''}${!exam?favBtn(q.id):''}${!exam?tool('source','Info','查看来源'):''}</div></div>
 <div class="qScroll">
 <div class="qStem">${rich(q.stem)}</div>
 ${scope?`<div class="gradingScope"><b>本地作答约定</b> ${esc(scope)}</div>`:''}${body}${detail}
 </div>
 <footer class="answerFoot"><div class="row">${subButtons}</div><div class="row">${navBtns}</div></footer></article>`;
}
function toolbar(q){
 if(session.scope==='attempt')return `<div class="theoryHead historyHead"><div class="row">${tool('attemptBack','ArrowLeft','返回学习记录')}<h2>历史作答</h2><span class="fine">${dateStr(session.ts)}</span></div><span class="fine ellip">${esc(span(q))}</span></div>`;
 if(exam||paper)return `<div class="theoryHead"><div class="row">${tool('examHome','ArrowLeft',paper?'考试结果':'稍后继续')}<h2>${exam?'模拟考试':'考后复盘'}</h2><span class="fine">${session.pos+1} / ${session.ids.length}</span></div>${exam?'<div class="examClock"><span id="autosaved" role="status">'+(examSaving?'正在保存':examSaveError?'保存失败':'已保存')+'</span>'+ic('Timer',19)+'<span id="clock"></span></div>':'<span class="pill">得分 '+paper.score+'</span>'}</div>`;
 const scope=session.scope;
 const controls=`<div class="row practiceTools">${scope==='wrong'?choose('wrongFilter',[[0,'待订正'],[1,'全部错过的题']],+!!session.oldErrors,'错题范围'):''}
 ${choose('grading',[['instant','即时判分'],['set','统一判分']],A.ui.grading||'instant','判分方式','gradingChoice')}
 ${choose('kind',types(),session.type,'选择题型')}
 <div class="seg">${act('ordered',ic('ListChecks',16)+'顺序','segBtn '+(!session.random?'on':''),'title="顺序练习"') }${act('random',ic('Shuffle',15)+'随机','segBtn '+(session.random?'on':''),'title="随机练习"')}</div>
 ${tool('browse','List','题目列表','borderBtn')}</div>`;
 let name=scope==='stars'?'我的收藏':scope==='wrong'?'错题本':localLabel(session.group)||'全部题目';
 return `<div class="theoryHead"><div class="row">${scope==='practice'?tool('side',A.sideClosed?'PanelLeftOpen':'PanelLeftClose','收起或展开题目集'):''}<h2 class="ellip">${esc(name)}</h2><span class="fine currentCount">${q?session.pos+1:0} / ${session.ids.length}</span></div>${controls}</div>`
}
function paint(scrollDetails=false){
 closePaperCode();clearTimeout(autoTimer);
 A.locked=!!exam;
 const q=current(),side=session.scope==='practice'&&!exam&&!paper;
 if(session.scope==='attempt'&&q){
   root.innerHTML=`<div class="theoryApp noside recordReview"><div class="theoryMain">${toolbar(q)}
     <div class="qLayout">${questionBody(q)}</div></div></div>`;
   if(session.archived)$('#question .qStem').insertAdjacentHTML('beforebegin','<p class="gradingScope">这条记录早于上次重置。现在的练习进度不会改变。</p>');
   return;
 }
 const scroll=$('.railBody')?.scrollTop||0;
 const none=`<section class="paper stretch">${empty(session.scope==='stars'?'还没有符合条件的收藏':session.scope==='wrong'?'暂无需要订正的题目':'没有匹配的题目',session.type?'换一种题型，或切换到全部题型。':session.scope==='stars'?'练习时点亮右上角的星标即可收藏题目。':'完成作答后，练习记录会保存在本机。',session.scope==='stars'?'Star':'BookOpen',session.type?act('allKinds','查看全部题型','btn'):act('goStudy','回到练习','btn primary'))}</section>`;
 root.innerHTML=`<div class="theoryApp ${side?'':'noside'}">${side?makeLeft():''}<div class="theoryMain">${toolbar(q)}${q?`<div class="qLayout">${questionBody(q)}${answerSheet()}</div>`:none}</div></div>`;
 if($('.railBody'))$('.railBody').scrollTop=scroll;
 if(scrollDetails&&$('.analysis'))revealAnswer($('.analysis'));
 if(q?.lab&&exam)writePaperCode(q,exam,src=>{
   const was=answered(q,getValue(q.id));
   session.values[q.id]=src;
   if(was!==answered(q,src))updateSheet();
   queueSave(q.id);
 },flushExam);
 if(q&&q.type==='填空题'){
  const fields=$$('.blankField');
  fields.forEach((el,i)=>{
    bindText(el,blankPrefix(q.id)+i);
    el.oninput=()=>{
      const vs=fields.map(input=>input.value);session.values[q.id]=vs;
      if($('.submitAns'))$('.submitAns').disabled=!answered(q,vs);
      if(!exam&&!$('.qHead [data-act=resetProgress]'))$('.qHead [data-act=star]')?.insertAdjacentHTML('beforebegin',resetTool('theory',q.id));
      if(exam){queueSave(q.id);updateSheet()}else{stash();if(batch())updateSheet()}
    };
    el.onkeydown=e=>{
      if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.repeat||e.altKey||e.ctrlKey||e.shiftKey||e.metaKey||modal.open||A.leaving||answerBusy||timeoutWorking||isDone(q.id))return;
      e.preventDefault();
      const missing=fields.slice(i+1).concat(fields.slice(0,i+1)).find(input=>!input.value.trim());
      if(missing){missing.focus();return}
      if(exam||batch())actions.next();
      else actions.answer().catch(catchUI);
    };
  });
 }
 if(exam)tick();
}
function updateSheet(){let panel=$('#sheet');if(panel)panel.outerHTML=answerSheet()}
function go(pos){
 if(answerBusy||!session.ids[pos])return;
 const old=current().id;session.pos=pos;shownAt=Date.now();gridPage=Math.floor(pos/30);
 if(exam)queueSave(old);
 else stash();
 paint();
}
actions.at=el=>{close();go(+el.dataset.pos)};
actions.prev=()=>go(session.pos-1);
actions.next=()=>{
 if(session.pos<session.ids.length-1)return go(session.pos+1);
 if(exam)return actions.finishExam();
 if(paper)return examHome(paper);
 if(batch()&&pending().length)return actions.checkPractice();
 const good=session.ids.filter(id=>activeState(id)==='good').length;
 const bad=session.ids.filter(id=>activeState(id)==='bad').length;
 const next=session.ids.findIndex(id=>!activeState(id));
 dialog('练习小结',`<div class="scoreSummary"><b>${good}</b> 正确　 <b>${bad}</b> 错误　 <b>${session.ids.length-good-bad}</b> 未计分或未答</div><p class="about">按这组题最近一次计分结果统计。</p>
 <div class="dialogFoot">${next>=0?act('at','继续未答','btn','data-pos="'+next+'"'):''}${bad?act('retryWrong','订正错题','btn'):''}${act('restart','重新练习','btn primary')}</div>`)
};
actions.retryWrong=()=>{close();session.ids=session.ids.filter(id=>activeState(id)==='bad');session.pos=0;session.values={};session.peek={};session.shown={};session.fresh=true;gridPage=0;shownAt=Date.now();paint()};
actions.sheetNext=()=>{gridPage++;updateSheet()};
actions.sheetPrev=()=>{gridPage--;updateSheet()};
function selectOption(letter){
 const q=current();if(!q||isDone(q.id)||answerBusy)return;
 const before=$('.qScroll').scrollTop;
 let v=getValue(q.id);
 if(q.type==='多选题'){v=v||[];session.values[q.id]=v.includes(letter)?v.filter(x=>x!==letter):[...v,letter].sort()}
 else session.values[q.id]=letter;
 if(exam)queueSave(q.id);else stash();
 if(!exam&&!batch()&&!q.discussion&&q.type!=='多选题'&&q.type!=='填空题'){
   actions.answer().catch(e=>{if(q===current())paint();catchUI(e)});return;
 }
 paint();$('.qScroll').scrollTop=before;
}
actions.opt=el=>selectOption(el.dataset.ans);
inputs.grading=async el=>{
 if(exam||paper||answerBusy||!['instant','set'].includes(el.value))return;
 const before=A.ui.grading;
 A.ui.grading=el.value;
 try{await savePref('ui',A.ui)}catch(e){A.ui.grading=before;throw e}finally{if(el.isConnected)paint()}
};
actions.checkPractice=()=>{
 if(!batch()||answerBusy)return;
 const n=pending().length;
 if(!n)return;
 dialog('统一判分',`<p class="textNote">本次批改 ${n} 道已作答的题目。未作答和已批改的题目不重复计分。</p>
 <div class="dialogFoot">${act('close','继续答题','btn')}${act('gradeNow','确认判分','btn primary')}</div>`,'smallModal');
};
actions.gradeNow=async el=>{
 if(!batch()||answerBusy||!el.isConnected)return;
 const rows=pending().map(id=>({id,value:getValue(id)}));if(!rows.length)return close();
 answerBusy=true;el.disabled=true;root.inert=true;modal.inert=true;
 try{
   await Promise.all([...A.saving]);
   const r=await api('answer/set',{rows,scope:session.scope});
   updateProgress(r.progress);Object.assign(session.shown,r.results);
   close();stash();paint(true);
   const keys=Object.values(r.results);
   const first=session.ids.findIndex(id=>r.results[id]==='WA');
   dialog('本次练习结果',`<div class="scoreSummary"><b>${keys.filter(v=>v==='AC').length}</b> 正确　 <b>${keys.filter(v=>v==='WA').length}</b> 错误　 <b>${keys.filter(v=>v==='DISCUSSION').length}</b> 讨论题</div>
   <div class="dialogFoot">${first>=0?act('at','查看错题','btn','data-pos="'+first+'"'):''}${act('close','查看解析','btn primary')}</div>`,'smallModal');
 }finally{el.disabled=false;answerBusy=false;root.inert=!!A.closing;modal.inert=false}
};
actions.saveExamCode=async()=>{if(exam){await flushExam();if(exam)toast('作答已保存')}};
actions.answer=async()=>{
 const q=current();if(!q||exam||paper||batch()||isDone(q.id)||answerBusy)return;
 if(q.discussion&&!getValue(q.id))session.values[q.id]='';
 const target=session;
 if(!q.discussion&&!answered(q,getValue(q.id))){toast('请先作答');return}
 const card=$('#question');
 answerBusy=true;
 if(card)card.inert=true;
 try{
  const r=await api('answer',{id:q.id,value:getValue(q.id),ms:Date.now()-shownAt});
  updateProgress(r.progress);target.shown[q.id]=r.pass==null?'DISCUSSION':r.pass?'AC':'WA';
 }finally{answerBusy=false;if(card)card.inert=false}
 if(session!==target||!$('#question'))return;
 stash();paint(true);

};
actions.reveal=()=>{if(exam||paper||batch()||answerBusy)return;if(current().discussion)return actions.answer();session.peek[current().id]=true;stash();paint(true)};
actions.redo=()=>{
 const id=current().id;forgetEdits(blankPrefix(id));
 (session.retry??={})[id]=true;delete session.values[id];delete session.shown[id];delete session.peek[id];shownAt=Date.now();stash();paint();
};
actions.theoryNote=async()=>{
 if(exam||A.locked||!A.user)return;
 const owner=A.user,q=current();
 const {plan}=await api('learn/plan',{qid:q.id});
 if(owner!==A.user||current()!==q||exam||A.locked)return;
 dialog('题目笔记',`<div class="answerNote"><p class="fine">${esc(localLabel(q.group))} · ${esc(q.no)}</p>
   <textarea id="theoryNotes" maxlength="32000" spellcheck="false" aria-label="题目笔记" placeholder="写下你的思路或易错点…"></textarea>
   <div class="dialogFoot"><small id="noteState" role="status">自动保存到当前账号</small>${act('confirmNote','完成','btn primary')}</div></div>`);
 const el=$('#theoryNotes'),message=$('#noteState');
 el.value=plan;bindText(el,'theory-note:'+q.id);
 let generation=0,write=Promise.resolve();
 const save=()=>{
    const value=el.value,version=++generation;
    message.textContent='正在保存…';
    write=write.catch(()=>{}).then(async()=>{
      if(owner!==A.user)throw Error('当前账号已切换。');
      await api('learn/plan',{qid:q.id,plan:value});
      if(version===generation)message.textContent='已保存';
    });
    track(write).catch(e=>{if(message.isConnected)message.textContent=e.message;else catchUI(e)});
 };
 el.addEventListener('input',save);
 actions.confirmNote=async()=>{await write;if(el.isConnected)close()};
 el.focus({preventScroll:true});
};
actions.source=()=>{
 const q=current();dialog('题目来源',`<div class="about"><h3>${esc(q.source)}</h3><p>原题号　${esc(q.no)}　·　原题分值 ${wording.points(q.points)}</p><p>作者　${esc(q.author)}</p><p>${sourceNote(q)}</p><p>复习解析在本地使用，练习记录只写入本机。</p></div><div class="dialogFoot">${sourceLink(q)?act('copySource','复制题集链接','btn','data-id="'+esc(q.id)+'"'):''}${act('close','确定','btn primary')}</div>`)
};
actions.restart=()=>{close();reset(session.group,session.type,session.scope,session.random);session.fresh=true;stash();paint();toast('已重开本轮练习，历史记录保留')};
function regroup(g=session.group,t=session.type,r=session.random){reset(g,t,session.scope,r);stash();paint()}
actions.group=el=>{dismissRail();const g=el.dataset.group;
 if(session.type&&!idsIn(g,session.type,session.scope).length){regroup(g,'');toast('当前题集已显示全部题型');return}
 regroup(g)};
inputs.kind=el=>{
 const type=el.value;
 if(type&&session.group&&!idsIn(session.group,type,session.scope).length){
   regroup('',type);toast('当前题集没有这类题，已切换到全库'+type);return
 }
 regroup(session.group,type)
};
inputs.wrongFilter=el=>{session.oldErrors=!!+el.value;regroup()};
actions.ordered=()=>{if(session.random)regroup(session.group,session.type,false)};
actions.random=()=>regroup(session.group,session.type,true);
actions.allKinds=()=>regroup(session.group,'');
actions.browse=()=>{
 const ids=session.ids;
 dialog('题目列表 · '+wording.questions(ids.length),`<div class="browseTools"><input id="listFilter" placeholder="筛选当前列表…" autocomplete="off"><div class="seg">${['全部','未答','答错','收藏'].map((text,i)=>act('listFilter',text,'segBtn '+(!i?'on':''),'data-flag="'+i+'"')).join('')}</div></div><div id="topics"></div>`,'listModal');
 const f=$('#listFilter');
 f.oninput=()=>{
   const key=f.value.toLowerCase().trim(),which=+$('.browseTools .on').dataset.flag;
   const words=queryParts(key);
   const scores=ids.map((id,i)=>{
    const q=A.byId.get(id);
    if(which===1&&activeState(id)||which===2&&activeState(id)!=='bad'||which===3&&!A.stars.has(id))return 0;
    return matchScore([q.stem,q.topic,q.no,localLabel(q.group),localLabel(q.type),q.original?.stem,q.original?.topic,...q.options].join(' '),words);
   });
   $('#topics').innerHTML=bestMatches(ids.map((_,i)=>i),i=>scores[i]).map(i=>{
    const id=ids[i],q=A.byId.get(id);
    return act('at',stateIcon(id)+`<span><small>${esc(span(q))} · ${esc(localLabel(q.type))} · ${esc(q.topic)}</small><b class="ellip">${esc(listTitle(q))}</b></span>`+(A.stars.has(id)?ic('Star',16,'starred'):'')+ic('ChevronRight',15),'listQ','data-pos="'+i+'"');
   }).join('')||empty('暂无匹配题目','','Search');
 };f.oninput();
};
actions.listFilter=el=>{$$('.browseTools button').forEach(b=>b.classList.toggle('on',b===el));$('#listFilter').oninput()};

function queueSave(qid){
 if(!exam)return Promise.resolve();
 const q=exam,id=q.id,generation=++savedVersion;
 const value=session.values[qid];
 if(value!==undefined)pendingAnswers.set(qid,{id,qid,value:Array.isArray(value)?value.slice():value});
 const pos=session.pos,flags=[...q.flags];
 examSaving=true;if($('#autosaved'))$('#autosaved').textContent='正在保存';
 savedQueue=savedQueue.then(async()=>{
   if(exam!==q||generation!==savedVersion)return;
   // Keep failed and changed responses until SQLite confirms that exact revision.
   const rows=[...pendingAnswers.values()];
   if(!rows.length)rows.push({id});
   try{
     for(const item of rows){
        if(exam!==q)return;
        const payload={...item,pos,flags};
        const r=await api('exam/save',payload,JSON.stringify(payload).length<13000);
        if(exam!==q)return;
        if(r.ended){await afterSubmit(r);return}
        if(pendingAnswers.get(item.qid)===item)pendingAnswers.delete(item.qid);
     }
     examSaveError=null;if(generation===savedVersion)examSaving=false;
     if(generation===savedVersion&&$('#autosaved'))$('#autosaved').textContent='已保存';
   }catch(err){
     if(exam!==q)return;
     examSaveError=err;if(generation===savedVersion)examSaving=false;if(generation===savedVersion&&$('#autosaved'))$('#autosaved').textContent='保存失败';
     if(generation===savedVersion)toast('本次作答保存失败，下一次保存会自动重试。',true);
   }
 });
 return savedQueue;
}
async function flushExam(){
 if(!exam)return;
 await queueSave(current()?.id);
 if(exam&&examSaveError)throw Error('模拟考试作答未保存，请稍后重试。');
}
function tick(){
 if(!exam||!$('#clock'))return;
 const ms=exam.end-Date.now();
 $('#clock').textContent=timeStr(Math.max(0,ms)+999);
 $('.examClock').classList.toggle('soon',ms<60000);
 if(ms<=0&&!timeoutWorking)submitExam(true).catch(catchUI);
}
function summaryPanel(r){
 return `<div class="reportTop"><div><div class="row"><h2>模拟考试结果</h2>${r.timeout?'<span class="pill amber">到时交卷</span>':''}</div><p class="fine">${wording.elapsed(dateStr(r.start),timeStr(r.ended-r.start))}</p></div><div class="scoreNum">${r.score}<small> 分</small></div></div>
 ${resultDetails(r)}
 ${r.originalCount>r.ids.length?'<p class="fine">已删除的题目不再展示，原考试成绩保留。</p>':''}
 <div class="reportGrid">${r.ids.map((id,i)=>{const q=A.byId.get(id);return act('examAt',`<span class="nbtn ${r.keys[id]==='AC'?'good':r.keys[id]==='SKIP'?'skipped':'bad'}">${i+1}</span><strong class="ellip">${esc(listTitle(q))}</strong>${badge(r.keys[id],false,!q.lab)}${ic('ChevronRight',15)}`,'reportRow','data-number="'+i+'" data-exam="'+r.id+'"')}).join('')}</div>`;
}
function examHome(result=null){
 closePaperCode();
 reportId=result?.id||0;
 clearTimeout(autoTimer);exam=null;paper=null;A.locked=false;setNav('exam');
 const historyList=A.exams.length?A.exams.map(v=>act('seeExam',`<div><b>${dateStr(v.start)}</b><small>${wording.examHistory(v.right,v.count,v.skips??0)}</small><small>${timeStr(v.ended-v.start)}</small></div><strong>${v.score} <small>分</small></strong>${ic('ChevronRight',16)}`,'examLink','data-id="'+v.id+'"')).join(''):empty('暂无模考记录','交卷后可按题查看作答和解析。','History');
 const note=`<div class="examNote">${ic('Info',17)}<div>${examNote()}</div></div>`;
 root.innerHTML=`<div class="scrollPage"><div class="wide">
 <div class="pagehead"><div><h1>模拟考试</h1><p>可选理论、编程或混合试卷，交卷后统一评分。</p></div>${result?act('newExamPage',ic('Plus')+'新建模考','btn primary'):''}</div>
 <div class="examGrid"><section class="paper examBox">
 ${result?summaryPanel(result):A.active?`<h2>继续未完成的考试</h2><p class="about">${wording.resume(A.active.ids.length,A.active.ids.filter(id=>answered(A.byId.get(id),A.active.answers[id])).length,dateStr(A.active.end))}</p>${act('resumeExam','继续考试'+ic('ArrowRight'),'btn primary') }`:`
 <div class="row examStartHeading"><div class="emptyIcon">${ic('ClipboardList',24)}</div><div><h2>新建模拟考试</h2><span id="eligible" class="fine"></span></div></div>
 ${setupFields()}
 ${note}<div class="examSubmit"><span id="examSummary" aria-live="polite" class="fine"></span>${act('beginExam',ic('Play',16)+'开始考试','btn primary','id="beginExam"')}</div>`}
 </section><aside class="paper examHistory"><h3>历次考试</h3>${historyList}</aside></div>
 </div></div>`;
 if($('#examCount'))prepareExamPicker();
}
function begin(r,review=false,pos=0){
 reportId=0;close();A.locked=!review;paper=review?r:null;exam=review?null:r;
 if(exam)A.active=exam;setNav('exam');examSaveError=null;examSaving=false;pendingAnswers.clear();
 session={scope:'exam',ids:r.ids,values:r.answers,pos:review?pos:r.pos,shown:{},peek:{}};
 gridPage=Math.floor(session.pos/30);paint(review);
}
actions.beginExam=async el=>{
 if(!refreshExam()||el.disabled)return;
 const picked=collectExam();
 el.disabled=true;
 try{
   const x=await api('exam/start',picked);
   A.ui.examPreset={...picked,groups:picked.groups.length===A.groups.length?null:picked.groups,types:picked.types.length===A.types.length?null:picked.types};
   pref('ui',A.ui);
   if(el.isConnected)begin(x);
 }finally{if(el.isConnected)refreshExam()}
};
actions.resumeExam=async el=>{
 if(!A.active||el.disabled)return;
 el.disabled=true;
 try{
  const r=await api('exam/save',{id:A.active.id});if(!el.isConnected)return;
  if(r.ended)return afterSubmit(r);begin(r);
 }finally{el.disabled=false}
};
actions.flag=()=>{if(!exam)return;const id=current().id;exam.flags=exam.flags.includes(id)?exam.flags.filter(x=>x!==id):[...exam.flags,id];queueSave(id);paint()};
actions.finishExam=()=>{
 if(!exam)return;
 const count=session.ids.filter(id=>answered(A.byId.get(id),getValue(id))).length;
 dialog('确认交卷',`<p class="textNote">${wording.submit(count,session.ids.length,exam.flags.length)}</p>
 <div class="dialogFoot">${act('close','继续答题','btn')}${act('submitExam','确认交卷','btn primary')}</div>`,'smallModal');
};
actions.submitExam=()=>submitExam(false);
async function afterSubmit(r){
 // SQLite has committed the result. A secondary read must not leave a dead paper on screen.
 forgetEdits('paper:'+r.id+':');
 closePaperCode();close();exam=null;A.active=null;A.locked=true;pendingAnswers.clear();
 const inert=root.inert;root.inert=true;
 try{
   await sync();
 }catch{
   const {id,start,ended,score,right,skips}=r;
   A.exams=[{id,start,ended,score,right,skips,count:r.ids.length},...A.exams.filter(e=>e.id!==id)].slice(0,100);
   toast('试卷已判分，统计暂时无法刷新。切换页面后会重试。',true);
 }finally{
   root.inert=!!A.closing||inert;A.locked=false;
 }
 if(A.prefs.pendingResult===r.id||r.timeout)pref('pendingResult',0);
 examHome(r);
}
async function submitExam(timeout){
 if(!exam||timeoutWorking)return;
 timeoutWorking=true;
 const original=exam;
 close();root.inert=true;
 root.insertAdjacentHTML('beforeend','<div id="gradeWait" role="status"><div>'+ic('ClipboardList',22)+' 正在统一判分，请稍候…</div></div>');
 try{
  if(timeout)await savedQueue;else await flushExam();
  if(!exam)return;
  const now=exam;
  const r=await api('exam/finish',{id:now.id,qid:current().id,value:getValue(current().id),pos:session.pos,flags:now.flags});
  if(exam&&r.ended)await afterSubmit(r);
 }finally{timeoutWorking=false;$('#gradeWait')?.remove();root.inert=!!A.closing;if(exam&&exam===original&&$('#autosaved'))$('#autosaved').textContent='保存失败'}
}
actions.newExamPage=()=>examHome();
async function loadReport(id,position=null,button=null){
 if(button)button.disabled=true;
 let r;
 try{r=await api('exam/load',{id})}
 catch(e){
   if(button&&!button.isConnected)return;
   if(!button)examHome();
   toast('暂时无法读取成绩，请在“历次考试”中重试。',true);
   return;
 }finally{if(button)button.disabled=false}
 if(button&&(!button.isConnected||A.leaving))return;
 if(!r.ended)return examHome();
 // A notification is dismissed only after its result is actually available.
 if(A.prefs.pendingResult===r.id)pref('pendingResult',0);
 if(position!=null&&r.ids.length)return begin(r,true,Math.max(0,Math.min(r.ids.length-1,position||0)));
 examHome(r);
}
actions.seeExam=el=>loadReport(+el.dataset.id,null,el);
actions.examAt=el=>loadReport(+el.dataset.exam,+el.dataset.number,el);
actions.examHome=async()=>{
 if(paper)return examHome(paper);
 await flushExam();
 if(!exam)return;
 await sync();if(!A.active&&A.prefs.pendingResult)return loadReport(A.prefs.pendingResult);examHome();
};
actions.attemptBack=()=>A.route?A.route('records','back',session.returnHistory):navigate('records');
actions.reviewQ=async el=>{
 if(A.route)return A.route('attempt',el.dataset.rid);
 const row=await api('detail',{id:el.dataset.rid});
 openAttempt(row);
};
function openAttempt(row){
 close();clearTimeout(autoTimer);exam=null;paper=null;A.locked=false;reportId=0;
 const id=row.qid;
 session={scope:'attempt',ids:[id],pos:0,rid:row.id,ts:row.ts,examCount:row.examCount,archived:!!row.beforeReset,
    shown:row.beforeReset?{}:{[id]:row.verdict},values:row.beforeReset?{}:{[id]:row.answer},peek:{}};
 gridPage=0;setNav('records');paint();
}
function restore(){
 const s=A.prefs.session;
 if(s&&Array.isArray(s.ids)&&s.ids.length&&s.ids.every(id=>A.byId.has(id))&&s.ids[s.pos]&&s.scope==='practice'&&s.shown&&s.peek&&s.values){
  session=s;gridPage=Math.floor(s.pos/30);shownAt=Date.now();
 }else reset(A.groups.find(g=>g.startsWith('第 2'))||'');
}
async function navigate(view){
 if(exam){toast('请先用左上角返回键暂离考试，计时将继续。');return}
 clearTimeout(autoTimer);
 if(session?.scope==='practice'&&A.view==='practice')A.prefs.session=session;
 paper=null;A.locked=false;
 if(view==='exam'){
  await sync();return examHome()
 }
 setNav(view);
 if(view==='records')return history();
 if(view==='stats')return summary();
 if(view==='practice')restore();
 else reset('','',view,false);
 paint();
}
async function jump(id){
 if(exam)return;
 paper=null;setNav('practice');
 reset(A.byId.get(id).group,'','practice',false,id);A.prefs.session=session;stash();paint();
}
function keys(e){
 if(!$('#question')||answerBusy||timeoutWorking||session?.scope==='attempt'||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
 if(e.key==='Enter'){e.preventDefault();if(!exam&&!batch()&&!isDone(current().id))actions.answer().catch(catchUI);else actions.next();return}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(session.pos+(e.key==='ArrowRight'?1:-1));return}
 const q=current(),l=e.key.toUpperCase();if(q.lab||q.type==='填空题')return;
 for(let i=0;i<q.options.length;i++)if(l===label(q,i)||l===String(i+1)){selectOption(label(q,i));break}
}
export async function launch(target='',view='practice',pastWrong=false,record=null){
 reportId=0;
 if(view==='wrong')session={oldErrors:!!pastWrong};
 A.resetCurrent=async(kind,id)=>{
   const q=current(),active=session;
   if(!q||id!==q.id||answerBusy||timeoutWorking)return false;
   if(kind==='exam'){
      if(!exam)return false;
      const before=session.values[id];
      session.values[id]=q.type==='填空题'||q.type==='多选题'?[]:'';
      try{await flushExam()}
      catch(e){
        // Keep the answer visible if the clear could not be persisted. Retry the old value on the next save.
        if(session===active&&exam){session.values[id]=before;pendingAnswers.delete(id);queueSave(id)}
        throw e;
      }
      if(session!==active||!exam)return false;
      forgetEdits(blankPrefix(id));paint();return true;
   }
   if(kind!=='theory'||exam)return false;
   clearTimeout(autoTimer);
   const r=await api('progress/reset',{id});
   updateProgress(r.progress);
   for(const s of [A.prefs.session,paper?null:session]){
     if(s)for(const key of ['shown','peek','values','retry'])if(s[key])delete s[key][id];
   }
   if(active!==session)return false;
   forgetEdits(blankPrefix(id));
   if(session.scope==='attempt')session.archived=true;
   if(!paper)shownAt=Date.now();
   paint();return true;
 };
 A.languageState=()=>{
    if(answerBusy||timeoutWorking)throw Error('请先完成当前保存或评测。');
    if(session?.scope==='attempt'&&A.view==='records')return {view:'attempt',id:session.rid,history:session.returnHistory};
    const reviewing=['stars','wrong'].includes(A.view)&&!!session;
    return {view:reviewing?(A.view==='wrong'?'retry':'theoryStars'):(A.view==='practice'?'theory':A.view),
       exam:$('#examCount')?collectExam():null,reviewSet:reviewing?session:null,paper:paper?.id,
       report:reportId,paused:A.view==='exam'&&!exam&&!paper&&!reportId,pos:session?.pos};
  };
 A.teardown=async prepare=>{
  if(answerBusy){toast('正在保存作答，请稍后');return false}
  clearTimeout(autoTimer);await A.flush();await prepare?.();closePaperCode();exam=null;paper=null;A.locked=false;return true
 };
 A.flush=async()=>{
   if(exam)await flushExam();
   else if(A.view==='practice'&&!paper&&session?.scope==='practice')await savePref('session',session);
 };
 A.accountTask=()=>answerBusy||timeoutWorking;
 A.onUI=configurePaper;A.keys=keys;A.navigate=navigate;A.jump=jump;
 A.openGroup=g=>{if(exam)return;paper=null;setNav('practice');reset(g);A.prefs.session=session;stash();paint()};
 A.onSide=()=>{const button=$('.theoryHead [data-act=side]');if(button)button.innerHTML=ic(A.sideClosed?'PanelLeftOpen':'PanelLeftClose',18)};
 A.onStar=()=>{if(session?.scope==='stars'&&$('#question'))regroup()};
 if(!clockInstalled){setInterval(tick,500);clockInstalled=true}
 if(view==='attempt'&&record){
   openAttempt(record);
   session.returnHistory=A.returnState?.history||historyCursor();
   return;
 }
 const prior=A.returnState?.reviewSet;
 if(prior&&['wrong','stars'].includes(view)&&prior.scope===view&&Array.isArray(prior.ids)&&prior.ids.every(id=>A.byId.has(id))&&prior.ids[prior.pos]){
   session=prior;exam=null;paper=null;gridPage=Math.floor(session.pos/30);shownAt=Date.now();
   setNav(view);paint();return;
 }
 if(view==='exam'&&A.returnState){
   const {paper:reviewId,report,paused,pos}=A.returnState;
   const selected=reviewId||report;
   if(selected&&A.exams.some(x=>x.id===selected))return loadReport(selected,reviewId?pos||0:null);
   if(A.active&&paused)return examHome();
   if(A.active&&!paused&&!selected)return begin(A.active);
 }
 if(A.active&&(!A.suite||view==='exam'))return examHome();
 if(A.prefs.pendingResult&&(!A.suite||view==='exam'))return loadReport(A.prefs.pendingResult);
 if(target)return jump(target);
 if(view==='exam')return examHome();
 return navigate(view);
}

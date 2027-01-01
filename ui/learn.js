import {policy,judgeText} from './judge-view.mjs';
import {matchScore,queryParts} from './study-tools.js';
import {bindText,editTools} from './editing.js';
import {english as enUI} from './locale.mjs';
import {isTest,setName,setTitle,setRows,sourceNumber,sourceMatch,fromSet} from './collections.mjs';
import {label as localLabel} from './locale.mjs';
import {traceSummary,chooseStep,openTrace} from './walkthrough.js';
import {A,resetTool,$,$$,root,ic,act,esc,tool,actions,api,toast,bar,highlight,copyText,dialog,close,catchUI,stateIcon,empty} from './ui.js';
import {curriculum,unitByKey} from '../engine/course-data.mjs';
import {lessons as coaching} from './lessons.mjs';
import {plans} from './course-paths.mjs';
import {benchHTML,mountBench,ioPair} from './workbook.js';

const {chapters,lessons}=curriculum;
const byGroup=chapters.map((_,i)=>lessons.filter(u=>u.group===i+1));
const pad=i=>String(i).padStart(2,'0');
const inline=s=>esc(s).replace(/【([^】]+)】/g,'<code>$1</code>');
const labs=[
 ['编程环境','先照着规范写出一行，再练习换行、空格和图形。','能不看示例写出 main 的完整框架，准确输出一幅小图。'],
 ['简单程序','确认读几项、存什么类型、按什么顺序计算。先手算一组再决定输出格式。','能解释何处需要浮点数，分段边界属于哪一边，循环执行多少次。'],
 ['分支结构','在纸上把所有输入划分为互斥区间，分别为每个临界值和两侧取样。','能从条件表写出完整分支，不遗漏零、等号和非法范围。'],
 ['循环结构','写出初值、循环条件、每轮操作和更新。用最小数据手动执行两轮。','能说明每一轮的变量含义，写出停止条件，用极端值检验。'],
 ['函数设计','圈出入口函数或题面要求的函数名、返回类型和参数。先做一个可独立检查的小功能。','能区分传参、返回和输出，写出与调用者兼容的函数。'],
 ['数组','先画一排方格，标明容量、有效元素个数和最后一个合法下标。','能自行拆解查找、插入、排序、矩阵运算与字符串处理。'],
 ['指针与数组','画出每个地址指向的对象，区分修改局部指针和修改所指内容。','能按接口返回多个量，在数组范围内移动，并正确处理字符串结尾。'],
 ['结构体','把同一对象的字段画成一行。先写一条记录的处理，再考虑一组数据和并列情况。','能定义记录，完成读入、计算、筛选，保持每项数据与姓名对应。'],
 ['指针与函数','递归题写明最小情形、规模变化与返回顺序。字符串题标出地址归属和有效期。','能手动展开小规模调用，检查返回过程，避免返回局部自动数组的地址。'],
 ['分支','把证书阈值标在数轴上，再区分输入长度和被统计的字符。','能让每个分数或字符只落入一个类别。'],
 ['循环','把下三角口诀表拆成行号、列号和乘积字段。','能控制每行的项数和乘积的左对齐宽度。'],
 ['函数','从函数原型和裁判入手，区分形参、返回值和打印责任。','能用整数除法处理负数、零和 int 的最小值。'],
 ['数组','先保留整行输入，再考虑对称位置、排序和字符映射。','能处理含空格的回文、ASCII 排序和给定步长的循环移位。'],
 ['综合','把数字金字塔拆成两段循环，再练习按倒序筛选素数。','能从样例推回边界、循环方向和输出列宽。']
];
const groupTitle=i=>setTitle(i,enUI,labs[i-1]?.[0]);
const routes=new Map();
for(const u of lessons)for(const id of u.targets){
 if(!routes.has(id))routes.set(id,[]);
 routes.get(id).push(u);
}
const keywords=new Map(lessons.map(u=>[u.key,[u.title,u.searchTerms,chapters[u.group-1][0],u.goal,u.task,u.body.flat().join(' '),u.example].join(' ').toLowerCase()]));
const localId=u=>u.group+'.'+(byGroup[u.group-1].indexOf(u)+1);
const labLabel=q=>sourceNumber(q,enUI);
let W;
const done=id=>!!(W.stats.get(id)?.quiz&&W.stats.get(id)?.passed);
const complete=()=>lessons.filter(u=>done(u.key)).length;
const progressItem=u=>done(u.key)?ic('CircleCheck',15,'good'):W.stats.get(u.key)?.bookmark?ic('Bookmark',15,'accent'):ic(W.stats.has(u.key)&&!W.stats.get(u.key)?.cleared?'BookOpen':'CircleDashed',15);
const pick=(id,content,cls='',attrs='')=>act('courseLesson',content,cls,`data-key="${id}" ${attrs}`);
const labPick=(q,content,cls='',source=q)=>act('courseProblem',content,cls,`data-id="${q.id}" data-origin="${source.lab}" title="${esc(labLabel(source)+' '+q.title)}"`);
const courseTab=(id,t,cls='btn')=>act('courseTab',t,cls,`data-tab="${id}"`);
function saved(text){
 for(const el of $$('#learnSave,#saveInRail')){el.textContent=text;el.classList.toggle('bad',text==='保存失败')}
}
function change(){
 const w=W;
 if(!w)return;
 ++w.rev;clearTimeout(w.timer);saved('待保存');
 w.timer=setTimeout(()=>flush(w).catch(catchUI),320);
}
async function flush(w=W,exit=false){
 if(!w)return;
 clearTimeout(w.timer);
 if(w.writing){await w.writing;if(w.rev!==w.saved)return flush(w,exit);return}
 if(w.rev===w.saved)return;
 const rev=w.rev,plan=w.plan;
 const send=async()=>{
   if(plan){
     const {qid,text,game}=plan;
     const order=game&&(game.selected.length||game.show)
       ?{order:game.order,selected:game.selected,checked:!!game.feedback,show:!!game.show}:null;
     await api('learn/plan',{qid,plan:text,order},exit);
     text?w.notes.add(qid):w.notes.delete(qid);
     if(W===w&&w.plan?.qid===qid&&w.side==='map')rail();
   }else await api('learn/save',{id:w.u.key,draft:w.d,exampleUnchanged:w.d.demo===w.u.example},exit);
   w.saved=rev;
   if(W===w&&w.rev===rev)saved('已保存');
 };
 w.writing=send();
 try{await w.writing}
 catch(e){if(W===w)saved('保存失败');throw e}
 finally{w.writing=null}
 if(w.rev!==w.saved)return flush(w,exit);
}
async function switchTo(fn){
 const w=W;
 if(!w||w.moving)return;
 if(w.editor?.busy){toast('请先等待本次运行结束，或点“停止”。');return}
 w.moving=true;
 const area=$('#courseContent');if(area)area.inert=true;
 try{await flush();await w.marking;if(W===w)await fn()}
 finally{w.moving=false;if(area)area.inert=false}
}
function restore(data){
 const u=unitByKey.get(data.id);
 const d={tab:'read',plan:'',demo:u.example,code:'',demoIn:u.demo.input,input:u.cases[0].input,step:0,...data.draft};
 if(u.alternateExample&&d.demo===u.alternateExample)d.demo=u.example;
 if(!Number.isInteger(d.step)||d.step<0||d.step>=u.walk.length)d.step=0;
 Object.assign(W,{u,d,judgePlan:data.judgePlan,stats:new Map(data.progress.map(z=>[z.lesson,z])),notes:new Set(data.plans),steps:0,plan:null,rev:0,saved:0});
}
function update(r){
 if(!r||!W)return;
 const was=done(r.lesson);
 W.stats.set(r.lesson,r);drawSummary();rail();
 const el=$('#lessonDecor');if(el)el.innerHTML=decoration();
 const quiz=$('#courseQuiz');if(quiz)quiz.innerHTML=quizHTML();
 const msg=$('.learnBottom .fine');
 if(msg)msg.textContent=done(r.lesson)?'本课已完成':r.passed?'编程自测已通过，继续完成知识检查。':r.quiz?'知识检查已答对，继续编写独立练习。':'知识检查与编程自测均通过后计为完成。';
 const tab=$('.courseTab[data-tab=work]');
 if(tab&&r.passed&&!$('.good',tab))tab.insertAdjacentHTML('beforeend',ic('Check',14,'good'));
 if(!was&&done(r.lesson))toast('知识检查和编程自测都已通过，本课完成。');
}
function drawSummary(){
 const n=complete(),el=$('#learnProgress');
 el.innerHTML=`<div class="row spread"><strong>基础学习</strong><span title="答对知识检查并通过编程自测，计为完成一课">${n} / ${lessons.length} 课完成</span>${tool('courseDrawer','X','关闭目录','courseDismiss')}</div>${bar(n,lessons.length)}`;
}
function rail(scroll=false){
 const list=$('#courseList');if(!list||!W)return;
 const prev=list.scrollTop,course=W.side==='book',term=W.term.trim().toLowerCase(),filter=queryParts(term);
 let threshold=1;
 const groups=course?chapters:labs;
 const groupMatches=groups.map((g,i)=>{
   const all=course?byGroup[i]:W.bySet[i];
   const ranked=all.map(x=>{
     if(course&&W.only&&!W.stats.get(x.key)?.bookmark)return 0;
     if(!term)return 1;
     if(course)return matchScore(keywords.get(x.key)+' '+localId(x),filter);
     const match=sourceMatch(x,filter,enUI);
     if(match)return match.lab===i+1?90:0;
     if(x.lab!==i+1)return 0;
     return matchScore([labLabel(x),g[0],x.topic,x.title,localLabel(x.type),x.task,x.original?.title,x.original?.topic].join(' '),filter);
   });
   if(ranked.some(n=>n>=60))threshold=60;
   return {all,ranked};
 });
 const renderGroup=(g,i)=>{
   const {all,ranked}=groupMatches[i];
   const items=all.filter((_,j)=>ranked[j]>=threshold);
   if(!items.length)return '';
   const open=term||(course&&W.only)||W.groups[W.side].has(i+1);
   const passed=all.filter(x=>course?done(x.key):A.stats[x.id]?.ok).length;
   const name=`<span class="railNum">${course?pad(i+1):setName(i+1,enUI)}</span><b>${esc(g[0])}</b><small>${term||course&&W.only?items.length:passed+'/'+all.length}</small>${ic(open?'ChevronDown':'ChevronRight',14)}`;
   const mapItem=x=>{
     const source=fromSet(x,i+1),shared=source!==x;
     const active=W.plan?.qid===x.id&&W.plan.origin===i+1;
     return labPick(x,stateIcon(x.id)+`<span>${esc(source.no+' '+x.title)}${shared?' · '+esc(setName(x.lab,enUI)):''}</span>`+
       (W.notes.has(x.id)?ic('NotebookPen',13):''),'learnItem '+(active?'active':''),source);
   };
   const rows=!open?'':items.map(x=>course?
     pick(x.key,progressItem(x)+`<span>${esc(x.title)}</span>`+(W.stats.get(x.key)?.bookmark&&done(x.key)?ic('Bookmark',13,'accent'):''),
       'learnItem '+(!W.plan&&W.u===x?'active':''),`title="${esc(x.title)}" ${!W.plan&&W.u===x?'aria-current="page"':''}`):
     mapItem(x)).join('');
   return `<div class="learnGroup">${act('courseGroup',name,'learnGroupName '+(course?'':'labSide'),`data-group="${i+1}" title="${esc(g[0])}" aria-expanded="${!!open}"`)}${rows}</div>`;
 };
 list.innerHTML=(course?chapters:labs).map(renderGroup).join('')||empty(course&&W.only?'没有匹配的书签':'没有匹配内容',course&&W.only?'可在课程标题旁添加书签。':'换个关键词再试。',W.only?'Bookmark':'Search');
 list.scrollTop=prev;
 if(scroll){
    const active=$('.learnItem.active',list);
    if(active){
      const b=active.getBoundingClientRect(),a=list.getBoundingClientRect();
      if(b.top<a.top||b.bottom>a.bottom)list.scrollTop+=b.top-a.top-a.height*.34;
    }
 }
}
function sideHead(){
 const course=W.side==='book';
 $('#courseFinder').innerHTML=`<div class="courseSegment">${[['book','课程目录'],['map','实验与测试']].map(([key,name])=>act('courseSide',name,W.side===key?'active':'',`data-side="${key}" aria-pressed="${W.side===key}"`)).join('')}</div>
  <div class="row"><label class="courseSearch">${ic('Search',15)}<input id="courseFilter" type="search" value="${esc(W.term)}" placeholder="${course?'搜索知识点或代码':'搜索编程题'}" aria-label="搜索${course?'课程':'编程题'}"></label>
  ${course?tool('courseOnly','Bookmark',W.only?'显示全部课程':'只看书签',W.only?'courseMarked':'',`aria-pressed="${W.only}"`):''}</div>`;
 const f=$('#courseFilter');
 f.oninput=()=>{W.term=f.value;rail();$('#courseList').scrollTop=0};
 f.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#courseList .learnItem')?.click()};
 rail(true);
}
function decoration(){
 const mark=!!W.stats.get(W.u.key)?.bookmark;
 const progress=W.stats.get(W.u.key);
 return (done(W.u.key)?`<span class="good">${ic('CircleCheck',15)} 已完成</span>`:'')+
 (progress?.cleared?'<span class="fine resetState">未完成</span>':'')+
 resetTool('lesson',W.u.key)+
 tool('courseBookmark','Bookmark',mark?'移除本课书签':'添加本课书签',mark?'courseMarked':'',`aria-pressed="${mark}"`);
}
function quizHTML(){
 const {u}=W,q=u.quiz,chosen=W.stats.get(u.key)?.choice,hit=chosen===q.answer;
 return `<div class="row spread"><h3>${ic('CircleHelp',18)} 知识检查</h3><span class="fine">${W.stats.get(u.key)?.quiz?'已答对过':'单选'}</span></div><p>${inline(q.prompt)}</p>
  <div class="quizAnswers">${q.options.map((s,i)=>act('courseQuiz',`<b>${String.fromCharCode(65+i)}</b><span>${inline(s)}</span>${chosen===i?ic(hit?'CircleCheck':'CircleX'):''}`,
   'quizPick '+(chosen===i?(hit?'right':'wrong'):''),`data-choice="${i}" aria-pressed="${chosen===i}"`)).join('')}</div>
  ${chosen!=null?`<p class="quizReply ${hit?'yes':'no'}" role="status"><strong>${hit?'答对了。':'再想一想。'}</strong>${inline(q.why)}</p>`:''}`;
}
function notes(text,lab=false){
 return `<div class="coursePlan"><div class="row spread wrap"><label for="lessonPlan"><strong>${ic('NotebookPen',16)} 我的构思</strong></label>${act('saveLessonNote',ic('Save',15)+'保存','btn small')}</div>
   <div class="textPad planPad"><textarea id="lessonPlan" rows="${lab?7:5}" maxlength="4000" placeholder="输入和输出是什么？&#10;要保存哪些量，初值是什么？&#10;每步如何更新，什么时候结束？&#10;用什么反例检查？">${esc(text)}</textarea>
   <div class="row padFooter">${editTools('lessonPlan')}<small id="noteLength"></small></div></div>
   <small>用自己的话写步骤，笔记仅保存在本机当前账号。</small></div>`;
}
function practice(){
 const {u,d}=W;
 return `<div class="studyColumns"><div class="coursePaper">
  <section class="studyChunk" id="courseQuiz">${quizHTML()}</section>
  <section class="studyChunk"><div class="row spread wrap"><h3>${ic('CodeXml')} 独立编程</h3><span class="pill">${u.driver?'只提交函数':'完整程序'}</span></div>
   <p>${inline(u.task)}</p>
   ${W.judgePlan?.added?`<div class="judgeNote">${ic('ShieldCheck',16)}<span><b>${esc(judgeText.points(W.judgePlan.added))}</b> ${esc(policy(W.judgePlan)||judgeText.description)}</span></div>`:''}
   ${u.driver?highlight(u.prototype)+'<details class="helpFold"><summary>查看配套裁判 · 已提供 main</summary>'+highlight(u.driver,true)+'</details>':''}
   <div class="row spread wrap caseTitle"><h4>本地自测样例</h4><span class="fine">教程自编</span></div>
   ${ioPair(u.cases[0])}
   <details class="helpFold"><summary>查看全部 ${u.cases.length} 组输入与期望</summary>${u.cases.map((x,i)=>`<div class="row spread"><strong>第 ${i+1} 组</strong>${act('courseCase','用此输入','link',`data-index="${i}"`)}</div>${ioPair(x)}`).join('')}</details>
   ${notes(d.plan)}
  </section>
  <section class="studyChunk"><h3>${ic('Lightbulb')} 需要一点帮助？</h3>
    ${u.steps.map((text,i)=>`<details class="helpFold"><summary>提示 ${i+1} · ${i?'如何落到代码':'从哪里入手'}</summary><p>${inline(text)}</p></details>`).join('')}
    <details class="helpFold" id="courseAnswer"><summary>核对参考写法</summary>
    <p class="fine">先独立写一次。比较自己的思路与参考写法，再收起参考重写。</p>
    <div class="refCode"></div></details>
   </section>
  </div>
  <div class="studyStation">${benchHTML(u,d,W.judgePlan)}
   <p class="benchNote">${ic('Info',14)}<span>知识检查答对且编程自测通过即完成本课。自测只检查输出，不计入实验成绩或错题本。Ctrl + Shift + Enter 提交。</span></p>
  </div></div>`;
}
function article(){
 const {u,d}=W;
 return `<div class="studyColumns">
  <div class="coursePaper">
   <div class="studyChunk articleText">${u.body.map(([title,t],i)=>`<section><h3><i>${i+1}</i>${inline(title)}</h3><p>${inline(t)}</p></section>`).join('')}</div>
   <section class="studyChunk traceBlock" id="courseTrace">${traceSummary(u,d.step)}</section>
  </div>
  <div class="studyStation">${benchHTML(u,d,W.judgePlan)}
    <p class="benchNote">${ic('PenLine',15)}<span>可以直接改代码或输入。修改会自动保存，点击编辑器右上角的恢复按钮可回到初始示例。</span></p>
    <div class="row spread demoEnd">${act('courseTraceJump',ic('Layers',15)+'手算推演'+ic('Expand',14),'btn small plain','aria-haspopup="dialog" title="对照代码，逐步推算示例结果"') }${courseTab('work','去独立练习'+ic('ArrowRight',15),'btn tint small')}</div>
  </div>
 </div>`;
}
function experimentList(){
 const {u,all}=W;
 const qs=u.targets.map(id=>A.byId.get(id)).filter(Boolean).sort((a,b)=>all.indexOf(a)-all.indexOf(b));
 const count=qs.filter(q=>A.stats[q.id]?.ok).length;
 return `<section class="coursePaper studyChunk courseTargets">
   <div class="row spread wrap"><h3>${ic('Target',18)} 本课对应的编程题</h3><span class="fine">${count} / ${qs.length} 题通过</span></div>
   <p class="fine">${qs.length?'先做构思，想清楚输入、步骤和反例，再到编程练习从头实现。':'这是一节拓展课。可先完成独立练习，或从下方的实验和测试里选择一道题。'}</p>
   ${qs.map(q=>labPick(q,`${stateIcon(q.id)}<div><small>${labLabel(q)} · ${esc(localLabel(q.type))}</small><b>${esc(q.title)}</b></div><span class="fine">${esc(q.topic)}</span>${ic('ChevronRight',16)}`,'targetRow')).join('')}
  </section>
  <div class="row spread wrap allLabs"><h3>实验与测试</h3><span class="fine">${all.length} 道不同的编程题</span></div>
  <div class="labCards">${labs.map(([title,goal],i)=>{
     const tasks=W.bySet[i],pass=tasks.filter(q=>A.stats[q.id]?.ok).length;
     return act('courseLab',`<div class="row spread"><b>${esc(groupTitle(i+1))}</b>${ic('ChevronRight',16)}</div><p>${goal}</p><div class="row">${bar(pass,tasks.length)}<span>${pass} / ${tasks.length}</span></div>`,'labCard',`data-lab="${i+1}"`);
   }).join('')}</div>`;
}
function labDirectory(num){
 const total=W.bySet[num-1],qs=total.filter(q=>q.lab===num),g=labs[num-1];
 const shared=isTest(num)?setRows(W.all,num).filter(r=>r.question.lab!==num):[];
 const connections=shared.length?`<section class="coursePaper studyChunk courseTargets sharedReview"><h3>${ic('GitBranch')} 本组已在实验中收录的题目</h3>
   <p class="fine">以下题目沿用实验的构思和进度，题号按本组原页标注。</p>
   ${shared.map(({question:q,source})=>labPick(q,`${stateIcon(q.id)}<div><small>${source.no} · ${labLabel(q)}</small><b>${esc(q.title)}</b></div>${ic('ChevronRight',16)}`,'targetRow',source)).join('')}</section>`:'';
 return `<div class="row spread wrap">${act('courseBack',ic('ArrowLeft',15)+'返回当前课程','link')}<span class="fine">${total.filter(q=>A.stats[q.id]?.ok).length} / ${total.length} 题通过</span></div>
 <header class="learnHero"><h1>${esc(groupTitle(num))}</h1><p>${g[1]}</p></header>
 <section class="coursePaper studyChunk courseTargets"><h3>${ic('Target')} 练习目标</h3><p>${g[2]}</p>
 ${qs.map(q=>labPick(q,`${stateIcon(q.id)}<div><small>${esc(q.no+' · '+localLabel(q.type))}</small><b>${esc(q.title)}</b></div><span class="fine">${esc(q.topic)}</span>${ic('ChevronRight',16)}`,'targetRow')).join('')}</section>${connections}`;
}
function linkedUnits(q){
 const core=routes.get(q.id)||[];
 const other=[];
 if(q.prototype)other.push('contract');
 if(q.lab===1)other.push('first');
 if(q.lab===2||q.lab===3)other.push('design');
 if(q.lab===4)other.push('count');
 if(q.lab===7)other.push('address');
 if(q.lab===8)other.push('records');
 if(q.lab===9&&+q.no.slice(2)<=5)other.push('basecase');
 const path=[...new Set([...other.map(k=>unitByKey.get(k)),...core])];
 return path.map(u=>pick(u.key,`${progressItem(u)}<span><small>${core.includes(u)?'对应课程':'建议先学'} · ${localId(u)}</small><b>${esc(u.title)}</b></span>${ic('ChevronRight',15)}`,'targetRow','data-from="'+q.id+'"')).join('');
}
function scrambled(arr){
 const seq=arr.map((_,i)=>i);
 for(let i=seq.length-1;i>0;--i){
    const k=Math.floor(Math.random()*(i+1));[seq[i],seq[k]]=[seq[k],seq[i]];
 }
 if(seq.every((v,i)=>i===v))seq.push(seq.shift());
 return seq;
}
function playOrder(){
 const p=W.plan,steps=plans.get(p.qid);
 const state=p.game??={order:scrambled(steps),selected:[],feedback:'',show:false};
 const {order,selected,feedback,show}=state,full=selected.length===steps.length;
 const ready=full&&selected.every((x,i)=>x===i);
 const tell=show?steps.map((_,i)=>i):selected;
 return `<div class="row spread wrap"><h3>${ic('ListChecks')} 先做哪一步？</h3><span class="fine">${show?'查看思路':selected.length+' / '+steps.length}</span></div>
 <p class="fine">试着按先后顺序选取步骤。这里练习一种写法，其他正确思路也可以。练习不计分。</p>
 <div class="orderChosen">${tell.map((v,i)=>`<div><b>${i+1}</b><p>${esc(steps[v])}</p></div>`).join('')}</div>
 ${!show&&!full?`<div class="orderPool">${order.filter(i=>!selected.includes(i)).map(i=>act('courseOrder',esc(steps[i]),'orderOption','data-idx="'+i+'"')).join('')}</div>`:''}
 <div class="orderMessage" role="status">${feedback?`<p class="${ready?'passNote':'benchTip'}">${esc(feedback)}</p>`:''}</div>
 <div class="row wrap spread orderTools">
  ${show||feedback?act('courseOrderReset',ic('Shuffle',15)+'重新练习','btn small'):''}
  ${show?'':act('courseOrderUndo',ic('Undo2',14)+'撤回','btn small plain',!selected.length?'disabled':'')}
  ${!full&&!show||feedback&&!ready?act('courseOrderShow','看完整顺序','link'):''}
  ${full&&!show&&!feedback?act('courseOrderCheck','核对顺序','btn small primary'):''}
 </div>`;
}
function setOrder(fn){
 if(!W?.plan||!$('#orderBoard'))return;
 const p=W.plan;
 fn(p.game);change();
 const board=$('#orderBoard');board.innerHTML=playOrder();
 if(p.game?.feedback)$('#orderBoard .orderMessage').scrollIntoView({block:'nearest'});
 else if(!p.game?.selected.length||p.game?.show)slide('#orderBoard');
}
function checkOrder(s){
 const first=s.selected.findIndex((v,i)=>i!==v);
 s.feedback=first<0?'顺序与这套思路一致。收起步骤，试着用自己的话在“我的构思”里重写，再去编程。':
 '第 '+(first+1)+' 步开始与示范顺序不同。检查这一步要用的值和前提是否已经就绪，以及是否有应当先判断的边界。';
}

function problem(){
 const {qid,text}=W.plan,q=A.byId.get(qid),guide=coaching.get(qid);
 const src=fromSet(q,W.plan.origin)||q;
 const codeLink='data-id="'+qid+'" data-origin="'+src.lab+'"';
 return `<div class="row spread wrap"><div class="row">${act('courseLab',ic('ArrowLeft',15)+setName(src.lab,enUI)+' 目录','link','data-lab="'+src.lab+'"')}${act('courseBack','返回课程','link')}</div>
   ${act('openQ','进入编程练习'+ic('ArrowUpRight',16),'btn primary',codeLink)}</div>
  <header class="learnHero"><div class="lessonLabel">${ic('Target',16)} ${esc(groupTitle(src.lab))} <span>${esc(localLabel(q.type))} · ${esc(q.topic)}</span></div><h1>${esc(src.no+' '+q.title)}</h1><p>${esc(q.task)}</p></header>
  <div class="studyColumns planCols">
    <div class="coursePaper"><section class="studyChunk"><h3>先读题</h3>
       ${q.tableExample?'<pre class="coursePre">'+esc(q.tableExample)+'</pre>':''}${q.prototype?highlight(q.prototype):''}
       <h4>输入</h4><p>${esc(q.input)}</p><h4>输出</h4><p>${esc(q.output)}</p>
       ${q.samples?.[0]?ioPair(q.samples[0]):''}</section>
     <section class="studyChunk"><details class="orderPlay"><summary>动手练习 · 排列解题步骤</summary><div id="orderBoard">${playOrder()}</div></details></section>
     <section class="studyChunk planHelp"><h3>${ic('Lightbulb')} 分步构思</h3><p>${esc(guide.ask)}</p>
     ${[['从哪里下手',guide.start],['用什么方法',guide.method],['在纸上走一遍',guide.trace],['怎样检查',guide.probe]].map(([h,t],i)=>`<details class="helpFold"><summary>${i+1} · ${h}</summary><p>${esc(t)}</p></details>`).join('')}</section>
    </div>
    <div class="coursePaper"><section class="studyChunk"><h3>${ic('BookOpenText')} 相关课程</h3>${linkedUnits(q)}</section>
    <section class="studyChunk">${notes(text,true)}${act('openQ','去写这道题'+ic('ArrowRight',16),'btn primary block',codeLink)}</section></div>
  </div>`;
}
function lessonPage(){
 const {u,d,from}=W,i=lessons.indexOf(u),prev=lessons[i-1],next=lessons[i+1],r=W.stats.get(u.key)||{};
 const linked=A.byId.get(from),linkedSource=linked&&(fromSet(linked,W.fromOrigin)||linked);
 const nextBtn=next?pick(next.key,'下一课'+ic('ChevronRight',14),'btn small','title="'+esc(next.title)+'"'):courseTab('labs','查看练习路线','btn small');
 return `<div class="row spread lessonActions">
   <div class="lessonLabel">${ic('GraduationCap',18)} 第 ${pad(u.group)} 章 · ${chapters[u.group-1][0]} <span>第 ${byGroup[u.group-1].indexOf(u)+1} / ${byGroup[u.group-1].length} 课</span></div>
   <div class="row"><div class="row" id="lessonDecor">${decoration()}</div>
    ${prev?pick(prev.key,ic('ChevronLeft',14)+'上一课','btn small plain','title="'+esc(prev.title)+'"'):''}${nextBtn}</div></div>
  <header class="learnHero"><h1>${esc(u.title)}</h1><p>${inline(u.goal)}</p></header>
  ${linked?labPick(linked,ic('ArrowLeft',15)+'<span class="ellip">回到 '+esc(labLabel(linkedSource)+' '+linked.title)+' 的构思</span>','link recall',linkedSource):''}
  <div class="courseTabs">${[['read','BookOpenText','讲解与示例'],['work','PenLine','独立练习'],['labs','Target','对应练习']].map(([k,icon,t])=>
    act('courseTab',ic(icon,16)+t+(k==='labs'&&u.targets.length?'<i>'+u.targets.length+'</i>':k==='work'&&r.passed?ic('Check',14,'good'):''),
    'courseTab '+(d.tab===k?'on':''),`data-tab="${k}" aria-pressed="${d.tab===k}"`)).join('')}
    ${d.tab!=='labs'?act('courseEditJump',ic('SquareTerminal',16)+(d.tab==='work'?'写代码':'试运行'),'link justNarrow'):''}
  </div>
  ${d.tab==='read'?article():d.tab==='work'?practice():experimentList()}
  <div class="row spread wrap learnBottom"><span class="fine">${done(u.key)?'本课已完成':r.passed?'编程自测已通过，继续完成知识检查。':r.quiz?'知识检查已答对，继续编写独立练习。':'知识检查与编程自测均通过后计为完成。'}</span>
  <div class="row wrap">${d.tab==='read'?courseTab('work','独立练习'+ic('ArrowRight',15),'btn primary'):courseTab('read',ic('BookOpenText',15)+'返回讲解','btn small')}
  ${next?pick(next.key,'下一课 · '+esc(next.title)+ic('ArrowRight',14),'btn small nextLabel'):(d.tab!=='labs'?nextBtn:'')}</div></div>`;
}
function render(){
 if(W?.u)A.companion?.mark({page:'learn',id:W.plan?.qid||W.u.key||''}).catch(()=>{});
 const area=$('#learnScroll'),w=W;
 if(!w.plan&&!w.lab&&w.lastRead!==w.u.key){
   w.lastRead=w.u.key;api('learn/visit',{id:w.u.key}).catch(catchUI);
 }
 w.editor?.destroy();w.editor=null;
 $('#courseContent').innerHTML=w.plan?problem():w.lab?labDirectory(w.lab):lessonPage();
 $('#courseLayout').classList.remove('drawerOpen');
 const memo=$('#lessonPlan');
 if(memo){
   memo.value=w.plan?w.plan.text:w.d.plan;
   bindText(memo,w.plan?'plan:'+w.plan.qid:'note:'+w.u.key);
   const length=$('#noteLength');
   const updateLength=()=>{length.textContent=memo.value.length+' / '+memo.maxLength};
   updateLength();
   memo.oninput=e=>{updateLength();if(w.plan)w.plan.text=e.target.value;else w.d.plan=e.target.value;change()};
 }
 if($('#courseAnswer'))$('#courseAnswer').ontoggle=e=>{const el=$('.refCode',e.target);if(el&&e.target.open&&!el.innerHTML)el.innerHTML=highlight(w.u.solution,true)};
 if($('.bench'))w.editor=mountBench({u:w.u,d:w.d,changed:change,flush,progress:update});
 area.scrollTop=0;sideHead();saved(w.rev===w.saved?'已保存':'待保存');
}
function goLesson(id,from=''){
 return switchTo(async()=>{
   const data=await api('learn/open',{id});
   W.fromOrigin=W.plan?.qid===from?W.plan.origin:0;
   restore(data);W.side='book';W.term='';W.only=false;W.lab=0;W.groups.book=new Set([W.u.group]);W.from=from;
   if(W.d.tab!=='read'){W.d.tab='read';change()}
   render();
 });
}
function goProblem(qid,origin=0,loadedPlan=null){
 return switchTo(async()=>{
   const q=A.byId.get(qid);
   if(!q?.lab||!coaching.has(qid))throw Error('无法读取这道编程题。');
   const data=loadedPlan||await api('learn/plan',{qid});
   const source=fromSet(q,origin)||q,prior=A.returnState;
   W.plan={qid,text:data.plan,origin:source.lab};W.lab=0;W.from='';W.side='map';W.term='';W.groups.map=new Set([source.lab]);
   const returning=prior?.view==='learn'&&prior.id===qid;
   const saved=returning?prior.order:data.order;
   if(saved){
      const n=plans.get(qid).length;
      const valid=list=>Array.isArray(list)&&list.every(i=>Number.isInteger(i)&&i>=0&&i<n)&&new Set(list).size===list.length;
      if(saved&&valid(saved.order)&&saved.order.length===n&&valid(saved.selected)){
        W.plan.game={order:saved.order,selected:saved.selected,feedback:'',show:!!saved.show};
        if(saved.checked&&saved.selected.length===n)checkOrder(W.plan.game);
      }
   }
   if(returning)restoreRail(prior);
   render();
   if((returning?saved?.open:!!W.plan.game?.selected.length||!!W.plan.game?.show)&&$('.orderPlay'))$('.orderPlay').open=true;
 });
}
function mark(b){
 const w=W,id=w.u.key;
 if(w.marking||w.moving)return;
 const job=api('learn/mark',{id,...b}).then(r=>{
   if(w===W&&w.u.key===id){
     update(r);
   }
 });
 w.marking=job;return job.finally(()=>{w.marking=null});
}
function guide(){
 dialog('怎样用这套教程',`<div class="learnIntro">
   <h3>第一次写程序</h3><p>从 1.1 开始，先读目标，运行示例，再只改一个地方。运行前猜输出，运行后对照。手算推演展示原始示例各步的变化。</p>
   <h3>把“看得懂”变成“写得出”</h3><p>进入独立练习。先回答知识检查，再用“我的构思”写明输入、输出、变量、顺序和特例。合上讲解，在空白编辑器里自己实现。函数题已经配好裁判，直接写所需函数。</p>
   <h3>完成与复习</h3><p>知识检查答对过并通过本课自测，目录才记作完成。草稿、笔记、书签和进度按账号保存。修改代码不会抹去过去通过的记录。隔天再从头写一次，卡住时逐条展开提示。</p>
   <h3>把方法用到课程作业</h3><p>从“对应练习”或目录中的“实验与测试”进入题目构思。按需回看相关课程，再去编程练习。一题可以关联多个知识点，新编例题和自测均为本地学习材料。</p>
   <h3>课程安排</h3>${chapters.map(([name,s,goal],i)=>`<div class="chapterGoal"><b>${pad(i+1)} · ${name}</b><p>${esc(s)} ${esc(goal)}</p></div>`).join('')}
   <p class="fine">本课采用 C17 模式，执行环境仅开放标准输入输出。多文件构建和本机文件读写的说明适用于另行配置的原生开发环境。</p>
  </div>`,'learnGuide');
}
function slide(sel){
 const area=$('#learnScroll'),n=$(sel);
 if(n)area.scrollTop+=n.getBoundingClientRect().top-area.getBoundingClientRect().top-12;
}
Object.assign(actions,{
 courseOrder:el=>setOrder(s=>{
   const i=+el.dataset.idx;
   if(!s.show&&s.order.includes(i)&&!s.selected.includes(i)){s.selected.push(i);s.feedback=''}
 }),
 courseOrderUndo:()=>setOrder(s=>{s.selected.pop();s.feedback=''}),
 courseOrderCheck:()=>setOrder(checkOrder),
 courseOrderShow:()=>setOrder(s=>{s.feedback='';s.show=true}),
 courseOrderReset:()=>setOrder(()=>{W.plan.game=null}),
 studyProblem:el=>A.route('learn',el.dataset.id,A.prefs.editor?.set),
 saveLessonNote:async()=>{await flush();toast('构思已保存')},
 saveCourseCode:async()=>{await flush();toast('当前课程草稿已保存')},
 courseGuide:guide,courseLesson:el=>goLesson(el.dataset.key,el.dataset.from),
 courseProblem:el=>goProblem(el.dataset.id,Number(el.dataset.origin)||0),
 courseSide:el=>{
   W.side=el.dataset.side;W.term='';sideHead();
 },
 courseOnly:()=>{W.only=!W.only;W.term='';sideHead()},
 courseGroup:el=>{
   const n=+el.dataset.group,s=W.groups[W.side];
   if(W.term||(W.side==='book'&&W.only)){W.term='';W.only=false;s.clear();s.add(n);sideHead();return}
   s.has(n)?s.delete(n):s.add(n);rail();
 },
 courseDrawer:()=>$('#courseLayout').classList.toggle('drawerOpen'),
 courseLab:el=>switchTo(async()=>{
   W.lab=+el.dataset.lab;W.plan=null;W.side='map';W.term='';W.groups.map=new Set([W.lab]);render();
 }),
 courseBack:()=>switchTo(async()=>{W.plan=null;W.lab=0;W.from='';W.side='book';W.term='';W.groups.book.add(W.u.group);render()}),
 courseTab:el=>switchTo(async()=>{
    const key=el.dataset.tab;
    if(W.d.tab===key){$('#learnScroll').scrollTop=0;return}
    W.d.tab=key;change();render();
 }),
 courseBookmark:()=>mark({op:'bookmark',on:!W.stats.get(W.u.key)?.bookmark}),
 courseQuiz:el=>mark({op:'quiz',choice:+el.dataset.choice}),
 courseStep:el=>chooseStep(W,Number(el.dataset.step),change),
 courseTraceJump:()=>openTrace(W,change),courseEditJump:()=>slide('.bench'),
 courseHelp:()=>W.editor?.explain(),courseLocate:el=>W.editor?.locate(+el.dataset.line),
 courseCase:el=>W.editor?.setInput(+el.dataset.index),courseAssist:el=>W.editor?.assist(el),
 courseReset:()=>W.editor?.reset(),courseResetOK:()=>W.editor?.resetOK(),courseCopy:()=>W.editor?.copy(),
 courseRun:el=>W.editor?.execute(el.dataset.run),courseStop:el=>W.editor?.stop(el)
});
function restoreRail(prior){
 if(prior?.view!=='learn')return;
 W.side=prior.map?'map':'book';W.term=typeof prior.term==='string'?prior.term:'';
 W.only=!!prior.only;
 for(const key of ['book','map'])if(Array.isArray(prior.groups?.[key]))W.groups[key]=new Set(prior.groups[key]);
}
export async function prepareLearning(id=''){
 const target=A.byId.get(id)?.lab?id:'';
 if(target&&!coaching.has(target))throw Error('无法读取这道编程题。');
 const plan=target?await api('learn/plan',{qid:target}):null;
 const data=await api('learn/open',{id:unitByKey.has(id)?id:''});
 return {target,plan,data};
}
export async function learning(id='',origin=0,prepared=null){
 const all=A.all.filter(q=>q.lab),{data,target,plan}=prepared||await prepareLearning(id);
 W={all,bySet:labs.map((_,i)=>setRows(all,i+1).map(r=>r.question)),groups:{book:new Set(),map:new Set([1])},side:'book',term:'',only:false};
 restore(data);W.groups.book.add(W.u.group);
 root.innerHTML=`<div class="courseLayout" id="courseLayout">
   <button class="courseScrim" data-act="courseDrawer" aria-label="关闭课程目录"></button>
   <aside class="learnRail"><div class="learnHead"><div id="learnProgress"></div><div id="courseFinder"></div></div>
    <div id="courseList" class="scrollPage"></div>
    <div class="railFoot">${act('courseGuide',ic('CircleHelp',15)+'学习方法与章节目标','btn plain small')}<span id="saveInRail" class="fine"></span></div></aside>
   <div class="reader"><div class="readerTop row spread">${act('courseDrawer',ic('List',16)+'目录','link')}
    <span class="ellip">基础学习</span><span class="fine" id="learnSave"></span></div>
    <div id="learnScroll" class="scrollPage" tabindex="0" aria-label="学习内容"><div id="courseContent"></div></div>
   </div>
 </div>`;
 drawSummary();
 A.keys=e=>{if(e.key==='Escape')$('#courseLayout')?.classList.remove('drawerOpen')};
 A.lessonName=()=>W?.u?.title;
 A.resetCurrent=async(kind,id)=>{
   const w=W;
   if(kind!=='lesson'||!w||w.u.key!==id||w.plan||w.lab)return false;
   if(w.editor?.busy||w.moving)throw Error('请等待当前操作完成，运行代码时可点“停止”。');
   const row=await api('learn/reset',{id});
   if(W!==w||w.u.key!==id)return false;
   const scroll=$('#learnScroll')?.scrollTop||0;
   w.stats.set(id,row);w.d.step=0;w.steps=0;drawSummary();render();
   $('#learnScroll').scrollTop=scroll;
   return true;
 };
 A.languageState=()=>{
   if(W?.editor?.busy||W?.moving)throw Error('请等待当前操作完成，运行代码时可点“停止”。');
   const game=W.plan?.game;
   const order=game&&{order:game.order,selected:game.selected,checked:!!game.feedback,show:game.show,open:!!$('.orderPlay')?.open};
   return {view:'learn',id:W.plan?.qid||W.u.key,map:W.side==='map',lab:W.lab||0,origin:W.plan?.origin||0,
     term:W.term,only:W.only,groups:{book:[...W.groups.book],map:[...W.groups.map]},from:W.from,fromOrigin:W.fromOrigin,order};
 };
 A.accountTask=()=>!!(W?.editor?.busy||W?.moving);
 A.saveFocused=()=>flush();A.onUI=()=>W?.editor?.update();A.flush=async()=>{if(W){await flush();await W?.marking}};
 A.teardown=async prepare=>{
    if(!W){await prepare?.();return true;}
    if(W.editor?.busy||W.moving){toast('请等待当前操作完成，运行代码时可点“停止”。');return false}
    const w=W;w.moving=true;
    const area=$('#courseContent');if(area)area.inert=true;
    try{
      await A.flush();
      await prepare?.();
      w.editor?.destroy();clearTimeout(w.timer);W=null;return true;
    }finally{w.moving=false;if(area)area.inert=false}
 };
 if(target)await goProblem(target,origin||A.returnState?.origin||0,plan);
 else{
   const prior=A.returnState;
   if(prior?.view==='learn'){
     if(W.bySet[prior.lab-1])W.lab=prior.lab;
     if(A.byId.get(prior.from)?.lab){W.from=prior.from;W.fromOrigin=prior.fromOrigin}
     restoreRail(prior);
   }
   render();
 }
}
window.addEventListener('pagehide',()=>{if(W)flush(W,true).catch(()=>{})});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&W)flush().catch(catchUI)});

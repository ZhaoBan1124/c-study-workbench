import {installDesk,week,rememberSection,restoreSection,priorSection} from './desk.js';
import {SET_COUNT,isTest,setRows,setTitle,fromSet} from './collections.mjs';
import {english as enUI} from './locale.mjs';
import {wording} from './locale.mjs';
import {label as localLabel} from './locale.mjs';
import {guideTool} from './help.js';
import {learning,prepareLearning} from './learn.js';
import {developers} from './developers.js';
import {leaveAfter,A,$,$$,act,ic,esc,tool,actions,inputs,root,modal,choose,pref,dialog,close,api,toast,applyUI,drawNav,sync,selectMode,pct,dateStr,bar,empty,listTitle,span,status,stateIcon,badge,favBtn,updateProgress,timeStr,catchUI,modeName,userTool,fullTool} from './ui.js';
import {launch as practice} from './quiz.js';
import {launch as editor} from './coding.js';
import {history} from './reports.js';

const parts=['','编程环境','简单程序','分支结构','循环结构','函数设计','数组','指针与数组','结构体','指针与函数'];
const chapterMap=[
 [2,'程序与输入输出',[1,2],/格式化|程序构建|注释|输出|输入|常量|标识符|进制|基础|头文件|源文件|程序入口/],
 [3,'条件与分支',[3],/switch|关系|判断|分支|条件|逻辑|短路|else|选择|阈值|分段|计价|筛选|三角形|闰年/],
 [4,'循环与枚举',[4],/循环|分组输出|求和|序列|递推|级数|枚举|最值|素数|控制|辗转|拆位/],
 [5,'函数与作用域',[5,9],/递归|函数|参数|传递|存储|作用域|生命周期|阶乘|调用|返回/],
 [6,'表达式与类型转换',[2,3,4],/运算|自增|赋值|优先级|类型|数字|字符编码|取余|拆分|表达式|整数|除法|转换|范围|进制/],
 [7,'数组和字符串',[6,7],/选择排序|矩阵|排序|逆序|字符|数组|回文|查找|频次|插入|去重|字符串/],
 [8,'指针与内存',[7,9],/指针|地址|内存|原地|访问|输出参数/],
 [9,'结构体',[8],/结构|成员|复数|平均线/]
];
const getBank=b=>A.all.filter(q=>!!q.lab===b);
const topicGroup=q=>{
 q=q.original||q;
 const fromGroup=q.group?.match(/^第 (\d+)/);
 if(fromGroup)return +fromGroup[1];
 const possible=chapterMap.filter(([_,name,labs,re])=>re.test(q.topic));
 if(q.lab){
   if(isTest(q.lab))return ({10:3,11:4,12:5,13:7,14:4})[q.lab]||2;
   const matching=possible.find(x=>x[2].includes(q.lab));
   if(matching)return matching[0];
   if(q.lab===9)return +q.no.slice(2)>5?8:5;
   return q.lab===1?2:q.lab===6?7:q.lab===7?8:q.lab===8?9:q.lab;
 }
 if(possible.length)return possible.at(-1)[0];
 return ({A:3,C:4,D:5,F:7})[q.id[0]]||2;
};
function related(q){
 q=q.original||q;
 const group=topicGroup(q);
 const other=A.all.filter(v=>!!v.lab!==!!q.lab);
 const text=q.stem||q.task;
 const words=(text+' '+q.topic).match(/(?:printf|scanf|sizeof|switch|while|continue|break|fgets|浮点|加法|小数|自增|数列|数字|大小写|循环|三角|最大值|结构体|最小值|指针|字符串|函数|嵌套|内存|字符|递归|数组|整数|整数除法|返回值|回文|排序|下标|参数)/g)||[];
 const scored=other.map(v=>{
   const raw=v.original||v;
   const t=[raw.stem,raw.task,raw.topic,raw.title].join(' ');
   let score=topicGroup(v)===group?7:0;
   if(raw.topic===q.topic)score+=8;
   if(v.lab&&chapterMap.find(z=>z[0]===group)?.[2].includes(v.lab))score+=3;
   for(const w of new Set(words))if(t.includes(w))score+=w==='函数'?1:2;
   return {v,score}
 }).sort((a,b)=>b.score-a.score||Number(!!A.stats[a.v.id])-Number(!!A.stats[b.v.id]));
 const seen=new Set();
 return scored.filter(({v})=>{const k=listTitle(v.original||v);if(seen.has(k))return false;seen.add(k);return true}).slice(0,6).map(v=>v.v);
}
function nav(){
 const current=A.view==='practice'?A.code?'code':'theory':A.view;
 const lastShift=$('#top nav')?.scrollLeft||0;
 document.title='C 语言复习';
 const entries=[['home','LayoutGrid','首页'],['learn','GraduationCap','基础学习'],['theory','BookOpen','理论练习'],['code','CodeXml','编程练习'],['exam','ClipboardList','模拟考试'],['wrong','BookX','错题本'],['stars','Star','收藏'],['records','History','学习记录'],['stats','ChartColumn','统计'],['developers','UsersRound','开发者']];
 $('#top').innerHTML=`<button class="brand" data-act="nav" data-nav="home" aria-label="回到复习首页"><img src="mark.svg" alt=""><strong>${enUI?'C Study<em> Workbench</em>':'C 语言复习'}</strong></button><nav aria-label="主要页面">${entries.map(([id,icon,t])=>act('nav',ic(icon,16)+'<span>'+t+'</span>'+(id==='exam'&&A.active?'<i></i>':''),'navBtn '+(id===current?'on':''),'data-nav="'+id+'" title="'+t+'" '+(id===current?'aria-current="page"':''))).join('')}</nav>
 <div class="row topTools">${act('search',ic('Search',16)+'<span>全局搜索</span><kbd>Ctrl K</kbd>','searchBtn','aria-label="全局搜索"')}${fullTool()}${tool('theme',document.documentElement.dataset.theme==='dark'?'Sun':'Moon','切换明暗主题') }${guideTool()}${userTool()}${tool('settings','Settings','设置与数据')}</div>`;
 const tabs=$('#top nav'),selected=$('.navBtn.on',tabs);
 if(tabs.scrollWidth>tabs.clientWidth){
   tabs.scrollLeft=lastShift;
   if(selected){
      const box=tabs.getBoundingClientRect(),rect=selected.getBoundingClientRect();
      if(rect.left<box.left||rect.right>box.right)tabs.scrollLeft+=rect.left-box.left+(rect.width-box.width)/2;
   }
 }
}
function progress(qs){
 let done=0,win=0,attempt=0,pass=0;
 for(const q of qs){let s=A.stats[q.id];if(!s){if(A.progress.seen?.includes(q.id))done++;continue}done++;win+=s.ok;attempt+=s.tries;pass+=s.wins}
 return {done,win,attempt,pass,rate:attempt?pct(pass,attempt)+'%':'—',count:qs.length}
}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const qrow=(q,extra='')=>`<div class="row combinedRow">${stateIcon(q.id)}${act('openQ',`<span class="fine">${esc(span(q))} · ${esc(q.topic)}</span><strong class="ellip">${esc(listTitle(q))}</strong>`,'found','data-id="'+q.id+'"')}${extra}</div>`;
function header(title,sub='',right=''){
 return `<div class="pagehead"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${right}</div>`;
}
function card(code){
 const qs=getBank(code),g=progress(qs),n=code?g.win:g.done;
 const session=A.prefs.session;
 const prev=code?A.byId.get(A.prefs.editor?.id):A.byId.get(session?.ids?.[session?.pos]);
 const origin=code&&prev?fromSet(prev,A.prefs.editor?.set)||prev:prev;
 const t=code?'编程练习':'理论练习',h=code?'9 个实验 · 5 组测试 · 78 道程序题 · 36 道函数题':
   qs.some(z=>z.id.startsWith('u-'))?wording.personalSets(new Set(qs.map(z=>z.group)).size):'14 个题集 · 判断题与单选题';
 return `<section class="paper launchCard ${code?'mint':'cobalt'}"><div class="row launchName"><div class="launchIcon">${ic(code?'CodeXml':'BookOpenText',25)}</div><div><h2>${t}</h2><p>${h}</p></div></div>
 <div class="launchCounts row spread"><div><strong>${n}</strong><small> / ${qs.length} 题${code?'通过':'已练'}</small></div><b>${pct(n,qs.length)}%</b></div>
 ${bar(n,qs.length)}
 <div class="row spread cardBottom"><span class="ellip" title="${esc(prev?listTitle(prev):'')}">${prev?'上次　'+esc(span(origin)):code?'支持本地编译、运行与判题':'按章节学习或随机练习'}</span>
 ${act('nav',(prev?'继续练习':'开始练习')+ic('ArrowRight',16),'btn primary','data-nav="'+(code?'code':'theory')+'"')}</div>
 </section>`
}
function byTopic(){
 return `<div class="paper topicBoard"><div class="row spread"><h3>按知识点联练</h3><span class="fine">理论章节 · 对应实验</span></div>
 <div class="topicRow topicLabels"><span>知识点</span><span>理论</span><span>编程</span></div>
 ${chapterMap.map(([ch,title,labs])=>{
   const g=A.all.find(q=>Number(q.group?.match(/^第 (\d+)/)?.[1])===ch)?.group;
   return `<div class="topicRow"><div><small>${String(ch).padStart(2,'0')}</small><b>${title}</b></div>
   ${act('studyGroup',`第 ${ch} 章`,'chBtn','data-group="'+esc(g)+'"')}
   <div class="labLinks">${labs.map(n=>act('studyGroup','实验 '+n,'chBtn codeBtn','data-group="'+n+'"')).join('')}</div></div>`
 }).join('')}</div>`;
}
function shortLink(id,icon,name,num){return act('nav',ic(icon,18)+'<span>'+name+'</span><b>'+num+'</b>'+ic('ChevronRight',15),'shortcut','data-nav="'+id+'"')}
let homeTimer=0;
function updateHomeClock(){
 const el=$('#resumeCountdown');
 if(!el||!A.active)return;
 const remaining=A.active.end-Date.now();
 el.textContent=remaining>0?'继续考试　'+timeStr(remaining+999):'查看考试结果';
 if(remaining>0)homeTimer=setTimeout(updateHomeClock,500);
}
async function home(recent){
 const d=A.progress.days.find(v=>v.day===today()),wrong=Object.values(A.stats).filter(v=>!v.ok&&!A.byId.get(v.qid)?.lab).length;
 const info=recent||await api('history',{limit:4,excludeSkipped:true});
 root.innerHTML=`<div class="scrollPage"><div class="wide suiteHome">
 ${header('复习概览',wording.today(A.user.name,d?.n||0,d?.pass||0),'<div class="row workspaceLinks">'+act('scratchpad',ic('Terminal',16)+'自由编程','btn')+act('nav',ic('Timer')+(A.active?'<span id="resumeCountdown">继续考试</span>':A.prefs.pendingResult?'查看考试结果':'模拟考试'),'btn','data-nav="exam"')+'</div>')}
 ${A.companion?.welcome()||''}
 <div class="launchGrid">${card(false)}${card(true)}</div>
 <div class="studyLower">${byTopic()}<aside>
 <section class="paper shortcuts">${shortLink('wrong','BookX','待订正',wrong)}${shortLink('stars','Star','我的收藏',A.stars.size)}${shortLink('stats','ChartColumn','练习过的题目',Object.keys(A.stats).length+(A.progress.seen?.length||0))}</section>
 <section class="paper recent"><div class="row spread"><h3>最近练习</h3>${act('nav','全部记录'+ic('ChevronRight',14),'link','data-nav="records"')}</div>
 ${info.items.map(r=>qrow(A.byId.get(r.qid),badge(r.verdict,false,!A.byId.get(r.qid)?.lab))).join('')||empty('暂时没有练习记录','选择一组题开始，进度会保存在本机。','History')}</section>
 </aside></div></div></div>`
}
let shelfKind='',pastWrong=false;
function shelf(){
 const wrong=A.view==='wrong';
 const reviewed=wrong&&A.bank.some(q=>{const v=A.stats[q.id];return v&&v.tries>v.wins});
 const emptyTitle=!wrong?'这里还没有收藏':pastWrong?'还没有答错过的理论题':'暂时没有需要订正的题目';
 const emptyNote=!wrong?'做题时可以用标题旁的星标收藏题目。':reviewed?
   '已全部订正。选择“曾经出错”可以回顾这些题目。':'理论练习和模考中答错的理论题会出现在这里。';
 let all=A.all.filter(q=>wrong?(!q.lab&&A.stats[q.id]&&(pastWrong?A.stats[q.id].tries>A.stats[q.id].wins:!A.stats[q.id].ok)):A.stars.has(q.id));
 all.sort((a,b)=>(A.stats[b.id]?.recent||0)-(A.stats[a.id]?.recent||0));
 const qs=all.filter(q=>!shelfKind||(shelfKind==='code')===!!q.lab);
 const th=all.filter(q=>!q.lab),programs=all.filter(q=>q.lab);
 const filters=wrong?[]:[['','全部 '+all.length],['theory','理论 '+th.length],['code','编程 '+programs.length]];
 root.innerHTML=`<div class="scrollPage"><div class="wide shelf">${header(wrong?'错题本':'我的收藏',wrong?'只收录理论练习和模考中答错的理论题。答对后会从待订正列表移出。':'理论题和编程题的星标收藏都在这里。',wrong?choose('pastWrong',[[0,'待订正'],[1,'曾经出错']],+pastWrong,'错题范围'):'')}
 <div class="row spread shelfBar"><div class="seg" ${wrong?'hidden':''}>${filters.map(([k,n])=>act('shelfKind',n,'segBtn '+(shelfKind===k?'on':''),'data-filter="'+k+'"')).join('')}</div>
 ${th.length&&shelfKind!=='code'?act('practiceShelf',ic('Repeat2',16)+'理论专项练习','btn primary','data-scope="'+(wrong?'wrong':'stars')+'"'):''}</div>
 <section class="paper collection">${qs.length?qs.map(q=>qrow(q,`<span class="pill ${q.lab?'green':''}">${esc(localLabel(q.type))}</span>${favBtn(q.id)}`)).join(''):empty(emptyTitle,emptyNote,wrong?'CircleCheck':'Star',wrong?act('nav','继续理论练习','btn primary','data-nav="theory"'):act('nav','回到首页','btn primary','data-nav="home"'))}</section></div></div>`;
}
function charts(){
 const qs=getBank(false),programs=getBank(true),t=progress(qs),c=progress(programs);
 const item=(label,g)=>`<div class="paper statBlock"><div class="row spread wrap"><h3>${label}</h3><span class="fine">${wording.attempts(g.attempt,g.pass,g===c)}</span></div>
 <div class="row numbers"><div><strong>${g.done}<small> / ${g.count}</small></strong><span>已练习</span></div><div><strong>${g.win}</strong><span>${wording.recent(g===c)}</span></div><div><strong>${g.rate}</strong><span>${wording.overall(g===c)}</span></div></div></div>`;
 const groupBlock=(arr,code)=>`<section class="paper groupBlock"><h3>${code?'编程题通过进度':'题集掌握进度'}</h3>${code?'<p class="fine setExplain">同题在不同题集中共用进度，总计只算一次。</p>':''}${[...new Set(arr.map(q=>code?q.lab:q.group))].map(g=>{
    const local=code?setRows(arr,g).map(r=>r.question):arr.filter(q=>q.group===g),a=progress(local);
    return act('studyGroup',`<div class="row spread"><strong class="ellip">${esc(code?setTitle(g,enUI,parts[g]):localLabel(g))}</strong><span class="fine">${a.win} / ${a.count}</span></div>${bar(a.win,a.count)}`,'statsGroup','data-group="'+esc(g)+'"')
 }).join('')}</section>`;
 root.innerHTML=`<div class="scrollPage"><div class="wide">${header('学习统计','只统计实际作答的计分题。模考未答题、样例和自定义运行可在学习记录中查看。')}
 ${week()}
 <div class="launchGrid">${item('理论题',t)}${item('编程题',c)}</div>
 <div class="launchGrid alignStart">${groupBlock(qs,false)}<aside>${groupBlock(programs,true)}</aside></div></div></div>`;
}
actions.scratchpad=()=>route('open','@scratch');
actions.related=el=>{
 const q=A.byId.get(el.dataset.id);
 dialog(q.lab?'关联理论练习':'关联编程练习',`<p class="fine">按知识点匹配 · ${esc(q.topic)}　优先显示相关的未练习题目</p>${related(q).map(z=>qrow(z,ic('ChevronRight',15))).join('')}`,'listModal linked');
};
actions.shelfKind=el=>{shelfKind=el.dataset.filter;shelf()};
actions.practiceShelf=el=>route(el.dataset.scope==='stars'?'theoryStars':'retry');
inputs.pastWrong=el=>{pastWrong=!!+el.value;shelf()};
let switching=false;
async function route(dest,id='',origin=0,changeBank=null){
 if(switching)return;
 if(A.locked){
   if(dest==='exam')return;
   toast('请先点左上角返回键暂离考试，计时将继续。');return;
 }
 switching=true;
 const initial=A.returnState;
 let memo,ready=false;
 try{
  rememberSection();
  memo=!initial&&!id?priorSection(dest):null;
  if(memo&&dest==='learn'){id=memo.id;origin=memo.origin||0}
  if(!changeBank)close();
  let snap,recent,record,prepared;
  if(!await leaveAfter(async()=>{
      if(changeBank){await changeBank();await sync();close()}
      snap=await api('summary',{resumePractice:dest==='theory'});
      if(dest==='home')recent=await api('history',{limit:4,excludeSkipped:true});
      if(dest==='learn')prepared=await prepareLearning(id);
      if(dest==='attempt'){
         record=await api('detail',{id:Number(id)});
         if(!A.byId.has(record.qid)||A.byId.get(record.qid).lab)throw Error('找不到这条答题记录。');
      }
  }))return;
  ready=true;
  if(memo)A.returnState=memo;
  A.saveFocused=null;
  A.accountTask=A.lessonName=A.resetCurrent=A.languageState=A.teardown=A.onStar=A.onSide=A.onUI=A.keys=A.flush=null;
  updateProgress(snap.progress);A.active=snap.active;A.exams=snap.exams;A.prefs.pendingResult=snap.pendingResult||0;
  const code=dest==='code'||(dest==='open'&&A.byId.get(id)?.lab)||(dest==='group'&&Number.isInteger(+id)&&+id>0&&+id<=SET_COUNT+2);
  selectMode(!!code);
  A.view=dest;
  if(dest==='open'){if(!A.byId.has(id))return home();if(code)return await editor(id,origin);return await practice(id)}
  if(dest==='group'){
   if(code)return await editor(setRows(A.bank,+id)[0].question.id,+id);
   return await practice(A.bank.find(q=>q.group===id)?.id)
  }
  if(dest==='code')return await editor();
  if(dest==='theory'){
    A.prefs.session=snap.session;
    return await practice();
  }
  if(dest==='attempt')return await practice('', 'attempt',false,record);
  if(dest==='exam')return await practice('','exam');
  if(dest==='retry'||dest==='theoryStars')return await practice('',dest==='retry'?'wrong':'stars',dest==='retry'&&pastWrong);
  nav();
  if(dest==='learn')return await learning(id,origin,prepared);
  if(dest==='records')return await history(true,id==='back'?origin:null);
  if(dest==='stats')return charts();
  if(dest==='developers')return developers();
  if(['stars','wrong'].includes(dest)){
    const prior=A.returnState;
    shelfKind=dest==='stars'&&['theory','code'].includes(prior?.kind)?prior.kind:'';
    pastWrong=dest==='wrong'&&!!prior?.pastWrong;
    A.languageState=()=>({view:dest,kind:shelfKind,pastWrong});
    A.onStar=shelf;return shelf()
  }
  await home(recent);clearTimeout(homeTimer);updateHomeClock();
 }finally{
   if(ready&&memo)restoreSection(memo);
   A.returnState=initial;switching=false;
  if(ready&&A.companion){
    let page=dest;
    if(['open','group','practice'].includes(dest))page=A.code?'code':'theory';
    if(page!=='learn')A.companion.mark({page,id:page==='code'?A.prefs.editor?.id||'':''}).catch(()=>{});
    if(page==='home')A.companion.ready();
  }
 }
}
export async function launch(){
 installDesk();A.route=route;A.suiteNav=nav;A.navigate=route;
 document.body.classList.add('suite');
 const prev=sessionStorage.getItem('resume-language');
 if(prev){
    sessionStorage.removeItem('resume-language');
    let r={};try{r=JSON.parse(prev)}catch{}
    if(r&&['code','theory','learn','developers','home','wrong','records','stars','stats','exam','retry','theoryStars','attempt'].includes(r.view)){
      A.returnState=r;
      try{
        await route(r.view,['learn','attempt'].includes(r.view)?r.id||'':'');

      }finally{A.returnState=null}
      actions.settings();return;
    }
 }
 if(A.active||A.prefs.pendingResult)return route('exam');
 return route('home');
}

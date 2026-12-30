import {sourceMatch,sourceNumber} from './collections.mjs';
import {wording} from './locale.mjs';
import {localBank,label,english as isEn,localReply,serviceText} from './locale.mjs';
import {paintPalette} from './colors.mjs';
import {cppLanguage} from '@codemirror/lang-cpp';
import {highlightTree,classHighlighter} from '@lezer/highlight';
import {MessageSquareText,ArrowUpFromLine,Tag,Scissors,TextSelect,Trash2,Printer,Globe,FileJson,Palette,PaintBucket,GitCommitHorizontal,GitMerge,GitBranch,GitPullRequest,UsersRound,UserRound,LogOut,KeyRound,LockKeyhole,UserRoundPlus,BookOpen,BookOpenText,BookMarked,ListChecks,List,Shuffle,Search,Settings,Star,History,ClipboardList,ChartColumn,FileCode2,Layers,DatabaseBackup,Clipboard,FileDown,FileUp,Check,CheckCheck,ChevronLeft,ChevronRight,ChevronDown,ArrowLeft,ArrowRight,ArrowUpRight,ArrowUp,ArrowDown,Clock3,X,Info,CircleCheck,CircleX,CircleDashed,CircleHelp,Lightbulb,TriangleAlert,RotateCcw,RefreshCw,Repeat2,Funnel,Filter,ArrowLeftRight,GraduationCap,Play,Send,Flag,Target,CheckSquare,PenLine,SquareTerminal,Terminal,Braces,Square,Maximize,Minimize,Maximize2,Minimize2,PanelLeftClose,PanelLeftOpen,Sun,Moon,Monitor,Timer,Pause,Folder,FolderOpen,CodeXml,FileText,Copy,ChevronUp,ShieldCheck,HardDrive,ArrowDownToLine,Database,Power,ArrowUpDown,LayoutGrid,Eye,EyeOff,AlignLeft,Ellipsis,Pencil,WrapText,Undo2,Redo2,NotebookPen,Keyboard,MousePointer2,Activity,AlarmClock,Save,Code,CornerDownLeft,MoveRight,SlidersHorizontal,BookX,PanelRight,Bookmark,CalendarDays,ArrowBigUpDash,MoreHorizontal,Dot,Expand,Import,ChevronsLeft,ChevronsRight,Highlighter,Award,Minus,Plus} from 'lucide';
const icons={MessageSquareText,ArrowUpFromLine,Tag,Scissors,TextSelect,Trash2,Printer,Globe,FileJson,Palette,PaintBucket,GitCommitHorizontal,GitMerge,GitBranch,GitPullRequest,UsersRound,UserRound,LogOut,KeyRound,LockKeyhole,UserRoundPlus,BookOpen,BookOpenText,BookMarked,ListChecks,List,Shuffle,Search,Settings,Star,History,ClipboardList,ChartColumn,FileCode2,Layers,DatabaseBackup,Clipboard,FileDown,FileUp,Check,CheckCheck,ChevronLeft,ChevronRight,ChevronDown,ArrowLeft,ArrowRight,ArrowUpRight,ArrowUp,ArrowDown,Clock3,X,Info,CircleCheck,CircleX,CircleDashed,CircleHelp,Lightbulb,TriangleAlert,RotateCcw,RefreshCw,Repeat2,Funnel,Filter,ArrowLeftRight,GraduationCap,Play,Send,Flag,Target,CheckSquare,PenLine,SquareTerminal,Terminal,Braces,Square,Maximize,Minimize,Maximize2,Minimize2,PanelLeftClose,PanelLeftOpen,Sun,Moon,Monitor,Timer,Pause,Folder,FolderOpen,CodeXml,FileText,Copy,ChevronUp,ShieldCheck,HardDrive,ArrowDownToLine,Database,Power,ArrowUpDown,LayoutGrid,Eye,EyeOff,AlignLeft,Ellipsis,Pencil,WrapText,Undo2,Redo2,NotebookPen,Keyboard,MousePointer2,Activity,AlarmClock,Save,Code,CornerDownLeft,MoveRight,SlidersHorizontal,BookX,PanelRight,Bookmark,CalendarDays,ArrowBigUpDash,MoreHorizontal,Dot,Expand,Import,ChevronsLeft,ChevronsRight,Highlighter,Award,Minus,Plus};
export const $=(sel,p=document)=>p.querySelector(sel), $$=(sel,p=document)=>Array.from(p.querySelectorAll(sel));
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function ic(k,size=17,cls=''){
 const data=icons[k]||icons.Info;
 return `<svg width="${size}" height="${size}" class="ic ${cls}${k==='Bookmark'?' solidBookmark':''}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${data.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).filter(([k])=>k!=='key').map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'/>').join('')}</svg>`;
}
export const act=(k,label,cls='btn',attrs='')=>`<button type="button" class="${cls}" data-act="${k}" ${attrs}>${label}</button>`;
export const tool=(k,icon,title,cls='',attrs='')=>act(k,ic(icon,18),'iconBtn '+cls,`title="${esc(title)}" aria-label="${esc(title)}" ${attrs}`);
export const choose=(id,pairs,current,aria,cls='')=>`<label class="select ${cls}"><select id="${id}" aria-label="${aria}" data-input="${id}">${pairs.map(([k,v])=>`<option value="${esc(k)}" ${String(k)===String(current)?'selected':''}>${esc(v)}</option>`).join('')}</select>${ic('ChevronDown',14)}</label>`;
export const A={ui:{},stars:new Set(),stats:{},drafts:{},view:'practice',saving:[],bank:[],byId:new Map(),code:false};
export const actions={}, inputs={};
export const root=$('#root'),modal=$('#modal');
export const pct=(n,d)=>d?Math.round(n*100/d):0;
export const timeStr=ms=>{let t=Math.max(0,Math.floor(ms/1000));return (t>=3600?String(t/3600|0).padStart(2,'0')+':':'')+String(Math.floor(t%3600/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')};
export const dateStr=ts=>new Date(ts).toLocaleString(isEn?'en-US':'zh-CN',isEn?{hourCycle:'h23',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}:{hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
export const dur=ms=>ms<1?'< 1 ms':ms>1000?(ms/1000).toFixed(2)+' s':Math.round(ms)+' ms';
export const status=id=>A.stats[id]?.ok===1?'good':A.stats[id]?.ok===0?'bad':'empty';
export const stateIcon=id=>{const s=status(id);return ic(s==='good'?'CircleCheck':s==='bad'?'CircleX':A.drafts[id]?'PenLine':'CircleDashed',15,s)};
export function listTitle(q){return q.title||q.stem.replace(/\s+/g,' ').slice(0,105)}
export function span(q){return q.lab?sourceNumber(q,isEn):label(q.group)+' · '+q.no}
export const modeName={practice:'练习',exam:'模考',judge:'本地判题',custom:'自定义',sample:'样例测试'};
export const verdicts={AC:'答案正确',WA:'答案错误',TLE:'运行超时',CE:'编译错误',RE:'运行错误',OK:'运行完成',SKIP:'未作答',DISCUSSION:'讨论题'};
export const english={AC:'Accepted',WA:'Wrong Answer',TLE:'Time Limit Exceeded',CE:'Compilation Error',RE:'Runtime Error',OK:'Finished'};
export const badge=(v,en=false,theory=false)=>`<span class="pill verdict ${['AC','OK'].includes(v)?'green':v==='DISCUSSION'||v==='SKIP'?'secondary':v==='TLE'?'amber':'red'}">${esc(isEn&&theory&&['AC','WA'].includes(v)?(v==='AC'?'Correct':'Incorrect'):en?english[v]||v:verdicts[v]||v)}</span>`;
export const empty=(title,note='',icon='BookOpen',buttons='')=>`<div class="blank"><div class="emptyIcon">${ic(icon,27)}</div><h3>${esc(title)}</h3><p>${esc(note)}</p>${buttons}</div>`;
export function highlight(raw,nums=false){
 const txt=String(raw).replace(/\r/g,'').replace(/\n$/,'');
 let s='',pos=0;
 if(txt.length<36000){
  highlightTree(cppLanguage.parser.parse(txt),classHighlighter,(from,to,cls)=>{
    s+=esc(txt.slice(pos,from))+'<span class="'+cls+'">'+esc(txt.slice(from,to)).replace(/\n/g,'</span>\n<span class="'+cls+'">')+'</span>';pos=to;
  });
 }
 s+=esc(txt.slice(pos));
 return `<pre class="snippet ${nums?'numbered':''}"><code>${s.split('\n').map((line,i)=>`<span class="ln">${nums?'<i>'+(i+1)+'</i>':''}${line||' '}</span>`).join('')}</code></pre>`;
}
export function rich(t){
 let r=[],rows=[],isCode=false;
 function add(){if(!rows.length)return;
   if(isCode)r.push(highlight(rows.join('\n'),rows.length>=3));
   else r.push('<div class="para">'+esc(rows.join('\n'))+'</div>');
   rows=[]}
 for(const ln of t.split('\n')){
   let code=/^\s*(?:#\s*include|int\s|double\s|float\s|void\s|char\s|struct\s|[{}]|while\s*\(|if\s*\(|else\b|switch\b|for\s*\(|do\s*\{|printf\s*\(|scanf\s*\(|return\b|case\s|default\s*:)/i.test(ln)&&!/[，。？的个是且若请]/.test(ln);
   if(!ln.trim()){add();isCode=false;continue}
   if(isCode&&!/[\u4e00-\u9fa5]{2,}/.test(ln))code=true;
   if(isCode!==code){add();isCode=code}rows.push(ln);
 }
 add();return r.join('');
}
export const bar=(n,d,extra='')=>`<div class="bar ${extra}" role="progressbar" aria-valuemin="0" aria-valuemax="${Math.max(1,d)}" aria-valuenow="${n}"><i style="width:${d?n*100/d:0}%"></i></div>`;
export function toast(msg,err=false){
 if(!err)for(const tip of $$('#notices .toast:not(.err)'))tip.remove();
 const e=document.createElement('div');e.className='toast'+(err?' err':'');
 e.innerHTML=ic(err?'TriangleAlert':'Check',17)+'<span>'+esc(msg)+'</span>';$('#notices').append(e);setTimeout(()=>e.remove(),err?6200:2400);
}
export function catchUI(e){console.error(e);toast(e.message||String(e),true)}
const sessionKey='study-window-session';
export function setAccount(response){
 if(response.ticket)sessionStorage.setItem(sessionKey,response.ticket);
 if(!response.user)sessionStorage.removeItem(sessionKey);
 A.user=response.user||null;
}
// Chromium applies a per-document budget to keepalive bodies. Count the actual
// UTF-8 JSON, including escaped newlines and backslashes, across queued writes.
// Larger writes run as normal requests and the desktop waits for acknowledgement.
let reservedBytes=0;
// Wait for the local service to acknowledge writes before a native window closes.
// Preference snapshots and reset transactions are already tracked as whole operations.
const writes=new Set(['star','answer','answer/set','learn/visit','learn/plan','exam/start','exam/finish','run','learn/run','backup','import','library/delete',
 'auth/login','auth/register','auth/auto','auth/password','auth/language','auth/exit','auth/delete']);
const profileTasks=new Set(['run','learn/run','answer','answer/set','exam/start','exam/finish','import','library/delete','backup','auth/auto','auth/password','auth/language']);
export function api(op,obj={},keepalive=false){
 if(A.restored)return Promise.resolve({});
 const job=request(op,obj,keepalive);
 if(profileTasks.has(op)){
   A.profileTasks=(A.profileTasks||0)+1;
   const done=()=>{A.profileTasks--};
   job.then(done,done);
 }
 return writes.has(op)?track(job):job;
}
async function request(op,obj,keepalive){
 const body=JSON.stringify(obj);
 const bytes=keepalive?new TextEncoder().encode(body).byteLength:0;
 const retained=keepalive&&reservedBytes+bytes<=60*1024;
 if(retained)reservedBytes+=bytes;
 let res;
 try{
   res=await fetch('api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Study':'local','X-Study-Session':sessionStorage.getItem(sessionKey)||''},body,keepalive:retained});
 }catch{throw Error('连接本地程序失败。请保留未保存的内容，重新双击启动程序。')}
 finally{if(retained)reservedBytes-=bytes}
 const j=await res.json();
 if(res.status===401&&A.user){setAccount({});location.reload()}
 if(!res.ok)throw Error(serviceText(j.error||'请求失败'));return localReply(j,op);
}
// Save first, then complete the fallible operation, then dispose the old view.
// A failed switch leaves the current editor, course or paper in place.
export async function leaveAfter(prepare){
 if(A.leaving)return false;
 const inert=root.inert;
 A.leaving=true;root.inert=true;
 const commit=async()=>{
   await Promise.all([...A.saving]);
   await prepare();
 };
 try{
   if(A.teardown)return await A.teardown(commit);
   await commit();return true;
 }finally{A.leaving=false;root.inert=!!A.closing||inert}
}
export function updateProgress(p){
 A.progress=p;A.stars=new Set(p.stars);
 A.stats=Object.fromEntries(p.stats.map(row=>[row.qid,row]));
 A.drafts=Object.fromEntries(p.drafts.map(row=>[row.qid,row.stamp]));
}
export async function sync(){
 const s=await api('state');
 A.suite=s.kind==='suite';A.all=localBank(s.bank);A.byId=new Map(A.all.map(q=>[q.id,q]));
 A.byId.set('@scratch',{id:'@scratch',scratch:true,lab:99,no:'',topic:'C17',type:'C17',title:'自由编程',samples:[],testCount:0,
   starter:'#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n'});
 A.prefs=s.prefs;A.ui=s.prefs.ui||{};A.exams=s.exams;A.active=s.active;
 selectMode(A.suite?!!A.code:s.kind==='code');updateProgress(s.progress);
}
// Preserve the user's desktop preference while a temporary drawer is in use.
export function syncSide(reset=false){
 const narrow=innerWidth<=(A.code?990:785);
 if(reset||narrow!==A.narrow)A.drawer=false;
 A.narrow=narrow;A.sideClosed=narrow?!A.drawer:!!A.ui.side;
 const changed=document.body.classList.contains('compact-side')!==A.sideClosed;
 document.body.classList.toggle('compact-side',A.sideClosed);
 if(changed)A.onSide?.();
}
export function dismissRail(){
 if(A.narrow&&A.drawer){A.drawer=false;syncSide();return true}
 return false;
}
export function selectMode(code){
 A.code=!!code;A.bank=A.all.filter(q=>!!q.lab===A.code);
 A.groups=[...new Set(A.bank.map(q=>A.code?q.lab:q.group))];A.types=[...new Set(A.bank.map(q=>q.type))];
 document.body.classList.toggle('isCode',A.code);
 syncSide(true);
}
const writing=new Map();
export function track(job){
 A.saving.push(job);
 const release=()=>{const i=A.saving.indexOf(job);if(i>=0)A.saving.splice(i,1)};
 job.then(release,release);
 return job;
}
// Freeze each saved snapshot at selection time. A slower request cannot overwrite a later setting.
export function savePref(key,value){
 A.prefs[key]=value;
 const data=JSON.stringify(value);
 const write=()=>api('pref',{key,value:JSON.parse(data)},data.length<13000);
 const prior=writing.get(key);
 const job=prior?prior.then(write,write):write();
 writing.set(key,job);
 const release=()=>{if(writing.get(key)===job)writing.delete(key)};
 job.then(release,release);
 return track(job);
}
export const pref=(key,value)=>savePref(key,value).catch(catchUI);
export function applyUI(){
 const dark=A.ui.theme==='dark'||A.ui.theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches;
 document.documentElement.dataset.theme=dark?'dark':'light';
 paintPalette(document,A.ui.accent,!!dark);
 document.documentElement.style.setProperty('--reading',(A.ui.font||16)+'px');
 document.documentElement.style.setProperty('--edit',(A.ui.edit||15)+'px');
 syncSide();
}
export function dialog(title,body,cls=''){
 modal.className=cls;modal.innerHTML=`<div class="modalHead"><h2 id="mtitle">${esc(title)}</h2>${tool('close','X','关闭')}</div><div class="modalBody">${body}</div>`;
 if(!modal.open)modal.showModal();$('.modalBody',modal).scrollTop=0;
}
export function close(){
 if(A.transferJob)return;
 if(!modal.open)return;
 if(modal.classList.contains('settingsModal')&&A.confirmSettings){
    return A.confirmSettings().then(ok=>{if(ok&&modal.open&&modal.classList.contains('settingsModal'))modal.close()}).catch(catchUI);
 }
 modal.close();
}
// Links target versioned public entries. Personal assignments and imports
// are never added to the built-in link index or sent to an external service.
const sourceEntries=__SOURCE_LINES__;
export function sourceLink(q,source=q){
 if(!q||q.imported||q.scratch||!Object.hasOwn(sourceEntries,q.id))return '';
 const row=sourceEntries[q.id];
 const line=source?.lab&&row[2]?.[source.lab]||row[1];
 return 'https://github.com/ZhaoBan1124/c-study-workbench/blob/v'+__STUDY_VERSION__+'/engine/'+row[0]+'.json#L'+line;
}
actions.copySource=button=>{
 const href=sourceLink(A.byId.get(button.dataset.id));
 if(href)return copyText(href);
};
export async function copyText(s){
 try{await navigator.clipboard.writeText(s);toast('已复制到剪贴板')}
 catch{dialog('复制内容','<textarea readonly class="copyFallback">'+esc(s)+'</textarea>');$('.copyFallback').select()}
}
export function favBtn(id,cls=''){const yes=A.stars.has(id);return tool('star','Star',yes?'取消收藏':'收藏题目',cls+(yes?' starred':''),`data-id="${id}" aria-pressed="${yes}"`)}
// Reset completion independently of history, drafts and saved items. All changes are scoped to one ID.
export function resetTool(kind,id){
 const title=kind==='lesson'?'重置为未完成':kind==='exam'?'清空本题作答':'重置为未做';
 return act('resetProgress',ic('RotateCcw',15)+'<span>'+title+'</span>','resetProgress',
      `data-id="${esc(id)}" data-kind="${kind}" aria-label="${esc(title)}" title="${esc(title)}"`);
}
actions.resetProgress=el=>{
 const {kind,id}=el.dataset;
 const lesson=kind==='lesson',exam=kind==='exam',q=A.byId.get(id),saved=A.resetCurrent;
 if(!saved||!el.isConnected||(!lesson&&!q))return;
 const name=lesson?A.lessonName?.():span(q)+' · '+listTitle(q);
 const title=lesson?'重置本课进度？':exam?'清空本题作答？':'重置这道题的进度？';
 const desc=lesson?'本课将回到未完成，清除知识检查选择与自测通过状态，推演回到第一步。保留笔记、书签、代码和输入。':
    exam?'只清空这次模拟考试中当前题目的答案。标记保留，计时继续，交卷前可以重新作答。':
    q.lab?'本题将回到未做，重新计算进度和统计。保留代码草稿、自定义输入、收藏和历史提交。':
    '本题将回到未做，重新计算进度、统计和错题本。保留收藏、答题记录和已交卷成绩。';
 const label=exam?'确认清空':'确认重置';
 dialog(title,`<div class="resetTarget">${esc(name)}</div><p class="textNote">${desc}</p>
   <p class="resetError" role="alert"></p><div class="dialogFoot">${act('close','取消','btn','autofocus')}
   <button type="button" class="btn primary" id="confirmProgressReset">${label}</button></div>`,'smallModal resetModal');
 const ok=$('#confirmProgressReset'),error=$('.resetError',modal);
 ok.onclick=()=>{
    if(ok.disabled||saved!==A.resetCurrent||!ok.isConnected)return;
    const before=[...A.saving];
    const job=async()=>{
      modal.inert=true;root.inert=true;ok.disabled=true;
      try{
         await Promise.all(before);
         await A.flush?.();
         if(saved!==A.resetCurrent||!ok.isConnected||!modal.open)return;
         if(!(await saved(kind,id)))return;
         if(ok.isConnected&&modal.open)close();
         toast(lesson?'本课已重置为未完成':exam?'已清空本题作答':'本题已重置为未做');
      }catch(e){
         if(error.isConnected)error.textContent=e.message;else toast(e.message,true);
      }finally{ok.disabled=false;modal.inert=false;root.inert=false}
    };
    track(job());
 };
};
export function fullTool(){
 const on=!!A.fullScreen;
 return tool('screenToggle',on?'Minimize':'Maximize',on?'退出全屏 · F11':'进入全屏 · F11','fullBtn',`id="fullTool" aria-pressed="${on}" aria-keyshortcuts="F11"`);
}
export const userTool=()=>tool('account','UserRound','当前账号 · '+(A.user?.name||'个人中心'),'personBtn','id="userTool" aria-haspopup="dialog"');
export function drawNav(){
 if(A.suite&&A.suiteNav)return A.suiteNav();
 const entries=A.code?[['practice','CodeXml','编程练习'],['stars','Star','收藏'],['records','History','提交记录'],['stats','ChartColumn','学习统计']]:
 [['practice','BookOpen','题库练习'],['exam','ClipboardList','模拟考试'],['wrong','BookX','错题本'],['stars','Star','收藏'],['records','History','答题记录'],['stats','ChartColumn','学习统计']];
 const label=A.code?'编程':'理论';
 document.title='C 语言'+label+'复习';
 $('#top').innerHTML=`<div class="brand"><img src="mark.svg" alt=""><strong>C 语言复习</strong><b>${label}</b></div><nav>${entries.map(([id,icon,text])=>act('nav',ic(icon,17)+'<span>'+text+'</span>'+(id==='exam'&&A.active?'<i></i>':''),'navBtn '+(id===A.view?'on':''),'data-nav="'+id+'" title="'+text+'"')).join('')}</nav><div class="row topTools">${act('search',ic('Search',16)+'<span>搜索题目</span><kbd>Ctrl K</kbd>','searchBtn','aria-label="搜索题目"')}${fullTool()}${tool('theme',document.documentElement.dataset.theme==='dark'?'Sun':'Moon','切换明暗主题') }${userTool()}${tool('settings','Settings','设置与数据')}</div>`;
}
actions.close=close;
actions.star=async el=>{
 const id=el.dataset.id,val=!A.stars.has(id);el.disabled=true;
 try{
   await api('star',{id,active:val});
   if(val)A.stars.add(id);else A.stars.delete(id);
   $$('[data-act="star"]').filter(x=>x.dataset.id===id).forEach(x=>{x.classList.toggle('starred',val);x.setAttribute('aria-pressed',String(val));x.title=val?'取消收藏':'收藏题目';x.setAttribute('aria-label',x.title)});
   toast(val?'已加入收藏':'已取消收藏');A.onStar?.(id);
 }finally{el.disabled=false}
};
actions.theme=()=>{A.ui.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';applyUI();pref('ui',A.ui);drawNav();A.onUI?.()};
actions.search=()=>{
 if(A.locked){toast('模拟考试中，请先交卷');return}
 dialog('搜索题目','<label class="searchFull">'+ic('Search',20)+'<input id="find" autofocus placeholder="输入题目、知识点或原题号…" autocomplete="off"></label><div id="searchResults"></div>','searchModal');
 const f=$('#find');f.focus();f.oninput=()=>{
 const needle=f.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const matches=[];
 for(const q of A.all||A.bank){
   const source=q.lab?sourceMatch(q,needle,isEn):null;
   const str=[q.lab?'编程':'理论',q.title,q.task,q.stem,q.no,label(q.group),q.topic,label(q.type),q.source,q.original?.title,q.original?.topic,q.original?.stem,...(q.options||[])].join(' ').toLowerCase();
   if(source||needle.every(k=>str.includes(k)))matches.push({q,source});
 }
 $('#searchResults').innerHTML=`<div class="fine">${wording.search(matches.length,needle.length>0)}</div>`+(matches.map(({q,source})=>act('openQ','<span class="fine">'+esc(span(source||q))+'　'+esc(q.topic)+'</span><strong>'+esc(listTitle(q))+'</strong>','found',`data-id="${q.id}" data-origin="${source?.lab||''}"`)).join('')||empty('没有匹配的题目','换一个关键词再试','Search'));
 };f.oninput();f.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)$('#searchResults .found')?.click()};
};
actions.openQ=el=>{if(A.locked)return;close();return A.route?A.route('open',el.dataset.id,Number(el.dataset.origin)||0):A.jump(el.dataset.id)};
actions.side=()=>{
 if(A.narrow)A.drawer=!A.drawer;
 else {A.ui.side=!A.ui.side;pref('ui',A.ui)}
 syncSide();
};
export function install(){
 document.addEventListener('pointerdown',e=>{
   if(!modal.open&&A.drawer&&!e.target.closest?.('.rail,[data-act=side]'))dismissRail();
 });
 document.addEventListener('click',e=>{
   const el=e.target.closest?.('[data-act]');if(!el||el.disabled||A.closing||A.leaving)return;
   const fn=actions[el.dataset.act];if(fn)Promise.resolve().then(()=>fn(el,e)).catch(catchUI);
 });
 document.addEventListener('change',e=>{
   const el=e.target,handler=inputs[el.dataset.input];if(!handler)return;
   try{Promise.resolve(handler(el)).catch(catchUI)}catch(err){catchUI(err)}
 });
 document.addEventListener('keydown',e=>{
   if(modal.open||A.leaving||A.closing)return;
   if(e.ctrlKey&&e.key.toLowerCase()==='k'){e.preventDefault();actions.search();return}
   if(e.key==='Escape'&&dismissRail()){e.preventDefault();return}
   if(e.defaultPrevented||e.isComposing||e.target.closest?.('input,select,textarea,[contenteditable="true"]'))return;
   if(e.key==='Enter'&&e.target.closest?.('button,a,summary'))return;
   A.keys?.(e);
 });
 modal.addEventListener('cancel',e=>{if(e.target===modal&&modal.classList.contains('settingsModal')){e.preventDefault();close()}});
 modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}});
 window.addEventListener('unhandledrejection',e=>{e.preventDefault();catchUI(e.reason)});
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(A.ui.theme==='auto'){applyUI();drawNav();A.onUI?.()}});
 let disconnected=false;
 setInterval(async()=>{try{let r=await fetch('api/ping');if(!r.ok)throw Error();disconnected=false}
 catch{if(!disconnected){disconnected=true;toast('本地服务已断开，请保留代码后重新双击启动入口。',true)}}},22000);
}

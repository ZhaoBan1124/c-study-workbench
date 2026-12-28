import {createElement,Palette,WrapText,Save,House,BookOpen,GraduationCap,CodeXml,Bookmark,Clock3,ChartNoAxesColumn,ClipboardCheck,
  Users,Upload,ArrowRight,ArrowLeft,Settings,Sun,Moon,UserRound,LogOut,Maximize,Minimize,FileCode2,Lightbulb,
  Undo2,Redo2,Copy,X,Check,CheckCheck,Square,Search,Play,ChevronRight,RotateCcw,NotebookPen,BookX,Shuffle,
  Eye,EyeOff,CircleHelp,Info,ArrowUpRight,LockKeyhole,FolderOpen,Terminal,Clipboard,Braces,Languages,Layers3,
  ListChecks,Star,LibraryBig,Expand,ArrowDownToLine,ArrowUpFromLine,TriangleAlert,FileJson,Flag,Timer} from 'lucide';
const icons={Palette,WrapText,Save,House,BookOpen,GraduationCap,CodeXml,Bookmark,Clock3,ChartNoAxesColumn,ClipboardCheck,Users,Upload,
  ArrowRight,ArrowLeft,Settings,Sun,Moon,UserRound,LogOut,Maximize,Minimize,FileCode2,Lightbulb,Undo2,Redo2,
  Copy,X,Check,CheckCheck,Square,Search,Play,ChevronRight,RotateCcw,NotebookPen,BookX,Shuffle,Eye,EyeOff,
  CircleHelp,Info,ArrowUpRight,LockKeyhole,FolderOpen,Terminal,Clipboard,Braces,Languages,Layers3,ListChecks,
  Star,LibraryBig,Expand,ArrowDownToLine,ArrowUpFromLine,TriangleAlert,FileJson,Flag,Timer};
export const A={home:null,user:null,lang:'en',page:'home',id:null,closing:false,leaving:false,flush:null,dispose:null};
export const $=(s,node=document)=>node.querySelector(s);
export const $$=(s,node=document)=>[...node.querySelectorAll(s)];
export const main=$('#main'),modal=$('#modal'),top=$('#top');
export const L=(en,zh)=>A.lang==='zh'?zh:en;
export const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const cached=new Map();
export function ic(name,n=18){
  if(!name)return '';
  const key=name+'-'+n;
  if(!cached.has(key)){
    const el=createElement(icons[name]||Info);
    el.setAttribute('aria-hidden','true');
    if(name==='Bookmark')el.setAttribute('fill','currentColor');
    el.setAttribute('height',n);el.setAttribute('width',n);
    cached.set(key,el.outerHTML);
  }
  return cached.get(key);
}
export const button=(act,label,icon='',cls='',extra='')=>`<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${ic(icon,16)}${esc(label)}</button>`;
export const tool=(act,title,icon,extra='')=>`<button type="button" class="iconBtn" data-act="${act}" title="${esc(title)}" aria-label="${esc(title)}" ${extra}>${ic(icon,19)}</button>`;
export const heading=(title,info='',right='')=>`<div class="heading"><div><h1>${esc(title)}</h1>${info?`<p class="muted">${esc(info)}</p>`:''}</div>${right}</div>`;
export const brand=()=>`<span class="brand"><svg viewBox="0 0 44 44" aria-hidden="true" width="37" height="37"><rect width="44" height="44" rx="12" fill="var(--ink)"/><path d="M27 12.5a12 12 0 1 0 0 19" stroke="white" fill="none" stroke-width="5.4" stroke-linecap="round"/><path d="m23 18 4 4-4 4m8 0h5" fill="none" stroke="#98f5ef" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>C Study <em>Workbench</em></span></span>`;
let timer;
export function toast(msg){
  const el=$('#status');clearTimeout(timer);el.textContent=msg;el.classList.add('on');
  timer=setTimeout(()=>el.classList.remove('on'),3300);
}
export function catchUI(error){toast(error?.message||L('Could not finish the action.','操作未能完成。'))}
export function showDialog(title,html,cls=''){
  modal.className=cls;
  modal.innerHTML=`<div class="dialog-heading"><h2 id="dialog-title">${esc(title)}</h2>${tool('close',L('Close','关闭'),'X')}</div><div class="dialog-body">${html}</div>`;
  if(!modal.open)modal.showModal();
  $('.dialog-body',modal).scrollTop=0;
}
export function confirmEdit(title,body,action){
  if(modal.open)return Promise.resolve(false);
  return new Promise(resolve=>{
    modal.returnValue='';
    showDialog(title,`<p class="prose">${esc(body)}</p><div class="row end">${button('close',L('Cancel','取消'))}<button type="button" class="btn primary" id="confirmChange">${esc(action)}</button></div>`);
    modal.addEventListener('close',()=>resolve(modal.returnValue==='ok'),{once:true});
    $('#confirmChange').onclick=()=>modal.close('ok');
  });
}
export async function copyText(value){
  await navigator.clipboard.writeText(value);
  toast(L('Copied','已复制'));
}
export const kindName=k=>({
  choice:L('Single choice','单选题'),multiple:L('Select all that apply','多选题'),fill:L('Fill in the blanks','填空题'),
  boolean:L('True or false','判断题'),lesson:L('Lesson','课程'),program:L('Program','编程题'),
  function:L('Function','函数题'),scratch:L('Scratchpad','自由编程')
}[k]||k);
export const qTitle=q=>q.kind==='scratch'?kindName(q.kind):q.title;
export const isTheory=q=>['choice','multiple','boolean','fill'].includes(q.kind);
export const isCode=q=>['function','program','scratch'].includes(q.kind);
export function stamp(time){return new Intl.DateTimeFormat(L('en-GB','zh-CN'),{dateStyle:'medium',timeStyle:'short'}).format(time)}
export function decodeMessage(msg=''){
  return A.lang==='en'?msg:({
    'A program is already running.':'程序正在运行。','Run stopped.':'运行已停止。','Sign in first.':'请先登录。',
    'Choose a c-study/v1 JSON file.':'请选择 c-study/v1 格式的 JSON 文件。',
    'Use 8 to 128 characters for your password.':'密码应为 8 到 128 个字符。',
    'That name is already in use.':'此用户名已存在。','Check your name and password.':'请核对账号和密码。',
    'Please wait a few seconds before trying again.':'请稍候再试。',
    'An ID belongs to a different item. Use a new ID for the changed item.':'相同编号已有不同内容。请使用新编号，原数据未被修改。',
    'Duplicate entries are not allowed.':'存在重复内容，请检查题目编号或选项。',
    'Enter C code up to 16 KiB and input up to 64 KiB.':'请输入 C 代码。源码上限为 16 KiB，输入上限为 64 KiB。',
    'The import limit is 8 MiB.':'文件上限为 8 MiB。','Expected UTF-8 JSON.':'请使用 UTF-8 编码的 JSON 文件。',
    'The local operation failed. Check the available space and try again.':'操作失败。请核对磁盘空间后重试。',
    'Check text length and encoding.':'请核对文本长度与编码。',
    'The file contains an unsupported field.':'文件包含不支持的字段。',
    'Choose a valid question count.':'请检查题量范围。','This exam has already closed.':'这份试卷已经结束。',
    'Invalid question selection.':'请重新选择题目。','Choose a lesson.':'请打开一节课程。',
    'This session changed. Reload the window.':'账号状态已变化，请重新加载窗口。'
  }[msg]||msg);
}
export async function api(path,data={},session=A.home?.session){
  let response,result;
  try{
    response=await fetch('api/'+path,{method:'POST',headers:{'content-type':'application/json','x-desk':session||''},body:JSON.stringify(data)});
    result=await response.json();
  }catch{throw Error(L('Could not reach the local app. Keep this window open and retry.','无法访问本机服务，请保留窗口后重试。'))}
  if(!response.ok)throw Error(decodeMessage(result.error));
  return result;
}
export const actions={close:async()=>{
  if(!modal.open)return;
  if(modal.classList.contains('settings')&&A.confirmSettings&&!await A.confirmSettings())return;
  modal.close('cancel');
}};
modal.addEventListener('cancel',e=>{
  if(e.target===modal&&modal.classList.contains('settings')){e.preventDefault();actions.close().catch(catchUI)}
});
modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)actions.close().catch(catchUI);
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(A.closing||!b||b.disabled||!actions[b.dataset.act])return;
  try{Promise.resolve(actions[b.dataset.act](b,e)).catch(catchUI)}catch(err){catchUI(err)}
});

import {createElement,MessageSquareText,DatabaseBackup,Palette,WrapText,Save,House,BookOpen,GraduationCap,CodeXml,Bookmark,Clock3,ChartNoAxesColumn,ClipboardCheck,
  Users,Upload,ArrowRight,ArrowLeft,Settings,Sun,Moon,UserRound,LogOut,Maximize,Minimize,FileCode2,Lightbulb,
  GitBranch,Tag,Scissors,TextSelect,Trash2,Printer,Globe,RefreshCw,Undo2,Redo2,Copy,X,Check,CheckCheck,Square,Search,Play,ChevronRight,RotateCcw,NotebookPen,BookX,Shuffle,
  Eye,EyeOff,CircleHelp,Info,ArrowUpRight,LockKeyhole,FolderOpen,Terminal,Clipboard,Braces,Languages,Layers3,
  ListChecks,Star,LibraryBig,Expand,ArrowDownToLine,ArrowUpFromLine,TriangleAlert,FileJson,Flag,Timer} from 'lucide';
const icons={MessageSquareText,DatabaseBackup,Palette,WrapText,Save,House,BookOpen,GraduationCap,CodeXml,Bookmark,Clock3,ChartNoAxesColumn,ClipboardCheck,Users,Upload,
  ArrowRight,ArrowLeft,Settings,Sun,Moon,UserRound,LogOut,Maximize,Minimize,FileCode2,Lightbulb,GitBranch,Tag,Scissors,TextSelect,Trash2,Printer,Globe,RefreshCw,Undo2,Redo2,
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
  const item=typeof msg==='string'&&msg.match(/^Item (\d+)\. (.+)$/);
  if(item&&A.lang==='zh')return '第 '+item[1]+' 条 · '+decodeMessage(item[2]);
  return A.lang==='en'?msg:({
    'Unable to open the library for this profile. Check the library folder and try again.':'无法打开当前账号的题库，请检查账号的题库文件夹后重试。',
    'Confirm which library to delete first.':'请先确认要删除的题库。',
    'Library not found. Reopen Manage libraries.':'找不到该题库，请重新打开题库管理。',
    'The library changed. Reopen Manage libraries and check the item count.':'题库内容已变化，请重新打开题库管理并确认。',
    'An exam in progress uses this library. Submit it before deleting the library.':'有未交卷的考试正在使用这份题库，请交卷后再删除。',
    'The library is in use. Try again shortly.':'题库暂时被占用，请稍后重试。',
    'Stop the program or wait for grading to finish.':'请先停止运行或等待评测结束。',
    'Submit your unfinished exam before deleting this account.':'有未交卷的考试，请交卷后再删除账号。',
    'Your exam is being submitted or graded. Please wait.':'考试正在交卷或评测，请稍后再试。',
    'Your exam status changed. Check the exam before continuing.':'考试状态已变化，请返回考试确认进度后再操作。',
    'Stop the running program or wait for the current task to finish.':'请先停止运行或等待当前操作完成。',
    'Leave the exam or submit it before changing accounts.':'请先暂离考试或交卷，再进行账号操作。',
    'This library belongs to a different profile.':'题库与当前账号不匹配，请检查题库文件。',
    'The original library is still safe. Check the copied questions and try again.':'原题库已保留。请检查复制的题目后重试。',
    'Unexpected files in this library folder. Move them elsewhere before deleting the account.':'题库文件夹中有其他文件。请先将这些文件移到安全位置，再删除账号。',
    'This item has conflicting explanations. Keep just one.':'同一道题提供了不同的解析，请只保留一份。',
    'A required field is empty.':'请填写所有必填项。',
    'Expected a JSON object.':'请检查 JSON 格式。每条记录都应包含字段和值。',
    'Unexpected number of entries.':'条目数量不符合要求，请检查导入文件。',
    'Unsupported item type.':'暂不支持这种题型。',
    'Use a short letter or number ID.':'请用简短的字母或数字填写编号。',
    'Add a sample or a local test.':'请至少添加一组样例或本地测试用例。',
    'Use true or false.':'判断题答案请使用 true 或 false。',
    'Answer index is outside the list of choices.':'答案编号超出了选项范围。',
    'This item does not accept quiz answers.':'这道题不能以理论题的方式提交。',
    'Invalid choice.':'请重新选择有效的选项。',
    'Stop the program or wait for grading to finish before deleting your account.':'请先停止运行或等待判分完成，再删除账号。',
    'Stop the program before signing out.':'请先停止运行，再退出账号。',
    'Choose a question or lesson.':'请选择一道题或一节课。',
    'Select a coding exercise.':'请选择一道编程题。',
    'Unknown action.':'无法执行此操作，请重试。',
    'Choose a problem to run tests.':'请先选择可以运行测试的题目。',
    'No samples are available.':'这道题没有可运行的样例。',
    'Unavailable':'页面暂时不可用，请重新打开应用。',
    'Local app only':'请在本机应用中操作。',
    'Sign out before changing profiles.':'切换账号前请先退出当前账号。',
    'Use a name of up to 32 characters.':'账号名最多可输入 32 个字符。',
    'Wait for grading to finish.':'请等待判分完成。',
    'Confirm deletion of your current account.':'请确认删除当前账号。',
    'Check your current password.':'当前密码不正确，请重新输入。',
    'Choose values from the settings panel.':'请在设置中重新选择有效选项。',
    'This item is not in your library.':'题库里没有这条内容。',
    'Invalid history page.':'请重新打开学习记录。',
    'No such record.':'找不到这条记录。',
    'Finish the current exam first.':'请先完成当前考试。',
    'Choose 1–100 questions and 1–240 minutes.':'请选择 1 至 100 道题，时长为 1 至 240 分钟。',
    'Select groups and question types.':'请选择题目范围和题型。',
    'No questions match these filters.':'没有符合筛选条件的题目。',
    'Unknown question.':'找不到这道题。',
    'Invalid input.':'输入有误，请检查后重试。',
    'No test cases are available.':'没有可运行的测试用例。',
    'Source exceeds 16 KiB.':'源码超过 16 KiB 上限。',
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
const profileTasks=new Set(['run','start','answer','grade-set','import','import-file','delete-library']);
const profileSaves=new Set(['settings','visit','edit','start','exam','answer','grade-set','import-file','delete-library']);
export function api(path,data={},session=A.home?.session){
  if(A.restored)return Promise.resolve({});
  const job=sendRequest(path,data,session);
  if(profileTasks.has(path)||path==='exam'&&data.finish){
    A.profileTasks=(A.profileTasks||0)+1;
    const release=()=>{A.profileTasks--};
    job.then(release,release);
  }
  if(profileSaves.has(path)){
    A.writes??=new Set();A.writes.add(job);
    const release=()=>A.writes.delete(job);
    job.then(release,release);
  }
  return job;
}
export async function saveWorkspace(){
  await Promise.all([A.flush?.(),A.savingPrefs,...(A.writes||[])]);
  while(A.writes?.size)await Promise.all([...A.writes]);
}
async function sendRequest(path,data,session){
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

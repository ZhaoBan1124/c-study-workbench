import {removalDialog,watchProfile,confirmProfileExit} from './study-tools.js';
import {languageOptions,english} from './locale.mjs';
import {leaveAfter,A,choose,$,$$,act,ic,esc,tool,actions,root,modal,dialog,close,api,toast,setAccount,highlight} from './ui.js';

const eye=key=>`<button class="seePass" type="button" data-password="${key}" aria-label="显示密码" title="显示密码">${ic('Eye',17)}</button>`;
const field=(id,label,pass=true,ph='',current=false)=>`<label class="idLabel" for="${id}">${label}</label>
<div class="idField">${ic(pass?'LockKeyhole':'UserRound',17)}
 <input type="${pass?'password':'text'}" id="${id}" autocomplete="${pass?(current?'current-password':'new-password'):'username'}" data-secret="${pass?1:0}" autocapitalize="off" spellcheck="false" maxlength="${pass?128:80}" placeholder="${esc(ph)}" required>${pass?eye(id):''}</div>`;
function eyes(area){
 $$('[data-password]',area).forEach(b=>b.onclick=()=>{
   const input=$('#'+b.dataset.password);
   const vis=input.type==='password';input.type=vis?'text':'password';
   b.innerHTML=ic(vis?'EyeOff':'Eye',17);b.setAttribute('aria-pressed',String(vis));
   b.title=vis?'隐藏密码':'显示密码';b.setAttribute('aria-label',b.title);
 });
}
function error(text){const e=$('#formMessage');if(e)e.textContent=text}
export async function authenticate(){
 const boot=await api('auth/boot');setAccount(boot);
 const lang=english?'en':'zh-CN';
 const applyAccountLanguage=async()=>{
    const result=await api('auth/language',{});
    if(result.language!==lang){location.reload();return new Promise(()=>{})}
 };
 if(boot.user)return applyAccountLanguage();
 document.body.classList.add('authOnly');
 document.title='登录 · C 语言复习';
 root.innerHTML=`<div class="gate"><section class="gateBox"><aside class="gateArt">
 <div class="gateBrand"><img src="mark.svg" alt="">C 语言复习</div>
 <div class="idArtBody"><h1>从读懂代码，<br>到自己写出来。</h1>
 <div class="promptDemo" aria-hidden="true"><div class="demoTop"><i></i><i></i><i></i><span>main.c</span></div>
 ${highlight('#include <stdio.h>\n\nint main(void) {\n    puts("Hello World!");\n    return 0;\n}',true)}
 <div class="demoResult">${ic('Terminal',17)}Hello World!${ic('CircleCheck',16)}</div></div></div>
 <div class="gateStats"><span>${ic('BookOpenText')}319 条理论题</span><i></i><span>${ic('CodeXml')}114 道编程题</span></div>
 </aside><div class="idForm" id="loginPanel"></div></section></div>`;
 return new Promise(resolve=>{
   let waiting=false;
   function draw(create,name=''){
     const panel=$('#loginPanel');
     panel.innerHTML=`<div class="mobileBrand"><img src="mark.svg" alt="">C 语言复习</div>
     <div class="loginTabs" role="group" aria-label="登录或创建账号">
       <button type="button" id="loginTab" aria-pressed="${!create}">登录</button>
       <button type="button" id="registerTab" aria-pressed="${create}">创建账号</button>
     </div>
     <h2>${create?(boot.first?'创建首个本地账号':'新建本地账号'):'登录本地账号'}</h2>
     <p class="gateCopy">${create?'每位用户的进度、草稿和错题单独保存。':boot.first?'首次使用，请先创建本地账号。':'输入本机账号，继续上次的复习。'}</p>
     <form id="identity" novalidate>
      ${field('username','账号名',false,create?'1 至 24 个字符':'输入账号名')}
      ${field('password','密码',true,create?'至少 8 个字符':'输入密码',!create)}
      ${create?field('repeat','确认密码',true,'再次输入密码'):''}
      <label class="idCheck"><input type="checkbox" id="automatic"><span>自动登录<small>仅在自己的电脑上勾选</small></span></label>
      <div id="formMessage" role="alert" aria-live="polite"></div>
      <button class="btn primary submitIdentity" type="submit" id="authSubmit">${create?'创建并登录':'登录'} ${ic('ArrowRight',16)}</button>
     </form>
     <div class="signFoot"><p class="gatePrivacy">${ic('HardDrive',14)}仅保存在本机，无需 PTA 账号</p>${choose('loginLanguage',languageOptions,lang,'语言','languageChoice')}</div>`;
     $('#username').value=name;
     $('#loginTab').onclick=()=>{if(!waiting&&create)draw(false,$('#username').value)};
     $('#registerTab').onclick=()=>{if(!waiting&&!create)draw(true,$('#username').value)};
     eyes(panel);
     $('#loginLanguage').onchange=async e=>{
       const el=e.currentTarget;
       if(waiting){el.value=lang;return}
       if(el.value===lang)return;
       waiting=true;el.disabled=true;
       try{
         await api('auth/language',{language:el.value});
         location.reload();
       }catch(err){waiting=false;el.value=lang;el.disabled=false;error(err.message)}
     };
     $('#identity').onsubmit=async e=>{
       e.preventDefault();if(waiting)return;
       const user=$('#username').value.trim(),password=$('#password').value,auto=$('#automatic').checked;
       if(!user)return error('请填写账号名。');
       if(!password)return error('请输入密码。');
       if(create&&(password.length<8||!password.trim()))return error('密码至少 8 个字符，不能全是空格。');
       if(create&&password!==$('#repeat').value)return error('两次输入的密码不一致。');
       error('');waiting=true;const submit=$('#authSubmit');submit.disabled=true;
       try{
         const r=await api(create?'auth/register':'auth/login',{name:user,password,auto});
         setAccount(r);
         if(r.warning)toast(r.warning,true);
         $('#identity').reset();document.body.classList.remove('authOnly');root.innerHTML='<div class="loading">正在读取个人题库…</div>';
         await applyAccountLanguage();resolve();
       }catch(e){error(e.message)}
       finally{waiting=false;submit.disabled=false}
     };
   }
   draw(boot.first);
   const removed=sessionStorage.getItem('profile-removed');
   if(removed){
     sessionStorage.removeItem('profile-removed');
     const notice=document.createElement('p');
     notice.id='removedNotice';notice.className='removedNotice';notice.setAttribute('role','status');
     notice.textContent=removed==='pending'?'账号已删除。部分文件正在使用，请关闭相关程序并重新启动本应用以完成清理。':'本机账号及其数据已删除。';
     $('#identity').before(notice);
   }
 });
}
function accountPhase(){
 if(A.locked)return 'paper';
 if(A.accountJob||A.closing||A.leaving||A.autoChanging)return 'saving';
 if(A.profileTasks||A.accountTask?.())return 'busy';
 if(A.active)return A.active.pendingAt||A.active.end<=Date.now()?'grading':'paused';
 return '';
}
function allowTransition(deleting=false){
 if(!A.user)return false;
 const phase=accountPhase();
 if(!phase||phase==='paused'&&!deleting)return true;
 error(phase==='paused'?'有未交卷的考试，请交卷后再删除账号。':phase==='paper'?'请先暂离考试或交卷，再进行账号操作。':
   phase==='grading'?'考试正在交卷或评测，请稍后再试。':'请先停止运行或等待当前操作完成。');
 return false;
}
async function switchAfterSave(action){
 if(!A.user||A.accountJob||A.leaving||A.closing)throw Error('请先完成当前保存或评测。');
 const owner=A.user;
 const job=leaveAfter(async()=>{
   if(A.user!==owner||A.locked)throw Error('考试状态已变化，请返回考试确认进度后再操作。');
   await action();
 });
 A.accountJob=job;
 try{if(!await job)throw Error('请先完成当前保存或评测。')}
 finally{A.accountJob=null}
}
actions.account=()=>{
 if(!A.user||A.closing||A.leaving||A.accountJob)return;
 dialog('我的账号',`<div class="userHead"><div class="profileIcon">${ic('UserRound',26)}</div>
 <div><strong>${esc(A.user.name)}</strong><p class="fine">本地账号 · 个人学习记录</p></div></div>
 <div id="accountState" class="accountState" role="status" hidden></div>
 <label class="idCheck autoManage"><input type="checkbox" id="changeAuto" ${A.user.auto?'checked':''}><span>下次自动登录<small>适用于当前 Windows 用户，退出或切换账号时取消。</small></span></label>
 <div class="userBtns">${(!A.code||A.suite)&&!A.locked?act('manageBanks',ic('FolderOpen',17)+'题库管理'+ic('ChevronRight',16),'userLine'):''}
 ${act('changePassword',ic('KeyRound',17)+'修改密码'+ic('ChevronRight',16),'userLine')}
 ${act('switchUser',ic('ArrowLeftRight',17)+'切换账号'+ic('ChevronRight',16),'userLine')}
 ${act('logout',ic('LogOut',17)+'退出登录','userLine exit')}
 </div>${act('deleteAccount',ic('Trash2',16)+'删除账号','deleteAccountLink')}
 <div id="formMessage" role="alert"></div>`,'userModal');
 const refresh=async()=>{
   const who=A.user,ex=A.active;
   const report=await api('auth/status');
   if(A.user===who&&A.active===ex&&!A.locked&&!report.exam&&!report.grading)A.active=null;
 };
 const update=watchProfile({modal,en:english,icon:ic,phase:accountPhase,refresh});
 const c=$('#changeAuto');c.onchange=async()=>{
   const val=c.checked;A.autoChanging=true;update();
   try{A.user=await api('auth/auto',{auto:val});error('');c.checked=A.user.auto}
   catch(err){c.checked=!val;error(err.message)}finally{A.autoChanging=false;update()}
 };
};
actions.deleteAccount=()=>{
 if(!allowTransition(true))return;
 removalDialog({modal,en:english,name:A.user.name,icon:ic,open:dialog,cancel:actions.account,
   details:'将一并删除学习进度、练习与考试记录、收藏、笔记、草稿、个人导入的题目和账号内的备份。',
   retained:'其他账号、内置题库和你另存到其他位置的副本不受影响。',
   remove:async current=>{
     let result;
     await switchAfterSave(async()=>{
       result=await api('auth/delete',{confirmed:true,current});
     });
     if(!result?.deleted)throw Error('未能删除账号，请重试。');
     setAccount({});
     sessionStorage.setItem('profile-removed',result.cleanupPending?'pending':'done');
     document.body.classList.add('authOnly');root.replaceChildren();
     modal.close();modal.replaceChildren();location.reload();
   }
 });
};
actions.switchUser=()=>signOut(true);
actions.logout=()=>signOut(false);
function signOut(switching){
 if(!allowTransition())return;
 const owner=A.user,keepExam=A.active?.id;
 confirmProfileExit({modal,en:english,icon:ic,esc,open:dialog,name:owner.name,switching,paused:!!keepExam,back:actions.account,
   leave:async()=>{
     if(A.user!==owner||A.locked||A.accountTask?.()||A.profileTasks)throw Error('请先完成当前保存或评测。');
     await switchAfterSave(()=>api('auth/exit',{keepExam}));
     setAccount({});sessionStorage.removeItem('resume-language');
     document.body.classList.add('authOnly');root.replaceChildren();close();location.reload();
   }});
}
actions.changePassword=()=>{
 if(!allowTransition())return;
 dialog('修改密码',`<form id="changePass" novalidate>
 ${field('oldPass','当前密码',true,'输入当前密码',true)}
 ${field('newPass','新密码',true,'至少 8 个字符')}
 ${field('againPass','确认新密码',true,'再次输入新密码')}
 <p class="fine">修改后需重新勾选自动登录。</p><div id="formMessage" role="alert"></div>
 <div class="dialogFoot">${act('account','返回','btn')}<button type="submit" class="btn primary">保存密码</button></div></form>`,'userModal');
 eyes(modal);
 $('#changePass').onsubmit=async e=>{
  e.preventDefault();
  const current=$('#oldPass').value,password=$('#newPass').value;
  if(!current||password.length<8)return error('请填写当前密码和至少 8 个字符的新密码。');
  if(password!==$('#againPass').value)return error('两次输入的新密码不一致。');
  const b=$('button[type=submit]',modal);b.disabled=true;
  try{await A.flush?.();await Promise.all([...A.saving]);
    setAccount(await api('auth/password',{current,password}));close();modal.innerHTML='';toast('密码已更新，自动登录已取消');
  }catch(e){error(e.message)}finally{b.disabled=false}
 };
};

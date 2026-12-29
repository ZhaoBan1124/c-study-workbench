import {connectCompanion} from './release-tools.js';
import {installMenu} from './study-tools.js';
import {installEditing,menuHistory} from './editing.js';
import {english} from './locale.mjs';
import {motionInit} from './motion.js';
import {A,actions,root,modal,applyUI,install,sync,esc,toast,ic,api,dialog,catchUI} from './ui.js';
import {launch} from './suite.js';
import {authenticate} from './login.js';
import {displayStart,installZoomKeys} from './display.js';
async function boot(){
 window.chrome?.webview?.postMessage('language|'+(english?'en':'zh-CN'));
 installZoomKeys();
 let closing=0,modalWasInert=false;
 function resume(){
   A.closing=false;closing=0;A.companion?.resume();root.inert=!!A.leaving;modal.inert=modalWasInert;
 }
 window.chrome?.webview?.addEventListener('message',async e=>{
   if(typeof e.data!=='string')return;
   const [op,request]=e.data.split('|');
   if(op==='cancelFlush'&&Number(request)===closing){resume();return}
   if(op!=='flush')return;
   const token=closing=Number(request)||1;
   modalWasInert=modal.inert;modal.inert=true;root.inert=true;A.closing=true;
   try{
     if(A.accountJob)await A.accountJob;
     else await A.flush?.();
     while(A.saving.length)await Promise.all([...A.saving]);
     if(closing===token)await A.companion?.leave();
     if(closing===token)window.chrome.webview.postMessage(request?'saved|'+token:'saved');
   }catch(err){
     if(closing!==token)return;
     resume();
     toast('未能完成保存。'+err.message,true);
     window.chrome.webview.postMessage('saveError|'+token);
   }
 });
 installMenu({icon:ic,english:()=>english,history:menuHistory,notify:toast,
  signed:()=>!!A.user&&!A.closing&&!A.leaving,exam:()=>!!A.locked,
  saveAll:async()=>{
    if(A.closing||A.leaving)return;
    await A.flush?.();while(A.saving.length)await Promise.all([...A.saving]);
    toast('已保存全部更改');
  },
  search:selection=>{if(A.user&&!modal.open)actions.search(selection)},
  refresh:async()=>{
    if(A.locked||A.closing||A.leaving)return;
    const state=A.languageState?.()||{view:A.view||'home'};
    await A.flush?.();await Promise.all([...A.saving]);
    if(!A.route){location.reload();return}
    const simple=['learn','theory','code'].includes(state.view);
    if(!simple)A.returnState=state;
    const before=root.firstElementChild;
    try{
       await A.route(state.view,state.view==='attempt'?state.id||'':'');
       if(root.firstElementChild!==before)toast('已刷新');
    }finally{if(!simple)A.returnState=null}
  }
 });
 await authenticate();
 await sync();
 if(A.suite){
   A.companion=connectCompanion({
     A,modal,root,actions,ic,esc,api,dialog,toast,version:__STUDY_VERSION__,english:()=>english,catchUI,
     logo:()=>'<img src="mark.svg" width="57" height="57" alt="">',
     flush:async()=>{await A.flush?.();while(A.saving.length)await Promise.all([...A.saving])},
     start:()=>A.route('learn'),license:()=>actions.licenseInfo(),history:()=>actions.devRoad(),
     resume:({page,id})=>{
       if(!['home','learn','code','theory','exam','stars','wrong','records','stats','developers'].includes(page))return;
       if(page==='code'&&A.byId.has(id))return A.route('open',id);
       return A.route(page,page==='learn'?id||'':'');
     }
   });
   await A.companion.enter();
 }
 motionInit();displayStart();
 document.body.classList.toggle('isCode',A.code);
 applyUI();installEditing();install();await launch();A.companion?.ready();
}
boot().catch(e=>{
 console.error(e);
 if(modal.open)modal.close();
 document.body.classList.remove('authOnly');
 root.innerHTML='<div class="blank"><h2>本地程序没有载入</h2><p>'+esc(e.message)+'</p><p>请重新打开启动程序，或检查“学习数据”目录是否可写。</p><button class="btn primary" type="button" id="retryStartup">重试</button></div>';
 root.querySelector('#retryStartup').onclick=()=>location.reload();
});

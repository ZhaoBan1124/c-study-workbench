import {A,$,ic,act,choose,actions,savePref,track,syncSide,toast,fullTool,modal} from './ui.js';

const presets=['1024x600','1024x768','1280x720','1280x800','1366x768','1440x900','1536x864','1600x900','1920x1080','1920x1200','2560x1440','2560x1600','2880x1620','3840x2160'];
const zooms=[75,80,85,90,95,100,110,115,125,135,150];
const defaults={mode:'auto',width:1280,height:800,zoom:100,unit:'px'};
const sizes=[['auto','自动适配'],['max','最大化'],...presets.map(v=>[v,v.replace('x',' × ')]),['custom','自定义大小']];
export function displayValue(data={}){
 const mode=sizes.some(([m])=>data?.mode===m)?data.mode:'auto';
 const width=Number(data?.width),height=Number(data?.height),zoom=Number(data?.zoom);
 const p=presets.includes(mode)?mode.split('x').map(Number):null;
 return {mode,width:p?.[0]||(Number.isInteger(width)&&width>=800&&width<=7680?width:1280),height:p?.[1]||(Number.isInteger(height)&&height>=540&&height<=4320?height:800),zoom:zooms.includes(zoom)?zoom:100,unit:'px'};
}
const native=()=>window.chrome?.webview;
const geometry=(w,h)=>w+' × '+h;
let facts=null,initialized=false,pending=0,seq=0,switching=false,work=Promise.resolve();
const requests=new Map();
const msg=(id,t)=>{const el=$('#'+id);if(el)el.textContent=t};
function updateFull(on){
 A.fullScreen=on;
 const el=$('#fullTool');
 if(el&&el.getAttribute('aria-pressed')!==String(on)){
   const focused=document.activeElement===el;
   el.outerHTML=fullTool();if(focused)$('#fullTool').focus({preventScroll:true});
 }
}
const fits=v=>!facts||['auto','max'].includes(v.mode)||(v.width<=facts.aw&&v.height<=facts.ah);
function describe(){
 if(!$('#screenNow'))return;
 if(!facts){
   msg('screenNow',native()?'正在获取窗口尺寸…':'浏览器可视区 '+geometry(innerWidth,innerHeight));
   msg('screenNative',native()?'':'请通过桌面程序调整窗口大小。');return;
 }
 const {w,h,aw,ah,z,sw,sh,dpi,full,max}=facts;
 msg('screenNow',(full?'全屏':max?'已最大化':'当前窗口')+' '+geometry(w,h)+' px');
 msg('screenScale','界面 '+z+'% · 系统 '+Math.round(dpi*100/96)+'%');
 msg('screenNative','屏幕 '+geometry(sw,sh)+' · 可用区域 '+geometry(aw,ah)+' px');
 const s=$('#displayMode');
 for(const option of s.options){
    if(!presets.includes(option.value))continue;
    const disabled=!fits(displayValue({mode:option.value}));
    if(option.disabled!==disabled||!option.dataset.fit){
      option.disabled=disabled;option.dataset.fit='1';
      option.textContent=option.value.replace('x',' × ')+(disabled?'（超出）':'');
    }
 }
 const zoom=Number($('#displayZoom').value);
 msg('sizeHelp',full?'当前为全屏。选择窗口尺寸将退出全屏。':z<zoom?'已自动缩小界面以显示完整操作区。放大窗口可以使用更高缩放。':'按实际像素调整应用窗口。超出可用区域的选项不可选。');
}
function receive(e){
 if(typeof e.data!=='string'||!e.data.startsWith('screen|'))return;
 const p=e.data.split('|').slice(1).map(Number);
 if(p.length!==13||!p.every(Number.isFinite))return;
 const [w,h,aw,ah,z,sw,sh,dpi,full,max,id,cw,ch]=p;
 if(!w||!h||!aw||!ah||!dpi)return;
 if(facts&&(facts.full!==!!full||facts.w!==w||facts.h!==h))msg('displayNotice','');
 facts={w,h,aw,ah,z,sw,sh,dpi,full:!!full,max:!!max,cw,ch};
 updateFull(facts.full);describe();
 const r=requests.get(id);
 if(r){requests.delete(id);clearTimeout(r.timer);r.resolve(facts)}
}
function send(value){
 const id=++seq;
 return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{requests.delete(id);reject(Error('窗口未确认调整，请重新打开桌面程序后再试。'))},3600);
    requests.set(id,{timer,resolve});
    try{native().postMessage(value+'|'+id)}
    catch(e){clearTimeout(timer);requests.delete(id);reject(e)}
 });
}
async function applyDisplay(v,zoomOnly=false){
 const mode=zoomOnly?'zoom':v.mode==='auto'?'auto':v.mode==='max'?'max':'size';
 if(native())return send(['display',mode,v.width,v.height,v.zoom].join('|'));
 if(mode==='size'||mode==='max')throw Error('浏览器不能调整本机窗口，请使用桌面版。');
 document.documentElement.style.zoom=v.zoom/100;describe();
 return null;
}
async function toggleFull(on){
 if(switching)return;
 switching=true;
 try{
   if(native()){
      const data=await send('fullscreen|'+Number(on));
      if(data.full!==on)throw Error('窗口状态没有切换，请重试。');
   }else if(on&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
   else if(!on&&document.exitFullscreen)await document.exitFullscreen();
   else throw Error('请用桌面程序打开全屏。');
   if(on)toast('已进入全屏，按 F11 或 Esc 退出');
 }catch(e){toast(e.message,true)}finally{switching=false}
}
actions.screenToggle=()=>toggleFull(!A.fullScreen);
let zoomIntent=0,zoomSerial=0,zoomKeysActive=false,loginScale=100;
let lastZoom={source:'',delta:0,stamp:0};
function moveZoom(delta,source){
 const now=performance.now();
 // A host accelerator and a DOM event can refer to the same press. Never merge two actual repeats.
 if(lastZoom.source&&lastZoom.source!==source&&lastZoom.delta===delta&&now-lastZoom.stamp<75){
   lastZoom.source='';return;
 }
 lastZoom={source,delta,stamp:now};
 const view=displayValue(A.ui.display);
 const requested=zoomIntent||(initialized?view.zoom:loginScale);
 const pivot=delta<0&&facts?.z&&!zoomIntent?Math.min(requested,facts.z):requested;
 const next=(delta>0?zooms:[...zooms].reverse()).find(z=>delta>0?z>pivot:z<pivot);
 if(!next)return;
 if(!initialized){
   loginScale=next;
   if(native())native().postMessage('display|zoom|1280|800|'+next+'|0');
   else document.documentElement.style.zoom=next/100;
   return;
 }
 const turn=++zoomSerial;
 zoomIntent=next;
 if($('#displayZoom'))$('#displayZoom').value=String(next);
 applySelected({...view,zoom:next},true,true).then(()=>{
   if(turn!==zoomSerial)return;
   zoomIntent=0;
   if($('#displayZoom'))$('#displayZoom').value=String(displayValue(A.ui.display).zoom);
 });
}
export function installZoomKeys(){
 if(zoomKeysActive)return;
 zoomKeysActive=true;
 document.addEventListener('keydown',e=>{
   if(!e.ctrlKey||e.isComposing||e.altKey||e.metaKey)return;
   let direction=0;
   if(e.key==='+'||e.key==='='||e.code==='NumpadAdd'||e.code==='Equal')direction=1;
   else if(e.key==='-'||e.key==='−'||e.code==='NumpadSubtract'||e.code==='Minus')direction=-1;
   if(!direction)return;
   e.preventDefault();e.stopImmediatePropagation();moveZoom(direction,'dom');
 },true);
 native()?.addEventListener('message',e=>{
   if(e.data==='zoomStep|1')moveZoom(1,'native');
   else if(e.data==='zoomStep|-1')moveZoom(-1,'native');
 });
}
export function displayStart(){
 if(!initialized){
   initialized=true;
   native()?.addEventListener('message',receive);
   document.addEventListener('fullscreenchange',()=>{if(!native())updateFull(!!document.fullscreenElement)});
   document.addEventListener('keydown',e=>{
     if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
     if(e.key==='F11'||(A.fullScreen&&e.key==='Escape'&&!modal.open&&!$('.localFind')&&!$('#codingApp.editorMax')&&!$('.cm-tooltip-autocomplete'))){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)actions.screenToggle();
     }
   },true);
   window.addEventListener('resize',()=>{
      syncSide();clearTimeout(pending);pending=setTimeout(()=>{describe();A.onUI?.()},110);
   });
 }
 const pref=displayValue(A.ui.display);
 work=applyDisplay(pref).then(data=>{
    if(data&&!fits(pref)){
       // Old larger presets or a move to a smaller display must never leave an unreachable window.
       const safe={...defaults,zoom:pref.zoom};A.ui.display=safe;
       return applyDisplay(safe);
    }
 }).catch(e=>toast(e.message,true));
}
export function displayMarkup(){
 const saved=displayValue(A.ui.display);
 const v=fits(saved)?saved:{...defaults,zoom:saved.zoom};
 return `<section class="displayPrefs"><div class="row spread wrap">
 <strong class="row">${ic('Monitor',17)} 窗口分辨率</strong>${choose('displayMode',sizes,v.mode,'窗口分辨率')}
 </div>
 <div class="customSize row" id="customSize" ${v.mode==='custom'?'':'hidden'}><label>宽度<input id="windowW" type="number" min="800" max="7680" step="1" value="${v.width}"></label><span>×</span><label>高度<input id="windowH" type="number" min="540" max="4320" step="1" value="${v.height}"></label></div>
 <div class="row spread"><span>界面缩放</span>${choose('displayZoom',zooms.map(n=>[n,n+'%'+(n===100?'（默认）':'')]),v.zoom,'界面缩放')}</div>
 <div class="screenDetails"><div class="row spread"><b id="screenNow"></b><span class="fine" id="screenScale"></span></div><div class="fine" id="screenNative"></div></div>
 <p class="fine" id="sizeHelp">选择预设后立即调整。自定义尺寸请点“应用尺寸”。</p>
 <div id="displayError" role="alert"></div>
 <div class="row spread sizeActions"><span id="displayNotice" aria-live="polite"></span><div class="row">${act('defaultDisplay','还原默认','btn small') }${act('applyDisplay','应用尺寸','btn primary small',v.mode==='custom'?'':'hidden')}</div></div></section>`;
}
const clearNote=()=>{msg('displayError','');msg('displayNotice','')};
export function displayReady(){
 describe();native()?.postMessage('screen');
 const m=$('#displayMode');
 m.onchange=()=>{
   clearNote();$('#customSize').hidden=m.value!=='custom';
   $('[data-act=applyDisplay]').hidden=m.value!=='custom';
   if(m.value==='custom'){
     if(facts&&A.ui.display?.mode!=='custom'){
        $('#windowW').value=Math.max(800,Math.min(facts.w,facts.aw,7680));
        $('#windowH').value=Math.max(540,Math.min(facts.h,facts.ah,4320));
     }
     msg('displayNotice','输入尺寸后点应用');$('#windowW').select();return;
   }
   actions.applyDisplay();
 };
 for(const key of ['#windowW','#windowH']){
   $(key).oninput=clearNote;
   $(key).onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();actions.applyDisplay()}};
 }
 $('#displayZoom').onchange=()=>{
   zoomIntent=Number($('#displayZoom').value);
   const serial=++zoomSerial;
   return applySelected({...displayValue(A.ui.display),zoom:zoomIntent},true).then(()=>{if(serial===zoomSerial)zoomIntent=0});
 };
}
function applySelected(v,zoomOnly=false,quiet=false){
 const pane=$('.displayPrefs');clearNote();
 if(!quiet)msg('displayNotice','正在应用…');
 const show=(id,t)=>{if($('.displayPrefs')===pane)msg(id,t)};
 work=work.then(async()=>{
   if(zoomOnly)v={...displayValue(A.ui.display),zoom:v.zoom};
   if(!zoomOnly&&!fits(v))throw Error('超过当前屏幕可用范围，最大 '+geometry(facts.aw,facts.ah)+' px。');
   const r=await applyDisplay(v,zoomOnly);
   if(r&&!zoomOnly&&!['auto','max'].includes(v.mode)&&(v.width!==r.w||v.height!==r.h))throw Error('窗口实际为 '+geometry(r.w,r.h)+' px，请选择可用范围内的尺寸。');
   if(r&&v.mode==='max'&&!zoomOnly&&!r.max)throw Error('没有切换到最大化。');
   const old=A.ui.display;
   A.ui.display=v;
   try{await savePref('ui',A.ui)}
   catch(e){A.ui.display=old;throw Error('窗口已调整，偏好保存失败。'+e.message)}
   show('displayError','');
   if(!quiet)show('displayNotice',r?'已应用 '+geometry(r.w,r.h):'已保存缩放');
   describe();
 }).catch(e=>{show('displayNotice','');show('displayError',e.message)});
 return track(work);
}
actions.applyDisplay=()=>{
 clearNote();
 const v={mode:$('#displayMode').value,width:+$('#windowW').value,height:+$('#windowH').value,zoom:+$('#displayZoom').value};
 if(v.mode==='custom'&&(!Number.isInteger(v.width)||v.width<800||v.width>7680||!Number.isInteger(v.height)||v.height<540||v.height>4320)){
   msg('displayError','宽度须为 800～7680 的整数，高度须为 540～4320 的整数。');return;
 }
 return applySelected(displayValue(v));
};
actions.defaultDisplay=()=>{
 zoomIntent=0;++zoomSerial;
 $('#displayMode').value='auto';$('#windowW').value=defaults.width;$('#windowH').value=defaults.height;$('#displayZoom').value=100;$('#customSize').hidden=true;$('[data-act=applyDisplay]').hidden=true;
 return applySelected({...defaults});
};
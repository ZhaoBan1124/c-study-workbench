import {askApply} from './study-tools.js';
import {A,L,$,$$,saveWorkspace,ic,button,actions,modal,showDialog,api,toast,catchUI} from './ui.js';
import {clock,bindEffects} from './frame.js';

const native=window.chrome?.webview;
const system=matchMedia('(prefers-color-scheme: dark)');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const effects=bindEffects(document,clock);
const colors={
  blue:['#3159dd','#a2baff'],teal:['#007769','#79e0ca'],violet:['#7041c7','#cbb1ff'],
  rose:['#ad3862','#ffa8c6'],amber:['#926006','#f7cf6a'],slate:['#4d5e75','#bccce3'],
  sky:['#086e9d','#88d7fa'],leaf:['#437229','#b1dd89']
};
let screenHz=0,zoom=100,actualZoom=100,fullscreen=false,sequence=0;
export const isDark=()=>A.home?.prefs?.theme==='dark'||((A.home?.prefs?.theme||'system')==='system'&&system.matches);
const send=value=>native?.postMessage(value);
function scale(mode='zoom'){
  const [w,h]=mode.split('x').map(Number);
  if(native)send(['display',w&&h?'size':mode,w||1280,h||800,zoom,++sequence].join('|'));
  else {document.documentElement.style.zoom=String(zoom/100);actualZoom=zoom}
  if($('#scaleValue'))$('#scaleValue').textContent=actualZoom+'%';
}
function tune(){
  clock.configure(A.home?.prefs?.hz||0,screenHz);
  effects();
}
export function repaint(changeWindow=false){
  const prefs=A.home?.prefs;
  const dark=isDark();
  document.documentElement.dataset.mode=dark?'dark':'light';
  document.documentElement.style.setProperty('--accent',colors[prefs?.accent||'blue'][+dark]);
  document.documentElement.lang=A.lang==='zh'?'zh-CN':'en';
  send('language|'+(A.lang==='zh'?'zh-CN':'en'));
  send(dark?'caption|#181e2a|#e4eaf7|1|#303948':'caption|#edf2fa|#202b43|0|#d7e0ee');
  tune();
  if(changeWindow){zoom=prefs?.zoom??100;scale(prefs?.window||'auto')}
}
export function applyPrefs(update){
  const h=A.home;
  Object.assign(h.prefs,update);
  const settings={...h.prefs};
  A.savingPrefs=(A.savingPrefs||Promise.resolve()).catch(()=>{}).then(()=>api('settings',settings,h.session));
  return A.savingPrefs;
}
function zoomBy(n){
  if(!A.home?.signed)return;
  const base=n<0&&actualZoom<zoom?Math.ceil(actualZoom/5)*5:zoom;
  zoom=Math.min(175,Math.max(65,base+n));
  scale();
  applyPrefs({zoom}).catch(catchUI);
}
actions.zoomIn=()=>zoomBy(5);
actions.zoomOut=()=>zoomBy(-5);
actions.fullscreen=async()=>{
  if(native)send('fullscreen|'+(+!fullscreen)+'|'+(++sequence));
  else if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
const updateFull=()=>{
  const el=$('[data-act=fullscreen]');if(!el)return;
  el.setAttribute('aria-pressed',String(fullscreen));
  el.title=fullscreen?L('Exit full screen','退出全屏'):L('Full screen','全屏');
  el.setAttribute('aria-label',el.title);
  el.innerHTML=ic(fullscreen?'Minimize':'Maximize',19);
};
document.addEventListener('fullscreenchange',()=>{fullscreen=!!document.fullscreenElement;updateFull()});
native?.addEventListener('message',async e=>{
  const [type,...values]=String(e.data).split('|');
  if(type==='refresh'){screenHz=Number(values[0])||0;tune()}
  if(type==='screen'){
    actualZoom=Number(values[4])||100;fullscreen=values[8]==='1';updateFull();
    if($('#scaleValue'))$('#scaleValue').textContent=actualZoom+'%';
  }
  if(type==='zoomStep')zoomBy(Number(values[0])*5);
  if(type==='flush'){
    A.closing=true;
    try{
      if(A.removing)await A.removing;
      else await saveWorkspace();
      await A.companion?.leave();
      if(A.closing)send('saved|'+values[0]);
    }catch(err){A.closing=false;catchUI(err);send('saveError|'+values[0])}
  }
  if(type==='cancelFlush'){A.closing=false;A.companion?.resume()}
});
system.addEventListener('change',()=>{repaint();A.updateTheme?.()});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&fullscreen&&!$('dialog[open],.localFind'))actions.fullscreen();
  if(!e.ctrlKey||e.altKey||e.isComposing||!['+','=','-','_'].includes(e.key))return;
  e.preventDefault();zoomBy(e.key==='-'||e.key==='_'?-5:5);
},true);
const option=(key,label,on)=>`<option value="${key}" ${String(key)===String(on)?'selected':''}>${label}</option>`;
actions.settings=()=>{
  const p=A.home.prefs;
  const rates=[...new Set([30,48,60,75,90,100,120,144,165,180,200,240,280,300,320,Math.round(screenHz),p.hz])].filter(n=>n>=30&&n<=320).sort((a,b)=>a-b);
  const dimensions=['1024x640','1280x720','1366x768','1440x900','1600x900','1920x1080','2560x1440'];
  const custom=!['auto','max',...dimensions].includes(p.window);
  const [w,h]=p.window.split('x').map(Number);
  const names=[L('Blue','蓝色'),L('Teal','青色'),L('Violet','紫色'),L('Rose','玫红'),L('Amber','琥珀'),L('Slate','灰蓝'),L('Sky','天蓝'),L('Leaf','草绿')];
  showDialog(L('Settings','设置'),`${A.companion?.panelLinks()||''}
    <label class="formRow">${L('Language','语言')}<select id="language">${option('zh','简体中文',p.language)+option('en','English',p.language)}</select></label>
    <label class="formRow">${L('Appearance','外观')}<select id="theme">${option('system',L('Use system setting','跟随系统'),p.theme)+option('light',L('Light','浅色'),p.theme)+option('dark',L('Dark','深色'),p.theme)}</select></label>
    <fieldset class="swatches"><legend>${L('Accent color','主题色')}</legend>
      ${Object.entries(colors).map(([name,pair],i)=>`<label title="${names[i]}"><input type="radio" name="accent" aria-label="${names[i]}" value="${name}" ${p.accent===name?'checked':''}><span style="--day:${pair[0]};--night:${pair[1]}"></span></label>`).join('')}
    </fieldset>
    ${native?`<label class="formRow">${L('Window size','窗口大小')}<select id="windowSize">${option('auto',L('Automatic','自动适配'),p.window)+option('max',L('Maximized','最大化'),p.window)+dimensions.map(n=>option(n,n.replace('x',' × '),p.window)).join('')+option('custom',L('Custom','自定义'),custom?'custom':p.window)}</select></label>
    <div class="cols" id="sizeFields" ${custom?'':'hidden'}><label>${L('Width (px)','宽度（像素）')}<input id="widthPx" type="number" required min="800" max="7680" value="${w||1280}"></label><label>${L('Height (px)','高度（像素）')}<input id="heightPx" type="number" required min="540" max="4320" value="${h||800}"></label></div>`:''}
    <div class="formRow"><span>${L('Zoom','界面缩放')}</span><div class="row">${button('zoomOut','−')}<span id="scaleValue">${actualZoom}%</span>${button('zoomIn','+')}</div></div>
    <label class="formRow">${L('Refresh rate','刷新率')}<select id="rate">${option(0,L('Automatic','自动')+(screenHz?' · '+Math.round(screenHz)+' Hz':''),p.hz)+rates.map(n=>option(n,n+' Hz',p.hz)).join('')}</select></label>
    <div class="row spread wrap"><label class="check"><input type="checkbox" id="smooth" ${p.smooth?'checked':''}>${L('Smooth scrolling','平滑滚动')}</label>${button('apply',L('Apply settings','应用设置'),'Check','primary')}</div>
    ${!A.inPaper?`<div class="row wrap spread margin">${button('manageBanks',L('Manage libraries','题库管理'),'FolderOpen','small')}</div>`:''}
    `,'settings');
  const done=$('.dialog-heading [data-act=close]');
  done.className='btn primary small';done.title=done.textContent=L('Done','完成');done.setAttribute('aria-label',done.title);
  let confirming=false;
  A.confirmSettings=async()=>{
    if(confirming)return false;
    if(!$('#rate')||Number($('#rate').value)===p.hz&&$('#smooth').checked===p.smooth)return true;
    confirming=true;
    try{
      const result=await askApply(modal,A.lang==='en');
      if(result==='apply')await actions.apply();
      return result==='discard';
    }finally{confirming=false}
  };
  if(native)$('#windowSize').onchange=()=>{$('#sizeFields').hidden=$('#windowSize').value!=='custom'};
};
actions.apply=async()=>{
  const updated={language:$('#language').value,theme:$('#theme').value,accent:$('input[name=accent]:checked').value,
    window:$('#windowSize')?.value||'auto',hz:Number($('#rate').value),smooth:$('#smooth').checked};
  if(updated.window==='custom'){
    for(const field of [$('#widthPx'),$('#heightPx')])if(!field.reportValidity())return;
    updated.window=Number($('#widthPx').value)+'x'+Number($('#heightPx').value);
  }
  await A.flush?.();
  const old={...A.home.prefs};
  try{await applyPrefs(updated)}catch(e){A.home.prefs=old;throw e}
  A.lang=updated.language;repaint(true);
  await A.refresh();
  toast(L('Settings applied','设置已应用'));
};
actions.theme=async()=>{
  const theme=isDark()?'light':'dark';
  await applyPrefs({theme});repaint();A.updateTheme?.();
};
send('refresh');
// Drive only app-owned animations and scroll positions. Keep native selection, zoom
// gestures, text entry and scrollbars intact. Never change the desktop display mode.
let scroll=null;
function tick(t){
  if(!scroll)return;
  const {el,target,start}=scroll;
  if(!el.isConnected||!A.home?.prefs?.smooth||reduced.matches){scroll=null;return}
  scroll.t??=t;
  const part=Math.min(1,(t-scroll.t+8)/148);
  el.scrollTop=start+(target-start)*(1-(1-part)**3);
  scroll.last=el.scrollTop;
  if(part<1&&Math.abs(target-scroll.last)>.5)scroll.handle=clock.request(tick);
  else {el.scrollTop=target;scroll=null}
}
function stop(){if(scroll)clock.cancel(scroll.handle);scroll=null}
for(const type of ['pointerdown','keydown','touchstart'])document.addEventListener(type,stop,{passive:true,capture:true});
document.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.shiftKey||e.defaultPrevented||!e.cancelable||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!A.home?.signed||e.target.closest('select,input'))return;
  if((!A.home.prefs.smooth&&!clock.capped)||reduced.matches)return;
  let el=e.target;
  while(el){
    if(el.scrollHeight>el.clientHeight&&/(auto|scroll)/.test(getComputedStyle(el).overflowY)){
      if(e.deltaY>0?el.scrollTop+el.clientHeight<el.scrollHeight-1:el.scrollTop>0)break;
    }
    el=el.parentElement;
  }
  if(!el)return;
  e.preventDefault();
  const delta=e.deltaY*(e.deltaMode===1?30:e.deltaMode===2?el.clientHeight:1);
  const from=scroll?.el===el&&Math.sign(scroll.target-el.scrollTop)===Math.sign(delta)&&
    Math.abs((scroll.last??scroll.start)-el.scrollTop)<2?scroll.target:el.scrollTop;
  stop();
  const target=Math.max(0,Math.min(el.scrollHeight-el.clientHeight,from+delta));
  scroll={el,start:el.scrollTop,target};
  scroll.handle=clock.request(t=>{if(!scroll)return;if(!A.home.prefs.smooth){el.scrollTop=target;scroll=null}else tick(t)});
},{capture:true,passive:false});

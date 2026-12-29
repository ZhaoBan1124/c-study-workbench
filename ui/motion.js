import {askApply} from './study-tools.js';
import {english} from './locale.mjs';
import {A,$,ic,choose,root,modal,savePref} from './ui.js';
import {clock,MAX_HZ,requestPaint,cancelPaint,bindEffects} from './frame.js';

// Screen information is read-only. A saved target, a pending choice and the
// current application limit are deliberately separate values.
let screenHz=0,peak=0,available=[],session=null,installed=false;
let draft=null,fineUntil=0,writing=false,applied=0,smoothing=true,effects=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const bridge=()=>window.chrome?.webview;
const valid=x=>Number.isFinite(x)&&x>=15&&x<=1000;
const common=[30,48,60,75,90,100,120,144,165,180,200,240,280,300,MAX_HZ];
const savedRate=()=>valid(+A.ui.scrollHz)?Math.min(MAX_HZ,Math.round(+A.ui.scrollHz)):0;
const maxOption=()=>Math.min(MAX_HZ,Math.round(peak)||Math.round(screenHz)||MAX_HZ);
const active=()=>smoothing&&!reduce.matches;
function label(selector,text){
 const el=$(selector);if(el&&el.textContent!==text)el.textContent=text;
}
function options(selected=applied){
 const native=Math.round(screenHz),top=maxOption();
 const slots=new Set([...common,...available.map(Math.round),native,top].filter(n=>valid(n)&&n<=top));
 if(applied)slots.add(applied);
 if(selected)slots.add(selected);
 return [[0,'自动跟随'+(native?' · '+Math.min(MAX_HZ,native)+' Hz':'')],
   ...[...slots].sort((a,b)=>a-b).map(n=>[n,n+' Hz'+(n>top?'（已限速）':'')])];
}
function different(d){return d.hz!==applied||d.smooth!==smoothing}
function refreshClock(){
 cancel();
 clock.configure(applied,screenHz);
 effects?.();
}
function paint(){
 const d=draft;
 if(!d||!d.sel.isConnected||!modal.open)return;
 const {sel,box,apply,prev,next}=d;
 const pairs=options(d.hz),signature=JSON.stringify(pairs);
 if(sel.dataset.options!==signature){
   sel.replaceChildren(...pairs.map(([n,text])=>{
     const item=new Option(text,n,false,d.hz===n);
     item.disabled=n>maxOption();
     return item;
   }));
   sel.dataset.options=signature;
 }
 sel.value=String(d.hz);
 box.checked=d.smooth;box.disabled=writing;
 // A frame limit applies even with smoothing off and with reduced motion.
 sel.disabled=writing;
 const choices=pairs.map(([n])=>n).filter(n=>n<=maxOption());
 d.low=choices.filter(n=>n<d.hz).at(-1);
 d.high=choices.find(n=>n>d.hz);
 prev.disabled=writing||d.low===undefined;
 next.disabled=writing||d.high===undefined;
 const native=Math.round(screenHz),dirty=different(d),limited=native&&d.hz>native;
 const real=screenHz||applied?Number(clock.hz.toFixed(2))+' Hz':'自动跟随';
 label('#activeHz',real);
 const note=limited?`当前屏幕自动限速至 ${native} Hz。`:
    reduce.matches?'系统已开启减少动态效果。刷新率仍会生效。':'';
 label('#scrollNote',note);
 $('#scrollNote').hidden=!note;
 apply.disabled=writing||!dirty;
 apply.setAttribute('aria-busy',String(writing));
 apply.classList.toggle('primary',dirty&&!writing);
 label('#applyMotion span',writing?'正在应用…':'应用设置');
 $('#pendingMotion').hidden=!dirty||writing;
 $('#motionError').hidden=!d.error;
 label('#motionError',d.error);
}
function changed(e){
 if(typeof e.data!=='string'||!e.data.startsWith('refresh|'))return;
 const [,hz,hi,choices='']=e.data.split('|');
 const n=valid(+hz)?+hz:0;
 const list=choices.split(',').map(Number).filter(valid);
 const max=Math.max(Math.round(n),valid(+hi)?+hi:0,...list);
 if(screenHz!==n||peak!==max||available.join()!==list.join()){
   screenHz=n;peak=max;available=list;
   refreshClock();paint();
 }
}
function cancel(){
 const a=session;if(!a)return;
 cancelPaint(a.id);session=null;
 a.el.classList.remove('wheeling');
}
function step(t){
 const a=session;if(!a)return;
 if(!a.el.isConnected||document.hidden||a.inside!==modal.open){cancel();return}
 if(a.direct){
   a.el.scrollTop=a.to;
   cancel();return;
 }
 const dt=t-a.last;
 if(a.frames&&dt>Math.max(34,clock.period*2.25))a.start+=dt-Math.max(16.7,clock.period);
 const u=Math.min(1,Math.max(0,(t-a.start)/a.duration));
 const e=u*(a.v0+u*(3-2*a.v0+u*(a.v0-2)));
 const next=a.from+(a.to-a.from)*e;
 if(a.frames&&dt>0)a.speed=(next-a.current)/dt;
 a.current=next;
 a.el.scrollTop=next;
 a.last=t;a.frames++;
 if(u>=1){cancel();return}
 a.id=requestPaint(step);
}
const panes='.scrollPage,.gate,.railBody,#statement,.qScroll,.qLayout,.split,.modalBody,#sheet,#consoleBody,.cm-scroller,.examHistory,.tbl,textarea,.compileLog,.ioBox,.guideTopics,.caseTabs,pre';
function scrollPane(e){
 for(const el of e.composedPath()){
    if(el===document.body)break;
    if(el.nodeType!==1||!el.matches(panes))continue;
    const max=el.scrollHeight-el.clientHeight;
    if(max<=1)continue;
    const style=getComputedStyle(el);
    if(!/auto|scroll/.test(style.overflowY))continue;
    const y=el.scrollTop;
    if((e.deltaY<0?y>.3:y<max-.3)||session?.el===el)return {el,max,y};
    if(style.overscrollBehaviorY!=='auto')break;
 }
 return null;
}
function move(el,y,destination,follow=false,direct=false){
 if(!follow)cancel();
 const a=session,t=performance.now();
 const from=follow&&!direct?a.current:y;
 const distance=destination-from;
 if(Math.abs(distance)<.001){cancel();return}
 const next=a||{el,id:0,inside:modal.open,current:y,frames:0,last:t,speed:0,direct};
 next.from=from;next.to=destination;next.start=next.frames?next.last:t;
 next.duration=Math.min(230,128+Math.sqrt(Math.abs(distance))*3);
 next.v0=Math.max(.82,Math.min(2.1,next.speed*next.duration/distance));
 if(!a){
    session=next;if(!direct)el.classList.add('wheeling');
    next.id=requestPaint(step);
 }
}
function wheel(e){
 if(!e.cancelable||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>.1||
    e.target.closest?.('select,input,.cm-tooltip,[data-native-wheel]')){cancel();return}
 const notch=Math.abs(e.wheelDeltaY||0);
 const fine=e.deltaMode===0&&(Math.abs(e.deltaY)<50||(notch&&Math.abs(notch/120-Math.round(notch/120))>.015));
 if(fine)fineUntil=performance.now()+90;
 const direct=!active()||!!fine||(e.deltaMode===0&&performance.now()<fineUntil);
 // High resolution input is never eased twice. When capped, collect its deltas
 // for the next scheduled paint instead of letting it bypass the limit.
 if(direct&&!clock.capped){cancel();return}
 const p=scrollPane(e);if(!p){cancel();return}
 const {el,max,y}=p,delta=e.deltaY*(e.deltaMode===1?20:e.deltaMode===2?el.clientHeight:1);
 const prior=session;
 const follow=prior&&prior.el===el&&prior.direct===direct&&Math.abs(prior.current-y)<2&&
    (direct||Math.sign(prior.to-y)===Math.sign(delta));
 const destination=Math.max(0,Math.min(max,(follow?prior.to:y)+delta));
 if(destination===y&&!follow){cancel();return}
 e.preventDefault();
 move(el,y,destination,!!follow,direct);
}
export function revealAnswer(target){
 if(!target)return;
 const pane=target.closest('.qScroll');
 if(!pane||pane.scrollHeight<=pane.clientHeight||!active()){
    target.scrollIntoView({block:'nearest',behavior:'instant'});return;
 }
 const area=pane.getBoundingClientRect(),rect=target.getBoundingClientRect();
 const by=rect.top<area.top||rect.height>area.height?rect.top-area.top:Math.max(0,rect.bottom-area.bottom);
 const y=pane.scrollTop;
 if(by)move(pane,y,Math.max(0,Math.min(y+by,pane.scrollHeight-pane.clientHeight)));
}

export function motionInit(){
 if(installed)return;installed=true;
 applied=savedRate();smoothing=A.ui.smoothWheel!==false;
 effects=bindEffects(document,clock);
 refreshClock();
 for(const area of [root,modal])area.addEventListener('wheel',wheel,{passive:false,capture:true});
 for(const k of ['keydown','pointerdown','touchstart'])document.addEventListener(k,cancel,{capture:true,passive:true});
 reduce.addEventListener('change',()=>{cancel();paint()});
 document.addEventListener('visibilitychange',()=>{
   cancel();clock.reset();
   if(!document.hidden)bridge()?.postMessage('refresh');
 });
 modal.addEventListener('close',()=>{cancel();if(!modal.open)draft=null});
 bridge()?.addEventListener('message',changed);
 bridge()?.postMessage('refresh');
}
export function motionMarkup(){
 return `<section class="motionPrefs" aria-labelledby="rateHeading">
   <div class="row spread wrap motionHead">
     <strong class="row" id="rateHeading">${ic('Activity',17)} 刷新率</strong>
     <span class="rateCurrent" role="status">当前生效 <b id="activeHz"></b></span>
   </div>
   <div class="ratePicker" role="group" aria-labelledby="rateHeading">
     <button type="button" id="prevRate" aria-label="上一档刷新率" title="上一档刷新率">${ic('ChevronLeft',17)}</button>
     ${choose('scrollHz',options(),applied,'刷新率')}
     <button type="button" id="nextRate" aria-label="下一档刷新率" title="下一档刷新率">${ic('ChevronRight',17)}</button>
   </div>
   <div class="fine" id="scrollNote" hidden></div>
   <div class="motionActions row">
     <label class="wheelSwitch"><span>平滑滚动</span><input type="checkbox" role="switch" id="smoothWheel" ${smoothing?'checked':''}></label>
     <span id="pendingMotion" role="status" hidden>更改待应用</span>
     <button type="button" class="btn small" id="applyMotion" disabled>${ic('Check',15)}<span>应用设置</span></button>
   </div>
   <div class="fine" id="motionError" role="alert" hidden></div>
 </section>`;
}
async function applyMotion(d){
 if(draft!==d||writing||!different(d))return;
 writing=true;d.error='';
 const prior={scrollHz:A.ui.scrollHz,smoothWheel:A.ui.smoothWheel};
 const settings=A.ui;
 settings.scrollHz=d.hz;settings.smoothWheel=d.smooth;
 paint();
 try{
   await savePref('ui',settings);
   applied=d.hz;smoothing=d.smooth;
   refreshClock();
 }catch(err){
   Object.assign(settings,prior);
   d.error='刷新率设置未能保存，请重试。'+err.message;
 }finally{
   writing=false;
   if(draft!==d&&draft){draft.hz=applied;draft.smooth=smoothing}
   paint();
 }
}
export function motionReady(){
 const sel=$('#scrollHz'),box=$('#smoothWheel');
 if(!box||!sel)return;
 A.confirmSettings=confirmMotion;
 const d=draft={sel,box,hz:applied,smooth:smoothing,error:'',
      prev:$('#prevRate'),next:$('#nextRate'),apply:$('#applyMotion')};
 const change=n=>{
   if(draft!==d||writing)return;
   if(n!==undefined)d.hz=n;
   d.smooth=box.checked;d.error='';paint();
 };
 sel.onchange=()=>change(+sel.value);
 box.onchange=()=>change();
 d.prev.onclick=()=>change(d.low);
 d.next.onclick=()=>change(d.high);
 d.apply.onclick=()=>applyMotion(d);
 paint();bridge()?.postMessage('refresh');
}

export async function confirmMotion(){
 const d=draft;
 if(!modal.open||!d||!d.sel.isConnected)return true;
 if(writing||d.prompt)return false;
 if(!different(d))return true;
 d.prompt=true;
 try{
   const result=await askApply(modal,english);
   if(draft!==d||result==='cancel')return false;
   if(result==='apply')await applyMotion(d);
   else {d.hz=applied;d.smooth=smoothing;d.error='';paint()}
   return !different(d)&&!d.error;
 }finally{d.prompt=false}
}

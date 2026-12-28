// The display is read only. All app-driven motion shares one deadline and one
// browser callback. Keep the browser's timing APIs intact for independent measurements.
export const MAX_HZ=320;
export class FrameClock {
 constructor(schedule=fn=>requestAnimationFrame(fn),unschedule=id=>cancelAnimationFrame(id)){
    this.schedule=schedule;this.unschedule=unschedule;
    this.jobs=new Map();this.sequence=0;this.ticket=null;this.delivering=false;
    this.tick=t=>this.present(t);
    this.configure(0,0);
 }
 configure(requested,native){
    const rate=n=>Number.isFinite(n)&&n>=15&&n<=1000?n:0;
    this.selected=rate(requested);
    this.display=rate(native);
    this.hz=Math.min(MAX_HZ,this.selected||MAX_HZ,this.display||MAX_HZ);
    this.capped=this.display?this.hz+.5<this.display:!!this.selected;
    this.period=1000/this.hz;
    this.slack=.42*1000/(this.display||MAX_HZ);
    this.reset();
 }
 reset(){this.last=null;this.deadline=null}
 request(fn){
    const handle=++this.sequence;
    this.jobs.set(handle,fn);
    if(this.ticket===null&&!this.delivering)this.ticket=this.schedule(this.tick);
    return handle;
 }
 cancel(handle){
    this.jobs.delete(handle);
    if(!this.jobs.size&&this.ticket!==null){
       this.unschedule(this.ticket);this.ticket=null;
    }
 }
 present(t){
    this.ticket=null;
    if(!this.jobs.size)return;
    // Anchor to a stable timeline, not "now + interval". On a 165 Hz display,
    // 30 Hz spans 5.5 refreshes. Alternate 5 and 6 instead of rounding every gap to 6.
    if(this.last===null||t<this.last||t-this.last>Math.max(100,3*this.period))this.deadline=t;
    if(t+this.slack<this.deadline||t===this.last){
        this.ticket=this.schedule(this.tick);return;
    }
    // A short rendering stall can span several deadlines. Dropping the
    // entire remainder loses cadence even when there are enough callbacks.
    // Keep at most three ticks (40 ms), and never paint twice in one frame.
    const debt=Math.min(3*this.period,40);
    this.deadline=Math.max(this.deadline+this.period,t-debt);
    this.last=t;
    this.delivering=true;
    const end=this.sequence;
    for(const [id,callback] of this.jobs){
       if(id>end)break;
       this.jobs.delete(id);
       try{callback(t)}catch(e){queueMicrotask(()=>{throw e})}
    }
    this.delivering=false;
    if(this.jobs.size&&this.ticket===null)this.ticket=this.schedule(this.tick);
 }
}
export const clock=new FrameClock();
export const requestPaint=fn=>clock.request(fn);
export const cancelPaint=id=>clock.cancel(id);

// Capture only animations that belong to the app. No polling of the entire DOM,
// no replacement of CSS properties, no sleeping or busy wait on the UI thread.
export function bindEffects(doc,clock){
 const running=new Map();
 let pending=null;
 function advance(t){
    pending=null;
    for(const [animation,info] of running){
       const el=animation.effect?.target;
       if(!el||!el.isConnected||animation.playState==='idle'||animation.playState==='finished'){
          running.delete(animation);continue;
       }
       const time=Math.max(0,t-info.start);
       if(time>=info.duration){
          running.delete(animation);
          animation.finish();
       }else animation.currentTime=time;
    }
    if(running.size)pending=clock.request(advance);
 }
 function pause(animation){
    if(!clock.capped||running.has(animation)||animation.playState!=='running')return;
    if(!animation.transitionProperty&&animation.animationName!=='spin')return;
    const end=animation.effect.getComputedTiming().endTime;
    if(!(end>0))return;
    const start=(doc.timeline.currentTime??performance.now())-(animation.currentTime||0);
    animation.pause();
    running.set(animation,{start,duration:end});
    if(pending===null)pending=clock.request(advance);
 }
 function capture(e){
    if(!clock.capped||!e.target.getAnimations)return;
    for(const item of e.target.getAnimations({subtree:!!e.pseudoElement}))pause(item);
 }
 doc.addEventListener('animationstart',capture,true);
 doc.addEventListener('transitionrun',capture,true);
 return ()=>{
    if(clock.capped){
       for(const item of doc.getAnimations?.()||[])pause(item);
       return;
    }
    if(pending!==null)clock.cancel(pending);
    pending=null;
    for(const animation of running.keys())if(animation.playState==='paused')animation.play();
    running.clear();
 };
}

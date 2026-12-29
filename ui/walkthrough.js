import {wording} from './locale.mjs';
import {$,$$,ic,act,esc,dialog,modal,highlight} from './ui.js';
import {traceData} from './trace-data.mjs';
const countText=(u,i)=>`第 ${i+1} 步，共 ${u.walk.length} 步`;
const frame=(u,i)=>traceData.get(u.key)?.[i]||{lines:[],source:'',detail:''};
const text=s=>esc(s).replace(/【([^】]+)】/g,'<code>$1</code>');
const state=(i,step)=>i===step?'current':i<step?'walkPassed':'';
const nextLabel=(u,i)=>i+1===u.walk.length?'重新推演'+ic('RotateCcw',15):'下一步'+ic('ChevronRight',15);
function caption(u,i){
 const [name,description]=u.walk[i],f=frame(u,i);
 return `<div class="row spread wrap"><strong>${text(name)}</strong><small class="walkLine">${wording.exampleLine(f.source,f.lines)}</small></div>
   <div class="walkValue">${esc(f.detail)}</div><p>${text(description)}</p>`;
}
function controls(u,i){
 return `<div class="row stepDots" role="group" aria-label="选择推演步骤">${u.walk.map(([title],j)=>act('courseStep',`<span>${j+1}</span>`,state(j,i),`data-step="${j}" aria-label="第 ${j+1} 步 · ${esc(title)}" title="${esc(title)}" aria-pressed="${i===j}"`)).join('')}</div>
 <div class="traceText" aria-live="polite" aria-atomic="true">${caption(u,i)}</div>
 <div class="walkHands row spread">
  ${act('courseStep',ic('ChevronLeft',15)+'上一步','btn small plain',`data-step="${i-1}" data-walk-prev ${i===0?'disabled':''}`)}
  ${act('courseStep',nextLabel(u,i),'btn small tint',`data-step="${(i+1)%u.walk.length}" data-walk-next`)}
 </div>`;
}
export function traceSummary(u,i){
 return `<div class="row spread wrap"><h3>${act('courseTraceJump',ic('Layers',17)+'手算推演'+ic('Expand',14),'walkOpen','aria-haspopup="dialog" title="打开推演，对照原始代码查看每一步"')}</h3>
 <span class="fine" data-walk-count>${countText(u,i)}</span></div>
 <p class="fine">跟着原始示例，推算代码每一步会得到什么。点数字切换步骤，点标题对照代码。</p>
 ${controls(u,i)}`;
}
function follow(u,i){
 const f=frame(u,i);
 const pre=$('.walkSource .snippet',modal);if(!pre)return;
 const rows=$$('.ln',pre);
 rows.forEach((row,j)=>row.classList.toggle('walkHere',f.lines.includes(j+1)));
 const row=rows[f.lines[0]-1];if(!row)return;
 const target=row.getBoundingClientRect(),box=pre.getBoundingClientRect();
 const top=Math.min(...f.lines.map(n=>rows[n-1]?.getBoundingClientRect().top??target.top));
 const bottom=Math.max(...f.lines.map(n=>rows[n-1]?.getBoundingClientRect().bottom??target.bottom));
 if(top<box.top+5||bottom>box.bottom-5){
    const fits=bottom-top<box.height-14;
    pre.scrollTop+=fits?(top+bottom-box.height)/2-box.top:target.top-box.top-12;
 }
}
function paint(el,u,i){
 $('[data-walk-count]',el).textContent=countText(u,i);
 $$('.stepDots button',el).forEach((b,j)=>{
   b.className=state(j,i);b.setAttribute('aria-pressed',String(i===j));
 });
 $('.traceText',el).innerHTML=caption(u,i);
 const previous=$('[data-walk-prev]',el),next=$('[data-walk-next]',el);
 previous.dataset.step=i-1;previous.disabled=i===0;
 next.dataset.step=(i+1)%u.walk.length;next.innerHTML=nextLabel(u,i);
}
export function chooseStep(w,to,changed){
 if(!w||!Number.isInteger(to)||to<0||to>=w.u.walk.length||w.d.tab!=='read')return;
 const block=$('#courseTrace');if(!block)return;
 const popup=modal.open&&modal.classList.contains('walkDialog');
 const el=popup?modal:block,button=$('.stepDots button[data-step="'+to+'"]',el);
 const active=document.activeElement;
 w.d.step=to;changed();
 paint(block,w.u,to);
 if(popup){paint(modal,w.u,to);follow(w.u,to)}
 if(active?.disabled)button.focus({preventScroll:true});
}
function showIO(title,raw){
 return `<div><small>${title}</small><pre>${raw?esc(raw):'（无）'}</pre></div>`;
}
export function openTrace(w,changed){
 if(!w||w.d.tab!=='read')return;
 const {u,d}=w;
 dialog('手算推演',`<div class="walkLead"><div class="row spread wrap"><h3>${esc(u.title)}</h3><span data-walk-count>${countText(u,d.step)}</span></div>
  <p class="fine">用原始示例的输入，对照高亮行推算结果。${u.example!==d.demo||u.demo.input!==d.demoIn?'你修改过的代码或输入会保留，实际结果请点“运行示例”。':'你可以使用 ← 和 → 切换步骤。'}</p></div>
 <div class="walkGrid">
  <div class="walkSource"><div class="row spread"><b>${ic('CodeXml',16)} 原始代码</b><span>main.c</span></div>${highlight(u.example,true)}</div>
  <section class="walkAside">
   ${controls(u,d.step)}
   <div class="walkIO">${showIO('示例输入',u.demo.input)}${showIO('最终输出',u.demo.output)}</div>
   ${traceData.get(u.key)?.some(f=>/[·↵]/.test(f.detail))?'<small class="walkKey">推演中的 · 表示一个空格，↵ 表示换行。</small>':''}
  </section>
 </div>`,'walkDialog');
 const wrap=$('.modalBody',modal);
 const btn=()=>$('.stepDots .current',wrap);
 wrap.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return;
    const to={ArrowRight:d.step+1,ArrowLeft:d.step-1,Home:0,End:u.walk.length-1}[e.key];
    if(to==null)return;
    e.preventDefault();
    chooseStep(w,Math.max(0,Math.min(u.walk.length-1,to)),changed);
    btn().focus({preventScroll:true});
 });
 const resize=new ResizeObserver(()=>{if(modal.open&&wrap.isConnected)follow(u,d.step)});
 resize.observe($('.walkSource .snippet',wrap));
 modal.addEventListener('close',()=>resize.disconnect(),{once:true});
 btn().focus({preventScroll:true});follow(u,d.step);
}

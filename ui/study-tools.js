import {pinyin} from 'pinyin-pro';
import {EditorView} from '@codemirror/view';
import {undoDepth,redoDepth} from '@codemirror/commands';

// Keep one searchable reading for each Chinese phrase and fall back to the
// isolated character readings. Selection ranges always use original UTF-16 offsets.
const han=/\p{Script=Han}/u;
const roman=new Map(),index=new Map();
const lower=s=>String(s??'').normalize('NFKC').toLowerCase();
const compact=s=>s.replace(/[\s·_-]+/g,'');
const fold=s=>s.normalize('NFD').replace(/u\u0308|u:/g,'v').replace(/\p{M}|['’]/gu,'');
export function clearIndex(){index.clear()}
function character(c){
 if(!roman.has(c)){
   const readings=pinyin(c,{toneType:'none',multiple:true,type:'array'}).map(fold);
   roman.set(c,{one:readings[0]||c,multiple:readings.length>1});
 }
 return roman.get(c);
}
function phrase(text){
 const chars=Array.from(text),base=chars.map(character);
 const single=base.map(c=>c.one);
 if(chars.length<2||!base.some(c=>c.multiple))return {chars,primary:single,single};
 const primary=pinyin(text,{toneType:'none',type:'array'}).map(fold);
 if(primary.length!==chars.length)return {chars,primary:single,single};
 for(let i=0;i<chars.length;i++){
    // Distinguish a row of text from running a program, and a retry from weight.
    const c=chars[i],next=chars[i+1],last=chars[i-1];
    if(c==='行'&&(/[换折多单空每首末整另]/.test(last||'')||/[首尾号数距列]/.test(next||'')&&!/[运执进]/.test(last||'')))primary[i]='hang';
    if(c==='重'&&/[做置启试写排设命连]/.test(next||''))primary[i]='chong';
 }
 return {chars,primary,single};
}
function words(text){
 // Keep adjacent labels separate during pronunciation, then remove separators.
 const terms=text.split(/(\p{Script=Han}{1,256})/gu);
 let full='',short='',alt='',altShort='';
 const syllables=[];
 for(let i=0;i<terms.length;i++){
   const word=terms[i];if(!word)continue;
   if(i%2===0){
      const s=compact(word);
      full+=s;alt+=s;short+=s;altShort+=s;
   }else{
      const {primary,single}=phrase(word);
      syllables.push(primary);
      for(let j=0;j<primary.length;j++){
         full+=primary[j];alt+=single[j];
         short+=primary[j][0];altShort+=single[j][0];
      }
   }
 }
 return {full,short,syllables,alt:full===alt?'':alt,altShort:short===altShort?'':altShort};
}
function tokens(src){
 if(index.has(src))return index.get(src);
 const text=lower(src),plain=compact(text);
 const result={text,plain,sounds:null};
 if(index.size>=5000)index.clear();
 if(text.length<=12000)index.set(src,result);
 return result;
}
// One insertion, deletion, substitution or transposition in a contiguous span.
function closeSpan(hay,q,offset){
 const n=q.length;if(!n||hay.length-offset<n-1)return 0;
 let i=0;while(i<n&&hay[offset+i]===q[i])i++;
 if(i===n)return n;
 const rest=q.slice(i+1),at=offset+i;
 if(at<hay.length&&hay.startsWith(rest,at+1))return n;
 if(i+1<n&&hay[at]===q[i+1]&&hay[at+1]===q[i]&&hay.startsWith(q.slice(i+2),at+2))return n;
 if(hay.startsWith(q.slice(i),at+1))return n+1;
 return hay.startsWith(rest,at)?n-1:0;
}
function near(hay,q){
 if(q.length<4||q.length>64||!(/^[a-z0-9]+$/.test(q)||han.test(q)))return false;
 for(let i=0;i<=hay.length-q.length+1;i++){
   if(hay[i]!==q[0]&&hay[i]!==q[1]&&hay[i+1]!==q[1])continue;
   if(closeSpan(hay,q,i))return true;
 }
 return false;
}
// Two edits are only considered for longer Latin queries. With at most two
// mistakes one of five disjoint chunks still occurs literally (a swap may
// affect two chunks). Only check nearby offsets, never every substring.
function nearLong(hay,q){
 const n=q.length;if(n<9||n>64||hay.length<n-2||!/^[a-z]+$/.test(q))return false;
 function walk(at,i,budget){
    while(i<n&&hay[at]===q[i]){at++;i++}
    if(i===n)return true;
    if(!budget||hay.length-at<n-i-budget)return false;
    if(hay[at]===q[i+1]&&hay[at+1]===q[i]&&walk(at+2,i+2,budget-1))return true;
    return walk(at+1,i+1,budget-1)||walk(at+1,i,budget-1)||walk(at,i+1,budget-1);
 }
 const visited=new Set();
 for(let part=0;part<5;part++){
    const start=Math.floor(part*n/5),chunk=q.slice(start,Math.floor((part+1)*n/5));
    for(let pos=hay.indexOf(chunk);pos>=0;pos=hay.indexOf(chunk,pos+1)){
       for(let j=Math.max(0,pos-start-2);j<=Math.min(pos-start+2,hay.length-n+2);j++){
          if(visited.has(j))continue;
          visited.add(j);
          if(walk(j,0,2))return true;
       }
    }
 }
 return false;
}
// Fuzzy pinyin must start and end on syllable boundaries. Otherwise a
// short query can match fragments of several unrelated Chinese words.
function closePinyin(groups,q){
 if(q.length<4||q.length>64||!/^[a-z]+$/.test(q))return false;
 const limit=q.length>=9?2:1;
 for(const parts of groups){
    if(parts.length<2)continue;
    for(let i=0;i+1<parts.length;i++){
       if(parts[i][0]!==q[0]&&parts[i][0]!==q[1]&&parts[i][1]!==q[1])continue;
       let token=parts[i];
       for(let j=i+1;j<parts.length;j++){
          token+=parts[j];
          if(token.length>q.length+limit)break;
          if(token.length<q.length-limit)continue;
          if(closeSpan(token,q,0)===token.length||limit===2&&nearLong(token,q))return true;
       }
    }
 }
 return false;
}
export function queryParts(term){return lower(term).trim().split(/\s+/).filter(Boolean)}
export function matchScore(source,query){
 const parts=Array.isArray(query)?query:queryParts(query);
 if(!parts.length)return 1;
 const v=tokens(source);let score=0,approximate=false;
 for(const part of parts){
   const key=compact(part);
   if(v.text===part){score+=140;continue}
   if(v.text.startsWith(part)){score+=105;continue}
   if(v.text.includes(part)){score+=90;continue}
   if(key&&v.plain.includes(key)){score+=83;continue}
   const py=/^[a-z0-9]+$/.test(key)?key:fold(key);
   if(py.length>=2&&han.test(v.text)){
     const {full,short,alt,altShort,syllables}=v.sounds??=words(v.text);
     if(full===py){score+=116;continue}
     if(full.includes(py)||alt.includes(py)){score+=76;continue}
     if(short===py){score+=99;continue}
     if(short.includes(py)||altShort.includes(py)){score+=61;continue}
     if(closePinyin(syllables,py)){score+=32;approximate=true;continue}
   }
   approximate=true;
   if(near(v.plain,key))score+=35;
   else if(nearLong(v.plain,key))score+=24;
   else return 0;
 }
 return approximate?Math.min(35,score):score;
}
// A literal match, full spelling or initials take precedence over a guessed typo.
export function bestMatches(list,rank){
 const threshold=list.some(item=>rank(item)>=60)?60:1;
 return list.filter(item=>rank(item)>=threshold);
}
// Approximate matches may be inspected in the find panel but never replaced.
export function similarRanges(src,query){
 const q=String(query).toLowerCase().trim(),result=[];
 if(!q||q.length>64||q.length<2||src.length>160000)return result;
 const hay=src.toLowerCase();if(hay.length!==src.length)return result;
 const py=fold(compact(q));
 if(/^[a-z]{2,}$/.test(py)&&han.test(hay)){
    const spans=new Map();
    for(const run of hay.matchAll(/\p{Script=Han}+/gu)){
       // A small overlap also covers matches crossing a chunk boundary in long notes.
       const chars=Array.from(run[0]);let at=run.index;
       for(let base=0;base<chars.length&&spans.size<300;base+=192){
          const part=chars.slice(base,base+256),{primary,single}=phrase(part.join(''));
          const scan=letters=>{
             const offsets=new Map();let str='',i=at;
             for(let k=0;k<part.length;k++){
               offsets.set(str.length,i);str+=letters[k];i+=part[k].length;
             }
             offsets.set(str.length,i);
             for(let p=str.indexOf(py);p>=0&&spans.size<300;p=str.indexOf(py,p+1)){
               const from=offsets.get(p),to=offsets.get(p+py.length);
               if(from!=null&&to!=null)spans.set(from,{from,to});
             }
          };
          scan(primary);
          if(primary!==single)scan(single);
          scan(primary.map(item=>item[0]));
          if(part.length<256)break;
          at+=part.slice(0,192).join('').length;
       }
       if(spans.size>=300)break;
    }
    for(const item of [...spans.values()].sort((a,b)=>a.from-b.from)){
       if(!result.length||result.at(-1).to<=item.from)result.push(item);
    }
 }
 if(result.length||q.length<4||!/^[a-z0-9_]+$/.test(q))return result;
 for(const m of hay.matchAll(/[a-z_][a-z_0-9]*/g)){
   if(Math.abs(m[0].length-q.length)>1)continue;
   const length=closeSpan(m[0],q,0);
   if(length===m[0].length)result.push({from:m.index,to:m.index+length});
   if(result.length===300)break;
 }
 return result;
}
export function localDateKey(d){
 const pad=x=>String(x).padStart(2,'0');
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}
export function sevenDays(){
 const now=new Date();now.setHours(12,0,0,0);
 return Array.from({length:7},(_,i)=>{
    const date=new Date(now);date.setDate(now.getDate()-6+i);
    return {key:localDateKey(date),short:(date.getMonth()+1)+'/'+date.getDate(),today:i===6,t:0,c:0,l:0,wins:0};
 });
}
export function weeklyMarkup(days,en){
 const tr=(zh,us)=>en?us:zh;
 const all=days.reduce((a,d)=>({t:a.t+d.t,c:a.c+d.c,l:a.l+d.l,wins:a.wins+d.wins}),{t:0,c:0,l:0,wins:0});
 const total=d=>d.t+d.c+d.l;
 const labels=[tr('理论','Theory'),tr('编程','Coding'),tr('课程','Lessons')];
 const names=['t','c','l'];
 const caption=d=>names.map((k,i)=>labels[i]+' '+d[k]).join(' · ');
 const attempts=all.t+all.c;
 const ring=d=>`<span class="activityRing${total(d)?'':' noActivity'}" style="--p1:${100*d.t/(total(d)||1)}%;--p2:${100*(d.t+d.c)/(total(d)||1)}%"><b>${total(d)}</b></span>`;
 return `<section class="sevenDays"><div class="weeklyHeader"><h2>${tr('近七天练习量','Last seven days')}</h2>
  <div class="activityLegend">${names.map((k,i)=>`<span><i class="ring${i}"></i>${labels[i]} <b>${all[k]}</b></span>`).join('')}</div></div>
 <div class="activityStrip">${days.map(d=>`<button type="button" class="dayOpen${d.today?' today':''}" data-act="openStudyDay" data-day="${d.key}" aria-label="${d.key} · ${caption(d)}" title="${caption(d)}">${ring(d)}<strong>${d.today?tr('今天','Today'):d.short}</strong></button>`).join('')}</div>
 <div class="activityText"><span>${tr('点日期查看明细。理论和编程按计分次数统计，课程按天去重。','Choose a day for details. Each graded attempt counts. Lessons count once per day.')}</span>
 <span>${tr('答对或通过','Passed')} <b>${all.wins} / ${attempts}</b></span></div></section>`;
}

// Keep unsaved choices in the settings panel until a decision is made.
export function askApply(parent,en){
 const existing=parent.querySelector('dialog.ratePrompt');
 if(existing?.open)return Promise.resolve('cancel');
 return new Promise(resolve=>{
   const tr=(zh,us)=>en?us:zh,confirm=document.createElement('dialog');
   confirm.className='ratePrompt';
   confirm.setAttribute('aria-labelledby','ratePromptTitle');
   confirm.innerHTML=`<h3 id="ratePromptTitle">${tr('保存刷新率设置？','Save refresh settings?')}</h3>
     <p>${tr('刷新率或平滑滚动有尚未应用的更改。','You have unapplied changes to the refresh rate or smooth scrolling.')}</p>
     <div><button value="cancel">${tr('取消','Cancel')}</button><button value="discard">${tr('不保存','Discard')}</button><button value="apply" class="confirmRate" autofocus>${tr('保存并应用','Save and apply')}</button></div>`;
   parent.append(confirm);
   const done=v=>{confirm.remove();resolve(v||'cancel')};
   confirm.addEventListener('close',e=>{e.stopPropagation();done(confirm.returnValue)},{once:true});
   confirm.addEventListener('cancel',e=>e.stopPropagation());
   confirm.addEventListener('click',e=>{
     e.stopPropagation();
     if(e.target.matches('button'))confirm.close(e.target.value);
   });
   confirm.showModal();
 });
}

// Menu actions operate only on the control that opened the menu. We never
// read clipboard text until the user explicitly invokes Paste.
export function installMenu({english,history,search,help,save,notify}){
 let panel=null,owner=null;
 function hide(focus=false){
   if(!panel)return;
   panel.remove();panel=null;
   if(focus&&owner?.isConnected)owner.focus({preventScroll:true});
   owner=null;
 }
 const outside=e=>{if(panel&&!panel.contains(e.target))hide()};
 document.addEventListener('pointerdown',outside,true);
 document.addEventListener('scroll',outside,true);
 window.addEventListener('resize',()=>hide());window.addEventListener('blur',()=>hide());
 document.addEventListener('close',()=>hide(),true);
 document.addEventListener('keydown',e=>{
    if(!panel)return;
    if(e.key==='Tab'){hide();return}
    if(!['ArrowDown','ArrowUp','Escape','Enter','Home','End'].includes(e.key)){if(!e.ctrlKey&&!e.metaKey)hide();return}
    e.preventDefault();e.stopImmediatePropagation();
    if(e.key==='Escape'){hide(true);return}
    const list=[...panel.querySelectorAll('button:not(:disabled)')];
    if(!list.length)return;
    let at=list.findIndex(b=>b.classList.contains('menuFocus'));
    if(e.key==='Enter'){if(at>=0)list[at].click();return}
    const next=e.key==='Home'?0:e.key==='End'?list.length-1:at<0&&e.key==='ArrowUp'?list.length-1:(at+(e.key==='ArrowDown'?1:-1)+list.length)%list.length;
    for(const b of list)b.classList.toggle('menuFocus',b===list[next]);
    list[next].scrollIntoView({block:'nearest'});
 },true);
 document.addEventListener('contextmenu',e=>{
    e.preventDefault();hide();
    if(!e.target?.closest||e.target.closest('dialog.ratePrompt'))return;
    const tr=(zh,us)=>english()?us:zh;
    const cm=e.target.closest('.cm-editor'),view=cm?EditorView.findFromDOM(cm):null;
    const field=e.target.closest('textarea,input:not([type]),input[type=text],input[type=password],input[type=search],input[type=email]');
    const target=view?.contentDOM||field;
    const privateField=field&&(field.type==='password'||field.dataset.secret==='1'||/password/.test(field.autocomplete));
    const dialog=e.target.closest('dialog[open]');
    const selected=target?null:getSelection();
    const selection=privateField?'':view?view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to):
      field?field.value.slice(field.selectionStart,field.selectionEnd):selected?.toString()||'';
    const editable=!!target&&!target.readOnly&&!target.disabled&&!view?.state.readOnly&&!target.closest('[inert]');
    const from=field?.selectionStart,to=field?.selectionEnd;
    const rows=[];
    const add=(title,key,fn,disabled=false)=>rows.push({title,key,fn,disabled});
    const change=insert=>{
       if(view){
         view.dispatch({...view.state.replaceSelection(insert),scrollIntoView:true,userEvent:insert?'input.paste':'delete.cut'});view.focus();
       }else{
         const n=field.maxLength;
         if(n>=0)insert=insert.slice(0,Math.max(0,n-field.value.length+to-from));
         field.focus({preventScroll:true});field.setSelectionRange(from,to);
         if(!document.execCommand(insert?'insertText':'delete',false,insert)){
           field.setRangeText(insert,from,to,'end');
           field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:insert?'insertFromPaste':'deleteByCut'}));
         }
       }
    };
    if(editable&&!privateField){
       const state=history(target);
       if(state){
         add(tr('撤销','Undo'),'Ctrl+Z',()=>state.step(false),!(view?undoDepth(view.state):state.back));
         add(tr('重做','Redo'),'Ctrl+Y',()=>state.step(true),!(view?redoDepth(view.state):state.forward));
       }
       add(tr('剪切','Cut'),'Ctrl+X',async()=>{
          await navigator.clipboard.writeText(selection);
          if(target.isConnected&&(view?view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to):field.value.slice(from,to))===selection)change('');
       },!selection);
    }
    if(!privateField&&(target||selection))add(tr('复制','Copy'),'Ctrl+C',()=>navigator.clipboard.writeText(selection),!selection);
    if(editable)add(tr('粘贴','Paste'),'Ctrl+V',async()=>{
       const text=await navigator.clipboard.readText();
       if(text&&target.isConnected&&document.activeElement===target)change(text);
    });
    if(target&&!target.disabled)add(tr('全选','Select all'),'Ctrl+A',()=>{
       if(view)view.dispatch({selection:{anchor:0,head:view.state.doc.length}});
       else field.select();
    });
    if(!dialog&&!privateField&&target&&save&&target.closest('.cm-editor,.textPad,.coursePlan,.studyNotes,[data-note-panel],.paperEditor,.editor-tools')){
       add(tr('保存','Save'),'Ctrl+S',()=>save(target));
    }
    if(!dialog&&!target){
       if(search)add(selection?tr('搜索所选内容','Search selection'):tr('全局搜索','Search everywhere'),'Ctrl+K',()=>search(selection.slice(0,120)));
       if(help)add(tr('使用教程','User guide'),'',()=>help());
    }
    if(!rows.length)return;
    owner=target||document.activeElement;
    panel=document.createElement('div');panel.className='studyMenu';panel.setAttribute('role','menu');
    panel.onpointerdown=ev=>ev.preventDefault();
    for(const row of rows){
       const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');
       b.textContent=row.title;b.disabled=!!row.disabled;
       const hint=document.createElement('kbd');hint.textContent=row.key;b.append(hint);
       b.onclick=async ev=>{
          ev.preventDefault();ev.stopPropagation();hide(true);
          try{await row.fn()}catch(err){notify(row.key==='Ctrl+V'?tr('请按 Ctrl+V 粘贴。','Press Ctrl+V to paste.'):err.message)}
       };
       panel.append(b);
    }
    (dialog||document.body).append(panel);
    const z=parseFloat(getComputedStyle(document.documentElement).zoom)||1;
    let left=e.clientX/z,top=e.clientY/z;
    if(!left&&!top){const r=e.target.getBoundingClientRect();left=r.left/z;top=r.bottom/z}
    panel.style.left=Math.max(5,Math.min(innerWidth/z-panel.offsetWidth-5,left))+'px';
    panel.style.top=Math.max(5,Math.min(innerHeight/z-panel.offsetHeight-5,top))+'px';
 },true);
}

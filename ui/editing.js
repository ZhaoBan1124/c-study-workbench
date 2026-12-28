// Editing histories live only in this page. The durable draft is still the plain input.
// Keep separate stacks for independent fields. A browser's native stack can span
// unrelated controls, and innerHTML updates discard the original textareas.
import {attachShortcuts,releaseShortcuts} from './shortcuts.js';
import {EditorState} from '@codemirror/state';
import {EditorView} from '@codemirror/view';
import {historyField,undo,redo,undoDepth,redoDepth} from '@codemirror/commands';
import {A,ic,esc,copyText,catchUI,toast,modal,L} from './ui.js';

const bindings=new WeakMap(),recent=new Map();
const fields={history:historyField};
const maxSteps=100, maxFields=48, maxUnits=4*1024*1024;
let units=0,active=null,installed=false,owner;
function forget(key){
 const old=recent.get(key);
 if(old){units-=old.size;recent.delete(key)}
}
function store(key,data,size){
 if(!key)return;
 forget(key);
 if(size>maxUnits)return;
 recent.set(key,{data,size});units+=size;
 while(recent.size>maxFields||units>maxUnits)forget(recent.keys().next().value);
}
function load(key){
 const entry=recent.get(key);
 if(!entry)return null;
 recent.delete(key);recent.set(key,entry);return entry.data;
}
function scope(){
 const name=A.user?.name;
 if(owner!==name){active=null;units=0;recent.clear();owner=name}
}
export function forgetEdits(prefix,exact=false){
 const match=key=>exact?key===prefix:key?.startsWith(prefix);
 if(match(active?.key))active=null;
 for(const key of recent.keys())if(match(key))forget(key);
}

const commands=()=>({
 undo:['Undo2',L('Undo','撤销'),'Ctrl+Z'],
 redo:['Redo2',L('Redo','重做'),'Ctrl+Y / Ctrl+Shift+Z'],
 copy:['Copy',L('Copy','复制'),'Ctrl+C'],
 clear:['X',L('Clear','清空'),'']
});
export function editTools(id,items='undo redo copy clear'){
 return `<span class="editBar" data-edit-for="${esc(id)}" role="group" aria-label="${L('Edit text','文本编辑')}">${items.split(' ').map(cmd=>{
   const [icon,name,hint]=commands()[cmd];
   const title=name+(hint?' · '+hint:'');
   return `<button type="button" class="iconBtn" data-edit="${cmd}" title="${esc(title)}" aria-label="${esc(name)}" aria-controls="${esc(id)}" disabled>${ic(icon,15)}</button>`;
 }).join('')}</span>`;
}
function controls(b){
 const canUndo=b.code?undoDepth(b.view.state)>0:b.h.back.length>0;
 const canRedo=b.code?redoDepth(b.view.state)>0:b.h.forward.length>0;
 for(const [cmd,button] of b.buttons){
    const disabled=b.composing||!(cmd==='undo'?canUndo:cmd==='redo'?canRedo:!!b.el.value);
    if(button.disabled!==!!disabled)button.disabled=!!disabled;
 }
}
function register(b,id){
 const bar=id?document.querySelector('[data-edit-for="'+id+'"]'):null;
 b.buttons=bar?Array.from(bar.querySelectorAll('[data-edit]'),el=>[el.dataset.edit,el]):[];
 if(b.code){
   const parent=b.el.closest('.editPanel');
   for(const [action,cmd] of [['undo','undo'],['redoCode','redo']]){
      const el=parent?.querySelector('[data-act="'+action+'"]');
      if(el)b.buttons.push([cmd,el]);
   }
 }
 bindings.set(b.el,b);
 attachShortcuts(b,()=>usable(b),(text,start,end)=>replaceText(b.el,text,false,{start,end}),
   message=>toast(message,true));
 if(b.key&&active?.key===b.key)active=b;
 if(bar){
    bar.onmousedown=e=>{if(e.button===0)e.preventDefault()};
    bar.onclick=e=>{
       const button=e.target.closest('button[data-edit]');
       if(!button||button.disabled||!usable(b))return;
       const cmd=button.dataset.edit;
       if(cmd==='copy'){
          const {selectionStart:a,selectionEnd:z,value}=b.el;
          copyText(z>a?value.slice(a,z):value).catch(catchUI);
       }else if(cmd==='clear')replaceText(b.el,'');
       else move(b,cmd==='redo');
    };
 }
 controls(b);return b;
}
function usable(b){
 return !!b?.el?.isConnected&&!b.el.readOnly&&!b.el.disabled&&!b.el.closest('[inert]')&&
   !A.closing&&!A.leaving&&(!modal.open||modal.contains(b.el));
}

// Let CodeMirror handle structured changes, multi-selections, snippets and indentation.
// Only the serializable document, selection and history are retained, never the view.
export function createCodeEditor(parent,key,doc,extensions){
 scope();
 const saved=load(key);
 forget(key);
 let binding;
 const config={extensions:[...extensions,EditorView.updateListener.of(update=>{
   if(binding&&update.docChanged){controls(binding);binding.markSearchDirty?.()}
 })]};
 let state;
 if(saved&&saved.doc===doc){
    try{state=EditorState.fromJSON(saved,config,fields)}catch{state=null}
 }
 if(!state)state=EditorState.create({...config,doc});
 const view=new EditorView({parent,state});
 binding=register({code:true,el:view.contentDOM,view,key},parent.id);
 return view;
}
export function disposeCodeEditor(view){
 if(!view)return;
 const b=bindings.get(view.contentDOM);
 releaseShortcuts(b);
 if(b&&owner===A.user?.name){
    const data=view.state.toJSON(fields);
    let size=JSON.stringify(data).length;
    if(size>1024*1024){
       // Preserve the nearest steps on both sides of a large paste.
       for(const side of ['done','undone'])data.history[side]=data.history[side].slice(-6);
       size=JSON.stringify(data).length;
    }
    store(b.key,data,size);
    if(b===active)active={key:b.key};
    bindings.delete(view.contentDOM);
 }
 view.destroy();
}
export function stepCode(view,forward){
 if(view)move(bindings.get(view.contentDOM),forward);
}

function point(el){
 return {value:el.value,start:el.selectionStart,end:el.selectionEnd,dir:el.selectionDirection,
   x:el.scrollLeft,y:el.scrollTop};
}
function restorePoint(el,p){
 if(p.start!=null&&p.end!=null)el.setSelectionRange(p.start,p.end,p.dir||'none');
 el.scrollLeft=p.x;el.scrollTop=p.y;
}
const weight=p=>p.value.length+48;
function resetBuffer(h,p){
 h.back=[];h.forward=[];h.current=p;h.kind='';h.size=0;
}
function cache(b){
 const h=b.h;
 store(b.key,h,h.size+weight(h.current));
 controls(b);
}
function push(h,stack,value){
 stack.push(value);
 h.size+=weight(value);
 while(stack.length>maxSteps||(h.size>1024*1024&&stack.length>1))h.size-=weight(stack.shift());
}
function pop(h,stack){
 const p=stack.pop();h.size-=weight(p);return p;
}
function editKind(e){
 if(!e||e.isComposing)return '';
 if(e.inputType==='insertText'&&e.data&&e.data.length<=2&&Array.from(e.data).length===1&&!/\s/.test(e.data))return 'type';
 return ['deleteContentBackward','deleteContentForward'].includes(e.inputType)?e.inputType:'';
}
function record(b,prior,e){
 const h=b.h,p=point(b.el),now=performance.now();
 if(prior.value!==h.current.value)resetBuffer(h,prior);
 if(p.value===prior.value){h.current=p;controls(b);return}
 const kind=editKind(e);
 const combine=kind&&h.kind===kind&&now-h.when<650&&prior.start!=null&&
    prior.start===prior.end&&h.head===prior.start&&!h.forward.length&&p.start===p.end;
 if(!combine)push(h,h.back,prior);
 while(h.forward.length)pop(h,h.forward);
 h.kind=kind;h.when=now;h.head=p.end;h.current=p;
 cache(b);
}
function notify(b,type){
 b.replaying=true;
 try{b.el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:type}))}
 finally{b.replaying=false}
}
function move(b,forward){
 if(!usable(b)||b.composing||b.view?.composing)return;
 if(b.code){
    (forward?redo:undo)(b.view);
    b.view.focus();controls(b);return;
 }
 const {el,h}=b;
 if(h.current.value!==el.value){resetBuffer(h,point(el));cache(b);return}
 const source=forward?h.forward:h.back;
 if(!source.length)return;
 const p=pop(h,source);
 push(h,forward?h.back:h.forward,point(el));
 h.current=p;h.kind='';b.before=null;
 el.value=p.value;el.focus({preventScroll:true});restorePoint(el,p);
 cache(b);
 notify(b,forward?'historyRedo':'historyUndo');
}
export function replaceText(el,value,focus=true,selection=null){
 const b=bindings.get(el);
 if(!usable(b)||b.code||b.composing)return;
 const before=point(el);
 el.value=value??'';
 if(focus)el.focus({preventScroll:true});
 if(before.value===el.value)return;
 if(selection)el.setSelectionRange(selection.start,selection.end);
 else {el.scrollTop=0;el.scrollLeft=0}
 b.before=null;
 record(b,before,null);
 notify(b,'insertReplacementText');
}

// Bind before the first input, after the initial draft has been filled.
export function bindText(el,key=null){
 if(!el||el.disabled||el.readOnly||bindings.has(el))return;
 scope();
 const p=point(el);
 let h=load(key);
 if(!h||h.current.value!==p.value){h={};resetBuffer(h,p)}
 else{
    restorePoint(el,h.current);
    h.kind='';
 }
 const b=register({el,key,h,composing:false},el.id);
 const selection=()=>{
   if(!b.composing&&h.current.value===el.value)h.current=point(el);
 };
 el.addEventListener('select',selection);
 el.addEventListener('scroll',selection,{passive:true});
 el.addEventListener('blur',()=>{h.kind='';b.before=null;selection()});
 el.addEventListener('compositionstart',()=>{
    b.start=point(el);b.composing=true;b.before=null;h.kind='';controls(b);
 });
 el.addEventListener('compositionend',()=>{
    b.composing=false;
    if(b.start)record(b,b.start,null);
    b.start=null;b.before=null;
 });
 el.addEventListener('beforeinput',e=>{
    if(b.replaying||b.composing||e.isComposing)return;
    b.before=point(el);
 });
 el.addEventListener('input',e=>{
    if(b.replaying||b.composing)return;
    record(b,b.before||h.current,e);b.before=null;
 },true);
 if(document.activeElement===el)active=b;
 cache(b);
}
function binding(el){
 if(!el?.closest)return null;
 const target=el.closest('input,textarea,.cm-content');
 if(!target)return null;
 if(!bindings.has(target)&&target.tagName==='INPUT'&&
    ['text','search','number'].includes(target.type)&&!target.closest('form')&&
    !/password|username/i.test(target.autocomplete))bindText(target);
 return bindings.get(target);
}
function targetFor(e){
 const specific=binding(e.target);
 if(specific)return specific;
 // Never redirect a keyboard operation out of a dialog or from a different input.
 if(modal.open||e.target.closest?.('input,textarea,select,[contenteditable]'))return null;
 if(!active?.el?.isConnected||!active.el.getClientRects().length)return null;
 const panel=active.el.closest('.editPanel,.textPad,.notebook');
 if(panel&&(panel.contains(e.target)||e.target===document.body))return active;
 return null;
}
export function installEditing(){
 if(installed)return;
 installed=true;
 document.addEventListener('focusin',e=>{
    const b=binding(e.target);
    if(b)active=b;
    else if(e.target.matches?.('textarea,input,select,[contenteditable]'))active=null;
 },true);
 document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||(!e.ctrlKey&&!e.metaKey)||e.altKey||e.isComposing||e.keyCode===229)return;
    let key=e.key?.toLowerCase();
    if(!['z','y','s'].includes(key)&&/^Key[ZY]$/.test(e.code))key=e.code[3].toLowerCase();
    if(key==='s'&&!e.shiftKey&&e.target.matches?.('#stdin,#notes')){
       e.preventDefault();
       if(!modal.open&&!A.leaving&&!A.closing)Promise.resolve(A.saveTarget?A.saveTarget(e.target):A.flush?.()).then(()=>toast(L('Draft saved on this device','草稿已保存在本机'))).catch(catchUI);
       return;
    }
    if(key!=='z'&&(key!=='y'||e.shiftKey))return;
    const b=targetFor(e);
    if(!b||b.composing||b.view?.composing)return;
    // Empty stacks also consume the shortcut. Native undo could otherwise
    // modify an entirely different field and its saved draft.
    e.preventDefault();e.stopPropagation();
    move(b,key==='y'||e.shiftKey);
 },true);
 document.addEventListener('beforeinput',e=>{
    if(!e.cancelable||e.isComposing||e.defaultPrevented||!['historyUndo','historyRedo'].includes(e.inputType))return;
    const b=targetFor(e);
    if(!b||b.composing||b.view?.composing)return;
    e.preventDefault();e.stopPropagation();
    move(b,e.inputType==='historyRedo');
 },true);
}

export function menuHistory(target){
 const b=binding(target);
 if(!b||!usable(b))return null;
 return {back:b.h?.back?.length,forward:b.h?.forward?.length,step:forward=>move(b,forward)};
}

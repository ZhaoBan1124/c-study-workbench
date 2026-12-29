import {ioFacts,outputCalls,inputCalls} from './intent.mjs';
import {requestPaint,cancelPaint} from './frame.js';
import {Decoration,EditorView,ViewPlugin,WidgetType,keymap} from '@codemirror/view';
import {StateEffect,Prec} from '@codemirror/state';
import {autocompletion,acceptCompletion,completionStatus,closeCompletion,startCompletion,moveCompletionSelection,snippet,hasNextSnippetField,nextSnippetField,hasPrevSnippetField,prevSnippetField,clearSnippet} from '@codemirror/autocomplete';
import {controls,headers,keywords,knownFunctions} from './c-library.mjs';
import {scanC,hintHeaders} from './c-steps.mjs';

const endWord=/[A-Za-z_]\w*$/;
const constants='NULL EOF stdin stdout stderr size_t FILE bool true false INT_MAX INT_MIN LONG_MAX RAND_MAX'.split(' ');
const escapeText=s=>s.replace(/«[^»]*»/g,v=>v.slice(1,-1));
const hide=StateEffect.define();
const lineStart=(s,pos)=>s.lastIndexOf('\n',pos-1)+1;
function identifiers(clean){
 const vars=new Map();
 const declarations=/\b((?:(?:unsigned|signed)\s+)?(?:long\s+long|long|short|int|float|double|char|size_t|bool|void|struct\s+\w+))\s*(\*+\s*)?([A-Za-z_]\w*)\s*(\(|\[[^\]\n]{0,30}\])?/g;
 for(const m of clean.matchAll(declarations)){
   if(!m[2]&&!/\s/.test(m[0].charAt(m[1].length)))continue;
   const k=m[3];if(keywords.includes(k))continue;
   const desc=m[1]+(m[2]?' *':'')+(m[4]&&m[4]!=='('?m[4]:'');
   vars.set(k,{type:m[4]==='('?'function':'variable',detail:desc,from:m.index});
   if(!m[4]){
     const more=clean.slice(m.index+m[0].length).match(/^(?:,\s*[a-zA-Z_]\w*\s*)+(?=;)/);
     if(more)for(const id of more[0].match(/[a-zA-Z_]\w*/g)||[])vars.set(id,{type:'variable',detail:desc,from:m.index});
   }
 }
 return vars;
}
function suggestHeaders(state,from,pos,kind){
 const line=state.doc.lineAt(pos),suffix=line.text.slice(pos-line.from);
 const closer=kind==='"'?'"':'>';
 const opening=kind?'':'<';
 return {from,options:headers.map((h,i)=>({
    label:h,type:'namespace',detail:'头文件',boost:i===0?18:0,
    apply:opening+h+(suffix.trimStart().startsWith(closer)?'':closer)
 }))};
}
function listFor(context,lib){
 const {state,pos}=context;
 const prefix=state.sliceDoc(0,pos),line=prefix.slice(lineStart(prefix,pos));
 const lexical=scanC(prefix),raw=lexical.plain.slice(lineStart(prefix,pos));
 if(lexical.state==='//'||lexical.state==='/*')return null;
 const inc=/^\s*#\s*include\s*([<"])([\w.\/]*)$/.exec(raw);
 if(inc){
   if(headers.includes(inc[2]))return null;
   return suggestHeaders(state,pos-inc[2].length,pos,inc[1]);
 }
 if(/^\s*#\s*include\s+$/.test(raw))return suggestHeaders(state,pos,pos,'');
 if(lexical.state)return null;
 const directive=/^\s*#\s*(\w*)$/.exec(raw);
 if(directive){
   const word=directive[1];
   if(word==='include'||word==='define')return null;
   return {from:pos-word.length,options:['include','define','ifdef','ifndef','endif','if','else','elif','undef','pragma'].map((label,i)=>({label,type:'keyword',boost:i===0?30:0,apply:label+(label==='include'?' ':'')}))};
 }
 if(/^\s*#/.test(raw))return null;
 const word=endWord.exec(line)?.[0]||'';
 if(!word&&!context.explicit||word.length>72||/[a-zA-Z_0-9]/.test(state.sliceDoc(pos,pos+1)))return null;
 if(!context.explicit&&(lib.has(word)||keywords.includes(word)||word==='main'||constants.includes(word)))return null;
 const from=pos-word.length;
 const vars=identifiers(lexical.clean.slice(0,from));
 const out=new Map();
 const add=(label,type,detail='',boost=0)=>{
   if(!context.explicit&&label===word)return;
   if(label.toLowerCase().startsWith(word.toLowerCase())&&!out.has(label))out.set(label,{label,type,detail,boost});
 };
 for(const [name,v] of vars)add(name,v.type,v.detail,12);
 for(const [name,fn] of lib)add(name,'function',fn.header,fn.header==='本题接口'?32:['printf','scanf','puts','sqrt','strlen','getchar'].includes(name)?20:3);
 for(const name of keywords)add(name,'keyword','C17',5);
 if(!lib.has('main'))add('main','function','程序入口',20);
 for(const name of constants)add(name,'constant','标准库',1);
 return out.size?{from,options:[...out.values()],validFor:value=>
    /^\w+$/.test(value)&&value.startsWith(word)&&!lib.has(value)&&!keywords.includes(value)&&!constants.includes(value)&&value!=='main'
 }:null;
}
function inferArgs(fn,src){
 if(!['scanf','printf'].includes(fn.name))return fn.args;
 const read=fn.name==='scanf';
 const vars=[...identifiers(src)].reverse();
 for(const [name,v] of vars){
   if(v.type!=='variable')continue;
   const key=v.detail;
   const tail=src.slice(v.from);
   if(read&&/\bconst\s+$/.test(src.slice(Math.max(0,v.from-24),v.from)))continue;
   if(!read){
     const set=new RegExp('\\b'+name+'\\s*(?:\\[[^\\]]*\\])?\\s*=(?!=)');
     const input=new RegExp('\\b(?:scanf|sscanf|fscanf|fgets)\\s*\\([^;]*\\b'+name+'\\b');
     if(!set.test(tail)&&!input.test(tail))continue;
   }
   const array=key.match(/^char\[(\d+)\]$/);
   if(array){
     if(read&&Number(array[1])<=1)continue;
     return '"«%'+(read?String(Number(array[1])-1):'')+'s»", «'+name+'»';
   }
   const fmt=({'long long':'lld','unsigned long long':'llu',long:'ld','unsigned long':'lu','unsigned int':'u',int:'d',short:'hd',size_t:'zu',double:read?'lf':'f',float:'f',char:'c'})[key];
   if(typeof fmt==='string')return '"«%'+fmt+'»", '+(read?'&':'')+'«'+name+'»';
 }
 return fn.name==='printf'?'"«%d»", «0»':fn.args;
}
function planAt(state,lib){
 const sel=state.selection.main,pos=sel.head;
 if(!sel.empty||state.selection.ranges.length!==1)return null;
 const prefix=state.sliceDoc(0,pos),line=prefix.slice(lineStart(prefix,pos)),after=state.doc.lineAt(pos).text.slice(pos-state.doc.lineAt(pos).from);
 const lex=scanC(prefix);
 if(['//','/*',"'"].includes(lex.state))return null;
 if(/^\s*#\s*include\b/.test(line)){
   const found=headers.find(h=>line.includes(h));
   return {name:'#include',signature:'#include <头文件名>',tip:found&&hintHeaders[found]?hintHeaders[found]+'。':'用英文尖括号包住标准头文件名，例如 <stdio.h>。行尾不用分号。',header:'预处理'};
 }
 if(/^\s*#/.test(line))return null;
 const word=lex.state?'':endWord.exec(line)?.[0];
 let g=lex.stack.slice().reverse().find(x=>x.ch==='('&&(lib.has(x.name)||Object.hasOwn(controls,x.name)));
 const direct=word&&(lib.has(word)||word==='main'||Object.hasOwn(controls,word))&&!/^\w/.test(after);
 const name=direct?word:g?.name;
 if(name==='main'&&direct&&/\bint\s+main$/.test(line)&&!after.trim()){
   return {name:'main',signature:'int main(void)',tip:'main 是程序入口。按 Tab 插入函数体，先在花括号内编写语句。',header:'C17',
   suffix:'(void) {\n\t«»\n\treturn 0;\n}',preview:'(void) { … }',from:pos,to:pos};
 }
 if(!name||name==='main')return null;
 const before=direct?pos-name.length:g.from;
 const prev=lex.clean.slice(0,before).split('\n').at(-1);
 const fn=lib.get(name);
 const declaration=direct?/\b(?:void|int|char|short|long|float|double|bool|size_t|struct\s+\w+)\s*\**\s*$/.test(prev):g.declaration;
 if(declaration&&fn?.header!=='本题接口')return null;
 const plan=fn?{...fn}:{name,signature:name+' '+escapeText(controls[name][0]).replace(/ \{$/,''),tip:controls[name][1],header:'C17'};
 const active=direct?0:g.commas.length;
 if(fn&&fn.params.length)plan.arg=active;
 const inside=!direct&&g&&lex.stack.at(-1)===g&&!prefix.slice(g.at+1).trim()&&!lex.state;
 if(!direct&&!inside)return plan;
 if(declaration||(!inside&&/^\s*[(\w]/.test(after))||inside&&!/^(?:\)|\s*$)/.test(after))return plan;
 const standalone=/(?:^|[;{}])\s*$/.test(prev);
 const hasClose=inside&&after.startsWith(')');
 const rest=hasClose?after.slice(1):after;
 const end=standalone&&!/^\s*[;,)\]]/.test(rest);
 let templ;
 if(fn){
   const args=inferArgs(fn,lex.clean.slice(0,before));
   if(name==='scanf'&&args===fn.args)plan.tip+=' 示例中的 n 要替换为已声明的变量。';
   if(inside&&!args)return plan;
   templ=(inside?'':'(')+args+')'+(end?';':'');
 }else{
   if(inside)return plan;
   if(name==='sizeof')templ=controls[name][0];
   else templ=' '+controls[name][0]+'\n\t«»\n}';
 }
 plan.suffix=templ;
 plan.from=pos;plan.to=pos+(hasClose?1:0);
 plan.preview=escapeText(templ.split('\n')[0])+(templ.includes('\n')?' … }':'');
 if(hasClose)plan.preview=plan.preview.replace(/\);?$/,'');
 return plan;
}
class Shadow extends WidgetType{
 constructor(v){super();this.v=v}
 eq(other){return this.v===other.v}
 toDOM(){
   const dom=document.createElement('span');
   dom.className='inlineUsage';dom.dataset.preview=this.v;
   dom.setAttribute('aria-hidden','true');
   dom.contentEditable='false';return dom;
 }
 ignoreEvent(){return true}
}
function signature(layout,plan){
 if(!layout)return;
 layout.hidden=!plan;
 layout.replaceChildren();
 if(!plan)return;
 const row=document.createElement('div'),sig=document.createElement('code'),tag=document.createElement('span');
 tag.textContent=plan.header;row.append(tag,sig);
 if(plan.params?.length){
   sig.append(plan.signature.slice(0,plan.signature.indexOf('(')+1));
   plan.params.forEach((v,i)=>{
      if(i)sig.append(', ');
      const p=document.createElement(i===Math.min(plan.arg??0,plan.params.length-1)?'mark':'span');
      p.textContent=v;sig.append(p);
   });
   sig.append(')');
 }else sig.textContent=plan.signature;
 const desc=document.createElement('p');desc.textContent=plan.tip;
 layout.append(row,desc);
}
function coach(lib,q){
 const io=q.reference?ioFacts(q.reference):null;
 const output=new RegExp(outputCalls.source),input=new RegExp(inputCalls.source);
 const relevant=plan=>!io||!plan||!((!io.writes.length&&output.test(plan.name))||(!io.reads.length&&input.test(plan.name)));
 return ViewPlugin.fromClass(class {
   constructor(view){
     this.host=view.dom.closest('.editPanel')?.querySelector('#signatureHelp');
     this.decorations=Decoration.none;this.refresh(view);
   }
   update(u){
     if(u.transactions.some(tr=>tr.effects.some(e=>e.is(hide)))){this.clear();return}
     if(u.docChanged||u.selectionSet||u.focusChanged||u.transactions.some(tr=>tr.isUserEvent('input.complete')))this.refresh(u.view);
   }
   clear(){this.plan=null;this.decorations=Decoration.none;signature(this.host,null)}
   refresh(view){
     const item=view.hasFocus&&!view.composing?planAt(view.state,lib):null;
     if(!relevant(item)){this.clear();return}
     const appeared=item&&!this.plan;
     this.plan=item;
     signature(this.host,item);
     if(appeared&&view.hasFocus){
       cancelPaint(this.raf);
       this.raf=requestPaint(()=>{
         if(!this.plan||!view.hasFocus||!view.dom.isConnected)return;
         view.dispatch({effects:EditorView.scrollIntoView(view.state.selection.main.head,{y:'nearest',yMargin:8})});
       });
     }
     this.decorations=item?.preview?Decoration.set([Decoration.widget({side:1,widget:new Shadow(item.preview)}).range(item.from)]):Decoration.none;
   }
   destroy(){cancelPaint(this.raf);this.clear()}
 },{decorations:x=>x.decorations});
}
function acceptGhost(view,plugin){
 const plan=view.plugin(plugin)?.plan;
 if(!plan?.suffix||view.composing||view.state.readOnly)return false;
 closeCompletion(view);
 let i=0;
 const fields=new Map();
 const parts=plan.suffix.replace(/[{}]/g,c=>'\\'+c).replace(/«([^»]*)»/g,(_,text)=>{
   if(!text||!fields.has(text))fields.set(text,++i);
   return '$'+'{'+fields.get(text)+':'+text+'}';
 });
 snippet(parts+'$'+'{0}')(view,null,plan.from,plan.to);
 return true;
}
export function assistance(mode,q){
 if(mode===0)return [autocompletion({override:[],activateOnTyping:false,defaultKeymap:false})];
 const lib=knownFunctions(q);
 const plugin=mode===2?coach(lib,q):null;
 const keys=Prec.highest(keymap.of([
   {key:'Enter',run:view=>!view.composing&&acceptCompletion(view)},
   {key:'ArrowDown',run:moveCompletionSelection(true)},
   {key:'ArrowUp',run:moveCompletionSelection(false)},
   {key:'Ctrl-Space',run:startCompletion},
   {key:'Escape',run:view=>{
     const popup=closeCompletion(view),fields=clearSnippet(view);
     if(!plugin||!view.plugin(plugin)?.plan)return popup||fields;
     view.dispatch({effects:hide.of(null)});return true;
   }},
   {key:'Tab',run:view=>{
     if(view.composing)return false;
     if(hasNextSnippetField(view.state))return nextSnippetField(view);
     return !!plugin&&acceptGhost(view,plugin);
   }},
   {key:'Shift-Tab',run:view=>hasPrevSnippetField(view.state)&&prevSnippetField(view)}
 ]));
 return [keys,autocompletion({override:[c=>listFor(c,lib)],activateOnTyping:true,activateOnTypingDelay:20,
    interactionDelay:0,defaultKeymap:false,filterStrict:true,maxRenderedOptions:12,
    tooltipClass:()=>'cCompletions',compareCompletions:(a,b)=>b.boost-a.boost||a.label.localeCompare(b.label)}),
   ...(plugin?[plugin]:[])];
}
export function resetAssistance(view){
 if(completionStatus(view.state))closeCompletion(view);
 clearSnippet(view);
}

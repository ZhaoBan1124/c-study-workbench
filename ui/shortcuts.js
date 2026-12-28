import {similarRanges} from './study-tools.js';
// Local editor commands. Listeners belong to the individual editable element
// or its temporary find panel. No app-wide or system-wide keyboard hooks.
import {EditorSelection} from '@codemirror/state';
import {EditorView} from '@codemirror/view';
import {closeCompletion} from '@codemirror/autocomplete';
import {copyLineDown,moveLineDown,moveLineUp,deleteLine,indentSelection,
        toggleLineComment,toggleBlockComment,toggleBlockCommentByLine,isolateHistory} from '@codemirror/commands';

const tr=(en,zh)=>document.documentElement.lang.toLowerCase().startsWith('zh')?zh:en;
const byteSize=value=>new TextEncoder().encode(value).length;
const ime=e=>e.isComposing||e.keyCode===229||e.key==='Process'||e.getModifierState?.('AltGraph');
const keyName=e=>e.code==='Slash'||e.key==='/'||e.key==='?'?'/' : e.key?.toLowerCase();
const claim=e=>{e.preventDefault();e.stopImmediatePropagation()};
const ownFocus=el=>el===document.activeElement||el.contains(document.activeElement);
const tellHost=on=>window.chrome?.webview?.postMessage?.('fieldKeys|'+Number(on));
let openPanel=null;

export function shortcutGuide(){
  const groups=[
    [tr('Code editor','代码编辑器'),[
      ['Ctrl+D',tr('Duplicate the selection or the current line','就地复制当前选区或整行')],
      ['Alt+Shift+↑ / ↓',tr('Move a line or selected lines','上移或下移当前行或选中的多行')],
      ['Ctrl+/',tr('Toggle line comments','添加或取消行注释')],
      ['Ctrl+Shift+/',tr('Toggle a block comment','添加或取消块注释')],
      ['Ctrl+Alt+I',tr('Reindent the current line or selection','自动缩进当前行或选中行')],
      ['Shift+Enter',tr('Start a new line below without splitting this line','在下方另起一行，保留当前行的内容')],
      ['Ctrl+Alt+Enter',tr('Insert a line above','在上方插入空行')],
      ['Ctrl+Shift+K',tr('Delete the current line or selected lines','删除当前行或选中行')],
      ['Ctrl+Shift+U',tr('Toggle the case of a selection or identifier','切换选区或标识符的大小写')]
    ]],
    [tr('Find and navigate','查找与定位'),[
      ['Ctrl+F',tr('Find text in the focused field','在当前编辑区内查找')],
      ['Ctrl+H',tr('Find and replace. Ctrl+R also works in code.','查找和替换。代码中也可按 Ctrl+R')],
      ['Enter / Shift+Enter',tr('Next or previous match in the search box','在查找框中向后或向前查找')],
      ['F3 / Shift+F3',tr('Next or previous match while searching','查找时跳到下一处或上一处')],
      ['Ctrl+G',tr('Go to a line, or a line and column such as 8:4','定位到行号，或输入行号和列号，如 8:4')],
      ['Esc',tr('Close the panel and return to the editor','关闭面板，回到当前编辑区')]
    ]],
    [tr('Text input and notes','输入和笔记'),[
      ['Shift+F3',tr('Cycle through lowercase, title case and uppercase','英文小写、首字母大写和全大写循环切换')],
      ['Ctrl+← / →',tr('Move one word at a time','按词移动光标')],
      ['Ctrl+Shift+← / →',tr('Extend the selection by one word','按词扩展选区')],
      ['Ctrl+Backspace / Delete',tr('Delete the previous or next word while holding Ctrl','按住 Ctrl 删除前一个或后一个词')],
      ['Ctrl+Home / End',tr('Go to the start or end of the field','按住 Ctrl 跳到开头或结尾')],
      ['Ctrl+Z / Ctrl+Y',tr('Undo or redo. Ctrl+Shift+Z also redoes.','撤销或重做。重做也可按 Ctrl+Shift+Z')]
    ]]
  ];
  // All labels are fixed strings. User content is placed only in value/textContent.
  return '<ol class="guideSteps keyGuide">'+groups.map(([name,rows])=>
    '<li><h4>'+name+'</h4>'+rows.map(([key,detail])=>
      '<div class="keyLine"><kbd>'+key+'</kbd><span>'+detail+'</span></div>').join('')+'</li>').join('')+'</ol>';
}

function range(b){
  if(b.code)return b.view.state.selection.main;
  return {from:b.el.selectionStart,to:b.el.selectionEnd};
}
function contents(b){return b.code?b.view.state.doc.toString():b.el.value}
function setRange(b,from,to=from){
  if(b.code){
    const selected=EditorSelection.single(from,to);
    b.view.dispatch({selection:selected,effects:EditorView.scrollIntoView(selected.main,{y:'nearest',yMargin:16})});
    return;
  }
  const el=b.el;
  el.setSelectionRange(from,to);
  if(el.scrollHeight>el.clientHeight){
    const lineHeight=parseFloat(getComputedStyle(el).lineHeight)||20;
    const y=(el.value.slice(0,from).split('\n').length-1)*lineHeight;
    if(y<el.scrollTop||y+lineHeight>el.scrollTop+el.clientHeight)
      el.scrollTop=Math.max(0,y-el.clientHeight*.4);
  }
}
function sizeFits(b,next){
  if(b.code)return byteSize(next)<=16384;
  return (b.el.maxLength<0||next.length<=b.el.maxLength)&&byteSize(next)<=65536;
}
const limitMessage=()=>tr('That change would exceed the field limit. Your text has been kept.','修改会超出当前编辑区的长度限制，已保留原文。');
function apply(b,changes,start,end=start){
  if(!changes.length||!b.valid())return false;
  let at=0;const value=contents(b),chunks=[];
  for(const c of changes){
    chunks.push(value.slice(at,c.from),c.insert);at=c.to;
  }
  chunks.push(value.slice(at));
  const next=chunks.join('');
  if(next!==value&&!sizeFits(b,next)&&next.length>=value.length){
    b.warn(limitMessage());return false;
  }
  if(next===value){setRange(b,start,end);return true}
  if(b.code){
    b.view.dispatch({changes,selection:EditorSelection.single(start,end),
      annotations:isolateHistory.of('full'),userEvent:'input.replace',scrollIntoView:true});
  }else b.write(next,start,end);
  return true;
}
function duplicate(b){
  const {state}=b.view;
  const ranges=state.selection.ranges;
  if(ranges.every(r=>r.empty)){
    const lines=[...new Set(ranges.map(r=>state.doc.lineAt(r.head).number))];
    const nextBytes=byteSize(state.doc.toString())+lines.reduce((n,i)=>n+1+byteSize(state.doc.line(i).text),0);
    if(nextBytes>16384){b.warn(limitMessage());return}
    copyLineDown(b.view);return;
  }
  const spec=state.changeByRange(r=>{
    if(r.empty)return {range:r};
    const insert=state.sliceDoc(r.from,r.to);
    return {changes:{from:r.to,insert},range:EditorSelection.range(r.to,r.to+insert.length)};
  });
  if(byteSize(spec.changes.apply(state.doc).toString())>16384){b.warn(limitMessage());return}
  b.view.dispatch({...spec,annotations:isolateHistory.of('full'),userEvent:'input.copy',scrollIntoView:true});
}
function newLine(b,above){
  const {state}=b.view;
  const spec=state.changeByRange(r=>{
    const line=state.doc.lineAt(r.head);
    const leading=/^[\t ]*/.exec(line.text)[0];
    const extra=!above&&/\{\s*$/.test(line.text)?' '.repeat(state.tabSize):'';
    const text=above?leading+'\n':'\n'+leading+extra;
    const from=above?line.from:line.to;
    return {changes:{from,insert:text},range:EditorSelection.cursor(from+(above?leading.length:text.length))};
  });
  if(byteSize(spec.changes.apply(state.doc).toString())>16384){b.warn(limitMessage());return}
  b.view.dispatch({...spec,annotations:isolateHistory.of('full'),userEvent:'input.newline',scrollIntoView:true});
}
function changeCase(b){
  const doc=contents(b);
  let {from,to}=range(b);
  if(from===to){
    const left=doc.slice(0,from).match(/[\p{L}\p{N}\p{M}_]+$/u)?.[0]||'';
    const right=doc.slice(from).match(/^[\p{L}\p{N}\p{M}_]+/u)?.[0]||'';
    from-=left.length;to+=right.length;
  }
  const before=doc.slice(from,to),lower=before.toLowerCase(),upper=before.toUpperCase();
  if(upper===lower)return;
  const title=lower.replace(/\p{L}[\p{L}\p{M}'’]*/gu,w=>w[0].toUpperCase()+w.slice(1));
  const insert=b.code?(before===upper?lower:upper):
    before===lower?title:before===title&&title!==upper?upper:lower;
  apply(b,[{from,to,insert}],from,from+insert.length);
}
function codeAction(b,e,key){
  const view=b.view;
  const bounded=command=>command({state:view.state,dispatch:transaction=>{
    if(!sizeFits(b,transaction.newDoc.toString())&&transaction.newDoc.length>=view.state.doc.length)b.warn(limitMessage());
    else view.dispatch(transaction);
  }});
  if(e.altKey){
    if(e.ctrlKey&&!e.shiftKey&&key==='i')return ()=>bounded(indentSelection);
    if(e.ctrlKey&&!e.shiftKey&&key==='enter')return ()=>newLine(b,true);
    if(!e.ctrlKey&&e.shiftKey&&key==='arrowup')return ()=>moveLineUp(view);
    if(!e.ctrlKey&&e.shiftKey&&key==='arrowdown')return ()=>moveLineDown(view);
    return;
  }
  if(!e.ctrlKey)return key==='enter'&&e.shiftKey?()=>newLine(b,false):null;
  if(key==='/')return !e.shiftKey?()=>bounded(toggleLineComment):
    ()=>bounded(range(b).empty?toggleBlockCommentByLine:toggleBlockComment);
  if(!e.shiftKey&&key==='d')return ()=>duplicate(b);
  if(e.shiftKey&&key==='k')return ()=>deleteLine(view);
  if(e.shiftKey&&key==='u')return ()=>changeCase(b);
}
function findMode(b,e){
  if(!e.ctrlKey||e.altKey||e.shiftKey||e.metaKey)return '';
  const key=keyName(e);
  if(key==='f')return 'find';
  if(key==='g')return 'line';
  if(key==='h'||(b.code&&key==='r'))return 'replace';
  return '';
}
function glyph(name){
  const path={next:'M5 8l5 5 5-5',prev:'M5 12l5-5 5 5',close:'M5 5l10 10M5 15 15 5',
    expand:'M7 5l5 5-5 5',search:'M14 14l4 4M15 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
    go:'M3 10h14m-6-6 6 6-6 6'}[name];
  return '<svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
}
function control(id,name,title=name){
  return '<button type="button" data-find="'+id+'" aria-label="'+title+'" title="'+title+'">'+name+'</button>';
}
function escaped(value){return value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function findPanel(b,mode,direction=0){
  if(openPanel?.owner===b){openPanel.mode(mode);return}
  openPanel?.close(false);
  if(b.code)closeCompletion(b.view);
  const el=b.el, anchor=b.code?b.view.dom:el;
  const here=range(b);
  const selection=contents(b).slice(here.from,here.to);
  const seed=!direction&&selection&&!selection.includes('\n')&&selection.length<=1024?selection:b.query||'';
  const panel=document.createElement('section');
  panel.className='localFind';
  panel.role='dialog';
  const lang=tr('Find and replace','查找与替换');
  panel.setAttribute('aria-label',lang);
  const find=tr('Find','查找'),replacement=tr('Replace with','替换为');
  const go=tr('Go to line','转到行');
  panel.innerHTML='<div class="lfBar">'+control('expand',glyph('expand'),tr('Toggle replacement','展开或收起替换'))+
    '<input type="text" class="lfQuery" maxlength="1024" autocomplete="off" spellcheck="false">'+
    '<output class="lfCount" aria-live="polite"></output>'+
    control('case','Aa',tr('Match case','区分大小写'))+control('prev',glyph('prev'),tr('Previous match','上一处'))+
    control('next',glyph('next'),tr('Next match','下一处'))+control('go',glyph('go'),go)+
    control('close',glyph('close'),tr('Close (Esc)','关闭（Esc）'))+'</div>'+
    '<div class="lfBar lfSecond"><input type="text" class="lfReplacement" autocomplete="off" spellcheck="false" maxlength="4096" aria-label="'+replacement+'" placeholder="'+replacement+'">'+
    control('replace',tr('Replace','替换'))+control('all',tr('Replace all','全部替换'))+'</div>'+
    '<div class="lfPreview" hidden></div><div class="lfInfo" role="status"></div>';
  const get=s=>panel.querySelector(s);
  const btn=key=>get('[data-find="'+key+'"]');
  const input=get('.lfQuery'),rep=get('.lfReplacement'),count=get('.lfCount'),info=get('.lfInfo');
  let activeMode='',exact=b.exact||false,matches=[],index=-1,origin=here.from,dirty=false;
  input.value=seed;
  let cleanup=false;
  const events=new AbortController();
  const on=(target,type,handler,capture=false)=>target.addEventListener(type,handler,{capture,signal:events.signal});
  function place(){
    if(cleanup)return;
    if(!b.valid()||!anchor.isConnected||!anchor.getClientRects().length||document.querySelector('dialog[open]')){close(false);return}
    const r=anchor.getBoundingClientRect();
    const z=parseFloat(getComputedStyle(document.documentElement).zoom)||1;
    const margin=8;
    const width=Math.min(408,Math.max(0,window.innerWidth/z-2*margin));
    panel.style.width=width+'px';
    const h=panel.offsetHeight;
    const maxX=window.innerWidth/z-width-margin, maxY=window.innerHeight/z-h-margin;
    const x=Math.max(margin,Math.min(maxX,r.right/z-width));
    const y=r.top/z>=h+margin*2?r.top/z-h-margin:r.bottom/z+margin<=maxY?r.bottom/z+margin:Math.min(maxY,Math.max(margin,r.top/z+margin));
    panel.style.left=Math.round(x)+'px';
    panel.style.top=Math.round(y)+'px';
  }
  let frame=0;
  function position(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;place()});
  }
  function close(restore=true){
    if(cleanup)return;
    cleanup=true;b.markSearchDirty=null;
    observer.disconnect();events.abort();cancelAnimationFrame(frame);
    panel.remove();anchor.classList.remove('lfTarget');
    if(openPanel?.owner===b)openPanel=null;
    if(restore&&b.valid()&&el.getClientRects().length){
      if(b.code)b.view.focus();else el.focus({preventScroll:true});
      tellHost(true);
    }else if(!ownFocus(el))tellHost(false);
  }
  function notice(value='',error=false){
    info.textContent=value;info.hidden=!value;info.classList.toggle('lfError',error);
    position();
  }
  let approximate=false;
  function report(){
    const exists=matches.length>0;
    count.textContent=!input.value?'':exists?(index+1)+' / '+matches.length:tr('No matches','无匹配');
    count.classList.toggle('lfError',!!input.value&&!exists);
    for(const name of ['prev','next','replace','all'])btn(name).disabled=!exists||approximate&&['replace','all'].includes(name);
    if(approximate)notice(tr('Similar matches · exact text is required to replace','相似结果 · 替换时请使用精确文本'));
    const preview=get('.lfPreview');
    preview.hidden=!exists||b.code;preview.replaceChildren();
    if(exists){
      const {from,to}=matches[index];
      setRange(b,from,to);
      if(!b.code){
        // A textarea hides its native selection when the search box has focus.
        const doc=contents(b),prefix=doc.slice(0,from);
        const before=prefix.split('\n').at(-1),after=doc.slice(to).split('\n',1)[0];
        const line=document.createElement('span'), match=document.createElement('mark');
        const snippet=document.createElement('code');
        line.textContent=tr('Line ','第 ')+prefix.split('\n').length+tr('',' 行');
        match.textContent=doc.slice(from,Math.min(to,from+32))+(to-from>32?'…':'');
        snippet.append((before.length>18?'…':'')+before.slice(-18),match,after.slice(0,28)+(after.length>28?'…':''));
        preview.append(line,snippet);
      }
    }
    position();
  }
  function search(start=origin,reverse=false){
    notice();
    const q=input.value,doc=contents(b);
    b.query=q;b.exact=exact;matches=[];index=-1;approximate=false;
    if(q){
      const regex=new RegExp(escaped(q),exact?'gu':'giu');
      for(const m of doc.matchAll(regex))matches.push({from:m.index,to:m.index+m[0].length});
      if(!matches.length&&!exact){
         matches=similarRanges(doc,q);approximate=!!matches.length;
      }
      if(matches.length){
        index=reverse?matches.findLastIndex(m=>m.from<start):matches.findIndex(m=>m.from>=start);
        if(index===-1)index=reverse?matches.length-1:0;
      }
    }
    dirty=false;report();
  }
  function step(dir){
    if(activeMode==='line')return;
    if(dirty){search(dir<0?range(b).from:range(b).to,dir<0);return}
    if(!matches.length)return;
    notice();index=(index+dir+matches.length)%matches.length;report();
  }
  function replace(all){
    if(dirty)search(range(b).from);
    if(index<0||approximate)return;
    const group=all?matches:[matches[index]];
    const value=rep.value;
    const first=group[0];
    if(group.length*value.length>65536){notice(limitMessage(),true);return}
    const changes=group.map(({from,to})=>({from,to,insert:value}));
    const position=first.from+value.length;
    if(!apply(b,changes,first.from,position)){notice(limitMessage(),true);return}
    origin=position;
    search(position);
    if(all)notice(tr('Replacements made: ','已替换 ')+group.length+tr('',' 处'));
    if(!matches.length)setRange(b,first.from,position);
  }
  function jump(){
    const m=/^\s*(\d+)(?:\s*[:：,]\s*(\d+))?\s*$/.exec(input.value);
    const doc=contents(b),lines=doc.split('\n'),line=m?Number(m[1]):0;
    if(!m||line<1||line>lines.length){
      notice(tr('Enter a line number from 1 to ','请输入 1 到 ')+lines.length+tr('.',' 之间的行号。'),true);
      input.select();return;
    }
    const col=m[2]?Number(m[2]):1;
    const characters=[...lines[line-1]];
    if(col<1||col>characters.length+1){
      notice(tr('The last column on this line is ','当前行的最大列号为 ')+(characters.length+1)+tr('.','。'),true);
      input.select();return;
    }
    const start=lines.slice(0,line-1).reduce((n,s)=>n+s.length+1,0);
    setRange(b,start+characters.slice(0,col-1).join('').length);
    close();
  }
  function changeMode(kind){
    const wasLine=activeMode==='line';
    activeMode=kind;
    const line=kind==='line';
    panel.dataset.mode=kind;
    panel.setAttribute('aria-label',line?go:lang);
    btn('expand').setAttribute('aria-expanded',String(kind==='replace'));
    btn('case').setAttribute('aria-pressed',String(exact));
    for(const name of ['expand','case','prev','next'])btn(name).hidden=line;
    btn('go').hidden=!line;
    get('.lfSecond').hidden=kind!=='replace';
    input.setAttribute('aria-label',line?go:find);
    input.placeholder=line?tr('Line or line:column','行号或行号:列号'):find;
    if(line){
      get('.lfPreview').hidden=true;
      input.value=String(contents(b).slice(0,range(b).from).split('\n').length);
      count.textContent='/ '+contents(b).split('\n').length;
      count.classList.remove('lfError');notice();
    }else{
      if(wasLine)input.value=b.query||'';
      search(direction>0?here.to:origin,direction<0);direction=0;
    }
    place();
    input.focus({preventScroll:true});input.select();
    tellHost(true);
  }
  const observer=new MutationObserver(()=>{
    if(!anchor.isConnected||!b.valid())close(false);
  });
  document.body.append(panel);
  anchor.classList.add('lfTarget');
  openPanel={owner:b,close,mode:changeMode,step};
  observer.observe(document.body,{subtree:true,childList:true});
  on(window,'resize',position);
  on(document,'scroll',position,true);
  const outside=event=>{
    if(panel.contains(event.target)||anchor.contains(event.target))return;
    close(false);
  };
  on(document,'focusin',outside,true);on(document,'pointerdown',outside,true);
  b.markSearchDirty=()=>{dirty=true};
  on(el,'input',b.markSearchDirty);
  on(el,'pointerdown',()=>{dirty=true});
  on(panel,'keydown',e=>{
    if(ime(e)||e.metaKey)return;
    const mode=findMode(b,e);
    if(mode){claim(e);changeMode(mode);return}
    if(e.altKey)return;
    if(e.key==='Escape'){claim(e);close();return}
    if(e.ctrlKey)return;
    if(e.key==='Enter'||(e.key==='F3'&&activeMode!=='line')){
      claim(e);
      if(e.target.closest('button')&&e.key==='Enter')e.target.closest('button').click();
      else if(activeMode==='line')jump();
      else if(e.target===rep&&e.key==='Enter')replace(false);
      else if(e.key==='F3'||e.target===input)step(e.shiftKey?-1:1);

    }
  });
  on(panel,'click',e=>{
    const control=e.target.closest('button[data-find]');
    if(!control||control.disabled)return;
    const name=control.dataset.find;
    if(name==='close')close();
    if(name==='go')jump();
    if(name==='expand')changeMode(activeMode==='replace'?'find':'replace');
    if(name==='case'){
      exact=!exact;btn('case').setAttribute('aria-pressed',String(exact));search();input.focus();
    }
    if(name==='replace'||name==='all'){replace(name==='all');rep.focus({preventScroll:true})}
    if(name==='prev'||name==='next'){step(name==='prev'?-1:1);input.focus({preventScroll:true})}
  });
  on(input,'input',e=>{if(!ime(e))activeMode==='line'?notice():search()});
  on(input,'compositionend',()=>activeMode==='line'?notice():search());
  changeMode(mode);
}

export function attachShortcuts(b,valid,write,warn){
  if(!b.code&&b.el.tagName!=='TEXTAREA')return;
  b.valid=()=>valid()&&!document.querySelector('dialog[open]')&&!b.composing&&!b.view?.composing;
  b.write=write;b.warn=warn;
  const el=b.el;
  el.addEventListener('focus',()=>tellHost(true));
  el.addEventListener('blur',()=>{if(openPanel?.owner!==b)tellHost(false)});
  el.addEventListener('keydown',e=>{
    if(e.defaultPrevented||!ownFocus(el))return;
    if(ime(e)||b.composing||b.view?.composing){
      // The editor also supplies a fallback keymap. Keep it out of IME input
      // without cancelling the browser's own composition handling.
      if(b.code&&(e.ctrlKey||e.altKey||e.metaKey||e.key==='F3'))e.stopImmediatePropagation();
      return;
    }
    if(e.metaKey||!b.valid())return;
    const key=keyName(e);
    const mode=findMode(b,e);
    if(mode){claim(e);if(!e.repeat)findPanel(b,mode);return}
    if(!e.ctrlKey&&!e.altKey&&key==='escape'&&openPanel?.owner===b){
      claim(e);openPanel.close();return;
    }
    if(!e.ctrlKey&&!e.altKey&&key==='f3'){
      if(!b.code&&e.shiftKey&&!openPanel){claim(e);if(!e.repeat)changeCase(b);return}
      claim(e);
      if(openPanel?.owner===b)openPanel.step(e.shiftKey?-1:1);
      else findPanel(b,'find',e.shiftKey?-1:1);
      return;
    }
    if(!b.code)return;
    const action=codeAction(b,e,key);
    if(!action)return;
    claim(e);
    if(e.repeat&&!key.startsWith('arrow'))return;
    if(openPanel?.owner===b)openPanel.close(false);
    closeCompletion(b.view);
    action();
  },true);
}
export function releaseShortcuts(b){
  if(openPanel?.owner===b)openPanel.close(false);
  if(b?.el&&ownFocus(b.el))tellHost(false);
}

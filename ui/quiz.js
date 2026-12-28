import {message} from './coding.js';
import {A,L,$,$$,ic,esc,button,tool,actions,api,catchUI,toast,confirmEdit,heading,main,modal,isTheory,isCode,kindName,showDialog} from './ui.js';
import {EditorView,keymap,lineNumbers,highlightActiveLine} from '@codemirror/view';
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands';
import {syntaxHighlighting,defaultHighlightStyle,bracketMatching} from '@codemirror/language';
import {Compartment} from '@codemirror/state';
import {cpp} from '@codemirror/lang-cpp';
import {oneDark} from '@codemirror/theme-one-dark';
import {applyPrefs,isDark} from './display.js';
import {bindText,forgetEdits,createCodeEditor,disposeCodeEditor} from './editing.js';

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const options=q=>q.kind==='boolean'?[L('True','正确'),L('False','错误')]:q.choices;
const val=(q,i)=>q.kind==='boolean'?i===0:i;
export const answerText=(q,a,correct=false)=>{
  if(!a?.length)return L('No answer','未作答');
  if(q.kind==='fill')return a.map((v,i)=>(i+1)+'. '+(correct?v.join(' / '):v||'—')).join('\n');
  return a.map(v=>{
    const index=q.kind==='boolean'?(v?0:1):v;
    return (q.kind==='boolean'?'':alphabet[index]+'. ')+options(q)[index];
  }).join('\n');
};
export function explanation(q,a){
  return `<div class="explain"><h3>${L('Your answer','你的答案')}</h3><pre>${esc(answerText(q,a))}</pre>
    <h3>${L('Answer key','参考答案')}</h3><pre>${esc(answerText(q,q.answers,true))}</pre>
    <h3>${L('Explanation','解析')}</h3><p class="prose questionExplanation">${esc(q.explanation||L('None','无'))}</p></div>`;
}
export function choices(q,a,key,change,submit){
  const root=$('#answerFields');
  if(q.kind==='fill'){
    const fields=Array.from({length:q.blanks||q.answers.length},(_,i)=>`<label class="blank"><span>${i+1}</span><input type="text" autocomplete="off" maxlength="256" aria-label="${L('Blank ','填空 ')}${i+1}" placeholder="${L('Type your answer','填写答案')}"></label>`);
    root.innerHTML=fields.join('');
    const inputs=$$('input',root);
    for(const [i,input] of inputs.entries()){
      input.value=a[i]||'';
      bindText(input,key+'/'+i);
      input.addEventListener('input',()=>change(inputs.map(n=>n.value)));
      input.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){
          e.preventDefault();const next=inputs.find((n,j)=>j>i&&!n.value.trim())||inputs.find(n=>!n.value.trim());
          if(next)next.focus();else Promise.resolve(submit()).catch(catchUI);
        }
      };
    }
  }else{
    root.innerHTML=options(q).map((label,i)=>`<label class="choice">
      <input type="${q.kind==='multiple'?'checkbox':'radio'}" name="answer" value="${i}" ${a.includes(val(q,i))?'checked':''}>
      <b>${q.kind==='boolean'?(i?'F':'T'):alphabet[i]}</b><span>${esc(label)}</span></label>`).join('');
    root.onchange=()=>change($$('input:checked',root).map(n=>val(q,+n.value)));
  }
}
export function canSubmit(q,a){
  if(isCode(q))return typeof a==='string'&&!!a.trim();
  return q.kind==='fill'?a.length===(q.blanks||q.answers.length)&&a.every(x=>x.trim()):a.length>0;
}
export function keyForQuestion(q,e){
  if(!isTheory(q)||modal.open||e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||e.isComposing||e.target.closest('input[type=text],textarea,select,[contenteditable]')||q.kind==='fill')return;
  const index=(q.kind==='boolean'?'TF':alphabet).indexOf(e.key.toUpperCase());
  if(index>=0&&index<options(q).length){e.preventDefault();$('#answerFields input[value="'+index+'"]')?.click()}
}
function checkGroup(name,values,labels){
  return values.map((v,i)=>`<label class="check"><input name="${name}" type="checkbox" checked value="${esc(v)}">${esc(labels?labels[i]:v)}</label>`).join('');
}
const selected=name=>$$('input[name='+name+']:checked').map(el=>el.value);
function pastPapers(){
  const list=A.home.latest||[];
  return `<section class="margin"><h2>${L('Past exams','历次考试')}</h2>
  <div class="card">${list.map(row=>`<button type="button" class="itemLine" data-act="record" data-event="${row.id}">
    <span class="itemTitle">${esc(new Date(row.time).toLocaleString(A.lang==='en'?'en-GB':'zh-CN'))}</span><b>${esc(row.verdict)}</b>${ic('ChevronRight',16)}</button>`).join('')||`<p class="hint">${L('Submitted papers will appear here.','交卷后可以在这里复盘。')}</p>`}</div></section>`;
}
export function examSetup(){
  const current=A.home.exam;
  if(current){
    main.innerHTML=`<div class="wrap-page narrow">${heading(L('Mock exam','模拟考试'))}<div class="card padded">
     <h2>${L('Exam in progress','继续未完成的考试')}</h2>
     <p>${L('Saved answers','已保存作答')} ${current.answered} / ${current.count}　·　${L('Deadline','结束时间')} ${esc(new Date(current.until).toLocaleString(A.lang==='zh'?'zh-CN':'en-GB'))}</p>
     ${button('resumeExam',current.until<=Date.now()?L('View results','查看结果'):L('Resume exam','继续考试'),'Timer','primary')}</div>${pastPapers()}</div>`;
    actions.resumeExam=async b=>{
      b.disabled=true;
      try{
        const e=await api('exam',{key:current.key});
        if(!b.isConnected)return;
        if(e.done){A.home.exam=null;return reviewExam(e)}
        mountExam(e);
      }finally{b.disabled=false}
    };
    return;
  }
  const all=A.home.items.filter(isTheory),code=A.home.items.filter(isCode);
  if(!all.length&&!code.length)return A.empty(L('Import questions or coding tasks to build your first exam.','导入理论题或编程题后即可组卷。'));
  const configs=[
    {key:'Theory',prefix:'',list:all,count:'count',max:100,title:L('Theory','理论'),def:20},
    {key:'Code',prefix:'code',list:code,count:'codeCount',max:30,title:L('Coding','编程'),def:2}
  ];
  const selectTitle=L('Select all','全选');
  const master=(names,id,options)=>`<fieldset><legend>${options?L('Question types','题型'):L('Groups','范围')}</legend>
   <label class="check"><input id="${id}" type="checkbox" checked>${selectTitle}</label>
   <div class="checklist">${checkGroup(names[0],names[1],options?names[1].map(kindName):null)}</div></fieldset>`;
  for(const section of configs){
    const {list,prefix}=section;
    section.groups=[prefix?'codeGroup':'group',[...new Set(list.map(q=>q.group))]];
    section.types=[prefix?'codeType':'type',[...new Set(list.map(q=>q.kind))]];
  }
  main.innerHTML=`<div class="wrap-page narrow">${heading(L('Mock exam','模拟考试'),L('Choose theory, coding or both. All items carry the same weight. The entire exam is graded on submission or timeout.','理论和编程可单选或混合。每题等权，交卷或到时统一评分。'))}
  <div class="card padded">
    <div class="row wrap paperSwitch">${configs.map(c=>`<label class="check"><input id="include${c.key}" type="checkbox" ${c.list.length?(c===configs[0]||!all.length?'checked':''):'disabled'}>${c.title}<small id="${c.key}N"></small></label>`).join('')}</div>
    ${configs.map(c=>`<section class="examPick margin" id="pick${c.key}"><h2>${c.title}</h2>
      <div class="cols">${master(c.types,c.prefix+'allTypes',true)}${master(c.groups,c.prefix+'allGroups',false)}</div>
      <label class="formRow">${L('Number of items','题目数量')}<input id="${c.count}" type="number" min="1" max="${c.max}" required value="${Math.max(1,Math.min(c.def,c.list.length))}"></label>
    </section>`).join('')}
    <label class="formRow margin">${L('Minutes','答题时长（分钟）')}<input id="minutes" type="number" min="1" max="240" required value="40"></label>
    <p class="muted">${L('The clock keeps running while you’re away. A program must pass every local test. A set may be smaller after duplicate questions are removed.','暂离后计时继续。程序须通过全部本地用例。去重后可用数量不足时，按实际题量组卷。')}</p>
    <div class="row spread wrap margin"><strong id="examCount"></strong>${button('startExam',L('Start exam','开始考试'),'Play','primary')}</div>
  </div>${pastPapers()}</div>`;
  const refresh=()=>{
    let n=0,valid=$('#minutes').validity.valid;
    for(const c of configs){
      const enabled=$('#include'+c.key).checked;
      $('#pick'+c.key).hidden=!enabled;
      for(const [id,[name,list]] of [['allGroups',c.groups],['allTypes',c.types]]){
        const input=$('#'+c.prefix+id),total=selected(name).length;
        input.checked=total===list.length;input.indeterminate=total>0&&total<list.length;
      }
      const groups=selected(c.groups[0]),types=selected(c.types[0]);
      const available=c.list.filter(q=>groups.includes(q.group)&&types.includes(q.kind)).length;
      const cnt=$('#'+c.count),taken=enabled&&cnt.validity.valid?Math.min(available,+cnt.value):0;
      $('#'+c.key+'N').textContent=taken+' / '+available;
      if(enabled&&!taken)valid=false;
      n+=taken;
    }
    $('#examCount').textContent=L('Selected','本次抽取')+' · '+n;
    $('[data-act=startExam]').disabled=!n||!valid;
  };
  for(const c of configs)for(const [id,[name]] of [['allGroups',c.groups],['allTypes',c.types]])
    $('#'+c.prefix+id).oninput=e=>$$('input[name='+name+']').forEach(el=>el.checked=e.target.checked);
  $('.wrap-page').addEventListener('input',refresh);refresh();
  actions.startExam=async b=>{
    b.disabled=true;
    try{
      const e=await api('start',{groups:selected('group'),types:selected('type'),count:+$('#count').value,minutes:+$('#minutes').value,
        includeTheory:$('#includeTheory').checked,includeCode:$('#includeCode').checked,codeGroups:selected('codeGroup'),codeTypes:selected('codeType'),codeCount:+$('#codeCount').value});
      if(!b.isConnected)return;
      A.home.exam={key:e.key,count:e.ids.length,until:e.until,answered:0};
      mountExam(e);
    }finally{if(b.isConnected)refresh()}
  };
}
function mountExam(e){
  let editor=null,wrapped=null,skin=null;
  let index=e.pos, active=true,pending=Promise.resolve(),tid,interval,finishing=false;
  function save(finish=false,next=index){
    clearTimeout(tid);
    const args={key:e.key,index,next,answer:isCode(e.items[index])?e.answers[index]:[...e.answers[index]],flag:e.flags[index],finish};
    pending=pending.catch(()=>{}).then(async()=>{
      if(!active)return;
      const result=await api('exam',args);
      if(result.done&&active){
         A.home.exam=null;dispose();modal.close();
         $('#status')?.classList.remove('on');
         await reviewExam(result);
      }
    });
    return pending;
  }
  const persist=()=>{clearTimeout(tid);tid=setTimeout(()=>save().catch(catchUI),140)};
  const jump=async next=>{
    if(!active||finishing||main.inert||!Number.isInteger(next)||!e.ids[next])return;
    main.inert=true;
    try{await save(false,next);if(active){index=next;display()}}finally{main.inert=false}
  };
  const keys=event=>keyForQuestion(e.items[index],event);
  const dispose=()=>{
    active=false;clearInterval(interval);clearTimeout(tid);
    window.removeEventListener('keydown',keys);
    if(editor)disposeCodeEditor(editor);editor=null;
    if(!A.home.exam)forgetEdits('exam/'+e.key+'/');
    A.updateTheme=A.updateBar;A.flush=A.dispose=null;A.inPaper=false;
    delete actions.examWrap;delete actions.returnToExamPage;delete actions.saveExam;
    for(const k of ['jump','flag','clearAnswer','finishExam'])delete actions[k];
  };
  A.flush=()=>save();A.dispose=dispose;A.inPaper=true;
  actions.returnToExamPage=()=>A.go('exam');
  actions.saveExam=async()=>{await save();if(active)toast(L('Answer saved','作答已保存'))};
  A.updateTheme=()=>{A.updateBar();if(editor)editor.dispatch({effects:skin.reconfigure(isDark()?[oneDark]:[])})};
  window.addEventListener('keydown',keys);
  function clock(){
    if(!active||finishing)return;
    const seconds=Math.max(0,Math.ceil((e.until-Date.now())/1000));
    if($('#remaining'))$('#remaining').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
    if(!seconds){
      finishing=true;save().catch(err=>{catchUI(err);finishing=false});
    }
  }
  function numbers(){
    $('#numbers').innerHTML=e.ids.map((_,i)=>button('jump',String(i+1),e.flags[i]?'Flag':'','square '+(i===index?'primary':canSubmit(e.items[i],e.answers[i])?'answered':''),'data-i="'+i+'"')).join('');
  }
  function display(){
    if(editor)disposeCodeEditor(editor);editor=null;
    const q=e.items[index];
    main.innerHTML=`<div class="wrap-page narrow">
      <div class="row spread wrap"><div class="row wrap">${button('returnToExamPage',L('Leave for now','暂离考试'),'ArrowLeft','ghost small')}<h1>${L('Mock exam','模拟考试')}　${index+1} / ${e.ids.length}</h1></div><span class="timer">${ic('Timer')}<b id="remaining"></b></span></div>
      <div class="card padded margin">
        <div class="row spread"><span class="tag">${kindName(q.kind)}</span>${button('flag',e.flags[index]?L('Unflag','取消标记'):L('Flag','标记此题'),'Flag','small')}</div>
        <h2>${esc(q.title)}</h2><p class="prose">${esc(q.prompt)}</p><div id="answerFields"></div>
        <div class="row spread wrap margin">${button('clearAnswer',L('Clear answer','清空作答'),'RotateCcw','ghost small')}
          <div class="row">${index>0?button('jump',L('Previous','上一题'),'ArrowLeft','','data-i="'+(index-1)+'"'):''}
          ${index+1<e.ids.length?button('jump',L('Next','下一题'),'ArrowRight','primary','data-i="'+(index+1)+'"'):''}
          ${button('finishExam',L('Submit exam','交卷'),'Check',index===e.ids.length-1?'primary':'')}</div>
        </div>
      </div><div class="row wrap margin" id="numbers"></div>
    </div>`;
    if(isCode(q)){
       const wrap=()=>A.home.prefs.wrap?EditorView.lineWrapping:[];
       const toolLabel=()=>A.home.prefs.wrap?L('Disable word wrap','关闭自动换行'):L('Enable word wrap','开启自动换行');
       $('#answerFields').innerHTML=`${q.driver?'<details><summary>'+L('Driver','裁判程序')+'</summary><pre>'+esc(q.driver)+'</pre></details>':''}
       ${q.samples.map(s=>`<details><summary>${L('Sample','样例')} · ${esc(s.name)}</summary>
         <p>${L('Input','输入')}</p><pre>${esc(s.input)}</pre><p>${L('Expected output','预期输出')}</p><pre>${esc(s.output)}</pre></details>`).join('')}
       <div class="row spread"><b>C17 · 16 KiB</b><div class="row">${tool('examWrap',toolLabel(),'WrapText','aria-pressed="'+A.home.prefs.wrap+'"')}${tool('saveExam',L('Save answer','保存作答'),'Save')}</div></div>
       <div class="examEdit paperEditor"><div id="editor"></div></div>`;
       wrapped=new Compartment();skin=new Compartment();
       const position=index;
       editor=createCodeEditor($('#editor'),'exam/'+e.key+'/'+index+'/code',e.answers[index],[
         lineNumbers(),history(),highlightActiveLine(),bracketMatching(),cpp(),syntaxHighlighting(defaultHighlightStyle,{fallback:true}),
         skin.of(isDark()?[oneDark]:[]),wrapped.of(wrap()),
         EditorView.contentAttributes.of({'aria-label':L('Exam source','考试代码'),spellcheck:'false'}),
         keymap.of([{key:'Mod-s',run:()=>{actions.saveExam().catch(catchUI);return true}},...defaultKeymap,...historyKeymap,indentWithTab]),
         EditorView.updateListener.of(u=>{if(u.docChanged){e.answers[position]=u.state.doc.toString();numbers();persist()}})
       ]);
       actions.examWrap=async b=>{
         await applyPrefs({wrap:!A.home.prefs.wrap});if(!b.isConnected)return;
         editor.dispatch({effects:wrapped.reconfigure(wrap())});
         b.setAttribute('aria-pressed',String(A.home.prefs.wrap));b.title=toolLabel();b.setAttribute('aria-label',b.title);
       };
    }else choices(q,e.answers[index],'exam/'+e.key+'/'+index,a=>{e.answers[index]=a;numbers();persist()},()=>index+1<e.ids.length?jump(index+1):actions.finishExam());
    main.scrollTop=0;numbers();clock();
  }
  actions.jump=b=>jump(+b.dataset.i);
  actions.flag=()=>{e.flags[index]=!e.flags[index];display();persist()};
  actions.clearAnswer=()=>{e.answers[index]=isCode(e.items[index])?'':[];forgetEdits('exam/'+e.key+'/'+index+'/');display();persist()};
  actions.finishExam=async()=>{
    const remaining=e.items.filter((q,i)=>!canSubmit(q,e.answers[i])).length;
    if(await confirmEdit(L('Submit your exam?','确认交卷？'),L('Unanswered questions count as incorrect. Remaining questions — ','未答题按错误计，当前未答题数为 ')+remaining,L('Submit','交卷'))&&active&&!finishing){
      finishing=true;main.inert=true;toast(L('Grading your exam…','正在统一判分…'));
      try{await save(true)}finally{main.inert=false;if(active)finishing=false}
    }
  };
  interval=setInterval(clock,500);display();
}
export async function reviewExam(result){
  const all=await Promise.all(result.ids.map(id=>id==null?{q:null}:api('open',{id})));
  const passed=v=>v==='PASS'||v==='AC';
  const right=result.results.filter(passed).length;
  const answer=(q,i)=>{
    if(!isCode(q))return explanation(q,result.answers[i]);
    const r=result.records?.[i];
    return `<h3>${L('Your code','你的代码')} · ${esc(result.results[i])} ${r?r.passed+' / '+r.total:''}</h3><pre>${esc(result.answers[i]||'—')}</pre>
      ${r?.log?'<pre>'+esc(message(r.log))+'</pre>':''}
      ${r?.verdict==='WA'?`<p>${L('First mismatch · input / expected / actual','首处错误 · 输入 / 预期 / 实际')}</p><pre>${esc([r.input,r.expected,r.firstOutput].join('\n―\n'))}</pre>`:''}
      <h3>${L('Explanation','解析')}</h3><p class="prose questionExplanation">${esc(q.explanation||L('None','无'))}</p>${q.solution?'<h3>'+L('Reference','参考实现')+'</h3><pre>'+esc(q.solution)+'</pre>':''}`;
  };
  main.innerHTML=`<div class="wrap-page narrow">${heading((result.expired?L('Time is up','时间到'):L('Exam results','考试结果'))+' · '+result.score+'%',right+' / '+all.length+' '+L('correct','正确'),button('newExam',L('New exam','重新组卷'),'RotateCcw'))}
    ${all.map(({q},i)=>!q?`<p class="card review removedExamItem">${i+1}. ${L('Item removed with its library','题目已随题库删除')}</p>`:`<details class="card review" ${i===all.findIndex(entry=>entry.q)?'open':''}><summary class="${passed(result.results[i])?'ok':'bad'}">${i+1}. ${esc(q.title)}　${passed(result.results[i])?L('Correct','正确'):L('Incorrect','错误')}</summary>
        <p class="prose">${esc(q.prompt)}</p>${answer(q,i)}</details>`).join('')}
  </div>`;
  actions.newExam=()=>A.go('exam');main.scrollTop=0;
}

import {A,L,$,$$,ic,esc,button,tool,actions,api,catchUI,toast,confirmEdit,heading,main,modal,isTheory,kindName,showDialog} from './ui.js';
import {bindText,forgetEdits} from './editing.js';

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
    ${q.explanation?`<p class="prose">${esc(q.explanation)}</p>`:''}</div>`;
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
  return q.kind==='fill'?a.length===(q.blanks||q.answers.length)&&a.every(x=>x.trim()):a.length>0;
}
export function keyForQuestion(q,e){
  if(modal.open||e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||e.isComposing||e.target.closest('input[type=text],textarea,select,[contenteditable]')||q.kind==='fill')return;
  const index=(q.kind==='boolean'?'TF':alphabet).indexOf(e.key.toUpperCase());
  if(index>=0&&index<options(q).length){e.preventDefault();$('#answerFields input[value="'+index+'"]')?.click()}
}
function checkGroup(name,values,labels){
  return values.map((v,i)=>`<label class="check"><input name="${name}" type="checkbox" checked value="${esc(v)}">${esc(labels?labels[i]:v)}</label>`).join('');
}
const selected=name=>$$('input[name='+name+']:checked').map(el=>el.value);
export function examSetup(){
  if(A.home.exam)return resume();
  const all=A.home.items.filter(isTheory);
  if(!all.length)return A.empty(L('Import theory questions to build your first exam.','导入理论题后即可按范围组卷。'));
  const groups=[...new Set(all.map(q=>q.group))],types=[...new Set(all.map(q=>q.kind))];
  main.innerHTML=`<div class="wrap-page narrow">${heading(L('Mock exam','模拟考试'),L('Choose the material and time limit. The clock keeps running when you leave.','选择范围与时长。离开页面后考试计时仍会继续。'))}
    <div class="card padded">
      <div class="cols">
        <fieldset><legend>${L('Groups','题目范围')}</legend>
          <label class="check"><input id="allGroups" type="checkbox" checked>${L('All groups','全部范围')}</label>
          <div class="checklist">${checkGroup('group',groups)}</div></fieldset>
        <fieldset><legend>${L('Question types','题型')}</legend>
          <label class="check"><input id="allTypes" type="checkbox" checked>${L('All types','全部题型')}</label>
          <div class="checklist">${checkGroup('type',types,types.map(kindName))}</div></fieldset>
      </div>
      <div class="cols"><label>${L('Questions','题量')}<input id="count" type="number" min="1" max="100" value="${Math.min(20,all.length)}"></label>
        <label>${L('Minutes','答题时长（分钟）')}<input id="minutes" type="number" min="1" max="240" value="40"></label>
      </div>
      <div class="row spread wrap margin"><strong id="examCount"></strong>${button('startExam',L('Start exam','开始考试'),'Play','primary')}</div>
    </div>
  </div>`;
  const refresh=()=>{
    const gs=selected('group'),ts=selected('type');
    for(const [id,set,list] of [['allGroups',gs,groups],['allTypes',ts,types]]){
      $('#'+id).checked=set.length===list.length;
      $('#'+id).indeterminate=set.length>0&&set.length<list.length;
    }
    const available=all.filter(q=>gs.includes(q.group)&&ts.includes(q.kind)).length;
    const valid=['#count','#minutes'].every(s=>$(s).value&&$(s).validity.valid);
    $('#examCount').textContent=L('Questions selected','本次抽取')+'  '+(valid?Math.min(available,+$('#count').value):0)+' / '+available;
    $('[data-act=startExam]').disabled=!available||!valid;
  };
  for(const [id,name] of [['allGroups','group'],['allTypes','type']])$('#'+id).oninput=e=>$$('input[name='+name+']').forEach(el=>el.checked=e.target.checked);
  $('.wrap-page').addEventListener('input',refresh);refresh();
  actions.startExam=async b=>{
    b.disabled=true;
    try{
      const e=await api('start',{groups:selected('group'),types:selected('type'),count:+$('#count').value,minutes:+$('#minutes').value});
      A.home.exam={count:e.ids.length,until:e.until};
      if(A.page==='exam')mountExam(e);
    }finally{b.disabled=false}
  };
}
async function resume(){
  const e=await api('exam');
  if(e.done){A.home.exam=null;return reviewExam(e)}
  mountExam(e);
}
function mountExam(e){
  let index=e.pos, active=true,pending=Promise.resolve(),tid,interval,finishing=false;
  function save(finish=false){
    clearTimeout(tid);
    const args={key:e.key,index,next:index,answer:[...e.answers[index]],flag:e.flags[index],finish};
    pending=pending.catch(()=>{}).then(async()=>{
      if(!active)return;
      const result=await api('exam',args);
      if(result.done){A.home.exam=null;dispose();modal.close();await reviewExam(result)}
    });
    return pending;
  }
  const persist=()=>{clearTimeout(tid);tid=setTimeout(()=>save().catch(catchUI),250)};
  const jump=async next=>{
    await save();
    if(!active)return;
    index=next;display();persist();
  };
  const keys=event=>keyForQuestion(e.items[index],event);
  const dispose=()=>{
    active=false;clearInterval(interval);clearTimeout(tid);
    window.removeEventListener('keydown',keys);
    A.dispose=A.flush=null;
    for(const k of ['jump','flag','clearAnswer','finishExam'])delete actions[k];
  };
  A.flush=save;A.dispose=dispose;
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
    const q=e.items[index];
    main.innerHTML=`<div class="wrap-page narrow">
      <div class="row spread"><h1>${L('Mock exam','模拟考试')}　${index+1} / ${e.ids.length}</h1><span class="timer">${ic('Timer')}<b id="remaining"></b></span></div>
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
    choices(q,e.answers[index],'exam/'+e.key+'/'+index,a=>{e.answers[index]=a;numbers();persist()},()=>index+1<e.ids.length?jump(index+1):actions.finishExam());
    main.scrollTop=0;numbers();clock();
  }
  actions.jump=b=>jump(+b.dataset.i);
  actions.flag=()=>{e.flags[index]=!e.flags[index];display();persist()};
  actions.clearAnswer=()=>{e.answers[index]=[];forgetEdits('exam/'+e.key+'/'+index+'/');display();persist()};
  actions.finishExam=async()=>{
    const remaining=e.items.filter((q,i)=>!canSubmit(q,e.answers[i])).length;
    if(await confirmEdit(L('Submit your exam?','确认交卷？'),L('Unanswered questions count as incorrect. Remaining questions — ','未答题按错误计，当前未答题数为 ')+remaining,L('Submit','交卷'))&&active)await save(true);
  };
  interval=setInterval(clock,500);display();
}
export async function reviewExam(result){
  const all=await Promise.all(result.ids.map(id=>api('open',{id})));
  const right=result.results.filter(v=>v==='PASS').length;
  main.innerHTML=`<div class="wrap-page narrow">${heading((result.expired?L('Time is up','时间到'):L('Exam results','考试结果'))+' · '+result.score+'%',right+' / '+all.length+' '+L('correct','正确'),button('newExam',L('New exam','重新组卷'),'RotateCcw'))}
    ${all.map(({q},i)=>`<details class="card review" ${i===0?'open':''}><summary class="${result.results[i]==='PASS'?'ok':'bad'}">${i+1}. ${esc(q.title)}　${result.results[i]==='PASS'?L('Correct','正确'):L('Incorrect','错误')}</summary>
        <p class="prose">${esc(q.prompt)}</p>${explanation(q,result.answers[i])}</details>`).join('')}
  </div>`;
  actions.newExam=()=>A.go('exam');main.scrollTop=0;
}

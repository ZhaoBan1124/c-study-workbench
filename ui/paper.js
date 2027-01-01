import {policy,judgeText} from './judge-view.mjs';
// Exam-only controls. No practice draft or assistance is mounted in an exam.
import {A,$,$$,act,actions,savePref,tool,ic,esc,badge,highlight,rich,resetTool,catchUI,toast} from './ui.js';
import {english as en,label,wording,serviceText} from './locale.mjs';
import {examPool,programPool,examTotals} from '../engine/exam-pool.mjs';
import {setName,allSources} from './collections.mjs';
import {createCodeEditor,disposeCodeEditor} from './editing.js';
import {EditorView,keymap,placeholder} from '@codemirror/view';
import {EditorState,Compartment,Prec} from '@codemirror/state';
import {indentWithTab} from '@codemirror/commands';
import {indentUnit} from '@codemirror/language';
import {cpp} from '@codemirror/lang-cpp';
import {basicSetup} from 'codemirror';
import {oneDark} from '@codemirror/theme-one-dark';

const t=(zh,us)=>en?us:zh;
const groups=['examGroup','examType','codeSets','codeKinds'];
const keys=['groups','types','codeSets','codeKinds'];
function field(id,title,choices,types=false){
 return `<fieldset class="examChoice"><legend>${title}</legend>
 <div class="pickTop row spread"><label class="allChoices"><input type="checkbox" id="${id}All" checked>${t('全选','Select all')}</label>
 <div class="row"><small id="${id}Size"></small>${act('clearChoice',t('清空','Clear'),'link','data-set="'+id+'"')}</div></div>
 <div class="pickGrid ${types?'typesGrid':''}" id="${id}" data-field="${id}">
 ${choices.map(([v,title])=>`<label class="checkOption"><input name="${id}" type="checkbox" value="${esc(v)}" checked><span>${esc(title)}</span></label>`).join('')}
 </div></fieldset>`;
}
const num=(title,id,max,value)=>`<label>${title}<input type="number" id="${id}" min="1" max="${max}" value="${value}"></label>`;
export function setupFields(){
 const labs=[...new Set(A.all.filter(x=>x.lab&&!x.lesson).flatMap(q=>allSources(q).map(x=>x.lab)))].sort((a,b)=>a-b);
 return `<div class="examConfig">
 <div class="sectionChoice">
 <label><input id="includeTheory" type="checkbox" checked>${ic('BookOpen',17)}${t('理论','Theory')}<small id="theoryAmount"></small></label>
 <label><input id="includeCode" type="checkbox" ${!labs.length?'disabled':''}>${ic('CodeXml',17)}${t('编程','Coding')}<small id="codeAmount"></small></label>
 </div>
 <div id="paperTheory" class="pickArea">
 ${field('examType',t('理论题型','Question types'),A.types.map(k=>[k,label(k)]),true)}
 ${field('examGroup',t('理论题目范围','Theory sets'),A.groups.map(k=>[k,label(k)]))}
 <label class="checkline"><input type="checkbox" id="inclCaution">${t('包含需要留意题设或版本的题目','Include questions that depend on stated assumptions or a language version')}</label>
 </div>
 <div id="paperCoding" hidden class="pickArea">
 ${field('codeKinds',t('编程题型','Coding tasks'),[['program',t('完整程序','Full program')],['function',t('函数题','Function only')]],true)}
 ${field('codeSets',t('编程题目范围','Coding sets'),labs.map(n=>[n,setName(n,en)]))}
 </div>
 <div class="examFields">
 ${num(t('理论题数量','Theory questions'),'examCount',200,30)}
 ${num(t('编程题数量','Coding tasks'),'codeCount',30,2)}
 ${num(t('时长（分钟）','Minutes'),'examMinutes',240,40)}
 </div>
 <p id="examError" role="alert"></p></div>`;
}
export function collectExam(){
 const pick=id=>$$('#'+id+' input:checked').map(el=>el.value);
 return {groups:pick('examGroup'),types:pick('examType'),includeTheory:$('#includeTheory').checked,includeCode:$('#includeCode').checked,
   codeSets:pick('codeSets').map(Number),codeKinds:pick('codeKinds'),codeCount:+$('#codeCount').value,
   includeCaution:$('#inclCaution').checked,count:+$('#examCount').value,minutes:+$('#examMinutes').value};
}
function usage(count,max){return en?count+' of '+max:'已选 '+count+' / '+max}
const valid=(n,max)=>Number.isInteger(n)&&n>=1&&n<=max;
export function refreshExam(){
 const f=collectExam();
 groups.forEach((id,i)=>{
   const checked=f[keys[i]],n=$$('#'+id+' input').length,master=$('#'+id+'All');
   master.checked=n>0&&checked.length===n;master.indeterminate=checked.length>0&&checked.length<n;
   $('#'+id+'Size').textContent=usage(checked.length,n);
 });
 const a=f.includeTheory,b=f.includeCode;
 $('#paperTheory').hidden=$('#examCount').parentElement.hidden=!a;
 $('#paperCoding').hidden=$('#codeCount').parentElement.hidden=!b;
 const x=examPool(A.bank,f).length,y=programPool(A.all,f).length;
 const c=a&&valid(f.count,200)?Math.min(x,f.count):0,d=b&&valid(f.codeCount,30)?Math.min(y,f.codeCount):0;
 $('#theoryAmount').textContent=a?c+' / '+x:x;$('#codeAmount').textContent=b?d+' / '+y:y;
 const message=!a&&!b?t('请选择理论、编程或两者。','Choose theory, coding or both.'):
   a&&!f.types.length?t('请至少选择一种理论题型。','Select at least one theory type.'):
   a&&!f.groups.length?t('请至少选择一个理论题集。','Select at least one theory set.'):
   a&&!x?t('所选理论范围没有可用题目。','No theory questions match these filters.'):
   b&&(!f.codeKinds.length||!f.codeSets.length||!y)?t('请选择有可用题目的编程题型和题目集。','Choose a coding task type and set with available tasks.'):
   a&&!valid(f.count,200)?t('理论题数量应为 1 至 200 的整数。','Use 1–200 theory questions.'):
   b&&!valid(f.codeCount,30)?t('编程题数量应为 1 至 30 的整数。','Use 1–30 coding tasks.'):
   !valid(f.minutes,240)?t('考试时长应为 1 至 240 分钟的整数。','Set a duration of 1–240 whole minutes.'):'';
 $('#eligible').textContent=wording.examSize((a?x:0)+(b?y:0),message?0:c+d);
 $('#examError').textContent=message;
 $('#examSummary').textContent=message?'':wording.examLength(c+d,f.minutes);
 $('#beginExam').disabled=!!message;
 return !message;
}
function toggleChoices(id,checked){
 for(const el of $$('#'+id+' input'))el.checked=checked;
 refreshExam();
}
actions.clearChoice=el=>toggleChoices(el.dataset.set,false);
export function prepareExamPicker(){
 const saved=A.returnState?.exam||A.ui.examPreset;
 groups.forEach((id,i)=>{
   const list=saved?.[keys[i]]?.map(String);
   if(Array.isArray(list))for(const el of $$('#'+id+' input'))el.checked=list.includes(el.value);
   $('#'+id+'All').onchange=e=>toggleChoices(id,e.target.checked);
 });
 if(saved){
   $('#includeTheory').checked=saved.includeTheory!==false;
   $('#includeCode').checked=!!saved.includeCode&&!$('#includeCode').disabled;
   $('#inclCaution').checked=!!saved.includeCaution;
   $('#examCount').value=saved.count??30;$('#codeCount').value=saved.codeCount??2;$('#examMinutes').value=saved.minutes??40;
 }
 $$('.examConfig input:not([id$=All])').forEach(el=>{el.oninput=refreshExam;el.onchange=refreshExam});
 refreshExam();
}
export const examNote=()=>t(
 '满分 100 分，每题等权。得分按答对题数 ÷ 总题数 × 100 计算，最后保留一位小数。未答不得分，单独记录，不计入练习或错题。编程题须通过全部本地测试。各题型轮流随机抽题，去重并排除讨论题，数量不足时按实际题数出卷。暂离后计时继续，到时自动交卷。',
 'Every question has equal weight. Divide the number correct by the total, multiply by 100 and round the final score to one decimal place. Unanswered items earn no points and are tracked separately from attempts and mistakes. Code must pass all local tests. Random selection rotates through types, omits duplicates and discussion items, and stops when the pool runs out. The timer keeps running while you are away. Your exam is submitted when time runs out.');

export function examWeight(total){
 return `<span class="itemWeight">${t('本题权重','Weight')} 1/${total}</span>`;
}
function scoreLine(paper){
 const {right,total}=examTotals(paper);
 // Older Workbench reports used whole points. Always show the saved score.
 const sign=right*100===paper.score*total?'=':'≈';
 return `<span class="scoreLine">${right} ÷ ${total} × 100 ${sign} ${wording.points(paper.score)}</span>`;
}
export function resultDetails(paper){
 const {total,answered,right,wrong,skips}=examTotals(paper);
 const cells=[[t('已答','Answered'),answered+' / '+total],[t('答对','Correct'),right],[t('答错','Incorrect'),wrong],[t('未答','Unanswered'),skips]];
 return `<div class="scoreDetails">${cells.map(([title,n])=>`<span>${title}<b>${n}</b></span>`).join('')}</div>
 <div class="scoreRule">${scoreLine(paper)}<span>${paper.legacy?t('原试卷按整数计分','Original score rounded to whole points'):t('每题等权，最后保留一位小数','Equal weight, rounded once to one decimal place')}</span></div>`;
}
export function examSheet(paper){
 const {total,answered,right,wrong,skips}=examTotals(paper);
 return `<div class="sheetCount row spread"><span>${t('已答','Answered')} <b>${answered}</b> / ${total}</span><span>${t('未答','Unanswered')} <b>${skips}</b></span></div>
 <div class="sheetCount row spread"><span>${t('答对','Correct')} <b>${right}</b></span><span>${t('答错','Incorrect')} <b>${wrong}</b></span></div>
 <div class="sheetRule">${scoreLine(paper)}</div>`;
}
export function codeQuestion(q,ex,review,pos){
 const footer=`<footer class="answerFoot"><div class="row">
 ${review?'':act('flag',ic('Flag',16)+(ex.flags.includes(q.id)?t('已标记','Flagged'):t('标记此题','Flag')),'btn '+(ex.flags.includes(q.id)?'tint':''))}
 </div><div class="row">${act('prev',ic('ChevronLeft',16)+t('上一题','Previous'),'btn',pos?'':'disabled')}
 ${act('next',pos+1===ex.ids.length?(review?t('返回结果','Results'):t('交卷','Submit exam')):t('下一题','Next')+ic('ChevronRight',16),'btn primary')}</div></footer>`;
 const info=ex.codeResults?.[q.id],ans=ex.answers[q.id]||'';
 const panel=review?`<div class="paperReview">${badge(ex.keys[q.id])}
 ${info&&ex.keys[q.id]!=='SKIP'?' <span class="fine">'+info.passed+' / '+info.total+'</span>':''}
 ${info?.log?'<pre>'+esc(serviceText(info.log))+'</pre>':''}
 ${info?.attempt&&ans.trim()?act('detail',t('判题详情','Test details'),'link','data-id="'+info.attempt+'"'):''}
 <h3>${t('我的代码','Your code')}</h3>${ans.trim()?highlight(ans,true):'—'}
 <h3>${t('参考解析','Explanation')}</h3><p class="textNote">${esc(q.explanation)}</p>
 ${highlight(q.reference,true)}</div>`:
 `<div class="paperEditor"><div class="row spread paperEditorTools"><b>C17</b>
 <span class="fine">${t('交卷时统一判题','Graded on submission')} · 16 KiB</span>
 <div class="row">${wrapButton()}${tool('saveExamCode','Save',t('保存作答','Save answer'))}</div></div>
 <div id="examEditor"></div><span id="examBytes" class="fine" role="status"></span></div>`;
 return `<article id="question" class="paper question codePaper">
 <div class="qHead row spread"><div class="row wrap"><span class="pill">${esc(label(q.type))}</span>${examWeight(ex.originalCount??ex.ids.length)}<h3>${esc(q.no+' '+q.title)}</h3></div>
 ${review?'':resetTool('exam',q.id)}</div>
 <div class="paperSplit"><section class="qScroll">
 ${rich(q.task)}
 ${policy(q.judgePlan)?`<div class="judgeNote">${ic('ShieldCheck',16)}<span><b>${esc(judgeText.check)}</b> ${esc(policy(q.judgePlan))}</span></div>`:''}
 ${q.prototype?'<h4>'+t('函数接口','Function signature')+'</h4>'+highlight(q.prototype):''}
 ${q.driver?'<details><summary>'+t('裁判示例','Sample driver')+'</summary>'+highlight(q.driver,true)+'</details>':''}
 ${q.note?'<p class="textNote">'+esc(q.note)+'</p>':''}
 ${[q.input,q.output].map((v,i)=>v?'<h4>'+(i?t('输出格式','Output'):t('输入格式','Input'))+'</h4>'+rich(v):'').join('')}
 ${q.samples.map((s,i)=>`<h4>${t('样例 ','Example ')}${i+1}</h4><div class="ioPair"><div><label>${t('输入','Input')}</label><pre>${esc(s.input||'—')}</pre></div><div><label>${t('输出','Output')}</label><pre>${esc(s.output)}</pre></div></div>`).join('')}
 </section>${panel}</div>${footer}</article>`;
}
export function wrapButton(){
 const on=A.ui.wrap!==0;
 return tool('toggleWrap','WrapText',on?t('关闭自动换行','Turn off word wrap'):t('开启自动换行','Turn on word wrap'),'wrapBtn'+(on?' isOn':''),'aria-pressed="'+on+'"');
}
let view=null,wrap,dark;
function scheme(){return document.documentElement.dataset.theme==='dark'?oneDark:[]}
function lines(){return A.ui.wrap===0?[]:EditorView.lineWrapping}
export function closePaperCode(){if(view){disposeCodeEditor(view);view=null}}
export function configurePaper(){
 if(view)view.dispatch({effects:[wrap.reconfigure(lines()),dark.reconfigure(scheme())]});
}
export function writePaperCode(q,ex,input,save){
 const parent=$('#examEditor');
 if(!parent||!ex)return;
 const key='paper:'+ex.id+':'+q.id+':code';
 wrap=new Compartment();dark=new Compartment();
 const count=source=>{
   const bytes=new TextEncoder().encode(source).byteLength;
   const info=$('#examBytes');
   if(!info)return;
   info.classList.toggle('bad',bytes>16384);
   info.textContent=(bytes/1024).toFixed(1)+' / 16 KiB'+(bytes>16384?t(' · 超出评测上限',' · Source exceeds the limit'):'');
 };
 view=createCodeEditor(parent,key,ex.answers[q.id]||'',[
   Prec.highest(keymap.of([{key:'Mod-s',run:()=>{save().catch(catchUI);return true}},indentWithTab])),
   basicSetup,cpp(),indentUnit.of('    '),EditorState.tabSize.of(4),
   placeholder(q.prototype?t('只写题目要求的函数。','Implement the requested function here.'):t('在此编写 C 程序。','Write your C program here.')),
   wrap.of(lines()),dark.of(scheme()),
   EditorView.contentAttributes.of({'aria-label':t('考试代码','Exam code'),spellcheck:'false'}),
   EditorView.updateListener.of(u=>{if(u.docChanged){
      const src=u.state.doc.toString();count(src);input(src);
   }})
 ]);
 count(view.state.doc.toString());
}

actions.toggleWrap=async()=>{
 A.ui.wrap=A.ui.wrap===0?1:0;
 for(const b of $$('.wrapBtn'))b.outerHTML=wrapButton();
 A.onUI?.();
 await savePref('ui',A.ui);
};

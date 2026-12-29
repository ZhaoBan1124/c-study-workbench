import {promptFormat} from './import-formats.js';
import {importGuide,manageLibraries} from './study-tools.js';
import {assumption} from './assumptions.mjs';
import {wording} from './locale.mjs';
import {palette,palettes} from './colors.mjs';
import {motionReady,motionMarkup} from './motion.js';
import {english,languageOptions,label as localLabel} from './locale.mjs';
import {leaveAfter,A,$,$$,act,ic,esc,tool,actions,inputs,root,modal,choose,pref,savePref,dialog,close,api,toast,applyUI,drawNav,sync,pct,dateStr,dur,bar,empty,listTitle,span,status,stateIcon,badge,modeName,highlight,timeStr} from './ui.js';
import {displayMarkup,displayReady} from './display.js';
function head(label,sub,right=''){
 return `<div class="pagehead"><div><h1>${label}</h1><p>${sub}</p></div>${right}</div>`
}
function fmtValue(q,answer){
 if(q.type==='判断题')return answer==='T'?q.options[0]:answer==='F'?q.options[1]:'未答';
 if(!Array.isArray(answer))return answer||'未答';
 if(!answer.length||answer.every(v=>!String(v??'').trim()))return '未答';
 return answer.map(v=>Array.isArray(v)?v.join(' 或 '):String(v??'').trim()||'未答').join('、');
}
export const labelOf=fmtValue;
function historyRows(rows){
 return rows.map(r=>{
   const q=A.byId.get(r.qid);if(!q)return '';
   return `<div class="trow histRow">
     <div class="historyTitle"><span class="fine">${esc(span(q))}</span>${act('openQ',esc(listTitle(q)),'link ellip','data-id="'+q.id+'"')}</div>
     <div>${esc(modeName[r.mode])}</div>
     <div>${badge(r.verdict,false,!q.lab)}</div>
     <div class="fine">${r.verdict==='SKIP'?'—':q.lab?(r.mode==='custom'?dur(r.ms):r.passed+' / '+r.total):r.mode==='exam'?'—':timeStr(r.ms)}</div>
     <div class="fine">${dateStr(r.ts)}</div>
     ${act('detail','详情'+ic('ChevronRight',14),'link','data-id="'+r.id+'"')}
   </div>`;
 }).join('')
}
let recordMode='',page=0,serial=0;
export function historyCursor(){
 return {mode:recordMode,page};
}
export async function history(reset=true,restore=null){
 if(reset){
   const previous=A.returnState?.history||restore;
   recordMode=['practice','exam','unanswered','judge','sample','custom'].includes(previous?.mode)?previous.mode:'';
   page=Number.isSafeInteger(previous?.page)&&previous.page>=0?previous.page:0;
 }
 if(A.suite)A.languageState=()=>({view:'records',history:historyCursor()});
 const sid=++serial;
 root.innerHTML=`<div class="scrollPage"><section class="wide">
 ${head(A.suite?'学习记录':A.code?'提交记录':'答题记录',A.suite?'查看理论作答、模考答卷和编程提交，点击详情可回到对应题目。':A.code?'保留每次运行的代码、诊断和结果。只有本地判题更新通过进度。':'复盘每次作答，查看选项、解析和用时。',choose('recordMode',[['','所有记录'],...(A.suite?[['practice','理论练习'],['exam','模考已答'],['unanswered','模考未答'],['judge','编程判题'],['sample','样例测试'],['custom','自定义']]:A.code?[['judge','本地判题'],['sample','样例测试'],['custom','自定义']]:[['practice','日常练习'],['exam','模考已答'],['unanswered','模考未答']])],recordMode,'记录类型'))}
 <div class="paper tbl" id="attemptList"></div></section></div>`;
 let items,count;
 try{({items,count}=await api('history',{mode:recordMode,limit:20,offset:page*20}))}
 catch(e){
    if(sid===serial&&$('#attemptList'))$('#attemptList').innerHTML=empty('读取记录失败',e.message,'TriangleAlert',act('reloadHistory','重试','btn primary'));
    return;
 }
 if(sid!==serial||!$('#attemptList'))return;
 if(page>0&&!items.length){page=Math.max(0,Math.ceil(count/20)-1);return history(false)}
 $('#attemptList').innerHTML=count?`<div class="trow tableHead histRow"><span>题目</span><span>类型</span><span>结果</span><span>${A.suite?'用时 / 通过':A.code?'通过 / 总数':'用时'}</span><span>时间</span><span></span></div>
 ${historyRows(items)}
 <footer class="tableFoot"><span>${wording.history(count)}</span><div class="row">${tool('historyPrev','ChevronLeft','上一页','',page?'':'disabled')}<span>${page+1} / ${Math.ceil(count/20)}</span>${tool('historyNext','ChevronRight','下一页','',(page+1)*20>=count?'disabled':'')}</div></footer>`:empty('还没有记录','完成一次'+(A.code?'编译运行':'答题')+'后，可在这里查看。','History',act('goStudy','开始练习','btn primary'));
}
inputs.recordMode=el=>{recordMode=el.value;page=0;return history(false)};
actions.reloadHistory=()=>history(false);
actions.historyPrev=()=>{page--;return history(false)};
actions.historyNext=()=>{page++;return history(false)};
actions.detail=async el=>{
 el.disabled=true;
 let row;
 try{row=await api('detail',{id:el.dataset.id})}finally{el.disabled=false}
 if(!el.isConnected||A.leaving||modal.open)return;
 const q=A.byId.get(row.qid);
 if(q.lab&&row.verdict==='SKIP'){
   dialog('模考未答',`<h3>${esc(q.title)}</h3><p class="textNote">这道题没有提交代码，不计入编程练习。</p><div class="dialogFoot">${act('close','关闭','btn')}</div>`);
   return;
 }
 if(q.lab)return A.showCodeDetail(row,q);
 dialog('答题详情',`<div class="row spread"><span class="fine">${esc(span(q))}　${dateStr(row.ts)}</span>${badge(row.verdict,false,true)}</div>
 <div class="reviewStem">${esc(q.stem)}</div>
 ${assumption(q.id,english)?`<div class="gradingScope"><b>本地作答约定</b> ${esc(assumption(q.id,english))}</div>`:''}
 <div class="reviewInfo">我的答案　<b>${esc(fmtValue(q,row.answer))}</b>　　 参考答案　<b class="good">${esc(q.accept?.length>1?q.accept.join(' 或 '):fmtValue(q,q.answer))}</b></div>
 <p class="textNote questionExplanation">${esc(q.explanation||'无')}</p><div class="dialogFoot">${act('reviewQ','回看原题'+ic('ArrowRight'),'btn primary','data-id="'+q.id+'" data-rid="'+row.id+'"')}</div>`)
};
export function historyFor(items){
 return items.length?items.map(r=>act('detail',`<div class="row spread">${badge(r.verdict)}<span class="fine">${dateStr(r.ts)}</span></div><div class="row spread"><span>${esc(modeName[r.mode])}${r.mode==='custom'?'':' · '+wording.previousReport(r.passed,r.total)}</span><span class="fine">${dur(r.ms)}　›</span></div>`,'past','data-id="'+r.id+'"')).join(''):empty('没有运行记录','此题的编译和测试记录会保存在这里。','History');
}
export function summary(){
 const stats=Object.values(A.stats),all=A.bank.length,tries=stats.reduce((s,q)=>s+q.tries,0),wins=stats.reduce((s,q)=>s+q.wins,0),done=stats.length,mastered=stats.filter(q=>q.ok).length;
 const xs=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return {label:(d.getMonth()+1)+'/'+d.getDate(),...(A.progress.days.find(v=>v.day===day)||{n:0,pass:0})}});
 const max=Math.max(1,...xs.map(x=>x.n)),isCode=A.code;
 const rate=tries?pct(wins,tries)+'%':'—';
 const title=isCode?'通过':'答对';
 const cards=[[isCode?'已提交':'已练习',done,' / '+all,'BookOpen'],['最近一次'+title,mastered,' 题','CircleCheck'],['累计'+(isCode?'判题':'作答'),tries,' 次','ClipboardList'],[isCode?'提交通过率':'累计正确率',rate,'','Target']];
 root.innerHTML=`<div class="scrollPage"><section class="wide">${head('学习统计',isCode?'仅统计本地判题，测试与自定义运行不影响练习进度。':'按原题集分别记录。模考未答题和讨论题不计入正确率或错题本。',act('goStudy','继续练习'+ic('ArrowRight'),'btn primary'))}
 <div class="metricGrid">${cards.map(([label,n,of,icon])=>`<section class="paper metric"><div class="row spread">${label}${ic(icon,20)}</div><strong>${n}</strong><span>${of}</span></section>`).join('')}</div>
 <div class="statsLayout"><section class="paper"><h3 class="boxTitle">${isCode?'实验进度':'题目集进度'}</h3>
 ${A.groups.map(g=>{
   const qs=A.bank.filter(q=>isCode?q.lab===g:q.group===g);
   const n=qs.filter(q=>status(q.id)==='good').length,k=qs.filter(q=>A.stats[q.id]).length;
   return act('studyGroup',`<div class="row spread"><strong>${esc(isCode?A.labName(g):localLabel(g))}</strong><span class="fine">${title} ${n} / ${qs.length}　·　已练 ${k}</span></div>${bar(n,qs.length)}`,'statsGroup','data-group="'+esc(g)+'"')
 }).join('')}</section><aside><section class="paper"><h3 class="boxTitle">近七天练习量</h3><div class="weekly">${xs.map(x=>`<div title="共 ${x.n} 次，${title} ${x.pass} 次"><b>${x.n}</b><div class="vbar" style="height:${Math.max(2,126*x.n/max)}px"><i style="height:${pct(x.pass,x.n)}%"></i></div><span>${x.label}</span></div>`).join('')}</div><div class="legend row"><span><i class="blue"></i>${title}</span><span><i></i>未${title}</span></div></section>
 <section class="paper"><h3 class="boxTitle">需要再练的题目</h3>${stats.filter(q=>!q.ok).sort((a,b)=>(b.tries-b.wins)-(a.tries-a.wins)).slice(0,6).map(st=>{let q=A.byId.get(st.qid);return act('openQ','<span class="fine">'+esc(span(q))+' · 未通过 '+(st.tries-st.wins)+' 次</span><strong>'+esc(listTitle(q))+'</strong>','found','data-id="'+q.id+'"')}).join('')||'<p class="padded fine">目前没有需要订正的题。</p>'}</section></aside></div></section></div>`;
}
actions.goStudy=()=>A.route?A.route('theory'):A.navigate('practice');
actions.nav=el=>A.route?A.route(el.dataset.nav):A.navigate(el.dataset.nav);
actions.studyGroup=el=>A.route?A.route('group',el.dataset.group):A.openGroup(el.dataset.group);
function settingSelect(label,markup,help=''){return `<div class="setting"><div><strong>${label}</strong>${help?'<small>'+esc(help)+'</small>':''}</div>${markup}</div>`}
function appearance(){
 const [id,name]=palette(A.ui.accent);
 const swatch=([key,label,solid,bright,tint])=>{
   const properties=`--cSolid:${solid};--cLight:${bright};--cTint:${tint}`;
   return `<label class="themeChoice" style="${properties}" title="${label}">
       <input type="radio" name="palette" value="${key}" aria-label="${label}" data-input="accent" ${key===id?'checked':''}>
       <span class="swatch">${ic('Check',15)}</span>
   </label>`;
 };
 return `<section class="colorsPanel">
 <div class="row spread wrap appearanceTop"><h3 class="row">${ic('Palette',18)} 外观</h3>
  ${choose('theme',[['light','浅色'],['dark','深色'],['auto','跟随系统']],A.ui.theme||'light','外观')}</div>
 <div class="row spread wrap paletteTitle">
   <div class="row"><strong id="paletteHeading">主题色</strong><span class="pill" id="currentPalette" aria-live="polite">${name}</span></div>
   ${act('defaultPalette',ic('RotateCcw',14)+'恢复默认色','link','title="恢复经典蓝，保留明暗模式" '+(id==='blue'?'disabled':''))}
 </div>
 <div id="paletteList" role="radiogroup" aria-labelledby="paletteHeading">${palettes.map(swatch).join('')}</div>
 <div class="lookPreview" aria-hidden="true">
  <div class="lookNav"><i></i><b></b><b></b><b></b></div>
  <div class="lookSide"><b></b><b></b><b></b></div>
  <div class="lookContent"><i></i><b></b><b></b><i></i></div>
 </div>
 <div class="fine row spread wrap paletteHelp"><span>只对当前账号生效</span><span role="status" id="paletteState"></span></div>
 </section>`;
}
let colorRequest=0;
async function changePalette(name){
 const id=palette(name)[0],old=A.ui.accent||'blue',req=++colorRequest;
 const note=$('#paletteState');
 A.ui.accent=id;applyUI();
 if(note)note.textContent='正在保存…';
 try{
   await savePref('ui',A.ui);
   if(req===colorRequest&&note)note.textContent='已保存';
 }catch(e){
   if(req===colorRequest){A.ui.accent=old;applyUI();if(note)note.textContent='保存失败'}
   toast(e.message,true);
 }
}
inputs.accent=el=>{if(el.checked)return changePalette(el.value)};
actions.defaultPalette=()=>changePalette('blue');
export function settings(){
 dialog('设置与数据',`${A.companion?.panelLinks()||''}<div class="settingsGrid">
 <div class="settingsRead">
 ${appearance()}
 ${A.suite?settingSelect('语言',choose('language',languageOptions,english?'en':'zh-CN','语言','languageChoice')):''}
 <label class="setting exitPrefs" for="confirmAppExit">
   <span><strong id="exitPrefLabel">退出前确认</strong><small id="exitPrefNote">点击窗口关闭按钮或按 Alt+F4 时询问。仅对当前账号生效。</small></span>
   <span class="wheelSwitch"><input id="confirmAppExit" type="checkbox" role="switch" data-input="confirmAppExit" aria-labelledby="exitPrefLabel" aria-describedby="exitPrefNote" ${A.ui.confirmAppExit!==false?'checked':''}></span>
 </label>
 <div class="textPrefs"><h3 class="row">${ic('AlignLeft',17)} 阅读与编辑</h3>
 ${settingSelect('题目字号',choose('font',[14,15,16,17,18,20,22].map(s=>[s,s+' px']),A.ui.font||16,'题目字号'))}
 ${A.suite||A.code?settingSelect('代码字号',choose('edit',[13,14,15,16,17,18,20,22].map(s=>[s,s+' px']),A.ui.edit||15,'代码字号')):''}
 </div>
</div>
 <div class="settingsDevice">${displayMarkup()}${motionMarkup()}
 <section class="userDataPanel"><h3 class="row">${ic('DatabaseBackup',17)} 本地数据</h3>
 ${settingSelect('备份学习记录',act('saveDb',ic('DatabaseBackup')+'生成副本','btn small'),'副本保存在当前账号内。删除账号前，请把要保留的副本复制到其他位置。')}
 <div id="savedDb" aria-live="polite"></div>
 ${(!A.code||A.suite)&&!A.locked?`<div class="setting bankSetting"><div><strong>题库管理</strong><small>查看或删除当前账号导入的题库。</small></div>${act('manageBanks',ic('FolderOpen',16)+'管理','btn small')}</div>`:''}
 ${(!A.code||A.suite)&&!A.locked?settingSelect('导入个人补充题',act('importHelp',ic('FileUp')+'导入','btn small'),'支持判断、单选、多选、填空。课程原题保持不变。'):''}
 </section></div></div>
 <details class="settingsAbout"><summary>学习数据说明</summary><span class="pill">v${__STUDY_VERSION__}</span>
 <div class="muted about">练习进度、收藏和笔记按账号保存在本机。编程题按给定输入和期望输出判分。若题目要求使用指定函数或算法，请另外核对自己的写法。讨论题不计分。
 <p>学习和编程可以离线使用。检查更新、网页搜索和打开外部链接均由你主动发起。</p></div></details>`,'settingsModal');
 const end=$('.modalHead [data-act=close]',modal);end.className='btn small primary';end.textContent='完成';end.title='完成';end.setAttribute('aria-label','完成');
 displayReady();motionReady();
}
actions.settings=settings;
inputs.confirmAppExit=async el=>{
 const prev=A.ui.confirmAppExit!==false,ui=A.ui;
 el.disabled=true;
 ui.confirmAppExit=el.checked;
 try{await savePref('ui',ui)}
 catch(e){ui.confirmAppExit=prev;el.checked=prev;throw e}
 finally{el.disabled=false}
};
inputs.language=async el=>{
 const lang=english?'en':'zh-CN';
 if(el.value===lang||el.disabled)return;
 const choice=el.value;
 if(A.confirmSettings&&!await A.confirmSettings()){el.value=lang;return}
 el.disabled=true;modal.inert=true;root.inert=true;
 try{
    const state=A.languageState?.()||{view:A.view};
    await A.flush?.();
    while(A.saving.length)await Promise.all([...A.saving]);
    sessionStorage.setItem('resume-language',JSON.stringify(state));
    await api('auth/language',{language:choice});
    location.reload();
 }catch(error){
    sessionStorage.removeItem('resume-language');
    el.disabled=false;el.value=lang;modal.inert=false;root.inert=false;
    toast(error.message,true);
 }
};
actions.saveDb=async el=>{
 el.disabled=true;
 try{await A.flush?.();await Promise.all([...A.saving]);const d=await api('backup');if($('#savedDb')&&el.isConnected)$('#savedDb').innerHTML=`<p class="savePath">已保存到 ${esc(d.path)}</p>`;toast('学习记录备份完成')}finally{el.disabled=false}
};
for(const k of ['edit','font','theme']){
 inputs[k]=el=>{A.ui[k]=k==='theme'?el.value:Number(el.value);applyUI();pref('ui',A.ui);drawNav();A.onUI?.()};
}
async function showLibraries(notice=''){
 if(!A.user||A.closing||A.leaving||A.locked)return;
 if(modal.classList.contains('settingsModal')&&A.confirmSettings&&!await A.confirmSettings())return;
 const owner=A.user;
 const banks=await api('libraries');
 if(A.user!==owner||A.closing||A.leaving||A.locked)return;
 manageLibraries({modal,open:dialog,icon:ic,esc,en:english,owner:owner.name,banks,notice,
    lookup:id=>{
      const q=A.byId.get(id);
      return q&&{title:q.lab?q.title:q.stem,group:localLabel(q.group)};
    },
    add:()=>actions.importHelp(),
    remove:async request=>{
      let done=false;
      const apply=async()=>{
        if(A.user!==owner||A.locked||A.closing)throw Error('当前账号已切换。');
        await api('library/delete',request);done=true;
      };
      if(A.route)await A.route('home','',0,apply);
      else if(await leaveAfter(apply)){
         close();await sync();A.view='';await A.navigate('practice');
      }
      if(!done)throw Error('请先完成当前保存或评测。');
      if(A.user===owner&&!A.closing)await showLibraries('已删除题库');
    }});
}
actions.manageBanks=()=>showLibraries();
actions.importHelp=async()=>{
 if(modal.classList.contains('settingsModal')&&A.confirmSettings&&!await A.confirmSettings())return;
 dialog('导入题库',`<div class="about">支持 UTF-8 编码的 JSON 数组和 c-study/v1 文件。导入的题库仅当前账号可见，与内置题库分开保存。</div>
 <div id="importGuide"></div>
 <details class="importSpec"><summary>查看文件格式</summary><div class="spec"><b>题目字段</b><p>必填 type（题型）、stem（题干）、answer（答案）。可选 explanation（解析）、group、topic、no。缺少解析时显示“无”。重新导入相同题目可补齐缺失的解析。</p>
 <pre>[{"type":"single","stem":"9 % 2 = ?","options":["0","1"],"answer":"B","explanation":"9 = 4 × 2 + 1"}]</pre>
 <b>判断题与单选题</b><p>判断题用 T 或 F，单选题用选项字母。选择题还需提供 options 字符串数组。</p>
 <b>多选题与填空题</b><p>多选题可用 ["A","C"]。填空题按空顺序给出答案，例如 [["2","2.0"], "x"] 代表两空，第一空接受两种写法。区分大小写并忽略首尾空白。</p></div>
 </details>
 <div class="importChooser"><label>${ic('FileUp',16)}选择 JSON 文件<input type="file" id="localFile" accept=".json,application/json"></label><span id="fileLabel" aria-live="polite">尚未选择文件</span></div>
 <div class="dialogFoot bankImporter">${act('manageBanks',ic('FolderOpen',16)+'题库管理','btn manageEntry')}${act('settings','返回','btn')}${act('doImport','导入题库','btn primary','disabled')}</div>`,'importDialog');
 const file=$('#localFile'),ok=$('[data-act=doImport]');
 file.onchange=()=>{
   const chosen=file.files[0];ok.disabled=!chosen;
   $('#fileLabel').textContent=chosen?.name||'尚未选择文件';
 };
 importGuide($('#importGuide'),{en:english,icon:ic,rules:promptFormat(english,$('#importGuide'))(`最外层为 JSON 数组，每个文件 1 至 1000 题、最多 2 MiB。每题一个对象，必须有 type、stem（完整题干）、answer。可选 explanation（解析）、group（分组，最多 40 字）、topic（知识点，最多 60 字）、no（原题号，最多 30 字）。stem 必须为非空字符串。explanation 可省略，提供时为字符串。两者各不超过 24000 字。
- 判断题用 type "true-false"，answer 为 "T" 或 "F"。
- 单选题用 "single"，answer 如 "B"。多选题用 "multiple"，answer 如 ["A","C"]，至少两项且不重复。选择题的 options 按原序列出 2 至 12 个非空选项字符串，A 对应第一项，文字里不重复选项编号，每项最多 8000 字。
- 填空题用 "fill"。answer 按空的顺序列出每空可接受的答案，例如 [["2","2.0"],["x"]] 表示两空。最多 20 空，每个答案为非空字符串，最多 1000 字。区分大小写，只保留可核实的等价写法。
仅支持以上四种理论题。请用指定的英文字段名和题型值，不加外层对象或 id。`)});
};
actions.doImport=async()=>{
 const picker=$('#localFile'),owner=A.user;
 if(picker?.disabled)return;
 const file=picker?.files[0];if(!file)throw Error('请先选择 JSON 文件。');
 if(file.size>8*1024*1024)throw Error('文件超过 8 MiB。');
 const submit=$('[data-act=doImport]',modal);
 picker.disabled=submit.disabled=true;
 try{
   let rows;
   try{rows=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))}
   catch{throw Error('文件格式有误，请检查 JSON 和 UTF-8 编码。')}
   if(!owner||A.user!==owner||!modal.open||!picker.isConnected||picker.files[0]!==file)return;
   if(Array.isArray(rows)&&file.size>2*1024*1024)throw Error('文件超过 2 MiB。');
   const result=await api('import',{rows,filename:file.name});
   if(A.user!==owner)return;
   const stay=picker.isConnected&&modal.open;
   if(stay)close();
   await sync();
   if(stay){if(A.route&&result.open)await A.route('open',result.open);else if(A.route)await A.route('theory');else await A.navigate('practice')}
   toast(wording.imported(result.added,result.skipped,result.updated));
 }finally{if(picker.isConnected)picker.disabled=submit.disabled=false}
};

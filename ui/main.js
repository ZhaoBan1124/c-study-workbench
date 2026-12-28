import {A,L,$,$$,api,main,top,modal,button,brand,tool,ic,esc,actions,heading,kindName,stamp,isTheory,isCode,qTitle,showDialog,confirmEdit,toast,catchUI} from './ui.js';
import {shortcutGuide} from './shortcuts.js';
import {installEditing,editTools,bindText,forgetEdits} from './editing.js';
import {isDark,repaint} from './display.js';
import {choices,answerText,explanation,keyForQuestion,canSubmit,examSetup,reviewExam} from './quiz.js';
import {workspace,mountCode,diagnose,sampleMarkup,labels} from './coding.js';

const version='v2.7.4-Demo';
const navs=()=>[
  ['home','House',L('Home','首页')],['learn','GraduationCap',L('Learn','基础学习')],
  ['theory','BookOpen',L('Theory','理论练习')],['code','CodeXml',L('Code','编程练习')],
  ['exam','ClipboardCheck',L('Exam','模拟考试')],['wrong','BookX',L('Review','错题本')],
  ['star','Star',L('Saved','收藏')],['history','Clock3',L('History','学习记录')],
  ['stats','ChartNoAxesColumn',L('Stats','统计')],['team','Users',L('Project','开发者')]
];
const nameOf=page=>navs().find(([k])=>k===page)?.[2]||'';
const titleFor=id=>id==='@exam'?L('Mock exam','模拟考试'):id==='@scratch'?kindName('scratch'):A.home.items.find(q=>q.id===id)?.title||id;
const itemButton=(q,cls='')=>`<button type="button" class="itemLine ${cls}" data-act="open" data-id="${esc(q.id)}">
  <span class="typeIcon ${q.status==='passed'?'ok':q.status==='wrong'?'bad':''}">${ic(q.status==='passed'?'CheckCheck':q.kind==='lesson'?'GraduationCap':isCode(q)?'CodeXml':'BookOpen')}</span>
  <span class="itemTitle"><strong>${esc(q.title)}</strong><small>${esc(q.group)} · ${esc(kindName(q.kind))}</small></span>
  ${q.star?ic('Star',15):''}</button>`;
const importBtn=()=>button('import',L('Import library','导入题库'),'Upload','primary');
const scratchBtn=()=>button('scratch',L('Open scratchpad','自由编程'),'Terminal','');
const conditions={learn:q=>q.kind==='lesson',code:q=>isCode(q),theory:isTheory,wrong:q=>q.status==='wrong',star:q=>q.star};
const sets={};
const stateName=s=>s==='passed'?L('Complete','已完成'):s==='wrong'?L('Review','待订正'):L('Not started','未完成');
function showAuth(create=!A.home.exists){
  A.user=null;A.id=null;A.page='home';
  document.body.classList.add('auth-page');
  repaint();
  top.innerHTML=`${brand()}<div class="grow"></div>${button('lang',L('简体中文','English'),'Languages','ghost')}`;
  main.innerHTML=`<div class="auth-wrap">
    <section class="welcome">
      <div class="row"><span class="tag">C17</span><span class="muted">${version}</span></div>
      <h1>${L('Learn C at your own pace.','从第一行 C 开始。')}</h1>
      <p>${L('Bring your own exercises or open a blank editor. Compile code, review mistakes and keep your notes on this computer.','导入自己的练习，或从空白编辑器开始。在这台电脑上完成编译、订正和笔记。')}</p>
      <div class="row local-badge">${ic('LockKeyhole',16)}${L('Local profiles · Works offline','本机账号 · 离线使用')}</div>
    </section>
    <form class="card authForm" id="auth">
      <h2>${create?L('Create a local profile','创建本机账号'):L('Welcome back','欢迎回来')}</h2>
      <p class="muted">${L('Your profile stays on this computer.','账号信息仅存放在这台电脑上。')}</p>
      <label>${L('Name','账号')}<input id="name" required autocomplete="off" maxlength="32" placeholder="${L('Your study name','用于学习的昵称')}"></label>
      <label>${L('Password','密码')}<input type="password" id="pass" required minlength="8" maxlength="128" autocomplete="${create?'new-password':'current-password'}" placeholder="${L('At least 8 characters','至少 8 个字符')}"></label>
      ${create?`<label>${L('Confirm password','确认密码')}<input type="password" required id="repeat" autocomplete="new-password" maxlength="128"></label>`:''}
      <label class="check"><input id="automatic" type="checkbox">${L('Sign in automatically on this PC','在这台电脑上自动登录')}</label>
      <p id="authError" class="bad" role="alert"></p>
      <button class="btn primary" id="enter" type="submit">${create?L('Create profile','注册并开始'):L('Sign in','登录')}${ic('ArrowRight')}</button>
      ${A.home.exists?button('switchMode',create?L('Sign in instead','已有账号，前往登录'):L('Create a new profile','创建新账号'),'','ghost'):''}
    </form>
  </div>`;
  actions.lang=()=>{A.lang=A.lang==='en'?'zh':'en';showAuth(create)};
  actions.switchMode=()=>showAuth(!create);
  $('#auth').onsubmit=async e=>{
    e.preventDefault();const el=$('#enter');el.disabled=true;
    try{
      const password=$('#pass').value;
      if(create&&password!==$('#repeat').value)throw Error(L('Passwords do not match.','两次密码输入不一致。'));
      A.home=await api('sign',{create,name:$('#name').value,password,automatic:$('#automatic').checked,language:A.lang});
      await boot();
    }catch(err){if($('#authError'))$('#authError').textContent=err.message;else catchUI(err)}
    finally{el.disabled=false}
  };
}
function renderBar(){
  document.body.classList.remove('auth-page');
  top.innerHTML=`<button class="brandLink" data-act="nav" data-page="home" aria-label="C Study Workbench">${brand()}</button>
    <nav>${navs().map(([key,icon,title])=>`<button type="button" data-act="nav" data-page="${key}" title="${title}" ${A.page===key?'aria-current="page"':''}>${ic(icon,17)}<span>${title}</span></button>`).join('')}</nav>
    <div class="row topTools">
      ${tool('search',L('Find an item','搜索题目')+' · Ctrl+K','Search')}
      ${tool('fullscreen',L('Full screen','全屏'),'Maximize')}
      ${tool('theme',isDark()?L('Light mode','浅色模式'):L('Dark mode','深色模式'),isDark()?'Sun':'Moon')}
      ${tool('help',L('User guide','使用教程'),'CircleHelp')}
      ${tool('profile',L('Profile','个人中心'),'UserRound')}
      ${tool('settings',L('Settings','设置'),'Settings')}
    </div>`;
  $('nav [aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  window.chrome?.webview?.postMessage('screen');
}
A.updateBar=A.updateTheme=renderBar;
function dashboard(){
  const items=A.home.items,first=items.length===0;
  const status=items.filter(q=>q.status==='passed').length;
  const onExam=A.home.exam;
  main.innerHTML=`<div class="wrap-page">
    <section class="intro">
      <div><div class="eyebrow">${ic('LibraryBig')} ${L('Study desk','学习空间')} · ${version}</div>
      <h1>${first?L('Set up your study desk','开始你的学习计划'):L('Welcome back, ','欢迎回来，')+esc(A.home.name)}</h1>
      <p class="muted">${first?L('Your library is empty. Import a local JSON file or try a C program in the scratchpad.','目前没有题目。导入本机 JSON 文件，或在自由编程中编译第一段 C 代码。'):L('Completed','已完成')+' '+status+' / '+items.length+'　·　'+L('To review','待订正')+' '+items.filter(q=>q.status==='wrong').length}</p>
      <div class="row wrap">${importBtn()}${scratchBtn()}</div></div>
      <div class="motif" aria-hidden="true"><span>{</span><div><i></i><i></i><i></i><i></i><i></i></div><span>}</span></div>
    </section>
    ${onExam?`<div class="card padded row spread wrap margin"><b>${L('You have an exam in progress.','你有一场尚未交卷的考试。')}</b>${button('nav',onExam.until<=Date.now()?L('View results','查看成绩'):L('Resume exam','继续考试'),'Timer','primary','data-page="exam"')}</div>`:''}
    <div class="homeCards">${['learn','theory','code'].map((k,i)=>{
      const all=items.filter(conditions[k]),complete=all.filter(q=>q.status==='passed').length;
      const ratio=all.length?Math.round(100*complete/all.length):0;
      return `<article class="card path"><div class="pathHead"><span class="tile">${ic(navs()[i+1][1],24)}</span><h2>${nameOf(k)}</h2></div>
        <p class="muted">${[L('Read a lesson and run its examples.','阅读讲解，跟着示例动手运行。'),L('Check your answers and revisit mistakes.','按组练习，核对答案并订正错题。'),L('Write, compile and test your own code.','编写 C 程序，测试样例并本地判题。')][i]}</p>
        <div class="row spread metric"><span><b>${complete}</b> / ${all.length}</span><small>${ratio}%</small></div><progress value="${ratio}" max="100"></progress>
        <button class="path-action" data-act="nav" data-page="${k}">${[L('View lessons','查看课程'),L('Browse questions','浏览题目'),L('Open workspace','进入编程')][i]}${ic('ArrowRight',16)}</button></article>`;
    }).join('')}</div>
    <div class="row spread wrap margin"><h2>${L('Recent activity','最近练习')}</h2>${button('nav',L('View history','学习记录'),'Clock3','ghost','data-page="history"')}</div>
    <div class="card" id="recent"></div>
  </div>`;
  const recent=$('#recent');
  api('history').then(({rows})=>{if(recent.isConnected)recent.innerHTML=eventRows(rows.slice(0,4))}).catch(catchUI);
}
function empty(msg){
  main.innerHTML=`<div class="wrap-page"><section class="card empty">
    <span class="tile">${ic('FolderOpen',27)}</span><h2>${nameOf(A.page)}</h2><p>${esc(msg)}</p>
    <div class="row wrap">${importBtn()}${scratchBtn()}</div></section></div>`;
}
A.empty=empty;
function shelf(page){
  const list=A.home.items.filter(conditions[page]);
  if(!list.length)return empty(page==='wrong'?L('No mistakes to review yet.','目前没有需要订正的题目。'):page==='star'?L('Use the star beside an item to save it here.','点击题目旁的星标即可收藏。'):L('Import a local library to get started.','导入本地题库后即可练习。'));
  const filter=sets[page]??={group:'',kind:'',state:'',search:''};
  const menu=(id,values,title,label=s=>s)=>`<select id="${id}" aria-label="${esc(title)}"><option value="">${esc(title)}</option>${values.map(v=>`<option value="${esc(v)}" ${v===filter[id]?'selected':''}>${esc(label(v))}</option>`).join('')}</select>`;
  main.innerHTML=`<div class="wrap-page">${heading(nameOf(page),'',`<div class="row wrap">${page==='code'?scratchBtn():''}${button('random',L('Random','随机练习'),'Shuffle')}${button('first',L('In order','顺序练习'),'Play','primary')}</div>`)}
    <section class="card list">
      <div class="filters">
        <label class="find">${ic('Search')}<input type="search" id="search" aria-label="${L('Search','搜索')}" placeholder="${L('Search titles, groups or IDs','搜索题名、分组或编号')}" value="${esc(filter.search)}"></label>
        ${menu('group',[...new Set(list.map(q=>q.group))],L('All groups','全部分组'))}
        ${menu('kind',[...new Set(list.map(q=>q.kind))],L('All types','全部题型'),kindName)}
        ${menu('state',['new','passed','wrong'],L('All progress','全部进度'),stateName)}
      </div>
      <div id="shelf"></div><div id="paging" class="row spread wrap"></div>
    </section></div>`;
  let index=0,filtered=[];
  const draw=()=>{
    filtered=list.filter(q=>(!filter.group||filter.group===q.group)&&(!filter.kind||filter.kind===q.kind)&&(!filter.state||q.status===filter.state)&&matches(q,filter.search));
    $('#shelf').innerHTML=filtered.slice(index,index+40).map(q=>itemButton(q)).join('')||`<p class="hint">${L('No matches. Try another filter.','没有符合条件的内容，请调整筛选。')}</p>`;
    $$('[data-act=random],[data-act=first]').forEach(b=>b.disabled=!filtered.length);
    $('#paging').innerHTML=`<span>${filtered.length?index+1:0} – ${Math.min(index+40,filtered.length)} / ${filtered.length}</span><div class="row">${button('prevPage',L('Previous','上一页'),'ArrowLeft','small',index?'':'disabled')}${button('nextPage',L('Next','下一页'),'ArrowRight','small',index+40<filtered.length?'':'disabled')}</div>`;
    A.sequence=filtered.map(q=>q.id);
  };
  for(const el of $$('.filters input,.filters select'))el.oninput=()=>{filter[el.id]=el.value;index=0;draw()};
  actions.prevPage=()=>{index=Math.max(0,index-40);draw();main.scrollTop=0};
  actions.nextPage=()=>{index+=40;draw();main.scrollTop=0};
  actions.first=()=>A.go(page,A.sequence[0]);
  actions.random=()=>{
    const s=A.sequence;
    for(let i=s.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[s[i],s[j]]=[s[j],s[i]]}
    return A.go(page,s[0]);
  };
  draw();
}
function matches(q,value){
  const key=[q.id,q.group,q.title,kindName(q.kind)].join(' ').toLocaleLowerCase();
  return value.toLocaleLowerCase().split(/\s+/).every(w=>key.includes(w));
}
function notePanel(){
  return `<div class="notebook"><div class="row spread"><h3>${ic('NotebookPen',16)} ${L('My notes','我的笔记')}</h3>${editTools('notes')}</div>
    <textarea id="notes" maxlength="8000" placeholder="${L('Record your reasoning here.','写下思路和需要回看的细节。')}" aria-label="${L('Notes','笔记')}"></textarea></div>`;
}
function titleRow(q,draft){
  const index=A.sequence.indexOf(q.id);
  const step=(i,icon,title)=>tool('jumpItem',title,icon,'data-next="'+i+'" '+(i<0||i>=A.sequence.length?'disabled':''));
  return `<div class="work-head">
    <div class="row"><button type="button" class="iconBtn" data-act="back" aria-label="${L('Back','返回')}">${ic('ArrowLeft')}</button>
      <div><div class="muted">${esc(q.group)}${q.group?'　·　':''}${kindName(q.kind)}</div><h1>${esc(qTitle(q))}</h1></div>
    </div>
    <div class="row wrap"><small id="saveState"></small>
    ${q.kind==='scratch'?'':`<span id="statusPill"></span>${tool('star',L('Save item','收藏'),'Star','aria-pressed="'+draft.star+'"')}
    ${tool('reset',L('Reset progress','重置进度'),'RotateCcw')}
    ${index<0?'':step(index-1,'ArrowLeft',L('Previous','上一题'))+`<small>${index+1} / ${A.sequence.length}</small>`+step(index+1,'ArrowRight',L('Next','下一题'))}`}</div>
  </div>`;
}
async function study(id){
  const {q,draft}=await api('open',{id});
  const theory=isTheory(q),lesson=q.kind==='lesson',free=q.kind==='scratch';
  let enabled=true,timer=null,mutation=0,applied=0,pending=Promise.resolve(),unmount;
  const session=A.home.session;
  function flagState(text,failed=false){
    if(!enabled)return;
    $('#saveState').textContent=text;$('#saveState').classList.toggle('bad',failed);
  }
  const save=()=>{
    clearTimeout(timer);
    if(mutation===applied)return pending;
    const version=mutation;
    const data={id,notes:draft.notes,...(theory?{answers:[...draft.answers]}:{input:draft.input,source:draft.source})};
    pending=pending.catch(()=>{}).then(async()=>{
      if(version<=applied)return;
      await api('edit',data,session);
      applied=version;
      if(applied===mutation)flagState(L('Saved locally','已保存到本机'));
    }).catch(err=>{flagState(L('Save failed','保存失败'),true);throw err});
    return pending;
  };
  const changed=()=>{
    mutation++;clearTimeout(timer);flagState(L('Saving…','保存中…'));
    timer=setTimeout(()=>save().catch(catchUI),350);
  };
  A.flush=save;
  const status=()=>{
    if(free)return;
    const st=$('#statusPill');
    st.className='tag '+(draft.status==='wrong'?'bad':draft.status==='passed'?'ok':'');
    st.textContent=stateName(draft.status);
  };
  A.updateStatus=status;
  const header=titleRow(q,draft);
  const body=`<p class="prose">${esc(q.prompt)}</p>`;
  const lessonBody=lesson?`<div class="lesson-text">${body}
    ${q.steps.length?`<div class="trace"><div class="row spread"><h3>${ic('Layers3',18)} ${L('Walkthrough','手算推演')}</h3><small id="stepValue"></small></div>
      <div class="row wrap" id="steps"></div><p id="traceText" class="prose"></p></div>`:''}
    ${q.explanation?`<p class="prose">${esc(q.explanation)}</p>`:''}
    ${button('done',L('Mark complete','标记完成'),'Check','primary')}</div>`:'';
  if(theory){
    main.innerHTML=`<div class="wrap-page narrow">${header}<div class="card padded">
      ${body}<div id="answerFields"></div><div class="row wrap margin">
        ${button('check',L('Check answer','提交答案'),'Check','primary')}${button('reveal',L('Show answer','查看解析'),'Eye')}
        ${button('tryAgain',L('Try again','重新作答'),'RotateCcw','ghost')}</div><div id="feedback" aria-live="polite"></div>
        ${notePanel()}</div></div>`;
    function buildChoices(){
      choices(q,draft.answers,'practice/'+id,a=>{draft.answers=a;$('#feedback').replaceChildren();changed()},()=>actions.check());
    }
    actions.tryAgain=()=>{draft.answers=[];forgetEdits('practice/'+id+'/');buildChoices();$('#feedback').replaceChildren();changed()};
    actions.reveal=()=>{$('#feedback').innerHTML=explanation(q,draft.answers)};
    actions.check=async()=>{
      if(!canSubmit(q,draft.answers))return toast(L('Answer every part first.','请先完成作答。'));
      const b=$('[data-act=check]');
      if(b.disabled)return;
      const answer=[...draft.answers];b.disabled=true;
      try{
        await save();
        const {verdict}=await api('answer',{id,answer},session);
        if(!enabled)return;
        const ok=verdict==='PASS';
        draft.status=ok?'passed':'wrong';status();
        if(JSON.stringify(answer)===JSON.stringify(draft.answers))$('#feedback').innerHTML=`<h3 class="margin ${ok?'ok':'bad'}">${labels()[verdict]}</h3>${explanation(q,answer)}`;
      }finally{b.disabled=false}
    };
    const keys=e=>keyForQuestion(q,e);
    window.addEventListener('keydown',keys);unmount=()=>window.removeEventListener('keydown',keys);
    buildChoices();
  }else{
    const tabs=lesson?[]:[
      ['prompt',free?L('Scratchpad','自由编程'):L('Description','题目描述'),'BookOpen'],
      ['hints',L('Hints','提示'),'Lightbulb'],
      ...(free?[]:[['solution',L('Solution','参考解析'),'CodeXml']]),
      ['history',L('History','历史'),'Clock3']
    ];
    main.innerHTML=`<div class="wrap-page studio">${header}<div class="work-grid">
      <aside class="card details">
      ${lesson?lessonBody:`<div class="tabbar">${tabs.map(([k,label,icon])=>button('tab',label,icon,'ghost small','data-tab="'+k+'"')).join('')}</div>
        <div id="statement"></div>`}
      ${notePanel()}</aside>${workspace(q)}</div></div>`;
    unmount=mountCode(q,draft,changed);
    if(lesson){
      actions.done=async b=>{
        if(draft.status==='passed')return;
        b.disabled=true;
        try{await save();await api('answer',{id});if(enabled){draft.status='passed';status();toast(L('Lesson complete','课程已完成'))}}
        finally{b.disabled=false}
      };
      const showStep=i=>{
        $('#stepValue').textContent=(i+1)+' / '+q.steps.length;
        $('#steps').innerHTML=q.steps.map((_,j)=>button('step',String(j+1),'','square '+(i===j?'primary':''),'data-i="'+j+'"')).join('');
        $('#traceText').textContent=q.steps[i];
      };
      actions.step=b=>showStep(+b.dataset.i);
      if(q.steps.length)showStep(0);
    }else{
      const area=$('#statement');
      let activeTab='prompt';
      A.updateHint=()=>{
        const el=$('#codeTip');
        if(el)el.textContent=diagnose(draft.source,q);
      };
      A.refreshHistory=()=>{
        if(activeTab==='history')api('history',{item:id}).then(({rows})=>{
          if(enabled&&activeTab==='history')area.innerHTML=eventRows(rows);
        }).catch(catchUI);
      };
      const showTab=tab=>{
        activeTab=tab;$$('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.tab===tab)));
        if(tab==='prompt')area.innerHTML=free?`<h2>${L('Try an idea','动手试一试')}</h2>
          <p class="prose">${L('Write a complete C17 program here, or insert the starter template. The console takes input exactly as you type it. Press Ctrl+Enter to compile and run.','在右侧编写完整的 C17 程序，或点击初始模板。控制台会保留输入中的空格和换行。按 Ctrl+Enter 编译运行。')}</p>
          <p class="muted">${L('This scratchpad has no test cases. Your drafts are saved on this PC.','自由编程没有预设测试。代码和输入会自动保存在本机。')}</p>${importBtn()}`:
          body+(q.driver?`<h3>${L('Local driver','本地测试框架')}</h3><pre>${esc(q.driver)}</pre>`:'')+sampleMarkup(q)+`<p class="muted">${L('Local tests','本地测试用例')} · ${q.tests.length}</p>`;
        if(tab==='hints'){
          area.innerHTML=`<div class="trace"><h3>${L('As you type','当前建议')}</h3><p id="codeTip" class="prose"></p></div>
           ${q.hints.map((hint,i)=>`<details class="review"><summary>${L('Hint ','提示 ')}${i+1}</summary><p class="prose">${esc(hint)}</p></details>`).join('')}`;
          A.updateHint();
        }
        if(tab==='solution')area.innerHTML=`<p class="prose">${esc(q.explanation||(!q.solution?L('This library did not include a solution.','导入文件未提供解析。'):''))}</p>
          ${q.solution?`<pre>${esc(q.solution)}</pre>${button('solution',L('Use solution','载入参考代码'),'ArrowDownToLine')}`:''}`;
        if(tab==='history')A.refreshHistory();
        area.closest('aside').scrollTop=0;
      };
      actions.tab=b=>showTab(b.dataset.tab);showTab('prompt');
    }
  }
  status();
  const notes=$('#notes');
  notes.value=draft.notes;bindText(notes,'notes/'+id);
  notes.oninput=()=>{draft.notes=notes.value;changed()};
  actions.star=async b=>{
    b.disabled=true;
    try{const saved=await api('edit',{id,star:!draft.star});draft.star=saved.star;b.setAttribute('aria-pressed',String(saved.star))}
    finally{b.disabled=false}
  };
  actions.reset=async()=>{
    if(!await confirmEdit(L('Reset this item?','重置当前进度？'),L('Your code, notes, saved items and past attempts will stay on this computer.','保留代码、笔记、收藏和历史记录。'),L('Reset','重置')))return;
    await save();await api('edit',{id,reset:true});forgetEdits('practice/'+id+'/');await A.go(A.page,id);
  };
  A.dispose=()=>{
    clearTimeout(timer);enabled=false;unmount?.();A.dispose=A.flush=A.updateStatus=A.refreshHistory=A.updateHint=null;
    for(const key of ['star','reset','tab','reveal','tryAgain','check','step','done'])delete actions[key];
  };
}
function eventRows(rows){
  const modes={quiz:L('Practice','练习'),lesson:L('Lesson','课程'),custom:L('Run','运行'),sample:L('Samples','样例'),judge:L('All tests','判题'),exam:L('Exam','模考'),'exam-item':L('Exam response','模考作答')};
  return rows.map(r=>`<button class="itemLine" data-act="record" data-event="${r.id}">
    <span class="itemTitle"><strong>${esc(titleFor(r.item))}</strong><small>${esc(modes[r.kind])} · ${stamp(r.time)}</small></span>
    <span class="tag ${['WA','RE','CE','TLE','FAIL'].includes(r.verdict)?'bad':'ok'}">${esc(labels()[r.verdict]||r.verdict)}</span>
    ${ic('ChevronRight',15)}</button>`).join('')||`<p class="hint">${L('Your attempts will appear here when you run code or check an answer.','运行代码或提交作答后，这里会显示练习记录。')}</p>`;
}
async function history(){
  const page=await api('history');
  main.innerHTML=`<div class="wrap-page narrow">${heading(nameOf('history'))}<div class="card" id="events">${eventRows(page.rows)}</div>
   <div class="row end margin">${button('older',L('Show more','查看更多'),'Clock3','',page.more?'':'hidden')}</div></div>`;
  let before=page.rows.at(-1)?.id;
  actions.older=async b=>{
    b.disabled=true;
    try{const next=await api('history',{before});if(!b.isConnected)return;
      $('#events').insertAdjacentHTML('beforeend',eventRows(next.rows));before=next.rows.at(-1)?.id;b.hidden=!next.more;
    }finally{b.disabled=false}
  };
}
function stats(){
  const {items,stats}=A.home;
  const rows=[...new Set(items.map(q=>q.group))];
  main.innerHTML=`<div class="wrap-page narrow">${heading(nameOf('stats'),L('Runs with custom input and samples do not affect the pass rate.','自定义运行与样例测试不计入通过率。'))}
    <section class="card padded"><div class="statrow">${[[L('Graded attempts','已评测次数'),stats.attempts],[L('Passed','通过次数'),stats.passed],
      [L('Completed items','已完成内容'),items.filter(q=>q.status==='passed').length],[L('To review','待订正'),items.filter(q=>q.status==='wrong').length]].map(([label,n])=>`<div><small>${label}</small><b>${n}</b></div>`).join('')}</div></section>
    <h2 class="margin">${L('Progress by group','各组进度')}</h2>
    <section class="card padded">${rows.map(group=>{
      const list=items.filter(q=>q.group===group),done=list.filter(q=>q.status==='passed').length;
      return `<div class="stat-line"><div class="row spread"><b>${esc(group)}</b><span>${done} / ${list.length}</span></div><progress max="${list.length}" value="${done}"></progress></div>`;
    }).join('')||L('No material imported yet.','尚未导入练习资料。')}</section></div>`;
}
function developer(){
  const features=[
    [L('Local library','本地题库'),L('Import your own lessons and exercises. Separate profiles keep notes, drafts and progress apart.','本地导入课程与练习。不同账号分开保存笔记、草稿和进度。')],
    [L('C17 workspace','C17 工作区'),L('Compile with Clang and run WebAssembly locally. Each input field has a separate undo history.','通过 Clang 本地编译，使用 WebAssembly 运行。输入和源码可分别撤销。')],
    [L('Build verification','构建核验'),L('For a hosted release, compare the installer against SHA256SUMS and verify the Sigstore bundle and build provenance. See the README for commands.','核对安装包与 SHA256SUMS 清单，验证 Sigstore 签名和构建来源。校验命令见项目说明。')]
  ];
  main.innerHTML=`<div class="wrap-page narrow">
    <div class="row spread wrap">${brand()}<span class="tag">${version} · test</span></div>
    <h1 class="margin">${L('Project contributors','项目成员')}</h1>
    <article class="card padded row wrap"><span class="tile">${ic('Users',24)}</span><div><h2>C Study Workbench</h2><p class="muted">${L('Design, development and testing','产品设计、开发与测试')}</p></div></article>
    <h2 class="margin">${L('Release notes','项目进度与版本记录')}</h2>
    <div class="card padded">${features.map(([t,s])=>`<section class="update"><span class="ok">${ic('CheckCheck')}</span><div><h3>${t}</h3><p>${s}</p></div></section>`).join('')}</div>
    <p class="muted">${L('Provenance identifies the build workflow. It does not certify the software as malware-free or establish a Windows verified publisher.','来源证明用于核对构建工作流，不保证软件无毒，也不代表 Windows 已验证发布者。')}</p>
    <footer>© 2026 C Study Workbench contributors · ${L('Third-party notices are included with the app.','第三方许可说明随程序附带。')}</footer>
  </div>`;
}
function userGuide(){
  const points=[
    [L('Start with a blank editor','从空白代码开始'),L('Open Code and select Scratchpad. Write a complete program or insert the starter template. Press Ctrl+Enter to compile and run.','从编程练习进入自由编程。自行编写或点击初始模板。按 Ctrl+Enter 编译并运行。')],
    [L('Edit text','编辑文本'),L('Ctrl+Z undoes the last edit in the active field. Ctrl+Y or Ctrl+Shift+Z redoes it. History stays in memory for this session. Enter accepts a completion. In enhanced mode, Tab inserts call syntax.','Ctrl+Z 撤销当前输入框的最近操作，Ctrl+Y 或 Ctrl+Shift+Z 重做。编辑历史只在本次会话保留。Enter 接受补全，增强模式可按 Tab 插入调用格式。')],
    [L('Add material','导入资料'),L('Choose Import library and pick a UTF-8 JSON file in c-study/v1 format. See the README for all fields. Reimporting an identical item preserves progress. A conflicting ID cancels the entire import.','点击导入题库，选择 c-study/v1 格式的 UTF-8 JSON 文件。字段说明见 README。相同内容保留进度；编号冲突时取消整次导入。')],
    [L('Read your results','看懂判题结果'),L('Samples test the examples in your file. Run all tests includes the additional local cases. For a wrong answer, compare the exact spacing and line breaks. For a timeout, check the loop condition.','测试样例只检查文件里的样例。本地判题还会运行额外用例。答案错误时注意空格与换行，运行超时时检查循环条件。')],
    [L('Review and reset','复习与重置'),L('A mock exam uses checked groups and types. You can resume before time expires. Reset an item on its own page to keep past attempts and clear its progress.','模考按勾选的范围和题型组卷，时间结束前可返回继续。单题重置只重置当前进度，保留历史。')],
    [L('Local storage','本机存储'),L('Profiles keep work separate in a local database. Files are not encrypted. Use automatic sign-in only on your own Windows account.','账号在本地数据库中分开保存。数据文件未加密，请仅在自己的 Windows 账号下启用自动登录。')]
  ];
  showDialog(L('User guide','使用教程'),points.map(([t,s],i)=>`<details class="review" ${i===0?'open':''}><summary>${esc(t)}</summary><p class="prose">${esc(s)}</p></details>`).join('')+`<details class="review" id="shortcutGuide"><summary>${L('Editing shortcuts','编辑快捷键')}</summary>
    <p class="prose">${L('These shortcuts work only while editing code, input or notes. They leave other apps unchanged.','快捷键仅在代码区、输入区或笔记中生效，不影响其他程序。')}</p>${shortcutGuide()}</details><div class="row end margin">${importBtn()}</div>`);
  $('#shortcutGuide').ontoggle=e=>{if(e.currentTarget.open)e.currentTarget.scrollIntoView({block:'start'})};
}
function find(){
  showDialog(L('Find an item','搜索题目'),`<label class="find">${ic('Search')}<input id="global" type="search" placeholder="${L('Title, group, type or ID','题名、分组、类型或编号')}"></label><div id="matches"></div>`);
  const f=$('#global');
  f.oninput=()=>{
    const rows=A.home.items.filter(q=>matches(q,f.value));
    $('#matches').innerHTML=rows.slice(0,100).map(q=>itemButton(q)).join('')||`<p>${L('No matches','没有找到相关内容')}</p>`;
  };
  f.oninput();f.focus();
}
async function go(page,id=null){
  if(A.leaving)return;
  if(A.busy){toast(L('Stop the running program before switching pages.','请先停止运行再切换页面。'));return}
  A.leaving=true;
  try {
    await A.flush?.();
    const home=await api('home');
    modal.close('cancel');
    A.dispose?.();
    A.home=home;
    if(!home.signed)return showAuth();
    A.user={name:home.name};A.lang=home.prefs.language;
    if(A.page!==page||id===null)A.sequence=[];
    A.page=page;A.id=id;
    renderBar();
    if(id)await study(id);
    else if(Object.hasOwn(conditions,page))shelf(page);
    else if(page==='history')await history();
    else if(page==='exam')await examSetup();
    else if(page==='team')developer();
    else if(page==='stats')stats();
    else dashboard();
    main.scrollTop=0;
  }finally{A.leaving=false}
}
A.go=go;A.refresh=()=>go(A.page,A.id);A.sequence=[];
const pageFor=q=>q.kind==='lesson'?'learn':isCode(q)?'code':'theory';
Object.assign(actions,{
  nav:b=>go(b.dataset.page),scratch:()=>go('code','@scratch'),back:()=>go(A.page),
  open:b=>{const id=b.dataset.id;if(modal.open){A.sequence=[];return go(pageFor(A.home.items.find(q=>q.id===id)),id)}return go(A.page,id)},
  jumpItem:b=>go(A.page,A.sequence[+b.dataset.next]),
  help:userGuide,search:find,
  profile:()=>showDialog(L('Profile','个人中心'),`<div class="row"><span class="tile">${ic('UserRound')}</span><h2>${esc(A.user.name)}</h2></div>
    <p>${A.home.automatic?L('Automatic sign-in is on. Signing out turns it off.','已启用自动登录，退出账号后自动关闭。'):L('This is a local profile.','此账号仅用于本机。')}</p>
    ${button('logout',L('Sign out or switch profile','退出或切换账号'),'LogOut')}`),
  logout:async()=>{
    if(A.busy)return toast(L('Stop the current run first.','请先停止运行。'));
    await A.flush?.();await A.savingPrefs;
    const home=await api('logout');A.dispose?.();forgetEdits('');
    for(const k of Object.keys(sets))delete sets[k];
    A.home=home;A.sequence=[];modal.close();modal.replaceChildren();showAuth(false);
  },
  import:()=>{if(A.busy)return;modal.close();$('#libraryFile').click()},
  record:async b=>{
    const row=await api('detail',{id:+b.dataset.event});
    if(row.item==='@exam'){
      await go('history');
      if(A.page==='history'&&!A.id)return reviewExam(row);
      return;
    }
    const {q}=await api('open',{id:row.item});
    showDialog(qTitle(q),`<div class="row spread wrap"><strong>${esc(labels()[row.verdict]||row.verdict)}</strong><small>${stamp(row.time)}</small></div>
      ${row.source?`<pre>${esc(row.source)}</pre><h3>${L('Input','输入')}</h3><pre>${esc(row.input)}</pre>
      ${row.log?`<pre>${esc(row.log)}</pre>`:''}<h3>${L('First output','首组输出')}</h3><pre>${esc(row.firstOutput)}</pre>`:isTheory(q)?explanation(q,row.answer):''}
      <div class="row end margin">${button('viewItem',L('Open item','查看原题'),'ArrowUpRight','primary','data-id="'+esc(q.id)+'" data-page="'+pageFor(q)+'"')}</div>`);
  },
  viewItem:b=>go(b.dataset.page,b.dataset.id)
});
$('#libraryFile').onchange=async e=>{
  const [file]=e.target.files;
  e.target.value='';
  if(!file||!A.home.signed)return;
  try{
    if(file.size>8388608)throw Error(L('Choose a file of 8 MiB or less.','请选择不超过 8 MiB 的文件。'));
    const session=A.home.session;
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    const result=await api('import',data,session);
    await go('home');
    toast(L('Imported ','新增 ')+result.inserted+L(' · Already present ','　已存在 ')+result.skipped);
  }catch(err){
    showDialog(L('Could not import','导入失败'),`<p>${esc(err instanceof SyntaxError||err instanceof TypeError?L('Check the JSON syntax and UTF-8 encoding.','请检查 JSON 语法及 UTF-8 编码。'):err.message)}</p>${button('import',L('Choose another file','重新选择文件'),'Upload')}`);
  }
};
document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.key.toLowerCase()==='k'&&A.home?.signed&&!modal.open){e.preventDefault();find()}
});
async function boot(){
  A.home=await api('home');A.lang=A.home.prefs?.language||(!A.home.exists&&navigator.language.startsWith('zh')?'zh':A.home.language);
  repaint(true);
  if(A.home.signed)await go('home');else showAuth();
}
installEditing();
boot().catch(err=>{main.textContent=err.message});

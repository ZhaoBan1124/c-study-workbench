import {installMenu,matchScore,queryParts,bestMatches,sevenDays,weeklyMarkup,clearIndex} from './study-tools.js';
import {A,L,$,$$,api,main,top,modal,button,brand,tool,ic,esc,actions,heading,kindName,stamp,isTheory,isCode,qTitle,showDialog,confirmEdit,toast,catchUI} from './ui.js';
import {shortcutGuide} from './shortcuts.js';
import {installEditing,menuHistory,editTools,bindText,forgetEdits} from './editing.js';
import {isDark,repaint,applyPrefs} from './display.js';
import {choices,answerText,explanation,keyForQuestion,canSubmit,examSetup,reviewExam} from './quiz.js';
import {workspace,mountCode,diagnose,progressHints,sampleMarkup,labels} from './coding.js';

const version='v2.8.3-Demo';
const navs=()=>[
  ['home','House',L('Home','首页')],['learn','GraduationCap',L('Learn','基础学习')],
  ['theory','BookOpen',L('Theory','理论练习')],['code','CodeXml',L('Code','编程练习')],
  ['exam','ClipboardCheck',L('Exam','模拟考试')],['wrong','BookX',L('Review','错题本')],
  ['star','Star',L('Saved','收藏')],['history','Clock3',L('History','学习记录')],
  ['stats','ChartNoAxesColumn',L('Stats','统计')],['team','Users',L('Contributors','开发者')]
];
const nameOf=page=>navs().find(([k])=>k===page)?.[2]||'';
const titleFor=id=>id==='@exam'?L('Mock exam','模拟考试'):id==='@scratch'?kindName('scratch'):A.home.items.find(q=>q.id===id)?.title||id;
const itemButton=(q,cls='')=>`<button type="button" class="itemLine ${cls}" data-act="open" data-id="${esc(q.id)}">
  <span class="typeIcon ${q.status==='passed'?'ok':listStatus(q)==='wrong'?'bad':''}">${ic(q.status==='passed'?'CheckCheck':q.kind==='lesson'?'GraduationCap':isCode(q)?'CodeXml':'BookOpen')}</span>
  <span class="itemTitle"><strong>${esc(q.title)}</strong><small>${esc(q.group)} · ${esc(kindName(q.kind))}</small></span>
  ${q.star?ic('Star',15):''}</button>`;
const importBtn=()=>button('import',L('Import library','导入题库'),'Upload','primary');
const scratchBtn=()=>button('scratch',L('Open scratchpad','自由编程'),'Terminal','');
const conditions={learn:q=>q.kind==='lesson',code:q=>isCode(q),theory:isTheory,wrong:q=>isTheory(q)&&q.status==='wrong',star:q=>q.star};
const sets={},positions=new Map();
const listStatus=q=>isCode(q)&&q.status==='wrong'?'working':q.status;
const stateName=s=>s==='working'?L('In progress','练习中'):s==='passed'?L('Complete','已完成'):s==='wrong'?L('Review','待订正'):L('Not started','未完成');
function showAuth(create=!A.home.exists){
  A.user=null;A.id=null;A.page='home';positions.clear();clearIndex();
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
  for(const input of $$('#auth input[type=password]')){
    input.dataset.secret='1';
    const shell=document.createElement('span');shell.className='secretField';
    input.replaceWith(shell);shell.append(input);
    shell.insertAdjacentHTML('beforeend',tool('togglePass',L('Show password','显示密码'),'Eye','aria-pressed="false"'));
  }
  actions.togglePass=b=>{
    const field=b.previousElementSibling,show=field.type==='password';
    field.type=show?'text':'password';
    b.innerHTML=ic(show?'EyeOff':'Eye',18);b.setAttribute('aria-pressed',String(show));
    b.title=show?L('Hide password','隐藏密码'):L('Show password','显示密码');
    b.setAttribute('aria-label',b.title);
    field.focus();
  };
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
      ${tool('search',L('Search everywhere','全局搜索')+' · Ctrl+K','Search')}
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
      <p class="muted">${first?L('Your library is empty. Import a local JSON file or try a C program in the scratchpad.','目前没有题目。导入本机 JSON 文件，或在自由编程中编译第一段 C 代码。'):L('Completed','已完成')+' '+status+' / '+items.length+'　·　'+L('To review','待订正')+' '+items.filter(conditions.wrong).length}</p>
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
  const list=A.home.items.filter(q=>conditions[page](q)||page==='learn'&&isCode(q));
  if(!list.length)return empty(page==='wrong'?L('No mistakes to review yet.','目前没有需要订正的题目。'):page==='star'?L('Use the star beside an item to save it here.','点击题目旁的星标即可收藏。'):L('Import a local library to get started.','导入本地题库后即可练习。'));
  const filter=sets[page]??={group:'',kind:'',state:'',search:'',offset:0,branch:'book'};
  if(page==='learn'&&!list.some(q=>q.kind==='lesson'))filter.branch='plans';
  const branches=page==='learn'&&list.some(isCode)?`<div class="row wrap learnSwitch">${['book','plans'].map((part,i)=>button('learnSwitch',i?L('Coding plans','编程构思'):L('Lessons','课程目录'),i?'NotebookPen':'BookOpen',filter.branch===part?'primary':'ghost','data-mode="'+part+'"')).join('')}</div>`:'';
  actions.learnSwitch=b=>{filter.branch=b.dataset.mode;filter.offset=0;filter.kind=filter.group=filter.search=filter.state='';shelf(page)};
  const states=['new',...(list.some(isCode)?['working']:[]),'passed',...(list.some(isTheory)?['wrong']:[])];
  if(filter.state&&!states.includes(filter.state))filter.state='';
  const menu=(id,values,title,label=s=>s)=>`<select id="${id}" aria-label="${esc(title)}"><option value="">${esc(title)}</option>${values.map(v=>`<option value="${esc(v)}" ${v===filter[id]?'selected':''}>${esc(label(v))}</option>`).join('')}</select>`;
  main.innerHTML=`<div class="wrap-page">${heading(nameOf(page),'',`<div class="row wrap">${page==='code'?scratchBtn():''}${button('random',L('Random','随机练习'),'Shuffle')}${button('first',L('In order','顺序练习'),'Play','primary')}</div>`)}
    ${branches}<section class="card list">
      <div class="filters">
        <label class="find">${ic('Search')}<input type="search" id="search" aria-label="${L('Search','搜索')}" placeholder="${L('Search titles, groups or IDs','搜索题名、分组或编号')}" value="${esc(filter.search)}"></label>
        ${menu('group',[...new Set(list.map(q=>q.group))],L('All groups','全部分组'))}
        ${menu('kind',[...new Set(list.map(q=>q.kind))],L('All types','全部题型'),kindName)}
        ${menu('state',states,L('All progress','全部进度'),stateName)}
      </div>
      <div id="shelf"></div><div id="paging" class="row spread wrap"></div>
    </section></div>`;
  let index=filter.offset||0,filtered=[];
  const draw=()=>{
    const available=list.filter(q=>(page!=='learn'||!!isCode(q)===(filter.branch==='plans'))&&(!filter.group||filter.group===q.group)&&(!filter.kind||filter.kind===q.kind)&&(!filter.state||listStatus(q)===filter.state));
    const terms=queryParts(filter.search);
    filtered=terms.length?bestMatches(available.map(q=>({q,rank:itemScore(q,terms)})),x=>x.rank).map(x=>x.q):available;
    if(index>=filtered.length)index=0;
    filter.offset=index;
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
function itemScore(q,words){
  const key=[q.id,q.group,q.title,kindName(q.kind),q.searchText].join(' ').toLocaleLowerCase();
  return Math.max(matchScore(key,words),matchScore(q.title,words));
}
function notePanel(){
  return `<div class="notebook studyNotes" data-note-panel><div class="row spread wrap"><h3>${ic('NotebookPen',16)} ${L('My plan','我的构思')}</h3><div class="row">${editTools('notes')}${tool('saveNotes',L('Save notes','保存构思'),'Save')}</div></div>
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
    ${q.kind==='scratch'?'':`<span id="statusPill"></span>${tool('star',q.kind==='lesson'?L('Bookmark lesson','课程书签'):L('Save item','收藏'),q.kind==='lesson'?'Bookmark':'Star','aria-pressed="'+draft.star+'"')}
    ${tool('reset',L('Reset progress','重置进度'),'RotateCcw')}
    ${index<0?'':step(index-1,'ArrowLeft',L('Previous','上一题'))+`<small>${index+1} / ${A.sequence.length}</small>`+step(index+1,'ArrowRight',L('Next','下一题'))}`}</div>
  </div>`;
}
async function study(id,prior){
  const {q,draft}=await api('open',{id});
  const theory=isTheory(q),lesson=q.kind==='lesson',free=q.kind==='scratch';
  const planning=A.page==='learn'&&isCode(q);
  let enabled=true,timer=null,mutation=0,pending=Promise.resolve(),unmount;
  const dirty=new Map();
  const session=A.home.session;
  function flagState(text,failed=false){
    if(!enabled)return;
    $('#saveState').textContent=text;$('#saveState').classList.toggle('bad',failed);
  }
  const save=(only=null)=>{
    if(!only)clearTimeout(timer);
    const changes=[...dirty].filter(([k])=>!only||only===k);
    if(!changes.length)return pending;
    const data={id};
    for(const [k] of changes)data[k]=Array.isArray(draft[k])?[...draft[k]]:draft[k];
    pending=pending.catch(()=>{}).then(async()=>{
      await api('edit',data,session);
      for(const [key,rev] of changes)if(dirty.get(key)===rev)dirty.delete(key);
      if(!dirty.size)flagState(L('Saved locally','已保存到本机'));
    }).catch(err=>{flagState(L('Save failed','保存失败'),true);throw err});
    return pending;
  };
  const changed=key=>{
    dirty.set(key,++mutation);clearTimeout(timer);flagState(L('Saving…','保存中…'));
    timer=setTimeout(()=>save().catch(catchUI),350);
  };
  A.flush=()=>save();
  A.saveTarget=el=>save(el?.id==='notes'?'notes':el?.id==='stdin'?'input':'source');
  actions.saveNotes=async()=>{await save('notes');toast(L('Notes saved','构思已保存'))};
  actions.saveCode=async()=>{await save('source');toast(L('Code saved','代码已保存'))};
  const status=()=>{
    if(free)return;
    const st=$('#statusPill');
    st.className='tag '+(draft.status==='wrong'&&!isCode(q)?'bad':draft.status==='passed'?'ok':'');
    st.textContent=isCode(q)&&draft.status==='wrong'?L('In progress','练习中'):stateName(draft.status);
  };
  A.updateStatus=status;
  const header=titleRow(q,draft);
  const body=`<p class="prose">${esc(q.prompt)}</p>`;
  const lessonBody=lesson?`<div class="lesson-text">${body}
    ${q.steps.length?`<div class="trace"><div class="row spread"><h3>${ic('Layers3',18)} ${L('Walkthrough','手算推演')}</h3><small id="stepValue"></small></div>
      <div class="row wrap" id="steps"></div><p id="traceText" class="prose"></p></div>`:''}
    ${q.explanation?`<p class="prose">${esc(q.explanation)}</p>`:''}
    ${button('done',L('Mark complete','标记完成'),'Check','primary')}</div>`:'';
  if(planning){
    const related=A.home.items.filter(x=>x.kind==='lesson'&&x.group===q.group);
    main.innerHTML=`<div class="wrap-page narrow">${header}<section class="card padded">
      ${body}${q.driver?'<pre>'+esc(q.driver)+'</pre>':''}
      ${q.hints.map((hint,i)=>`<details class="review"><summary>${L('Hint ','提示 ')}${i+1}</summary><p class="prose">${esc(hint)}</p></details>`).join('')}
      ${related.length?'<h3>'+L('Related lessons','相关课程')+'</h3>'+related.map(x=>itemButton(x)).join(''):''}
      ${notePanel()}<p class="muted">${L('Your plan also appears in the Notes tab for this task.','这里的构思与本题的草稿本同步。')}</p>
      ${button('writeCode',L('Write code','去写这道题'),'CodeXml','primary')}</section></div>`;
    actions.writeCode=()=>go('code',q.id);
  }else if(theory){
    const batch=()=>A.home.prefs.grading==='set';
    main.innerHTML=`<div class="wrap-page narrow">${header}<div class="card padded">
      <label class="formRow grading-row">${L('When to grade','判分方式')}<select id="grading"><option value="instant">${L('Instant feedback','即时判分')}</option><option value="set">${L('Grade together','统一判分')}</option></select></label>
      ${body}<div id="answerFields"></div><div class="row wrap margin">
        ${button('check',L('Check answer','提交答案'),'Check','primary')}${button('gradeSet',L('Grade answered items','统一判分'),'CheckCheck','primary')}
        ${button('reveal',L('Show answer','查看解析'),'Eye')}
        ${button('tryAgain',L('Try again','重新作答'),'RotateCcw','ghost')}</div><div id="feedback" aria-live="polite"></div>
        ${notePanel()}</div></div>`;
    const instant=()=>!batch()&&['choice','boolean'].includes(q.kind);
    const grading=$('#grading');
    grading.value=A.home.prefs.grading;
    const redraw=()=>{
      $('[data-act=check]').hidden=batch()||instant();
      $('[data-act=reveal]').hidden=batch();
      $('[data-act=gradeSet]').hidden=!batch();
    };
    grading.onchange=()=>{applyPrefs({grading:grading.value}).catch(catchUI);redraw()};
    redraw();
    const feedback=verdict=>{
      const ok=verdict==='PASS';
      draft.status=ok?'passed':'wrong';draft.lastGrade=verdict;status();
      $('#feedback').innerHTML=`<h3 class="margin ${ok?'ok':'bad'}">${labels()[verdict]}</h3>${explanation(q,draft.answers)}`;
    };
    function buildChoices(){
      choices(q,draft.answers,'practice/'+id,a=>{
        draft.answers=a;delete draft.lastGrade;$('#feedback').replaceChildren();changed('answers');
        if(instant())actions.check().catch(catchUI);
      },()=>batch()?actions.gradeSet():actions.check());
    }
    actions.tryAgain=()=>{draft.answers=[];delete draft.lastGrade;forgetEdits('practice/'+id+'/');buildChoices();$('#feedback').replaceChildren();changed('answers')};
    actions.reveal=()=>{if(!batch())$('#feedback').innerHTML=explanation(q,draft.answers)};
    actions.check=async()=>{
      if(batch())return;
      if(!canSubmit(q,draft.answers))return toast(L('Answer every part first.','请先完成作答。'));
      const b=$('[data-act=check]');
      if(b.disabled)return;
      const answer=[...draft.answers];b.disabled=true;$('#answerFields').inert=true;grading.disabled=true;
      try{
        await save();
        const {verdict}=await api('answer',{id,answer},session);
        if(enabled&&JSON.stringify(answer)===JSON.stringify(draft.answers))feedback(verdict);
      }finally{b.disabled=false;if(enabled){$('#answerFields').inert=false;grading.disabled=false}}
    };
    actions.gradeSet=async()=>{
      if(!batch())return;
      const ids=[...new Set([...A.sequence,id])].filter(key=>A.home.items.some(it=>it.id===key&&isTheory(it)));
      if(!await confirmEdit(L('Grade this set?','统一判分？'),L('Only new, complete answers in the current selection will be graded.','仅批改当前范围内新作答的完整答案，已批改和未作答的题目会跳过。'),L('Grade','确认判分')))return;
      main.inert=true;
      try{
        await save();
        const results=await api('grade-set',{ids},session);
        if(!enabled)return;
        const current=results.find(r=>r.id===q.id);
        if(current)feedback(current.verdict);
        if(!results.length)return toast(L('No new complete answers.','没有新的完整作答。'));
        showDialog(L('Practice results','练习结果'),`<h3>${results.filter(x=>x.verdict==='PASS').length} / ${results.length}</h3>
         ${results.map(x=>`<button class="itemLine" data-act="open" data-id="${esc(x.id)}"><span class="itemTitle">${esc(x.title)}</span><span class="tag ${x.verdict==='PASS'?'ok':'bad'}">${esc(labels()[x.verdict])}</span></button>`).join('')}`);
      }finally{main.inert=false}
    };
    if(draft.lastGrade&&canSubmit(q,draft.answers))feedback(draft.lastGrade);
    const keys=e=>keyForQuestion(q,e);
    window.addEventListener('keydown',keys);unmount=()=>window.removeEventListener('keydown',keys);
    buildChoices();
  }else{
    const tabs=lesson?[]:[
      ['prompt',free?L('Scratchpad','自由编程'):L('Description','题目描述'),'BookOpen'],
      ['hints',L('Hints','提示'),'Lightbulb'],
      ...(free?[]:[['solution',L('Solution','参考解析'),'CodeXml']]),
      ['history',L('History','历史'),'Clock3'],['notes',L('Notes','草稿本'),'NotebookPen']
    ];
    main.innerHTML=`<div class="wrap-page studio">${header}<div class="work-grid">
      <aside class="card details">
      ${lesson?lessonBody:`<div class="tabbar">${tabs.map(([k,label,icon])=>button('tab',label,icon,'ghost small','data-tab="'+k+'"')).join('')}</div>
        <div id="statement"></div>`}
      ${notePanel()}</aside>${workspace(q)}</div></div>`;
    unmount=mountCode(q,draft,changed);
    if(lesson){
      await api('visit',{id});
      actions.done=async b=>{
        if(draft.status==='passed')return;
        b.disabled=true;
        try{await save();await api('answer',{id});if(enabled){draft.status='passed';status();toast(L('Lesson complete','课程已完成'))}}
        finally{b.disabled=false}
      };
      const showStep=i=>{
        A.traceStep=i;
        $('#stepValue').textContent=(i+1)+' / '+q.steps.length;
        $('#steps').innerHTML=q.steps.map((_,j)=>button('step',String(j+1),'','square '+(i===j?'primary':''),'data-i="'+j+'"')).join('');
        $('#traceText').textContent=q.steps[i];
      };
      actions.step=b=>showStep(+b.dataset.i);
      if(q.steps.length)showStep(Math.min(q.steps.length-1,prior?.step||0));
    }else{
      const area=$('#statement');
      let activeTab='prompt';
      A.updateHint=()=>{
        const el=$('#codeTip');
        if(el){
          el.textContent=diagnose(draft.source,q);
          $('#codeStages').innerHTML=progressHints(draft.source,q).map(x=>`<span class="tag ${x.ok?'ok':''}">${ic(x.ok?'Check':'Clock3',13)} ${esc(x.title)}</span>`).join('');
        }
      };
      A.refreshHistory=()=>{
        if(activeTab==='history')api('history',{item:id}).then(({rows})=>{
          if(enabled&&activeTab==='history')area.innerHTML=eventRows(rows);
        }).catch(catchUI);
      };
      const showTab=tab=>{
        activeTab=tab;A.openTab=tab;
        const notesOnly=tab==='notes';
        $('.notebook').hidden=!notesOnly;
        if(notesOnly)area.innerHTML=`<p class="muted">${free?L('Your private working notes.','个人草稿仅保存在本机。'):L('Shared with the plan for this task in Learn.','与基础学习中本题的构思同步。')}</p>`;
        $$('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.tab===tab)));
        if(tab==='prompt')area.innerHTML=free?`<h2>${L('Try an idea','动手试一试')}</h2>
          <p class="prose">${L('Write a complete C17 program here, or insert the starter template. The console takes input exactly as you type it. Press Ctrl+Enter to compile and run.','在右侧编写完整的 C17 程序，或点击初始模板。控制台会保留输入中的空格和换行。按 Ctrl+Enter 编译运行。')}</p>
          <p class="muted">${L('This scratchpad has no test cases. Your drafts are saved on this PC.','自由编程没有预设测试。代码和输入会自动保存在本机。')}</p>${importBtn()}`:
          button('readPlan',L('Go to Learn','跳转到学习'),'GraduationCap','small')+body+(q.driver?`<h3>${L('Local driver','本地测试框架')}</h3><pre>${esc(q.driver)}</pre>`:'')+sampleMarkup(q)+`<p class="muted">${L('Local tests','本地测试用例')} · ${q.tests.length}</p>`;
        if(tab==='hints'){
          area.innerHTML=`<div class="trace"><h3>${L('As you type','当前建议')}</h3><div id="codeStages" class="row wrap"></div><p id="codeTip" class="prose"></p></div>
           ${q.hints.map((hint,i)=>`<details class="review"><summary>${L('Hint ','提示 ')}${i+1}</summary><p class="prose">${esc(hint)}</p></details>`).join('')}`;
          A.updateHint();
        }
        if(tab==='solution')area.innerHTML=`<p class="prose">${esc(q.explanation||(!q.solution?L('This library did not include a solution.','导入文件未提供解析。'):''))}</p>
          ${q.solution?`<pre>${esc(q.solution)}</pre>${button('solution',L('Use solution','载入参考代码'),'ArrowDownToLine')}`:''}`;
        if(tab==='history')A.refreshHistory();
        area.closest('aside').scrollTop=0;
      };
      actions.readPlan=()=>go('learn',q.id);
      actions.tab=b=>showTab(b.dataset.tab);
      showTab(tabs.some(([name])=>name===prior?.tab)?prior.tab:'prompt');
    }
  }
  status();
  const notes=$('#notes');
  notes.value=draft.notes;bindText(notes,'notes/'+id);
  notes.oninput=()=>{draft.notes=notes.value;changed("notes")};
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
    A.saveTarget=null;A.traceStep=A.openTab=null;
    clearTimeout(timer);enabled=false;unmount?.();A.dispose=A.flush=A.updateStatus=A.refreshHistory=A.updateHint=null;
    for(const key of ['star','reset','tab','reveal','tryAgain','check','gradeSet','step','done','writeCode','saveCode','readPlan','saveNotes'])delete actions[key];
  };
}
function eventRows(rows){
  const modes={quiz:L('Practice','练习'),lesson:L('Lesson','课程'),custom:L('Run','运行'),sample:L('Samples','样例'),judge:L('All tests','判题'),exam:L('Exam','模考'),'exam-item':L('Exam response','模考作答')};
  return rows.map(r=>`<button class="itemLine" data-act="record" data-event="${r.id}">
    <span class="itemTitle"><strong>${esc(titleFor(r.item))}</strong><small>${esc(modes[r.kind])} · ${stamp(r.time)}</small></span>
    <span class="tag ${['WA','RE','CE','TLE','FAIL','SKIP'].includes(r.verdict)?'bad':'ok'}">${esc(labels()[r.verdict]||r.verdict)}</span>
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
async function stats(){
  const {events,visits}=await api('week'),week=sevenDays();
  const types=new Map(A.home.items.map(q=>[q.id,q]));
  const entries=new Map(week.map(d=>[d.key,[]]));
  for(const d of week){
    const lessons=new Map();
    for(const row of events){
      if(row.day!==d.key)continue;
      if(row.kind==='lesson'){if(!lessons.has(row.item))lessons.set(row.item,row);continue}
      if(isCode(types.get(row.item)||{}))d.c++;else d.t++;
      if(['PASS','AC'].includes(row.verdict))d.wins++;
      entries.get(d.key).push(row);
    }
    for(const item of visits)if(item.day===d.key&&!lessons.has(item.item))lessons.set(item.item,item);
    d.l=lessons.size;entries.get(d.key).push(...lessons.values());
  }
  actions.openStudyDay=b=>{
    const day=b.dataset.day;
    const list=entries.get(day).sort((a,b)=>b.time-a.time);
    showDialog(day+' · '+L('Daily activity','学习明细'),`<div class="activityRows">${list.map(row=>`<button type="button" data-act="viewItem" data-id="${esc(row.item)}" data-page="${pageFor(types.get(row.item))}">
      <small>${new Date(row.time).toLocaleTimeString(A.lang==='zh'?'zh-CN':'en-GB',{hour:'2-digit',minute:'2-digit'})}</small>
      <b>${esc(titleFor(row.item))}<small>${row.kind==='exam-item'?L('Exam · ','模考 · '):''}${esc(kindName(types.get(row.item).kind))} · ${esc(types.get(row.item).group)}</small></b>
      <span>${esc(labels()[row.verdict]||row.verdict||L('Read','阅读'))}</span></button>`).join('')||L('No activity on this day.','这一天还没有学习记录。')}</div>`);
  };
  const {items,stats}=A.home;
  const rows=[...new Set(items.map(q=>q.group))];
  main.innerHTML=`<div class="wrap-page narrow">${heading(nameOf('stats'),L('Runs with custom input and samples do not affect the pass rate.','自定义运行与样例测试不计入通过率。'))}
    ${weeklyMarkup(week,A.lang==="en")}<section class="card padded"><div class="statrow">${[[L('Graded attempts','已评测次数'),stats.attempts],[L('Passed','通过次数'),stats.passed],
      [L('Completed items','已完成内容'),items.filter(q=>q.status==='passed').length],[L('To review','待订正'),items.filter(conditions.wrong).length]].map(([label,n])=>`<div><small>${label}</small><b>${n}</b></div>`).join('')}</div></section>
    <h2 class="margin">${L('Progress by group','各组进度')}</h2>
    <section class="card padded">${rows.map(group=>{
      const list=items.filter(q=>q.group===group),done=list.filter(q=>q.status==='passed').length;
      return `<div class="stat-line"><div class="row spread"><b>${esc(group)}</b><span>${done} / ${list.length}</span></div><progress max="${list.length}" value="${done}"></progress></div>`;
    }).join('')||L('No material imported yet.','尚未导入练习资料。')}</section></div>`;
}
function developer(){
  const releases=[
    ['2.8.3',L('Search and navigation','拼音搜索与定位'),L('Search Chinese phrases by pinyin or initials. Jump straight to notes, word wrap and grading controls.','按词识别拼音和首字母，直接定位到草稿本、自动换行和判分方式。')],
    ['2.8.2',L('Setup notices','安装声明'),L('Both languages show the full credit and license scope in the main installer window.','安装首页完整显示署名及许可范围，支持中英文。')],
    ['2.8.1',L('Smooth scrolling','滚动与帧率'),L('Keep scroll and animation updates steady across brief rendering stalls. The selected limit stays in effect.','短暂卡顿后平稳恢复滚动与动效，继续遵守所选帧率上限。')],
    ['2.8.0',L('Practice and exams','练习与模考'),L('Combine theory and coding tasks. Review activity by day and search by spelling or pinyin.','理论与编程可混合组卷。查看每日明细，使用关键词或拼音搜索。')],
    ['2.7.4',L('Editor shortcuts','编辑快捷键'),L('Find and replace text, move lines and jump to a position.','在当前编辑区查找替换、移动代码行和跳转行列。')],
    ['2.7.3',L('Offline workspace','离线工作区'),L('Import a local library, create profiles and test C17 programs offline.','导入本机资料、创建独立账号并离线测试 C17 程序。')]
  ];
  const log=__REVIEW_LOG__;
  const chinese={
    b310585:'发布带编辑快捷键的 2.7.4-Demo', '53e15de':'编辑器获得焦点时才启用快捷键', b383e61:'验证快捷键作用范围、撤销和输入法', '917866b':'核对公开源码中的快捷键模块',
    fe4a58e:'加入本地查找、替换、行定位及代码编辑命令','00e7add':'统一 Windows 与 Linux 校验清单的换行','cf9a5c6':'核验安装文件前规范化 Windows 短路径',
    '766d1ca':'验证短路径临时目录中的离线安装','737789e':'从 test 构建并签署 2.7.3-Demo，生成来源证明','8eecc1b':'测试编辑、练习、判题、安装和恢复',
    '531e22a':'核验源码历史、运行库版本和安装清单',da202a1:'构建 Windows 窗口与支持修复的离线安装包','3c877e5':'构建双语学习工作区与独立撤销记录',
    '56249f0':'加入本机账号、题库导入和 C17 运行环境',bebeefc:'编写离线版说明并锁定依赖版本',e093a89:'初始化 Demo 审核分支并统一源码换行'
  };
  const describe=entry=>{
    if(A.lang==='zh')return chinese[entry.hash.slice(0,7)]||entry.title;
    if(!/\p{Script=Han}/u.test(entry.title))return entry.title;
    if(/编辑焦点/.test(entry.title))return /测试/.test(entry.title)?'Verify focus and draft isolation when preferences save slowly':'Keep focus on the current editor while saving completion preferences';
    if(/2\.8\.3/.test(entry.title))return 'Release the 2.8.3 Demo with contextual pinyin search';
    if(/多音字|拼音搜索/.test(entry.title))return /测试/.test(entry.title)?'Test pinyin, spelling mistakes and command navigation':'Improve phrase matching and jump to study tools from search';
    if(/Windows 版本信息/.test(entry.title))return 'Update Windows version information for the Demo';
    if(/2\.8\.2/.test(entry.title))return 'Release the 2.8.2 Demo with legible installer notices';
    if(/安装首页/.test(entry.title))return 'Show complete credits and license terms in the installer';
    if(/版本路线/.test(entry.title)&&!/帧率/.test(entry.title))return /测试/.test(entry.title)?'Test the release history and license presentation':'Update the release history and license notes';
    if(/窗口和安装程序/.test(entry.title))return 'Refresh Windows application and installer version information';
    if(/2\.8\.1/.test(entry.title))return 'Release the 2.8.1 Demo with steadier scrolling';
    if(/不均匀|帧率|滚动/.test(entry.title))return /测试/.test(entry.title)?'Test uneven display callbacks and recovery':'Stabilize animation and scrolling after short stalls';
    if(/2\.8\.0/.test(entry.title))return 'Prepare v2.8.0-Demo with mixed exams and study tools';
    if(/许可/.test(entry.title))return 'Add project licensing and third-party notices';
    if(/测试/.test(entry.title))return 'Extend the offline regression suite';
    if(/界面/.test(entry.title))return 'Update the bilingual workspace and editor';
    if(/判分/.test(entry.title))return 'Support mixed exam grading and daily records';
    return 'Update C Study Workbench';
  };
  const commits=n=>log.slice(0,n).map(c=>`<div class="itemLine"><span class="itemTitle"><strong>${esc(describe(c))}</strong><small>${c.day}</small></span><code>${c.hash.slice(0,7)}</code></div>`).join('');
  const road=n=>releases.slice(0,n).map(([v,t,s])=>`<section class="update"><small>v${v}-Demo</small><h3>${t}</h3><p>${s}</p></section>`).join('');
  main.innerHTML=`<div class="wrap-page">
    <div class="row spread wrap">${brand()}<span class="tag">${version} · test</span></div>
    <h1 class="margin">${L('Contributors','项目成员')}</h1>
    <article class="card padded row wrap"><span class="tile">${ic('Users',24)}</span><div><h2>ZhaoBan</h2><p class="muted">${L('Project lead','项目发起人')} · C Study Workbench</p></div></article>
    <div class="memberCols">
      <section class="card"><div class="headline row spread"><h2>${L('Progress','项目进度')}</h2>${button('expandRoad',L('Expand','展开'),'ChevronRight','ghost small','aria-expanded="false"')}</div>
        <div id="road" class="padded">${road(2)}</div>
        ${button('roadLog',L('All releases','全部版本'),'ArrowRight','ghost footAction')}</section>
      <section class="card"><div class="headline row spread"><h2>${L('Commits','提交记录')} · ${log.length}</h2><code>test</code></div>
        <div>${commits(5)||`<p class="padded">${L('No Git history in this source archive.','此源码包不含提交历史。')}</p>`}</div>
        ${log.length?button('commitLog',L('All commits','全部提交'),'ArrowRight','ghost footAction'):''}</section>
    </div>
    <p class="muted">${L('Provenance identifies the build workflow. It does not certify the software as malware-free or establish a Windows verified publisher.','来源证明用于核对构建工作流，不保证软件无毒，也不代表 Windows 已验证发布者。')}</p>
    <footer>© 2026 ZhaoBan · C Study Workbench · ${button('licenseInfo','Apache-2.0','Info','ghost small')} · ${L('Original software only. Third-party components retain their own terms.','仅项目自有软件适用。第三方组件保留各自许可。')}</footer>
  </div>`;
  actions.expandRoad=b=>{
    const open=b.getAttribute('aria-expanded')!=='true';
    b.setAttribute('aria-expanded',String(open));b.textContent=open?L('Collapse','收起'):L('Expand','展开');$('#road').innerHTML=road(open?releases.length:2);
  };
  actions.roadLog=()=>showDialog(L('Release history','版本路线'),road(releases.length));
  actions.commitLog=()=>showDialog(L('Commit history','全部提交'),commits(log.length));
  actions.licenseInfo=()=>showDialog(L('Software licenses','软件许可'),'<pre>'+esc(__PROJECT_NOTICE__)+'</pre>');
}
function userGuide(){
  const points=[
    [L('Start with a blank editor','从空白代码开始'),L('Open Code and select Scratchpad. Write a complete program or insert the starter template. Press Ctrl+Enter to compile and run.','从编程练习进入自由编程。自行编写或点击初始模板。按 Ctrl+Enter 编译并运行。')],
    [L('Edit text','编辑文本'),L('Ctrl+Z undoes the last edit in the active field. Ctrl+Y or Ctrl+Shift+Z redoes it. History stays in memory for this session. Enter accepts a completion. In enhanced mode, Tab inserts call syntax.','Ctrl+Z 撤销当前输入框的最近操作，Ctrl+Y 或 Ctrl+Shift+Z 重做。编辑历史只在本次会话保留。Enter 接受补全，增强模式可按 Tab 插入调用格式。')],
    [L('Add material','导入资料'),L('Choose Import library and pick a UTF-8 JSON file in c-study/v1 format. See the README for all fields. Reimporting an identical item preserves progress. A conflicting ID cancels the entire import.','点击导入题库，选择 c-study/v1 格式的 UTF-8 JSON 文件。字段说明见 README。相同内容保留进度；编号冲突时取消整次导入。')],
    [L('Read your results','看懂判题结果'),L('Samples test the examples in your file. Run all tests includes the additional local cases. For a wrong answer, compare the exact spacing and line breaks. For a timeout, check the loop condition.','测试样例只检查文件里的样例。本地判题还会运行额外用例。答案错误时注意空格与换行，运行超时时检查循环条件。')],
    [L('Practice and exams','练习与模考'),L('Choose instant checks or grade your complete answers together. For a mock exam, choose theory, coding or both. Code stays separate from practice until you submit. The timer continues while you are away. Select Resume to return. Only theory enters Review.','日常练习可即时判分或统一判分。模考可选理论和编程，考试代码与练习草稿独立，交卷后统一评分。暂离时继续计时，返回后点继续考试。错题本只收录理论题。')],
    [L('Find and save','搜索与保存'),L('Use Ctrl+K for pages, preferences and study material. Try pinyin for Chinese titles. In Learn, open Coding plans to edit the same notes shown next to your code. The wrap button is in each editor.','Ctrl+K 可定位页面、设置和学习内容，也支持拼音。在基础学习中打开编程构思，可同步编辑编程草稿本。自动换行按钮就在编辑器上方。')],
    [L('Review and reset','复习与重置'),L('A mock exam uses checked groups and types. You can resume before time expires. Reset an item on its own page to keep past attempts and clear its progress.','模考按勾选的范围和题型组卷，时间结束前可返回继续。单题重置只重置当前进度，保留历史。')],
    [L('Local storage','本机存储'),L('Profiles keep work separate in a local database. Files are not encrypted. Use automatic sign-in only on your own Windows account.','账号在本地数据库中分开保存。数据文件未加密，请仅在自己的 Windows 账号下启用自动登录。')]
  ];
  showDialog(L('User guide','使用教程'),points.map(([t,s],i)=>`<details class="review" ${i===0?'open':''}><summary>${esc(t)}</summary><p class="prose">${esc(s)}</p></details>`).join('')+`<details class="review" id="shortcutGuide"><summary>${L('Editing shortcuts','编辑快捷键')}</summary>
    <p class="prose">${L('These shortcuts work only while editing code, input or notes. They leave other apps unchanged.','快捷键仅在代码区、输入区或笔记中生效，不影响其他程序。')}</p>${shortcutGuide()}</details><div class="row end margin">${importBtn()}</div>`,'guide');
  $('.dialog-heading [data-act=close]').insertAdjacentHTML('beforebegin',tool('guideSize',L('Expand guide','放大教程'),'Maximize','aria-pressed="false"'));
  actions.guideSize=b=>{
    const big=modal.classList.toggle('large');
    b.innerHTML=ic(big?'Minimize':'Maximize');b.title=big?L('Restore guide size','还原教程大小'):L('Expand guide','放大教程');b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(big));
  };
  $('#shortcutGuide').ontoggle=e=>{if(e.currentTarget.open)e.currentTarget.scrollIntoView({block:'start'})};
}
function find(initial=''){
  if(A.inPaper)return toast(L('Leave the exam to search.','请先暂离考试再搜索。'));
  const names={home:'首页 主页 home',learn:'基础学习 学习 课程 lessons learn',theory:'理论练习 理论题 单选题 quiz theory',code:'编程练习 编程题 代码 code coding',exam:'模拟考试 模考 组卷 exam mock exams',wrong:'错题集 错题本 错题 订正 mistakes review',star:'收藏 收藏夹 星标 书签 课程书签 saved favorites bookmarks',stats:'统计 近七天练习量 statistics activity',history:'记录 学习记录 历史 history submissions',team:'团队 项目成员 开发者 contributors team'};
  const list=[...navs().map(([page,icon,name])=>[page,icon,name,names[page]]),
    ['settings','Settings',L('Settings','设置'),'设置 偏好 settings preferences'],
    ['settings','Languages',L('Language','语言'),'语言 英文 中文 English Chinese language','#language'],
    ['settings','Palette',L('Appearance','外观'),'主题色 深色 颜色 theme color dark','#theme'],
    ['settings','Timer',L('Refresh rate','刷新率'),'刷新率 平滑滚动 帧率 hz smooth refresh fps','#rate'],
    ['settings','Expand',L('Zoom','界面缩放'),'缩放 界面大小 zoom scale','[data-act=zoomIn]'],
    ...(window.chrome?.webview?[['settings','Maximize',L('Window size','窗口分辨率'),'窗口大小 分辨率 resolution window size','#windowSize']]:[]),
    ['profile','UserRound',L('Profile','个人中心'),'账号 用户 个人中心 自动登录 account profile'],
    ['notebook','NotebookPen',L('Notebook','草稿本'),'草稿本 构思 我的构思 笔记 notes plan draft notebook','#notes'],
    ['wrapControl','WrapText',L('Word wrap','自动换行'),'自动换行 折行 word wrap lines','[data-act=wrap]'],
    ...(A.home.items.some(isTheory)?[['gradeControl','CheckCheck',L('Grading mode','判分方式'),'判分方式 批改 统一判分 即时判分 grade answers grading mode','#grading']]:[]),
    ['licenseInfo','Info',L('Software license','软件许可'),'软件许可 开源协议 版权 许可证 许可范围 license copyright apache 2.0'],
    ['roadLog','Layers3',L('Release history','版本路线'),'版本路线 全部版本 版本历史 更新日志 releases changelog'],
    ['commitLog','Clock3',L('Commit history','全部提交'),'代码变更 提交历史 全部提交 git commits'],
    ['help','CircleHelp',L('User guide','使用教程'),'使用教程 教程 帮助 快捷键 help guide shortcuts'],
    ['scratch','Terminal',L('Scratchpad','自由编程'),'自由编程 编辑器 scratchpad editor'],
    ['import','Upload',L('Import library','导入题库'),'导入题库 导入 题库 import library']];
  showDialog(L('Search everywhere','全局搜索'),`<label class="find">${ic('Search')}<input id="global" type="search" placeholder="${L('Pages, settings or study material','页面、设置或学习内容，支持拼音')}"></label><div id="matches"></div>`);
  const f=$('#global');f.value=typeof initial==='string'?initial:'';
  let limit=60,at=-1;
  function render(){
    const words=queryParts(f.value);
    const options=list.map(([key,icon,title,alt],index)=>({
      rank:Math.max(matchScore(title,words),matchScore(alt,words)),
      html:button('goMatch',title,icon,'ghost','data-link="'+index+'"')
    })).filter(x=>x.rank).sort((a,b)=>b.rank-a.rank);
    const ranked=A.home.items.map(q=>({q,rank:itemScore(q,words)})).filter(x=>x.rank);
    const rows=bestMatches(ranked,x=>x.rank).sort((a,b)=>b.rank-a.rank).map(x=>x.q);
    const direct=ranked.some(x=>x.rank>=60);
    const tools=bestMatches(options,x=>x.rank).filter(x=>!direct||x.rank>=60);
    $('#matches').innerHTML=tools.map(x=>x.html).join('')+rows.slice(0,limit).map(q=>itemButton(q)).join('')+
      (rows.length>limit?button('moreMatches',L('Show more','查看更多'),'ArrowRight','ghost'):'')||`<p>${L('No matches','没有找到相关内容')}</p>`;
    at=-1;
  }
  actions.goMatch=async b=>{
    const [page,,,,selector]=list[Number(b.dataset.link)];
    modal.close();
    if(navs().some(entry=>entry[0]===page))return go(page,null,true);
    if(page==='licenseInfo'||page==='roadLog'||page==='commitLog'){
      if(A.page!=='team')await go('team');
      if(A.page==='team')actions[page]();
      return;
    }
    if(page==='gradeControl'){
      const last=positions.get('theory')?.id;
      const current=A.home.items.find(q=>q.id===A.id&&isTheory(q));
      const q=current||A.home.items.find(q=>q.id===last&&isTheory(q))||A.home.items.find(isTheory);
      if(q&&!$('#grading'))await go('theory',q.id);
    }else if(page==='notebook'||page==='wrapControl'){
      if(!$('.studio [data-tab=notes]')&&!(page==='wrapControl'&&$('[data-act=wrap]'))){
         const usable=id=>id==='@scratch'||A.home.items.some(q=>q.id===id&&isCode(q));
         const last=positions.get('code')?.id;
         await go('code',usable(A.id)?A.id:usable(last)?last:'@scratch');
      }
      const notes=$('.studio [data-tab=notes]');
      if(page==='notebook'&&notes)actions.tab(notes);
    }else await actions[page]();
    if(!selector)return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const target=$(selector);if(!target)return;
      target.focus({preventScroll:true});target.scrollIntoView({block:'center',inline:'nearest'});
      target.classList.add('matchFocus');setTimeout(()=>target.classList.remove('matchFocus'),1600);
    }));
  };
  actions.moreMatches=()=>{limit+=60;render()};
  f.oninput=e=>{if(!e.isComposing){limit=60;render()}};f.oncompositionend=render;
  f.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return;
    const rows=$$('#matches button');if(!rows.length)return;
    if(e.key==='Enter'){e.preventDefault();rows[Math.max(at,0)].click()}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();rows[at]?.classList.remove('matchFocus');
      at=at<0?(e.key==='ArrowUp'?rows.length-1:0):(at+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length;
      rows[at].classList.add('matchFocus');rows[at].scrollIntoView({block:'nearest'});
    }
  };
  render();f.focus();
}
function remember(){
  if(!A.home?.signed||!['learn','code','theory'].includes(A.page))return;
  const scroll=['.details','.cm-scroller','#notes','#stdin','.editPanel'].map(s=>{
    const el=$(s,main);return el?[s,el.scrollTop,el.scrollLeft]:null;
  }).filter(Boolean);
  positions.set(A.page,{id:A.id,tab:A.openTab,seq:[...A.sequence],step:A.traceStep,scroll,y:main.scrollTop});
}
function restorePosition(previous){
  if(!previous)return;
  const page=main.firstElementChild;
  function replay(){
    if(!page?.isConnected)return;
    for(const [s,y,x] of previous.scroll){
      const el=$(s,main);if(el){el.scrollTop=y;el.scrollLeft=x}
    }
    main.scrollTop=previous.y;
  }
  replay();requestAnimationFrame(()=>requestAnimationFrame(replay));
}
async function go(page,id=null,resume=false){
  if(A.leaving||main.inert)return;
  if(A.busy){toast(L('Stop the running program before switching pages.','请先停止运行再切换页面。'));return}
  // While navigation is saving the outgoing draft, old controls may still
  // be on screen. They must not accept edits for the next item.
  A.leaving=true;
  main.inert=true;main.setAttribute('aria-busy','true');
  top.inert=true;
  try {
    await A.flush?.();await A.savingPrefs;
    remember();
    const previous=resume?positions.get(page):null;
    const home=await api('home');
    if(previous)id=previous.id;
    modal.close('cancel');
    A.dispose?.();
    A.home=home;
    if(!home.signed)return showAuth();
    A.user={name:home.name};A.lang=home.prefs.language;
    if(A.page!==page||id===null)A.sequence=[];
    if(previous)A.sequence=previous.seq;
    A.page=page;A.id=id;
    renderBar();
    if(id)await study(id,previous);
    else if(Object.hasOwn(conditions,page))shelf(page);
    else if(page==='history')await history();
    else if(page==='exam')await examSetup();
    else if(page==='team')developer();
    else if(page==='stats')await stats();
    else dashboard();
    main.scrollTop=0;restorePosition(previous);
  }finally{
    main.inert=false;main.removeAttribute('aria-busy');
    top.inert=false;A.leaving=false;
  }
}
A.go=go;A.refresh=()=>go(A.page,A.id,true);A.sequence=[];
const pageFor=q=>q.kind==='lesson'?'learn':isCode(q)?'code':'theory';
Object.assign(actions,{
  nav:b=>go(b.dataset.page,null,true),scratch:()=>go('code','@scratch'),back:()=>go(A.page),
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
  if(e.ctrlKey&&e.key.toLowerCase()==='k'&&A.home?.signed&&!A.leaving&&!main.inert&&!modal.open){e.preventDefault();find()}
});
async function boot(){
  A.home=await api('home');A.lang=A.home.prefs?.language||A.home.language||'en';
  repaint(true);
  if(A.home.signed)await go('home');else showAuth();
}
installMenu({english:()=>A.lang==='en',history:menuHistory,notify:toast,
 save:async target=>{if(A.saveTarget)await A.saveTarget(target);else await A.flush?.();toast(L('Saved','已保存'))},
 search:term=>{if(A.home?.signed&&!A.inPaper)find(term)},
 help:()=>{if(A.home?.signed)userGuide()}
});
installEditing();
boot().catch(err=>{main.textContent=err.message});

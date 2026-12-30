// Shared, bilingual release surfaces. Navigation, saving and identity are
// supplied by the current edition. No network call is made on startup.
const links={
  project:'https://github.com/ZhaoBan1124/c-study-workbench',
  releases:'https://github.com/ZhaoBan1124/c-study-workbench/releases',
  issue:'https://github.com/ZhaoBan1124/c-study-workbench/issues/new',
  issues:'https://github.com/ZhaoBan1124/c-study-workbench/issues'
};
function base64(bytes){
  const parts=[];
  for(let i=0;i<bytes.length;i+=24576)parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
  return parts.join('');
}
export function connectCompanion(ctx){
 const {A,modal,root,actions,ic,esc,api,dialog,toast,version,flush}=ctx;
 const en=ctx.english;
 const t=(zh,us)=>en()?us:zh;
 const native=window.chrome?.webview;
 const q=s=>modal.querySelector(s);
 const product=()=>t('C 语言复习','C Study Workbench');
 const current=()=>t('离线学习','Offline study');
 const badge=/\-rc\.(\d+)$/.exec(version);
 const tag=badge?'RC '+badge[1]:/-demo$/i.test(version)?'Demo':'Main';
 const blocked=()=>!!(A.closing||A.leaving||A.locked||A.inPaper||A.removing||A.accountJob);
 const signed=()=>!!A.user;
 const token=()=>A.user;
 let launchInfo=null,firstNote=false,position='',recorded='',saveJob=null,bridge=false;
 const rpc=(key,data={})=>api('workspace/'+key,data);
 const action=(name,text,icon='',cls='',extra='')=>`<button type="button" class="csBtn ${cls}" data-cs="${name}" ${extra}>${icon?ic(icon,16):''}<span>${text}</span></button>`;
 const icon=(name,size=22)=>`<span class="csGlyph">${ic(name,size)}</span>`;
 const row=(name,title,info)=>`<div class="csRow">${icon(name,19)}<div><strong>${title}</strong><p>${info}</p></div></div>`;
 const errors=()=>({
  size:t('备份超过容量限制，原数据未更改。','The backup exceeds the size limit. No data was changed.'),
  invalid:t('无法读取备份。请使用完整的 .cstudy 文件。','Choose an intact .cstudy backup.'),
  edition:t('无法识别此备份格式。请使用 C Study Workbench 的备份文件。','Use a C Study Workbench backup file.'),
  future:t('备份来自更高版本，请先更新软件。','Update the app before opening this newer backup.'),
  expired:t('预览已过期，请重新选择文件。','Preview expired. Select your file again.'),
  passphrase:t('请输入 8 至 128 个字符的备份密码。','Enter a backup password of 8 to 128 characters.'),
  unlock:t('备份密码不正确或文件已损坏。请核对后重试。','The backup password is incorrect or the file is damaged. Try again.'),
  storage:t('操作未完成。请检查磁盘空间和文件权限后重试。','Check free space and file permissions, then try again.'),
  busy:t('请等待当前保存、运行或评测完成。','Wait for saving, running or grading to finish.'),
  paper:t('当前账号有未交卷的考试。交卷后才能恢复备份。','Submit the unfinished exam on this account before restoring.'),
  session:t('当前账号已更改。请重新打开此窗口。','The account changed. Reopen this window.'),
  network:t('暂时无法连接 GitHub。请检查网络后重试，离线学习不受影响。','GitHub is unavailable. Check your connection and retry. You can keep studying offline.'),
  limit:t('检查次数较多，请稍后重试。','Too many requests. Try again later.'),
  mismatch:t('两次输入的备份密码不一致。','The backup passwords do not match.'),
  unconfirmed:t('未收到保存结果，请先检查目标文件夹。','No save confirmation received. Check the destination folder before trying again.'),
  open:t('无法打开默认浏览器，请稍后重试。','Could not open the default browser. Please try again.')
 });
 const message=e=>errors()[e?.issue]||e?.message||errors().storage;
 const fault=issue=>Object.assign(Error(errors()[issue]),{issue});
 function visit(name){
    if(!Object.hasOwn(links,name))return;
    if(native)native.postMessage('projectLink|'+name);
    else window.open(links[name],'_blank','noopener,noreferrer');
 }
 native?.addEventListener('message',event=>{
    if(event.data==='studyToolsReady')bridge=true;
    if(event.data==='projectLinkFailed')toast(errors().open,true);
    if(typeof event.data==='string'&&event.data.startsWith('backupResult|')){
       const [,key,result]=event.data.split('|');
       if(saveJob&&saveJob.key===key){
         const done=saveJob;saveJob=null;
         if(result==='saved')done.resolve('saved');
         else if(result==='cancelled'||result==='cancel')done.resolve('cancelled');
         else done.reject(fault('storage'));
       }
    }
 });
 native?.postMessage('studyTools');
 function download(key){
    if(!/^[a-f0-9-]{36}$/.test(key))throw fault('storage');
    const a=document.createElement('a');
    a.href='archive/'+key;a.download='C-Study-'+new Date().toISOString().slice(0,10)+'.cstudy';
    const response=bridge?new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{if(saveJob?.key===key){saveJob=null;reject(fault('unconfirmed'))}},180000);
      saveJob={key,resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}};
    }):Promise.resolve('requested');
    document.body.append(a);a.click();a.remove();
    return response;
 }
 const close=()=>{if(modal.open)modal.close()};
 const body=(title,html,kind='')=>{
    dialog(title,`<section class="csPage" data-view="${kind}">${html}</section>`,'csPanel '+(kind==='guide'?'csTour':''));
    const box=q('.csPage');
    const focus=box.querySelector('[data-start]');
    if(focus)focus.focus({preventScroll:true});
    return box;
 };
 const footer=html=>`<div class="csFooter">${html}</div>`;
 const section=(title,name,about)=>`<div class="csIntro">${icon(name,23)}<div><h3>${title}</h3><p>${about}</p></div></div>`;
 const back=()=>action('about',t('关于软件','About'),'ArrowLeft','csQuiet');
 const fine=text=>`<p class="csFine">${text}</p>`;
 function about(){
    const board=body(t('关于软件','About'),`
       <div class="csIdentity">${ctx.logo()}<div><h3>${product()}</h3><p>${current()} · Windows x64</p></div>
       <div class="csVersion"><b>v${version}</b><span>${tag}</span></div></div>
       <div class="csUpdate">
         <div class="csCheck"><div><strong>${t('软件更新','Software updates')}</strong>
         <p id="releaseStatus" aria-live="polite">${t('仅点击检查时连接 GitHub，不发送账号或学习数据。','Only checks GitHub when requested. Your account and study data stay local.')}</p></div>
         ${action('check',t('检查更新','Check for updates'),'RefreshCw','csPrimary')}</div>
         <div id="releaseLink"></div>
       </div>
       <div class="csGrid">
         ${action('news',t('本版更新','What’s new'),'ListChecks')}
         ${action('guide',t('使用引导','Quick tour'),'GraduationCap')}
         ${action('project',t('GitHub 仓库','GitHub repository'),'GitBranch')}
         ${action('feedback',t('意见反馈','Feedback'),'MessageSquareText')}
       </div>
       <div class="csLegal"><strong>© 2026 ZhaoBan · C Study Workbench</strong>
       <p>${t('Apache-2.0 仅适用于项目自有软件。课程、题库和第三方资源保留原有权利。','Apache-2.0 covers the project’s own software. Learning content and third-party assets retain their original rights.')}</p>
       ${action('license',t('查看许可与第三方声明','License and third-party notices'),'BookOpen','csQuiet')}</div>`,'about');
    return board;
 }
 async function checkUpdates(el){
    const status=q('#releaseStatus'),link=q('#releaseLink'),who=token();
    if(!status||!link||el.disabled)return;
    el.disabled=true;el.setAttribute('aria-busy','true');
    status.textContent=t('正在检查 GitHub 上的新版本…','Checking public releases on GitHub…');
    link.replaceChildren();
    try{
       const reply=await rpc('check');
       if(!status.isConnected||token()!==who)return;
       if(reply.issue)throw reply;
       status.textContent=reply.newer?t('发现可用版本 ','A newer version is available: ')+'v'+reply.latest:
         t('当前版本 v','Version v')+version+t('，暂未发现新版本。',' · No newer public release found.');
       if(reply.newer)link.innerHTML=`<div class="csUpdateLink">
       ${action('releases',t('查看发布页','View releases'),'ArrowUpRight','csQuiet')}</div>`;
    }catch(e){if(status.isConnected)status.textContent=message(e)}
    finally{el.disabled=false;el.removeAttribute('aria-busy')}
 }
 function feedback(){
    body(t('意见反馈','Feedback'),section(t('报告问题或提出建议','Report an issue or suggest a change'),'MessageSquareText',
       t('在默认浏览器中打开 GitHub，内容由你核对并提交。软件不会自动发送反馈。','Open GitHub in your default browser. You review and submit the report yourself.'))+
       `<div class="csRows">${row('ListChecks',t('写下重现步骤','Describe what happened'),t('请说明你在哪一页、做了什么、期望看到什么，以及实际结果。','Include the page, your steps, the expected result and what you saw.'))}
       ${row('LockKeyhole',t('保护隐私','Protect your privacy'),t('GitHub 上的反馈是公开的。请勿附上密码、备份、个人信息或无权公开的题目。','GitHub issues are public. Leave out passwords, backups, personal details and private learning content.'))}</div>
       <div class="csCopy"><code>v${version} · Windows x64 · ${en()?'English':'简体中文'}</code>${action('copyVersion',t('复制版本信息','Copy version details'),'Copy','csQuiet')}</div>`+
       footer(back()+`<div>${action('issues',t('浏览已有反馈','View issues'),'Globe')}${action('issue',t('新建反馈','New issue'),'ArrowUpRight','csPrimary')}</div>`),'feedback');
 }
 function news(){
    body(t('本版更新','What’s new'),section(product()+' · v'+version,'Tag',
      t('优化了一些内容，改进了中英文界面。','This update improves the interface in both languages.'))+
      section(t('题目来源','Question sources'),'BookOpen',t('在内置理论题的来源窗口或编程题的题目描述下方，可以复制公开题库中对应条目的链接。','Copy a link to the public library from the source dialog of a built-in theory question or below a programming exercise.'))+
      section(t('退出前确认','Confirm before exiting'),'Power',t('点击窗口 × 或按 Alt+F4 时可取消退出。在设置中可以为当前账号重新开启提示。','Cancel closing the app after pressing × or Alt+F4. You can turn the prompt back on in Settings for this profile.'))+
      section(t('重试保存备份','Retry a backup'),'DatabaseBackup',t('取消选择保存位置后，可在当前导出窗口直接重试。关闭导出窗口后需要重新输入备份密码。','If you cancel the file picker, retry in the same export window. Closing that window clears both password fields.'))+
      section(t('按题看进度','Progress by question'),'ListChecks',t('章节页按每题最近一次判分显示结果，尚未提交的答案保留原样。','The chapter shows the most recent grade for each question. Work you have not submitted stays as you left it.'))+
      section(t('按次看统计','Stats by attempt'),'History',t('答错再订正会留下两次作答记录。统计页会同时显示累计作答和答对次数。','An incorrect answer followed by a correction counts as two attempts. Stats shows both the total and the number correct.'))+
      section(t('完整章节名','Full chapter titles'),'BookOpen',t('课程目录中的长标题会自动换行。错题本清空后也能找到以前订正过的题。','Long titles wrap in the course list. Once you finish reviewing, you can still find corrected questions in All past mistakes.'))+
      footer(action('history',t('全部版本','Release history'),'Clock3','csQuiet')+action('close',t('知道了','Got it'),'Check','csPrimary','data-start')),'news');
 }
 function tour(step=0){
    const cards=[
      ['GraduationCap',t('先运行一个例子','Start with an example'),t('打开“基础学习”，选第一课。点“运行示例”，再改一行代码，看看输出怎样变化。','Open Learn and pick the first lesson. Run the example, change a line and compare the output.')],
      ['CodeXml',t('动手练习','Try an exercise'),t('可以先做几道理论题，再去编程练习中运行代码、核对样例。需要时打开提示。','Try a quiz, then open Coding to run your program and compare sample results. Hints are available beside the editor.')]
    ];
    cards.push(['DatabaseBackup',t('保存与继续','Save and resume'),t('按 Ctrl+K 查找题目或功能。进度按账号保存在本机，换电脑前可在设置里导出备份。','Press Ctrl+K to find an item or action. Progress is saved per account. Export a backup from Settings before moving to a new PC.')]);
    const [glyph,title,description]=cards[step];
    const illustration=step===0?`<div class="csExample" aria-hidden="true"><div><i></i><i></i><i></i><span>main.c</span></div><code><b>printf</b>(<em>"Hello, C!"</em>);</code><samp>${ic('Terminal',16)} Hello, C!</samp></div>`:
    `<div class="csFlow" aria-hidden="true">${(step===1?['BookOpen','CodeXml','Check']:['UserRound','DatabaseBackup','CheckCheck']).map(v=>icon(v,26)).join(ic('ArrowRight',17))}</div>`;
    body(t('使用引导','Quick tour'),`<div class="csTourVisual">${illustration}</div>
      <div class="csStep"><span>${ic(glyph,16)} ${step+1} / 3</span><div>${cards.map((_,k)=>'<i class="'+(step===k?'active':'')+'"></i>').join('')}</div></div>
      <h3>${title}</h3><p class="csLesson">${description}</p>`+
      footer(action('close',t('跳过引导','Skip tour'),'','csQuiet')+`<div>${step?action('tour'+(step-1),t('上一步','Back')):''}
      ${step<2?action('tour'+(step+1),t('下一步','Next'),'ArrowRight','csPrimary','data-start'):action('begin',t('开始学习','Start learning'),'Play','csPrimary','data-start')}</div>`),'guide');
 }
 const wizardTitle=()=>t('备份与恢复','Backup and restore');
 const account=()=>esc(A.user?.name||'');
 const archiveLock=()=>!!A.active;
 function vault(){
    const choice=(target,title,desc,glyph,off)=>`<button type="button" class="csChoice" data-cs="${target}" ${off?'disabled':''}>${icon(glyph)}<span><strong>${title}</strong><small>${desc}</small></span>${ic('ChevronRight',18)}</button>`;
    body(wizardTitle(),section(t('当前账号','Current account')+' · '+account(),'UserRound',t('只处理当前账号的学习数据。密码、自动登录凭据和其他账号不会写入备份。','Only this account’s study data is included. Passwords, automatic sign-in credentials and other accounts are excluded.'))+
      `<div class="csList">
       ${choice('export',t('导出加密备份','Export encrypted backup'),t('把学习记录、设置和个人题库另存为 .cstudy 文件。','Save your progress, preferences and imported libraries to a .cstudy file.'),'ArrowDownToLine')}
       ${choice('import',t('从备份恢复','Restore from a backup'),t('先预览，再决定是否替换当前账号的内容。','Preview the backup before replacing your current data.'),'ArrowUpFromLine',archiveLock())}
       </div>`+
      fine(archiveLock()?errors().paper:t('备份可在同一产品的其他电脑上恢复。请妥善保管备份和密码。','You can restore on another PC using the same edition. Keep your file and password safe.'))+
      footer(action('about',t('关于软件','About'),'Info','csQuiet')+action('close',t('完成','Done'),'Check','csPrimary')),'vault');
 }
 function bannerError(e){
    const el=q('#archiveError');
    if(el){el.hidden=false;el.textContent=message(e);el.scrollIntoView({block:'nearest'})}
    else toast(message(e),true);
 }
 function field(id,label,create){
    return `<label class="csField" for="${id}"><span>${label}</span>
    <input type="password" id="${id}" data-secret="1" autocomplete="${create?'new-password':'off'}" autocapitalize="off" spellcheck="false" maxlength="128" required></label>`;
 }
 const warning=()=>`<p id="archiveError" role="alert" hidden></p>`;
 const cancel=()=>action('vault',t('返回','Back'),'ArrowLeft','csQuiet');
 function restoreForm(){
    if(archiveLock()){vault();return}
    const box=body(wizardTitle(),section(t('选择本地备份','Choose a local backup'),'FolderOpen',t('仅打开自己信任的 .cstudy 文件。预览不会修改当前账号。','Choose a trusted .cstudy file. Previewing does not change this account.'))+
      `<div class="csInputs"><label class="csField" for="archivePick"><span>${t('备份文件','Backup file')}</span>
       <span class="csPicked"><span>${ic('FolderOpen',16)} ${t('选择文件','Choose file')}</span><span id="chosenArchive" aria-live="polite">${t('未选择文件','No file selected')}</span>
       <input id="archivePick" type="file" accept=".cstudy" aria-label="${t('选择备份文件','Choose backup file')}" required></span></label>
       ${field('archiveSecret',t('导出时设置的备份密码','Password used for this backup'),false)}${warning()}</div>`+
       footer(cancel()+action('preview',t('预览备份','Preview backup'),'ArrowRight','csPrimary')),'open');
    box.querySelector('#archivePick').onchange=e=>{
       q('#chosenArchive').textContent=e.target.files?.[0]?.name||t('未选择文件','No file selected');
       q('#archiveError').hidden=true;
    };
    box.querySelector('#archiveSecret').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();q('[data-cs=preview]').click()}};
 }
 function exportForm(){
    const box=body(wizardTitle(),section(t('为备份设置密码','Protect your backup'),'LockKeyhole',t('设置 8 至 128 个字符的独立密码。软件不会保存它，遗忘后无法恢复这份文件。','Use a separate password of 8 to 128 characters. It isn’t stored. Without it, this file cannot be restored.'))+
      `<div class="csInputs">${field('archiveSecret',t('备份密码','Backup password'),true)}${field('archiveRepeat',t('再次输入','Confirm password'),true)}
      ${fine(t('包含设置、导入题库、记录、错题、收藏、笔记、代码、输入和考试。文件仅保存在本机。','Includes settings, imports, history, mistakes, favorites, notes, code, input and exams. The file stays on your device.'))}
      <p id="archiveStatus" class="csFine" role="status" hidden></p>${warning()}</div>`+
      footer(cancel()+action('save',t('保存备份','Save backup'),'ArrowDownToLine','csPrimary')),'export');
    box.oninput=()=>{box.querySelector('#archiveStatus').hidden=true};
    box.querySelector('#archiveRepeat').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();q('[data-cs=save]').click()}};
    q('#archiveSecret').focus({preventScroll:true});
 }
 let review=null,transferring=false;
 function reviewFile(r){
    review=r.ticket;
    const counts=[[t('题库','Libraries'),r.info.libraries],[t('导入内容','Imported items'),r.info.questions],[t('记录','Records'),r.info.history],[t('考试','Exams'),r.info.exams]];
    body(t('确认恢复','Review backup'),section(esc(r.profile)+' · v'+esc(r.version),'DatabaseBackup',esc(new Date(r.at).toLocaleString(en()?'en-US':'zh-CN'))+t(' 导出的备份',' · Backup date'))+
      `<dl class="csTotals">${counts.map(([name,n])=>`<div><dt>${name}</dt><dd>${n}</dd></div>`).join('')}</dl>
       <p class="csCaution">${ic('TriangleAlert',18)}<span>${t('恢复会替换当前账号的设置、个人题库和全部学习记录，不会修改账号密码。建议先导出当前数据。','Restoring replaces this account’s settings, libraries and all progress. Your sign-in password stays the same. Export a copy of your current data first.')}
       ${r.info.active?t('备份含未交卷考试，原截止时间不变。','An exam in this backup keeps its original deadline.'):''}</span></p>
       <label class="csConsent"><input type="checkbox" id="overwriteAck"><span>${t('我确认替换此账号的数据','I agree to replace data for')} <strong>${account()}</strong></span></label>${warning()}`+
       footer(action('import',t('重新选择','Choose another'),'ArrowLeft','csQuiet')+action('replace',t('确认恢复','Restore backup'),'RotateCcw','csPrimary','disabled')),'review');
    q('#overwriteAck').onchange=e=>{q('[data-cs=replace]').disabled=!e.currentTarget.checked};
 }
 function finished(saved){
    body(wizardTitle(),section(saved?t('备份已保存','Backup saved'):t('已请求保存备份','Download requested'),'CheckCheck',
        saved?t('恢复时需要这份文件和刚才设置的密码。请分别妥善保管。','You will need the backup and its password. Store them safely in separate places.'):
        t('请在下载位置确认 .cstudy 文件已经保存。恢复时需要刚才输入的密码。','Check that the .cstudy file was saved to your download location. Keep the password for recovery.'))+
       footer('<span></span>'+action('close',t('完成','Done'),'Check','csPrimary','data-start')),'saved');
 }
 async function transfer(mode,button){
    if(transferring||!signed()||blocked())return;
    if(A.busy||A.importing||A.profileTasks||A.accountTask?.())throw fault('busy');
    const here=token(),start=q('.csPage');
    if(!start)return;
    if(mode==='replace'&&(!review||!q('#overwriteAck')?.checked))return;
    if(mode!=='save'&&archiveLock())throw fault('paper');
    const secret=q('#archiveSecret')?.value;
    const file=q('#archivePick')?.files?.[0];
    if(mode==='preview'&&(!file||!/\.cstudy$/i.test(file.name)))throw fault('invalid');
    if(mode==='preview'&&file.size>64*1024*1024)throw fault('size');
    if(mode!=='replace'&&(!secret?.trim()||secret.length<8||secret.length>128))throw fault('passphrase');
    if(mode==='save'&&secret!==q('#archiveRepeat').value)throw fault('mismatch');
    transferring=true;button.disabled=true;
    const old=button.innerHTML;
    button.textContent=mode==='preview'?t('正在核对…','Checking…'):t('处理中…','Working…');
    const cancelClose=e=>{if(e.target===modal)e.preventDefault()};
    modal.addEventListener('cancel',cancelClose,true);
    const untouched=[...start.querySelectorAll('input,button')].filter(n=>!n.disabled&&n!==button);
    for(const field of untouched)field.disabled=true;
    const closeButton=q('[data-act=close]');if(closeButton)closeButton.disabled=true;
    const node=q('#archiveError');if(node)node.hidden=true;
    const notice=start.querySelector('#archiveStatus');
    if(notice)notice.hidden=true;
    let cancelled=false;
    start.setAttribute('aria-busy','true');
    const run=async()=>{
       await flush();
       if(token()!==here||!start.isConnected||!modal.open||blocked())throw fault('session');
       if(mode==='save'){
          const reply=await rpc('export',{secret});
          if(reply.issue)throw reply;
          if(here!==token()||!start.isConnected||!modal.open)return;
          const result=await download(reply.download);
          if(here!==token()||!start.isConnected||!modal.open)return;
          if(result==='cancelled')cancelled=true;
          else finished(result==='saved');
       }else if(mode==='preview'){
          const encoded=base64(new Uint8Array(await file.arrayBuffer()));
          if(here!==token()||!start.isConnected||!modal.open)return;
          const reply=await rpc('preview',{secret,file:encoded});
          if(reply.issue)throw reply;
          if(start.isConnected&&modal.open)reviewFile(reply);
          else if(here===token())await rpc('forget');
       }else{
          const reply=await rpc('restore',{ticket:review,confirmed:true});
          if(reply.issue)throw reply;
          review=null;A.restored=true;
          sessionStorage.removeItem('resume-language');
          sessionStorage.setItem('study-restored','1');
          location.reload();
       }
    };
    try{A.transferJob=run();await A.transferJob}
    finally{
       A.transferJob=null;transferring=false;
       modal.removeEventListener('cancel',cancelClose,true);
       start.removeAttribute('aria-busy');
       for(const field of untouched)field.disabled=false;
       if(closeButton)closeButton.disabled=false;
       button.innerHTML=old;button.disabled=false;
       // Keep the masked values only for a retry in this same, open export form.
       if(cancelled&&notice&&start.isConnected&&modal.open&&here===token()&&!blocked()){
          notice.hidden=false;
          notice.textContent=t('已取消保存。','Save cancelled.');
          button.focus({preventScroll:true});
          notice.scrollIntoView({block:'nearest'});
       }else{
          for(const field of start.querySelectorAll('input[type=password]'))field.value='';
       }
    }
 }
 function panelLinks(){
    return `<div class="csLinks">
      ${action('vault',wizardTitle(),'DatabaseBackup')}
      ${action('guide',t('使用引导','Quick tour'),'GraduationCap')}
      ${action('feedback',t('意见反馈','Feedback'),'MessageSquareText')}
      ${action('about',t('关于软件','About'),'Info')}
    </div>`;
 }
 function welcome(){
    if(!firstNote)return '';
    return `<section class="csWelcome" aria-label="${t('快速上手','Getting started')}">${icon('GraduationCap')}
      <div><strong>${t('第一次使用？','New here?')}</strong><p>${t('三步了解如何学习、练习和保存进度。','Explore lessons, practice and backups in three steps.')}</p></div>
      <div class="csWelcomeActions">${action('skip',t('跳过','Skip'),'','csQuiet')}${action('guide',t('开始引导','Take the tour'),'ArrowRight','csPrimary')}</div></section>`;
 }
 const hideWelcome=()=>{firstNote=false;root.querySelector('.csWelcome')?.remove()};
 let resume=null;
 function recovery(r){
   resume=r;
   const labels={learn:t('基础学习','Learn'),theory:t('理论练习','Theory'),code:t('编程练习','Coding'),exam:t('模拟考试','Exam'),records:t('学习记录','History'),stats:t('统计','Statistics'),stars:t('收藏','Favorites'),wrong:t('错题本','Mistakes')};
   const name=archiveLock()?labels.exam:labels[r.page]||t('学习首页','Home');
   body(t('恢复上次学习','Resume your work'),section(t('上次未正常退出','The app closed unexpectedly'),'RotateCcw',
      t('可以回到上次的学习位置。仅能恢复已保存在本机的内容。','Return to the last workspace with the changes saved on this computer.'))+
      `<div class="csRows">${row('Clock3',name,archiveLock()?t('未交卷的考试仍按原截止时间计时。','Your exam keeps its original deadline.'):t('继续学习不会覆盖现有记录。','Continuing keeps your saved work intact.'))}</div>`+
      footer(action('stay',t('留在首页','Stay on Home'))+action('resume',t('继续学习','Resume'),'ArrowRight','csPrimary','data-start')),'recover');
 }
 async function mark(where){
   if(!signed()||A.restored||A.closing||!where?.page||resume||launchInfo?.recovery)return;
   const key=JSON.stringify(where);
   if(key===position||key===recorded)return;
   position=key;
   try{await rpc('position',where);recorded=key}finally{if(position===key)position=''}
 }
 async function enter(){
   position='';recorded='';firstNote=false;launchInfo=null;resume=null;
   if(!signed())return;
   const here=token(),state=await rpc('enter');
   if(here!==token())return;
   launchInfo=state;
   firstNote=state.reminder==='guide'&&!state.recovery;
 }
 function ready(){
   if(!signed()||!launchInfo||blocked()||modal.open)return;
   if(sessionStorage.getItem('study-restored')){
     sessionStorage.removeItem('study-restored');
     toast(t('已恢复备份，当前账号的设置和学习记录已更新。','Backup restored. Settings and study records have been updated.'));
   }
   if(launchInfo.recovery){
      const item=launchInfo.recovery;launchInfo.recovery=null;
      recovery(item);return;
   }
   if(launchInfo.reminder==='guide'&&root.querySelector('.csWelcome')){
      firstNote=false;launchInfo.reminder='';rpc('seen').catch(ctx.catchUI);
   }else if(launchInfo.reminder==='changes'&&!archiveLock()){
      launchInfo.reminder='';news();rpc('seen').catch(ctx.catchUI);
   }
 }
 async function closeRecovery(next){
   const item=resume;resume=null;
   if(!item)return;
   await rpc('handled');
   close();
   if(next)await ctx.resume(archiveLock()?{page:'exam'}:item);
   if(launchInfo?.reminder==='guide')launchInfo.reminder='';
 }
 function forget(){
   if(!review)return;
   review=null;
   if(signed())rpc('forget').catch(()=>{});
 }
 modal.addEventListener('close',()=>{
    if(modal.open)return;
    forget();
    if(resume){resume=null;rpc('handled').catch(()=>{})}
    if(modal.classList.contains('csPanel'))for(const el of modal.querySelectorAll('input'))el.value='';
 });
 modal.addEventListener('click',e=>{if(transferring&&e.target===modal){e.preventDefault();e.stopImmediatePropagation()}},true);
 async function handle(command,b){
   if(!signed()||transferring)return;
   if(blocked()&&!['close','about','news','check','feedback','copyVersion','issues','issue','project','releases','license'].includes(command)){
      if(A.locked||A.inPaper)toast(t('请先暂离考试或交卷。','Leave the exam or submit it first.'),true);
      return;
   }
   if(modal.open&&(modal.classList.contains('settingsModal')||modal.classList.contains('settings'))&&A.confirmSettings&&!await A.confirmSettings())return;
   if(command!=='replace')forget();
   if(Object.hasOwn(links,command))return visit(command);
   switch(command){
     case 'about':return about();
     case 'check':return checkUpdates(b);
     case 'checkPage':about();q('[data-cs=check]').focus();return;
     case 'news':return news();
     case 'guide':hideWelcome();return tour();
     case 'tour0':case 'tour1':case 'tour2':return tour(+command.at(-1));
     case 'begin':close();return ctx.start();
     case 'skip':return hideWelcome();
     case 'feedback':return feedback();
     case 'vault':return vault();
     case 'export':return exportForm();
     case 'import':return restoreForm();
     case 'preview':case 'save':case 'replace':return transfer(command,b);
     case 'resume':case 'stay':return closeRecovery(command==='resume');
     case 'history':close();return ctx.history();
     case 'license':return ctx.license();
     case 'close':return close();
     case 'copyVersion':{
       const text=q('.csCopy code').textContent;
       try{await navigator.clipboard.writeText(text);toast(t('已复制版本信息','Version details copied'))}
       catch{toast(t('请选中版本信息后按 Ctrl+C。','Select the version details and press Ctrl+C.'),true)}
     }
   }
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest?.('[data-cs]');
   if(!b||b.disabled)return;
   handle(b.dataset.cs,b).catch(bannerError);
 });
 for(const [key,name]of Object.entries({appAbout:'about',backupWizard:'vault',quickTour:'guide',releaseNotes:'news',sendFeedback:'feedback',updateCheck:'checkPage'})){
    actions[key]=()=>handle(name,null);
 }
 return {panelLinks,welcome,enter,ready,mark,
   leave:async()=>{if(A.transferJob)await A.transferJob;if(signed()&&!A.restored)await rpc('leave')},
   resume:()=>{if(signed()&&!A.restored)rpc('resumed').catch(()=>{})}
 };
}

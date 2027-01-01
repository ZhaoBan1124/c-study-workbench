import {english,wording} from './locale.mjs';
import {releaseStage,branchPicker,emptyBranch} from './study-tools.js';
import {A,root,$,ic,act,esc,tool,actions,dialog,copyText,close} from './ui.js';

import {curriculum} from '../engine/course-data.mjs';
import {palettes} from './colors.mjs';
import {requestPaint,cancelPaint} from './frame.js';


const release=__STUDY_VERSION__;
const stage=releaseStage(release);
const branches=__REVIEW_LOG__;
function catalog(name){
 return branches[name].map(c=>({id:c.hash,stamp:c.stamp,title:english?c.en:c.zh,
   files:c.files.map(f=>({file:f.file,plus:f.added,minus:f.removed}))}));
}
let branch=stage.label==='Demo'?'test':'main';
let entries=catalog(branch);
const picker=()=>branchPicker(branch,ic,english);
const rowList=limit=>commits(entries.slice(0,limit))||emptyBranch(branch,ic,english);
const subject=c=>c.title;
const milestones=[
 [release,'编程判题与复算','计算题会换数复算。样例只核对输出，完整判题还会验证隐藏测试和函数要求。','code','去练编程题'],
 ['3.0.1','界面与题目来源','优化了一些内容，补齐中英文显示和题目来源入口。','theory','去练理论题'],
 ['3.0.0','关闭确认与备份重试','关闭前可确认是否退出。取消保存备份后，可在当前窗口直接重试。','settings','打开设置'],
 ['3.0.0-rc.4','错题订正与章节进度','订正后回到原章节即可查看新答案。统计页同时保留每次作答的记录。','wrong','查看错题本'],
 ['3.0.0-rc.3','模考计分与未答记录','每题等权，交卷后可查看换算过程。未答题单独记录，不计入练习或错题。','exam','查看模考'],
 ['3.0.0-rc.2','离线练习与自选安装目录','打开内置题库和配套课程，或用自由编程试写一段 C 代码。安装时可自行选择目录。','code','去练编程题'],
 ['3.0.0-rc.1','备份、恢复与使用引导','在设置中导出加密备份、恢复学习数据或手动检查更新。首次使用可跟随引导开始练习。','appAbout','关于软件'],
 ['2.9.6-Demo','更新时选择保留数据','默认保留全部账号和数据。要清除本版本的所有账号及其设置和学习记录，需在更新时输入确认文字。','profile','打开个人中心'],
 ['2.9.5-Demo','版本标记','在页面或“全部提交”中切换 main 和 test，两处显示同一分支的记录。','commits','查看提交记录'],
 ['2.9.4-Demo','考试与账号切换','答题时请先暂离或交卷。切换账号前会保存进度，未交卷时不能删除账号。','profile','打开个人中心'],
 ['2.9.3-Demo','题库管理','查看每份导入题库的内容，按需单独删除。与其他题库共用的题目和进度会保留。','manage','打开题库管理'],
 ['2.9.2-Demo','独立题库与可选解析','导入的题库按账号保存在独立文件夹中。复制提示词时可选择让 AI 补充缺少的解析。','imports','打开导入题库'],
 ['2.9.1-Demo','安装选项与右键菜单','安装时可选择创建桌面快捷方式。仅在选中文字后显示网页搜索。','commits','查看提交记录'],
 ['2.9.0-Demo','搜索、右键菜单与账号管理','按分类缩小搜索范围，放大结果列表，或一次保存多处修改。','search','试用全局搜索'],
 ['2.8.3-Demo','拼音搜索与定位','按词识别拼音和首字母，直接定位到草稿本、自动换行和判分方式。','search','试用全局搜索'],
 ['2.8.2-Demo','安装声明','安装首页完整显示署名及许可范围，支持中英文。','license','阅读软件许可'],
 ['2.8.1-Demo','滚动与帧率','短暂卡顿后平稳恢复滚动与动效，继续遵守所选帧率上限。','display','查看刷新率'],
 ['2.8.0-Demo','混合模考与学习辅助','理论和编程可以同卷练习。按天查看学习明细，切换页面时保留编辑位置。','exam','查看模考'],
 ['2.7.4-Demo','编辑快捷键','选中或移动代码行，在当前编辑区查找替换、跳转行列。输入与笔记支持英文大小写切换。','code','去练编程题'],
 ['2.7.3-Demo','文本编辑与撤销','输入、笔记和源码各自保留撤销记录，运行代码或切回题目后仍可继续编辑。','code','去练编程题'],
 ['2.7.2-Demo','精简刷新率设置','平滑滚动开关与应用按钮并排显示，选档后不再播放演示。','display','查看刷新率'],
 ['2.7.1','保存与回看','回看旧答案时保留当前练习。修复长输入保存、测试题号和切换语言时的进度恢复。','records','查看学习记录'],
 ['2.7.0','测试作业与刷新率','补齐测试作业。原题共用进度，应用内动画和滚动按所选档位更新。','display','查看刷新率'],
 ['2.6.0','双语学习与单项重置','可切换中英文、单独重置学习进度，刷新率改为手动应用。','settings','切换语言'],
 ['2.5.1','覆盖更新与恢复','先校验安装内容，更新时保留本机学习数据。','about','查看数据说明'],
 ['2.5.0','个性外观与推演','更新顶栏，加入使用教程、主题色和代码行推演。','settings','打开主题设置'],
 ['2.4.0','基础学习','从第一行 C 到九个实验，配套独立练习和离线讲义。','learn','打开课程'],
 ['2.3.0','编辑辅助与模考','支持 Enter 选择补全、Tab 插入用法和多题集组卷。','exam','查看模考'],
 ['2.2.1','高刷新率适配','平滑滚动支持自动跟随，应用内上限 320 Hz。','display','查看滚动设置'],
 ['2.2.0','离线安装','将 WebView2、.NET 和 C 编译器纳入离线安装包。','about','查看运行环境']
];
const members=[['ZhaoBan','member-a.jpg','项目发起人','“背信弃义的人，不配期待重逢。”'],['Codex','member-b.png','AI 开发助手','“我能看懂你写的圣诞树，却猜不到她的下一行。”']];
const photo=(name,src)=>`<img class="devPhoto" src="${src}" width="76" height="76" alt="${name} 的头像" ${name==='Codex'?'data-agent title="Codex · OpenAI"':''}>`;
const stamp=entry=>`<time datetime="${esc(entry.stamp)}">${esc(entry.stamp.slice(0,10))}　${esc(entry.stamp.slice(11,16))}</time>`;
function member([name,src,role,motto]){
 const opens=name==='ZhaoBan';
 return `<button type="button" class="devProfile" ${opens?'data-act="memberDetail" aria-haspopup="dialog"':'data-act="memberFeedback"'}>
   ${photo(name,src)}<span class="bio"><span class="profileName">${esc(name)}</span>
   <span class="profileRole">${esc(role)}</span><span class="profileMotto">${esc(motto)}</span></span>
 </button>`;
}
actions.memberDetail=()=>{
 dialog('开发者',`<div class="memberScene"><figure><img class="sceneArt" alt="" width="259" height="224" src="member-card.png">
   <figcaption>马上考试了还有空来这里？</figcaption></figure></div>`,'memberView');
};
// One pass per explicit activation, including the loading and fading phases.
actions.memberFeedback=async button=>{
 if(!button.isConnected||button.hasAttribute('data-playing'))return;
 button.setAttribute('data-playing','');
 let sheet,canvas,job,finished=false;
 const release=()=>{
    if(finished)return;
    finished=true;
    cancelPaint(job);
    document.removeEventListener('visibilitychange',release);
    sheet?.close();
    canvas?.remove();
    button.removeAttribute('data-playing');
 };
 try{
    const response=await fetch('member-frames.png',{signal:AbortSignal.timeout(5000)});
    if(response.status!==200||!button.isConnected)return release();
    sheet=await createImageBitmap(await response.blob());
    const size=192,columns=15,frames=180,fps=60;
    if(sheet.width!==columns*size||sheet.height!==frames/columns*size||!button.isConnected||document.hidden)return release();
    canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    canvas.className='memberMotion';
    canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');
    if(!ctx)return release();
    button.append(canvas);
    const fadeIn=140,playback=frames*1000/fps,fadeOut=200,end=fadeIn+playback+fadeOut;
    let start,last=-1;
    const present=now=>{
       start??=now;
       const time=now-start;
       if(!button.isConnected||time>=end)return release();
       const index=Math.min(frames-1,Math.floor(Math.max(0,time-fadeIn)*fps/1000));
       if(index!==last){
          ctx.clearRect(0,0,size,size);
          ctx.drawImage(sheet,index%columns*size,Math.floor(index/columns)*size,size,size,0,0,size,size);
          last=index;
       }
       canvas.style.opacity=Math.min(1,time/fadeIn,(end-time)/fadeOut);
       job=requestPaint(present);
    };
    document.addEventListener('visibilitychange',release);
    job=requestPaint(present);
 }catch{release()}
};
function road(full=false){
 return `<ol class="roadList">${milestones.slice(0,full?milestones.length:3).map(([version,title,info,dest,label],i)=>`<li>
 <div class="row wrap"><b>v${version}</b><span>${title}</span>${!i?'<small class="currentTag">当前</small>':''}</div>
 <p>${info}</p>
 ${full?act('devOpen',label+ic('ArrowUpRight',13),'link','data-go="'+dest+'"'):''}</li>`).join('')}</ol>`;
}
function commits(list){
 return list.map(c=>act('devCommit',`<span class="repoBullet">${ic('GitCommitHorizontal',19)}</span><span>
   <strong>${esc(subject(c))}</strong>
   <small class="row wrap">${stamp(c)}<span>·</span>${wording.files(c.files.length)}</small></span><code>${c.id.slice(0,7)}</code>${ic('ChevronRight',15)}`,
  'commitRow',`data-sha="${c.id}" aria-haspopup="dialog" title="查看提交 ${c.id.slice(0,7)}"`)).join('');
}
function realChanges(){
 const files=new Set(entries.filter(c=>!c.base).flatMap(c=>c.files.map(x=>x.file)));
 return files.size;
}
export function developers(){
 const labs=A.all.filter(q=>q.lab&&!q.imported).length;
 const summary=[['GraduationCap','基础课程',curriculum.lessons.length+' 课','learn'],
   ['BookOpen','理论题库',A.all.filter(q=>!q.lab&&!q.id.startsWith('u-')).length+' 条','theory'],
   ['CodeXml','编程题库',labs+' 题','code'],['Palette','预设主题',palettes.length+' 色','settings']];
 root.innerHTML=`<div class="scrollPage"><div class="devPage wide">
  <div class="devCrumb row">${ic('BookMarked',19)}${act('nav','C 语言复习','link','data-nav="home"')}<span>/</span><strong>开发者</strong><span class="repoTag">v${release}</span></div>
  <section class="devSection devPanel">
   <div class="row spread devBand"><h1 class="devSub">${ic('UsersRound',17)} 项目成员 <span>${members.length}</span></h1></div>
   <div class="peopleGrid">${members.map(member).join('')}</div>
  </section>
  <section class="devPanels">
   <article class="devPanel">
     <div class="row spread devBand"><h2 class="devSub">${tool('devRoad','GitBranch','查看版本路线','devSectionAction','aria-haspopup="dialog"')} 项目进度</h2>
       <code class="releaseStage">${ic(stage.icon,13)} ${stage.label}</code></div>
     <div class="projectNumbers">${summary.map(([icon,name,count,target])=>act('devOpen',`${ic('CircleCheck',15,'good')}<span>${name}</span><b>${count}</b>`,'projectLink',`data-go="${target}" title="打开${name}"`)).join('')}</div>
     <div id="roadPreview">${road()}</div>
     ${act('devRoad','全部版本'+ic('ArrowRight',14),'allCommits link','aria-haspopup="dialog"')}
   </article>
   <article class="devPanel">
     <div class="row spread devBand"><h2 class="devSub">${tool('devChanges','GitPullRequest','查看全部提交','devSectionAction','aria-haspopup="dialog"')} 提交记录 <span id="branchCount" aria-live="polite">${entries.length}</span></h2>
       ${picker()}</div>
     <div class="commits branchList">${rowList(5)}</div>
     ${act('devChanges','全部提交'+ic('ArrowRight',14),'allCommits link','aria-haspopup="dialog"')}
   </article>
  </section>
  <p class="devCopyright"><span class="holder">© 2026 ZhaoBan · C Study Workbench</span><span>${act('appAbout','关于软件','link')} · ${act('licenseInfo','Apache-2.0','link')} · 仅限自有软件。题库、课程、头像与第三方素材保留原有权利。</span></p>
 </div></div>`;
}
actions.devOpen=el=>{
 const dest=el.dataset.go;
 if(dest==='appAbout')return actions.appAbout();
 if(dest==='profile')return actions.account();
 if(dest==='manage')return actions.manageBanks();
 if(dest==='imports')return actions.importHelp();
 if(dest==='commits')return actions.devChanges();
 if(dest==='search'){close();return actions.search()}
 if(dest==='license'){close();return actions.licenseInfo()}
 if(['settings','about','display'].includes(dest)){
    actions.settings();
    if(dest==='settings')return;
    const box=dest==='about'?$('.settingsAbout'):$('.motionPrefs');
    if(dest==='about')box.open=true;
    box.scrollIntoView({block:'nearest'});return;
 }
 close();return A.route(dest);
};
actions.devRoad=()=>dialog('版本路线',road(true),'devDetails devRoad');
actions.devChanges=()=>dialog('代码变更',`<div class="branchLogHead">
 <div class="branchTotal"><bdi>${esc(branch)}</bdi> · ${entries.length} ${english?(entries.length===1?'commit':'commits'):'次提交'}
 ${entries.length?`<small>${realChanges()} 个文件有过调整</small>`:''}</div>
 ${picker()}</div>
 <div class="commits branchList">${rowList(entries.length)}</div>`,'devDetails devChanges');
actions.chooseBranch=el=>{
 const next=el.dataset.branch;
 if(!['main','test'].includes(next)||next===branch)return;
 branch=next;entries=catalog(branch);
 const panel=$('.devPanels',root),inLog=el.closest('.devChanges');
 if(panel){
   $('#branchCount',panel).textContent=entries.length;
   $('.branchList',panel).innerHTML=rowList(5);
   $('.branchPicker',panel).outerHTML=picker();
 }
 if(inLog)actions.devChanges();
 const owner=inLog||panel;
 owner?.querySelector('[data-branch="'+branch+'"]')?.focus({preventScroll:true});
};
const selected=el=>entries.find(c=>c.id===el.dataset.sha);
actions.devCommit=el=>{
 const c=selected(el);if(!c)return;
 const plus=c.files.reduce((a,b)=>a+b.plus,0),minus=c.files.reduce((a,b)=>a+b.minus,0);
 dialog('提交详情',`<h3>${esc(subject(c))}</h3><div class="row wrap commitInfo">${stamp(c)}
 <code>${c.id.slice(0,12)}</code>${tool('copyCommit','Copy','复制完整提交编号','',`data-sha="${c.id}"`)}</div>
 <div class="row spread diffTotals"><b>${wording.files(c.files.length)}</b><span class="row"><span class="good">+${plus}</span><span class="bad">−${minus}</span></span></div>
 <ul class="diffList">${c.files.map(f=>`<li>${ic('FileText',14)}<code>${esc(f.file)}</code><span class="good">+${f.plus}</span><span class="bad">−${f.minus}</span></li>`).join('')}</ul>
 ${act('devChanges',ic('ArrowLeft',15)+'全部提交','link backCommits')}`,'devDetails devDetail');
};
actions.copyCommit=el=>{const c=selected(el);if(c)return copyText(c.id)};

actions.licenseInfo=()=>dialog('软件许可',`<div class="licenseCopy"><h3>© 2026 ZhaoBan · C Study Workbench</h3><p>Apache-2.0</p><pre>${esc(__PROJECT_NOTICE__)}</pre></div>`,'listModal');

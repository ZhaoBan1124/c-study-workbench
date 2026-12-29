import {A,$,$$,act,ic,esc,actions,root,modal,api,close,dialog,empty,span,listTitle,badge,modeName,toast} from './ui.js';
import {english as en,label} from './locale.mjs';
import {sourceMatch,sourceText,allSources} from './collections.mjs';
import {curriculum,unitByKey} from '../engine/course-data.mjs';
import {matchScore,bestMatches,weeklyMarkup,sevenDays,searchPanel} from './study-tools.js';

const t=(zh,us)=>en?us:zh;
const destinations=[
 ['home','首页','Home','概览 dashboard overview','LayoutGrid'],
 ['learn','基础学习','Learn','入门 课程 教学 lessons basics','GraduationCap'],
 ['theory','理论练习','Theory','题库 理论题 practice quiz','BookOpen'],
 ['scratchpad','自由编程','Scratchpad','空白编程 自由编辑 运行 C scratchpad blank run C17 playground','Terminal'],
 ['code','编程练习','Coding','实验 编程题 代码编辑器 problems lab editor','CodeXml'],
 ['exam','模拟考试','Mock exams','考试 模考 组卷 历次考试 tests exams mock exam','ClipboardList'],
 ['wrong','错题本','Mistakes','错题集 错题 订正 mistakes review errors','BookX'],
 ['stars','收藏','Favorites','星标 收藏夹 favourites stars','Star'],
 ['records','学习记录','History','做题记录 历史提交 submissions','History'],
 ['stats','统计','Statistics','七天练习量 每日 统计 学习进度 week activity','ChartColumn'],
 ['developers','开发者','Contributors','关于 版本 开发团队 成员 team about','UsersRound'],
 ['settings','设置','Settings','配置 设置与数据 preferences','Settings'],
 ['settings','退出前确认','Confirm before exiting','关闭程序 不再询问 退出程序 窗口 Alt F4 quit app ask before closing','Power','#confirmAppExit'],
 ['settings','刷新率','Refresh rate','帧率 平滑滚动 fps smooth scrolling 帧数','Activity','#scrollHz'],
 ['settings','窗口分辨率','Window size','分辨率 resolution','Monitor','#displayMode'],
 ['settings','界面缩放','Zoom','缩放比例 zoom scale','Expand','#displayZoom'],
 ['settings','语言','Language','语言选择 简体中文 英文 english chinese','BookOpen','#language'],
 ['settings','主题色','Accent color','颜色 深色模式 夜间 浅色 明暗 主题 theme dark light','Palette','.appearanceTop'],
 ['settings','题目字号','Question font size','阅读 文字大小 text font size','AlignLeft','#font'],
 ['settings','代码字号','Editor font size','代码大小 编辑器字体 code font','Code','#edit'],
 ['settings','备份学习记录','Back up progress','数据备份 学习数据 database backup','DatabaseBackup','[data-act=saveDb]'],
 ['account','个人中心','Account','账号 个人账户 账户 修改密码 删除账号 删除账户 自动登录 profile password delete account','UserRound'],
 ['userGuide','使用教程','User guide','帮助 快捷键 快速上手 help shortcuts','CircleHelp'],
 ['wrap','自动换行','Word wrap','折行 编辑器 wrap lines','WrapText'],
 ['notebook','草稿本','Notebook','草稿 构思 我的构思 计划 笔记 notes plan draft','NotebookPen','#codePlan'],
 ['bookmarks','课程书签','Bookmarks','书签 已标记 只看书签 bookmark','Bookmark','[data-act=courseOnly]'],
 ['appAbout','关于软件','About','版本 版权 关于 软件信息 about version','Info'],
 ['backupWizard','备份与恢复','Backup and restore','迁移 数据导出 加密备份 恢复备份 还原 备份与恢复 backup restore export','DatabaseBackup'],
 ['quickTour','使用引导','Quick tour','新手 入门 向导 快速上手 tour onboarding','GraduationCap'],
 ['updateCheck','检查更新','Check for updates','版本 检查更新 update version','RefreshCw'],
 ['sendFeedback','意见反馈','Feedback','建议 问题 报错 GitHub Issues feedback','MessageSquareText'],
 ['releaseNotes','本版更新','What’s new','本版更新 更新内容 更新日志 改进 更新说明 changes changelog','ListChecks'],
 ['licenseInfo','软件许可','Software license','开源协议 版权 许可证 许可范围 license copyright apache 2.0','Info'],
 ['devRoad','版本路线','Release history','全部版本 版本历史 更新日志 releases changelog','GitBranch'],
 ['devChanges','全部提交','Commit history','提交记录 提交历史 代码变更 git commits changes','GitPullRequest'],
 ['manageBanks','题库管理','Manage libraries','管理题库 查看题库 删除题库 导入记录 我的题库 题库列表 manage libraries delete library question bank','FolderOpen'],
 ['importHelp','导入题库与 AI 提示词','Import questions & AI prompt','导入题库 自定义题库 导入个人补充题 AI提示词 提示词 文件转换 补充解析 题目解析 ai prompt import library explanation','FileUp','#copyImportPrompt'],
 ['grading','判分方式','Grading mode','统一判分 即时判分 批改 grade answers','CheckSquare','#grading']
];
const nameFor=([,cn,us])=>t(cn,us);
const labelFor=q=>[q.lab?t('编程','Coding'):t('理论','Theory'),q.title,q.stem,q.topic,q.no,q.task,label(q.group),q.source,label(q.type),q.original?.topic,q.original?.stem,q.original?.title,q.original?.task,...(q.options||[]),...(q.lab?allSources(q).map(s=>sourceText(s,en)):[])].join(' ');
const lessons=curriculum.lessons.map(u=>({u,words:[u.title,u.searchTerms,u.goal,u.task,u.body.flat().join(' '),u.example].join(' ')}));
function focusAt(selector){
 const item=selector&&$(selector);
 if(!item)return;
 item.scrollIntoView({block:'center',inline:'nearest'});
 if(item.matches('select,button,input,textarea'))item.focus({preventScroll:true});
 item.classList.add('findTarget');
 setTimeout(()=>item.classList.remove('findTarget'),1700);
}
export function installDesk(){
 actions.jumpCommand=async el=>{
   const [dest,,,,,anchor]=destinations[+el.dataset.link];close();
   if(dest==='scratchpad')return actions.scratchpad();
   if(['settings','userGuide','account','importHelp','manageBanks','licenseInfo','devRoad','devChanges','appAbout','backupWizard','quickTour','updateCheck','sendFeedback','releaseNotes'].includes(dest))await actions[dest]();
   else if(dest==='notebook'||dest==='wrap'){
     if(!$('#pTabs')){
       const lesson=A.view==='learn'?A.languageState?.():null;
       if(lesson&&A.byId.get(lesson.id)?.lab)await A.route('open',lesson.id,lesson.origin);
       else await A.route('code');
     }
     const tab=$('#pTabs [data-tab=notebook]');
     if(dest==='notebook'&&tab&&!$('#codePlan'))actions.sourceTab(tab);
   }else if(dest==='bookmarks'){
     if(!$('#courseFinder'))await A.route('learn');
     const book=$('[data-act=courseSide][data-side=book]');
     if(book&&book.getAttribute('aria-pressed')!=='true')actions.courseSide(book);
     const only=$('[data-act=courseOnly]');
     if(only&&only.getAttribute('aria-pressed')!=='true')actions.courseOnly();
   }else await A.route(dest==='grading'?'theory':dest);
   if(anchor||dest==='wrap')requestAnimationFrame(()=>requestAnimationFrame(()=>focusAt(anchor||'.wrapBtn')));
 };
 actions.jumpLesson=el=>{close();return A.route('learn',el.dataset.key)};
 actions.search=initial=>{
   if(A.locked){toast(t('模考中请先暂离或交卷。','Leave the exam or submit it first.'));return}
   const index=A.all.map(q=>({q,words:labelFor(q)}));
   searchPanel({modal,open:dialog,en,icon:ic,esc,inputId:'find',resultId:'searchResults',initial,limit:1000,collect:query=>{
     const matches=[];
     for(const [i,entry]of destinations.entries()){
       const rank=query.length?Math.max(matchScore(entry.slice(1,4).join(' '),query),matchScore(entry[1],query),matchScore(entry[2],query)):1;
       if(rank)matches.push({rank:rank+12,kind:'tools',action:'jumpCommand',icon:entry[4],label:nameFor(entry),data:{link:i}});
     }
     for(const {u,words}of lessons){
       const all=matchScore(words,query),direct=matchScore(u.title,query);
       if(all||direct)matches.push({rank:query.length?Math.max(direct+8,all):1,kind:'lesson',label:u.title,
         icon:'GraduationCap',action:'jumpLesson',detail:curriculum.chapters[u.group-1]?.[0],data:{key:u.key}});
     }
     for(const {q,words}of index){
       const origin=q.lab&&query.length?sourceMatch(q,query,en):null;
       const rank=matchScore(words,query);
       if(!rank&&!origin)continue;
       matches.push({rank:query.length?Math.max(rank,origin?86:0,matchScore(q.title||q.topic||'',query)+9):1,
          kind:q.lab?'code':'theory',icon:q.lab?'CodeXml':'BookOpen',label:listTitle(q),
          detail:[span(origin||q),q.topic].filter(Boolean).join(' · '),action:'openQ',data:{id:q.id,origin:origin?.lab||''}});
     }
     return query.length?bestMatches(matches,r=>r.rank).sort((a,b)=>b.rank-a.rank):matches;
   }});
 };
}
export function week(){
 const data=sevenDays();
 for(const d of data){
   const rec=A.progress.days.find(v=>v.day===d.key);
   d.c=rec?.programs||0;d.t=(rec?.n||0)-d.c;d.wins=rec?.pass||0;
   d.l=A.progress.courseDays?.find(v=>v.day===d.key)?.n||0;
 }
 return weeklyMarkup(data,en);
}
const hour=ts=>new Date(ts).toLocaleTimeString(en?'en-GB':'zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
actions.openStudyDay=async el=>{
 const day=el.dataset.day;
 const {rows,lessons:visits}=await api('activity',{day});
 if(!el.isConnected||modal.open)return;
 const courses=new Map();
 for(const item of visits){
   const hit=courses.get(item.lesson)||{ts:item.ts,kinds:[]};
   hit.kinds.push(({read:t('阅读','Reading'),example:t('运行示例','Example'),quiz:t('知识检查','Quiz'),work:t('练习','Exercise')})[item.kind]);
   courses.set(item.lesson,hit);
 }
 const total=rows.length,code=rows.filter(r=>A.byId.get(r.qid)?.lab).length;
 const list=rows.map(row=>{
   const q=A.byId.get(row.qid);
   if(!q)return [row.ts,''];
   return [row.ts,act('openDailyItem',`<small>${hour(row.ts)}</small><b>${esc(listTitle(q))}<small>${esc(modeName[row.mode])} · ${esc(span(q))} · ${esc(q.topic)}</small></b>${badge(row.verdict,false,!q.lab)}`,'','data-id="'+row.qid+'"')];
 });
 for(const [id,item] of courses){
   const u=unitByKey.get(id);if(!u)continue;
   list.push([item.ts,act('jumpLesson',`<small>${hour(item.ts)}</small><b>${esc(u.title)}<small>${item.kinds.join(' · ')}</small></b>${ic('BookOpen',16)}`,'','data-key="'+esc(id)+'"')]);
 }
 list.sort((a,b)=>b[0]-a[0]);
 dialog(day+' · '+t('学习明细','Study activity'),list.length?
  `<div class="fine">${t('理论','Theory')} ${total-code}　${t('编程','Coding')} ${code}　${t('课程','Lessons')} ${courses.size}　${t('答对或通过','Passed')} ${rows.filter(r=>r.ok).length} / ${total}</div><div class="activityRows">${list.map(x=>x[1]).join('')}</div>`:
  empty(t('这一天没有练习记录','No activity on this day'),t('换一个日期看看。','Choose a different day.'),'CalendarDays'),'listModal');
};
actions.openDailyItem=el=>{close();return A.route('open',el.dataset.id)};

// A route snapshot contains position only. The server owns the answers, notes and source.
const positions=new Map();
const selectors=['#learnScroll','#courseList','.qScroll','.railBody','#statement','.cm-scroller','#sheet','#consoleBody','.pList','.problemList','#stdin','#lessonPlan','#codePlan'];
const section=()=>A.view==='practice'?(A.code?'code':'theory'):A.view;
export function rememberSection(){
 const view=section();if(!['theory','code','learn'].includes(view)||A.locked)return;
 const state=A.languageState?.()||{view};
 const scroll=selectors.map(s=>{const el=$(s,root);return el?[s,el.scrollLeft,el.scrollTop]:null}).filter(Boolean);
 const expanded=$$('details',root).map(x=>x.open);
 const memo={...state,view,scroll,expandedDetails:expanded};
 if(view==='theory')memo.sessionKey=A.prefs.session?.ids?.[A.prefs.session.pos];
 if(view==='code')memo.id=A.prefs.editor?.id;
 positions.set(view,memo);
}
export function priorSection(view){
 const memo=positions.get(view);
 if(!memo)return;
 if(view==='code'&&memo.id!==A.prefs.editor?.id)return;
 if(view==='theory'&&memo.sessionKey!==A.prefs.session?.ids?.[A.prefs.session.pos])return;
 return memo;
}
export function restoreSection(memo){
 if(!memo?.scroll)return;
 const node=root.firstElementChild;
 if(node&&section()===memo.view)$$('details',root).forEach((x,i)=>{if(memo.expandedDetails?.[i]!=null)x.open=memo.expandedDetails[i]});
 const replay=()=>{
   if(!node?.isConnected||section()!==memo.view)return;
   for(const [sel,left,top] of memo.scroll){
     const el=$(sel,root);if(el){el.scrollLeft=left;el.scrollTop=top}
   }
 };
 replay();requestAnimationFrame(()=>requestAnimationFrame(replay));
}

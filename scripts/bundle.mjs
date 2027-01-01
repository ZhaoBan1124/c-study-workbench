import {build} from 'esbuild';
import {execFileSync} from "node:child_process";
import {existsSync,mkdirSync, readFileSync, writeFileSync, renameSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {unitByKey} from '../engine/course-data.mjs';
import {englishPlugin} from './localize.mjs';
import {englishCourse} from '../ui/en-workbook.mjs';
const folder='web/';
mkdirSync(folder,{recursive:true});
const put=(name,bytes)=>{
  const path=folder+name, temp=path+'.'+randomUUID();
  writeFileSync(temp,bytes,{flag:'wx'});renameSync(temp,path);
  if(!Buffer.from(bytes).equals(readFileSync(path)))throw Error('Write verification failed');
};
// Include only recognized public subjects. A local build must never add
// personal branch names, remotes, unreviewed messages, paths or author data.
const translations=new Map(Object.entries({
  "核对两种公开署名和同一 GitHub 隐私邮箱": "Verify both public names against the same GitHub no-reply identity",
  "同步 Windows 应用和安装程序的版本信息": "Align Windows application and installer versions",
  "完善离线资料的读取与显示": "Improve offline resource handling",
  "优化了一些内容": "Improve the interface",
  "完善中英文界面与离线使用检查": "Extend offline checks for both languages",
  "完善程序文件核验和构建检查": "Improve file and build verification",
  "更新 Windows 发布流程的版本核对": "Update Windows release version checks",
  "准备 C Study Workbench v3.0.2": "Prepare C Study Workbench v3.0.2",
  "加强本地判题、函数检查与模考计分": "Improve local grading, function checks and exam results",
  "补充中英文判题反馈与回归测试": "Add bilingual grading feedback and regression tests",
  "更新 Windows 安装与发布校验": "Update Windows packaging and release verification",
  "准备 C Study Workbench v3.0.1": "Prepare C Study Workbench v3.0.1",
  "更新 Windows 主程序和安装程序的正式版本信息": "Update Windows application and installer versions for the stable release",
  "首次使用正式便携版时保留原账号和学习记录": "Keep existing profiles and study records on the first stable portable launch",
  "更新中英文版本记录、退出提示和备份说明": "Update bilingual release notes, exit and backup guidance",
  "验证正式版界面、便携版升级和账号隔离": "Verify the stable interface, portable upgrades and account isolation",
  "核验正式版本、来源分支和两份校验清单": "Check the stable version, source branches and both manifests",
  "分离候选构建和正式签名，按核验值发布同一份安装包": "Separate validation from signing and publish the exact verified packages",
  "准备 C Study Workbench v3.0.0 正式版": "Prepare C Study Workbench v3.0.0 for release",
  "补充关闭窗口确认功能的中英文提交记录": "Add bilingual history entries for the exit confirmation",
  "统一处理关闭按钮和 Alt+F4，确认后再等待保存": "Handle the close button and Alt+F4 together and wait for saving after confirmation",
  "验证退出确认、取消、账号偏好和关闭前保存": "Test exit confirmation, cancellation, profile preferences and saving before close",
  "加入关闭程序前确认和按账号记住的设置开关": "Confirm before exiting the app and remember the choice per profile",
  "补充备份修复的双语提交说明": "Add localized summaries for the backup fix",
  "覆盖取消备份、重试、保存失败和过期回执": "Test backup cancellation, retry, storage errors and stale results",
  "修复取消备份误报失败，保留当前窗口的密码以便重试": "Treat a cancelled backup as a cancellation and keep the password for retry",
  "补全中英文界面测试的提交说明": "Document the bilingual interface test changes",
  "等待收藏页切换完成再核对空白提示": "Wait for Saved to finish loading before checking its empty state",
  "按最近一次有效作答恢复原章节，保留未提交的答案": "Restore the latest grade per question without replacing unfinished work",
  "区分章节进度和累计统计，修复错题提示和长标题": "Clarify practice and overall results, fix review guidance and wrap chapter titles",
  "验证订正、重启、批改、题库隔离和双语窄窗口显示": "Test corrections, restarts, batch grading, library isolation and narrow windows",
  "更新 Windows 应用和安装器的 RC 4 版本信息": "Update the Windows app and installer version for RC 4",
  "补充本轮修复的双语提交记录": "Localize the chapter and review fixes in the commit log",
  "准备 C Study Workbench v3.0.0-rc.4 本地测试": "Prepare C Study Workbench v3.0.0-rc.4 for local testing",
  "区分模考未答与答错，保留历史成绩和实际作答进度": "Separate unanswered exam items from mistakes and preserve earlier results",
  "显示每题权重和整卷换算，单独查看未答记录": "Show exam weights and score calculations with separate unanswered history",
  "回归验证模考计分、超时交卷与双语学习记录": "Test exam scoring, timeouts and bilingual history",
  "同步 Windows 桌面与安装器候选版本号": "Update Windows application and setup version metadata",
  "同步本次修复的中英文提交说明": "Localize the exam scoring revision history",
  "准备 C Study Workbench v3.0.0-rc.3 本地测试": "Prepare C Study Workbench v3.0.0-rc.3 for local testing",
  "补充安装目录和数据迁移的双语提交记录": "Localize installer and migration history",
  "调整安装按钮和账号数据范围说明": "Clarify installer controls and account data scope",
  "在 test 上手动签署和发布 RC 预发布包": "Sign and publish release candidates on request from test",
  "支持自选安装位置、目录预览和原目录更新": "Choose a parent folder, preview the destination and support in-place updates",
  "加入 433 道内置练习、配套课程与账号兼容": "Add 433 exercises, course materials and profile compatibility",
  "完善课程、编程构思和离线学习界面": "Connect course navigation, programming plans and offline study",
  "同步中英文教材、题意、提示与解析": "Provide bilingual lessons, problem statements, hints and explanations",
  "加入自由编程、题目笔记和两种题库导入格式": "Add a scratchpad, question notes and both import formats",
  "核对内置资料清单及离线安装文件": "Validate the fixed library and the offline installation files",
  "验证课程、账号升级和中文安装路径": "Check lessons, profile upgrades and localized installation paths",
  "准备 C Study Workbench v3.0.0-rc.2": "Prepare C Study Workbench v3.0.0-rc.2",
  "同步候选版桌面窗口、安装兼容和外部链接": "Update the candidate window, installer compatibility and external links",
  "加入账号加密备份、恢复校验和手动版本检查": "Add encrypted account backups, verified restore and manual update checks",
  "验证引导、账号恢复、更新和窗口行为": "Test onboarding, account recovery, updates and window behavior",
  "核对候选版源码与安装内容，不生成发布标签": "Check candidate sources and package files without publishing a tag",
  "完善双语引导、备份向导、关于页面及反馈入口": "Add a bilingual tour, backup wizard, About and feedback",
  "候选版只执行构建和测试，等待正式发布确认": "Run build and test checks only for release candidates",
  "准备 v3.0.0-rc.1 本机验收，更新中英文使用说明": "Prepare v3.0.0-rc.1 for local review and update bilingual documentation",
  "同步 2.9.6-Demo 窗口和安装信息": "Update Windows version information for 2.9.6-Demo",
  "区分登录页和各账号的偏好设置": "Separate sign-in and account preferences",
  "核验账号设置隔离及覆盖安装的保留选择": "Verify account preferences and data retention during upgrades",
  "补齐安装选项的双语记录及构建检查": "Update bilingual setup history and build checks",
  "更新前可选择保留全部账号和数据或输入文字确认清除": "Offer a choice to keep all profiles or confirm removal by typing",
  "发布 2.9.6-Demo，说明覆盖更新的个人数据选项": "Release 2.9.6-Demo with data retention options for upgrades",
  "同步 2.9.5-Demo 窗口和安装信息": "Update Windows version information for 2.9.5-Demo",
  "补齐开发者页版本标记的双语提交说明": "Add bilingual history entries for the release badge",
  "核验版本标记、双栏对齐与全部版本入口": "Verify the stage badge, card alignment and access to the full history",
  "精简项目进度标题并同步切换 main 与 test 提交记录": "Simplify the progress heading and sync main and test history views",
  "发布 2.9.5-Demo，说明版本标记与分支切换": "Release 2.9.5-Demo with a stage badge and branch picker",
  "同步 2.9.4-Demo 窗口和安装信息": "Update Windows and installer labels for 2.9.4-Demo",
  "保护未交卷的考试，核对当前试卷后再切换账号": "Protect pending exams and verify the current paper before switching profiles",
  "补充账号切换与考试保护的双语提交说明": "Add bilingual revision summaries for profile and exam behavior",
  "复验暂离、交卷、保存失败与切换账号": "Verify leaving, submitting, retrying saves and switching profiles",
  "统一账号操作限制、计时提醒与保存确认": "Unify profile actions, timer reminders and save confirmation",
  "发布 2.9.4-Demo，更新考试与账号操作说明": "Release 2.9.4-Demo with updated exam and profile guidance",
  "同步 2.9.3-Demo 窗口和安装信息": "Update the 2.9.3-Demo window and installer metadata",
  "记录独立题库及共享题目，按账号确认删除": "Track libraries and shared questions for per-profile removal",
  "补充题库管理和按钮改进的双语提交说明": "Add bilingual history entries for library controls and buttons",
  "核验题库管理、跨库保留和按钮状态": "Check library management, shared progress and button states",
  "加入双语题库管理和删除确认，统一操作按钮样式": "Add bilingual library management, confirm deletion and align action buttons",
  "发布 2.9.3-Demo，说明单库删除与进度保留规则": "Release 2.9.3-Demo with instructions for removing individual libraries and retaining progress",
  "同步 2.9.2-Demo 窗口和安装信息": "Update the window and setup version for 2.9.2-Demo",
  "分账号保存导入题库，迁移旧资料并支持可选解析": "Separate imported libraries by account, migrate older data and allow optional explanations",
  "补齐独立题库与解析功能的双语提交说明": "Localize revision summaries for private libraries and explanations",
  "验证账号隔离、旧版迁移、解析展示和两种提示词": "Test account isolation, migration, explanations and both AI prompt options",
  "导入窗口可勾选补充解析，缺失解析显示无": "Offer optional AI explanations and show None for missing explanations",
  "发布 2.9.2-Demo，更新独立题库与解析说明": "Release 2.9.2-Demo with updated library and explanation instructions",
  "发布 2.9.0-Demo，更新中英文使用说明与安装入口": "Release 2.9.0-Demo and update the bilingual guide and setup links",
  "优化全局搜索与右键菜单，支持账号删除和复制题库整理提示词": "Improve search and context menus, add account removal and copyable import prompts",
  "验证本机账号隔离、导入提示词、搜索窗口与打印内容": "Test profile isolation, import prompts, search resizing and printed output",
  "应用内展示面向学习者的更新说明": "Show release highlights for learners",
  "确认当前密码后删除本机账号和专属学习记录": "Verify the current password before removing an account and its study data",
  "用默认浏览器打开网页搜索并完善桌面窗口的双语提示": "Open web searches in the default browser and localize desktop messages",
  "测试设置延迟保存时的编辑焦点、撤销及账号隔离": "Test editor focus, undo and profile isolation during delayed saves",
  "修复切换补全后编辑焦点被抢回及页面切换时误操作的问题": "Keep editor focus while toggling completion or switching pages",
  "发布 2.8.3-Demo，完善中文搜索和功能定位": "Release 2.8.3-Demo with better Chinese search and navigation",
  "测试多音字、拼写容错与功能定位": "Test pinyin, spelling correction and command navigation",
  "同步 Demo 的 Windows 版本信息和安装程序": "Update Windows version details and the Demo installer",
  "优化多音字和拼音搜索，增加草稿本、换行与判分直达入口": "Improve pinyin search and add shortcuts for notes, word wrap and grading",
  "发布 2.8.2-Demo，修复中英文安装声明显示不全的问题": "Release 2.8.2-Demo with complete bilingual setup notices",
  "测试版本路线展开后是否包含全部版本": "Test that the expanded history contains all releases",
  "更新版本路线并补充安装许可说明": "Update the release history and installer license notices",
  "调整安装首页，完整显示项目署名、适用范围和版本": "Show credits, license scope and version in the setup window",
  "发布 2.8.1-Demo，改善短时卡顿后的滚动体验": "Release 2.8.1-Demo with smoother scrolling after short stalls",
  "补充帧率波动、菜单和版本路线测试": "Test uneven frame rates, menus and release history",
  "更新 Windows 窗口和安装程序的 Demo 版本信息": "Update the Demo version in Windows and setup",
  "修复帧率波动，减少不符合题意的补全提示": "Stabilize frame timing and reduce irrelevant completion hints",
  "发布 2.8.0-Demo，加入混合模考与学习辅助": "Release 2.8.0-Demo with mixed exams and study tools",
  "核对组件许可、文件清单与离线构建": "Check component licenses, file inventories and offline builds",
  "更新桌面窗口和安装许可声明": "Update the desktop window and installer notices",
  "增加混合考试、重启恢复和编辑器交互测试": "Test mixed exams, restart recovery and editor interactions",
  "更新双语界面、编程笔记、提示与全局搜索": "Improve the bilingual workspace, coding notes, hints and global search",
  "支持混合试卷统一判分和按日学习记录": "Grade mixed exams on submission and track daily activity",
  "Release C Study Workbench v2.7.4-Demo with editor shortcuts": "发布带编辑快捷键的 2.7.4-Demo",
  "Route editing shortcuts only while an editor has focus": "编辑器获得焦点时才启用快捷键",
  "Check shortcut scope, undo, input methods and native focus changes": "验证快捷键作用范围、撤销和输入法",
  "Validate the shortcut module in the public source inventory": "核对公开源码中的快捷键模块",
  "Add local find, replace, line navigation and code editing commands": "加入本地查找、替换、行定位及代码编辑命令",
  "Write and verify identical LF checksum lines on Windows and Linux": "统一 Windows 与 Linux 校验清单的换行",
  "Resolve Windows short folder names before checking staged setup files": "核验安装文件前规范化 Windows 短路径",
  "Exercise offline setup in Windows temporary folders with short names": "验证短路径临时目录中的离线安装",
  "Build, sign and attest v2.7.3-Demo from test": "从 test 构建并签署 2.7.3-Demo，生成来源证明",
  "Test editing, local practice, grading, Windows setup and recovery": "测试编辑、练习、判题、安装和恢复",
  "Verify source history, runtime pins and the installer inventory": "核验源码历史、运行库版本和安装清单",
  "Build the Windows host and offline installer with repair support": "构建 Windows 窗口与支持修复的离线安装包",
  "Build the bilingual study workspace and independent undo histories": "构建双语学习工作区与独立撤销记录",
  "Add local profiles, library imports and the isolated C17 engine": "加入本机账号、题库导入和 C17 运行环境",
  "Document the offline Demo and lock its dependencies": "编写离线版说明并锁定依赖版本",
  "Initialize the Demo review branch with LF source files": "初始化 Demo 审核分支并统一源码换行",
  "安装时可选桌面快捷方式，修复时保留选择": "Make desktop shortcuts optional and remember the choice during repairs",
  "按公开仓库记录生成双语提交摘要": "Create bilingual summaries from the public commit history",
  "恢复项目进度和提交记录，仅在选中文字时显示网页搜索": "Restore project progress and commits and show web search only for selected text",
  "验证选区菜单、提交详情和双语版本路线": "Test selection menus, commit details and the bilingual release history",
  "发布 2.9.1-Demo，更新安装选项与使用说明": "Release 2.9.1-Demo with updated setup options and instructions"
}));
function publicChanges(){
  const byBranch={main:[],test:[]};
  if(!existsSync('.git'))return byBranch;
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',windowsHide:true});
  if(!git('rev-list','HEAD').split('\n').includes('b31058576226b58113908d904a0888c656992ab9'))return byBranch;
  const paths=new Set(git('ls-files','-z').split('\0').filter(Boolean));
  const refs=new Set(git('for-each-ref','--format=%(refname)','refs/heads','refs/remotes/origin').trim().split('\n'));
  const current=git('branch','--show-current').trim();
  for(const name of ['main','test']){
    // Freeze the stable timeline at the reviewed tree. The test tab retains
    // the snapshot prior to this maintenance release, independent of subsequent branch moves.
    const cutoff='f645045adc94398ae0d21e8870c0aeb2d9408aa2';
    const stable=settings.version==='3.0.2'&&git('rev-list','HEAD').split('\n').includes(cutoff);
    const ref=stable?(name==='main'?'HEAD':cutoff):
      current===name||!current&&process.env.GITHUB_REF==='refs/heads/'+name?'HEAD':
      ['refs/heads/'+name,'refs/remotes/origin/'+name].find(x=>refs.has(x));
    // A branch absent from this public checkout has no bundled entries.
    if(!ref)continue;
    const entries=byBranch[name];
    for(const line of git('log','--no-merges','--format=%H%x09%aI%x09%s',ref).trimEnd().split('\n')){
      const [hash,stamp,title]=line.split('\t');
      if(!translations.has(title))continue;
      if(!/^[0-9a-f]{40}$/.test(hash)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(stamp))throw Error('Invalid revision data.');
      const files=git('diff-tree','--root','--no-renames','--no-commit-id','-r','--numstat','-z',hash)
        .split('\0').filter(Boolean).map(item=>{
           const [added,removed,file]=item.split('\t');
           if(!paths.has(file)||!/^[A-Za-z0-9._/-]+$/.test(file)||file.includes('..'))throw Error('Unexpected project path.');
           return {file,added:Number(added)||0,removed:Number(removed)||0};
        });
      const pair=translations.get(title),zh=/\p{Script=Han}/u.test(title);
      entries.push({hash,stamp,files,en:zh?pair:title,zh:zh?title:pair});
    }
  }
  return byBranch;
}
const settings=JSON.parse(readFileSync('package.json','utf8'));
const labels=JSON.parse(readFileSync('ui/en-labels.json','utf8'));
const en=englishCourse();
for(const lesson of en.curriculum.lessons){
  const original=unitByKey.get(lesson.key);
  lesson.searchTerms=[original.title,original.goal,original.task,original.body.map(row=>row[0]).join(' ')].join(' ');
}
const fromMap=(key,map)=>'export const '+key+'=new Map('+JSON.stringify([...map])+');';
const language=englishPlugin({
  'locale.mjs':"export * from './en-locale.mjs';",
  'course-data.mjs':'export const curriculum='+JSON.stringify(en.curriculum)+';export const unitByKey=new Map(curriculum.lessons.map(u=>[u.key,u]));',
  'trace-data.mjs':fromMap('traceData',en.traceData),
  'lessons.mjs':fromMap('lessons',en.lessons),
  'course-paths.mjs':fromMap('plans',en.plans)
},labels);
function sourceEntries(){
  const rows=Object.create(null);
  for(const file of ['theory','problems']){
    const text=readFileSync('engine/'+file+'.json','utf8'),bank=JSON.parse(text);
    const lines=text.split(/\r?\n/),starts=[];
    lines.forEach((l,i)=>{if(l==='  {')starts.push(i)});
    if(starts.length!==bank.length)throw Error('Review the library line index.');
    bank.forEach((q,i)=>{
      const start=starts[i],end=starts[i+1]??lines.length;
      if(!lines.slice(start,end).includes('    "id": '+JSON.stringify(q.id)+','))throw Error('Invalid library ID locator');
      const entry=rows[q.id]=[file,start+1];
      if(q.testSources?.length){
        entry.push({});
        for(const t of q.testSources){
          const j=lines.slice(start,end).findIndex(l=>l.trim()==='"lab": '+t.lab+',');
          if(j<0)throw Error('Missing exercise group locator');
          entry[2][t.lab]=start+j+1;
        }
      }
    });
  }
  return rows;
}
const define={__SOURCE_LINES__:JSON.stringify(sourceEntries()),__STUDY_VERSION__:JSON.stringify(settings.version),__REVIEW_LOG__:JSON.stringify(publicChanges()),
 __PROJECT_NOTICE__:JSON.stringify(['LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','CONTENT_NOTICE.md'].map(name=>readFileSync(name,'utf8')).join('\n\n'))};
const base={define,entryPoints:['ui/main.js'],bundle:true,platform:'browser',format:'iife',target:'edge110',
 treeShaking:true,minify:true,legalComments:'inline',charset:'utf8',sourcemap:false,write:false,metafile:true};
const result=await build(base);
const translated=await build({...base,plugins:[language]});
put('app.js',result.outputFiles[0].contents);
put('english.js',translated.outputFiles[0].contents);
const html=readFileSync('ui/index.html','utf8');
put('index.html',html);
put('english.html',html.replace('lang="zh-CN"','lang="en"').replace('C 语言复习','C Study Workbench')
 .replace('正在读取本地题库…','Loading your offline library…').replace('src="app.js"','src="english.js"'));
put('style.css',['style','learn','navigation','locale','release-tools','workbench'].map(n=>readFileSync('ui/'+n+'.css','utf8')).join('\n'));
put('mark.svg',readFileSync('ui/mark.svg'));
for(const asset of ['member-a.jpg','member-b.png','member-card.png','member-frames.png']){
  put(asset,readFileSync('ui/'+asset));
}
put('mono.woff2',readFileSync('node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'));
const libraries=new Set(['node_modules/@fontsource-variable/jetbrains-mono']);
for(const k of new Set([...Object.keys(result.metafile.inputs),...Object.keys(translated.metafile.inputs)])){
  if(['engine/course-data.mjs','engine/exam-pool.mjs'].includes(k)||k.startsWith('ui/')||k==='<define:__SOURCE_LINES__>'||k==='<define:__REVIEW_LOG__>'||k==='<define:__STUDY_VERSION__>')continue;
  if(!k.startsWith('node_modules/'))throw Error('Unexpected module');
  const pieces=k.split('/');
  libraries.add(pieces.slice(0,pieces[1].startsWith('@')?3:2).join('/'));
}
if(libraries.size<8)throw Error('Incomplete application bundle');
const licenseFiles=['LICENSE','LICENSE.md','LICENSE.txt','License','LICENCE','LICENSE-MIT'];
const notices=[];
for(const dir of [...libraries].sort()){
  const info=JSON.parse(readFileSync(dir+'/package.json','utf8'));
  let content='';
  for(const name of licenseFiles){
    try{content=readFileSync(dir+'/'+name,'utf8');break}catch{}
  }
  if(!content)throw Error('No license for '+info.name);
  notices.push(info.name+' '+info.version+'\n'+content);
}
put('NOTICES.txt',notices.join('\n\n')+'\n');
console.log('Built the offline UI and collected notices for '+libraries.size+' dependencies.');

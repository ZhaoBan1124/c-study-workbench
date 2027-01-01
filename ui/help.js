import {A,$,$$,ic,esc,act,tool,actions,dialog,modal,close} from './ui.js';

import {shortcutGuide} from './shortcuts.js';
import {userGuide} from './locale.mjs';
const guides=userGuide||[
 {key:'start',label:'第一次使用',icon:'LayoutGrid',title:'从第一道练习开始',intro:'理论练习和编程练习共用一个本地账号。可以按课程学习，也可以直接练题。',go:'learn',goText:'开始基础学习',
 steps:[
  ['选择学习入口','第一次接触 C，打开“基础学习”，从第 1 章开始。准备期末复习，可以直接选择理论练习或编程练习。'],
  ['搜索页面或内容','按 Ctrl+K，输入“设置”“错题集”或题名，也可以输入拼音，如 sushu。选择功能、课程、理论或编程来缩小范围。右上角可以放大或还原。用方向键选择，按 Enter 打开。'],
  ['使用右键菜单','右键点编辑区可保存全部。选中文字可复制、在应用中搜索，或选择“网页搜索”让默认浏览器用必应查找。没有选中文字时不显示“网页搜索”。请勿选择私人内容。'],
  ['打印和刷新','选中文字后打印，只打印选中的部分。未选择时打印当前内容。右键点空白处可刷新当前页面。考试中请先暂离或交卷，再打开搜索。'],
  ['查看进度','首页显示今天的答题情况，学习记录保存历次作答。教程的进度单独显示在课程目录上方。']
 ],tip:'编译、判题和查阅讲义都能在本机完成。应用不会向课程网站提交你的答案。'},
 {key:'learn',label:'基础学习',icon:'GraduationCap',title:'边读边试，学会自己构思',intro:'每课分成讲解与示例、独立练习、对应练习三个部分。',go:'learn',goText:'进入基础学习',
 steps:[
  ['先猜再运行','先看示例输入，猜输出，再点“运行示例”。可以改写代码或输入，右上角的恢复按钮能还原原始示例。'],
  ['理解手算推演','点“手算推演”打开代码对照窗口。选数字或按左右方向键，查看高亮行和变量变化。推演一直使用原始示例，你的修改会留在编辑器里。'],
  ['独立完成一课','先回答知识检查，再从空白写出独立练习。两项均通过，目录就会记为完成。笔记和书签按账号保存。'],
  ['练习原题','打开“对应练习”或“实验与测试”。可以把解题步骤排好，再去编程练习自己写。也能在编程题里点“跳转到学习”回看。']
 ],tip:'想并排阅读，可以从程序目录单独打开“基础学习讲义.html”。'},
 {key:'theory',label:'理论练习',icon:'BookOpen',title:'选择范围，检查自己的理解',intro:'可以按题集和题型练习，支持顺序与随机两种方式。',go:'theory',goText:'去练理论题',
 steps:[
  ['决定本轮范围','在左侧选择题集，再选题型。点上方的列表图标可以查看本轮题目，筛选未答、答错或已收藏的题。'],
  ['选择判分方式','即时判分会在点选单选题或判断题后显示结果。多选和填空答完后再确认。选统一判分可以先跳题、改答案，最后一起批改已完成的作答。'],
  ['订正和复习','点“重做本题”重新作答。点“重新练习”会重开一轮，原来的答题记录仍保留。']
 ],tip:'在日常练习中直接查看解析不计分。标记为讨论题的题目也不计入正确率。'},
 {key:'code',label:'编程与判题',icon:'CodeXml',title:'写代码，先测试再判题',intro:'先看题目类型。编程题需要完整程序，函数题只写规定的函数，系统会配好裁判。',go:'code',goText:'去练编程题',
 steps:[
  ['按作业查看','编程目录分为“实验”和“测试”。测试中标有实验编号的题目只收录一次，可从“同题来源”切换原编号。不同入口共用代码、历史和进度。'],
  ['从空白或模板开始','选择一道题后可以直接输入。点“初始模板”可插入框架，已有内容时会要求确认。'],
  ['撤销和重做','在当前代码区或输入框按 Ctrl+Z 撤销，按 Ctrl+Y 或 Ctrl+Shift+Z 重做。代码、测试输入和笔记分开记录。最近的编辑步骤仅在本次学习期间保留。'],
  ['识别下一步','提示会检查函数分工、尚未写完的代码和已做的步骤。可以先写输出，再补输入。若已有测试结果，先看首个不符的用例。'],
  ['保存构思','在历史右侧打开草稿本。这里和基础学习里的同一道题共用构思。保存按钮或 Ctrl+S 会保存当前编辑区。折行箭头可以切换自动换行。'],
  ['补全和增强','按顺序切换补全、增强和关闭。Enter 接受补全，Tab 在增强模式下插入函数用法。'],
  ['在本机测试','样例或固定测试只检查当前输出。点“本地判题”才会检查所有测试点并更新通过进度。'],
  ['理解隐藏测试','输入题会用更多数据检查边界。无输入计算题会在副本中替换题给数，代码和草稿保持原样。仅要求输出文字或图案的题可直接打印。'],
  ['回到上一次尝试','打开“历史”查看提交时的代码与结果。改写后若提示结果过期，请再次运行。']
 ],tip:'编辑器与测试区之间的分隔条可以拖动，双击会还原分栏。'},
 {key:'keys',label:'编辑快捷键',icon:'Keyboard',title:'在当前编辑区使用快捷键',intro:'先点击要编辑的代码、测试输入或笔记。快捷键只影响当前区域，切换到其他应用后不会触发。',go:'code',goText:'去练编程题',
 steps:[],tip:'查找支持相近拼写。替换只对精确匹配生效，Aa 可切换大小写匹配。按 Esc 返回后，用 Ctrl+Z 一次撤销整批替换。'},
 {key:'results',label:'读懂评测结果',icon:'SquareTerminal',title:'根据评测结果排查问题',intro:'每次只检查一处，先用最短的输入复现问题，再改代码。',go:'records',goText:'查看学习记录',
 steps:[
  ['AC · 答案正确','当前程序通过本地测试。还应自行核对题目是否规定了某种算法或函数。'],
  ['WA · 答案错误','公开样例可对比输出，用眼睛图标查看空白。隐藏测试只显示结果和提示，可用自定义输入复查。'],
  ['CE · 编译错误','看第一条诊断，点“定位行号”，检查指示行以及上一行的分号、引号、括号与变量类型。'],
  ['RE · 运行错误','用小数据检查数组边界、除数、指针和返回状态。不要在程序里访问本机文件。'],
  ['TLE · 运行超时','检查循环变量是否更新，递归是否走近出口。先在自定义输入里缩小规模，再检查运算次数。']
 ],tip:'样例、个人自测和本地补充数据有不同来源。通过本地测试不代表已在 PTA 上通过。'},
 {key:'exam',label:'模拟考试',icon:'ClipboardList',title:'组卷、暂离与复盘',intro:'先选题目范围和题型，再确定数量和时间。交卷后统一查看答案。',go:'exam',goText:'打开模拟考试',
 steps:[
  ['新建考试','理论和编程可单选或混合。分别勾选题集与题型，输入各自数量。系统会去重，题量不足时按可用数量组卷。讨论题不参加。'],
  ['标记与暂离','点“标记此题”便于复查。左上角可暂离考试，返回后点“继续考试”恢复原作答。暂离、关窗和切换账号期间计时仍会继续。'],
  ['统一交卷','每题等权，交卷或到时按答对题数 ÷ 总题数 × 100 判分，最后保留一位小数。编程题须通过全部本地测试，作答与平时的草稿分开。未答不得分，在学习记录中选“模考未答”可查看，不计入已练或错题。']
 ],tip:'考试中的帮助页不暂停计时。关闭帮助页即可回到原题。'},
 {key:'records',label:'记录与收藏',icon:'History',title:'找到下一道该复习的题',intro:'错题本、收藏、学习记录和统计从不同角度整理你的练习。',go:'wrong',goText:'查看错题本',
 steps:[
  ['选择需要订正的题','错题本只列理论题。订正后回到原章节，已判分的题会显示最近一次作答。统计页累计每次计分作答，包括重做。要比较历次答案和代码，可打开学习记录。'],
  ['查看每天的进度','在统计页点近七天的任意圆环，查看当天读过的课、做过的题和判分结果。'],
  ['留待以后再看','题目旁的星标用于收藏，课程标题旁的书签用于保存想重读的课。再次点击可取消。'],
  ['重置单项进度','在课程标题旁点“重置为未完成”，或在题目标题旁点“重置为未做”。小窗口里找回转箭头。重置只影响当前账号的这一项，保留笔记、草稿、收藏和历史记录。模考中可以清空本题作答，计时仍继续。'],
  ['比较前后两次作答','在学习记录中按类型筛选，打开详情，选择“回看原题”。查看历史作答会保留当前练习。点“练习本题”才开始新一轮。编程样例和自定义运行也会留档。']
 ],tip:'在统计页点近七天中的任一天，可以查看当天学过的课程和计分练习。'},
 {key:'settings',label:'显示与外观',icon:'Palette',title:'调到适合长时间阅读的界面',intro:'点右上角齿轮，可以调整外观、语言、阅读字号、窗口大小和滚动。',go:'settings',goText:'打开设置',
 steps:[
  ['选择预设主题','先定浅色、深色或跟随系统，再点喜欢的色块。更改立即预览并自动保存。“恢复默认色”只还原颜色。'],
  ['调整窗口与编辑器','可选自动适配、最大化、常用窗口尺寸或自定义大小。题目和代码的字号分别设置。窗口太小时会自动布局。'],
  ['切换刷新率','选好档位和平滑滚动开关后，点“应用设置”。“当前生效”显示应用内动画和滚动的帧率上限。选“自动跟随”可跟随屏幕，最高 320 Hz。关闭前如仍有改动，你可以选择保存、不保存或取消退出。'],
  ['使用全屏','右上角的四角图标切换整个应用的全屏。编辑器上的展开图标只放大写代码的区域。']
 ],tip:'如果侧栏收起来了，点题目左上角的侧栏按钮或学习页的“目录”。'},
 {key:'account',label:'账号与备份',icon:'UserRound',title:'在同一台电脑分开学习记录',intro:'点右上角的个人中心图标，可以切换或删除本机账号、修改密码和管理自动登录。',go:'account',goText:'打开个人中心',
 steps:[
  ['关闭程序','点窗口的 × 或按 Alt+F4，会先询问是否退出。勾选“不再询问”并确认退出后，可在设置中重新开启“退出前确认”。关闭程序不会取消自动登录。'],
  ['使用独立账号','各账号的草稿、作答、收藏、课程进度和外观分别保存。共用电脑时建议关闭自动登录。'],
  ['备份个人学习数据','从“设置 → 备份与恢复”导出加密文件。恢复时请核对来源和目标账号，原有进度会被替换。账号内的“生成副本”仍可使用。程序安装包不含学习记录。'],
  ['更新和反馈','点“设置 → 关于软件”可手动检查更新、查看更新日志或打开反馈页。异常退出后，可以继续上次已保存的学习。'],
  ['整理自己的题目','在设置中打开“导入个人补充题”。复制提示词前可勾选“缺少解析时让 AI 补充”。导入后已有解析会保留，没有解析则显示“无”。每个账号单独保存题库。'],
  ['管理导入题库','在“题库管理”中，点题库名查看内容。核对题库名称、编号和删除数量后再确认。只在这份题库中的题目及相关练习记录会一并删除。共用题目和其他账号的数据不受影响。'],
  ['暂离与切换账号','答题时，先暂离考试或交卷。暂离后可以退出或切换账号，计时仍会继续。请在截止前重新登录原账号继续答题。未交卷时不能删除账号。运行、交卷或评测期间，请先等待操作完成。保存失败时，先保留窗口并重试。'],
  ['删除账号','在个人中心点“删除账号”，核对账号名并输入当前密码，点“永久删除账号”后无法恢复。进度、考试、收藏、笔记、草稿、个人导入和账号内的备份都会一并删除。要保留的副本请先另存到其他位置。'],
  ['换电脑继续学习','先关闭两边的程序，另行备份两边的“学习数据”文件夹。只向没有需要保留记录的新目录复制整份学习数据，之后重新登录。']
 ],tip:'本地账号与 PTA 账号没有关联。换电脑安装时可以直接使用离线安装程序。'}
];
const current=()=>A.locked?'exam':A.view==='practice'?(A.code?'code':'theory'):({wrong:'records',stars:'records',stats:'records'})[A.view]||A.view;
const find=key=>guides.find(g=>g.key===key)||guides[0];
const guideButton=g=>act('guideTopic',ic(g.icon,16)+'<span>'+g.label+'</span>','guideTopic','data-topic="'+g.key+'" aria-controls="guideArticle"');
function topic(g){
 const article=$('#guideArticle');if(!article)return;
 for(const button of $$('.guideTopic',modal)){const current=button.dataset.topic===g.key;button.classList.toggle('active',current);button.setAttribute('aria-pressed',String(current))}
 article.innerHTML=`<h3>${esc(g.title)}</h3><p class="guideIntro">${esc(g.intro)}</p>
  ${g.key==='keys'?shortcutGuide():`<ol class="guideSteps">${g.steps.map(([label,body])=>`<li><h4>${esc(label)}</h4><p>${esc(body)}</p></li>`).join('')}</ol>`}
  <p class="guideNote">${ic('Lightbulb',17)}<span>${esc(g.tip)}</span></p>
  <div class="row spread wrap guideLinks">${act('close',ic('ArrowLeft',15)+'返回原页面','link')}
  ${!A.locked&&g.go!==current()?act('guideGo',g.goText+ic('ArrowUpRight',15),'btn primary small','data-dest="'+g.go+'"'):''}</div>`;
 article.scrollTop=0;
 if(matchMedia('(max-width:650px)').matches){const b=$('.guideTopic.active',modal);b?.scrollIntoView({block:'nearest',inline:'nearest'})}
}
actions.userGuide=()=>{
 dialog('使用教程',`<div class="guideLayout"><div class="guideTopics" role="group" aria-label="使用教程目录">
 ${guides.map(guideButton).join('')}</div><section id="guideArticle" class="scrollPage" tabindex="0" aria-live="polite"></section></div>`,'guideModal');
 const exit=$('.modalHead [data-act=close]',modal);
 exit.insertAdjacentHTML('beforebegin',tool('guideResize','Maximize2','放大教程','guideResize','aria-pressed="false"'));
 topic(find(current()));
};
actions.guideResize=el=>{
 const big=modal.classList.toggle('guideLarge');
 el.setAttribute('aria-pressed',String(big));
 el.title=big?'还原教程大小':'放大教程';
 el.setAttribute('aria-label',el.title);
 el.innerHTML=ic(big?'Minimize2':'Maximize2',18);
};
actions.guideTopic=el=>topic(find(el.dataset.topic));
actions.guideGo=el=>{
 if(A.locked)return;
 const dest=el.dataset.dest;
 if(dest==='settings'||dest==='account')return actions[dest]();
 close();return A.route(dest);
};
export const guideTool=()=>tool('userGuide','CircleHelp','使用教程','userGuideBtn','id="guideTool" aria-haspopup="dialog"');

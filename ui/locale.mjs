// Raw keys remain stable in both locales. The English build supplies its own display functions.
export const english=false;
export const label=value=>value;
export const localBank=bank=>bank;
export const serviceText=message=>message;
export const localReply=reply=>reply;
export const languageOptions=[['zh-CN','简体中文'],['en','English']];

// Runtime phrases get whole values. Each edition owns the order and grammar of the complete sentence.
export const userGuide=null;
export const wording={
 runAll:'本地判题', limits:'本地判题',
 search:(n,filtered)=>filtered?'找到 '+n+' 道题':'全部题目 · '+n,
 today:(who,n,k)=>`${who}　·　今日完成 ${n} 次练习　·　${k} 次答对或通过`,
 attempts:(n,k,code)=>`累计 ${n} 次 · ${code?'通过':'答对'} ${k} 次`,
 practiceBasis:(k,n)=>`按题统计 · 最近答对 ${k} / ${n} 题`,
 recent:code=>code?'最近一次通过':'最近一次答对',
 overall:code=>code?'累计通过率':'累计答对率',
 questions:n=>n+' 题',
 personalSets:n=>n+' 个题集 · 含个人补充题',
 remaining:n=>'剩余 '+n+' 题',
 points:n=>n+' 分',
 files:n=>n+' 个文件',
 elapsed:(started,time)=>`${started}　·　用时 ${time}`,
 examRule:n=>`每题等权，满分 100 分。得分为答对题数 ÷ ${n} × 100，最后保留一位小数。`,
 examHistory:(right,total,skips)=>`答对 ${right}/${total} 题 · 未答 ${skips} 题`,
 examSize:(available,taken)=>`可抽取 ${available} 题 · 本次 ${taken} 题`,
 examLength:(count,minutes)=>`本次 ${count} 题 · ${minutes} 分钟`,
 resume:(total,answered,end)=>`共 ${total} 题，已保存 ${answered} 份答案。计时将在 ${end} 结束。`,
 submit:(count,total,flags)=>`已答 ${count} / ${total} 题，标记 ${flags} 题。`+(count<total?`剩余 ${total-count} 题未答，得 0 分，不计入已练或错题。`:'')+'交卷后统一判分，确定交卷吗？',
 imported:(n,k,u=0)=>`新增 ${n} 题，跳过重复 ${k} 题。`+(u?`已补充 ${u} 道题的解析。`:''),
 history:n=>`共 ${n} 条记录`,
 cases:(a,b)=>`${a} 组页面样例 · ${b} 组本地测试`,
 checks:n=>`教程自测 · ${n} 组`,
 verified:n=>`本地编写 · 通过本题的 ${n} 组本地验证。代码与测试仅用于复习。`,
 passed:n=>`当前版本通过 ${n} 组测试。`,
 passedRatio:(n,total)=>`通过 ${n} / ${total} 组`,
 result:(mode,k,n)=>mode==='custom'?'自定义运行':(mode==='sample'?'样例 / 固定测试':'本地判题')+`　通过 ${k} / ${n}`,
 exampleLine:(source,lines)=>`示例第 ${source} 行`,
 previousReport:(n,k)=>`${n} / ${k} 个测试`,
 params:(name,expected,actual)=>`${name} 需要 ${expected} 个参数，目前填写了 ${actual} 个。每个形参都需要独立声明类型。`,
 expectedArgs:(n,k)=>`格式串需要 ${n} 个额外实参，现在有 ${k} 个。`,
 detected:(n,k)=>`检测到 ${n} / ${k} 个指定函数。`,
 functionList:(fn,missing=false)=>missing?'还没有识别到 '+fn.join('、')+' 的完整定义。对照接口检查名字和参数，声明末尾的分号要改为函数体。':'裁判会负责调用 '+fn.join(' 和 ')+'，只需实现函数。'
};

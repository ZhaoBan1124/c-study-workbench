import {chromium} from 'playwright-core';
import {readFileSync,mkdtempSync,existsSync,mkdirSync,rmSync,realpathSync} from 'node:fs';
import {join,basename,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {library} from './fixtures.mjs';
const {start}=await import(pathToFileURL(resolve(process.env.CW_IMAGE||'.','engine/server.mjs')));
const shots=process.argv.includes('--images');
const exe=[process.env.CW_RENDERER,join(process.env['ProgramFiles(x86)']||'','Microsoft','Edge','Application','msedge.exe'),join(process.env.ProgramFiles||'','Microsoft','Edge','Application','msedge.exe'),join(process.env.ProgramFiles||'','Google','Chrome','Application','chrome.exe')].find(f=>f&&existsSync(f));
const browser=await chromium.launch({executablePath:exe,chromiumSandbox:true,args:['--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync']});
if(shots)mkdirSync('test-output',{recursive:true});
const root=mkdtempSync(join(tmpdir(),'cw-proof-'));
const previous=process.env.LOCALAPPDATA;process.env.LOCALAPPDATA=join(root,'local');
async function run(lang){
 const page=await browser.newPage({viewport:{width:1536,height:890},serviceWorkers:'block'});
 page.setDefaultTimeout(9500);
 const app=await start(join(root,lang));
 const issues=[];
 const shot=async name=>{if(shots)await page.screenshot({path:join('test-output',lang+'-'+name+'.png'),animations:'disabled'})};
 const item=s=>page.locator(s).first(),act=n=>item('[data-act="'+n+'"]').click();
 const nav=target=>item('nav [data-nav="'+target+'"]').click();
 const wait=s=>item(s).waitFor({state:'visible'});
 const close=()=>item('#modal .modalHead [data-act="close"]').click();
 const b=page.locator('.devPanels .branchPicker button');
 let stage='startup';
 try{
  await page.route('**/*',r=>{if(r.request().url().startsWith(app.url))return r.continue();issues.push('External request');return r.abort()});
  page.on('pageerror',e=>issues.push(e.message));
  await page.goto(app.url);
  await wait('html[lang="en"] #automatic');
  if(lang!=='en'){await page.selectOption('#loginLanguage','zh-CN');await wait('html[lang=zh-CN] #automatic')}
  const pwd=randomUUID();
  await page.fill('#username','Study check');await page.fill('#password',pwd);await page.fill('#repeat',pwd);
  await page.click('#authSubmit');await wait('.suiteHome');await shot('home');
  stage='Contributors';
  await nav('developers');await wait('.devPanels');
  assert.deepEqual(await b.allTextContents(),['test','main']);
  assert.equal(await b.last().getAttribute('aria-pressed'),'true');
  assert.equal((await item('.releaseStage').innerText()).trim(),'Main');
  assert.match(await item('#roadPreview').innerText(),/v3\.0\.1\s/);
  assert.match(await item('#roadPreview').innerText(),/v3\.0\.0\s/);
  assert.match(await item('#roadPreview').innerText(),/v3\.0\.2\s/);
  assert.match(await item('#roadPreview').innerText(),lang==='zh'?/关闭确认与备份重试/:/Exit confirmation and backup retries/);
  assert.match(await item('.projectNumbers').innerText(),/72[\s\S]*319[\s\S]*114/);
  const people=page.locator('.devSection .devProfile');
  assert.equal(await people.count(),2);
  await people.evaluateAll(nodes=>Promise.all(nodes.map(n=>n.querySelector('img').decode())));
  assert.deepEqual(await people.evaluateAll(nodes=>nodes.map(n=>n.querySelector('img').naturalWidth)),[322,256]);
  const captions=await people.locator('.profileMotto').allTextContents();
  assert(captions.every(v=>/^“.*”$/.test(v)));
  assert.equal(captions.filter(v=>/\p{Script=Han}/u.test(v)).length,lang==='en'?0:2);
  await people.first().click();await wait('#modal.memberView[open] .sceneArt');
  await item('.sceneArt').evaluate(e=>e.decode());
  assert.match(await item('.memberScene figcaption').innerText(),lang==='en'?/Exams are almost here/:/马上考试了还有空来这里/);
  assert.equal(await item('.sceneArt').evaluate(el=>el.naturalWidth),259);
  await shot('panel');
  await page.keyboard.press('Escape');await page.waitForSelector('#modal[open]',{state:'hidden'});
  await people.first().click();await close();
  const feedback=people.last(),motion=feedback.locator('canvas');
  await feedback.focus();await page.keyboard.press('Enter');await motion.waitFor({state:'visible'});
  await page.waitForFunction(()=>Number(document.querySelector('.memberMotion')?.style.opacity)>.9);
  const firstCanvas=await motion.elementHandle();
  await feedback.click();assert.equal(await motion.count(),1);
  assert(await motion.evaluate((n,x)=>n===x&&n.getContext('2d').getImageData(0,0,n.width,n.height).data.some(v=>v>0),firstCanvas));
  assert(!await item('#modal').isVisible());
  await shot('active');await motion.waitFor({state:'detached',timeout:7000});
  assert(!await feedback.evaluate(e=>e.hasAttribute('data-playing')));
  await feedback.click();await motion.waitFor({state:'visible'});
  assert(await motion.evaluate((n,x)=>n!==x,firstCanvas));
  await firstCanvas.dispose();
  for(const width of [1536,1024,890,390,320]){
     await page.setViewportSize({width,height:width>1024?890:734});
     assert(await people.evaluateAll(rows=>rows.every(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1)));
     for(const branch of ['main','test']){
        await item('.devPanels [data-branch="'+branch+'"]').click();
        await wait('.devPanels [data-branch="'+branch+'"][aria-pressed=true]');
        assert(await b.evaluateAll(btn=>btn.every(b=>b.getBoundingClientRect().right<=innerWidth+1&&b.scrollWidth<=b.clientWidth+1)));
        if(width===1536||width===390)await shot(branch+'-'+width);
     }
  }
  await page.setViewportSize({width:1536,height:890});
  await item('.allCommits[data-act=devChanges]').click();
  await wait('#modal .branchChoice');
  assert.deepEqual(await page.locator('#modal .branchChoice').allTextContents(),['test','main']);
  await item('#modal [data-branch=main]').click();assert.equal(await b.last().getAttribute('aria-pressed'),'true');
  await item('#modal [data-branch=test]').click();
  assert.equal(await b.first().getAttribute('aria-pressed'),'true');await close();
  stage='Built-in references';
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async link=>{window.testSource=link}}}));
  async function checkLink(action,bank){
    const button=item('[data-act="'+action+'"]');await button.waitFor({state:'visible'});
    const key=await button.getAttribute('data-id');
    await button.click();
    const link=await page.evaluate(()=>window.testSource);
    const prefix='https://github.com/ZhaoBan1124/c-study-workbench/blob/v3.0.2/engine/'+bank+'.json#L';
    assert(link.startsWith(prefix));const line=Number(link.slice(prefix.length));
    const lines=readFileSync(new URL('../engine/'+bank+'.json',import.meta.url),'utf8').split(/\r?\n/);
    assert(Number.isInteger(line)&&line>0&&lines[line-1]==='  {');
    assert(lines.slice(line,line+15).some(s=>s.includes('"id": "'+key+'"')));
  }
  await nav('code');await wait('#statement');
  await checkLink('copyCodeOrigin','problems');
  await nav('theory');await wait('.question');await act('source');await checkLink('copySource','theory');await close();
  await page.evaluate(()=>delete navigator.clipboard);
  console.log('PASS offline component checks',lang,'member cards, keyboard, single playback, repeat, source links');
  stage='Scratchpad';
  await nav('home');await act('scratchpad');await wait('#editor .cm-content');
  await shot('scratch');
  const cm=item('#editor .cm-content');const code='#include <stdio.h>\nint main(void){puts("C17 ready");return 0;}';
  await cm.focus();await page.keyboard.press('Control+a');await page.keyboard.insertText(code);
  await page.fill('#stdin','sample input');
  await act('runCustom');
  await item('#consoleBody').getByText('C17 ready',{exact:false}).first().waitFor({timeout:35000});
  await shot('run');
  await item('#pTabs [data-tab=notebook]').click();await page.fill('#codePlan','Practice note');
  await nav('home');await act('scratchpad');await wait('#editor .cm-content');
  assert((await cm.innerText()).includes('C17 ready'));assert.equal(await page.inputValue('#stdin'),'sample input');
  await item('#pTabs [data-tab=notebook]').click();assert.equal(await page.inputValue('#codePlan'),'Practice note');
  stage='Course';
  await nav('learn');await wait('.courseTabs');await shot('learn');
  await nav('theory');await wait('.question');await shot('theory');
  await act('theoryNote');await page.fill('#theoryNotes','Note for local practice');await act('confirmNote');
  await act('theoryNote');await wait('#theoryNotes');assert.equal(await page.inputValue('#theoryNotes'),'Note for local practice');await close();
  await nav('exam');await wait('.examChoice');await shot('exam');
  const theory=JSON.parse(readFileSync(new URL('../engine/theory.json',import.meta.url),'utf8'));
  const chapter=theory.filter(q=>q.group.startsWith('第 2 '));
  stage='Return to a corrected chapter';
  await nav('wrong');await wait('#pastWrong');await wait('.collection .blank');
  assert.doesNotMatch(await item('.collection .blank').innerText(),/star|星标/i);
  await page.selectOption('#pastWrong','1');
  assert.match(await item('.collection .blank').innerText(),lang==='en'?/No past mistakes yet/:/还没有答错过的理论题/);
  assert.doesNotMatch(await item('.collection .blank').innerText(),/star|星标/i);
  // Both shelves have the same empty panel. Wait for the Saved-only
  // filter before reading it on a slow route transition.
  await nav('stars');await wait('.shelfBar [data-act=shelfKind]');
  await wait('.collection .blank');
  assert.match(await item('.collection .blank').innerText(),/star|星标/i);
  await nav('theory');await wait('.qNo');
  await item('[data-act=group][data-group^="第 2 "]').click();
  const answer=async val=>{await page.click('.option[data-ans="'+val+'"]');await wait('.analysis')};
  await answer(chapter[0].answer);await act('next');await answer('A');
  await nav('wrong');await wait('[data-act=practiceShelf]');await act('practiceShelf');await wait('.qNo');
  assert.equal(await item('.qNo').innerText(),'2-2');
  await answer('D');await nav('wrong');await wait('#pastWrong');await wait('.collection .blank');
  assert.match(await item('.collection .blank').innerText(),lang==='en'?/All past mistakes/:/曾经出错/);
  await page.selectOption('#pastWrong','1');await wait('.collection .combinedRow');
  assert.equal(await page.locator('.collection .combinedRow').count(),1);
  await nav('theory');await wait('.analysis');
  assert.equal(await item('.qNo').innerText(),'2-2');
  assert.equal(await item('.option.selected').getAttribute('data-ans'),'D');
  assert.match(await item('.practiceBasis').innerText(),/2\s*\/\s*2/);
  await nav('stats');await wait('.statBlock');
  assert.match(await item('.statBlock .numbers').innerText(),/67%/);
  await nav('theory');await wait('.analysis');
  await act('redo');await nav('stats');await wait('.statBlock');
  await nav('theory');await wait('.qNo');assert.equal(await page.locator('.analysis').count(),0);
  assert.equal(await page.locator('.option.selected').count(),0);
  stage='Long course headings';
  await nav('learn');await wait('#courseList .learnGroupName');
  for(const [width,height]of [[1024,640],[819,512],[390,680],[320,600]]){
    await page.setViewportSize({width,height});
    if(!await item('.learnRail').isVisible())await item('.reader [data-act=courseDrawer]').click();
    await wait('.learnRail');
    const titles=page.locator('#courseList .learnGroupName');
    assert(await titles.count()>5);
    assert(await titles.evaluateAll(rows=>rows.every(el=>{
      const title=el.querySelector('b');
      return title.innerText===el.title&&title.clientWidth>0&&title.scrollWidth<=title.clientWidth+1&&
        title.scrollHeight<=title.clientHeight+1&&el.scrollWidth<=el.clientWidth+1;
    })));
    if(await item('.reader [data-act=courseDrawer]').isVisible())await page.keyboard.press('Escape');
  }
  await page.setViewportSize({width:1536,height:890});
  await nav('exam');await wait('.examChoice');
  stage='Chapter exam and item weight';
  await page.uncheck('#examGroupAll');
  await page.check('#examGroup input[value="'+chapter[0].group+'"]');
  await page.fill('#examCount','30');
  await act('beginExam');await wait('.itemWeight');
  const first=await item('.qNo').innerText(),key=chapter.find(q=>q.no===first).answer;
  assert.match(await item('.itemWeight').innerText(),/1\/13$/);
  assert.match(await item('.sheetRule').innerText(),/÷ 13 × 100/);
  await page.click('.option[data-ans="'+key+'"]');
  await act('finishExam');await wait('#modal [data-act=submitExam]');
  assert.match(await item('#modal').innerText(),lang==='en'?/12 unanswered/:/12 题未答/);
  await act('submitExam');await wait('.scoreDetails');
  assert.deepEqual(await page.locator('.scoreDetails b').allTextContents(),['1 / 13','1','0','12']);
  assert.match(await item('.scoreLine').innerText(),/1 ÷ 13 × 100 ≈ 7\.7/);
  assert.equal(await page.locator('.reportGrid .skipped').count(),12);
  await shot('score');
  for(const width of [980,390,320]){
    await page.setViewportSize({width,height:740});
    assert(await item('.scoreDetails').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert(await item('.scoreRule').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(width===390)await shot('score-phone');
  }
  await page.setViewportSize({width:1536,height:890});
  await act('examAt');await wait('.analysis');
  assert.match(await item('.itemWeight').innerText(),/1\/13$/);
  assert.match(await item('#sheet .scoreLine').innerText(),/1 ÷ 13 × 100 ≈ 7\.7/);
  assert.equal(await page.locator('#sheet .skipped.nbtn').count(),12);
  await shot('review');
  await item('#sheet [data-act=examHome]').click();await wait('.scoreDetails');
  stage='Unanswered in history';
  await nav('home');await wait('.suiteHome');
  assert.equal(await page.locator('.recent .verdict').count(),4);
  await nav('records');await wait('#recordMode');
  await page.selectOption('#recordMode','unanswered');
  await page.waitForFunction(()=>document.querySelectorAll('#attemptList .verdict').length===12);
  await shot('unanswered');
  await page.selectOption('#recordMode','exam');
  await page.waitForFunction(()=>document.querySelectorAll('#attemptList .verdict').length===1);
  await act('detail');await wait('[data-act=reviewQ]');await act('reviewQ');await wait('.recordReview');
  assert.match(await item('.itemWeight').innerText(),/1\/13$/);
  await act('attemptBack');await wait('#recordMode');assert.equal(await page.inputValue('#recordMode'),'exam');
  stage='Mixed exam and skipped code';
  await nav('exam');await wait('#includeCode');
  await page.check('#includeCode');await page.fill('#codeCount','2');
  await page.fill('#examCount','1');
  await act('beginExam');await wait('.itemWeight');
  await act('next');await wait('#examEditor .cm-content');
  assert.match(await item('.itemWeight').innerText(),/1\/3$/);
  await act('finishExam');await wait('[data-act=submitExam]');await act('submitExam');
  await wait('.scoreDetails');
  assert.deepEqual(await page.locator('.scoreDetails b').allTextContents(),['0 / 3','0','0','3']);
  await page.locator('.reportRow').nth(1).click();await wait('.paperReview');
  assert.match(await item('.itemWeight').innerText(),/1\/3$/);
  assert.equal(await page.locator('.paperReview [data-act=detail]').count(),0);
  await shot('code-skip');
  await item('#sheet [data-act=examHome]').click();await wait('.scoreDetails');
  await nav('records');await wait('#recordMode');
  await page.selectOption('#recordMode','unanswered');
  await page.waitForFunction(()=>document.querySelectorAll('#attemptList .verdict').length===15);
  await act('detail');await wait('#modal[open]');assert.equal(await page.locator('[data-act=pastLoad]').count(),0);await close();
  stage='Full grading and fixed calculations';
  await page.setViewportSize({width:1536,height:890});
  await nav('code');await wait('#editor .cm-content');
  const pickTask=async(id,lab)=>{
    const row=item('.pItem[data-id="'+id+'"]');
    if(!await row.isVisible())await item('.labButton[data-lab="'+lab+'"]').click();
    await row.click();await wait('.pItem.chosen[data-id="'+id+'"]');
    await wait('#editor .cm-content');
  };
  async function replaceAndRun(text,action){
    const edit=item('#editor .cm-content');
    await edit.focus();await page.keyboard.press('Control+a');await page.keyboard.insertText(text);
    const response=page.waitForResponse(r=>r.url()===app.url+'api/run'&&r.request().method()==='POST',{timeout:35000});
    await act(action);const r=await response;
    assert.equal(r.status(),200);
    await wait('#consoleBody .resultHeadline');
    return (await r.json()).result;
  }
  await pickTask('2_7_2',2);
  const pasted='#include <stdio.h>\nint main(void){printf("152 = 2 + 5*10 + 1*100"); return 0;}';
  const demo=await replaceAndRun(pasted,'runSamples');
  assert.equal(demo.verdict,'OK');assert.equal(await page.locator('#statement .qmeta .good').count(),0);
  assert.match(await item('#consoleBody').innerText(),lang==='en'?/output matched/i:/输出匹配/);
  const rejected=await replaceAndRun(pasted,'judge');
  assert.equal(rejected.verdict,'WA');assert.equal(rejected.total,4);assert.equal(rejected.passed,1);
  await wait('#consoleBody .judgeNote.failed');
  assert.match(await item('#consoleBody').innerText(),lang==='en'?/operand/i:/题给常量/);
  assert.equal(await page.locator('#consoleBody .ioResult').count(),0);
  assert.equal(await page.locator('#statement .qmeta .good').count(),0);
  await shot('judge-digits');
  await item('#pTabs [data-tab=past]').click();await wait('#pastRuns [data-act=detail]');
  await item('#pastRuns [data-act=detail]').click();await wait('#pastDetail .judgeNote.failed');await close();
  await item('#pTabs [data-tab=statement]').click();
  const problems=JSON.parse(readFileSync(new URL('../engine/problems.json',import.meta.url)));
  const good=await replaceAndRun(problems.find(q=>q.id==='2_7_2').reference,'judge');
  assert.equal(good.verdict,'AC');assert.equal(good.passed,4);await wait('#statement .qmeta .good');
  await shot('judge-success');
  assert.match(await item('.labTotal').innerText(),lang==='zh'?/当前通过/:/Currently passed/);
  const beforeResubmit=Number(await item('.labTotal b').textContent());
  assert(beforeResubmit>0);
  const retry=await replaceAndRun(pasted,'judge');
  assert.equal(retry.verdict,'WA');
  assert.equal(Number(await item('.labTotal b').textContent()),beforeResubmit-1);
  await item('#pTabs [data-tab=past]').click();await wait('#pastRuns [data-act=detail]');
  assert.match(await item('#pastRuns').innerText(),/4\s*\/\s*4/);
  assert.equal(await page.locator('#statement .qmeta .good').count(),0);
  await item('#pTabs [data-tab=statement]').click();
  await pickTask('2_7_4',2);
  const fixedMean=await replaceAndRun('#include <stdio.h>\nint main(void){puts("Sum = 10; Average = 2.5");}','judge');
  assert.equal(fixedMean.verdict,'WA');await wait('#consoleBody .judgeNote.failed');
  assert.match(await item('#consoleBody').innerText(),lang==='en'?/read no input/:/未读取输入/);
  await item('#coachBtn').click();await wait('#hintPanel');
  assert.equal(await page.locator('#statement .qmeta .good').count(),0);
  await shot('judge-hidden');
  console.log('PASS bilingual local grading, sample, extra cases, progress and saved feedback',lang);
  stage='Independent course checks';
  await nav('learn');await wait('#courseList .learnItem.active');
  await item('#courseList [data-key=design]').click();
  await wait('#courseList .learnItem.active[data-key=design]');
  assert.match(await item('.lessonLabel span').innerText(),/5\s*\/\s*5/);
  await item('.courseTabs [data-tab=work]').click();await wait('#courseContent .judgeNote');
  const editLesson=item('#courseContent .cm-content');
  await editLesson.focus();await page.keyboard.press('Control+a');
  await page.keyboard.insertText('#include <stdio.h>\nint main(void){puts("27");}');
  await item('[data-run=judge]').click();
  await item('#courseOutput .benchCase[open]').waitFor({timeout:30000});
  assert.match(await item('#courseOutput').innerText(),lang==='en'?/operand|different numbers/i:/题给常量/);
  await shot('judge-lesson');
  await item('.lessonActions [data-key=values]').click();
  await wait('.learnItem.active[data-key=values]');
  assert.match(await item('.lessonLabel span').innerText(),/1\s*\//);
  await item('.lessonActions [data-key=design]').click();await wait('.learnItem.active[data-key=design]');
  await item('.courseTabs [data-tab=work]').click();
  await wait('#courseContent .judgeNote');
  assert.match(await editLesson.innerText(),/puts\("27"\)/);
  console.log('PASS independent practice, lesson numbering, active entry and next/previous navigation',lang);
  stage='Imported file';
  await nav('home');await act('settings');await item('#modal [data-act=importHelp]').click();
  await wait('#localFile');await page.selectOption('#promptFormat','v1');await shot('import');
  const upload=library();
  await page.setInputFiles('#localFile',{name:'workshop.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(upload))});
  await act('doImport');await wait('.workTitle');assert.match(await item('.workTitle').innerText(),/Ink & paper/);
  await shot('own');
  assert.deepEqual(issues,[]);
  console.log('PASS offline interface',lang,'course, scratchpad, branch order, exam weights, separate history, skipped code, corrections, long headings, dialogs and imports');
 }catch(e){
   console.error('Stage',stage,'issue',e.message.slice(0,320),JSON.stringify(issues).slice(0,420));
   if(shots)await shot('failed');
   throw e;
 }finally{await page.close();app.close()}
}

// The app creates and streams a real encrypted backup. Only the native file
// picker's result is simulated so a headless runner can test each outcome.
async function backupPicker(lang){
 const app=await start(join(root,'backup-'+lang));
 const page=await browser.newPage({acceptDownloads:true,serviceWorkers:'block'});
 page.setDefaultTimeout(10000);
 const button=name=>page.locator('#modal [data-cs="'+name+'"]');
 const secret=randomUUID();
 const fields=page.locator('.csPage input[type=password]');
 const error=page.locator('#archiveError');
 async function fill(){
   await page.fill('#archiveSecret',secret);
   await page.fill('#archiveRepeat',secret);
 }
 async function send(key,status){
   await page.evaluate(data=>window.chrome.webview.dispatchEvent(new MessageEvent('message',{data})),
     'backupResult|'+key+'|'+status);
 }
 async function save(){
   const [file]=await Promise.all([page.waitForEvent('download'),button('save').click()]);
   assert((await file.suggestedFilename()).endsWith('.cstudy'));
   assert.equal(readFileSync(await file.path()).subarray(0,8).toString(),'CSTUDY01');
   const key=new URL(file.url()).pathname.split('/').at(-1);
   assert(await button('save').isDisabled());
   return key;
 }
 try{
   await page.route('**/*',r=>r.request().url().startsWith(app.url)?r.continue():r.abort());
   await page.addInitScript(()=>{
     const bridge=new EventTarget();
     window.chrome=window.chrome||{};
     Object.defineProperty(window.chrome,'webview',{value:bridge});
     bridge.postMessage=message=>{
       if(message==='studyTools')bridge.dispatchEvent(new MessageEvent('message',{data:'studyToolsReady'}));
     };
   });
   await page.goto(app.url);
   if(lang==='zh'){await page.selectOption('#loginLanguage','zh-CN');await page.waitForSelector('html[lang=zh-CN] #automatic')}
   const password=randomUUID();
   await page.fill('#username','Backup check');
   await page.fill('#password',password);await page.fill('#repeat',password);
   await page.click('#authSubmit');await page.waitForSelector('.suiteHome');
   await page.click('[data-act=settings]');await button('vault').click();await button('export').click();
   await fill();
   let previousKey='';
   for(const status of ['cancelled','cancelled','cancel']){
     const key=await save();
     assert.notEqual(previousKey,key);
     await send(previousKey||randomUUID(),'failed');
     assert(await button('save').isDisabled());
     await send(key,status);
     await page.waitForSelector('.csPage[data-view=export]:not([aria-busy])');
     assert(await error.isHidden(),'Cancelling the picker must not show a storage error');
     assert.equal(await page.locator('#archiveStatus').innerText(),lang==='zh'?'已取消保存。':'Save cancelled.');
     assert(await fields.evaluateAll((list,v)=>list.length===2&&list.every(f=>!f.disabled&&f.value===v),secret));
     assert(await button('save').isEnabled());
     previousKey=key;
   }
   await send(await save(),'failed');
   await error.waitFor({state:'visible'});
   assert.match(await error.innerText(),lang==='zh'?/磁盘空间/:/free space/i);
   assert(await page.locator('#archiveStatus').isHidden());
   assert(await fields.evaluateAll(list=>list.every(f=>!f.value)));
   await fill();await send(await save(),'cancelled');
   await page.waitForSelector('#archiveStatus:not([hidden])');
   await page.keyboard.press('Escape');
   await page.waitForSelector('#modal[open]',{state:'hidden'});
   await page.click('[data-act=settings]');await button('vault').click();await button('export').click();
   assert(await fields.evaluateAll(list=>list.length===2&&list.every(f=>!f.value)));
   await fill();await send(await save(),'saved');
   await page.waitForSelector('.csPage[data-view=saved]');
   assert.equal(await fields.count(),0);
   console.log('PASS backup picker',lang,'cancel, retry, stale result, failure, dismissal and success');
 }finally{await page.close();app.close()}
}

// Exercise only the native close protocol. Login, editing, persistence and
// ordinary navigation use the same local service as the desktop application.
async function exitConfirmation(lang){
 const profile=join(root,'exit-'+lang);
 let app=await start(profile,lang==='zh'?'zh-CN':'en');
 const page=await browser.newPage({viewport:{width:1366,height:820},serviceWorkers:'block'});
 page.setDefaultTimeout(10000);
 const active=page.locator('#appExit[open]');
 const request=token=>page.evaluate(n=>window.sendClose('requestExit|'+n),token);
 const received=msg=>page.waitForFunction(m=>window.closeReplies.includes(m),msg);
 const wait=selector=>page.locator(selector).first().waitFor({state:'visible'});
 const settings=()=>page.click('[data-act=settings]');
 const exit=()=>page.click('#appExit [data-quit=confirm]');
 const shot=async name=>{if(shots)await page.screenshot({path:join('test-output',lang+'-exit-'+name+'.png'),animations:'disabled'})};
 const pw=randomUUID();
 const boot=async()=>{
   await page.goto(app.url);
   await wait('.suiteHome');
 };
 try{
   await page.route('**/*',r=>r.request().url().startsWith(app.url)?r.continue():r.abort());
   await page.addInitScript(()=>{
     const bridge=new EventTarget();
     window.chrome=window.chrome||{};
     Object.defineProperty(window.chrome,'webview',{value:bridge});
     window.closeReplies=[];
     window.sendClose=data=>bridge.dispatchEvent(new MessageEvent('message',{data}));
     bridge.postMessage=message=>{
       window.closeReplies.push(message);
       if(message.startsWith('exitReady|'))queueMicrotask(()=>window.sendClose('flush|'+message.split('|')[1]));
     };
   });
   await page.goto(app.url);
   await wait('#automatic');
   await request(1);await active.waitFor();
   assert.equal(await page.locator('#skipExitPrompt').count(),0);
   await page.keyboard.press('Escape');await received('keepOpen|1');
   await page.fill('#username','Exit test');await page.fill('#password',pw);await page.fill('#repeat',pw);
   await page.check('#automatic');await page.click('#authSubmit');await wait('.suiteHome');
   await settings();await wait('#confirmAppExit');
   assert(await page.isChecked('#confirmAppExit'));await shot('settings');
   await request(2);await active.waitFor();await request(3);
   assert.equal(await active.count(),1);
   assert.equal(await page.locator('#appExitTitle').innerText(),lang==='zh'?'确认退出':'Confirm exit');
   assert.equal(await page.locator('#appExitQuestion').innerText(),lang==='zh'?'确定要退出吗？':'Are you sure you want to exit?');
   assert.equal(await page.locator('#appExit .appExitRemember').innerText(),lang==='zh'?'不再询问':'Don’t ask again');
   await page.check('#skipExitPrompt');await page.click('#appExit [data-quit=cancel]');
   await received('keepOpen|2');assert(await page.isChecked('#confirmAppExit'));
   await page.click('#modal [data-act=close]');await page.waitForSelector('#modal[open]',{state:'hidden'});
   await request(4);await active.waitFor();await shot('light');
   assert(!await page.isChecked('#skipExitPrompt'));await page.click('#appExit [data-quit=dismiss]');
   await received('keepOpen|4');await settings();await page.selectOption('#theme','dark');
   await page.click('#modal [data-act=close]');await page.waitForSelector('#modal[open]',{state:'hidden'});
   await request(5);await active.waitFor();await shot('dark');
   for(const width of [819,390,320]){
      await page.setViewportSize({width,height:520});
      assert(await active.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth));
   }
   await page.setViewportSize({width:1366,height:820});await page.keyboard.press('Escape');await received('keepOpen|5');
   await page.click('[data-act=scratchpad]');await wait('#stdin');
   await page.fill('#stdin','saved before exiting');
   await request(6);await active.waitFor();await page.check('#skipExitPrompt');await exit();await received('saved|6');
   app.close();app=await start(profile);await boot();
   await settings();await wait('#confirmAppExit');assert(!await page.isChecked('#confirmAppExit'));
   await page.click('#modal [data-act=close]');await page.click('[data-act=scratchpad]');await wait('#stdin');
   assert.equal(await page.inputValue('#stdin'),'saved before exiting');
   await request(7);await received('saved|7');
   assert.equal(await active.count(),0);
   assert(!await page.evaluate(()=>window.closeReplies.includes('exitPrompt|7')));
   app.close();app=await start(profile);await boot();
   await settings();await page.check('#confirmAppExit');await page.click('#modal [data-act=close]');
   await request(8);await active.waitFor();await exit();await received('saved|8');
   app.close();app=await start(profile);await boot();
   await request(9);await active.waitFor();await page.keyboard.press('Escape');await received('keepOpen|9');
   await page.click('[data-act=account]');await page.click('[data-act=logout]');await wait('#confirmExit');
   assert.equal(await active.count(),0);
   assert.equal(await page.locator('#skipExitPrompt').count(),0);
   console.log('PASS exit confirmation',lang,'cancel, Esc, dismiss, settings, saved input, opt-out, relaunch, re-enable and original sign-out');
 }finally{await page.close();app.close()}
}
try{for(const lang of ['zh','en']){await exitConfirmation(lang);await backupPicker(lang);await run(lang)}}
finally{
 if(previous===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=previous;
 await browser.close();
 if(/^cw-proof-[\w-]+$/.test(basename(root))&&realpathSync(root)===root)rmSync(root,{recursive:true,force:true});
}

import {chromium} from 'playwright-core';
import {mkdtempSync,existsSync,mkdirSync,rmSync,realpathSync} from 'node:fs';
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
  assert.equal((await item('.releaseStage').innerText()).trim(),'RC 2');
  assert.match(await item('.projectNumbers').innerText(),/72[\s\S]*319[\s\S]*114/);
  for(const width of [1536,1024,890,390,320]){
     await page.setViewportSize({width,height:width>1024?890:734});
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
  stage='Imported file';
  await nav('home');await act('settings');await item('#modal [data-act=importHelp]').click();
  await wait('#localFile');await page.selectOption('#promptFormat','v1');await shot('import');
  const upload=library();
  await page.setInputFiles('#localFile',{name:'workshop.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(upload))});
  await act('doImport');await wait('.workTitle');assert.match(await item('.workTitle').innerText(),/Ink & paper/);
  await shot('own');
  assert.deepEqual(issues,[]);
  console.log('PASS offline interface',lang,'course, scratchpad, dialogs, imports and branch order');
 }catch(e){
   console.error('Stage',stage,'issue',e.message.slice(0,320),JSON.stringify(issues).slice(0,420));
   if(shots)await shot('failed');
   throw e;
 }finally{await page.close();app.close()}
}
try{for(const lang of ['zh','en'])await run(lang)}
finally{
 if(previous===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=previous;
 await browser.close();
 if(/^cw-proof-[\w-]+$/.test(basename(root))&&realpathSync(root)===root)rmSync(root,{recursive:true,force:true});
}

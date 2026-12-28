import {chromium} from 'playwright-core';
import {randomUUID} from 'node:crypto';
import {mkdtempSync, realpathSync, rmSync, mkdirSync, existsSync} from 'node:fs';
import {dirname,basename,join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {start} from '../engine/server.mjs';
import {library,source} from './fixtures.mjs';

const shots=process.argv.includes('--images');
if(shots)mkdirSync('test-output',{recursive:true});
const root=mkdtempSync(join(tmpdir(),'cw-ui-'));
const app=await start(root);
const browsers=[
  process.env.CW_RENDERER,
  join(process.env['ProgramFiles(x86)']||'','Microsoft','Edge','Application','msedge.exe'),
  join(process.env.ProgramFiles||'','Microsoft','Edge','Application','msedge.exe'),
  join(process.env.ProgramFiles||'','Google','Chrome','Application','chrome.exe')
].filter(path=>path&&existsSync(path));
const issues=[];
let browser,stage='startup';
try{
  browser=await chromium.launch({executablePath:browsers[0],headless:true,chromiumSandbox:true,args:['--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync']});
  const page=await browser.newPage({viewport:{width:1440,height:890},locale:'en-US',colorScheme:'light',serviceWorkers:'block'});
  page.setDefaultTimeout(11000);
  page.on('pageerror',e=>issues.push(e.name+': '+e.message.slice(0,90)));
  page.on('response',r=>{if(r.status()>=500)issues.push('Local operation failed')});
  await page.route('**/*',r=>{if(r.request().url().startsWith(app.url))return r.continue();issues.push('Unexpected network request');return r.abort()});
  const $=s=>page.locator(s).first();
  const wait=s=>$(s).waitFor({state:'visible'});
  const click=s=>$(s).click();
  const act=id=>click('[data-act="'+id+'"]');
  const nav=async id=>{
    await click('nav [data-page="'+id+'"]');
    await wait('nav [data-page="'+id+'"][aria-current]');
    await wait('main:not([aria-busy])');
  };
  const field=(id,v)=>page.fill('#'+id,v);
  const text=s=>$(s).innerText();
  const pause=ms=>page.waitForTimeout(ms);
  const hot=key=>page.keyboard.press(key);
  const type=async(s,v)=>{await $(s).focus();await hot('Control+a');await page.keyboard.insertText(v)};
  const snap=async name=>{
    if(shots){await pause(170);await page.screenshot({path:join('test-output',name+'.png'),animations:'disabled'})}
  };
  const size=async(width,height)=>{await page.setViewportSize({width,height});await pause(130)};
  const checkLayout=async()=>{
    const problems=await page.evaluate(()=>{
      const list=['#top','#main','.wrap-page','.card','.work-grid','.io','.editPanel','.tabbar','dialog[open] .dialog-body'];
      return list.filter(s=>[...document.querySelectorAll(s)].some(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2));
    });
    assert.deepEqual(problems,[]);
  };
  const register=async name=>{
    const pass=randomUUID();
    await field('name',name);await field('pass',pass);await field('repeat',pass);
    await page.check('#automatic');await click('#enter');await wait('.intro');
  };
  const load=async data=>{
    await page.setInputFiles('#libraryFile',{name:'bundle.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    await wait('#status.on');
  };
  await page.goto(app.url);
  await wait('#auth');assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.locator('[data-act=togglePass]').count(),2);
  await act('togglePass');assert.equal(await $('#pass').getAttribute('type'),'text');
  await act('togglePass');assert.equal(await $('#pass').getAttribute('type'),'password');await snap('sign-in');
  await register('Local workspace');await snap('home');
  assert.equal(await page.locator('button.itemLine').count(),0);
  for(const [w,h] of [[1920,1080],[1536,864],[1366,768],[1200,700],[1024,600],[810,540],[640,600],[390,800]]){
    await size(w,h);await checkLayout();
  }
  await size(1440,890);
  stage='scratchpad';
  await act('scratch');await wait('#editor .cm-content');
  const cm='.cm-content';
  const code=()=>$(cm).evaluate(el=>[...el.querySelectorAll('.cm-line')].map(line=>line.textContent).join('\n'));
  assert.equal(await code(),'');
  await type(cm,'#include');await click('[data-tab=hints]');
  assert.match(await text('#codeTip'),/header|directive/i);
  await type(cm,'#include <stdio.h');assert.match(await text('#codeTip'),/header|delimiter/i);
  await act('starter');await wait('#confirmChange');await hot('Escape');
  assert.equal(await code(),'#include <stdio.h');
  await act('starter');await click('#confirmChange');await pause(110);assert.match(await code(),/int main/);
  await $(cm).focus();await hot('Control+z');assert.equal(await code(),'#include <stdio.h');
  await hot('Control+Shift+z');assert.match(await code(),/int main/);
  await act('assist');
  await $(cm).focus();await hot('Control+a');await page.keyboard.type('print',{delay:38});
  await wait('.cm-tooltip-autocomplete');await hot('Enter');assert.equal(await code(),'printf');
  await act('assist');await wait('#usage');assert.match(await text('#usage'),/^printf/);
  await hot('Tab');assert.equal(await code(),'printf("")');
  stage='assist toggle and input focus';
  // Hold only this settings write. Switching fields must work before it returns.
  let release;
  const pending=new Promise(resolve=>{release=resolve});
  await page.route('**/api/settings',async r=>{await pending;await r.continue()},{times:1});
  const saved=page.waitForResponse(r=>r.url().endsWith('/api/settings'));
  await type(cm,'pri');
  await act('assist');await type(cm,source);
  await type('#stdin','52');
  release();await saved;await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'stdin');
  assert.equal(await page.inputValue('#stdin'),'52');
  assert.equal(await code(),source);
  await type('#stdin','84');
  await hot('Control+z');assert.equal(await page.inputValue('#stdin'),'52');
  await hot('Control+y');assert.equal(await page.inputValue('#stdin'),'84');
  await click('[data-edit-for=stdin] [data-edit=clear]');await click('[data-edit-for=stdin] [data-edit=undo]');
  assert.equal(await page.inputValue('#stdin'),'84');
  await $('#stdin').focus();await hot('Control+Enter');await wait('#result .ok');
  assert.match(await text('#result'),/ribbon\.84/);
  await snap('scratchpad');await nav('home');await wait('.intro');await act('scratch');await wait('.cm-content');
  assert.equal(await code(),source);await $('#stdin').focus();await hot('Control+z');
  assert.equal(await page.inputValue('#stdin'),'52');assert.equal(await code(),source);
  await nav('home');await wait('.intro');
  stage='import';
  await load(library());await wait('.metric');await wait('.intro');
  await page.waitForFunction(()=>document.querySelector('.intro p').textContent.includes('7'));
  await snap('imported');
  await nav('code');await wait('.wrap-page');if(await page.locator('.studio').count())await act('back');await wait('#shelf');
  assert.equal(await page.locator('#shelf .itemLine').count(),2);
  await click('[data-id=ribbon]');await wait('#editor');await click('[data-tab=solution]');await act('solution');
  await act('judge');await wait('#result .ok');assert.match(await text('#result'),/4 \/ 4/);
  await act('star');await wait('[data-act=star][aria-pressed=true]');
  await click('[data-tab=notes]');await type('#notes','Draft text');await type('#notes','Draft text 2');await hot('Control+z');
  assert.equal(await page.inputValue('#notes'),'Draft text');
  await click('[data-tab=prompt]');await snap('problem');
  for(const [w,h] of [[1920,1080],[1366,768],[1024,720],[920,600],[810,540],[540,800],[390,780]]){
    await size(w,h);await checkLayout();
    if(w===1024||w===810)await snap('editor-'+w);
  }
  await size(1440,890);await act('reset');await click('#confirmChange');
  await page.waitForFunction(()=>document.querySelector('#statusPill')?.textContent==='Not started');
  assert.equal(await page.inputValue('#notes'),'Draft text');assert.equal(await code(),source);
  await nav('star');await wait('[data-id=ribbon]');
  stage='theory';
  await nav('theory');await wait('#shelf');
  await click('[data-id=ink]');await wait('#answerFields');await click('.choice');await wait('#feedback .bad');
  await nav('wrong');await wait('[data-id=ink]');await click('[data-id=ink]');await click('#answerFields input[value="1"]');await wait('#feedback .ok');
  await nav('theory');await wait('nav [data-page=theory][aria-current]');
  await wait('main:not([aria-busy]) #answerFields');await act('back');await wait('#shelf');await click('[data-id=glaze]');await wait('.blank');
  await type('.blank input','Satin');await hot('Enter');await page.keyboard.insertText('dusk');await hot('Enter');await wait('#feedback .ok');
  await nav('learn');await click('[data-id=palette]');await wait('#steps');await click('#steps [data-i="1"]');assert.equal(await text('#traceText'),'Inspect the result');await act('done');await wait('#statusPill.ok');
  stage='delayed feedback';
  await nav('theory');await wait('#grading');await page.selectOption('#grading','set');
  await act('tryAgain');await type('.blank input','Satin');await hot('Enter');await page.keyboard.insertText('dusk');
  assert.equal(await page.locator('#feedback .explain').count(),0);await act('gradeSet');await click('#confirmChange');
  await wait('dialog .itemLine');await hot('Escape');await wait('#feedback .ok');
  await act('gradeSet');await click('#confirmChange');await pause(200);
  assert.equal(await page.locator('dialog[open] .itemLine').count(),0);
  stage='exam';
  await nav('exam');await wait('#allGroups');await page.uncheck('#allTypes');assert(await $('[data-act=startExam]').isDisabled());
  await page.check('input[name=type][value=choice]');await act('startExam');await wait('#remaining');await click('#answerFields input[value="1"]');
  await nav('home');await wait('.intro');await nav('exam');await wait('[data-act=resumeExam]');assert.equal(await page.locator('#remaining').count(),0);await act('resumeExam');await wait('#remaining');
  assert(await $('#answerFields input[value="1"]').isChecked());
  await act('finishExam');await wait('#confirmChange');await click('#confirmChange');await wait('.review');
  assert.match(await text('main h1'),/100%/);
  await nav('history');await wait('#events');await snap('records');
  await nav('stats');await wait('.statrow');assert.equal(await page.locator('.dayOpen').count(),7);
  await click('.dayOpen.today');await wait('.activityRows button');await hot('Escape');await nav('team');await wait('.update');await snap('project');
  assert.match(await text('footer'),/Apache-2.0/);await act('licenseInfo');assert.match(await text('.dialog-body'),/TERMS AND CONDITIONS/);await hot('Escape');
  await act('expandRoad');assert.equal(await page.locator('#road .update').count(),6);
  await act('search');await field('global','cuotiji');await hot('Enter');await wait('nav [data-page=wrong][aria-current]');await wait('.empty');assert.equal(await text('.empty h2'),'Review');
  await act('settings');await page.selectOption('#rate','30');await act('close');await wait('.ratePrompt');
  await click('.ratePrompt [value=discard]');await page.locator('#modal').waitFor({state:'hidden'});
  stage='global destinations';
  const command=async(term,selector)=>{
    await act('search');await field('global',term);await wait('#matches button');await hot('Enter');await wait(selector);
  };
  await command('shuaxinlv','#rate.matchFocus');await hot('Escape');
  await command('zidonghuanhang','[data-act=wrap].matchFocus');
  await command('caogaoben','#notes.matchFocus');
  await command('判分方式','#grading.matchFocus');
  await command('软件许可','.dialog-body pre');assert.match(await text('.dialog-body'),/END OF TERMS AND CONDITIONS/);await hot('Escape');
  await command('模考','#allGroups');
  stage='mixed exam';
  await nav('exam');await wait('#allGroups');await page.check('#includeCode');
  await page.uncheck('#allTypes');await page.check('input[name=type][value=choice]');
  await page.uncheck('#codeallTypes');await page.check('input[name=codeType][value=function]');
  await act('startExam');await wait('#remaining');await click('#answerFields input[value="1"]');
  assert.equal(await page.locator('#feedback').count(),0);await click('[data-act=jump][data-i="1"]');
  await wait('#editor .cm-content');const functionBody=library().items.at(-1).solution;
  await type(cm,functionBody);await hot('Control+s');await pause(100);
  await act('returnToExamPage');await wait('[data-act=resumeExam]');await act('resumeExam');await wait(cm);
  assert.equal(await code(),functionBody);await snap('mixed');
  await act('finishExam');await click('#confirmChange');await wait('.review');
  assert.match(await text('main h1'),/100%/);
  stage='appearance';
  await act('settings');await wait('#language');await page.selectOption('#language','zh');await page.selectOption('#theme','dark');
  await page.check('input[name=accent][value=teal]');await page.selectOption('#rate','30');await snap('settings');await act('apply');
  await page.waitForSelector('html[lang="zh-CN"][data-mode="dark"]');
  await nav('code');await wait('.studio');await act('back');await wait('#shelf');await click('[data-id=pin]');await wait('#editor');
  await click('[data-tab=hints]');await type(cm,'int peg(int n){printf');await wait('#codeTip');await pause(100);
  assert.match(await text('#codeTip'),/不需要/);await type(cm,'');
  await click('[data-tab=solution]');await act('solution');await act('judge');await wait('#result .ok');
  await act('wrap');await wait('[data-act=wrap][aria-pressed=false]');assert.equal(await page.locator('#editor .cm-lineWrapping').count(),0);await act('wrap');await wait('#editor .cm-lineWrapping');
  await click('[data-tab=notes]');await type('#notes','two-stage note');await act('saveNotes');
  await click('[data-tab=prompt]');await act('readPlan');await wait('[data-act=writeCode]');assert.equal(await page.inputValue('#notes'),'two-stage note');
  await type('#notes','plan v2');await act('writeCode');await click('[data-tab=notes]');assert.equal(await page.inputValue('#notes'),'plan v2');
  await nav('home');await wait('.intro');await nav('code');await wait('#notes');assert.equal(await page.inputValue('#notes'),'plan v2');
  await snap('dark');await checkLayout();
  await page.reload();await wait('.intro');await act('settings');assert.equal(await page.inputValue('#rate'),'30');await hot('Escape');
  await nav('code');await click('[data-id=ribbon]');await click('[data-tab=notes]');await wait('#notes');assert.equal(await page.inputValue('#notes'),'Draft text');
  stage='profile isolation';
  await act('profile');await act('logout');await wait('#auth');await act('switchMode');await register('Independent workspace');
  await act('scratch');await wait('.cm-content');await $('#stdin').focus();await hot('Control+z');assert.equal(await page.inputValue('#stdin'),'');assert.equal(await code(),'');
  stage='editor shortcuts';
  await click('[data-tab=notes]');await exerciseShortcuts({page,check:(name,passed)=>assert.ok(passed,name),shot:snap,resize:size,notes:'#notes',wide:1440,height:890});
  await act('help');await click('#shortcutGuide summary');await wait('#shortcutGuide .keyLine');
  assert((await page.locator('.keyLine').count())>=19);await snap('shortcut-reference');
  await hot('Escape');
  stage='new profile has an empty library';
  await nav('theory');await wait('.empty');
  stage='uncaught browser errors';
  assert.deepEqual(issues,[]);
  console.log('Passed offline UI checks, including editing, grading, exams, layout and profile isolation.');
}catch(error){
  console.error('UI check failed during '+stage+'.');
  if(shots&&browser){
    const page=browser.contexts()[0]?.pages()[0];
    if(page)await page.screenshot({path:'test-output/failure.png'}).catch(()=>{});
  }
  if(!process.env.CI){
    console.error(error.stack?.slice(0,640));
    for(const issue of issues)console.error(issue);
    console.error('Run with --images to inspect the local test view.');
  }
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
  app.close();
  const dir=realpathSync.native(root);
  if(dirname(dir)===realpathSync.native(tmpdir())&&/^cw-ui-[A-Za-z0-9]{6}$/.test(basename(dir)))
    rmSync(dir,{recursive:true,force:true,maxRetries:5});
}

async function exerciseShortcuts({page,check,shot,resize,stdin='#stdin',notes='',wide=1366,height=750}) {
 const cm='#editor .cm-content',button=cmd=>'.localFind [data-find="'+cmd+'"]';
 const query='.localFind .lfQuery',rep='.localFind .lfReplacement';
 const first=sel=>page.locator(sel).first(),focus=sel=>first(sel).focus(),click=sel=>first(sel).click();
 const hot=k=>page.keyboard.press(k);
 const settle=()=>page.waitForTimeout(50);
 const src=()=>page.locator('#editor .cm-line').evaluateAll(lines=>lines.map(e=>e.textContent).join('\n'));
 const typing=async(sel,value)=>{await focus(sel);await hot('Control+a');await page.keyboard.insertText(value);await settle()};
 const selected=sel=>first(sel).evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd));
 const text=s=>first(s).textContent();
 const value=s=>page.inputValue(s);
 const editor=async()=>first(cm).evaluate(e=>document.activeElement===e);
 const isOpen=async()=>!!(await page.locator('.localFind').count());
 const chord=async(sel,key)=>{await focus(sel);await hot(key);await settle()};
 const fits=()=>first('.localFind').evaluate(el=>{
   const r=el.getBoundingClientRect();
   return r.width>150&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1;
 });
 const sample='int stone;\nint leaf;\nint sky;';
 await typing(cm,sample);
 await hot('Control+Home');await hot('Control+d');
 check('duplicate current line',await src()==='int stone;\n'+sample,await src());
 await hot('Control+z');check('one undo for a duplicate',await src()===sample,await src());
 await hot('Control+y');check('Ctrl+Y still redoes',await src()==='int stone;\n'+sample);
 await hot('Control+z');await hot('Control+Home');
 await hot('Alt+Shift+ArrowDown');
 check('move current line down',await src()==='int leaf;\nint stone;\nint sky;',await src());
 await hot('Alt+Shift+ArrowUp');
 check('move up is the inverse',await src()===sample,await src());
 await hot('Control+Home');await hot('Alt+Shift+ArrowUp');
 check('first line stays at document start',await src()===sample);
 await hot('Control+Home');await hot('Shift+End');await hot('Control+d');
 check('duplicate a selection without a newline',await src()==='int stone;'+sample,await src());
 await hot('Control+z');await hot('Control+Home');await hot('Control+Shift+k');
 check('delete line is separate from redo and app search',await src()==='int leaf;\nint sky;'&&!(await page.locator('dialog[open]').count()),await src());
 await hot('Control+z');await hot('Control+Home');await hot('Shift+Enter');
 check('insert below without splitting the line',await src()==='int stone;\n\nint leaf;\nint sky;',await src());
 await hot('Control+z');await hot('Control+Home');await hot('Control+Alt+Enter');
 check('insert above without triggering run',await src()==='\n'+sample,await src());
 await hot('Control+z');await hot('Control+a');await hot('Control+Slash');
 check('line comments apply to the selection',await src().then(s=>s.split('\n').every(l=>l.startsWith('//'))),await src());
 await hot('Control+Slash');check('toggle line comments off',await src()===sample,await src());
 await hot('Control+Home');await hot('Shift+End');await hot('Control+Shift+Slash');
 check('comment block',/^\/\*.*stone.*\*\//.test(await src()),await src());
 await hot('Control+Shift+Slash');check('uncomment block',await src()===sample,await src());
 await typing(cm,'int main(void){\nreturn 0;\n}');
 await hot('Control+a');await hot('Control+Alt+i');
 check('reindent multiple lines',/\n[ \t]+return/.test(await src()),await src());
 await typing(cm,sample);await hot('Control+Home');await hot('End');await hot('ArrowLeft');await hot('Control+Shift+u');
 check('change identifier case',await src()===sample.replace('stone','STONE'),await src());
 await hot('Control+z');await hot('Control+Home');await hot('Control+g');
 await first(query).waitFor({state:'visible'});
 await page.fill(query,'49');await hot('Enter');
 check('invalid line is reported in place',await isOpen()&&await first('.lfInfo').isVisible());
 await page.fill(query,'2:5');await hot('Enter');await page.keyboard.insertText('wide_');
 check('go to line and column',await src()===sample.replace('leaf','wide_leaf')&&await editor(),await src());
 await typing(cm,'red.blue\nredXblue\nRed.blue\nred.blue');
 await hot('Control+Home');await hot('Shift+End');await hot('Control+f');
 check('seed search from selected text',await value(query)==='red.blue');
 check('literal matching with punctuation',await text('.lfCount')==='1 / 3',await text('.lfCount'));
 await hot('Enter');check('next occurrence',await text('.lfCount')==='2 / 3');
 await hot('Shift+Enter');check('previous occurrence',await text('.lfCount')==='1 / 3');
 await hot('Shift+F3');check('wrap to the last match',await text('.lfCount')==='3 / 3');
 await hot('F3');await click(button('case'));
 check('match case toggle',await text('.lfCount')==='1 / 2',await text('.lfCount'));
 await hot('Control+r');await page.fill(rep,'$&');await shot('local-find-code');
 check('CLion replace panel is visible',await fits()&&await first(rep).isVisible());
 await click(button('all'));await hot('Escape');
 check('replace all is literal and case-sensitive',await src()==='$&\nredXblue\nRed.blue\n$&',await src());
 await hot('Control+z');
 check('one undo for the entire replacement',await src()==='red.blue\nredXblue\nRed.blue\nred.blue',await src());
 await hot('Control+Home');await hot('Control+h');await page.fill(query,'red.blue');await page.fill(rep,'x');
 await hot('Enter');await hot('Escape');
 check('Word replace changes a single occurrence',await src()==='x\nredXblue\nRed.blue\nred.blue',await src());
 await hot('Control+z');
 const current=await src();
 await typing(stdin,'first value\nalpha beta\nalpha');
 await hot('Control+Home');await hot('Control+Shift+ArrowRight');
 check('select one word in text', (await selected(stdin)).trim()==='first',await selected(stdin));
 await hot('Control+End');await hot('Control+Backspace');
 check('word deletion is scoped',!(await value(stdin)).endsWith('alpha')&&await src()===current);
 await hot('Control+z');await hot('Control+Home');await hot('Control+Delete');
 check('delete next word',!(await value(stdin)).startsWith('first'));
 await hot('Control+z');await hot('Control+End');await hot('Shift+F3');
 check('cycle to title case', (await value(stdin)).endsWith('Alpha'),await value(stdin));
 await hot('Shift+F3');check('cycle to upper case',(await value(stdin)).endsWith('ALPHA'));
 await hot('Shift+F3');check('cycle to lower case',(await value(stdin)).endsWith('alpha'));
 await hot('Control+Home');await hot('Control+h');await page.fill(query,'alpha');await page.fill(rep,'leaf');
 check('replace in test input only',await text('.lfCount')==='1 / 2'&&await fits());
 await shot('local-find-text');await click(button('all'));await hot('Escape');
 check('text field and program source stay independent',await value(stdin)==='first value\nleaf beta\nleaf'&&await src()===current,await value(stdin));
 await hot('Control+z');check('restore the full input',await value(stdin)==='first value\nalpha beta\nalpha');
 await hot('Control+g');await page.fill(query,'2:3');await hot('Enter');await page.keyboard.insertText('!');
 check('line and column inside textarea',await value(stdin)==='first value\nal!pha beta\nalpha',await value(stdin));
 await hot('Control+z');await chord(stdin,'Control+f');
 await page.fill(query,'notFound');check('no matches disables replace',await first(button('next')).isDisabled());
 await hot('Escape');check('Escape restores text focus',await first(stdin).evaluate(el=>el===document.activeElement));
 await focus(cm);
 const ignored=await page.evaluate(()=>{
   const field=document.querySelector('#editor .cm-content');
   function send(target,key,more={}){return target.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,ctrlKey:true,...more}))}
   return [
     send(document.body,'d'),send(document.body,'f'),send(document.body,'h'),send(document.body,'g'),
     send(field,'d',{isComposing:true}),send(field,'d',{keyCode:229,isComposing:true})
   ];
 });
 check('shortcut scope and IME guard',ignored.every(Boolean)&&await src()===current&&!await isOpen(),ignored);
 if(notes){
   await typing(notes,'blue sky 中文');await hot('Control+a');await hot('Shift+F3');
   check('notes case change leaves non-Latin text intact',await value(notes)==='Blue Sky 中文',await value(notes));
   await hot('Control+z');await hot('Control+Home');await chord(notes,'Control+h');
   await page.fill(query,'blue');await page.fill(rep,'oceans');await click(button('all'));await hot('Escape');
   check('replace in notes',await value(notes)==='oceans sky 中文');
   await hot('Control+z');check('one undo in notes',await value(notes)==='blue sky 中文');
 }
 await chord(cm,'Control+h');await page.fill(query,'red');
 for(const [w,h] of [[1024,620],[748,500],[390,730]]){
   await resize(w,h);check('compact panel '+w,await fits());
 }
 await resize(wide,height);await hot('Escape');
 check('dismissed panel releases its controls',!await isOpen());
}

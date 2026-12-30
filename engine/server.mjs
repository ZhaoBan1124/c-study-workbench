import {DatabaseSync} from 'node:sqlite';
import {maxRequest,services,releaseVersion} from './companion.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path,{resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import {existsSync} from 'node:fs';
import {Study} from './storage.mjs';
import {Accounts} from './accounts.mjs';
import {convertWorkbench,previousProfiles} from './transition.mjs';
import * as course from './course.mjs';
import {Judge} from './judge.mjs';
const base=path.dirname(fileURLToPath(import.meta.url)),web=path.join(base,'../web');
const bank=['theory','problems'].flatMap(name=>JSON.parse(fs.readFileSync(path.join(base,name+'.json'),'utf8')));
if(bank.length!==433||new Set(bank.map(q=>q.id)).size!==433)throw Error('The built-in library is incomplete.');
const kind='suite';
const allowed=new Map([['','text/html; charset=utf-8'],['index.html','text/html; charset=utf-8'],['app.js','text/javascript; charset=utf-8'],['english.js','text/javascript; charset=utf-8'],['style.css','text/css; charset=utf-8'],['mark.svg','image/svg+xml'],['mono.woff2','font/woff2'],
  ['member-a.jpg','image/jpeg'],['member-b.png','image/png'],
  ['member-card.png','image/png'],['member-frames.png','image/png']]);

export async function start(folder,language='en'){
 const dataDir=path.resolve(folder);
 fs.mkdirSync(dataDir,{recursive:true});
 const stateFile=path.join(dataDir,'local.json');
 if(fs.existsSync(stateFile)){
   let live=false;
   try{
     const previous=JSON.parse(fs.readFileSync(stateFile,'utf8'));
     if(Number.isInteger(previous.port)&&previous.port>1023&&previous.port<=65535&&/^[0-9a-f-]{36}$/.test(previous.key)){
       const response=await fetch('http://127.0.0.1:'+previous.port+'/'+previous.key+'/api/ping',{redirect:'error',signal:AbortSignal.timeout(1200)});
       live=response.ok&&(await response.json()).kind==='suite';
     }
   }catch{}
   if(live)throw Error('Close the other app using this profile folder first.');
 }
 const accounts=new Accounts(dataDir,(file,owner)=>new Study(file,bank,kind,owner));
 if(language==='en'&&accounts.info().first&&!accounts.one("SELECT 1 FROM sqlite_master WHERE name='display_language' AND type='table'"))accounts.setLanguage('en');
 const previous=previousProfiles(dataDir,accounts);
 const judge=new Judge();
 const key=randomUUID(),prefix='/'+key+'/';
 let port=0,closing=false,activeRun=null,assisting=null;
async function body(req,large=false){
  let size=0,parts=[];
  for await(const chunk of req){
    size+=chunk.length;
    if(size>(large?maxRequest:9*1024*1024))throw Error('请求太大，单次最多 9 MiB。');
    parts.push(chunk)
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8')||'{}');
}
// Grading an exam must not steal the runner from an open practice page.
let examJudge;
async function settle(study,ex) {
 if(!ex?.pendingAt||ex.ended)return ex;

 if(closing||accounts.study!==study)throw Error('当前账号已切换。');
 examJudge??=new Judge();
 return study.gradePending(ex.id,examJudge);
}
const workspace=services('desktop',()=>{
  const s=accounts.study;if(!s)return null;
  return {life:s.life,session:accounts.active.ticket,name:accounts.active.name,
    busy:()=>!!(activeRun||s.grading||s.one('SELECT 1 FROM exams WHERE finished=0 AND json_extract(info,\'$.pendingAt\') IS NOT NULL')),
    exam:()=>!!s.one('SELECT 1 FROM exams WHERE finished=0'),
    convert:(edition,data)=>edition==='workbench'?convertWorkbench(data,s):null,
    read:()=>s.snapshot(accounts.language()),validate:data=>s.validateSnapshot(data),replace:data=>s.restoreSnapshot(data,accounts)};
});
async function dispatch(op,b,ticket){
  if(op==='auth/boot'){
    const result=accounts.boot(ticket);
    if(result.first&&previous?.any())result.first=false;
    return result;
  }
  if(op==='auth/language'){
    if(accounts.active&&!accounts.isOpen(ticket))throw Object.assign(Error('请先登录本地账号。'),{status:401});
    if(!Object.hasOwn(b,'language'))return {language:accounts.language()};
    if(activeRun||accounts.study?.grading)throw Error('请先结束当前评测。');
    return accounts.setLanguage(b.language);
  }
  if(op==='auth/register'||op==='auth/login')return previous?previous.sign(b,op==='auth/register'):accounts.login(b,op==='auth/register');
  if(!accounts.isOpen(ticket))throw Object.assign(Error('请先登录本地账号。'),{status:401});
  const study=accounts.study;
  if(op.startsWith('workspace/')){
    if(op==='workspace/restore'&&assisting){
      await assisting.catch(()=>{});
      if(study!==accounts.study||!accounts.isOpen(ticket))return {issue:'session'};
    }
    return workspace.request(op.slice(10),b);
  }
  if(['state','summary','exam/start'].includes(op)){
    await settle(study,study.active());
    if(accounts.study!==study||!accounts.isOpen(ticket))throw Error('当前账号已切换。');
  }
  if(op==='auth/status'){
    const active=study.active();
    return {exam:active?.id||null,grading:!!(study.grading||active?.pendingAt)};
  }
  if(op==='auth/user')return accounts.details();
  if(op==='auth/auto')return accounts.toggle(b.auto);
  if(op==='auth/delete'||op==='auth/exit'||op==='auth/password'){
    if(activeRun||study.grading)throw Error('请先结束当前评测。');
    // A passive hint can finish while the learner confirms the action.
    if(assisting){
      await assisting.catch(()=>{});
      if(accounts.study!==study||!accounts.isOpen(ticket))throw Error('当前账号已切换。');
      if(activeRun||study.grading)throw Error('请先结束当前评测。');
    }
  }
  if(op==='auth/delete'){
    const result=accounts.deleteCurrent(b);workspace.clear();return result;
  }
  if(op==='auth/exit'||op==='auth/password'){
    const r=op==='auth/exit'?accounts.logout(b.keepExam):accounts.change(b);workspace.clear();return r;
  }
  switch(op){
    case 'activity':return study.activity(b.day);
    case 'learn/visit':return course.visitCourse(study,b);
    case 'learn/open':return course.readCourse(study,b);
    case 'learn/save':return course.saveCourse(study,b);
    case 'learn/mark':return course.markCourse(study,b);
    case 'learn/plan':return course.coursePlan(study,b);
    case 'state':return study.state();
    case 'summary':{
      const active=study.active();
      const summary={active,exams:study.examList(),progress:study.progress(),pendingResult:study.pendingResult()};
      if(b.resumePractice===true)summary.session=study.practiceSession();
      return summary;
    }
    case 'progress':return study.progress();
    case 'progress/reset':
      if(activeRun||accounts.study?.grading)throw Error('请先结束当前评测。');
      return study.resetQuestion(b.id);
    case 'learn/reset':
      if(activeRun||accounts.study?.grading)throw Error('请先结束当前评测。');
      return course.resetLesson(study,b);
    case 'history':return study.history(b);
    case 'detail':return study.detail(b.id);
    case 'pref':return study.set(b.key,b.value);
    case 'star':return study.star(b.id,b.active);
    case 'import':return study.supplement(b.rows,b.filename);
    case 'libraries':return study.libraryGroups();
    case 'library/delete':
      if(activeRun||assisting||study.grading)throw Error('请先结束当前评测。');
      return study.removeLibrary(b);
    case 'answer/set':return study.checkSet(b);
    case 'answer':return study.answer(b);
    case 'exam/start':return study.startExam(b);
    case 'exam/load':return settle(study,study.exam(b.id));
    case 'exam/save':return settle(study,study.saveExam(b));
    case 'exam/finish':return settle(study,study.saveExam(b,true));
    case 'draft/save':return study.draft(b.id,b.code,b.input);
    case 'draft/load':{
      const d=study.one('SELECT code,stamp,stdin FROM drafts WHERE qid=?',b.id)||{};
      if(course&&(b.id==='@scratch'||study.index.get(b.id)?.lab)){const {plan}=course.coursePlan(study,{qid:b.id});if(plan)d.plan=plan}
      if(d.code){
        const last=study.one('SELECT id,answer FROM current_attempts WHERE qid=? ORDER BY id DESC LIMIT 1',b.id);
        if(last&&JSON.parse(last.answer)===d.code)d.feedback=study.detail(last.id).details;
      }
      return d;
    }
    case 'assist': {
      if(!judge||!study.get(b.id).lab)throw Error('请选择编程题。');
      if(activeRun||assisting)return {skipped:true};
      const task=judge.run(study.get(b.id),b.code,'inspect');
      assisting=task;
      try{return await task}finally{assisting=null}
    }
    case 'learn/run':
    case 'run': {
      const lesson=op==='learn/run';
      if(!lesson&&!['custom','sample','judge'].includes(b.mode))throw Error('未知运行模式。');
      if(!judge)throw Error('请打开编程题程序。');
      if(activeRun)throw Error('另一次评测还在执行。');
      const {q,mode}=lesson?course.courseTask(b):{q:study.get(b.id),mode:b.mode};
      if(!lesson&&(q.scratch||q.lesson)&&mode!=='custom')throw Error('这里仅支持自定义运行。');
      if(!lesson&&!q.lab)throw Error('只能在编程题中运行代码。');
      const controller=new AbortController();activeRun={controller,id:b.runId};
      try{
        if(assisting)await assisting.catch(()=>{});
        if(controller.signal.aborted)return {stopped:true};
        if(!accounts.isOpen(ticket))throw Error('当前账号已切换。');
        const r=await judge.run(q,b.code,mode,b.input||'',controller.signal);
        if(controller.signal.aborted)return {stopped:true};
        if(lesson)return course.courseResult(study,b,r);
        const attempt=study.logCode(q.id,mode,b.code,r);
        return {result:r,attempt,progress:study.progress()};
      }catch(e){if(controller.signal.aborted)return {stopped:true};throw e}finally{activeRun=null}
    }
    case 'stop':if(activeRun&&b.runId===activeRun.id)activeRun.controller.abort();return {ok:true};
    case 'backup': {
      const name='学习记录-'+new Date().toISOString().replace(/\D/g,'').slice(0,14)+'-'+randomUUID().slice(0,4)+'.sqlite3';
      const dest=path.join(path.dirname(accounts.profile(accounts.active.id)),name);
      study.backupTo(dest);return {name,path:dest,size:fs.statSync(dest).size};
    }
    case 'quit':setTimeout(()=>{stop();if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))process.exit(0)},220);return {ok:true};
    default:throw Error('本地服务不支持此操作。');
  }
}
const server=http.createServer(async(req,res)=>{
  const send=(obj,status=200)=>{
    if(!res.writableEnded){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
  };
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  const here='127.0.0.1:'+port;
  if(closing||req.headers.host!==here||!req.url.startsWith(prefix))return send({error:'请使用目录中的启动程序打开。'},403);
  const route=req.url.slice(prefix.length).split('?')[0];
  try{
    if(req.method==='GET'){
      if(route.startsWith('archive/')&&workspace.send(route,res))return;
      if(route==='api/ping'){return send({kind,now:Date.now()})}

      if(!allowed.has(route))return send({error:'找不到文件。'},404);

      const index=!route||route==='index.html';
      const locale=index&&accounts.language()==='en';
      const bytes=fs.readFileSync(path.join(web,locale?'english.html':route||'index.html'));
      res.writeHead(200,{'Content-Type':allowed.get(route)});return res.end(bytes);
    }
    if(req.method!=='POST'||!route.startsWith('api/')||req.headers.origin!=='http://'+here||
         req.headers['x-study']!=='local'||!req.headers['content-type']?.startsWith('application/json'))return send({error:'仅允许本地应用请求。'},403);

    const b=await body(req,route==='api/workspace/preview'&&accounts.isOpen(req.headers['x-study-session']));
    const val=await dispatch(route.slice(4),b,req.headers['x-study-session']);
    send(val);
  }catch(err){
    // Keep implementation details and local file paths out of learner-facing errors.
    let msg=err instanceof SyntaxError?'数据格式不正确。':String(err.message||err).slice(0,1500);
    if(err.code==='ENOSPC'||err.errcode===13)msg='磁盘空间不足，请释放空间后重试。';
    else if(['EACCES','EPERM','EBUSY','EROFS','ENOENT'].includes(err.code)||[5,6,8,14].includes(err.errcode))
       msg='暂时无法访问学习文件，请检查文件是否被占用，以及文件夹是否可写。';
    else if(err.code||!/\p{Script=Han}/u.test(msg)||err instanceof TypeError||err instanceof RangeError)
       msg='操作未完成。请先保留当前内容，检查可用空间后重试。';
    send({error:msg},err.status===401?401:400);
  }
});
server.requestTimeout=30000;server.headersTimeout=10000;server.keepAliveTimeout=3000;
server.on('clientError',(_,sock)=>sock.destroy());

function close(){
  if(closing)return;closing=true;
  try{if(JSON.parse(fs.readFileSync(stateFile,'utf8')).key===key)fs.unlinkSync(stateFile)}catch{}
  activeRun?.controller.abort();judge.close();examJudge?.close();clearInterval(tick);
  workspace.clear();accounts.close();
  server.close();server.closeAllConnections();
}
function stop(){close()}
const tick=setInterval(()=>{
  if(accounts.study)settle(accounts.study,accounts.study.active()).catch(()=>{});
},20000);
tick.unref();
return new Promise((ok,fail)=>{
  server.once('error',e=>{close();fail(e)});
  server.listen(0,'127.0.0.1',()=>{
    try{
      port=server.address().port;
      fs.writeFileSync(stateFile+'.'+key,JSON.stringify({kind,port,key,pid:process.pid}),{flag:'wx'});
      fs.renameSync(stateFile+'.'+key,stateFile);
      ok({url:'http://127.0.0.1:'+port+prefix,close});
    }catch(e){close();fail(e)}
  });
});
}
// Marked installations retain their own directories. Legacy shared installs
// continue to use the same path as their installer and removal helper.
export function profileDirectory(local,channel){
  if(channel==='stable')return join(local,'CStudyWorkbench','profiles');
  if(channel==='development')return join(local,'CStudyWorkbench','development');
  if(channel!=='preview')throw new Error('Invalid channel');
  const current=join(local,'CStudyWorkbenchPreview','profiles');
  const old=join(local,'CStudyWorkbenchDemo','profiles');
  return !existsSync(current)&&(existsSync(join(old,'workbench.sqlite3'))||existsSync(join(old,'账号.sqlite3')))?old:current;
}
// Only an unmarked stable portable copy imports the previous portable store.
// Stage managed databases, recover any journal in the copy, and never replace
// an existing profile. Automatic sign-in files are specific to the old path.
export function portableProfile(local){
  const destination=profileDirectory(local,'stable');
  const previous=profileDirectory(local,'preview');
  const parent=path.dirname(destination);
  const exists=p=>fs.lstatSync(p,{throwIfNoEntry:false});
  const safeDir=p=>{
    const st=exists(p);
    if(st&&(!st.isDirectory()||st.isSymbolicLink()))throw Error('Invalid profile directory');
    return !!st;
  };
  safeDir(parent);
  if(safeDir(destination))return destination;
  if(!safeDir(path.dirname(previous))||!safeDir(previous))return destination;
  const catalogs=['账号.sqlite3','workbench.sqlite3'].filter(n=>exists(join(previous,n)));
  if(!catalogs.length)return destination;
  if(exists(join(previous,'local.json'))){
    let pid;
    try{pid=JSON.parse(fs.readFileSync(join(previous,'local.json'),'utf8')).pid}catch{}
    if(Number.isSafeInteger(pid)&&pid>0){
      try{process.kill(pid,0);throw Error('Close the previous application before upgrading')}
      catch(e){if(e.code!=='ESRCH')throw e}
    }
  }
  fs.mkdirSync(parent,{recursive:true});
  const staging=fs.mkdtempSync(join(parent,'.upgrade-'));
  function copyDatabase(relative){
    const source=join(previous,relative),output=join(staging,relative);
    fs.mkdirSync(path.dirname(output),{recursive:true});
    for(const suffix of ['','-wal','-journal']){
      const src=source+suffix,info=exists(src);
      if(!info&&suffix)continue;
      if(!info?.isFile()||info.isSymbolicLink()||info.nlink!==1||(!suffix&&!info.size))
        throw Error('Invalid profile database');
      fs.copyFileSync(src,output+suffix,fs.constants.COPYFILE_EXCL);
      const after=fs.statSync(src);
      if(after.mtimeMs!==info.mtimeMs||after.size!==info.size||fs.statSync(output+suffix).size!==info.size)
        throw Error('Profile changed while upgrading');
    }
    const db=new DatabaseSync(output);
    try{
      if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Invalid profile copy');
    }finally{db.close()}
  }
  try{
    for(const catalog of catalogs){
      copyDatabase(catalog);
      const legacy=catalog==='workbench.sqlite3',group=legacy?'libraries':'用户';
      const root=join(previous,group);
      if(!safeDir(root))continue;
      const names=legacy?/^library\.sqlite3$/i:/^(?:进度|导入题库|学习记录-\d{14}-[a-f\d]{4})\.sqlite3$/i;
      for(const id of fs.readdirSync(root)){
        if(!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))continue;
        const dir=join(root,id);
        if(!safeDir(dir))throw Error('Missing profile directory');
        for(const name of fs.readdirSync(dir))if(names.test(name))copyDatabase(join(group,id,name));
      }
    }
    if(exists(destination))throw Error('Profile already exists');
    fs.renameSync(staging,destination);
  }catch(err){
    fs.rmSync(staging,{recursive:true,force:true,maxRetries:3});
    throw err;
  }
  return destination;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const desktop=process.argv.includes('--desktop');
  const explicit=process.argv.find(s=>s.startsWith('--profile='))?.slice(10);
  const appRoot=resolve(base,'../..');
  const previousMarker=join(appRoot,'CStudy.install'),localMarker=join(appRoot,'Workbench.profile');
  const owned=desktop&&!process.env.CW_TEST_ROOT&&existsSync(join(appRoot,'Workbench.install'))&&
    fs.readFileSync(join(appRoot,'Workbench.install'),'utf8')==='CStudyWorkbench-Demo-x64-v1';
  const earlier=owned&&existsSync(previousMarker)&&fs.readFileSync(previousMarker,'utf8').trim()==='CStudy.Demo.Desktop.x64'&&
    existsSync(join(appRoot,'C语言复习.exe'))&&existsSync(join(appRoot,'程序'));
  const local=owned&&existsSync(localMarker)&&fs.readFileSync(localMarker,'utf8')==='CStudyProfiles-v1';
  try {
    const root=process.env.LOCALAPPDATA||join(homedir(),'.local','share');
    const data=explicit||(earlier||local?join(appRoot,'学习数据'):
      !desktop?profileDirectory(root,'development'):
      owned||releaseVersion.includes('-')?profileDirectory(root,'preview'):portableProfile(root));
    const lang=process.argv.includes('--initial-language=zh-CN')?'zh-CN':'en';
    const app=await start(data,lang);
    if(desktop){
      process.stdin.on('end',()=>{app.close();process.exit(0)});
      process.stdin.on('data',()=>{app.close();process.exit(0)});
      process.stdin.resume();
    }
    for(const name of ['SIGINT','SIGTERM'])process.on(name,()=>{app.close();process.exit(0)});
    console.log(app.url.startsWith('http://127.0.0.1:')?'READY '+app.url:'');
  }catch{
    console.error('Could not start the local app.');
    process.exitCode=1;
  }
}

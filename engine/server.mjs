import {maxRequest,services} from './companion.mjs';
import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {readFileSync,existsSync} from 'node:fs';
import {Desk} from './store.mjs';
import {Judge} from './judge.mjs';
import {check, InputError, coding, theory, MAX_BYTES} from './library.mjs';

const files=new Map([['','text/html'],['app.js','text/javascript'],['style.css','text/css']]);
const root=fileURLToPath(new URL('../web/',import.meta.url));
const headers={
  'Cache-Control':'no-store',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
};
async function body(req,large=false) {
  const chunks=[];let length=0;
  for await(const chunk of req){
    length+=chunk.length;
    check(length<=(large?maxRequest:MAX_BYTES+1024),'The import limit is 8 MiB.');
    chunks.push(chunk);
  }
  try {
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
    if(data&&typeof data==='object'&&!Array.isArray(data))return data;
  }catch{}
  throw new InputError('Expected UTF-8 JSON.');
}
export function start(folder){
  const pages=new Map([...files.keys()].map(f=>[f,readFileSync(join(root,f||'index.html'))]));
  const desk=new Desk(folder),judge=new Judge();
  const base='/'+randomUUID()+'/';
  let address, running=null,closed=false;
  const grader=new Judge();
  const settle=async data=>{
    const result=desk.examAction(data);
    return result.sealed?desk.gradePending(result.key,grader):result;
  };
  const workspace=services('workbench',()=>desk.owner?{
    life:desk.life,session:desk.session,name:desk.one('SELECT name FROM profile WHERE id=?',desk.owner).name,
    busy:()=>!!(running||desk.grading||desk.currentExam()?.sealed),
    exam:()=>!!desk.currentExam(),read:()=>desk.snapshot(),validate:data=>desk.validateSnapshot(data),replace:data=>desk.restoreSnapshot(data)
  }:null);
  async function call(path,data,req,res){
    if(path==='home')return desk.home();
    check(req.headers['x-desk']===desk.session,'This session changed. Reload the window.');
    if(path==='sign')return desk.sign(data);
    check(desk.owner,'Sign in first.');
    if(path.startsWith('workspace/'))return workspace.request(path.slice(10),data);
    const {id}=data;
    switch(path){
      case 'profile-status':{
        const paper=desk.currentExam();
        return {exam:paper?.key||null,grading:!!(desk.grading||paper?.sealed)};
      }
      case 'delete-account':
        check(!running&&!desk.grading,'Stop the program or wait for grading to finish before deleting your account.');
        workspace.clear();return desk.deleteCurrent(data);
      case 'logout':check(!running&&!desk.grading,'Stop the program before signing out.');workspace.clear();return desk.signOut(data.keepExam);
      case 'settings':return desk.preferences(data);
      case 'import':return desk.import(data);
      case 'import-file':return desk.import(data.library,data.filename);
      case 'libraries':return desk.libraryGroups();
      case 'delete-library':
        check(!running&&!desk.grading,'Stop the program or wait for grading to finish.');
        return desk.removeLibrary(data);
      case 'visit':return desk.visit(id);
      case 'week':return desk.activity();
      case 'grade-set':return desk.gradeSet(data.ids);
      case 'open':{
        const q=desk.item(id);
        return {q,draft:desk.state(q)};
      }
      case 'edit':return desk.edit(id,data);
      case 'history':return desk.history(data.item,data.before);
      case 'detail':return desk.detail(id);
      case 'answer':{
        const q=desk.item(id);
        check(theory.includes(q.kind)||q.kind==='lesson','Choose a question or lesson.');
        return desk.transaction(()=>({verdict:desk.mark(q,q.kind==='lesson'?'lesson':'quiz',data.answer)}));
      }
      case 'start':return desk.startExam(data);
      case 'exam':return settle(data);
      case 'stop':running?.abort();return {stopped:true};
      case 'run':{
        const q=desk.item(id);
        const {source,input,mode}=data;
        check(!running,'A program is already running.');
        check([...coding,'lesson','scratch'].includes(q.kind),'Select a coding exercise.');
        check(['custom','sample','judge','inspect'].includes(mode),'Unknown action.');
        if(!coding.includes(q.kind))check(mode==='custom'||mode==='inspect','Choose a problem to run tests.');
        if(mode==='sample')check(q.samples.length,'No samples are available.');
        check(typeof source==='string'&&source.trim()&&Buffer.byteLength(source)<=16384&&
          typeof input==='string'&&Buffer.byteLength(input)<=65536,'Enter C code up to 16 KiB and input up to 64 KiB.');
        desk.edit(id,{source,input});
        const job=running=new AbortController();
        const cancel=()=>job.abort();
        res.once('close',cancel);
        try{
          const result=await judge.run({samples:[],tests:[],...q},source,mode,input,job.signal);
          if(job.signal.aborted)throw new InputError('Run stopped.');
          if(mode!=='inspect')desk.recordRun(q,mode,result,source,input);
          return result;
        }catch(err){
          if(job.signal.aborted)throw new InputError('Run stopped.');
          throw err;
        }finally{res.off('close',cancel);running=null}
      }
      default:throw new InputError('Unknown action.');
    }
  }
  const srv=createServer({requestTimeout:30000,headersTimeout:10000},async(req,res)=>{
    const json=(code,value)=>{
      if(!res.destroyed&&!res.headersSent){
        res.writeHead(code,{...headers,'Content-Type':'application/json; charset=utf-8'});
        res.end(JSON.stringify(value));
      }
    };
    try{
      if(closed||req.headers.host!==address||!req.url.startsWith(base))return json(404,{error:'Unavailable'});
      const route=req.url.slice(base.length);
      if(req.method==='GET'&&route.startsWith('archive/')){
        for(const [name,value]of Object.entries(headers))res.setHeader(name,value);
        if(workspace.send(route,res))return;
        return json(404,{error:'Unavailable'});
      }
      if(req.method==='GET'&&files.has(route)){
        res.writeHead(200,{...headers,'Content-Type':files.get(route)+'; charset=utf-8'});
        return res.end(pages.get(route));
      }
      if(req.method!=='POST'||!route.startsWith('api/')||req.headers.origin!=='http://'+address||
         req.headers['content-type']!=='application/json')return json(403,{error:'Local app only'});
      const result=await call(route.slice(4),await body(req,route==='api/workspace/preview'&&desk.owner&&req.headers['x-desk']===desk.session),req,res);
      json(200,result);
    }catch(e){
      if(e instanceof InputError)json(400,{error:e.message});
      else json(500,{error:'The local operation failed. Check the available space and try again.'});
    }
  });
  const timer=setInterval(()=>{
    if(closed||!desk.owner||desk.grading)return;
    const e=desk.currentExam();
    if(e&&(e.sealed||Date.now()>=e.until))settle({key:e.key}).catch(()=>{});
  },2500);
  timer.unref();
  const close=()=>{
    if(closed)return;
    closed=true;clearInterval(timer);workspace.clear();running?.abort();judge.close();grader.close();srv.close();srv.closeAllConnections();desk.close();
  };
  return new Promise((resolveStart,reject)=>{
    srv.once('error',error=>{close();reject(error)});
    srv.listen(0,'127.0.0.1',()=>{
      address='127.0.0.1:'+srv.address().port;
      resolveStart({url:'http://'+address+base,close});
    });
  });
}
// Reuse an existing preview profile in place, with no implicit copying
// between Windows users or release channels. New previews have their own root.
export function profileDirectory(local,channel){
  if(channel==='stable')return join(local,'CStudyWorkbench','profiles');
  if(channel==='development')return join(local,'CStudyWorkbench','development');
  if(channel!=='preview')throw new Error('Invalid channel');
  const current=join(local,'CStudyWorkbenchPreview','profiles');
  const old=join(local,'CStudyWorkbenchDemo','profiles');
  return !existsSync(current)&&existsSync(join(old,'workbench.sqlite3'))?old:current;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const desktop=process.argv.includes('--desktop');
  const data=profileDirectory(process.env.LOCALAPPDATA||join(homedir(),'.local','share'),desktop?'preview':'development');
  try {
    const app=await start(data);
    if(desktop){
      process.stdin.on('end',()=>{app.close();process.exit(0)});
      process.stdin.on('data',()=>{app.close();process.exit(0)});
      process.stdin.resume();
    }
    for(const name of ['SIGINT','SIGTERM'])process.on(name,()=>{app.close();process.exit(0)});
    console.log((desktop?'READY ':'Open in your browser  ')+app.url);
  }catch{
    console.error('Could not start the local app.');
    process.exitCode=1;
  }
}

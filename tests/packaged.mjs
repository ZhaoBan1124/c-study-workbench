import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {resolve,join,basename,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {realpathSync} from 'node:fs';
import {start} from '../build/payload/engine/server.mjs';
import {library,source} from './fixtures.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const tmp=realpathSync.native(process.env.CW_TEST_ROOT);
assert.equal(dirname(tmp),realpathSync.native(tmpdir()));
assert.match(basename(tmp),/^cw-check-[0-9a-f]{32}$/);
process.env.LOCALAPPDATA=tmp;
const original=join(tmp,'Study Book 中文 candidate');
const accountFolder=join(original,'学习数据');
assert(existsSync(join(original,'Workbench.profile')));
const credentials={name:'Workbench',password:randomUUID()};
let web=await start(accountFolder);
try{
  let session;
  async function call(action,payload={}){
    const reply=await fetch(web.url+'api/'+action,{method:'POST',headers:{
      'Content-Type':'application/json','Origin':new URL(web.url).origin,'X-Study':'local','X-Study-Session':session||''
    },body:JSON.stringify(payload)});
    assert.equal(reply.status,200);
    const value=await reply.json();
    if(value.ticket)session=value.ticket;
    return value;
  }
  assert.equal((await call('auth/boot')).first,true);
  await call('auth/register',{...credentials,auto:true});
  const {bank}=await call('state');
  assert.equal(bank.filter(q=>!q.lab).length,319);
  assert.equal(bank.filter(q=>q.lab).length,114);
  assert.equal((await call('libraries')).length,0);
  await call('draft/save',{id:'@scratch',code:source,input:'109'});
  const input=await call('run',{id:'@scratch',code:source,mode:'custom',input:'109'});
  assert.equal(input.result.verdict,'OK');
  assert.equal(input.result.cases[0].stdout,'ribbon.109\n');
  assert.equal((await call('import',{rows:library()})).added,7);
  const qs=(await call('state')).bank.filter(q=>q.imported);
  const pin=qs.find(q=>q.no==='pin');
  assert.equal((await call('run',{id:pin.id,code:pin.reference,mode:'judge',input:''})).result.verdict,'AC');
  assert.equal((await call('answer',{id:qs.find(q=>q.no==='ink').id,value:'B'})).pass,true);
  const digits=bank.find(q=>q.id==='2_7_2');
  const answer='#include <stdio.h>\nint main(void){printf("152 = 2 + 5*10 + 1*100");return 0;}';
  for(const [mode,code,verdict,passed] of [['sample',answer,'OK',1],['judge',answer,'WA',1],['judge',digits.reference,'AC',4]]){
    const r=await call('run',{id:digits.id,code,mode,input:''});
    assert.equal(r.result.verdict,verdict);
    assert.equal(r.result.passed,passed);
    if(mode==='judge'){
      assert.equal(r.result.total,4);
      assert.equal(r.progress.stats.find(row=>row.qid===digits.id).ok,verdict==='AC'?1:0);
    }else assert(!r.progress.stats.some(row=>row.qid===digits.id));
  }
  console.log('Packaged calculator: demonstration only, literal answer rejected, computed answer accepted.');
  await call('workspace/seen');await call('workspace/leave');
  console.log('Packaged engine passed 433 built-ins, scratchpad, import, function and quiz checks.');
  if(process.argv.includes('--native')){
    web.close();
    web=await start(accountFolder);
    const p=spawn(resolve('build/WindowCheck.exe'),[web.url],{windowsHide:true,stdio:'inherit',timeout:100000,
      env:{...process.env,LOCALAPPDATA:tmp,WEBVIEW2_USER_DATA_FOLDER:join(tmp,'view')}});
    const [code]=await once(p,'close');
    assert.equal(code,0,'Native window test failed');
  }
}finally{web.close()}

// Use only the test-created account. Verify the real installer helper, then
// launch the installed service in both folders without naming a profile path.
const target=join(tmp,'中文 & test','C Study Workbench');
const fresh=join(tmp,'New folder','C Study Workbench');
const list=d=>Object.fromEntries(readdirSync(d,{recursive:true}).filter(k=>k.endsWith('.sqlite3')).map(k=>[k,createHash('sha256').update(readFileSync(join(d,k))).digest('hex')]));
const before=list(accountFolder);
assert(Object.keys(before).length>=3);
writeFileSync(join(accountFolder,'unrelated.txt'),'keep here');
function apply(args,status=0){
 const p=spawnSync(resolve('build/Install.exe'),args,{windowsHide:true,timeout:90000,env:{...process.env,LOCALAPPDATA:tmp}});
 if(p.error)throw p.error;
 assert.equal(p.status,status,'Installation helper / '+args.length+' arguments');
}
apply(['--check-move',original,target]);
assert(!existsSync(target));
apply([target,'--migrate',original]);
assert.deepEqual(list(join(target,'学习数据')),before);
assert(!existsSync(join(target,'学习数据','unrelated.txt')));
apply(['--check-move',original,target],31);
apply([fresh]);
assert(!existsSync(join(fresh,'学习数据')));
async function probe(root,expectEmpty){
 const app=join(root,'app');
 const env={...process.env,LOCALAPPDATA:join(tmp,'independent')};
 delete env.CW_TEST_ROOT;
 const p=spawn(join(app,'node.exe'),['--no-warnings',join(app,'engine/server.mjs'),'--desktop'],{env,cwd:app,windowsHide:true,stdio:['pipe','pipe','inherit'],timeout:35000});
 const stopped=once(p,'exit');
 try{
   const [line]=await once(createInterface({input:p.stdout}),'line');
   assert(line.startsWith('READY http://127.0.0.1:'));
   const url=line.slice(6);let ticket='';
   async function call(path,data={}){
     const req=await fetch(url+'api/'+path,{method:'POST',headers:{Origin:new URL(url).origin,'Content-Type':'application/json','X-Study':'local','X-Study-Session':ticket},body:JSON.stringify(data)});
     assert.equal(req.status,200); const j=await req.json();if(j.ticket)ticket=j.ticket;return j;
   }
   assert.equal((await call('auth/boot')).first,expectEmpty);
   if(!expectEmpty){
      await call('auth/login',credentials);
      assert.equal((await call('state')).bank.length,440);
      assert.equal((await call('libraries')).length,1);
      assert((await call('draft/load',{id:'@scratch'})).code.includes('main'));
   }
 }finally{p.stdin.end();const [code]=await stopped;assert.equal(code,0)}
}
await probe(target,false);
await probe(fresh,true);
assert.deepEqual(list(accountFolder),before);
console.log('PASS moving and declining old data, independent profiles, no overwrite and unchanged source.');

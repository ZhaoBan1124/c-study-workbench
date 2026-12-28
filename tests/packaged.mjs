import {spawn} from 'node:child_process';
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
const web=await start(join(tmp,'packaged'));
try{
  let session;
  async function call(action,payload={}){
    const reply=await fetch(web.url+'api/'+action,{method:'POST',headers:{
      'Content-Type':'application/json','Origin':new URL(web.url).origin,'X-Desk':session||''
    },body:JSON.stringify(payload)});
    assert.equal(reply.status,200);
    const value=await reply.json();
    if(value.session)session=value.session;
    return value;
  }
  assert.equal((await call('home')).exists,false);
  const auth=await call('sign',{create:true,name:'Workbench',password:randomUUID(),automatic:true});
  assert.equal(auth.items.length,0);
  const input=await call('run',{id:'@scratch',source,mode:'custom',input:'109'});
  assert.equal(input.verdict,'OK');
  assert.equal(input.cases[0].stdout,'ribbon.109\n');
  assert.equal((await call('import',library())).inserted,7);
  const q=await call('open',{id:'pin'});
  assert.equal((await call('run',{id:'pin',source:q.q.solution,mode:'judge',input:''})).verdict,'AC');
  assert.equal((await call('answer',{id:'ink',answer:[1]})).verdict,'PASS');
  console.log('Packaged engine passed empty startup, scratchpad, import, function and quiz checks.');
  if(process.argv.includes('--native')){
    const p=spawn(resolve('build/WindowCheck.exe'),[web.url],{windowsHide:true,stdio:'inherit',timeout:100000,
      env:{...process.env,LOCALAPPDATA:tmp,WEBVIEW2_USER_DATA_FOLDER:join(tmp,'view')}});
    const [code]=await once(p,'close');
    assert.equal(code,0,'Native window test failed');
  }
}finally{web.close()}

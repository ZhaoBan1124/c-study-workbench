import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const directory=fileURLToPath(new URL('.',import.meta.url));
const COMPILER_MS=15000, LIMIT_MS=1200, SUITE_MS=12000;
const normalized=t=>String(t).replace(/\r\n?/g,'\n');
export const compare=(actual,expected,strictEnd=false)=>{
  const a=normalized(actual),b=normalized(expected);
  if(strictEnd&&b!==''&&a!==(b.endsWith('\n')?b:b+'\n'))return false;
  return a.replace(/\n$/,'')===b.replace(/\n$/,'');
};
function spawnUnit(role){
  const flags=role==='compiler'?['--max-old-space-size=320','--wasm-max-mem-pages=8192','--wasm-max-table-size=500000']:
       ['--max-old-space-size=96','--wasm-max-mem-pages=1024','--wasm-max-table-size=65536','--wasm-max-module-size=4194304'];
  const c=fork(directory+role+'.mjs',[],{cwd:directory,stdio:['ignore','ignore','pipe','ipc'],serialization:'advanced',
    windowsHide:true,execArgv:flags,env:{SystemRoot:process.env.SystemRoot||'C:\\Windows',LANG:'C'}});
  c.last='';c.stderr.on('data',d=>c.last=(c.last+d).slice(-1400));
  c.on('error',e=>{c.last=e.message});
  return c;
}
function ask(c,msg,ms,signal){
  if(signal?.aborted) throw Error('已停止运行');
  return new Promise((resolve,reject)=>{
    let settled=false;
    function stop(){finish(Error('已停止运行'));c.kill()}
    function die(){finish(Error('The compiler or runner stopped unexpectedly.'))}
    function got(data){finish(null,data)}
    function finish(err,x){
      if(settled)return;settled=true;clearTimeout(timer);
      c.off('message',got);c.off('exit',die);c.off('error',die);
      signal?.removeEventListener('abort',stop);err?reject(err):resolve(x);
    }
    const timer=setTimeout(()=>{finish(Object.assign(Error('运行超时'),{timeout:true}));c.kill()},ms);
    signal?.addEventListener('abort',stop,{once:true});
    c.once('message',got);c.once('exit',die);c.once('error',die);
    try{c.send(msg,e=>{if(e)finish(e)})}catch(e){finish(e)}
  });
}
export class Judge {
  compiler=null; runner=null;busy=false; expiry=0;
  close(){clearTimeout(this.expiry);this.compiler?.kill();this.compiler=null;this.runner?.kill();this.runner=null}
  async run(q,source,mode='judge',input='',signal){
    if(this.busy)throw Error('正在评测，请等待本次完成。');
    if(!['custom','sample','judge','inspect'].includes(mode))throw Error('未知运行模式');
    if(typeof source!=='string'||Buffer.byteLength(source)>16384||!source.trim()||source.includes('\0'))throw Error('请填写有效的 C 源码，最多 16 KiB。');
    if(typeof input!=='string'||Buffer.byteLength(input)>65536)throw Error('输入最多为 64 KiB。');
    this.busy=true;clearTimeout(this.expiry);
    const samples=q.samples;
    const cases=mode==='custom'?[{name:'stdin',source:'custom',input:normalized(input)}]:
                mode==='sample'?samples:[...q.samples,...q.tests];
    if(!cases.length&&mode!=='inspect'){this.busy=false;this.close();throw Error('No test cases are available.')}
    const res={mode,verdict:'AC',log:'',ms:0,compileMs:0,passed:0,total:cases.length,cases:[],limitMs:LIMIT_MS};
    try {
      const driver=q.driver;
      const full=driver?driver+'\n#line 1 "answer.c"\n'+source:source;
      if(!this.compiler?.connected)this.compiler=spawnUnit('compiler');
      let compiled;
      try{compiled=await ask(this.compiler,{source:full,inspect:mode==='inspect'},COMPILER_MS,signal)}
      catch(e){
        this.close();
        if(signal?.aborted)throw e;
        return {...res,verdict:'CE',log:e.timeout?'编译超过 15 秒，已中止。':'编译器退出。'+e.message};
      }
      res.compileMs=compiled.compileMs; res.log=compiled.log;
      if(mode==='inspect')return {mode,verdict:compiled.ok?'CHECKED':'CE',log:compiled.log,compileMs:compiled.compileMs,cases:[]};
      if(!compiled.wasm)return {...res,verdict:'CE'};
      const child=this.runner=spawnUnit('runner');
      const status=await ask(child,{wasm:compiled.wasm},5000,signal);
      if(!status.ready)return {...res,verdict:'RE',log:status.error||'模块加载失败。'};
      const cutoff=performance.now()+SUITE_MS;
      let produced=0;
      for(const test of cases){
        const remain=Math.min(LIMIT_MS,Math.max(1,Math.floor(cutoff-performance.now())));
        let outcome;const started=performance.now();
        let stdin=normalized(test.input);
        if(mode!=='custom' && stdin && !stdin.endsWith('\n'))stdin+='\n';
        try{
          outcome=await ask(child,{input:stdin},remain,signal);
          outcome.verdict=outcome.error?'RE':mode==='custom'?'OK':
            [test.output,...(test.alternatives||[])].some(value=>compare(outcome.stdout,value,q.strictEnd))?'AC':'WA';
        }catch(e) {
          if(signal?.aborted)throw e;
          outcome={verdict:e.timeout?'TLE':'RE',error:e.timeout?'本次执行超过 '+remain+' ms，已终止。':e.message,
                  stdout:'',stderr:'',ms:Math.round(performance.now()-started)};
        }
        produced+=Buffer.byteLength(outcome.stdout)+Buffer.byteLength(outcome.stderr);
        if(produced>1024*1024){outcome.verdict='RE';outcome.error='整组输出超过 1 MiB，本次评测已停止。'}
        res.cases.push({...test,...outcome});
        res.ms+=outcome.ms;
        if(['OK','AC'].includes(outcome.verdict))res.passed++;
        if(mode==='custom'||res.verdict==='AC'||['RE','TLE'].includes(outcome.verdict))res.verdict=outcome.verdict;
        if(['RE','TLE'].includes(outcome.verdict))break;
      }
      res.ms=+res.ms.toFixed(3);return res;
    }finally{
      this.runner?.kill();this.runner=null;this.busy=false;
      this.expiry=setTimeout(()=>this.close(),75000);this.expiry.unref();
    }
  }
}

import {submissionChecks,profile} from './checkpoints.mjs';
import {sourceRule,checkedDriver,substitute} from './requirements.mjs';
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
    function die(){finish(Error(c.last||'隔离进程已退出，可能超出资源限制。'))}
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
  compiler=null;runner=null;busy=false;expiry=0;
  close(){clearTimeout(this.expiry);this.compiler?.kill();this.compiler=null;this.runner?.kill();this.runner=null}
  async run(q,source,mode='judge',input='',signal){
    if(this.busy)throw Error('正在评测，请等待本次完成。');
    if(!['custom','sample','judge','inspect'].includes(mode))throw Error('未知运行模式');
    if(typeof source!=='string'||Buffer.byteLength(source)>16384||!source.trim()||source.includes('\0'))throw Error('请填写有效的 C 源码，最多 16 KiB。');
    if(typeof input!=='string'||Buffer.byteLength(input)>65536)throw Error('输入最多为 64 KiB。');
    const grading=mode==='judge',info=profile(q);
    const {extra,probes}=grading?submissionChecks(q,source):{extra:[],probes:[]};
    const samples=q.samples.length?q.samples:q.tests.slice(0,1);
    const hide=info&&!q.lessonKey&&q.samples.length;
    const cases=mode==='custom'?[{name:'自定义输入',source:'自定义',input:normalized(input)}]:
      mode==='sample'?samples:[...q.samples,...q.tests.map(t=>hide?{...t,hidden:true,check:'local'}:t),...extra];
    if(!cases.length&&mode!=='inspect')throw Error('没有可用的测试数据。');
    this.busy=true;clearTimeout(this.expiry);
    const res={mode,verdict:'AC',log:'',ms:0,compileMs:0,passed:0,total:cases.length+probes.length,cases:[],limitMs:LIMIT_MS};
    const rule=grading&&info?sourceRule(q):undefined;
    if(info){res.plan=info;res.judgeVersion=2}
    const driver=grading&&q.extraDriver?q.extraDriver:q.localDriver??q.driver;
    const checked=!!(grading&&info&&driver);
    const wrap=d=>d?d+'\n#line 1 "answer.c"\n':'';
    const prefix=wrap(checked?checkedDriver(driver):driver);
    const full=prefix+source;
    let produced=0;
    const compile=async(text,requirements)=>{
      if(!this.compiler?.connected)this.compiler=spawnUnit('compiler');
      try{
        const out=await ask(this.compiler,{source:text,inspect:mode==='inspect',rule:requirements,
          answerStart:Buffer.byteLength(prefix)},COMPILER_MS,signal);
        res.compileMs+=out.compileMs;
        return out;
      }catch(e){
        this.close();
        if(signal?.aborted)throw e;
        return {log:e.timeout?'编译超过 15 秒，已中止。':'编译器退出。'+e.message};
      }
    };
    const push=(test,outcome)=>{
      const {verdict,ms,error,issue}=outcome;
      // Never put withheld I/O (including a program's echo or stderr) in a reply or history.
      if(test.hidden){
        res.cases.push({hidden:true,check:test.check,rule:rule?.tag,source:'本地测试',
          name:'测试 '+(res.cases.length+1-q.samples.length),verdict,ms,error,issue});
      }else{
        const {completed,read,...details}=outcome;
        res.cases.push({...test,...details});
      }
      res.ms+=ms;
      if(['OK','AC'].includes(verdict))res.passed++;
      if(mode==='custom'||res.verdict==='AC'||['RE','TLE'].includes(verdict))res.verdict=verdict;
    };
    try{
      const compiled=await compile(full,rule);
      res.log=compiled.log;
      if(mode==='inspect')return {mode,verdict:compiled.ok?'CHECKED':'CE',log:res.log,compileMs:res.compileMs,cases:[]};
      if(!compiled.wasm)return {...res,verdict:'CE'};
      const child=this.runner=spawnUnit('runner');
      const load=async wasm=>{
        const status=await ask(child,{wasm},5000,signal);
        if(!status.ready){res.verdict='RE';res.log=status.error||'模块加载失败。'}
        return status.ready;
      };
      if(!await load(compiled.wasm))return res;
      let remaining=SUITE_MS;
      const execute=async test=>{
        const remain=Math.min(LIMIT_MS,Math.max(1,Math.floor(remaining)));
        let outcome;const started=performance.now();
        let stdin=normalized(test.input);
        if(mode!=='custom'&&stdin&&!stdin.endsWith('\n'))stdin+='\n';
        try{
          outcome=await ask(child,{input:stdin,driver:checked},remain,signal);
          outcome.verdict=outcome.error?'RE':mode==='custom'?'OK':
            [test.output,...(test.alternatives||[])].some(value=>compare(outcome.stdout,value,q.strictEnd))?'AC':'WA';
          if(!outcome.error&&checked&&(!outcome.completed||test.check==='contract'&&outcome.stdout!=='')){
            outcome.verdict='WA';outcome.issue=test.check==='contract'?'contract':'driver';
          }else if(grading&&(info||q.imported)&&stdin&&outcome.read===0&&!outcome.error){
            outcome.verdict='WA';outcome.issue='input';
          }
        }catch(e){
          if(signal?.aborted)throw e;
          outcome={verdict:e.timeout?'TLE':'RE',error:e.timeout?'本次执行超过 '+remain+' ms，已终止。':e.message,
                   stdout:'',stderr:'',ms:Math.round(performance.now()-started)};
        }
        remaining-=performance.now()-started;
        if(remaining<0&&!outcome.error){
          outcome.verdict='TLE';outcome.error='本次执行超过 '+SUITE_MS+' ms，已终止。';
        }
        produced+=Buffer.byteLength(outcome.stdout)+Buffer.byteLength(outcome.stderr);
        if(produced>1024*1024){outcome.verdict='RE';outcome.error='整组输出超过 1 MiB，本次评测已停止。'}
        push(test,outcome);
        return !['RE','TLE'].includes(outcome.verdict);
      };
      let running=true;
      for(const test of cases){
        running=await execute(test);
        if(!running)break;
      }
      if(running)for(const probe of probes){
        const test={input:'',...probe,hidden:true};
        if(compiled.requirement?.met===false){
          push(test,{verdict:'WA',ms:0,issue:rule.values?'operand':'method'});continue;
        }
        if(probe.check==='method'){push(test,{verdict:'AC',ms:0});continue}
        const variant=probe.check==='contract'?wrap(checkedDriver(driver,rule.contract))+source:
          substitute(full,compiled.requirement.sites,probe.values);
        const changed=await compile(variant);
        if(!changed.wasm){
          push(test,{verdict:'WA',ms:0,issue:probe.check==='contract'?'contract':'operand'});continue;
        }
        if(!await load(changed.wasm)||!await execute(test))break;
      }
      if(res.verdict==='AC'&&(res.passed!==res.total||res.cases.length!==res.total))res.verdict='WA';
      if(mode==='sample'&&info&&res.verdict==='AC')res.verdict='OK';
      res.ms=+res.ms.toFixed(3);return res;
    }finally{
      this.runner?.kill();this.runner=null;this.busy=false;
      this.expiry=setTimeout(()=>this.close(),75000);this.expiry.unref();
    }
  }
}

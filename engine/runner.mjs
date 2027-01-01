// Tiny, capability-limited Preview 1 adapter. No host files, processes, sockets or environment.
import {performance} from 'node:perf_hooks';
const MAXIO=128*1024;
function execute(mod,input,driver) {
  let guest, offset=0, count=0, errCount=0, error='', exit=0;
  const data=Buffer.from(input,'utf8'), out=Buffer.alloc(MAXIO), errors=Buffer.alloc(MAXIO);
  const done=Symbol(), range=()=>{throw Error('程序越界访问了内存。')};
  const mem=()=>Buffer.from(guest.exports.memory.buffer);
  const span=(b,i,n)=>{i>>>=0;n>>>=0;if(i+n>b.length)range();return b.subarray(i,i+n)};
  const u32=(b,i,n)=>span(b,i,4).writeUInt32LE(n>>>0);
  function vectors(fd,addr,len,nresult,write) {
    if(write?(fd!==1&&fd!==2):fd!==0)return 8;
    if((len>>>0)>1024)return 28;
    const b=mem(), vec=span(b,addr,len*8);
    let total=0;
    for(let i=0;i<len;i++){
      let section=span(b,vec.readUInt32LE(8*i),vec.readUInt32LE(8*i+4));
      if(write){
        if(section.length+count+errCount>MAXIO)throw Error('标准输出和错误输出合计超过 128 KiB，已中止。');
        if(fd===1)count+=section.copy(out,count);else errCount+=section.copy(errors,errCount);
        total+=section.length;
      }else{
        let n=Math.min(section.length,data.length-offset);
        data.copy(section,0,offset,offset+n);total+=n;offset+=n;
        if(n<section.length)break;
      }
    }
    u32(b,nresult,total);return 0;
  }
  const empty=(a,b)=>{const m=mem();u32(m,a,0);u32(m,b,0);return 0};
  const wasi=Object.assign(Object.create(null),{
    fd_write:(...a)=>vectors(...a,true),fd_read:(...a)=>vectors(...a,false),
    fd_fdstat_get(fd,p){if((fd>>>0)>2)return 8;
      const v=span(mem(),p,24);v.fill(0);v[0]=2;v.writeBigUInt64LE(fd===0?2n:64n,8);return 0},
    fd_close:fd=>(fd>>>0)<=2?0:8,fd_seek:()=>70,fd_tell:()=>70,fd_prestat_get:()=>8,fd_prestat_dir_name:()=>8,
    proc_exit(code){exit=code>>>0;throw done},sched_yield:()=>0,
    clock_time_get(id,prec,p){span(mem(),p,8).writeBigUInt64LE(BigInt(Math.round(performance.now()*1e6)));return 0},
    clock_res_get(id,p){span(mem(),p,8).writeBigUInt64LE(1000n);return 0},
    args_get:()=>0,args_sizes_get:empty,environ_sizes_get:empty,environ_get:()=>0,
    random_get(p,n){if((n>>>0)>65536)return 28;crypto.getRandomValues(span(mem(),p,n));return 0}
  });
  for(const imp of WebAssembly.Module.imports(mod)){
    if(imp.module!=='wasi_snapshot_preview1'||imp.kind!=='function')throw Error('本地环境不提供程序请求的外部接口。');
    if(!Object.hasOwn(wasi,imp.name))wasi[imp.name]=()=>76;
  }
  const before=performance.now();
  try {
    guest=new WebAssembly.Instance(mod,{wasi_snapshot_preview1:wasi});
    guest.exports._start();
  } catch(e) {
    if(e!==done) {
      const msg=String(e.message||e).slice(0,300);
      if(msg.includes('unreachable'))error='触发了运行时检查。请检查除零、数组越界、空指针或有符号溢出。';
      else if(/stack/i.test(msg))error='调用栈已用尽，请检查递归终止条件。';
      else if(/memory|bounds/i.test(msg))error='内存访问越界或超过内存限制。';
      else error=msg;
    }
  }
  if(exit&&!error)error='程序返回了非零退出码 '+exit+'。';
  const completed=!driver||(!error&&guest?.exports.__cs_completed?.()===1);
  return {completed,read:offset,ms:+(performance.now()-before).toFixed(3),exit,stdout:out.toString('utf8',0,count),
          stderr:errors.toString('utf8',0,errCount),error,memoryKiB:guest?.exports.memory?.buffer.byteLength/1024||0};
}
if(!process.send)throw Error('runner requires IPC');
process.on('disconnect',()=>process.exit(0));
let mod;
process.on('message',m=>{
  try{
    if(m.wasm){
      mod=new WebAssembly.Module(m.wasm);
      if(WebAssembly.Module.imports(mod).length>96)throw Error('导入数量超过本地上限。');
      process.send({ready:true});
    }else process.send(execute(mod,m.input,m.driver));
  }catch(e){process.send({error:String(e.message||e).slice(0,300),ms:0,stdout:'',stderr:''})}
});

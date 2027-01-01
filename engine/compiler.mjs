// Compile only the in-memory translation unit inside YoWASP. No user flags.
import {inspectRule} from './requirements.mjs';
import {runClang} from '@yowasp/clang';
import {performance} from 'node:perf_hooks';
if (!process.send) throw new Error("compiler requires IPC");
process.on('disconnect',()=>process.exit(0));
async function analyze(source,answerStart,rule){
  const chunks=[];let size=0;
  const collect=bytes=>{
    if(!bytes)return;
    size+=bytes.byteLength;
    if(size>12*1024*1024)throw Error('Analysis size limit reached.');
    chunks.push(Buffer.from(bytes));
  };
  await runClang(['clang','-std=c17','-O0','-fsyntax-only','-Xclang','-ast-dump=json','main.c'],
    {'main.c':source},{stdin:null,stderr:()=>{},stdout:collect,fetchProgress:()=>{}});
  return inspectRule(JSON.parse(Buffer.concat(chunks).toString('utf8')),source,answerStart,rule);
}
process.on('message',async({source,inspect=false,rule,answerStart=0})=>{
  let pieces=[],length=0;
  const put=bytes=>{
    if(!bytes)return;
    if (length<65536) pieces.push(Buffer.from(bytes.subarray(0,65536-length)));
    length+=bytes.length;
    if(length>524288)throw Error('编译器诊断过长，已停止。');
  };
  const start=performance.now();
  let wasm=null, requirement, reason='';
  try{
    const args=inspect?['clang','-std=c17','-Wall','-Wextra','-Werror=return-type','-Wno-error=parentheses','-ferror-limit=6','-fno-color-diagnostics','-fsyntax-only','main.c']:['clang','-std=c17','-O0','-Wall','-Wextra','-Werror=return-type','-Wno-error=parentheses','-ferror-limit=12','-fno-color-diagnostics',
      '-fsanitize=undefined','-fsanitize-trap=undefined',
      '-Wl,-z,stack-size=8388608','-Wl,--max-memory=67108864','-Wl,--strip-all',
      'main.c','-lm','-o','answer.wasm'];
    const out=await runClang(args,{'main.c':source},{stdin:null,stderr:put,stdout:put,fetchProgress:()=>{}});
    if(!inspect){
    const bin=out['answer.wasm'];
    if(!(bin instanceof Uint8Array)) throw Error('没有生成可运行模块。');
    if(bin.length>4*1024*1024) throw Error('编译产物超过 4 MiB。');
    if(rule?.syntax||rule?.values)requirement=await analyze(source,answerStart,rule);
    wasm=Buffer.from(bin);
    }
  }catch(e){reason=String(e.message||e).slice(0,2000)}
  const info=Buffer.concat(pieces).toString('utf8')+(length>65536?'\n… 诊断已截断':'');
  if(process.connected)process.send({wasm,requirement,ok:!reason,log:info+(reason&&!info.includes('error:')?'\n'+reason:''),compileMs:Math.round(performance.now()-start)});
});

import dictionary from './en-errors.json' with {type:'json'};
import {label} from './en-local-data.mjs';
export function serviceText(message){
 if(typeof message!=='string')return message;
 if(Object.hasOwn(dictionary,message))return dictionary[message];
 if(message.startsWith('编译器退出。'))return ('The compiler exited. '+serviceText(message.slice(6))).trimEnd();
 const field=message.match(/^(.+)的内容无效或超过 (\d+) KiB。请先另存长文本。$/);
 if(field)return serviceText(field[1])+' is invalid or exceeds '+field[2]+' KiB. Save a separate copy of long text first.';
 const row=message.match(/^第 (\d+) 条 · (.*)$/);
 if(row)return 'Row '+row[1]+' · '+serviceText(row[2]);
 return message.replace(/^本次执行超过 (\d+(?:\.\d+)?) ms，已终止。$/,'Execution stopped after exceeding $1 ms.')
   .replace(/^程序返回了非零退出码 (-?\d+)。$/,'The program returned nonzero exit code $1.')
   .replace(/\n… 诊断已截断$/,'\n… Diagnostics truncated');
}
export function localReply(reply,op){
 // Only system-generated diagnostics are localized. Leave all code, input, stdout and stderr alone.
 if(!reply||typeof reply!=='object')return reply;
 if(reply.warning)reply.warning=serviceText(reply.warning);
 const result=op==='assist'?reply:op==='detail'?reply.details:op==='draft/load'?reply.feedback:reply.result;
 if(result&&typeof result==='object'){
   if(result.log)result.log=serviceText(result.log);
   for(const row of result.cases||[]){
     if(row.error)row.error=serviceText(row.error);
     row.name=label(row.name);
   }
 }
 return reply;
}

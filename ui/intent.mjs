// Local, conservative checks. A helper, a library alternative and an unusual
// implementation order are all legitimate. Only flag conflicting operations.
export const inputCalls=/\b(?:scanf|getchar|getc|fgets|fgetc|fscanf|gets|fread|read)\b/g;
export const outputCalls=/\b(?:printf|puts|putchar|putc|fputc|fputs|fprintf|fwrite|vprintf|write)\b/g;
export function codeMask(src){
 return src.replace(/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"(?:\\[\s\S]|[^"\\\n])*(?:"|$)|'(?:\\[\s\S]|[^'\\\n])*(?:'|$)|^[ \t]*#[^\n]*/gm,v=>v.replace(/[^\n]/g,' '));
}
function operation(mask,re,offset=0){
 const calls=[];
 for(const hit of mask.matchAll(re)){
    const name=hit[0],after=mask.slice(hit.index+name.length),before=mask.slice(Math.max(0,hit.index-55),hit.index);
    if(/(?:\.|->|\b(?:int|float|double|long|short|char|void|unsigned|signed|size_t)\s*\**)\s*$/.test(before))continue;
    if(!/^[ \t]*(?:\r?\n|\(|;|\}|$)/.test(after))continue;
    // Files, string buffers and diagnostics sent to stderr are not standard I/O.
    if(/^(fprintf|fscanf|fgetc|getc)$/.test(name)&&!/^\s*\(\s*(?:stdin|stdout)\b/.test(after))continue;
    if(/^(fputc|fputs|fwrite|putc|fread|fgets)$/.test(name)&&/^\s*\([^;{}]*[,]\s*(?!stdin\b|stdout\b)[a-z_]\w*\s*\)/i.test(after))continue;
    if(name==='read'&&!/^\s*\(\s*0\b/.test(after)||name==='write'&&!/^\s*\(\s*1\b/.test(after))continue;
    calls.push({name,index:hit.index+offset});
 }
 return calls;
}
export function ioFacts(source){
 const mask=codeMask(source);
 return {reads:operation(mask,inputCalls),writes:operation(mask,outputCalls)};
}
export function contractWarning({source,scope,expectsRead,expectsPrint,writeBack=false,fn=false,mainSupplied=false,method='',en=false}){
 const tr=(cn,us)=>en?us:cn;
 const clean=codeMask(source),hits=[];
 const add=(at,title,advice,example='')=>hits.push({index:at,line:source.slice(0,at).split('\n').length,
     title,advice,example,stage:'contract',intent:true,lock:true});
 const entry=/\bmain\s*\(/.exec(clean);
 if(mainSupplied&&entry)add(entry.index,tr('去掉多余的主函数','The driver supplies main'),
   tr('保留题目要求的函数定义。自己测试时写的 main 会和裁判入口重复。','Keep the requested function definitions. A second main conflicts with the supplied test driver.'));
 const foreign=/\b(?:cin|cout|endl|std::\w+|using\s+namespace\s+std)\b/.exec(clean);
 if(foreign)add(foreign.index,tr('这里使用 C17','Use C17 for this task'),
   tr('这是 C++ 的写法。核对任务是否需要读写，再选择 C 的标准库函数。','This looks like C++. Check whether your task needs input or output before choosing a C library function.'));
 const unsafe=/\b(?:gets\s*\(|system\s*\(|fflush\s*\(\s*stdin\s*\))/.exec(clean);
 if(unsafe){
   const msg=unsafe[0].startsWith('gets')?tr('gets 不限制长度，C17 中已经移除。需要读整行时用 fgets，并传入缓冲区大小。','C17 has no gets. If a line is needed, use fgets with the size of the buffer.'):
     unsafe[0].startsWith('system')?tr('无需暂停控制台或调用外部程序。请让程序在完成题目要求后直接结束。','No external command or console pause is needed. Finish as soon as the required work is done.'):
     tr('fflush(stdin) 不能可靠地清掉剩余输入。先查明还剩哪些字符，再按题意读取。','fflush(stdin) is not a portable way to discard characters. Determine what remains and read exactly what you need.');
   add(unsafe.index,tr('检查这条额外操作','Reconsider this operation'),msg);
 }
 for(const read of [true,false]){
   for(const hit of operation(clean,read?inputCalls:outputCalls)){
     const local=scope?.(hit.index);
     const expectation=read?local?.read??expectsRead:local?.print??expectsPrint;
     if(expectation!==false)continue;
     const place=local?.name?local.name+' ':'';
     if(read)add(hit.index,
        tr(place+'不需要 '+hit.name+' 读入',place+'does not need '+hit.name).trim().replace(/^does not need /,'No need for '),
        fn?tr('参数已经由调用方传入。额外读入会消耗下一组数据，甚至一直等不到输入。去掉这次读入，先检查形参。','The caller already supplied the arguments. Another read could consume the next test case. Use the parameters directly.'):
        tr('题目没有标准输入。去掉这次读入，用题面给出的常量或固定内容完成任务。','The task has no standard input. Remove this read and use the values given in the prompt.'));
     else {
       const pointer=local?.writeBack??writeBack;
       const suggestion=pointer?tr('调用方会读取你写回的值。请通过指针或数组更新结果。','Write the result through the pointer or array. The caller will read the changed values.'):
         tr('调用方负责使用结果。请把算出的值通过 return 交给调用方。','Return the computed value to the caller. The caller decides how to use it.');
       add(hit.index,tr(place+'不需要 '+hit.name+' 输出',place?place+'should not print with '+hit.name:'No output is needed here. Remove '+hit.name),
        tr('先删掉或注释掉这条输出。调试文字也会被当成答案。','Remove or comment out this output. Even a debug message becomes part of the answer.')+' '+suggestion);
     }
   }
 }
 if(!hits.length)return null;
 const first=hits.sort((a,b)=>a.index-b.index)[0];
 return {...first,why:method};
}

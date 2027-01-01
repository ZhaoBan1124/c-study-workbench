import {readdirSync,readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve,sep} from 'node:path';

const base=resolve('build');
const root=join(base,'payload');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const inputs=JSON.parse(readFileSync('scripts/runtime-pins.json','utf8'));
const bin='node_modules/@yowasp/clang/';
const reviewedImages={
  "web/member-a.jpg": "5363edca96d4abcd82cbc828764b908a43d8b0a4b5149b1db8eee8f1afe92651",
  "web/member-b.png": "b45359d98553406d60c45e699cbe80de6fe733d51661a317ca37b41632b58823",
  "web/member-card.png": "c473cfc2867137b37e8a432646c29e185f225ea8fa2e358ee522769764dcad4b",
  "web/member-frames.png": "4e8fbb0022baa3741fb55e5e732a00a151aeaa8b09e74754391e8f48db37b3f7"
};
const expected=[
  'CStudyWorkbench.exe','CStudyWorkbench.exe.config','node.exe',
  'WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll',
  ...['library','store','server','judge','checkpoints','lesson-points','requirements','compiler','runner','companion','accounts','storage','course-data','course','exam-pool','transition'].map(name=>'engine/'+name+'.mjs'),
  'engine/theory.json','engine/problems.json','web/app.js','web/english.js','web/style.css','web/index.html','web/english.html','web/mono.woff2','web/mark.svg',
  'web/member-a.jpg','web/member-b.png','web/member-card.png','web/member-frames.png',
  'notices/frontend.txt','notices/WebView2-License.txt','notices/WebView2-Notice.txt',
  'LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','CONTENT_NOTICE.md',
  ...['llvm.txt','node.txt','yowasp.txt','yowasp-runtime.txt','toolchain.txt'].map(name=>'notices/'+name),
  ...['package.json','gen/bundle.js','gen/llvm-resources.tar','gen/llvm.core.wasm','gen/llvm.core2.wasm','gen/llvm.core3.wasm','gen/llvm.core4.wasm'].map(f=>bin+f)
].sort();
function tree(dir){
  return readdirSync(dir).flatMap(name=>{
    const full=join(dir,name);
    const stat=lstatSync(full);
    if(stat.isSymbolicLink()||(!stat.isFile()&&!stat.isDirectory()))throw Error('Unexpected link or device');
    return stat.isDirectory()?tree(full):[full.slice(root.length+1).split(sep).join('/')];
  });
}
const actual=tree(root).sort();
const inputFolder=resolve(process.argv[2]||'build/inputs');
const notices=readFileSync(join(root,'notices/toolchain.txt'));
for(const [file,entry] of Object.entries(inputs)){
  if(!file.endsWith('.txt')||expected.includes('notices/'+file))continue;
  const raw=readFileSync(join(inputFolder,file));
  if(sha(raw)!==entry.sha256||!notices.includes(raw))throw Error('Incomplete compiler notice: '+file);
}
const ui=readFileSync(join(root,'notices/frontend.txt'));
if(!ui.includes(readFileSync('web/NOTICES.txt'))||!ui.includes(readFileSync(join(base,'vendor/nsis/nsis-3.13/COPYING'))))throw Error('Missing UI or NSIS notices');
for(const name of ['LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','CONTENT_NOTICE.md']){
  if(sha(readFileSync(name))!==sha(readFileSync(join(root,name))))throw Error('Changed license document');
}

if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Unexpected installer inventory');
const hashes=expected.map(name=>{
  const bytes=readFileSync(join(root,name));
  const digest=sha(bytes);
  if(!bytes.length||!name.match(/^[\w@./-]+$/))throw Error('Invalid file');
  if(Object.hasOwn(reviewedImages,name)&&reviewedImages[name]!==digest)throw Error('Unreviewed image data');
  if(name==='node.exe'&&inputs[name].sha256!==digest)throw Error('Node mismatch');
  if(name.startsWith('notices/')&&inputs[name.slice(8)]?.sha256&&inputs[name.slice(8)].sha256!==digest)throw Error('License mismatch');
  if(name.startsWith('engine/')||name.startsWith('web/')||name.startsWith(bin+'gen/')){
    if(digest!==sha(readFileSync(name)))throw Error('Asset mismatch');
  }
  if(name.startsWith('engine/')||name.startsWith('web/')||name.endsWith('.config')){
    if(/file:\/\/\/|[A-Za-z]:[\\/]+Users[\\/]|data:image\/\w+;base64,|\.sqlite3-(?:shm|wal)|BEGIN [A-Z ]*PRIVATE KEY/i.test(bytes.toString()))
      throw Error('Unexpected personal or generated content');
  }
  return digest+'  '+name;
});
writeFileSync(join(base,'payload.txt'),hashes.join('\n')+'\n');
const win=s=>s.replaceAll('/','\\');
const dirs=new Set();
const files=[],remove=[];
for(const name of expected){
  const parts=name.split('/');parts.pop();
  const folder=parts.length?'\\'+parts.join('\\'):'';
  files.push('SetOutPath "$PLUGINSDIR\\payload'+folder+'"','File "${APP}\\'+win(name)+'"');
  remove.push('Delete "$INSTDIR\\app\\'+win(name)+'"');
  for(let i=1;i<=parts.length;i++)dirs.add(parts.slice(0,i).join('\\'));
}
for(const d of [...dirs].sort((a,b)=>b.length-a.length))remove.push('RMDir "$INSTDIR\\app\\'+d+'"');
remove.push('RMDir "$INSTDIR\\app"');
writeFileSync(join(base,'files.nsh'),files.join('\r\n')+'\r\n');
writeFileSync(join(base,'remove.nsh'),remove.join('\r\n')+'\r\n');
console.log('Confirmed '+expected.length+' files in the application image.');

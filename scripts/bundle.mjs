import {build} from 'esbuild';
import {execFileSync} from "node:child_process";
import {existsSync,mkdirSync, readFileSync, writeFileSync, renameSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {relative} from 'node:path';
const folder='web/';
mkdirSync(folder,{recursive:true});
const put=(name,bytes)=>{
  const path=folder+name, temp=path+'.'+randomUUID();
  writeFileSync(temp,bytes,{flag:'wx'});renameSync(temp,path);
  if(!Buffer.from(bytes).equals(readFileSync(path)))throw Error('Write verification failed');
};
// Build-time summaries only. Only an audited checkout of the public line
// may contribute release history. No account fields, remotes or blobs.
function publicChanges(){
  if(!existsSync('.git'))return [];
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',windowsHide:true}).trim();
  if(!git('rev-list','HEAD').split('\n').includes('b31058576226b58113908d904a0888c656992ab9'))return [];
  return git('log','-60','--no-merges','--format=%H%x09%as%x09%s').split('\n').map(line=>{
    const [hash,day,title]=line.split('\t');
    if(!/^[0-9a-f]{40}$/.test(hash)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!title||/[:@/\\]/.test(title))throw Error('Review the commit summary.');
    return {hash,day,title};
  });
}
const result=await build({
  define:{__REVIEW_LOG__:JSON.stringify(publicChanges()),__PROJECT_NOTICE__:JSON.stringify(['LICENSE','NOTICE','THIRD_PARTY_NOTICES.md'].map(name=>readFileSync(name,'utf8')).join('\n\n'))},
  entryPoints:['ui/main.js','ui/style.css'],outdir:folder,bundle:true,platform:'browser',format:'iife',
  target:'edge110',treeShaking:true,minify:true,legalComments:'inline',charset:'utf8',sourcemap:false,
  write:false,metafile:true
});
for(const f of result.outputFiles){
  const name=relative(folder,f.path);
  if(!['style.css','main.js'].includes(name))throw Error('Unexpected web asset');
  put(name==='main.js'?'app.js':name,f.contents);
}
put('index.html',readFileSync('ui/index.html'));
const libraries=new Set();
for(const k of Object.keys(result.metafile.inputs)){
  if(k.startsWith('ui/')||k==='<define:__REVIEW_LOG__>')continue;
  if(!k.startsWith('node_modules/'))throw Error('Unexpected module');
  const pieces=k.split('/');
  libraries.add(pieces.slice(0,pieces[1].startsWith('@')?3:2).join('/'));
}
if(libraries.size<8)throw Error('Incomplete application bundle');
const licenseFiles=['LICENSE','LICENSE.md','LICENSE.txt','License','LICENCE','LICENSE-MIT'];
const notices=[];
for(const dir of [...libraries].sort()){
  const info=JSON.parse(readFileSync(dir+'/package.json','utf8'));
  let content='';
  for(const name of licenseFiles){
    try{content=readFileSync(dir+'/'+name,'utf8');break}catch{}
  }
  if(!content)throw Error('No license for '+info.name);
  notices.push(info.name+' '+info.version+'\n'+content);
}
put('NOTICES.txt',notices.join('\n\n')+'\n');
console.log('Built the offline UI and collected notices for '+libraries.size+' dependencies.');

// Check the staged review tree and every reachable snapshot, without logging file contents.
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const files=[
  '.gitattributes','.gitignore','LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','.github/workflows/release.yml','README.md','package.json','package-lock.json',
  ...['Desktop.manifest','Host.cs','IconBuild.cs','Install.cs','ProfileData.cs','MonitorTiming.cs','RuntimeInstall.cs',
    'StudyWindow.cs','WindowFit.cs','Workbench.nsi'].map(x=>'desktop/'+x),
  ...['companion','compiler','judge','library','runner','server','store'].map(x=>'engine/'+x+'.mjs'),
  ...['audit.mjs','build.ps1','bundle.mjs','payload.mjs','runtime-pins.json'].map(x=>'scripts/'+x),
  ...['WindowCheck.cs','desktop.ps1','engine.test.mjs','fixtures.mjs','packaged.mjs','ui.mjs'].map(x=>'tests/'+x),
  ...['coding.js','release-tools.js','release-tools.css','display.js','editing.js','frame.js','index.html','main.js','quiz.js','shortcuts.js','style.css','study-tools.js','intent.mjs','ui.js'].map(x=>'ui/'+x)
].sort();
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true,maxBuffer:16*1024*1024});
const list=(...args)=>git(...args).trimEnd().split('\n').filter(Boolean);
const valid=(flag,rule)=>{if(!flag)throw Error('Source review failed. '+rule)};
const identity=/^(?:ZhaoBan1124\t(?:[0-9]+\+)?ZhaoBan1124@users\.noreply\.github\.com|GitHub\tnoreply@github\.com)$/i;
const reviewed=new Set();
function inspect(bytes){
  const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  valid(bytes.length>0&&bytes.length<160000&&!value.includes('\0'),'Unexpected file size or encoding.');
  valid(!/(?:file:\/\/\/|[a-z]:[\\/]+users[\\/]|\/home\/[^\s/]+\/|\/Users\/[^\s/]+\/|ssh-rsa\s+AAAA|-----BEGIN [A-Z ]*PRIVATE KEY-----)/i.test(value),'A local path or private key was found.');
  valid(!/(?:gh[pousr]_|github_pat_)[a-z0-9_]{20,}/i.test(value),'A private token was found.');
  valid(!/[a-z0-9_.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/i.test(value),'A personal email was found.');
  valid(!/data:image\/[a-z+]+;base64,[a-z0-9+/=]{48,}/i.test(value),'An unreviewed embedded image was found.');
  valid(!/[\r\n][a-zA-Z0-9+/=]{600,}[\r\n]/.test(value),'An embedded object was found.');
}
function tree(rev){
  const lines=rev?list('ls-tree','-r',rev):list('ls-files','--stage');
  valid(lines.length>0,'Empty source tree.');
  const names=[];
  for(const line of lines){
    const m=/^100644 (?:blob )?([0-9a-f]{40})(?: 0)?\t([a-z0-9A-Z_./-]+)$/.exec(line);
    valid(m&&files.includes(m[2]),'Unexpected file, mode or link.');
    const [,hash,file]=m;
    names.push(file);
    if(!reviewed.has(hash)){
      const blob=execFileSync('git',['cat-file','blob',hash],{stdio:['ignore','pipe','pipe'],windowsHide:true});
      inspect(blob);reviewed.add(hash);
    }
    if(!rev){
      const info=lstatSync(file);
      valid(info.isFile()&&!info.isSymbolicLink(),'Links are not part of this project.');
      const bytes=readFileSync(file);
      inspect(bytes);
      valid(git('hash-object','--',file).trim()===hash,'Unstaged edits must be reviewed first.');
    }
  }
  if(!rev)valid(JSON.stringify(names.sort())===JSON.stringify(files),'Source list incomplete.');
}
valid(git('rev-parse','--is-shallow-repository').trim()==='false','Use a full checkout.');
const branch=git('branch','--show-current').trim();
valid(branch==='test'||(!branch&&process.env.GITHUB_REF==='refs/heads/test'),'Review branch only.');
for(const ref of list('for-each-ref','--format=%(refname)','refs/heads','refs/remotes','refs/tags')){
  valid(/^refs\/(?:heads\/test|remotes\/origin\/(?:HEAD|test)|tags\/v[0-9]+\.[0-9]+\.[0-9]+-Demo)$/.test(ref),'Unexpected branch or tag.');
}
tree(null);
const commits=list('rev-list','--all');
if(!process.argv.includes('--initial'))valid(commits.length,'Expected a committed source history.');
for(const rev of commits){
  const [author,committer,parents,...message]=git('show','-s','--format=%an%x09%ae%n%cn%x09%ce%n%P%n%B',rev).trim().split('\n');
  valid(identity.test(author)&&identity.test(committer),'Use the approved GitHub identity and a no-reply address.');
  valid(!parents.includes(' '),'Only reviewed linear history is allowed.');
  inspect(Buffer.from(message.join('\n')));
  tree(rev);
}
const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
for(const [name,entry] of Object.entries(lock.packages)){
  if(!name)continue;
  valid(entry.resolved?.startsWith('https://registry.npmjs.org/')&&entry.integrity?.startsWith('sha512-'),'Dependencies must be locked to registry tarballs with integrity metadata.');
}
valid(createHash('sha256').update(readFileSync('LICENSE')).digest('hex')==='cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30','Check the full Apache License text.');
valid(readFileSync('NOTICE','utf8').includes('© 2026 ZhaoBan · C Study Workbench')&&lock.packages[''].license==='Apache-2.0','Check the license notice and package.');
const workflow=readFileSync('.github/workflows/release.yml','utf8');
const actions=[...workflow.matchAll(/^\s*(?:-\s*)?uses:\s+([^\s]+)\s*/gm)].map(m=>m[1]);
valid(actions.length===2&&actions.every(s=>/^actions\/(?:checkout|setup-node)@[0-9a-f]{40}$/.test(s)),'Unexpected action or mutable action pin.');
valid(!/pull_request_target|workflow_run|self-hosted|actions\/cache|secrets\./.test(workflow),'Unexpected trigger, cache or credential.');
valid(workflow.includes('branches: [test]')&&workflow.includes('contents: read')&&workflow.includes('persist-credentials: false')&&
  !/(?:\bwrite\b|gh\s+release|git\s+(?:tag|push)|upload-artifact|GITHUB_TOKEN)/.test(workflow),'Candidate workflows must be read-only.');
valid(/^\d+\.\d+\.\d+-rc\.[1-9]\d*$/.test(lock.version)&&lock.version===JSON.parse(readFileSync('package.json')).version,'Expected synchronized release candidate versions.');
valid(readFileSync('engine/companion.mjs','utf8').includes("releaseVersion='"+lock.version+"'"),'Mismatch between update checks and package version.');
const manifest=files.map(file=>createHash('sha256').update(readFileSync(file)).digest('hex')+'  '+file);
console.log('Reviewed '+files.length+' files and '+commits.length+' commits.');
console.log('Review manifest SHA-256  '+createHash('sha256').update(manifest.join('\n')+'\n').digest('hex'));

// Check the staged review tree and every reachable snapshot, without logging file contents.
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const files=[
  ".gitattributes",
  ".github/workflows/release.yml",
  ".gitignore",
  "CONTENT_NOTICE.md",
  "LICENSE",
  "NOTICE",
  "README.md",
  "THIRD_PARTY_NOTICES.md",
  "desktop/Desktop.manifest",
  "desktop/Host.cs",
  "desktop/IconBuild.cs",
  "desktop/Install.cs",
  "desktop/MonitorTiming.cs",
  "desktop/ProfileData.cs",
  "desktop/RuntimeInstall.cs",
  "desktop/StudyWindow.cs",
  "desktop/WindowFit.cs",
  "desktop/Workbench.nsi",
  "engine/accounts.mjs",
  "engine/checkpoints.mjs",
  "engine/companion.mjs",
  "engine/compiler.mjs",
  "engine/course-data.mjs",
  "engine/course.mjs",
  "engine/exam-pool.mjs",
  "engine/judge.mjs",
  "engine/lesson-points.mjs",
  "engine/library.mjs",
  "engine/problems.json",
  "engine/requirements.mjs",
  "engine/runner.mjs",
  "engine/server.mjs",
  "engine/storage.mjs",
  "engine/store.mjs",
  "engine/theory.json",
  "engine/transition.mjs",
  "package-lock.json",
  "package.json",
  "scripts/audit.mjs",
  "scripts/build.ps1",
  "scripts/bundle.mjs",
  "scripts/localize.mjs",
  "scripts/payload.mjs",
  "scripts/runtime-pins.json",
  "tests/WindowCheck.cs",
  "tests/course.mjs",
  "tests/desktop.ps1",
  "tests/engine.test.mjs",
  "tests/fixtures.mjs",
  "tests/packaged.mjs",
  "tests/ui.mjs",
  "ui/assist.js",
  "ui/assumptions.mjs",
  "ui/c-library.mjs",
  "ui/c-steps.mjs",
  "ui/coach.mjs",
  "ui/coding.js",
  "ui/collections.mjs",
  "ui/colors.mjs",
  "ui/course-paths.mjs",
  "ui/desk.js",
  "ui/developers.js",
  "ui/display.js",
  "ui/editing.js",
  "ui/en-chapters.json",
  "ui/en-course.json",
  "ui/en-errors.json",
  "ui/en-labels.json",
  "ui/en-local-data.mjs",
  "ui/en-locale.mjs",
  "ui/en-messages.mjs",
  "ui/en-problems.json",
  "ui/en-terms.json",
  "ui/en-theory.json",
  "ui/en-workbook.mjs",
  "ui/frame.js",
  "ui/help.js",
  "ui/hints.mjs",
  "ui/import-formats.js",
  "ui/index.html",
  "ui/intent.mjs",
  "ui/judge-view.mjs",
  "ui/learn.css",
  "ui/learn.js",
  "ui/lessons.mjs",
  "ui/locale.css",
  "ui/locale.mjs",
  "ui/login.js",
  "ui/main.js",
  "ui/mark.svg",
  "ui/member-a.jpg",
  "ui/member-b.png",
  "ui/member-card.png",
  "ui/member-frames.png",
  "ui/motion.js",
  "ui/navigation.css",
  "ui/paper.js",
  "ui/quiz.js",
  "ui/release-tools.css",
  "ui/release-tools.js",
  "ui/reports.js",
  "ui/shortcuts.js",
  "ui/study-tools.js",
  "ui/style.css",
  "ui/suite.js",
  "ui/trace-data.mjs",
  "ui/ui.js",
  "ui/walkthrough.js",
  "ui/workbench.css",
  "ui/workbook.js"
];
const images=new Map(Object.entries({
  "ui/member-a.jpg": "5363edca96d4abcd82cbc828764b908a43d8b0a4b5149b1db8eee8f1afe92651",
  "ui/member-b.png": "b45359d98553406d60c45e699cbe80de6fe733d51661a317ca37b41632b58823",
  "ui/member-card.png": "c473cfc2867137b37e8a432646c29e185f225ea8fa2e358ee522769764dcad4b",
  "ui/member-frames.png": "4e8fbb0022baa3741fb55e5e732a00a151aeaa8b09e74754391e8f48db37b3f7"
}));
const course=new Map(Object.entries({
  "engine/theory.json": "630942b178872da1a1c047a53284a7e80e35f8e472c653403c945c4f1f5c2f98",
  "engine/problems.json": "88a3f725d68983d2ec9d8ba2b8051bdbb21fd750fe7803e478738fdcb4bb5d09",
  "ui/en-theory.json": "14465ed648ac4130d26a857b0aff712c00035e1f51c56ea67e541a44e6cfef8d",
  "ui/en-problems.json": "04a34d22c4b0f5d1fa9b376d5fc62d13ab8f27fb13429fecb0076ecbd6a8e18f",
  "ui/en-course.json": "15d8f291320abffa30bc4fc2db8316799eb2044c59199535cada881f35d7a0f6",
  "ui/en-chapters.json": "cc7d66498d5fe89d4962aca9347ada2efe27f6d737a207736ad5f43cc200ac63",
  "ui/en-terms.json": "4b2ce2a5279e5d8ecf4ffe691484c24ffe024c8be3dfa634d2505c8e8d405e46",
  "engine/course-data.mjs": "9eda17dd7f5e388a4080cf021e7d89da0922bb791cd150ede97921d1bf286900",
  "ui/trace-data.mjs": "5298d76b9edeba548036db35123cade4afa4d1a6f95d0eecca85691fcf28c7d7",
  "ui/lessons.mjs": "1049fff6c8ba1acdf5f39a92c97d0c2dca4596e46422c5b21cb2a9671e5ff75e",
  "ui/course-paths.mjs": "617ec83075d8b89ce49c8a20c519694d56e4e579bbd30fd24a5babbe8df50125"
}));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true,maxBuffer:16*1024*1024});
const list=(...args)=>git(...args).trimEnd().split('\n').filter(Boolean);
const valid=(flag,rule)=>{if(!flag)throw Error('Source review failed. '+rule)};
// The account may use its handle or its public display name. Both must
// match the same GitHub-assigned numeric no-reply identity.
const identity=/^(?:ZhaoBan(?:1124)?\t188008569\+ZhaoBan1124@users\.noreply\.github\.com|GitHub\tnoreply@github\.com)$/i;
const reviewed=new Set();
function inspect(bytes,file){
  if(images.has(file)){
    valid(bytes.length<=4*1024*1024&&digest(bytes)===images.get(file),'An image needs explicit review.');
    return;
  }
  const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  valid(bytes.length>0&&bytes.length<(course.has(file)?512000:160000)&&!value.includes('\0'),'Unexpected file size or encoding.');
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
    const key=file+'@'+hash;
    if(!reviewed.has(key)){
      const blob=execFileSync('git',['cat-file','blob',hash],{maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe'],windowsHide:true});
      inspect(blob,file);reviewed.add(key);
    }
    if(!rev){
      const info=lstatSync(file);
      valid(info.isFile()&&!info.isSymbolicLink(),'Links are not part of this project.');
      const bytes=readFileSync(file);
      inspect(bytes,file);
      if(course.has(file)){
        valid(digest(bytes)===course.get(file),'The reference catalogue needs an explicit review.');
        valid(!/https?:\/\/|"(?:url|cookie|password|token|importedAt|filename|user_id)"\s*:|"id"\s*:\s*"u-/i.test(bytes.toString('utf8')),'Non-catalogue data in a reference file.');
      }
      valid(git('hash-object','--',file).trim()===hash,'Unstaged edits must be reviewed first.');
    }
  }
  if(!rev)valid(JSON.stringify(names.sort())===JSON.stringify(files),'Source list incomplete.');
}
valid(git('rev-parse','--is-shallow-repository').trim()==='false','Use a full checkout.');
const branch=git('branch','--show-current').trim();
valid(['test','main'].includes(branch)||(!branch&&/^refs\/heads\/(?:test|main)$/.test(process.env.GITHUB_REF)),'Review or release branch only.');
for(const ref of list('for-each-ref','--format=%(refname)','refs/heads','refs/remotes','refs/tags')){
  valid(/^refs\/(?:heads\/(?:test|main)|remotes\/origin\/(?:HEAD|test|main)|tags\/v[0-9]+\.[0-9]+\.[0-9]+(?:-(?:Demo|rc\.[1-9][0-9]*))?)$/.test(ref),'Unexpected branch or tag.');
}
tree(null);
const commits=list('rev-list','--all');
if(!process.argv.includes('--initial'))valid(commits.length,'Expected a committed source history.');
for(const rev of commits){
  const [author,committer,parents,...message]=git('show','-s','--format=%an%x09%ae%n%cn%x09%ce%n%P%n%B',rev).trim().split('\n');
  valid(identity.test(author)&&identity.test(committer),'Use the approved GitHub identity and a no-reply address.');
  if(parents.includes(' ')){
    const pair=parents.split(' ');
    valid(pair.length===2&&git('rev-parse',rev+'^{tree}').trim()===git('rev-parse',pair[1]+'^{tree}').trim(),
      'A release merge must exactly match the reviewed source tree.');
  }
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
valid(actions.length===6&&actions.every(s=>/^(actions\/(?:checkout|setup-node|upload-artifact|download-artifact|attest)|sigstore\/cosign-installer)@[0-9a-f]{40}$/.test(s)),'Unexpected action or mutable action pin.');
valid(!/pull_request_target|workflow_run|self-hosted|actions\/cache|secrets\./.test(workflow),'Unexpected trigger, cache or credential.');
valid(workflow.includes('branches: [test, main]')&&workflow.includes('--latest --title')&&workflow.includes('persist-credentials: false')&&
  workflow.includes("github.event_name == 'workflow_dispatch' && inputs.publish && needs.build.outputs.version == '3.0.2' && github.ref == 'refs/heads/main'")&&
  workflow.includes('run-id: ${{ inputs.candidate }}')&&workflow.includes('echo "$REVIEW_DIGEST  SHA256SUMS.txt" | sha256sum --check --strict')&&
  workflow.includes('--source-ref refs/heads/main --source-digest "$GITHUB_SHA"')&&!workflow.includes('--prerelease'),
  'Stable releases require a verified candidate, explicit approval and main.');
const theory=JSON.parse(readFileSync('engine/theory.json'));
const programs=JSON.parse(readFileSync('engine/problems.json'));
const fixed=[...theory,...programs];
valid(theory.length===319&&programs.length===114&&new Set(fixed.map(q=>q.id)).size===433,'Unexpected number of questions.');
valid(fixed.every(q=>q.author&&q.explanation&&!q.url&&!q.imported&&!q.batch&&!q.portable&&!q.id.startsWith('u-')),'Only built-in questions are permitted.');
valid(programs.reduce((sum,q)=>sum+q.samples.length+q.tests.length,0)===967,'Check the test inventory.');
valid(lock.version==='3.0.2'&&lock.version===lock.packages[''].version&&lock.version===JSON.parse(readFileSync('package.json')).version,'Expected synchronized release versions.');
valid(readFileSync('engine/companion.mjs','utf8').includes("releaseVersion='"+lock.version+"'"),'Mismatch between update checks and package version.');
const manifest=files.map(file=>createHash('sha256').update(readFileSync(file)).digest('hex')+'  '+file);
console.log('Reviewed '+files.length+' files and '+commits.length+' commits.');
console.log('Review manifest SHA-256  '+createHash('sha256').update(manifest.join('\n')+'\n').digest('hex'));

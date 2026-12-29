// Import a previous local Workbench account only after its owner signs in.
// The pre-existing catalogue is retained as a rollback copy. Never enumerate
// unrelated folders or copy a sign-in token into a portable backup.
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {lstatSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {Desk} from './store.mjs';
import {storedCourseItem} from './library.mjs';
import {plain,isRow,requireData} from './companion.mjs';

const json=JSON.stringify;
const verdict=v=>v==='FAIL'?'WA':v==='PASS'||v==='DONE'?'AC':v;
function legacyAnswer(q,raw){
 if(q?.lab)return typeof raw==='string'?raw:'';
 if(!q||!Array.isArray(raw))return '';
 if(q.type==='填空题')return raw.map(x=>String(x));
 const values=raw.map(x=>q.type==='判断题'?(x?'T':'F'):String.fromCharCode(65+Number(x)));
 return q.type==='多选题'?values:values[0]||'';
}
// Earlier Workbench theory papers used FAIL for both wrong and missing responses.
// An explicit false or zero is a real answer, including the first choice.
function legacyExamVerdict(q,result,value){
 if(result!=='FAIL'&&result!=='WA')return verdict(result);
 const missing=Array.isArray(value)?!value.length||value.some(x=>!x.trim()):!value.trim();
 return missing?'SKIP':'WA';
}
const settings=p=>{
 const [width,height]=String(p.window).split('x').map(Number);
 const display={mode:width&&height?'custom':p.window||'auto',width:width||1280,height:height||800,
   zoom:[75,80,85,90,95,100,110,115,125,135,150].includes(p.zoom)?p.zoom:100,unit:'px'};
 return {accent:p.accent||'blue',theme:p.theme==='system'?'auto':p.theme,display,
   scrollHz:p.hz||0,smoothWheel:p.smooth!==false,cAssist:p.assist||0,wrap:p.wrap===false?0:1,grading:p.grading};
};
export function convertWorkbench(snapshot,study){
 const validator=Object.create(Desk.prototype);
 validator.validateSnapshot(snapshot);
 const data={language:snapshot.prefs.language==='zh'?'zh-CN':'en',rows:{}},out=data.rows;
 for(const group of Object.keys(study.transferSpec()))out[group]=[];
 out.prefs.push(['ui',json(settings(snapshot.prefs))]);
 const src=snapshot.rows,byId=new Map([['@scratch',{id:'@scratch',lab:99}]]);
 for(const [id,body,batch]of src.items){
   const q=storedCourseItem(plain(body));
   byId.set(id,q);out.items.push([q.id,json(q),batch]);
 }
 out.banks=src.banks;
 out.members=src.members.map(([key,id])=>[key,byId.get(id).id]);
 const answers={},shown={},ids=[];
 for(const [key,body]of src.drafts){
   const q=byId.get(key),v=plain(body);requireData(q&&isRow(v));
   if(v.star&&!q.scratch&&key!=='@scratch')out.flags.push([q.id,1,Date.now()]);
   if(q.lab)out.drafts.push([q.id,String(v.source??q.starter??''),Date.now(),String(v.input||'')]);
   if(v.notes)out.plans.push([q.id,String(v.notes)]);
   if(!q.lab&&Array.isArray(v.answers)&&v.answers.length){
     ids.push(q.id);answers[q.id]=legacyAnswer(q,v.answers);
     if(v.lastGrade&&!v.pending)shown[q.id]=verdict(v.lastGrade);
   }
 }
 if(ids.length)out.prefs.push(['session',json({group:'',type:'',scope:'practice',pos:0,ids,random:false,values:answers,shown,peek:{}})]);
 for(const [key,day,when]of src.days){
   const q=byId.get(key);if(q)out.days.push([day,q.id,'lesson',when]);
 }
 const paper=(e,when,finished)=>{
   requireData(isRow(e)&&Array.isArray(e.ids)&&Array.isArray(e.answers));
   const end=finished?when:e.until;
   const first=Number.isSafeInteger(e.start)?e.start:Math.max(0,end-60000);
   const ex={id:out.papers.length+1,start:first,end,minutes:Math.max(1,Math.round((end-first)/60000)),
     ids:[],answers:{},pos:0,flags:[],filter:{},legacy:true};
   if(finished)Object.assign(ex,{ended:when,timeout:!!e.expired,score:e.score,right:0,skips:0,keys:{},codeResults:{},originalCount:e.ids.length});
   for(const [i,key] of e.ids.entries()){
     const q=byId.get(key);
     if(!q||key==='@scratch'){requireData(finished);continue}
     ex.ids.push(q.id);
     ex.answers[q.id]=legacyAnswer(q,e.answers[i]);
     if(e.flags?.[i])ex.flags.push(q.id);
     if(finished){
       const status=legacyExamVerdict(q,e.results[i],ex.answers[q.id]);ex.keys[q.id]=status;
       if(status==='AC')ex.right++;
       if(status==='SKIP')ex.skips++;
       if(q.lab)ex.codeResults[q.id]={passed:e.records?.[i]?.passed||0,total:e.records?.[i]?.total||0,log:e.records?.[i]?.log||''};
     }
   }
   ex.pos=Math.min(ex.ids.length-1,Math.max(0,Number(e.pos)||0));
   out.papers.push([ex.id,json(ex),finished?1:0]);return ex.id;
 };
 let batch=[];
 for(const [key,when,kind,code,body]of src.history){
   const row=plain(body);
   if(kind==='exam'){
      const id=paper(row,when,true);for(const a of batch)a[10]=id;batch=[];continue;
   }
   const q=byId.get(key);if(!q)continue;
   const mode=kind==='exam-item'?'exam':kind==='quiz'?'practice':kind==='lesson'?'lesson':kind;
   const value=q.lab?String(row.source||''):legacyAnswer(q,row.answer);
   const result=mode==='exam'?legacyExamVerdict(q,code,value):verdict(code);
   const correct=result!=='SKIP'&&['exam','practice','judge','lesson'].includes(mode)?+(result==='AC'):null;
   const extra=q.lab&&row.source!=null?deflateRawSync(Buffer.from(json({verdict:result,mode,passed:row.passed||0,total:row.total||0,
       log:row.log||'',ms:row.ms||0,cases:[{name:'1',input:row.input||'',output:row.expected||'',stdout:row.firstOutput||'',stderr:'',verdict:result,ms:row.ms||0,source:'custom'}]}))).toString('base64'):null;
   const hist=[out.history.length+1,q.id,mode,when,json(value),correct,result,Number(row.ms)||0,row.passed??null,row.total??null,null,extra];
   if(mode==='exam')batch.push(hist);
   out.history.push(hist);
 }
 for(const [body]of src.papers)paper(plain(body),0,false);
 study.validateSnapshot(data);
 return data;
}

export function previousProfiles(folder,accounts){
 const file=join(folder,'workbench.sqlite3');
 const stat=lstatSync(file,{throwIfNoEntry:false});
 if(!stat||!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1)return null;
 const db=new DatabaseSync(file,{readOnly:true});
 let candidates;
 try{
   if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='profile'").get())return null;
   candidates=db.prepare('SELECT id,folded FROM profile').all();
 }finally{db.close()}
 if(!candidates.length)return null;
 accounts.catalog.exec('CREATE TABLE IF NOT EXISTS previous_accounts(origin TEXT PRIMARY KEY)');
 const pending=new Map(candidates.filter(c=>!accounts.one('SELECT 1 FROM previous_accounts WHERE origin=?',c.id)).map(c=>[c.folded,c.id]));
 let misses=0,delay=0;
 return {
    any:()=>pending.size>0,
    sign(b,create){
      const key=typeof b.name==='string'?b.name.trim().normalize('NFKC').toLowerCase():'';
      const owner=pending.get(key);
      if(!owner||accounts.one('SELECT id FROM users WHERE handle=?',key))return accounts.login(b,create);
      if(accounts.active)throw Error('当前窗口已有账号，请先退出登录。');
      if(create)throw Error('已有同名账号，请登录或换一个账号名。');
      if(delay>Date.now())throw Error('请稍后再试。');
      const desk=new Desk(folder,{skipAutomatic:true});
      try{
        try{desk.sign({name:b.name,password:b.password,create:false,automatic:false})}
        catch{
          if(++misses>=5)delay=Date.now()+5000;
          throw Error('账号名或密码不正确。');
        }
        requireData(desk.owner===owner);
        const snapshot=desk.snapshot();
        const result=accounts.login(b,true,{owner,snapshot});
        pending.delete(key);misses=delay=0;
        return result;
      }finally{desk.close()}
    }
 };
}

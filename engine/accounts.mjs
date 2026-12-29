import {convertWorkbench} from './transition.mjs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const options={N:32768,r:8,p:3,maxmem:64*1024*1024};
const hash=(value,salt)=>scryptSync(value,salt,32,options);
const sha=value=>createHash('sha256').update(value).digest('hex');
const valid=(cond,msg)=>{if(!cond)throw Error(msg)};
const credential=(s)=>{valid(typeof s==='string'&&s.length>=8&&s.length<=128&&s.trim(),'密码请使用 8 至 128 个字符。');return s};
function accountName(s){
 const name=typeof s==='string'?s.normalize('NFKC').trim():'';
 valid(/^[\p{L}\p{N}_.·-][\p{L}\p{N}_.· -]{0,23}$/u.test(name),'账号名限 1 至 24 个字符，可用中文、字母、数字、空格、点、横线和下划线。');
 return name;
}
function match(row,password){
 valid(typeof password==='string'&&password.length<=128,'请输入有效密码。');
 const got=hash(password,row?.salt||Buffer.alloc(16));
 return !!row&&timingSafeEqual(got,row.checksum);
}
export class Accounts{
 constructor(folder,openStudy){
   this.folder=folder;this.openStudy=openStudy;
   this.users=path.join(folder,'用户');
   this.catalog=new DatabaseSync(path.join(folder,'账号.sqlite3'));
   this.catalog.exec('PRAGMA busy_timeout=4000; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,handle TEXT NOT NULL UNIQUE,name TEXT NOT NULL,salt BLOB NOT NULL,checksum BLOB NOT NULL,created INTEGER NOT NULL,grant_hash TEXT,expires INTEGER)');
   const key=sha(path.resolve(folder).toLowerCase());
   this.remember=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share'),'CStudyOffline','remember',key+'.dat');
   this.active=null;this.firstBoot=true;this.failures=0;this.retryAt=0;
   // A process exit after the catalog commit must not leave a recoverable
   // sign-in. Only finish removals that were explicitly committed.
   if(this.one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='profile_cleanup'")){
     for(const row of this.catalog.prepare('SELECT id,grant_hash FROM profile_cleanup').all())this.finishCleanup(row);
   }
 }
 one(sql,...p){return this.catalog.prepare(sql).get(...p)}
 run(sql,...p){return this.catalog.prepare(sql).run(...p)}
 // The sign-in screen can remember a language before there is a first account.
 // Never rewrite an existing study database or its UI preferences merely to read this setting.
 language(){
   if(!this.one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='display_language'"))return 'zh-CN';
   const load=id=>this.one('SELECT lang FROM display_language WHERE user_id=?',id)?.lang;
   const preference=(this.active&&load(this.active.id))||load('');
   return preference==='en'?'en':'zh-CN';
 }
 setLanguage(lang){
   valid(lang==='en'||lang==='zh-CN','请选择受支持的语言。');
   this.catalog.exec('BEGIN IMMEDIATE');
   try{
     this.catalog.exec("CREATE TABLE IF NOT EXISTS display_language(user_id TEXT PRIMARY KEY,lang TEXT NOT NULL CHECK(lang IN ('zh-CN','en')))");
     // Accounts that predate language support keep Chinese until they choose a different language.
     this.catalog.exec("INSERT OR IGNORE INTO display_language SELECT id, 'zh-CN' FROM users");
     const save=id=>this.run('INSERT OR REPLACE INTO display_language(user_id,lang) VALUES(?,?)',id,lang);
     // Save the sign-in language independently of each account.
     save(this.active?this.active.id:'');
     this.catalog.exec('COMMIT');
   }catch(e){this.catalog.exec('ROLLBACK');throw e}
   return {language:lang};
 }
 get study(){return this.active?.study}
 isOpen(ticket){return typeof ticket==='string'&&!!this.active&&this.active.ticket===ticket}
 info(){
   const ready=this.one('SELECT COUNT(*) AS count FROM users').count>0;
   return {user:null,first:!ready};
 }
 profile(id){
   valid(/^[0-9a-f-]{36}$/.test(id),'账号目录无效。');
   return path.join(this.users,id,'进度.sqlite3');
 }
 session(row,study,auto){
   const ticket=randomBytes(32).toString('hex');
   this.active={ticket,study,id:row.id,name:row.name,auto};
   return {ticket,user:{name:row.name,auto}};
 }
 details(){return {name:this.active.name,auto:this.active.auto}}
 rememberLogin(id,enabled){
   if(!enabled){
     this.run("UPDATE users SET grant_hash=NULL,expires=NULL WHERE id=?",id);
     try{if(fs.existsSync(this.remember))fs.unlinkSync(this.remember)}catch{}
     return;
   }
   const token=randomBytes(32).toString('hex');
   fs.mkdirSync(path.dirname(this.remember),{recursive:true});
   const temp=this.remember+'.tmp-'+randomUUID();
   fs.writeFileSync(temp,token,{encoding:'utf8',flag:'wx',mode:0o600});
   try{
     fs.renameSync(temp,this.remember);
     this.run('UPDATE users SET grant_hash=?,expires=? WHERE id=?',sha(token),Date.now()+30*86400000,id);
   }finally{if(fs.existsSync(temp))fs.unlinkSync(temp)}
 }
 open(row,auto){
    const f=this.profile(row.id);
    for(const folder of [this.users,path.dirname(f)]){
       fs.mkdirSync(folder,{recursive:true});
       const info=fs.lstatSync(folder);
       valid(info.isDirectory()&&!info.isSymbolicLink(),'账号目录无效。');
    }
    const study=this.openStudy(f,row.id);
    let warning='';
    try{this.rememberLogin(row.id,auto)}
    catch{auto=false;this.run('UPDATE users SET grant_hash=NULL,expires=NULL WHERE id=?',row.id);warning='无法保存本机自动登录设置，本次仍可正常使用。'}
    this.firstBoot=false;this.retryAt=0;this.failures=0;
    return {...this.session(row,study,auto),warning};
 }
 boot(ticket){
   if(this.isOpen(ticket))return {user:this.details()};
   if(this.firstBoot&&!this.active){
    this.firstBoot=false;
    let token='';
    try{if(fs.statSync(this.remember).size===64)token=fs.readFileSync(this.remember,'utf8')}catch{}
    if(/^[a-f0-9]{64}$/.test(token)){
     const row=this.one('SELECT * FROM users WHERE grant_hash=? AND expires>?',sha(token),Date.now());
     if(row)return this.open(row,true);
    }
   }
   return this.info();
 }
 confirm(row,password,invalid='账号名或密码不正确。'){
   valid(Date.now()>=this.retryAt,'请稍后再试。');
   if(!match(row,password)){
     if(++this.failures>=5)this.retryAt=Date.now()+Math.min(60000,1500*(this.failures-4));
     throw Error(invalid);
   }
   this.failures=0;this.retryAt=0;
 }
 login(b,create,migration=null){
    valid(!this.active,'当前窗口已有账号，请先退出登录。');
    const prior=typeof b.name==='string'?b.name.trim().normalize('NFKC'):'';
    const name=(migration||!create&&this.one('SELECT 1 FROM users WHERE handle=?',prior.toLowerCase()))?prior:accountName(b.name);
    const handle=name.toLowerCase(),auto=b.auto===true;
    const old=this.one('SELECT * FROM users WHERE handle=?',handle);
    if(!create){this.confirm(old,b.password);return this.open(old,auto)}
    valid(!old,'已有同名账号，请登录或换一个账号名。');
    const salt=randomBytes(16),id=randomUUID(),checksum=hash(credential(b.password),salt);
    this.catalog.exec('BEGIN IMMEDIATE');
    try{
      this.run('INSERT INTO users (id,handle,name,salt,checksum,created) VALUES(?,?,?,?,?,?)',id,handle,name,salt,checksum,Date.now());
      const session=this.open({id,name},auto);
      if(this.one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='display_language'")){
        this.run('INSERT OR REPLACE INTO display_language(user_id,lang) VALUES(?,?)',id,this.language());
      }
      if(migration){
        const data=convertWorkbench(migration.snapshot,this.active.study);
        this.active.study.initializeFromBackup(data);
        this.run('CREATE TABLE IF NOT EXISTS display_language(user_id TEXT PRIMARY KEY,lang TEXT NOT NULL CHECK(lang IN (\'zh-CN\',\'en\')))');
        this.run('INSERT OR REPLACE INTO display_language(user_id,lang) VALUES(?,?)',id,data.language);
        this.run('INSERT INTO previous_accounts(origin) VALUES(?)',migration.owner);
      }else this.active.study.life?.created();
      this.catalog.exec('COMMIT');return session;
    }catch(err){
      this.catalog.exec('ROLLBACK');
      if(this.active?.id===id){this.active.study.close();this.active=null}
      throw err;
    }
 }
 toggle(enabled){
    this.rememberLogin(this.active.id,enabled===true);this.active.auto=enabled===true;return this.details();
 }
 change(b){
   const row=this.one('SELECT * FROM users WHERE id=?',this.active.id);
   this.confirm(row,b.current,'当前密码不正确，请重新输入。');
   valid(b.password!==b.current,'新密码与原密码相同。');
   const salt=randomBytes(16),checksum=hash(credential(b.password),salt);
   this.run('UPDATE users SET salt=?,checksum=?,grant_hash=NULL,expires=NULL WHERE id=?',salt,checksum,row.id);
   this.active.auto=false;this.active.ticket=randomBytes(32).toString('hex');
   return {ticket:this.active.ticket,user:this.details()};
 }
 // Never accept a path or a target account ID from the interface. Only the
 // progress database and backups created by this application belong to us.
 profileFiles(id){
   const fail='账号文件夹中有无法识别的文件。请先将其他文件移到别处，再试一次。';
   valid(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id),fail);
   const folder=path.dirname(this.profile(id));
   valid(path.dirname(folder)===this.users&&path.basename(folder)===id,fail);
   for(const dir of [this.users,folder]){
     const info=fs.lstatSync(dir,{throwIfNoEntry:false});
     if(!info)return null;
     valid(info.isDirectory()&&!info.isSymbolicLink(),fail);
   }
   const files=fs.readdirSync(folder,{withFileTypes:true}).map(file=>{
     valid(file.isFile()&&!file.isSymbolicLink()&&/^(?:进度|导入题库|学习记录-\d{14}-[a-f\d]{4})\.sqlite3(?:-(?:wal|shm|journal))?$/.test(file.name),fail);
     return path.join(folder,file.name);
   });
   return {folder,files};
 }
 finishCleanup({id,grant_hash}){
   try{
     if(this.one('SELECT 1 FROM users WHERE id=?',id))return false;
     if(grant_hash){
       const entry=fs.lstatSync(this.remember,{throwIfNoEntry:false});
       if(entry?.isFile()&&entry.size===64&&sha(fs.readFileSync(this.remember))===grant_hash)
         fs.unlinkSync(this.remember);
     }
     const scope=this.profileFiles(id);
     if(scope){
       for(const f of scope.files)fs.unlinkSync(f);
       fs.rmdirSync(scope.folder);
     }
     this.run('DELETE FROM profile_cleanup WHERE id=?',id);
     return true;
   }catch{return false}
 }
 // Recheck the stored paper at the point of the transition. A page may
 // have been left open across a deadline or a failed save.
 checkExam(action,keep){
   const study=this.active.study;
   const row=study.one('SELECT info FROM exams WHERE finished=0 ORDER BY id DESC LIMIT 1');
   const paper=row&&JSON.parse(row.info);
   valid(!study.grading&&(!paper||!paper.pendingAt&&paper.end>Date.now()),'考试正在交卷或评测，请稍后再试。');
   if(!paper)return;
   valid(action!=='delete','有未交卷的考试，请交卷后再删除账号。');
   valid(keep===paper.id,'考试状态已变化，请返回考试确认进度后再操作。');
 }
 deleteCurrent(b){
   const active=this.active;
   valid(active,'请先登录本地账号。');
   valid(b?.confirmed===true&&Object.keys(b).every(k=>k==='confirmed'||k==='current'),'请确认删除当前账号。');
   this.checkExam('delete');
   const row=this.one('SELECT * FROM users WHERE id=?',active.id);
   this.confirm(row,b.current,'当前密码不正确，请重新输入。');
   const id=active.id;
   const unavailable='暂时无法删除账号。请关闭正在使用学习文件的程序，再试一次。';
   try{this.profileFiles(id)}catch(err){
      if(err.code)throw Error(unavailable);
      throw err;
   }
   // Close the files before unlinking them. No profile content is touched
   // until the account deletion AND the cleanup marker are durable.
   let closed=false;
   try{
     this.catalog.exec('BEGIN IMMEDIATE');
     this.catalog.exec('CREATE TABLE IF NOT EXISTS profile_cleanup(id TEXT PRIMARY KEY,grant_hash TEXT)');
     this.run('INSERT INTO profile_cleanup VALUES(?,?)',id,row.grant_hash);
     if(this.one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='display_language'")){
        this.run('DELETE FROM display_language WHERE user_id=?',id);
     }
     valid(this.run('DELETE FROM users WHERE id=?',id).changes===1,unavailable);
     active.study.close();closed=true;
     this.catalog.exec('COMMIT');
   }catch{
     try{this.catalog.exec('ROLLBACK')}catch{}
     if(closed)active.study=this.openStudy(this.profile(id),id);
     throw Error(unavailable);
   }
   this.active=null;this.firstBoot=false;
   return {...this.info(),deleted:true,cleanupPending:!this.finishCleanup(row)};
 }
 logout(keepExam){
   this.checkExam('exit',keepExam);
   this.rememberLogin(this.active.id,false);
   this.active.study.life?.leave();
   this.active.study.close();this.active=null;this.firstBoot=false;return this.info();
 }
 close(){this.active?.study?.close();this.active=null;this.catalog.close()}
}

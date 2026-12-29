// Offline profile transfers. Only an explicit update check leaves the device.
import {createCipheriv,createDecipheriv,randomBytes,randomUUID,scrypt} from 'node:crypto';
import {promisify} from 'node:util';
import {gzipSync,gunzipSync} from 'node:zlib';

export const releaseVersion='3.0.0-rc.3';
export const maxArchive=64*1024*1024;
export const maxRequest=Math.ceil(maxArchive/3)*4+8192;
const maxContent=192*1024*1024;
const signature=Buffer.from('CSTUDY01');
const derive=promisify(scrypt);
const processKey=randomUUID();
const fail=code=>{throw new TransferError(code)};
class TransferError extends Error {}
export function requireData(ok){if(!ok)fail('invalid')}
export const isRow=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const isText=v=>typeof v==='string';
export function plain(v){
  return JSON.parse(v,(k,x)=>{
    if(['__proto__','prototype','constructor'].includes(k)&&isRow(x))fail('invalid');
    return x;
  });
}
const semver=value=>{
  const m=/^v?(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(?:-rc\.([1-9]\d{0,4}))?$/.exec(value);
  return m?[+m[1],+m[2],+m[3],m[4]?+m[4]:Infinity]:null;
};
export function compareVersions(a,b){
  const x=semver(a),y=semver(b);
  if(!x||!y)return null;
  for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;
  return 0;
}
export async function latestRelease(request=fetch,current=releaseVersion){
  const url='https://api.github.com/repos/ZhaoBan1124/c-study-workbench/releases?per_page=50';
  const reply=await request(url,{redirect:'error',signal:AbortSignal.timeout(8500),headers:{Accept:'application/vnd.github+json','User-Agent':'C-Study-Workbench'}});
  if(!reply.ok)fail(reply.status===403||reply.status===429?'limit':'network');
  const data=await reply.json();
  if(!Array.isArray(data))fail('network');
  let found=null;
  for(const row of data){
    if(!row||row.draft!==false||typeof row.tag_name!=='string'||!row.tag_name.startsWith('v'))continue;
    const tag=row.tag_name.slice(1);
    if(!semver(tag)||Boolean(row.prerelease)!==tag.includes('-rc.')||row.prerelease&&!current.includes('-rc.'))continue;
    if(!found||compareVersions(tag,found)>0)found=tag;
  }
  return {latest:found,newer:!!found&&compareVersions(found,current)>0};
}

// A separate passphrase protects the archive. No account password, recovery
// token, session key, device path or another owner's rows enter this format.
async function archiveKey(secret,salt){
  if(!isText(secret)||!secret.trim()||secret.length<8||secret.length>128)fail('passphrase');
  return derive(secret,salt,32,{N:32768,r:8,p:2,maxmem:64*1024*1024});
}
async function pack(value,secret){
  const text=JSON.stringify(value);
  if(Buffer.byteLength(text)>maxContent)fail('size');
  const salt=randomBytes(16),iv=randomBytes(12),key=await archiveKey(secret,salt);
  try{
    const cipher=createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(signature);
    const bytes=Buffer.concat([signature,salt,iv,cipher.update(gzipSync(text)),cipher.final(),cipher.getAuthTag()]);
    if(bytes.length>maxArchive)fail('size');
    return bytes.toString('base64');
  }finally{key.fill(0)}
}
async function unpack(raw,secret){
  if(!isText(raw)||raw.length>maxRequest||raw.length%4)fail('invalid');
  const buf=Buffer.from(raw,'base64');
  if(buf.length>maxArchive)fail('size');
  if(buf.length<64||!buf.subarray(0,8).equals(signature)||buf.toString('base64')!==raw)fail('invalid');
  const key=await archiveKey(secret,buf.subarray(8,24));
  let bytes;
  try{
    const cipher=createDecipheriv('aes-256-gcm',key,buf.subarray(24,36),{authTagLength:16});
    cipher.setAAD(signature);cipher.setAuthTag(buf.subarray(-16));
    bytes=Buffer.concat([cipher.update(buf.subarray(36,-16)),cipher.final()]);
  }catch{fail('unlock')}finally{key.fill(0)}
  try{return plain(gunzipSync(bytes,{maxOutputLength:maxContent}).toString('utf8'))}
  catch{fail('invalid')}
}

// All identifiers come from a fixed list in the application. A file contains
// only row values, never SQL, column names, database files or account IDs.
export function capture(db,spec,owner){
  const data={};
  for(const [key,{table,fields,scoped,readable=true,condition='',order='rowid'}]of Object.entries(spec)){
    const where=scoped?' WHERE owner=?':condition;
    const sql='SELECT '+fields.join(',')+' FROM '+table+where+' ORDER BY '+order;
    data[key]=!readable?[]:db.prepare(sql).all(...(scoped?[owner]:[])).map(row=>
      fields.map(k=>row[k] instanceof Uint8Array?Buffer.from(row[k]).toString('base64'):row[k]));
  }
  return data;
}
export function table(table,keys,types,extra={}){
  const fields=keys.split(' ');
  if(fields.length!==types.length)throw Error('Invalid table definition');
  return {table,fields,types,...extra};
}
export function validateTables(spec,data){
  requireData(isRow(data)&&Object.keys(spec).length===Object.keys(data).length);
  for(const [key,{fields,types}] of Object.entries(spec)){
    requireData(Array.isArray(data[key]));
    for(const values of data[key]){
      requireData(Array.isArray(values)&&values.length===fields.length);
      values.forEach((v,i)=>{
        const type=types[i];if(v===null&&/[A-Z]/.test(type))return;
        switch(type.toLowerCase()){
          case 'i':return requireData(Number.isSafeInteger(v));
          case 'n':return requireData(Number.isFinite(v));
          case 's':case 'b':return requireData(isText(v));
          case 'j':return requireData(isText(v)&&plain(v)!==undefined);
          default:fail('invalid');
        }
      });
    }
  }
  const items=new Set(data.items.map(r=>r[0]));
  const batches=new Set(data.banks.map(r=>r[1]));
  const seen=new Set();
  requireData(items.size===data.items.length&&batches.size===data.banks.length);
  for(const [seq,id,title,stamp]of data.banks){
    requireData(seq>=1&&stamp>=0&&id.length<=128&&title.length<=255&&!/[\p{Cc}\p{Cf}]/u.test(title));
  }
  for(const [group,id]of data.members){
    requireData(items.has(id)&&batches.has(group));seen.add(id);
  }
  requireData(seen.size===items.size);
}
export function replaceTables(db,spec,rows,owner){
  for(const [key,{table,fields,types,scoped,condition=''}]of Object.entries(spec)){
    db.prepare('DELETE FROM '+table+(scoped?' WHERE owner=?':condition)).run(...(scoped?[owner]:[]));
    const cols=scoped?['owner',...fields]:fields;
    const put=db.prepare('INSERT INTO '+table+'('+cols.join(',')+') VALUES('+cols.map(()=>'?').join(',')+')');
    for(const row of rows[key]){
      const args=row.map((v,i)=>v!==null&&types[i].toLowerCase()==='b'?Buffer.from(v,'base64'):v);
      if(scoped)args.unshift(owner);
      put.run(...args);
    }
  }
}
export function profileSession(read,write){
  function readStatus(){try{return JSON.parse(read()||'{}')||{}}catch{return {}}}
  function save(changes){write(JSON.stringify({...readStatus(),...changes}))}
  return {
    created(){save({first:true})},
    start(){
      const s=readStatus();
      const recovered=!!s.dirty&&s.run!==processKey;
      const previous=s.recovery||s.position||{page:'home'};
      const reminder=s.first?'guide':s.version!==releaseVersion?'changes':'';
      const recovery=recovered?previous:s.recovery||null;
      save({run:processKey,dirty:true,recovery});
      return {recovery,reminder};
    },
    record(v){
      const p=v?.page,id=v?.id;
      if(isText(p)&&/^[a-zA-Z]{1,24}$/.test(p)&&(!id||isText(id)&&id.length<=180)){
        save({position:{page:p,id:id||''}});
      }
    },
    seen(){save({first:false,version:releaseVersion})},
    handled(){save({recovery:null})},
    leave(){save({dirty:false,recovery:null})},
    resumed(){save({dirty:true,run:processKey})}
  };
}
export function services(edition,get){
  let pending=null,timer=null,working=false,download=null,expiry=null;
  const drop=()=>{download=null;clearTimeout(expiry)};
  const clear=()=>{pending=null;clearTimeout(timer);timer=null;drop()};
  const call=async(action,input={})=>{
    const owner=get();
    const live=()=>owner&&owner.session===get()?.session;
    if(!owner)return {issue:'session'};
    const {life}=owner;
    if(action==='enter')return life.start();
    if(action==='position'){life.record(input);return {ok:true}}
    if(action==='seen'||action==='handled'||action==='leave'||action==='resumed'){
      life[action]();if(action==='leave')clear();return {ok:true};
    }
    if(action==='forget'){clear();return {ok:true}}
    if(working)return {issue:'busy'};
    working=true;
    try{
      if(action==='check'){
        try{return await latestRelease()}catch(e){return {issue:e.message==='limit'?'limit':'network'}}
      }
      if(owner.busy())fail('busy');
      if(action==='export'){
        const at=Date.now(),value={edition,format:1,version:releaseVersion,at,profile:owner.name,data:owner.read()};
        const file=await pack(value,input.secret);
        if(!live())fail('session');
        return {file,at};
      }
      if(owner.exam())fail('paper');
      if(action==='preview'){
        clear();
        const pack=await unpack(input.file,input.secret);
        if(!live())fail('session');
        if(pack?.edition!==edition){
          if(!owner.convert||pack?.format!==1||!semver(pack.version)||compareVersions(pack.version,releaseVersion)>0)fail('edition');
          try{pack.data=owner.convert(pack.edition,pack.data)}catch{fail('invalid')}
          if(!pack.data)fail('edition');
        }
        if(pack.format!==1||!Number.isSafeInteger(pack.at)||pack.at<0||!isText(pack.version)||!semver(pack.version)||!isText(pack.profile)||pack.profile.length>128)fail('invalid');
        if(compareVersions(pack.version,releaseVersion)>0)fail('future');
        let info;
        try{info=owner.validate(pack.data)}catch{fail('invalid')}
        const ticket=randomUUID();
        pending={data:pack.data,ticket,session:owner.session};
        timer=setTimeout(clear,5*60*1000);timer.unref();
        return {ticket,profile:pack.profile,at:pack.at,version:pack.version,info};
      }
      if(action==='restore'){
        if(!pending||pending.ticket!==input.ticket||input.confirmed!==true||pending.session!==owner.session)fail('expired');
        const data=pending.data;clear();
        owner.replace(data);
        return {ok:true};
      }
      return {issue:'invalid'};
    }catch(e){return {issue:e instanceof TransferError?e.message:'storage'}}
    finally{working=false}
  };
  // A random, short-lived, single-use link keeps the archive off the native
  // message channel. Only the active account can issue or redeem a link.
  async function request(action,data){
    const session=get()?.session;
    const result=await call(action,data);
    if(!result.file)return result;
    if(!session||get()?.session!==session)return {issue:'session'};
    drop();
    const key=randomUUID();
    download={key,session,bytes:Buffer.from(result.file,'base64')};
    expiry=setTimeout(drop,120000);expiry.unref();
    return {download:key,at:result.at};
  }
  function send(route,res){
    if(!download||route!=='archive/'+download.key||get()?.session!==download.session)return false;
    const {bytes}=download;drop();
    const name='C-Study-'+new Date().toISOString().slice(0,10)+'.cstudy';
    res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+name+'"',
      'Content-Length':bytes.length,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'});
    res.end(bytes);return true;
  }
  return {call,request,send,clear,get active(){return working}};
}

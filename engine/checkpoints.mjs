// Extra judge points are generated inside the service, never received from a client.
// Output oracles here are independent of the learner's program and the bundled C answers.
import {createHash,randomInt} from 'node:crypto';
import {lessonPoint,lessonLimits} from './lesson-points.mjs';
import {probePlan,sourceRule} from './requirements.mjs';

const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const join=xs=>xs.join(' ');
const rows=xs=>xs.join('\n');
const sum=a=>a.reduce((s,x)=>s+x,0);
const pair=(input,result)=>({input:String(input),output:String(result)});
const line=a=>a.length+'\n'+join(a);
const digits=n=>Array.from(String(Math.abs(n)),Number);
const pad=(n,k=2)=>String(n).padStart(k,'0');
const asc=(a,b)=>a-b;
function gcd(x,y){while(y)[x,y]=[y,x%y];return x}
function rational(a,b){const g=gcd(a,b);return b===g?String(a/g):a/g+'/'+b/g}
function prime(n){
  if(n<2)return false;
  for(let i=2;i*i<=n;i++)if(n%i===0)return false;
  return true;
}
function fib(n){let a=0,b=1;while(n-->0)[a,b]=[b,a+b];return a}
function fact(n){let v=1;while(n>1)v*=n--;return v}
// printf rounds exact half-way binary values to even. Do not loosen format checking.
function fixed(value,d=2){
  const magnitude=Math.abs(value),shift=magnitude*2**d;
  let s=magnitude.toFixed(d);
  if(shift%1===0.5&&Number(s.at(-1))%2)s=s.slice(0,-1)+(Number(s.at(-1))-1);
  return (value<0||Object.is(value,-0)?'-':'')+s;
}
function timePair(rand){
  const a=rand(1,1330),b=rand(a+1,1439);
  const show=t=>pad(Math.floor(t/60))+pad(t%60);
  return [show(a)+' '+show(b),b-a];
}
const helpers={list,join,rows,sum,pair,line,digits,pad,asc,gcd,rational,fib,fact,fixed,timePair};

const printOnly=new Set(['1_7_1','1_7_2','1_7_3']);
// All legal values for these small, single-integer domains are already in the fixed suite.
const completeDomain={'2_7_14':10,'4_7_6':10,'4_7_14':6,'11_7_5':9,'14_6_2':9};
const otherFactorials=[2,3,4,6,7,8,9];
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const backwards=s=>[...s].reverse().join('');
const sign=x=>pair(x,'sign('+x+') = '+Math.sign(x));
function classify(chars){
  const letters=chars.match(/[A-Za-z]/g)?.length||0;
  const blanks=chars.match(/[ \n]/g)?.length||0;
  const nums=chars.match(/[0-9]/g)?.length||0;
  return 'letter = '+letters+', blank = '+blanks+', digit = '+nums+', other = '+(chars.length-letters-blanks-nums);
}
function primes(lo,hi){return list(hi-lo+1,i=>lo+i).filter(prime)}
function countedGrades(a,cutoffs){
  return pair(line(a),join(cutoffs.map((c,i)=>a.filter(x=>x>=c&&(!i||x<cutoffs[i-1])).length)));
}
function cash(x){return Math.floor(x/100)+'.'+pad(x%100)}
function words(r,i){
  const w=r.word(2+i),other=r.word(w.length);
  return [w+'b',w,w+'a',other+'Z',w.slice(0,1).toUpperCase()];
}
function letters(r,i){
  const s=r.word(2+i);
  return [' '+s+' AAz9!? '+s,'X'+s+'YYaA0  ',s+'!\\Z[0]bc1~','Bb Yy 1\t'+s+'xQ'].at(i);
}
function programPoint(id,i,r){
  const {int,word,pick,nums}=r;
  const n=int(11,79),x=int(101,999),y=int(11,96);
  switch(id){
    case '2_7_4':{
      const a=nums(4,-999,999),s=sum(a);
      return pair(join(a),'Sum = '+s+'; Average = '+fixed(s/4,1));
    }
    case '2_7_5':{
      const money=int(12,1250),years=[0.5,1.5,3,6][i],rate=pick([0.01,0.032,0.047,0.08]);
      const v=money*((1+rate)**years-1);
      if(Math.abs(v*100%1-0.5)<0.00001)return null;
      return pair(join([money,years,rate]),'interest = '+fixed(v));
    }
    case '2_7_6':{
      const [a,b]=i%2?[x,y]:[y,x];
      return pair(join([a,b]),rows(['+','-','*','/'].map((op,j)=>join([a,op,b,'=',[a+b,a-b,a*b,Math.trunc(a/b)][j]]))));
    }
    case '2_7_7':case '2_7_8':case '2_7_9':{
      const v=(i%2?-1:1)*(n+0.5),rec=id==='2_7_7',root=id==='2_7_8';
      const t=rec?1/v:root?(v<0?(v+1)**2+2*v+1/v:Math.sqrt(v)):v;
      const d=root?2:1;
      return pair(v,'f('+fixed(v,d)+') = '+fixed(t,d));
    }
    case '2_7_10':{
      const [s,t]=timePair(int);
      return pair(s,pad(Math.floor(t/60))+':'+pad(t%60));
    }
    case '2_7_11':case '2_7_12':{
      const k=i%2?x:n,odd=id==='2_7_11';
      return pair(k,'sum = '+fixed(sum(list(k,j=>odd?1/(2*j+1):(-1)**j/(3*j+1))),odd?6:3));
    }
    case '2_7_13':{
      const hi=i===3?n:n+int(1,17);
      return pair(join([n,hi]),rows(['fahr celsius',...list(1+Math.floor((hi-n)/2),j=>{
        const f=n+2*j;return f+fixed(5*(f-32)/9,1).padStart(6);
      })]));
    }
    case '3_7_1':case '5_6_2':return sign((i%2?-1:1)*x);
    case '3_7_2':{
      const a=[-x,i%2?y:-x,i===1?-y:y];if(i>1)a.reverse();
      return pair(join(a),a.sort(asc).join('->'));
    }
    case '3_7_3':case '10_7_3':{
      const s=([' \n','\t0','  ','ab'][i])+word(id==='3_7_3'?6:n,'aE9Z\t !3')+'7?';
      return pair((id==='3_7_3'?'':s.length+'\n')+s,classify(s));
    }
    case '3_7_4':{
      const a=[n,n+1,[2*n+1,2*n+2,2*n,n][i]],p=sum(a),s=p/2;
      const area=Math.sqrt(s*(s-a[0])*(s-a[1])*(s-a[2]));
      return pair(join(i%2?a.reverse():a),i<2?'These sides do not correspond to a valid triangle':'area = '+fixed(area)+'; perimeter = '+fixed(p));
    }
    case '3_7_5':{
      const fuel=[90,93,97,90][i],service=i%2?'e':'m';
      const cents=n*({90:695,93:744,97:793})[fuel]*(service==='m'?95:97);
      return cents%100===50?null:pair(join([n,fuel,service]),cash(Math.round(cents/100)));
    }
    case '3_7_6':{
      const end=int(2006,2095);
      return pair(end,rows(list(Math.floor((end-2000)/4),j=>2004+4*j)));
    }
    case '3_7_7':{
      const limit=int(2,18)*10,speed=[11*limit/10-1,11*limit/10,3*limit/2-1,3*limit/2][i];
      return pair(join([speed,limit]),!i?'OK':'Exceed '+fixed((speed-limit)*100/limit,0)+'%. '+(i===3?'License Revoked':'Ticket 200'));
    }
    case '3_7_8':return countedGrades([59,60,69,70,79,80,89,90,...nums(i?y:992,0,100)],[90,80,70,60,0]);
    case '3_7_9':{
      const w=[1600,2500,3500,4500][i]+int(1,40)/5;
      return pair(w,fixed((w-1600)*[0.05,0.1,0.15,0.2][i]));
    }
    case '3_7_10':{
      const a=[n,n+1,n-0.1,-n-0.2,n-1,n,n+3];
      return pair(a.length+' '+n+'\n'+rows(a),rows(a.filter(v=>v<n).map(v=>'On Sale! '+fixed(v,1))));
    }
    case '3_7_11':case '3_7_12':{
      const water=id==='3_7_11',v=(i%2?y+50:int(1,12))+0.2;
      return pair(v,water?fixed(v<=15?4*v/3:2.5*v-17.5):'cost = '+fixed(0.53*v+0.05*Math.max(0,v-50)));
    }
    case '4_7_1':{
      const a=nums(3+i*3,1,999);
      return pair(join([...a,i%2?0:-y,31,29]),sum(a.filter(v=>v%2)));
    }
    case '4_7_2':{
      const guesses=[n+1,n-1,n+2,n-2,n];
      const a=[guesses.slice(2),guesses,guesses.slice(0,2),guesses][i],max=i===3?4:5;
      const attempts=a.indexOf(n),win=attempts>=0&&attempts<max;
      const out=a.slice(0,win?attempts:max).map(v=>v<n?'Too small':'Too big');
      return pair(n+' '+max+'\n'+rows([...a,-1]),rows([...out,win?(attempts<3?'Lucky You!':'Good Guess!'):'Game Over']));
    }
    case '4_7_3':case '4_7_4':{
      const m=x*10000+(i%2?y*10:0),d=digits(m);
      return pair(m,id==='4_7_3'?join(d)+' ':join([d.length,sum(d)]));
    }
    case '4_7_5':{const a=nums(3+i*5,-9999,9999);return pair(line(a).replace('\n',' '),'min = '+Math.min(...a))}
    case '4_7_7':case '5_6_5':{
      const start=n+i*83,end=start+int(2,35),ps=primes(start,end);
      return pair(join([start,end]),id==='4_7_7'?join([ps.length,sum(ps)]):'Sum of ( '+ps.map(p=>p+' ').join('')+') = '+sum(ps));
    }
    case '4_7_8':case '5_6_14':{
      const a=int(1,9),k=int(2,9),parts=list(k,t=>Number(String(a).repeat(t+1)));
      const head=id==='4_7_8'?'':'fn('+a+', '+k+') = '+parts.at(-1)+'\n';
      return pair(join([a,k]),head+'s = '+sum(parts));
    }
    case '4_7_9':{
      const ans=[];
      for(let a=Math.floor(n/5);a>0;a--)for(let b=Math.floor(n/2);b>0;b--){
        const c=n-5*a-2*b;
        if(c>0)ans.push('fen5:'+a+', fen2:'+b+', fen1:'+c+', total:'+(a+b+c));
      }
      return pair(n,rows([...ans,'count = '+ans.length]));
    }
    case '4_7_10':case '5_6_6':{
      const a=n*6,b=y*9,g=gcd(a,b);
      return pair(join([a,b]),id==='4_7_10'?join([g,a*b/g]):g);
    }
    case '4_7_11':{
      const eps=1/(3*x+2),k=Math.ceil((1/eps-1)/3);
      return pair(eps,'sum = '+fixed(sum(list(k+1,j=>(-1)**j/(1+3*j))),6));
    }
    case '4_7_12':{
      const k=int(6,42);
      return pair(k,fixed(sum(list(k,j=>fib(j+3)/fib(j+2)))));
    }
    case '4_7_13':{
      const k=int(3,23);
      return pair(k,fixed(sum(list(k+1,j=>1/fact(j))),8));
    }
    case '4_7_15':{
      const v=int(1,499)/100;let t=1,s=1;
      for(let j=1;t>=0.00001;j++){t=t*v/j;s+=t}
      return pair(v,fixed(s,4));
    }
    case '4_7_16':{
      const k=fib(int(8,20))+(i%2);let m=1;while(fib(m)<k)m++;
      return pair(k,m);
    }
    case '4_7_17':case '5_6_15':{
      const fn=id==='5_6_15',v=(fn?[153,371,1634,8208]:[153,370,371,407])[i];
      const lo=v-(i===1?0:int(1,20)),hi=v+(i===2?0:int(1,24));
      const items=list(hi-lo+1,j=>j+lo).filter(m=>sum(digits(m).map(d=>d**String(m).length))===m);
      return pair(join([lo,hi]),rows(items.map(m=>fn&&(m===lo||m===hi)?m+' is a narcissistic number':m)));
    }
    case '5_6_1':{
      const [a,b,c,d]=nums(4,-120,120).map(v=>v/4);
      return pair(join([a,b,c,d]),'dist = '+fixed(Math.hypot(a-c,b-d)));
    }
    case '5_6_4':{
      const k=n*n+[0,-1,1,0][i];
      return pair(k,Number.isInteger(Math.sqrt(k))?'YES':'NO');
    }
    case '5_6_7':case '12_6_2':{
      const d=i?int(1,9):0,m=(i%2?-1:1)*(x*10000+d*101);
      const count=digits(m).filter(k=>k===d).length;
      return pair(join([m,d]),id==='5_6_7'?'Number of digit '+d+' in '+m+': '+count:count);
    }
    case '5_6_8':case '7_6_2':{
      const a=[-x,y,x,-x][i],b=[-y,-x,x,y][i];
      return pair(join([a,b]),(id==='7_6_2'?'':'max = ')+Math.max(a,b));
    }
    case '5_6_9':{
      const m=i%2?-x:x;return pair(join([m,m+y]),'sum = '+(m*2+y)*(y+1)/2);
    }
    case '5_6_10':{
      const k=[4,5,7,8][i],ch=word(1,'aX*9&!Zbc0pqVWxy');
      return pair(k+' '+ch,rows(list(k,j=>' '.repeat(k-j-1)+(ch+' ').repeat(j+1))));
    }
    case '5_6_11':{
      const k=int(4,13),m=i===1?k:int(1,k);
      return pair(join([m,k]),'result = '+fact(k)/fact(k-m));
    }
    case '5_6_12':{
      const m=(i%2?1:-1)*(x*10000+y*10);
      return pair(m,Math.sign(m)*Number(backwards(String(Math.abs(m)))));
    }
    case '5_6_13':{
      const k=int(7,17),lo=fib(k),hi=fib(k+1)+i,t=int(1,23);
      return pair(join([lo,hi,t]),'fib('+t+') = '+fib(t)+'\n'+join([lo,fib(k+1)]));
    }
    case '5_7_1':{
      const eps=n/10**(i+3);
      let t=1,s=1;for(let j=1;t>=eps;j++){t*=j/(2*j+1);s+=t}
      return pair(eps,'PI = '+fixed(s*2,5));
    }
    case '6_7_1':case '7_6_3':{
      const fn=id==='7_6_3',a=nums((fn?10:20)-i,-95,95);
      if(i!==1)a[a.length-1]=x;
      if(i===0||i===3)a[1]=x;
      const k=a.indexOf(x);
      return fn?pair(line(a)+'\n'+x,k<0?'Not found':'index = '+k):
        pair(a.length+' '+x+'\n'+join(a),k<0?'Not Found':k);
    }
    case '6_7_2':case '6_7_3':case '6_7_4':case '6_7_8':case '7_6_4':{
      const a=nums(10-i,-90,90);
      a[1]=a.at(-1);if(i%2===0)a[2]=a[a.length-2]=x;
      const input=line(a),hi=Math.max(...a);
      if(id==='6_7_2')return pair(input,join(a.reverse()));
      if(id==='6_7_3')return pair(input,hi+' '+a.indexOf(hi));
      if(id==='6_7_4'){
        const deltas=a.slice(1).map((v,j)=>v-a[j]);
        return pair(input,rows(list(Math.ceil(deltas.length/3),j=>join(deltas.slice(3*j,3*j+3)))));
      }
      if(id==='6_7_8')return pair(input,join(a.sort(asc).reverse()));
      return pair(input,'After sorted the array is: '+join(a.sort(asc)));
    }
    case '6_7_5':{
      const a=[0,0,x*1000,...nums(i===0?997:n,0,999999)];
      const count=Array(10).fill(0);for(const d of a.join(''))count[+d]++;
      const mx=Math.max(...count);
      return pair(line(a),mx+': '+join(list(10,j=>j).filter(j=>count[j]===mx)));
    }
    case '6_7_6':{
      const a=nums(6+i,-90,90);a[[5+i,0,3,2][i]]=-x;a[[0,3,5+i,1][i]]=x;
      const input=line(a),lo=a.indexOf(-x);
      [a[0],a[lo]]=[a[lo],a[0]];
      const hi=a.indexOf(x);[a[a.length-1],a[hi]]=[a[hi],a.at(-1)];
      return pair(input,join(a)+' ');
    }
    case '6_7_7':{
      const a=nums(9-i,-99,99).sort(asc),v=[x,-x,a[2],0][i];
      return pair(line(a)+'\n'+v,join([...a,v].sort(asc))+' ');
    }
    case '6_7_9':{
      const a=list([2,5,6,4][i],()=>nums([6,2,3,4][i],-500,500));
      return pair(rows([join([a.length,a[0].length]),...a.map(join)]),rows(a.map(sum)));
    }
    case '6_7_10':{
      const k=int(12,44);
      return pair(k,list(k,j=>String(fib(j+1)).padStart(11)+(j%5===4&&j+1<k?'\n':'')).join(''));
    }
    case '6_7_11':case '6_7_12':case '6_7_13':case '6_7_14':case '6_7_16':case '6_7_17':{
      const s=letters(r,i);
      if(id==='6_7_11')return pair(s,s.match(/[B-DF-HJ-NP-TV-Z]/g)?.length||0);
      if(id==='6_7_12'){
        const ch=[' ','A','0','\t'][i];
        return pair(s+'\n'+ch,s.split(ch).length-1);
      }
      if(id==='6_7_13')return pair(s,backwards(s));
      if(id==='6_7_14')return pair(s+'#',s.replace(/[a-z]/gi,c=>c<'a'?c.toLowerCase():c.toUpperCase()));
      if(id==='6_7_16')return pair(s,[...new Set(s.match(/[A-Z]/g))].join('')||'Not Found');
      return pair(s,s.replace(/[A-Z]/g,c=>alphabet[25-alphabet.indexOf(c)]));
    }
    case '6_7_15':return pair(word(2)+'00'+x+'ab 0'+y+'!8',x*10000+y*10+8);
    case '7_6_1':{
      const a=(i%2?-x:x)/4,b=(i>1?-y:y)/2;
      return pair(join([a,b]),'The sum is '+fixed(a+b)+'\nThe diff is '+fixed(a-b));
    }
    case '7_6_5':case '13_7_3':{
      const fn=id==='7_6_5',s=word(fn?8:35,fn?'abcXZA012':' mxnZa? 0');
      const t=s+(i%2?'':'x')+backwards(s),v=i>1?t.slice(0,s.length-2)+'!'+t.slice(s.length-1):t;
      const yes=backwards(v)===v?'Yes':'No';
      return pair(v,fn?rows([yes,v]):rows([v,yes]));
    }
    case '7_6_6':{
      const f=pick([0.125,0.375,0.625,0.875]);
      return pair(x+f,'The integer part is '+x+'\nThe fractional part is '+f);
    }
    case '7_6_7':{
      const s='A'+word(9,' aXA7@!\t')+'\n'+word(2);
      const count=re=>s.match(re)?.length||0,a=[count(/[A-Z]/g),count(/[a-z]/g),count(/ /g),count(/[0-9]/g)];
      return pair(s,join([...a,s.length-sum(a)]));
    }
    case '7_6_8':{
      const t=word(5)+' '+word(13),m=[19,20,6,1][i];
      return pair(m+'\n'+t,t.slice(m-1));
    }
    case '7_6_9':{
      const c=['a',' ','Z','8'][i],s=word(2)+c.repeat(3)+word(9)+c;
      return pair(c+'\n'+s,s.split(c).join(''));
    }
    case '7_6_10':{
      const s=' '+word(16-i,'abc1 XY?')+'z ';
      return pair(s,backwards(s));
    }
    case '7_7_1':{
      const a=nums([3,5,10,15][i],0,100);
      return pair(line(a),'average = '+fixed(sum(a)/a.length)+'\nmax = '+fixed(Math.max(...a))+'\nmin = '+fixed(Math.min(...a)));
    }
    case '7_7_2':case '7_7_3':{
      const a=words(r,i),s=rows([a.length,...a]);
      return pair(s,id==='7_7_2'?'Min is: '+a.sort()[0]:'The longest is: '+a.reduce((p,c)=>p.length>=c.length?p:c));
    }
    case '8_6_1':{
      const a=nums(4,-80,80),[b,c,d,e]=a;
      return pair(join(a),'('+b+'+'+c+'i) * ('+d+'+'+e+'i) = '+(b*d-c*e)+' + '+(b*e+c*d)+'i');
    }
    case '8_6_2':{
      const a=list(2+i,()=>join([pad(int(1,9999),15),word(15),int(0,100)]));
      return pair(rows([a.length,...a]),rows(['学号 姓名 成绩',...a]));
    }
    case '8_7_1':{
      const [a,b,c,d]=nums(4,2,99);
      return pair(a+'/'+b+' '+c+'/'+d,rational(a*d+c*b,b*d));
    }
    case '8_7_2':{
      const a=list(2+i,()=>[word(9),int(200,700)/4,y/2,x/2]);
      return pair(rows([a.length,...a.map(join)]),rows(a.map(([s,b,c,d])=>s+' '+fixed(b+c-d))));
    }
    case '8_7_3':case '8_7_4':{
      const single=id==='8_7_3',k=[10,6,5,3][i],win=[0,4,2,2][i];
      const a=list(k,j=>[pad(j+x,5),word(9),...(single?[int(0,100)]:j===win?nums(3,96,100):nums(3,10,95))]);
      const t=rows([k,...a.map(join)]),avg=sum(a.map(v=>v[2]))/k;
      if(single)return pair(t,rows([fixed(avg),...a.filter(v=>v[2]<avg).map(v=>v[1]+' '+v[0])]));
      return pair(t,join([a[win][1],a[win][0],sum(a[win].slice(2))]));
    }
    case '9_6_1':{
      const b=pick([-4,-3,-2,2,3,4]),e=int(6,14);return pair(b+' '+e,b**e);
    }
    case '9_6_2':{const k=int(7,29);return pair(k,fib(k))}
    case '9_6_3':{const v=(i%2?-1:1)*(x*10000+y);return pair(v,rows(digits(v)))}
    case '9_6_4':return pair(x*1000+i,(x*1000+i).toString(2));
    case '9_6_5':{
      const k=pick([4,6,8,9,13,14,16,17,18]);
      return pair(k,'fact('+k+') = '+fact(k)+'\nsum = '+sum(list(k,j=>fact(j+1))));
    }
    case '9_6_6':return pair(i%2?-x:x,'wrong input!');
    case '9_6_7':return pair(pick(['Sunday','Monday','Tuesday','Thursday','Friday'])+word(1+i),'wrong input!');
    case '10_7_2':return countedGrades([0,59,60,84,85,100,...nums(n,0,100)],[85,60,0]);
    case '13_7_4':{
      const s=letters(r,i);return pair(s,[...s].sort().join(''));
    }
    case '13_7_5':{
      const s=letters(r,i)+' AZaz',k=[-x,x,-26,52][i];
      return pair(s+'\n'+k,s.replace(/[a-z]/gi,c=>{
        const b=c<'a'?65:97;
        return String.fromCharCode(b+((c.charCodeAt(0)-b+k)%26+26)%26);
      }));
    }
    case '14_7_3':{
      const m=int(60,19990),ps=[];
      for(let v=m-1;ps.length<10;v--)if(prime(v))ps.push(String(v).padStart(6));
      return pair(m,ps.join(''));
    }
    default:throw Error('Missing exercise checks: '+id);
  }
}

// The seed controls only the extra cases. Existing public examples and edge cases
// always run. A supplied seed is for repeatable tests and is never an HTTP option.
function randomSource(seed){
  let state=seed>>>0;
  const int=(lo,hi)=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return lo+Math.floor(state/4294967296*(hi-lo+1));
  };
  const pick=a=>a[int(0,a.length-1)];
  return {int,pick,nums:(n,lo,hi)=>list(n,()=>int(lo,hi)),
    word:(n,chars='abcdefghijklmnpqrstuvwxyz')=>list(n,()=>pick(chars)).join('')};
}

export function profile(q){
  if(q.imported||q.scratch||(!q.lessonKey&&(!q.lab||!q.id)))return null;
  const rule=sourceRule(q);
  let extra=0,kind='varied';
  if(q.lessonKey){
    if(['first','keyboard','printing','repair'].includes(q.lessonKey))kind='text';
    else if(rule?.values)kind='recalculate';
    else extra=lessonLimits[q.lessonKey]?.length??4;
  }else if(printOnly.has(q.id))kind='text';
  else if(rule?.values)kind='recalculate';
  else if(completeDomain[q.id])kind='exhaustive';
  else if(q.id==='5_6_3'){kind='exhaustive';extra=otherFactorials.length}
  else extra=4;
  const probes=rule?.values?3:rule?.contract||rule?.syntax?1:0;
  return {kind,rule:rule?.tag||'',extra,probes,added:extra+probes};
}
export function fullCount(q){return q.samples.length+q.tests.length+(profile(q)?.added||0)}
const stdin=s=>s.replace(/\r\n?/g,'\n').replace(/\n$/,'');
// An identical answer gets the same cases in practice, on exam submission and after a restart.
// The caller cannot supply or reroll a seed by resubmitting the same code.
export function submissionChecks(q,source){
  const seed=createHash('sha256').update(q.lessonKey||q.id||'').update('\0').update(source.replace(/\r\n?/g,'\n')).digest().readUInt32LE();
  return checkpoints(q,seed);
}
export function checkpoints(q,seed=randomInt(0x100000000)){
  const info=profile(q);
  if(!info)return {extra:[],probes:[]};
  const r=randomSource(seed),seen=new Set([...q.samples,...q.tests].map(t=>stdin(t.input)));
  if(completeDomain[q.id]){
    for(let k=1;k<=completeDomain[q.id];k++)if(!seen.has(String(k)))throw Error('Incomplete domain: '+q.id);
  }
  const extra=[];
  for(let i=0;i<info.extra;i++){
    let t;
    for(let attempt=0;attempt<100;attempt++){
      t=q.lessonKey?lessonPoint(q.lessonKey,i,r,helpers):
        q.id==='5_6_3'?pair(otherFactorials[i],fact(otherFactorials[i])):programPoint(q.id,i,r);
      if(t&&!seen.has(stdin(t.input)))break;
      t=null;
    }
    if(!t)throw Error('No additional case for '+(q.lessonKey||q.id));
    seen.add(stdin(t.input));
    extra.push({...t,check:'varied',hidden:true});
  }
  const probes=probePlan(q,r);
  if(probes.length!==info.probes)throw Error('Unexpected check count');
  return {extra,probes};
}

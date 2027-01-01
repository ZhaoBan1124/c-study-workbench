// Practice exercises have their own prompts and limits, independent of the lab IDs.
export const lessonLimits={series:[5,6,7,8],nested:[4,6,7,8,9],looptrace:[2,5,6,7,8,9,10,11,12]};
export function lessonPoint(key,i,r,h){
  const {list,join,rows,sum,pair,line,digits,pad,asc,gcd,rational,fib,fact,fixed,timePair}=h;
  const {int,word,nums}=r;
  const a=int(41,399),b=int(11,39),s=word(4+i),t='z'+word(3+i);
  const values=nums(7+i,-90,90);
  switch(key){
    case 'input':return pair(join([a,b]),a*b);
    case 'arithmetic':{const v=nums(3,-1000,1000);return pair(join(v),fixed(sum(v)/3))}
    case 'updates':return pair(a,join([a,a-2,2*(a-2)]));
    case 'format':return pair(join([b,a/4]),pad(b,3)+' '+fixed(a/4));
    case 'digits':return pair(...timePair(int));
    case 'math':return pair(join([a/2,b]),fixed(a/2+b+Math.hypot(a/2,b)));
    case 'condition':{const n=i%2?-a:a;return pair(n,n%2?'odd':'even')}
    case 'ranges':return pair(a,2*a+6);
    case 'logic':{
      const n=i%2?a*b:a*b+1,d=i===3?0:b;
      return pair(join([n,d]),d&&n%d===0?'YES':'NO');
    }
    case 'swap':{
      const v=[a,i%2?a:-a,b],input=join(v);return pair(input,v.sort(asc)[1]);
    }
    case 'ternary':{
      const v=[a,i%2?a+b:a-b];return pair(join(v),i%2?'2 '+v[1]:'1 '+a);
    }
    case 'choices':return pair(word(1,'DEFGHIJKLMNOPQRSTUVWYZ'),0);
    case 'count':return pair(a,Math.ceil(a/2)**2);
    case 'looptrace':{
      const n=lessonLimits.looptrace[i];return pair(n,rows(list(n,k=>join([k+1,2**k,2**(k+1)]))));
    }
    case 'sentinel':{
      const v=nums(5+i,0,99);
      return pair(join([...v,10,0,11,...(i%2?[-b,a]:[])]),v.filter(k=>k>10).length+1);
    }
    case 'extrema':{
      values[1]=values[4+i]=-a-100;return pair(line(values),join([-a-100,5+i]));
    }
    case 'split':case 'scope':{
      const v=a*100000+b*10;
      return pair(v,key==='split'?digits(v).filter(x=>!x).length:v+' '+sum(digits(v)));
    }
    case 'series':{
      const n=lessonLimits.series[i];return pair(n,sum(list(n,k=>Number('3'.repeat(k+1)))));
    }
    case 'epsilon':{
      const n=int(5,25);return pair(n,fixed(sum(list(n+1,j=>1/fact(j))),6));
    }
    case 'nested':{
      const n=lessonLimits.nested[i];return pair(n,rows(list(n,j=>'#'.repeat(n-j))));
    }
    case 'enumerate':{
      const n=int(23,100);return pair(n,list(1+Math.floor(n/5),k=>n-k*5).filter(v=>v%2===0).length);
    }
    case 'prime':return pair(join([a*4,b*6]),gcd(a*4,b*6));
    case 'pair':case 'memo':{const n=int(8,28);return pair(n,fib(n+1))}
    case 'contract':{
      const v=i%2?[b,-a]:[-a,b];return pair(join(v),Math.min(...v));
    }
    case 'product':{
      const m=int(1,8),n=int(m,12);return pair(join([m,n]),fact(n)/fact(m-1));
    }
    case 'helpers':return pair(join([a,a+b]),sum(list(b+1,k=>a+k).filter(v=>v%10===7)));
    case 'void':{const n=int(7,30);return pair(n,join(list(n,k=>k+1)))}
    case 'array':return pair(line(values),values.at(-1)-values[0]);
    case 'locate':case 'binary':{
      const v=[...values,b,b];if(key==='binary')v.sort(asc);
      const k=v.findIndex(n=>key==='binary'?n>b:n===b);
      return pair(v.length+' '+b+'\n'+join(v),k<0&&key==='binary'?v.length:k);
    }
    case 'buckets':{
      const v=nums(b,0,9);return pair(line(v),new Set(v).size);
    }
    case 'ordered':{const v=values.slice(0,3);return pair(join(v),join(v.sort(asc)))}
    case 'matrix':return pair(rows([join(values.slice(0,3)),join(values.slice(3,6))]),rows(values.slice(0,3).map((n,j)=>n+values[j+3])));
    case 'chars':case 'strings':case 'cursor':case 'mixed':{
      const v=' '+word(20+i,' aAbB2\t0 Cde7')+'Z9  ',spaces=v.split(' ').length-1;
      if(key==='chars')return pair(v,join([v.match(/[A-Z]/g).length,v.match(/[0-9]/g).length]));
      if(key==='strings')return pair(v,spaces);
      if(key==='cursor')return pair(v,v.replaceAll(' ',''));
      return pair(a+'  \n'+v,a+' '+spaces);
    }
    case 'textops':return pair('4\n'+join([s,t+'z',s+'y',s]),t+'z');
    case 'address':return pair(-a,5-a);
    case 'writeback':return pair(a*10+b,join([Math.floor((a*10+b)/60),(a*10+b)%60]));
    case 'arrayptr':return pair(line(values),join(values.map(k=>k*2)));
    case 'pointerlimit':return pair(line(values),values.filter(n=>n%2===0).length);
    case 'memory':return pair(line(values),values.filter(n=>n*values.length<sum(values)).length);
    case 'records':return pair(join([s,a,b/4]),s+' '+fixed(a-b/4));
    case 'teams':{
      const ns=[s,t,s+'a'],v=[b,100,i?b:100];
      return pair(rows([3,...ns.map((name,j)=>name+' '+v[j])]),rows(ns.filter((name,j)=>v[j]*3>sum(v))));
    }
    case 'compound':return pair(join(values.slice(0,4)),join([values[0]-values[2],values[1]-values[3]]));
    case 'fractions':{const c=int(1,100);return pair(b+'/'+c+' '+c+'/10',rational(b,10))}
    case 'basecase':return pair(b,b*(b+1)/2);
    case 'direction':return pair(a,a.toString(8));
    case 'names':return pair(['red','green','blue','RED'][i]+s,-1);
    case 'limits':{
      const m=a*1000,n=-b*10000;return pair(join([m,n]),m*m+n*n);
    }
    case 'bits':{
      const n=int(0,65535),k=int(0,15);return pair(join([n,k]),join([n|(1<<k),n^(1<<k)]));
    }
    case 'lifetime':{
      const v=nums(22+i,0,1);return pair(join(v),v.filter((k,j)=>!k&&v[j-1]).length);
    }
    case 'modules':return pair(a,Math.ceil(a/12));
    case 'debug':return pair(line(values),Math.max(...values.slice(1).map((v,j)=>Math.abs(v-values[j]))));
    case 'comparator':return pair(line(values),join([...values].sort((x,y)=>y-x)));
    case 'linked':return pair(line(values),values.filter(v=>v>0).length);
    case 'stack':return pair('--'+s+'--'+t+'-',s.slice(0,-2)+t.slice(0,-1));
    case 'queue':{
      const v=[0,0,a,b,0,2,3,4,0,...list(i,()=>0)],q=[];
      for(const op of v){if(op===0)q.shift();else if(q.length<3)q.push(op)}
      return pair(line(v),join([q.length,q[0]??-1]));
    }
    case 'streams':return pair(join(values)+(i%2?' x 1':''),i%2?'Invalid':values.filter(v=>v<0).length);
    case 'parse':return pair(rows([' '+b+' 2 ','3 4 '+s,'-5 1','200 30','1','6\t'+b]),8*b);
    case 'inventory':if(s===t)return null;return pair('6\n'+join([s,t,t,s,t.toUpperCase(),s+'s']),s+' 2');
    case 'capstone':return pair(rows([3,s+' 90 '+b,s+'x 11 '+b,t+' '+b+' 90']),rows([(90+b)+' 2',s,t]));
    default:throw Error('Missing practice checks: '+key);
  }
}

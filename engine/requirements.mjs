// Only exercises with a stated method or a fixed numeric operand have source rules.
// The normal judge still compiles the untouched answer and runs all ordinary cases first.
const tasks={
  '2_7_1':{tag:'square',values:[3]},
  '2_7_2':{tag:'digits',values:[152]},
  '2_7_3':{tag:'temperature',values:[150]},
  '2_7_14':{tag:'powers',syntax:true},
  '4_7_6':{tag:'powers',syntax:true},
  '4_7_14':{tag:'pattern',syntax:true},
  '11_7_5':{tag:'pattern',syntax:true},
  '14_6_2':{tag:'pattern',syntax:true},
  '5_6_1':{tag:'precision',contract:'double d=dist(0,0,0,1.03125);if(!(d>1.03124999&&d<1.03125001))return 0;'},
  '5_6_3':{tag:'factorial',contract:'for(int i=0,v=1;i<=10;++i){if(i)v*=i;if(fact(i)!=v)return 0;}'},
  '5_6_4':{tag:'boolean',contract:'for(int i=0;i<90;++i){if(IsSquare(i*i)!=1||(i>0&&IsSquare(i*i+i)!=0))return 0;}'},
  '5_6_5':{tag:'prime',syntax:true,contract:'if(prime(-7)!=0||prime(1)!=0||prime(2)!=1||prime(37)!=1||prime(49)!=0)return 0;'},
  '5_6_11':{tag:'factorial',contract:'double v=1;for(int i=0;i<=14;++i){if(i)v*=i;if(fact(i)!=v)return 0;}'},
  '5_6_13':{tag:'fib',syntax:true},
  '5_6_15':{tag:'narcissistic',contract:'if(narcissistic(153)!=1||narcissistic(370)!=1||narcissistic(154)!=0||narcissistic(1634)!=1)return 0;'},
  '6_7_8':{tag:'selection',syntax:true},
  '6_7_10':{tag:'fibArray',syntax:true},
  '7_6_1':{tag:'writeback',contract:'float s=-7,d=-8;sum_diff(7.5f,-1.25f,&s,&d);if(s!=6.25f||d!=8.75f)return 0;'},
  '7_6_2':{tag:'writeback',contract:'int x=-20,y=-3,m=4;findmax(&x,&y,&m);if(m!=-3)return 0;'},
  '7_6_4':{tag:'selection',syntax:true,contract:'int a[]={7,0,-1,7};sort(a,4);if(a[0]!=-1||a[1]!=0||a[2]!=7||a[3]!=7)return 0;'},
  '7_6_5':{tag:'palindrome',contract:'char a[]="axya",b[]="xyyx";if(palindrome(a)!=false||palindrome(b)!=true)return 0;'},
  '7_6_6':{tag:'writeback',contract:'int i=-1;float f=-1;splitfloat(982.625f,&i,&f);if(i!=982||f!=0.625f)return 0;'},
  '7_6_8':{tag:'writeback',contract:`char a[20]="abcZ",s[20]="test";strmcpy(a,3,s);if(s[0]!='c'||s[1]!='Z'||s[2])return 0;`},
  '7_6_9':{tag:'writeback',contract:`char a[20]="aaBacaa";delchar(a,'a');if(a[0]!='B'||a[1]!='c'||a[2])return 0;`},
  '7_6_10':{tag:'inPlace',syntax:true,contract:`char a[20]="01 A";f(a);if(a[0]!='A'||a[1]!=' '||a[2]!='1'||a[3]!='0'||a[4])return 0;`},
  '8_6_2':{tag:'students',input:'003 Ivy 81\n072 Kai 99',contract:`
    struct student a[2]={0};inputArr(a,2);
    if(a[0].score!=81||a[1].score!=99)return 0;
    for(int j=0;j<4;j++)if(a[0].id[j]!="003"[j]||a[1].id[j]!="072"[j]||
      a[0].name[j]!="Ivy"[j]||a[1].name[j]!="Kai"[j])return 0;`},
  '9_6_1':{tag:'precision',contract:'double d=calc_pow(1.25,3);if(!(d>1.95312499&&d<1.95312501))return 0;'},
  '9_6_5':{tag:'factsum',syntax:true},
  '9_6_6':{tag:'month',contract:'if(getmonth(0)!=NULL||getmonth(13)!=NULL||getmonth(-4)!=NULL)return 0;'},
};
const lessons={
  keyboard:{tag:'comment',syntax:true},repair:{tag:'comment',syntax:true},
  design:{tag:'seats',values:[8,5,13]},
  values:{tag:'pages',values:[48,7,9]},
  literals:{tag:'notation',values:[15,31,0.035]},
  choices:{tag:'switch',syntax:true},helpers:{tag:'helper',syntax:true},
  memory:{tag:'allocation',syntax:true},records:{tag:'struct',syntax:true},
  basecase:{tag:'recursion',syntax:true},direction:{tag:'recursion',syntax:true},
  modules:{tag:'boxes',syntax:true},comparator:{tag:'qsort',syntax:true}
};
export function sourceRule(q){
  if(q.imported||q.scratch)return;
  const [map,id]=q.lessonKey?[lessons,q.lessonKey]:[tasks,q.id];
  if(Object.hasOwn(map,id))return map[id];
}

function vary(tag,i,r){
  const {int}=r;
  switch(tag){
    case 'digits':{
      // Cover internal and final zeros as well as three different, nonzero digits.
      const h=int(3,9),t=i===0?0:int(1,4),u=i===1?0:pickUnit(h,t,r);
      const n=h*100+t*10+u,tail=' = '+u+' + '+t+'*10 + '+h+'*100';
      return {values:[n],output:n+tail,alternatives:['152'+tail]};
    }
    case 'square':{
      const n=int(4+3*i,6+3*i),options=new Set();
      // The left-hand labels in this problem may be part of the format string.
      for(let mask=0;mask<16;mask++){
        const x=k=>mask&(1<<k)?n:3;
        options.add('y = '+x(0)+' * '+x(1)+'\n'+x(2)+' * '+x(3)+' = '+n*n);
      }
      const [output,...alternatives]=options;
      return {values:[n],output,alternatives};
    }
    case 'temperature':{
      const n=[int(36,68),int(78,119),int(162,219)][i];
      const tail=', celsius = '+Math.trunc(5*(n-32)/9);
      return {values:[n],output:'fahr = '+n+tail,alternatives:['fahr = 150'+tail]};
    }
    case 'seats':{
      const values=[8,5,13];values[i]+=[int(1,4),int(2,6),int(4,9)][i];
      const [a,b,c]=values;return {values,output:String(a*b-c)};
    }
    case 'pages':{
      const values=[48,7,9];values[i]+=int(3,14);
      const [a,b,c]=values;return {values,output:a+' '+(a-b-c)};
    }
    case 'notation':{
      const values=[15,31,0.035];values[i]=[int(16,29),int(40,62),int(45,92)/1000][i];
      return {values,output:values.slice(0,2).join(' ')+' '+values[2].toFixed(3)};
    }
  }
  throw Error('Unknown calculation');
}
function pickUnit(h,t,r){return r.pick([1,3,4,5,6,7,8,9].filter(n=>n!==h&&n!==t))}
export function probePlan(q,r){
  const rule=sourceRule(q);
  if(!rule)return [];
  if(rule.values)return [0,1,2].map(i=>({check:'recalculate',...vary(rule.tag,i,r)}));
  return [{check:rule.contract?'contract':'method',input:rule.input||'',output:''}];
}

// Use Clang's typed syntax tree. Exclude declarations and literals from headers, comments,
// disabled branches, strings containing the expected output, and the supplied driver.
function walk(node,visit){
  if(!node)return;
  const pending=[node];
  while(pending.length){
    const n=pending.pop();visit(n);
    if(n.inner)for(const child of n.inner)pending.push(child);
  }
}
const spelling=loc=>loc?.spellingLoc||loc;
const startsHere=(pos,start)=>pos&&!pos.includedFrom&&(!pos.file||pos.file==='main.c')&&pos.offset>=start;
function stringData(raw,values){
  const match=/^"([1-9][0-9]*)"$/.exec(raw);
  return match?values.indexOf(Number(match[1])):-1;
}
function hasComment(answer){
  const tokens=answer.match(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g)||[];
  return tokens.some(t=>t.startsWith('/')&&t.replace(/^\/[*/]|\*\/$/g,'').trim());
}
function literalPositions(ast,source,start,rule){
  const sites=new Map();
  walk(ast,node=>{
    if(!['IntegerLiteral','FloatingLiteral','StringLiteral'].includes(node.kind))return;
    const pos=spelling(node.range?.begin);
    if(!startsHere(pos,start))return;
    const from=pos.offset,to=from+pos.tokLen;
    const raw=source.toString('utf8',from,to);
    const quoted=node.kind==='StringLiteral';
    const key=quoted?stringData(raw,rule.values):rule.values.findIndex(v=>
      Number(node.value)===v||rule.tag==='notation'&&v<1&&Math.abs(Number(node.value)-v)<1e-8);
    if(key<0)return;
    if(rule.tag==='notation'&&![/^0+17[ul]*$/i,/^0x0*1f[ul]*$/i,/e-\d+[fl]?$/i][key].test(raw))return;
    if(!quoted&&!/^(?:\d|\.\d)/.test(raw))return;
    const floating=node.kind==='FloatingLiteral';
    const suffix=quoted?'':(raw.match(floating?/[fFlL]$/:/[uUlL]+$/)?.[0]||'');
    sites.set(from,{from,to,key,suffix,quoted,floating});
  });
  return [...sites.values()].sort((a,b)=>a.from-b.from);
}
export function substitute(source,sites,values){
  const bytes=Buffer.from(source),parts=[];let last=0;
  for(const {from,to,key,suffix,quoted,floating} of sites){
    const value=values[key];
    let text=String(value);
    if(floating&&Number.isInteger(value))text+='.0';
    parts.push(bytes.subarray(last,from),Buffer.from(quoted?'"'+text+'"':text+suffix));
    last=to;
  }
  parts.push(bytes.subarray(last));
  return Buffer.concat(parts).toString('utf8');
}
const stringFns=/^(?:__builtin_)?(?:str(?:cat|chr|cmp|coll|cpy|cspn|dup|len|ncat|ncmp|ncpy|ndup|nlen|pbrk|rchr|rev|spn|str|tok|xfrm|error|casecmp|ncasecmp)|mem(?:cpy|move|cmp|set|chr))$/;
function methods(ast,rule){
  const functions=new Map();
  for(const decl of ast.inner){
    const body=decl.kind==='FunctionDecl'&&decl.inner?.find(n=>n.kind==='CompoundStmt');
    if(!body||spelling(decl.loc)?.includedFrom)continue;
    const calls=new Set();functions.set(decl.name,{body,calls});
    walk(body,node=>{
      if(node.kind==='CallExpr')walk(node.inner?.[0],n=>{
        if(n.referencedDecl?.kind==='FunctionDecl')calls.add(n.referencedDecl.name);
      });
    });
  }
  const calls=(from,name,seen=new Set())=>{
    if(seen.has(from)||!functions.has(from))return false;
    seen.add(from);
    for(const fn of functions.get(from).calls)if(fn===name||calls(fn,name,seen))return true;
    return false;
  };
  const reachable=[...functions.keys()].filter(name=>name==='main'||calls('main',name));
  const has=fn=>calls('main',fn);
  const any=test=>reachable.some(fn=>{
    let found=false;walk(functions.get(fn).body,n=>{if(test(n))found=true});return found;
  });
  switch(rule.tag){
    case 'inPlace':{
      let bad=false;
      for(const [name,fn] of functions){
        if(name!=='f'&&!calls('f',name))continue;
        if([...fn.calls].some(c=>stringFns.test(c)))bad=true;
        walk(fn.body,n=>{
          if(n.kind==='VarDecl'&&/\[[^\]]*\]$/.test(n.type?.desugaredQualType||n.type?.qualType||'')&&
             !/\(\s*\*/.test(n.type?.qualType||''))bad=true;
        });
      }
      return !bad;
    }
    case 'fibArray':return any(n=>n.kind==='ArraySubscriptExpr'||
      n.kind==='VarDecl'&&/\[/.test(n.type?.desugaredQualType||n.type?.qualType||''))||
      ['malloc','calloc','realloc'].some(has);
    case 'selection':return !has('qsort')&&!has('qsort_r');
    case 'powers':case 'pattern':{
      // Merely indexing an answer table (including table[n-1]) is not a calculation.
      const computes=n=>{
        if(n.kind==='ArraySubscriptExpr'||n.kind==='UnaryExprOrTypeTraitExpr')return false;
        if(['BinaryOperator','CompoundAssignOperator'].includes(n.kind)&&/^(\+|-|\*|<<|>>|\||\/)=?$/.test(n.opcode))return true;
        if(rule.tag==='pattern'&&['WhileStmt','ForStmt','DoStmt'].includes(n.kind))return true;
        return n.inner?.some(computes);
      };
      return ['pow','powf','powl','ldexp','exp2'].some(has)||
        reachable.some(fn=>calls(fn,fn)||computes(functions.get(fn).body));
    }
    case 'prime':return calls('PrimeSum','prime');
    case 'fib':return calls('PrintFN','fib');
    case 'factsum':return calls('factsum','fact');
    case 'helper':return calls('sum7','ends7');
    case 'switch':return any(n=>n.kind==='SwitchStmt');
    case 'recursion':return reachable.some(fn=>calls(fn,fn));
    case 'allocation':return ['malloc','calloc','realloc','aligned_alloc'].some(has)&&has('free');
    case 'struct':return any(n=>n.kind==='MemberExpr');
    case 'boxes':return has('boxes');
    case 'qsort':return has('qsort');
    default:throw Error('Unknown source requirement');
  }
}
export function inspectRule(ast,text,start,rule){
  const buf=Buffer.from(text);
  if(rule.values){
    const sites=literalPositions(ast,buf,start,rule);
    return {sites,met:rule.values.every((_,j)=>sites.some(site=>site.key===j))};
  }
  if(rule.tag==='comment')return {met:hasComment(buf.toString('utf8',start))};
  return {met:methods(ast,rule)};
}

// Require a function to return control to its driver. An early exit with matching
// output must not substitute for a return value or a write to an output pointer.
export function checkedDriver(driver,contract){
  const original=driver.replace(/\bint\s+main\s*\(\s*(?:void\s*)?\)/,'static int __cs_driver(void)');
  if(original===driver)throw Error('Missing built-in function driver');
  const body=contract?
    'static int __cs_contract(void){'+contract+'return 1;}\nint main(void){__cs_done=__cs_contract();return 0;}':
    'int main(void){int rc=__cs_driver();__cs_done=1;return rc;}';
  return original+'\nstatic int __cs_done;\n__attribute__((export_name("__cs_completed"))) int __cs_completed(void){return __cs_done;}\n'+body;
}

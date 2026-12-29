// Shared by the picker and the local grader. Preserve significant whitespace in C literals.
export function examPool(bank,filter={}){
 const {groups,types,includeCaution=false}=filter;
 const groupSet=groups==null?null:new Set(groups);
 const typeSet=types==null?null:new Set(types);
 const unique=new Map();
 for(const q of bank){
   if(q.lab||q.discussion||(!includeCaution&&q.caution))continue;
   if(groupSet&&!groupSet.has(q.group)||typeSet&&!typeSet.has(q.type))continue;
   const source=q.original||q;
   const key=JSON.stringify([q.type,source.stem.replace(/\r\n?/g,'\n').trim(),source.options]);
   if(!unique.has(key))unique.set(key,q.id);
 }
 return [...unique.values()];
}
// Use the same question ID for a lab and for any test that reuses that lab.
// Each type gets one turn per round before another question of that type.
export function programPool(bank,{codeSets,codeKinds}={}){
 const kinds=codeKinds==null?null:new Set(codeKinds);
 const groups=codeSets==null?null:new Set(codeSets.map(Number));
 const ids=new Set();
 for(const q of bank){
    if(!q.lab||q.lesson||q.scratch||kinds&&!kinds.has(q.prototype?'function':'program'))continue;
    if(groups&&![q,...(q.testSources||[])].some(s=>groups.has(s.lab)))continue;
    ids.add(q.id);
 }
 return [...ids];
}
export function balancedPick(ids,count,type,shuffle){
 const buckets=new Map();
 for(const id of shuffle([...ids])){
   const k=type(id);
   if(!buckets.has(k))buckets.set(k,[]);
   buckets.get(k).push(id);
 }
 const active=shuffle([...buckets.values()]),picked=[];
 while(active.length&&picked.length<count){
    const bucket=active.shift();
    picked.push(bucket.pop());
    if(bucket.length)active.push(bucket);
 }
 // Keep each type together in the final paper, so the keyboard controls stay predictable.
 return picked.sort((a,b)=>String(type(a)).localeCompare(String(type(b))));
}

// Never add rounded item scores. Keep the original denominator after a library is removed.
export function examScore(right,total){
 return Math.round(right*1000/total)/10;
}
export function examTotals(paper){
 const total=paper.originalCount??paper.count??paper.ids.length;
 const {right,skips=0}=paper,answered=total-skips;
 return {total,answered,right,wrong:answered-right,skips};
}

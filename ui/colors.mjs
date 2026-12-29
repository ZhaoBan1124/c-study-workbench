// Curated colors only. Text and primary controls have separate tones in dark mode.
// id, name, light accent / white-on-color background, dark accent, dark surface tint
export const palettes=[
 ['blue','经典蓝','#2459dc','#98b8ff','#365993'],
 ['sky','晴空蓝','#0068a6','#76cfff','#286484'],
 ['teal','湖水青','#006e6a','#6bd9cc','#236f70'],
 ['green','松林绿','#22693c','#87dca0','#346842'],
 ['olive','橄榄绿','#526717','#b6d980','#616b2d'],
 ['ochre','琥珀黄','#875900','#f2cf73','#866710'],
 ['orange','落日橙','#aa470b','#ffb079','#96421c'],
 ['coffee','可可棕','#81513e','#f0bfa1','#925334'],
 ['rose','玫瑰红','#ac3354','#ffa5bb','#963e58'],
 ['plum','梅子紫','#92388e','#eea9ed','#853879'],
 ['violet','紫罗兰','#7240c1','#c8adff','#654395'],
 ['slate','石墨灰','#485366','#c4cedf','#455264']
];
export const palette=id=>palettes.find(entry=>entry[0]===id)||palettes[0];
const mix=(a,b,f)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+parseInt(b.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');
export function scheme(id,dark){
 const [,name,solid,bright,tint]=palette(id);
 const blue=dark?bright:solid;
 const bg=dark?mix('#0d1016',tint,.23):mix('#ffffff',solid,.05);
 const paper=dark?mix('#181a20',tint,.24):'#ffffff';
 return {name,solid,blue,canvas:bg,paper,frame:dark?mix('#111216',tint,.17):mix('#ffffff',solid,.06),
   on:dark?mix(bright,'#ffffff',.23):mix(solid,'#000000',.16),
   hover:mix(solid,'#000000',.16),
   pale:mix(paper,blue,dark?.15:.092),
   focus:mix(paper,blue,dark?.51:.39),
   soft:mix(paper,blue,dark?.055:.045),
   tag:mix(paper,blue,dark?.095:.071),
   line:mix(paper,blue,dark?.206:.15),
   ink:dark?mix('#f5f6f8',bright,.12):mix('#191c24',solid,.12),
   sub:dark?mix('#c4c8cf',bright,.17):mix('#4b515a',solid,.10),
   muted:dark?mix('#b1b6c1',bright,.12):mix('#555e69',solid,.09)};
}
export function paintPalette(doc,id,dark){
 const el=doc.documentElement,[selected]=palette(id);
 const colors=scheme(selected,dark);
 el.dataset.accent=selected;
 for(const [k,v] of Object.entries(colors))if(k!=='name')el.style.setProperty('--'+k,v);
 const frame=[colors.frame,colors.ink,dark?1:0,colors.blue].join('|');
 if(window.chrome?.webview&&el.dataset.windowTone!==frame){
   el.dataset.windowTone=frame;
   window.chrome.webview.postMessage('caption|'+frame);
 }
 const current=doc.getElementById('currentPalette');
 if(!current)return;
 current.textContent=colors.name;
 const reset=doc.querySelector('[data-act=defaultPalette]');
 if(reset)reset.disabled=selected===palettes[0][0];
 for(const item of doc.querySelectorAll('input[name=palette]'))item.checked=item.value===selected;
}

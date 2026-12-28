// Synthetic protocol fixtures. These files never enter the app or installer.
export const source='#include <stdio.h>\nint main(void){ int id; if(scanf("%d",&id)!=1)return 5; printf("ribbon.%d\\n",id); return 0; }';
export const library=()=>({format:'c-study/v1',items:[
  {kind:'lesson',id:'palette',group:'Workshop',title:'Ink & paper',prompt:'Explore a spare page.',example:source,input:'20',steps:['Open a clean page','Inspect the result']},
  {kind:'choice',id:'ink',group:'Studio',title:'Ink',prompt:'Pick the key named north.',choices:['east','north','west'],answers:[1],explanation:'The second key is north.'},
  {kind:'multiple',id:'thread',group:'Studio',title:'Threads',prompt:'Select the listed fibers.',choices:['linen','iron','wool'],answers:[2,0]},
  {kind:'boolean',id:'stamp',group:'Workshop',title:'Stamps',prompt:'This is a numbered test card.',answers:[false]},
  {kind:'fill',id:'glaze',group:'Workshop',title:'Glaze',prompt:'Name the finish and the batch.',answers:[['satin','Satin'],['dusk']]},
  {kind:'program',id:'ribbon',group:'Studio',title:'Ribbon',prompt:'Print the matching ribbon label.',hints:['Read a label.'],
    tests:[{name:'first',input:'1',output:'ribbon.1\n'},{name:'blank sign',input:'0',output:'ribbon.0\n'},{name:'reversal',input:'-42',output:'ribbon.-42\n'}],
    samples:[{input:'21',output:'ribbon.21\n'}],solution:source},
  {kind:'function',id:'pin',group:'Workshop',title:'Pin',prompt:'Define the label function.',
    starter:'int peg(int n){\n    \n}',driver:'#include <stdio.h>\nint peg(int n);\nint main(void){ printf("peg[%d]",peg(83)); return 0; }',
    tests:[{input:'',output:'peg[80]'}],solution:'int peg(int n){return n-3;}'}
]});

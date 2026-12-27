// draws a canvas board's own html, with its small template language filled in
const fs=require('fs');const DIR=__dirname+'/screens/';
module.exports=async(p,name)=>{const s=fs.readFileSync(DIR+name+'.dc.html','utf8');const body=s.match(/<\/helmet>([\s\S]*)<\/x-dc>/)[1],js=s.match(/data-dc-script[^>]*>([\s\S]*?)<\/script>/)[1];
await p.setContent('<style>body{margin:0}*{scrollbar-width:none}</style><link rel="stylesheet" href="http://localhost:4173/gab.css"><div id=r></div>');
await p.evaluate(([body,js])=>{class DCLogic{setState(){}};const C=new Function('DCLogic',js+';return Component')(DCLogic);const v=new C().renderVals();
const get=(x,c)=>x.trim().split('.').reduce((o,k)=>o?.[k],c);const t=document.createElement('template');t.innerHTML=body;
const walk=(n,c)=>{for(const k of [...n.childNodes]){if(k.nodeType==3){k.data=k.data.replace(/\{\{(.*?)\}\}/g,(_,x)=>get(x,c)??'')}else if(k.nodeType==1){
if(k.localName=='sc-for'){const l=get(k.getAttribute('list').slice(2,-2),c)||[];for(const i of l){const f=document.createDocumentFragment();for(const q of k.childNodes)f.append(q.cloneNode(true));walk(f,{...c,[k.getAttribute('as')]:i});k.before(f)}k.remove()}
else if(k.localName=='sc-if'){if(get(k.getAttribute('value').slice(2,-2),c)){const f=document.createDocumentFragment();f.append(...k.childNodes);walk(f,c);k.before(f)}k.remove()}
else{for(const a of [...k.attributes])if(a.value.includes('{{')){if(/^on/i.test(a.name))k.removeAttribute(a.name);else k.setAttribute(a.name,a.value.replace(/\{\{(.*?)\}\}/g,(_,x)=>get(x,c)??''))}walk(k,c)}}}};
walk(t.content,v);document.getElementById('r').append(t.content)},[body,js]);
await p.evaluate(()=>document.fonts.load('16px Gabarito').then(()=>document.fonts.ready));await p.waitForTimeout(150)}

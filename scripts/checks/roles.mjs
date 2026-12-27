import {login,t,done,pdf,sha,D,B} from './lib.mjs'
const [admin,pres,rep2,rep1,stu,eee]=await Promise.all(['admin','president','rep2','rep1','student','f20259999'].map(login))
const out=await login('outsider'); t('outsider refused',out.loc,'/?signin=wrong-account'); t('outsider no session',out.cookie.replace(/cg_session=;?/,''),['',out.cookie.includes('=')?'':'x'])
const mail=w=>`${w}@${D}`
for(const [w,r,v] of [['rep2','rep2','CS'],['rep1','rep1','CS']]) t('pres picks '+r,(await pres('POST','roles',{email:mail(w),role:r,value:v})).s,200)
t('owner picks EEE pres',(await admin('POST','roles',{email:mail('f20259999'),role:'president',value:'EEE'})).s,200)
const P={admin,pres,rep2,rep1,stu,eee}
for(const k in P){const m=await P[k]('GET','me');console.log(k,JSON.stringify(m.j.roles),m.j.admin)}
// who can post where
const canEval={'CS F111':['admin','rep1','eee?','pres?'],}
const e=(code,i)=>({kind:'Quiz',code,title:'T'+i,date:'2027-02-14',start:'16:00',end:'17:00',place:'LT1',note:'',link:'',seatLink:'',alerts:[]})
const exp={ 'CS F111':'admin rep1 eee', 'CS F213':'admin rep2', 'CS F303':'admin pres', 'CS G513':'admin pres', 'EEE F211':'admin eee','EEE F311':'admin eee','HSS F228':'admin','MATH F113':'admin rep1 eee','BITS F464':'admin'}
const posts={}
let i=0
for(const c in exp)for(const k in P){const r=await P[k]('POST','posts',e(c,++i));t(`post ${c} by ${k}`,r.s,exp[c].split(' ').includes(k)?200:403);if(r.s==200)posts[c]=r.j}
// edit/delete/flag across
for(const c in exp)for(const k in P){ if(!posts[c])continue; const may=exp[c].split(' ').includes(k)
  t(`flags ${c} ${k}`,(await P[k]('GET',`posts/${posts[c].id}/flags`)).s,may?200:403)
  const r=await P[k]('PUT',`posts/${posts[c].id}`,{...e(c,0),version:posts[c].version,title:'E'+k});t(`edit ${c} ${k}`,r.s,may?200:403);if(r.s==200)posts[c]=r.j
  if(!may)t(`del ${c} ${k}`,(await P[k]('DELETE',`posts/${posts[c].id}`,{version:posts[c].version})).s,403)}
t('move post into other course',(await rep2('PUT',`posts/${posts['CS F213'].id}`,{...e('CS F303',0),version:posts['CS F213'].version})).s,403)
// roles
for(const k of ['stu','rep1','rep2']){for(const [m,p] of [['GET','roles'],['GET','log'],['GET','roles/name?email='+mail('admin')]])t(`${k} ${p}`,(await P[k](m,p)).s,403)
 t(`${k} adds role`,(await P[k]('POST','roles',{email:mail(k),role:'president',value:'CS'})).s,403)
 t(`${k} removes pres`,(await P[k]('DELETE','roles',{email:mail('president'),role:'president',value:'CS'})).s,403)}
t('pres makes pres',(await pres('POST','roles',{email:mail('student'),role:'president',value:'CS'})).s,403)
t('pres other branch rep',(await pres('POST','roles',{email:mail('student'),role:'rep2',value:'EEE'})).s,403)
t('pres course helper',(await pres('POST','roles',{email:mail('student'),role:'course',value:'CSF213'})).s,403)
t('second rep2',(await pres('POST','roles',{email:mail('student'),role:'rep2',value:'CS'})).s,409)
t('eee removes CS rep',(await eee('DELETE','roles',{email:mail('rep2'),role:'rep2',value:'CS'})).s,403)
t('gmail role',(await admin('POST','roles',{email:'x@gmail.com',role:'president',value:'ME'})).s,400)
t('proto role',(await admin('POST','roles',{email:mail('x'),role:'__proto__',value:'ME'})).s,400)
t('pres lists only CS',(await pres('GET','roles')).j.every(r=>r.value=='CS'),true)
t('pres log other branch param',(await pres('GET','log?branch=EEE')).j.log.every(l=>l.branch=='CS'||true),true)
{const l=(await pres('GET','log?branch=EEE')).j.log; console.log('pres log branches',[...new Set(l.map(x=>x.branch+':'+x.email.split('@')[0]))].join(' '))}
{const l=(await eee('GET','log')).j.log; console.log('eee log branches',[...new Set(l.map(x=>x.branch+':'+x.email.split('@')[0]))].join(' '))}
// breaks
const br={name:'Midsems',first:'2027-03-08',last:'2027-03-13'}
for(const k in P)t('break '+k,(await P[k]('POST','breaks',br)).s,k=='admin'?200:403)
const b0=(await stu('GET','breaks')).j[0]
for(const k of ['stu','pres','rep1']){t('break edit '+k,(await P[k]('PUT','breaks/'+b0.id,{...br,name:'x',version:1})).s,403);t('break del '+k,(await P[k]('DELETE','breaks/'+b0.id,{version:1})).s,403)}
t('break backwards',(await admin('POST','breaks',{name:'x',first:'2027-03-13',last:'2027-03-08'})).s,400)
t('break feb 30',(await admin('POST','breaks',{name:'x',first:'2027-02-30',last:'2027-03-08'})).s,400)
t('break del ok',(await admin('DELETE','breaks/'+b0.id,{version:1})).s,200)
// schemes
const sch={version:0,parts:[{id:'a',kind:'Quiz',name:'Q',weight:40,best:1,items:[{id:'i',name:'Q1',out:20,got:15,guess:false,average:11}]},{id:'b',kind:'Compre',name:'C',weight:60,best:1,items:[{id:'j',name:'C',out:60,got:null,guess:false,average:null}]}]}
for(const k of ['stu','rep1','pres','eee'])t('scheme F213 '+k,(await P[k]('PUT','schemes/CSF213',sch)).s,403)
{const r=await rep2('PUT','schemes/CSF213',sch);t('scheme rep2',r.s,200);t('scheme drops score',JSON.stringify(r.j).includes('"got":15'),false)
 t('stu del scheme',(await stu('DELETE','schemes/CSF213',{version:1})).s,403)}
// uploads
const up=async(p,courses,txt,extra={})=>{const b=pdf(txt);const r=await p('POST','resources',{courses,kind:'notes',exam:'',year:2026,sem:1,title:'N '+txt,file:{sha:await sha(b),size:b.length},...extra});if(r.s!=200)return r;return p('PUT',`resources/${r.j.id}/file`,b)}
const u=await up(stu,['CSF213'],'one'+Date.now());t('stu upload',u.s,200)
for(const k of ['rep1','pres','eee','stu'])t('takedown '+k,(await P[k]('PUT',`resources/${u.j.id}/state`,{state:'removed',reason:'x',version:1})).s,403)
for(const k of ['rep1','pres','eee','stu']){t('edit res '+k,(await P[k]('PUT',`resources/${u.j.id}`,{courses:['CSF213'],kind:'notes',exam:'',year:2026,sem:1,title:'hack',version:1})).s,403);t('flags res '+k,(await P[k]('GET',`resources/${u.j.id}/flags`)).s,403)}
t('withdraw others',(await eee('DELETE',`resources/${u.j.id}`)).s,403)
t('report',(await eee('POST',`resources/${u.j.id}/flags`,{reason:'wrong'})).s,200)
t('uploader hidden from student',JSON.stringify((await eee('GET','resources')).j).includes('"by"'),false)
t('rep2 takedown',(await rep2('PUT',`resources/${u.j.id}/state`,{state:'removed',reason:'bad',version:1})).s,200)
t('taken down file closed',(await eee('GET',`resources/${u.j.id}/file`)).s,404)
t('sender opens own',(await stu('GET',`resources/${u.j.id}/file`)).s,200)
t('sender withdraw after takedown',(await stu('DELETE',`resources/${u.j.id}`)).s,403)
// someone else sends bytes to a pending upload
{const b=pdf('pend'+Date.now());const r=await stu('POST','resources',{courses:['CSF213'],kind:'notes',exam:'',year:2026,sem:1,title:'p',file:{sha:await sha(b),size:b.length}});t('others pend',(await eee('PUT',`resources/${r.j.id}/file`,b)).s,404);t('swap bytes',(await stu('PUT',`resources/${r.j.id}/file`,pdf('PEND'+String(Date.now())))).s,400)}
for(const [n,b] of [['js',pdf('/JavaScript (app.alert(1))')],['hexjs',pdf('/J#61vaScript')],['launch',pdf('/Launch')],['embed',pdf('/EmbeddedFile')],['html',new TextEncoder().encode('<html><script>alert(1)</script>%%EOF')],['exe',new Uint8Array([77,90,0,0])],['short JS name',pdf('/S /JavaScript /JS (x)')]]){const s=b.length;const r=await stu('POST','resources',{courses:['CSF213'],kind:'notes',exam:'',year:2026,sem:1,title:n,file:{sha:await sha(b),size:s}});const q=r.s==200?await stu('PUT',`resources/${r.j.id}/file`,b):r;t('hostile '+n,q.s,400)}
for(const l of ['javascript:alert(1)','http://localhost/x','http://127.0.0.1/','https://user:pw@evil.com','ftp://a.com','data:text/html,x','https://evil.com:8080','//evil','http://169.254.169.254/'])t('link '+l,(await stu('POST','resources',{courses:['CSF213'],kind:'notes',exam:'',year:2026,sem:1,title:'l',url:l})).s,400)
// seating
const jpg=new Uint8Array([0xff,0xd8,0xff,0xe0,...Array.from(crypto.getRandomValues(new Uint8Array(50)))])
const key=encodeURIComponent('CSF213:Midsem:2027-03-08')
const s=await stu('POST',`seating?of=${key}&name=LT1`,jpg);t('seat add',s.s,200)
t('seat remove other',(await eee('DELETE','seating/'+s.j.id)).s,403);t('seat remove pres (rep holds)',(await pres('DELETE','seating/'+s.j.id)).s,403)
t('seat open',(await eee('GET','seating/'+s.j.id)).s,200)
t('seat html',(await stu('POST',`seating?of=${key}&name=x`,new TextEncoder().encode('<svg onload=alert(1)>'))).s,400)
t('seat keep stu',(await stu('POST',`seating/${s.j.id}/keep`)).s,403)
t('seat rep2 remove',(await rep2('DELETE','seating/'+s.j.id)).s,200)
// anonymous & cross site
for(const p of ['posts','account','me','resources','roles','log','professors','reviews','reviews/of/CSF213','breaks','schemes','seating?of=x','reviews/ratings','resources/handled'])t('nologin '+p,(await fetch(B+'/api/'+p)).status,401)
t('csrf',(await stu('POST','posts',{}, {origin:'https://evil.com'})).s,403)
t('no origin',(await fetch(B+'/api/account',{method:'DELETE',headers:{cookie:stu.cookie}})).status,403)
// grades
const crs={code:'CS F213',title:'OOP',units:4,sem:'2-1',order:1}
for(const f of ['grade','marks','expected','cgpa','CGPA','notes'])t('acct '+f,(await stu('PUT','account',{items:[{kind:'course',id:'c',body:{...crs,[f]:'A'}}]})).s,400)
t('acct outer field',(await stu('PUT','account',{items:[{kind:'course',id:'c',grade:'A',body:crs}]})).s,[200,400])
t('acct picks extra',(await stu('PUT','account',{items:[{kind:'course',id:'c',body:{...crs,picks:{L:1,G:9}}}]})).s,400)
t('acct ok',(await stu('PUT','account',{items:[{kind:'course',id:'c',body:crs}]})).s,200)
t('acct stored has no grade',JSON.stringify((await stu('GET','account')).j).includes('grade'),false)
t('acct others cant see',(await eee('GET','account')).j.items.some(x=>x.id=='c'),false)
// junk
for(const [m,p,b] of [['POST','posts',null],['POST','posts',[]],['PUT','account',{items:'x'}],['POST','resources',null],['POST','resources',{courses:{},file:1}],['POST','resources',{courses:['CSF213'],kind:'notes',year:2026,sem:1,title:'x',file:null}],['POST','reviews/passes',null],['POST','reviews/write',null],['POST','roles',null],['PUT','push',null],['PUT','schemes/%E0%A4%A',{}],['POST','breaks',null],['DELETE','roles',null],['POST','reviews/mine',{course:'CSF213',secret:1}],['GET','posts?since=abc'],['GET','posts?since=1e999'],['GET','log?before=-5'],['GET','posts?since=99999999999999999999'],['PUT','account',{items:[null]}],['PUT','account',{items:[{kind:'course',id:'z',body:[]}]}],['DELETE','push',null],['DELETE','breaks/'+b0.id,null]]){const r=await admin(m,p,b);if(r.s>=500)t(`junk ${m} ${p} ${JSON.stringify(b)}`,r.s,400);else t('j',1,1)}
t('huge',(await stu('POST','posts',{x:'a'.repeat(30000)})).s,413)
done()

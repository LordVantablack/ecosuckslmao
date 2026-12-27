import {login,t,done} from './lib.mjs'
const P={};for(const w of ['admin','president','rep2','rep1','student','f20259999'])P[w]=await login(w)
const {admin,president:pres,rep2,rep1,student:stu,f20259999:arj}=P
const at='@goa.bits-pilani.ac.in';const all=async()=>(await admin('GET','roles')).j;const roles=async c=>(await c('GET','me')).j.roles.map(r=>r.role+':'+r.value+(r.cover?'(cover)':''))
const clear=async()=>{for(const r of await all())if(r.value!=='CS')await admin('DELETE','roles',{email:r.email,role:r.role,value:r.value})}
const add=(who,role,value,by=admin)=>by('POST','roles',{email:who+at,role,value});const rm=(c,who,role,value)=>c('DELETE','roles',{email:who+at,role,value});const v=(c,role,value,x={})=>c('POST','roles/volunteer',{role,value,...x})
const evalOf=code=>({kind:'Quiz',code,title:'V',date:'2027-02-14',start:'16:00',end:'17:00',place:'LT1',note:'',link:'',seatLink:'',alerts:[]})
await clear();
// earlier runs removed these two, so being added back is what frees them
t('barred before being added back',(await v(stu,'course','ECON F211')).s,403)
for(const w of ['student','f20259999']){await add(w,'course','HSS F222');}
t('after being added back, can',(await v(stu,'course','ECON F211')).s,200)
await rm(P[ 'student'],'student','course','HSS F222');t('leaving yourself does not bar',(await v(stu,'course','HSS F226')).s,200)
t('third',(await v(stu,'rep2','EEE')).s,200);const four=await v(stu,'course','HSS F232');t('fourth refused',four.s,409);console.log(four.j)
t('picked roles do not count',(await add('student','course','HSS F235')).s,200);t('still full',(await v(stu,'course','HSS F232')).s,409)
await rm(stu,'student','rep2','EEE');t('room again after stopping one',(await v(stu,'course','HSS F232')).s,200)
// go over by tapping fast
await rm(stu,'student','course','HSS F232');await rm(stu,'student','course','HSS F226');const f=await Promise.all(['HSS F223','HSS F224','HSS F227','HSS F228','HSS F233','HSS F234','HSS F236'].map(c=>v(stu,'course',c)));const mine=(await all()).filter(r=>r.email.startsWith('student@')&&r.volunteer);t('at most three when tapped at once',mine.length,3);console.log(f.map(x=>x.s).join())
// removed by owner: barred from all, whatever they still hold
await rm(admin,'student','course',mine[0].value);for(const [r,x] of [['course','HSS F238'],['rep2','ECE'],['course',mine[0].value]])t('barred '+x,(await v(stu,r,x)).s,403)
t('still keeps the rest',(await all()).filter(r=>r.email.startsWith('student@')).length,3)
t('dropping & rejoining',(await stu('DELETE','account')).s,200);t('roles freed',(await all()).filter(r=>r.email.startsWith('student@')).length,0);const s2=await login('student');t('still barred after a new account',(await v(s2,'course','HSS F238')).s,403)
// can a barred one add themselves, or a president free a friend?
t('self add',(await s2('POST','roles',{email:'student'+at,role:'course',value:'HSS F238'})).s,403)
// first year
t('first year taken by CS rep: other branch',(await v(arj,'rep1','EEE')).s,409);const r1=(await all()).find(r=>r.role=='rep1'&&r.value=='CS');console.log('first-year rep of CS',r1?.email)
// course names
for(const c of ['CS F999','ABCD F213','GS F999','CSF213\u0000',"HSS F222' --",'hss f238 '])console.log('course',JSON.stringify(c),(await v(arj,'course',c)).s)
// the president's own delete: the seat and the cover
await add('f20259999','president','EEE');t('pres covers',(await roles(arj)).length>=3,true);await arj('DELETE','account');t('president gone with account',(await all()).some(r=>r.role=='president'&&r.value=='EEE'),false);const lg=(await admin('GET','log')).j.log.slice(0,4).map(x=>x.action+' '+x.detail);console.log(lg)
// made-up course not in the list on the race
const c='HSSF399';const real=(await v(rep1,'course','HSS F329'));console.log('race seed',real.s);await rm(rep1,'rep1','course','HSS F329');const q=await Promise.all([rep1,rep2,pres,rep1,rep2,pres].map(x=>v(x,'course','HSS F329')));console.log('race',q.map(x=>x.s).join(),(await all()).filter(r=>r.value=='HSSF329').length,'holder')
await clear();done()

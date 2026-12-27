import {login,t,done} from './lib.mjs'
const P={};for(const w of ['admin','president','rep2','rep1','student','f20259999'])P[w]=await login(w)
const {admin,president:pres,rep2,rep1,student:stu,f20259999:arj}=P
const at='@goa.bits-pilani.ac.in';const roles=async c=>(await c('GET','me')).j.roles.map(r=>r.role+':'+r.value+(r.cover?'(cover)':''))
for(const r of (await admin('GET','roles')).j)if(!(r.value==='CS'))await admin('DELETE','roles',{email:r.email,role:r.role,value:r.value})
console.log('start',(await admin('GET','roles')).j.map(r=>r.email.split('@')[0]+' '+r.role+' '+r.value).join(', '))
const v=(c,role,value,x={})=>c('POST','roles/volunteer',{role,value,...x});const rm=(c,who,role,value)=>c('DELETE','roles',{email:who+at,role,value})
const evalOf=code=>({kind:'Quiz',code,title:'V'+Date.now()%1e6,date:'2027-02-14',start:'16:00',end:'17:00',place:'LT1',note:'',link:'',seatLink:'',alerts:[]})
const s2=stu;await v(arj,'rep1','EEE');console.log('log shape',JSON.stringify((await admin('GET','log')).j).slice(0,160));const lg=async()=>{const j=(await admin('GET','log')).j;return Array.isArray(j)?j:Object.values(j).find(Array.isArray)}
// race
for(const c of ['GSF999','HSSF399']){const r=await Promise.all([rep1,rep2,s2,rep1,rep2,s2].map(x=>v(x,'course',c)));console.log('race',r.map(x=>x.s).join(),(await admin('GET','roles')).j.filter(x=>x.value==c).length,'holder(s); log lines',(await lg()).filter(x=>x.action=='role.volunteer'&&x.course==c).length)}
// president oversight
const q=await admin('POST','roles',{email:'f20259999'+at,role:'president',value:'EEE'});console.log('owner makes pres where volunteer holds',q.s);t('president of other branch cannot remove',(await rm(pres,'f20259999','rep1','EEE')).s,403)
const L=(await lg()).slice(0,3).map(x=>x.action+' '+x.detail);console.log(L);
// junk
for(const x of [null,[],'x',{role:{},value:{}},{role:'course',value:'x'.repeat(9999)},{role:'course',value:"CSF213' OR 1=1"},{role:'rep1',value:['CS']}]){const r=await s2('POST','roles/volunteer',x);if(r.s>=500||r.s==200)console.log('JUNK',JSON.stringify(x).slice(0,40),r.s)}
const o=await s2('GET','roles/open?courses='+Array(3000).fill('HSSF211').join()+'&branches=EEE,CS,ECE');console.log('open',o.s,JSON.stringify(o.j).slice(0,200))
// clean
for(const r of (await admin('GET','roles')).j)if(r.value!=='CS')await admin('DELETE','roles',{email:r.email,role:r.role,value:r.value})
done()

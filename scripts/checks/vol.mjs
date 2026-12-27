import {login,t,done} from './lib.mjs'
const P={};for(const w of ['admin','president','rep2','rep1','student','f20259999'])P[w]=await login(w)
const {admin,president:pres,rep2,rep1,student:stu,f20259999:arj}=P
const at='@goa.bits-pilani.ac.in';const roles=async c=>(await c('GET','me')).j.roles.map(r=>r.role+':'+r.value+(r.cover?'(cover)':''))
for(const r of (await admin('GET','roles')).j)if(!(r.value==='CS'))await admin('DELETE','roles',{email:r.email,role:r.role,value:r.value})
console.log('start',(await admin('GET','roles')).j.map(r=>r.email.split('@')[0]+' '+r.role+' '+r.value).join(', '))
const v=(c,role,value,x={})=>c('POST','roles/volunteer',{role,value,...x});const rm=(c,who,role,value)=>c('DELETE','roles',{email:who+at,role,value})
const evalOf=code=>({kind:'Quiz',code,title:'V'+Date.now()%1e6,date:'2027-02-14',start:'16:00',end:'17:00',place:'LT1',note:'',link:'',seatLink:'',alerts:[]})
// refusals
t('president',(await v(stu,'president','EEE')).s,403);t('admin role',(await v(stu,'admin','EEE')).s,400);t('proto',(await v(stu,'__proto__','EEE')).s,400);t('constructor',(await v(stu,'constructor','EEE')).s,400)
t('rep2 taken',(await v(stu,'rep2','CS')).s,409);t('rep1 taken',(await v(stu,'rep1','CS')).s,409);t('course covered by rep',(await v(stu,'course','CS F213')).s,409);t('course covered by pres',(await v(stu,'course','CS F303')).s,409)
t('first-year course covered by any rep1',(await v(stu,'course','MATH F112')).s,409)
for(const b of ['XX','ZZZZ','BITS','HSS','GS','','CS2','cs'])console.log('branch',JSON.stringify(b),(await v(stu,'rep1',b)).s,JSON.stringify((await v(stu,'rep1',b)).j))
t('another person',(await v(stu,'rep2','EEE',{email:'rep1'+at,by:'x'})).s,200);console.log(' after posing',await roles(stu),'rep1:',await roles(rep1));t('posing gives nothing to them',(await roles(rep1)).includes('rep2:EEE'),false)
t('no cookie',(await fetch('http://localhost:8787/api/roles/volunteer',{method:'POST',headers:{origin:'http://localhost:8787'},body:'{}'})).status,401)
t('cross site',(await stu('POST','roles/volunteer',{role:'rep2',value:'ECE'},{origin:'https://evil.com'})).s,403)
// works, and only that year
t('eee f2 post',(await stu('POST','posts',evalOf('EEE F211'))).s,[200,201]);t('eee f3 post',(await stu('POST','posts',evalOf('EEE F311'))).s,403);t('cs post',(await stu('POST','posts',evalOf('CS F213'))).s,403)
t('stu cannot see roles',(await stu('GET','roles')).s,403);t('stu cannot add',(await stu('POST','roles',{email:'rep1'+at,role:'rep1',value:'EEE'})).s,403);t('stu no log',(await stu('GET','log')).s,403)
t('stu cannot remove rep1',(await rm(stu,'rep1','rep1','CS')).s,403);t('stu review queue',JSON.stringify((await stu('GET','reviews')).j),['[]',JSON.stringify((await stu('GET','reviews')).j).includes('error')?JSON.stringify((await stu('GET','reviews')).j):'x'])
// leaving, removal, coming back
t('leave',(await rm(stu,'student','rep2','EEE')).s,200);t('post after leaving',(await stu('POST','posts',evalOf('EEE F211'))).s,403);t('again after leaving',(await v(stu,'rep2','EEE')).s,200)
t('owner removes',(await rm(admin,'student','rep2','EEE')).s,200);t('barred',(await v(stu,'rep2','EEE')).s,403);t('barred lower-case',(await v(stu,'rep2','eee ')).s,403)
console.log('BYPASS removed as rep2 EEE, then course EEE F211:',(await v(stu,'course','EEE F211')).s,'EEE F212:',(await v(stu,'course','EEE F212')).s)
for(const c of ['EEEF211','EEEF212'])await rm(stu,'student','course',c)
// first-year bypass
t('rep1 as EEE',(await v(stu,'rep1','EEE')).s,200);t('post MATH F112',(await stu('POST','posts',evalOf('MATH F112'))).s,[200,201]);await rm(admin,'student','rep1','EEE')
const m=await v(stu,'rep1','MECH');const m2=m.s==200?m:await v(stu,'rep1','ME');console.log('BYPASS removed as first-year rep of EEE, takes another branch:',m.s,m2.s,JSON.stringify(m2.j),await roles(stu),'posts MATH F112:',(await stu('POST','posts',evalOf('MATH F112'))).s)
// account wipe
await stu('DELETE','account');P.student=await login('student');const s2=P.student;console.log('after deleting account',await roles(s2),'barred still?',(await v(s2,'rep2','EEE')).s,(await v(s2,'rep1','EEE')).s)
// how many
let n=0;const codes=['ECE','EEE','INSTR','ME','CHE','BIO','CHEM','ECON','MATH','PHY','MAC','ECOM','ENV','SEMI','EVE'];for(const b of codes)for(const r of ['rep1','rep2'])if((await v(arj,r,b)).s==200)n++;let k=0;for(let i=211;i<225;i++)if((await v(arj,'course','HSS F'+i)).s==200)k++;let z=0;for(const c of ['CS F999','ABCD F213','QQ X111'])console.log('made-up course',c,(await v(arj,'course',c)).s);console.log('one person took',n,'years and',k,'courses')
// race
for(const c of ['GSF999','HSSF399']){const r=await Promise.all([rep1,rep2,s2,rep1,rep2,s2].map(x=>v(x,'course',c)));console.log('race',r.map(x=>x.s).join(),(await admin('GET','roles')).j.filter(x=>x.value==c).length,'holder(s); log lines',(await admin('GET','log')).j.filter(x=>x.action=='role.volunteer'&&x.course==c).length)}
// president oversight
const q=await admin('POST','roles',{email:'f20259999'+at,role:'president',value:'EEE'});console.log('owner makes pres where volunteer holds',q.s);t('president of other branch cannot remove',(await rm(pres,'f20259999','rep1','EEE')).s,403)
const L=(await admin('GET','log')).j.slice(0,3).map(x=>x.action+' '+x.detail);console.log(L);
// junk
for(const x of [null,[],'x',{role:{},value:{}},{role:'course',value:'x'.repeat(9999)},{role:'course',value:"CSF213' OR 1=1"},{role:'rep1',value:['CS']}]){const r=await s2('POST','roles/volunteer',x);if(r.s>=500||r.s==200)console.log('JUNK',JSON.stringify(x).slice(0,40),r.s)}
const o=await s2('GET','roles/open?courses='+Array(3000).fill('HSSF211').join()+'&branches=EEE,CS,ECE');console.log('open',o.s,JSON.stringify(o.j).slice(0,200))
// clean
for(const r of (await admin('GET','roles')).j)if(r.value!=='CS')await admin('DELETE','roles',{email:r.email,role:r.role,value:r.value})
done()

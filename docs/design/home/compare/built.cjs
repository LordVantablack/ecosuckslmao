const NAME={ds:['CS F211','Data Structures'],mp:['CS F241','Microprocessors'],ec:['ECON F211','Economics'],db:['CS F212','Databases'],lo:['HSS F236','Symbolic Logic'],ma:['MATH F211','Mathematics III']};
const K='ds mp ec db lo ma'.split(' ');
const T={ds:[['L',1,'',[[0,3],[2,3],[4,3]],'C302'],['L',2,'',[[1,4],[3,4],[4,4]],'C303'],['P',1,'',[[1,7],[1,8]],'D101'],['P',2,'',[[3,7],[3,8]],'D101']],
mp:[['L',1,'',[[0,4],[2,4]],'C305']],ec:[['L',1,'',[[0,5],[2,5],[4,5]],'DLT7']],
db:[['L',1,'',[[1,2],[3,2],[4,2]],'C304'],['P',1,'',[[0,7],[0,8],[0,9]],'D101'],['P',2,'',[[2,7],[2,8]],'D101'],['P',3,'',[[4,7],[4,8]],'D101']],
lo:[['L',1,'',[[1,3],[3,3],[4,4]],'DLT8']],ma:[['L',1,'',[[0,10],[2,10],[4,10]],'LT2']]};
const one=(s)=>s;
const ALL={ds:{L:1,P:2},db:{P:1}};
let n=0;const ev=(c,kind,title,date,start,place,extra={})=>({id:'e'+(++n),kind,code:c?NAME[c][0]:'',title,date,start,end:'',place,note:kind=='Reminder'?'':'Chapters 1 to 4',link:'',seatLink:'',alerts:[1440],version:1,by:'x',at:1,...extra});
const quiz=()=>ev('ds','Quiz','quiz 2','2027-03-16','16:00','DLT5'),rec=()=>ev('','Reminder','Submit lab record','2027-03-17','',''),lab=()=>ev('mp','Lab','lab test','2027-03-18','17:30','D102');
const M='2027-03-15T';const mids=[{id:'m',name:'Midsems',first:'2027-04-05',last:'2027-04-10',version:1}];
const mev=()=>[ev('ds','Midsem','','2027-04-05','09:30','DLT5'),ev('ec','Midsem','','2027-04-06','14:00','DLT7'),ev('mp','Midsem','','2027-04-07','09:30','C305'),ev('','Reminder','Print formula sheet','2027-04-08','',''),ev('db','Midsem','','2027-04-09','09:30','')];
const click=(t,i=0)=>async p=>{await p.getByText(t,{exact:true}).nth(i).click();await p.waitForTimeout(500)};
const S={
Main:{at:M+'09:48',e:[quiz(),rec()]},Dark:{at:M+'09:48',e:[quiz(),rec()],dark:1},Offline:{at:M+'09:48',e:[quiz(),rec()],off:M+'08:10'},
ClassOpen:{at:M+'09:48',e:[quiz(),rec()],go:click('Economics')},InClass:{at:M+'11:25',e:[quiz(),rec()]},
DayDone:{at:M+'18:30',e:[quiz(),rec(),lab()]},
FreeDay:{at:'2027-03-14T12:00',e:[quiz(),rec()]},
Clash:{at:M+'10:55',e:[quiz(),rec()],t:{ma:[['L',1,'',[[0,5]],'LT2'],['L',2,'',[[1,10]],'LT2']]},picks:{...ALL,ma:{L:1}}},
FirstHome:{at:'2027-01-04T10:00',term:'2026-27, first semester',hello:1,e:[]},FirstHomeOut:{at:'2027-01-11T09:48',picks:{},e:[]},
HomeReady:{at:'2027-01-11T09:48',picks:{ds:{L:1,P:2}},e:[]},
AskReminders:{at:'2027-03-09T08:48',e:[quiz()],ask:1,own:1},
Sections:{at:'2027-01-11T09:48',picks:{},e:[],go:async p=>{await click('Choose sections')(p);const o=p.locator('dialog .opt');await o.nth(0).click();await o.nth(3).click();await p.waitForTimeout(600)}},
SectionsClash:{at:'2027-01-11T09:48',picks:{},e:[],go:async p=>{await click('Choose sections')(p);const o=p.locator('dialog .opt');await o.nth(1).click();await o.nth(3).click();await o.nth(4).click();await p.waitForTimeout(700);await p.evaluate(()=>document.querySelector('dialog').scrollTo(0,0))}},
SectionsOne:{at:M+'09:48',e:[],go:async p=>{await click('More')(p);await p.getByText(/^My courses/).first().click();await p.waitForTimeout(500);await p.locator('dialog button',{hasText:'Data Structures'}).first().click();await p.waitForTimeout(400);0;await p.waitForTimeout(500)}},
MidsemDay:{at:'2027-04-05T08:00',e:mev(),b:mids},MidsemDark:{at:'2027-04-05T08:00',e:mev(),b:mids,dark:1},MidsemSheet:{at:'2027-04-05T08:00',e:mev(),b:mids,go:async p=>{await p.locator('.strip').click();await p.waitForTimeout(700)}},
MidsemGap:{at:'2027-04-08T10:00',b:mids,e:[ev('db','Midsem','','2027-04-09','09:30','C304'),ev('','Reminder','Print formula sheet','2027-04-08','',''),ev('ma','Midsem','','2027-04-10','14:00','LT2')]},
Holiday:{at:'2027-04-14T10:00',b:[{id:'h',name:'Ambedkar Jayanti',first:'2027-04-14',last:'2027-04-14',version:1}],t:{lo:[['L',1,'',[[3,7]],'DLT8']],db:[['L',1,'',[[1,2]],'C304']],mp:[['L',1,'',[[3,4]],'C305']],ds:[['L',1,'',[[0,3]],'C302']]},picks:{},e:[ev('','Reminder','Submit lab record','2027-04-16','',''),ev('ec','Quiz','quiz 3','2027-04-22','12:00','DLT7')]},
ExamDay:{at:'2027-05-03T08:30',b:[{id:'c',name:'Compres',first:'2027-05-01',last:'2027-05-15',version:1}],e:[ev('ds','Compre','','2027-05-03','10:00','DLT5'),ev('ec','Compre','','2027-05-05','14:00',''),ev('mp','Compre','','2027-05-07','10:00',''),ev('db','Compre','','2027-05-10','10:00',''),ev('lo','Compre','','2027-05-12','14:00','')]},
Laptop:{at:M+'09:48',e:[quiz(),rec(),lab()],wide:1},
};
const two={db:[T.db[0],['P',1,'',[[0,7],[0,8]],'D101'],T.db[2],T.db[3]]};S.Sections.t=S.SectionsClash.t=two;
S.SectionsMany={at:'2027-01-11T09:48',e:[],picks:{},many:1,go:async p=>{await click('Choose sections')(p);const g=p.locator('dialog .grid');await g.nth(0).locator('button').nth(3).click();await g.nth(1).locator('button').nth(8).click();await p.waitForTimeout(500);await p.evaluate(()=>document.querySelector('dialog').scrollTo(0,0))}};
const mv=(e,w)=>({...e,was:{date:e.date,start:e.start,end:e.end,place:e.place,...w}});
S.Moved={at:M+'09:48',e:[mv(quiz(),{place:'LT4'}),mv(lab(),{start:'16:00',date:'2027-03-17'})]};S.MovedLead={at:S.DayDone.at,e:[mv(quiz(),{place:'LT4'}),rec()]};S.MovedLeadTime={at:S.DayDone.at,e:[mv(quiz(),{place:'LT4',start:'15:00'}),rec()]};
S.FinishSetup={at:'2027-01-04T10:00',term:'2026-27, first semester',hello:1,e:[],picks:{},none:1};
S.NewSemester={at:'2026-12-28T10:00',e:[],picks:{},old:1};
module.exports={S,async open(b,name,opt={}){const s=S[name];
const ctx=await b.newContext({viewport:s.wide?{width:1280,height:800}:{width:390,height:844},timezoneId:'Asia/Kolkata',locale:'en-IN',deviceScaleFactor:2,reducedMotion:'reduce',colorScheme:s.dark?'dark':'light',serviceWorkers:'block',...opt});
const p=await ctx.newPage();p.on('pageerror',e=>console.log(name,'ERR',e.message));
let codes=K.map(k=>[...NAME[k],{...T,...s.t}[k],k]);
if(s.old)codes=[['MATH F211','Mathematics III',[],'a'],['CS F213','Object Oriented Programming',[],'b'],['CS F214','Logic in Computer Science',[],'c'],['CS F215','Digital Design',[],'d'],['CS F222','Discrete Structures',[],'e'],['BITS F225','Environmental Studies',[],'f']];
if(s.none)codes=[];
if(s.many){const r=(n,f)=>Array.from({length:n},(_,i)=>f(i));codes=[['MATH U101','Mathematics I',[['L',1,'',[[0,3]],'LT1'],...r(14,i=>['T',i+1,'',[[i%5,[1,2,10][Math.floor(i/5)]]],'C40'+(i%9+1)])],'a'],['PHY U110','Physics lab',r(13,i=>['P',i+1,'',i<12?[[i%6,i<6?2:7],[i%6,i<6?3:8]]:[[5,4],[5,5]],'D31'+i%9]),'b'],['CHEM U101','Chemistry',[['L',1,'',[[1,3]],'LT1'],...r(10,i=>['T',i+1,'',[[i%5,i<5?1:10]],'C40'+(i%9+1)])],'c']]}
const tt={term:s.term??'2026-27, second semester',courses:Object.fromEntries(codes.map(c=>[c[0],{t:c[1],u:3,m:null,c:null,s:c[2]}]))};tt.courses['ZZ F999']={t:'',u:0,m:null,c:[s.term?'2026-12-14':'2027-05-20'],s:[]};
await p.route('**/assets/timetable-*.js',r=>r.fulfill({contentType:'text/javascript',body:'export default '+JSON.stringify(tt)}));
await p.route('**/api/**',r=>r.abort());
if(s.ask)await p.addInitScript(()=>Object.defineProperty(Notification,'permission',{get:()=>'granted'}));
await p.clock.install({time:new Date(s.at+':00+05:30')});
await p.goto('http://localhost:4173/');await p.waitForTimeout(700);
const picks=s.picks??ALL;const me={email:'f20250001@goa.bits-pilani.ac.in',name:'ARJUN MEHTA',admin:false,roles:[],pushKey:''};
const data={courses:codes.map((c,i)=>({id:c[3],code:c[0],title:c[1],units:3,sem:s.old?'2-1':'2-2',grade:null,order:i,picks:picks[c[3]]??{}})),
 [s.own?'evals':'shared']:s.own?s.e.map(({version,by,at,...e})=>e):s.e,breaks:s.b??[],
 settings:[['sem',s.old?'2-1':'2-2'],['me',me],['owner',me.email],['profile',{nick:'',be:s.none?'':'A7',msc:'',bitsId:'',joined:2025,done:true,alerts:[1440,60]}],['seen',s.hello?[]:['hello','x']],...(s.off?[['fetched',Date.parse(s.off+':00+05:30')]]:[])].map(([key,value])=>({key,value}))};
if(!s.own)for(const e of [...s.e])if(e.kind=='Reminder'){data.shared=data.shared.filter(x=>x!==e);const{version,by,at,...o}=e;(data.evals??=[]).push(o)}
await p.evaluate(d=>new Promise((r,j)=>{const q=indexedDB.open('cg');q.onsuccess=()=>{const t=q.result.transaction(Object.keys(d),'readwrite');for(const[k,l]of Object.entries(d))for(const v of l)t.objectStore(k).put(v);t.oncomplete=()=>{q.result.close();r()};t.onerror=()=>j(t.error)}}),data);
await p.reload();await p.locator('.day').waitFor({timeout:8000});await p.waitForTimeout(600);
if(s.off){await ctx.setOffline(true);await p.waitForTimeout(200)}
if(s.go)await s.go(p);
return {p,ctx}}};

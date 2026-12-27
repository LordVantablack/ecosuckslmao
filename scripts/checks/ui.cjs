const {chromium}=require('playwright')
const B='http://localhost:8787'
exports.B=B
exports.browser=()=>chromium.launch()
exports.phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true}
exports.ctx=async(b,o={})=>{const {at='2026-11-03T10:20:00+05:30',...r}=o
 const c=await b.newContext({...exports.phone,timezoneId:'Asia/Kolkata',locale:'en-IN',reducedMotion:'reduce',acceptDownloads:true,...r})
 const p=await c.newPage();p.setDefaultTimeout(6000)
 if(at)await p.clock.setFixedTime(new Date(at))
 p.errs=[];p.sent=[];p.on('pageerror',e=>p.errs.push('PAGEERR '+e.message));p.on('console',m=>m.type()==='error'&&p.errs.push('CONSOLE '+m.text()));
 p.on('request',q=>{if(q.method()!=='GET')p.sent.push([q.method(),q.url().replace(B,''),q.postData()||''])});p.on('response',r=>{if(r.status()>=500)p.errs.push('HTTP '+r.status()+' '+r.url())})
 return p}
exports.login=async(p,who)=>{await p.goto(B+'/api/auth/start');await p.click(`button[value=${who}]`);await p.waitForURL(/localhost:8787\/(\?.*)?$/)}
exports.setup=async(p,branch='Computer Science')=>{const h=p.locator('#name');await h.waitFor();
 if(await p.locator('#bid').count()){await p.fill('#bid','2025A7PS0123G')}
 else await p.locator('.chip',{hasText:/^CS$/}).click()
 await p.locator('footer button.main').click();await p.locator('[data-step=courses] footer button.main').waitFor();await p.waitForTimeout(500)
 for(let i=0;i<12;i++){const a=p.locator('[data-step=courses] .ask').first();if(!await a.count())break;await a.locator('button').nth(2).click();await p.waitForTimeout(250)}
 await p.locator('[data-step=courses] footer button.main').click();await p.locator('nav').first().waitFor();await p.waitForTimeout(1500);await p.goto(B);await p.locator('nav').first().waitFor();await p.waitForTimeout(800)}
exports.text=async p=>(await p.locator('body').innerText()).replace(/\n+/g,' | ')
exports.go=async(p,n)=>{await p.locator('nav').getByText(n,{exact:true}).first().click();await p.waitForTimeout(250)}
// layout audit: sideways overflow, small targets, unnamed buttons
exports.audit=p=>p.evaluate(()=>{const o=[];const W=document.documentElement;if(W.scrollWidth>innerWidth+1)o.push('overflow '+W.scrollWidth);
 for(const e of document.querySelectorAll('button,a,input,select,textarea,[role=button]')){const r=e.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(e).visibility=='hidden')continue
  const n=(e.getAttribute('aria-label')||e.innerText||e.labels?.[0]?.innerText||e.title||e.placeholder||(e.getAttribute('aria-labelledby')&&'x')||e.querySelector?.('title')?.textContent||'').trim();if(!n)o.push('unnamed '+e.outerHTML.slice(0,120))
  if(r.right>innerWidth+2&&r.left<innerWidth&&!e.closest('[class*=scroll],[class*=chips],[class*=pager]'))o.push('cut '+n.slice(0,30))
  if((r.height<32||r.width<24)&&!['INPUT'].includes(e.tagName))o.push(`small ${Math.round(r.width)}x${Math.round(r.height)} ${n.slice(0,30)}`)}
 return [...new Set(o)]})

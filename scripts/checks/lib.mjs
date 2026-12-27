export const B='http://localhost:8787'
export const D='goa.bits-pilani.ac.in'
export async function login(who){
  const r=await fetch(B+'/api/auth/start',{redirect:'manual'})
  const h=await r.text(); const g=k=>new RegExp(`name="${k}" value="([^"]+)"`).exec(h)[1]
  const flow=r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')
  const f=await fetch(B+'/api/local/sign-in',{method:'POST',redirect:'manual',headers:{cookie:flow,origin:B},body:new URLSearchParams({state:g('state'),nonce:g('nonce'),who})})
  const cookie=f.headers.getSetCookie().map(c=>c.split(';')[0]).filter(c=>!/flow/.test(c)).join('; ')
  const call=async(m,p,b,h={})=>{const r=await fetch(B+'/api/'+p,{method:m,headers:{cookie,origin:B,...h},...(b===undefined?{}:{body:b instanceof Uint8Array?b:JSON.stringify(b)})});const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t.slice(0,200)};return{s:r.status,j,h:r.headers}}
  return Object.assign(call,{cookie,loc:f.headers.get('location'),who})
}
let ok=0,bad=[]
export const t=(name,got,want)=>{const w=Array.isArray(want)?want:[want];if(w.includes(got))ok++;else{bad.push(name);console.log('FAIL',name,'got',got,'want',want)}}
export const done=()=>console.log(`\n${ok} ok, ${bad.length} failed`)
export const pdf=(txt='x')=>new TextEncoder().encode(`%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%${txt}\ntrailer<</Root 1 0 R>>\n%%EOF`)
export const sha=async b=>Buffer.from(await crypto.subtle.digest('SHA-256',b)).toString('hex')

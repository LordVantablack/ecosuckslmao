// Finishes setup on two devices while their first saves cross on a slow connection. No course may be saved twice, and Home must open.
const u = require('./ui.cjs')
;(async () => {
  const { login } = await import('./lib.mjs')
  await (await login('student'))('DELETE', 'account')
  const b = await u.browser(), a = await u.ctx(b), c = await u.ctx(b)
  await u.login(a, 'student'); await u.login(c, 'student')
  let slow = true
  for (const p of [a, c]) await p.route('**/api/account*', async (r) => { if (slow && r.request().method() === 'PUT') await new Promise((z) => setTimeout(z, 4000)); await r.continue() })
  await Promise.all([a, c].map((p) => u.setup(p)))
  await a.waitForTimeout(7000); slow = false
  for (const p of [a, c, a, c]) { await p.goto(u.B); await p.waitForTimeout(3000); const t = await u.text(p); console.log(t.length > 50 && !p.errs.some((e) => /each_key/.test(e)) ? 'ok  ' : 'FAIL', 'opens', t.slice(0, 80)); p.errs.length = 0 }
  const now = (await (await login('student'))('GET', 'account?since=0')).j.items.filter((i) => i.kind === 'course' && i.body).map((i) => i.body.code + i.body.sem)
  console.log(now.length === new Set(now).size ? 'ok  ' : 'FAIL', 'courses in the account:', now.length, 'different:', new Set(now).size)
  await b.close()
})()

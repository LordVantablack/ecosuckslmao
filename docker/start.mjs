// Starts the app and its server on this computer. Everything it saves is in .wrangler, which Docker keeps between runs.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const PORT = 8787
const settings = '.wrangler/local-settings'
mkdirSync('.wrangler', { recursive: true })
if (!existsSync(settings)) {
  const made = execFileSync('node', ['scripts/push-keys.mjs'], { encoding: 'utf8' })
  const key = (name) => new RegExp(`^${name} .*: +(\\S+)$`, 'm').exec(made)[1]
  writeFileSync(settings, [
    'GOOGLE_CLIENT_ID=local', 'ADMIN_EMAILS=admin@goa.bits-pilani.ac.in', 'SITE=https://github.com/LordVantablack/ecosuckslmao',
    `VAPID_PUBLIC_KEY=${key('VAPID_PUBLIC_KEY')}`, `VAPID_PRIVATE_KEY=${key('VAPID_PRIVATE_KEY')}`, '',
  ].join('\n'))
}
// Added separately, so it also reaches settings made before reviews existed.
if (!/^REVIEW_KEY=/m.test(readFileSync(settings, 'utf8'))) appendFileSync(settings, `REVIEW_KEY=${randomBytes(32).toString('hex')}\n`)
writeFileSync('.dev.vars', readFileSync(settings))

const wrangler = (...args) => ['node_modules/wrangler/bin/wrangler.js', ...args]
execFileSync('node', wrangler('d1', 'migrations', 'apply', 'cg', '--local'), { stdio: ['ignore', 'ignore', 'inherit'] })
// Professors' mails and rooms, if scripts/professors.py has been run on this computer.
if (existsSync('private/professors.sql')) execFileSync('node', wrangler('d1', 'execute', 'cg', '--local', '--file', 'private/professors.sql'), { stdio: ['ignore', 'ignore', 'inherit'] })
const server = spawn('node', wrangler('dev', 'server/local.ts', '--ip', '0.0.0.0', '--port', String(PORT), '--show-interactive-dev-session=false'), { stdio: ['ignore', 'pipe', 'inherit'] })
// Wrangler says 0.0.0.0, which browsers don't treat as this computer, so uploads, notifications and offline use don't work there.
server.stdout.on('data', (d) => process.stdout.write(String(d).replaceAll('0.0.0.0', '127.0.0.1')))
server.on('exit', (code) => process.exit(code ?? 0))
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.kill(s))

// Cloudflare runs reminders on a timer. Here this does.
setInterval(() => fetch(`http://127.0.0.1:${PORT}/cdn-cgi/handler/scheduled`).catch(() => {}), 60000)
const ready = setInterval(async () => {
  if (!(await fetch(`http://127.0.0.1:${PORT}/`).catch(() => null))?.ok) return
  clearInterval(ready)
  console.log('\n  Ready. Open http://127.0.0.1:8787\n  Ignore the warning about scheduled Workers: eval reminders are checked here once a minute.\n')
}, 500)

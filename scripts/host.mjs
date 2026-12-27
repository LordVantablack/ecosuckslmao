// Puts the app online on Cloudflare, or updates it. Run it with: npm run host
// Safe to run again: it skips whatever is already done. Secrets go straight from this computer to Cloudflare.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'

const FILE = 'wrangler.jsonc'
const KEYS = 'private/keys.txt'
const say = (s) => console.log(`\n${s}`)
const stop = (s) => { console.error(`\n${s}\n`); process.exit(1) }
const read = (key) => new RegExp(`"${key}": "([^"]*)"`).exec(readFileSync(FILE, 'utf8'))[1]
const write = (key, value) => writeFileSync(FILE, readFileSync(FILE, 'utf8').replace(new RegExp(`("${key}": ")[^"]*"`), (_, a) => `${a}${value}"`))
const cmd = (args) => ['node_modules/wrangler/bin/wrangler.js', ...args]
/** Shows what Wrangler says, and lets it ask things. */
const show = (args, env = {}) => spawnSync('node', cmd(args), { stdio: 'inherit', env: { ...process.env, ...env } }).status === 0
/** Keeps what Wrangler says, to read it here. */
function quiet(args, input) {
  const r = spawnSync('node', cmd(args), { encoding: 'utf8', input: input ?? '' })
  return { ok: r.status === 0, out: r.stdout, all: r.stdout + r.stderr }
}
const json = (s) => { try { return JSON.parse(s.slice(s.search(/[[{]/))) } catch { return null } }
/** Makes something, and carries on if it's there already. */
function make(what, args, help = '') {
  const r = quiet(args)
  if (!r.ok && !/already (exists|taken|own)/i.test(r.all)) stop(`Couldn't make the ${what}.\n${r.all.trim()}${help && `\n\n${help}`}`)
  console.log(`  ${what}: ${r.ok ? 'made' : 'already there'}`)
}
/** Opened only while asking, so it doesn't get in the way when Wrangler asks things itself. */
async function ask(question, ok, wrong) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const quit = () => process.exit(1)
  rl.on('close', quit)
  for (;;) {
    const a = (await rl.question(`\n${question}\n> `)).trim()
    if (ok.test(a)) { rl.off('close', quit); rl.close(); return a }
    console.log(wrong)
  }
}

if (Number(process.versions.node.split('.')[0]) < 22) stop('This needs Node.js 22 or newer: https://nodejs.org')
if (!existsSync('node_modules/wrangler')) stop('Run npm install first.')

say('1 of 5. Signing in to Cloudflare')
if (!quiet(['whoami', '--json']).ok && !show(['login'])) stop('That sign-in didn’t finish. Run npm run host again.')
console.log('  signed in')

say('2 of 5. The database, file storage and job queue')
if (/^[0-]+$/.test(read('database_id'))) {
  const find = () => json(quiet(['d1', 'list', '--json']).out)?.find((d) => d.name === 'cg')?.uuid
  let id = find()
  if (!id) { make('database', ['d1', 'create', 'cg']); id = find() }
  if (!id) stop('The database was made, but Cloudflare didn’t say its ID. Run npm run host again.')
  write('database_id', id)
}
console.log('  database: ready')
if (/^0+$/.test(read('id'))) {
  const find = () => json(quiet(['kv', 'namespace', 'list']).out)?.find((n) => n.title === 'cg-files')?.id
  let id = find()
  if (!id) { make('file storage', ['kv', 'namespace', 'create', 'cg-files']); id = find() }
  if (!id) stop('The file storage was made, but Cloudflare didn’t say its ID. Run npm run host again.')
  write('id', id)
}
console.log('  file storage: ready')
if (/^\s*"r2_buckets"/m.test(readFileSync(FILE, 'utf8'))) make('bigger file storage', ['r2', 'bucket', 'create', 'cg-files'], 'If it says R2 isn’t on yet, turn it on at https://dash.cloudflare.com/?to=/:account/r2/overview and run npm run host again.')
make('job queue', ['queues', 'create', 'cg-jobs'])

function deploy() {
  execFileSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' })
  if (!show(['d1', 'migrations', 'apply', 'cg', '--remote'], { CI: '1' })) stop('The database couldn’t be updated. Nothing else was changed.')
  const out = join(mkdtempSync(join(tmpdir(), 'cg-')), 'out')
  if (!show(['deploy'], { WRANGLER_OUTPUT_FILE_PATH: out })) stop('It didn’t go online. The reason is above.')
  const done = readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).find((x) => x.type === 'deploy')
  return done?.targets?.map(String).find((t) => t.includes('workers.dev'))
}

say('3 of 5. Putting the app online')
const first = !read('SITE')
let site = read('SITE') || deploy()
if (!site) site = await ask('What address did Cloudflare show above? It starts with https://', /^https:\/\/[\w.-]+\/?$/, 'Paste the whole address, starting with https://')
site = new URL(/^https?:/.test(site) ? site : `https://${site}`).origin
write('SITE', site)

say('4 of 5. Google sign-in and secrets')
if (!read('GOOGLE_CLIENT_ID')) write('GOOGLE_CLIENT_ID', await ask(`First, at https://console.cloud.google.com/auth/branding fill in these two and save:

    Home page:       ${site}
    Privacy policy:  ${site}/privacy

Then press Publish app at https://console.cloud.google.com/auth/audience

Next, at https://console.cloud.google.com/auth/clients make a client of type "Web application".
Under "Authorized redirect URIs" put exactly:

    ${site}/api/auth/callback

Then paste its Client ID here. It isn't a secret. The client secret isn't needed.`, /^[\w-]+\.apps\.googleusercontent\.com$/, 'That doesn’t look right. It ends in .apps.googleusercontent.com'))

const have = json(quiet(['secret', 'list']).out)?.map((s) => s.name)
if (!have) stop('Couldn’t read which secrets Cloudflare has. Run npm run host again.')
const secrets = {}
if (!have.includes('ADMIN_EMAILS')) secrets.ADMIN_EMAILS = await ask('Your BITS mail. Whoever signs in with it owns the app.', /^[^\s@,]+@(goa|pilani)\.bits-pilani\.ac\.in$/i, 'It has to end in @goa.bits-pilani.ac.in or @pilani.bits-pilani.ac.in')
const made = execFileSync('node', ['scripts/push-keys.mjs'], { encoding: 'utf8' })
const key = (name) => new RegExp(`^${name} .*: +(\\S+)$`, 'm').exec(made)[1]
// The two notification keys only work as a pair.
if (!read('VAPID_PUBLIC_KEY') || !have.includes('VAPID_PRIVATE_KEY')) { write('VAPID_PUBLIC_KEY', key('VAPID_PUBLIC_KEY')); secrets.VAPID_PRIVATE_KEY = key('VAPID_PRIVATE_KEY') }
if (!have.includes('REVIEW_KEY')) secrets.REVIEW_KEY = key('REVIEW_KEY')
const names = Object.keys(secrets)
if (names.length) {
  // Saved first: losing REVIEW_KEY would cancel every review pass.
  mkdirSync('private', { recursive: true })
  writeFileSync(KEYS, `${existsSync(KEYS) ? readFileSync(KEYS, 'utf8') : ''}${names.filter((n) => n !== 'ADMIN_EMAILS').map((n) => `${n}=${secrets[n]}\n`).join('')}`, { mode: 0o600 })
  const r = quiet(['secret', 'bulk'], JSON.stringify(secrets))
  if (!r.ok) stop(`Cloudflare didn’t take the secrets.\n${r.all}`)
}
console.log(`  secrets: ${names.length ? 'saved in Cloudflare' : 'already there'}`)

say(first ? '5 of 5. Finishing' : '5 of 5. Updating the app')
deploy()
if (existsSync('private/professors.sql') && !quiet(['d1', 'execute', 'cg', '--remote', '--yes', '--file', 'private/professors.sql']).ok) console.log('  Professors’ mails didn’t load. The app works without them.')

console.log(`
Done. The app is at ${site}
${names.includes('REVIEW_KEY') ? `Keep a copy of ${KEYS} somewhere safe, and never share it.\n` : ''}${first ? `Commit ${FILE}, so the next update goes to the same place. Nothing in it is secret.\n` : ''}`)

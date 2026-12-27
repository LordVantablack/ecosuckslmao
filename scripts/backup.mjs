// Saves a copy of the online database to private/, which git ignores. Run it with: npm run backup
// It holds everyone's names, mails and courses, so keep it to yourself and delete old copies.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
mkdirSync('private/backups', { recursive: true })
const file = `private/backups/${new Date().toISOString().slice(0, 16).replace(/:/g, '')}.sql`
const r = spawnSync('node', ['node_modules/wrangler/bin/wrangler.js', 'd1', 'export', 'cg', '--remote', '--skip-confirmation', '--output', file], { stdio: 'inherit' })
if (r.status) process.exit(r.status ?? 1)
const all = readdirSync('private/backups').length
console.log(`\nSaved ${file}. Uploaded files aren't in it.${all > 3 ? `\nYou have ${all} copies. Delete the old ones: comparing copies can hint at who wrote a review.` : ''}`)

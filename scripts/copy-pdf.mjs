// PDF.js is served as plain files so it stays out of the app's own code.
import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('public/pdf', { recursive: true })
const from = 'node_modules/pdfjs-dist/legacy/build/'
copyFileSync(from + 'pdf.min.mjs', 'public/pdf/pdf.js')
copyFileSync(from + 'pdf.worker.min.mjs', 'public/pdf/worker.js')

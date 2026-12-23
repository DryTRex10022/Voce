// Serve the pinned PDF.js worker unmodified. Importing it as a module in the
// dev server injects the page-only HMR client into the worker's global scope.
import { mkdirSync, copyFileSync } from 'node:fs'
const root = new URL('../', import.meta.url)
const output = new URL('public/pdf-runtime/', root)
mkdirSync(output, { recursive: true })
copyFileSync(new URL('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', root), new URL('pdf.worker.min.mjs', output))
copyFileSync(new URL('node_modules/pdfjs-dist/LICENSE', root), new URL('LICENSE', output))

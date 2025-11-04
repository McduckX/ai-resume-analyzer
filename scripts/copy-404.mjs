// Copies index.html to 404.html for GitHub Pages SPA fallback
import { promises as fs } from 'node:fs'
import { join } from 'node:path'

const outDir = join(process.cwd(), 'build', 'client')
const src = join(outDir, 'index.html')
const dest = join(outDir, '404.html')

try {
  await fs.copyFile(src, dest)
  console.log('Created 404.html for GitHub Pages fallback')
} catch (e) {
  console.warn('copy-404: failed to create 404.html', e)
}

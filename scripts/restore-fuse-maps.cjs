// Dist leaves the heavy map scripts out of git. Offline copies stay in
// standalone/fuse-maps. Put a missing script back so a clean checkout can
// host and run tests without committing those files.
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const keptDir = path.join(root, 'standalone', 'fuse-maps')
const distDir = path.join(root, 'dist', 'fuse-maps')

if (fs.existsSync(keptDir)) {
  fs.mkdirSync(distDir, { recursive: true })
  for (const name of fs.readdirSync(keptDir)) {
    const dest = path.join(distDir, name)
    if (!fs.existsSync(dest)) fs.copyFileSync(path.join(keptDir, name), dest)
  }
}

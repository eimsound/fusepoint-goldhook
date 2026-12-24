// Copy each district packet into the published app's assets folder.
// The live site loads these JSON files; the repo keeps the classic scripts
// so offline pages and the local server still work without that folder.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '..')
const srcDir = path.join(root, 'dist', 'fuse-maps')
const keptDir = path.join(root, 'standalone', 'fuse-maps')
const outDir = path.join(root, 'dist', '__cursor', 'assets', 'fuse-maps')

if (fs.existsSync(keptDir)) {
  fs.mkdirSync(srcDir, { recursive: true })
  for (const name of fs.readdirSync(keptDir)) {
    const dest = path.join(srcDir, name)
    if (!fs.existsSync(dest)) fs.copyFileSync(path.join(keptDir, name), dest)
  }
}

fs.mkdirSync(outDir, { recursive: true })

// Prefer the kept offline copies so packed JSON always matches the current
// standalone scripts, even if dist still holds an older restored file.
const packetDir = fs.existsSync(keptDir) ? keptDir : srcDir
const maps = fs.readdirSync(packetDir).filter(name => name.endsWith('.js'))
if (!maps.length) {
  console.error('No district packets in ' + packetDir)
  process.exit(1)
}

for (const name of maps) {
  const file = name.slice(0, -3)
  const id = file.endsWith('-solid') ? file.slice(0, -6) : file
  const source = fs.readFileSync(path.join(packetDir, name), 'utf8')
  let detail
  vm.runInNewContext(source, {
    window: { dispatchEvent(event) { detail = event.detail } },
    CustomEvent: class {
      constructor(type, init) { this.type = type; this.detail = init.detail }
    }
  })
  if (!Array.isArray(detail) || detail[0] !== id || detail.length < 2) {
    console.error('Bad packet', name)
    process.exit(1)
  }
  const out = path.join(outDir, file + '.json')
  fs.writeFileSync(out, JSON.stringify(detail))
  console.log(file, fs.statSync(out).size)
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const dir=fileURLToPath(new URL('../dist/js/',import.meta.url))
const entries=['cabinet.js','launch.js','fuse3d/backdrop.js','mine3d/backdrop.js',...readdirSync(dir+'pages').filter(f=>f.endsWith('.js')).map(f=>'pages/'+f)]

// Browser-only modules are never imported by the other tests, so a leftover merge
// marker or a renamed export would otherwise reach players as a blank page.
for(const page of entries)test(`page script ${page} loads every module it needs`,async()=>{
  const out=await build({entryPoints:[dir+page],bundle:true,write:false,format:'esm',logLevel:'silent'})
  assert.deepEqual(out.warnings.map(w=>`${w.location?.file}:${w.location?.line} ${w.text}`),[])
})

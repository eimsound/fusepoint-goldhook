import test from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {ESLint} from 'eslint'
import globals from 'globals'

// Scenes that only a browser can open are out of reach for the other tests. A
// name left behind by a refactor would crash them in front of the players.
test('no browser module uses a name that nobody defines',async()=>{
  const cwd=fileURLToPath(new URL('../dist/js/',import.meta.url))
  const lint=new ESLint({cwd,overrideConfigFile:true,overrideConfig:[
    {ignores:['art/**','cast.js']},
    {files:['**/*.js'],linterOptions:{reportUnusedDisableDirectives:'off'},rules:{'no-undef':'error'},
      languageOptions:{ecmaVersion:'latest',sourceType:'module',globals:{...globals.browser,...globals.worker,
        // Filled in by duo.cjs for the offline pages, guarded by typeof elsewhere.
        GAME_AUDIO:'readonly',PORT_CALLS:'readonly',NAIWA_LAUGH:'readonly',SOUND_BANK_WORKER:'readonly',HUB_COVERS:'readonly',GAME_COVER:'readonly'}}}
  ]})
  const found=(await lint.lintFiles(['.'])).flatMap(f=>f.messages.map(m=>f.filePath.slice(cwd.length)+':'+m.line+' '+m.message))
  assert.deepEqual(found,[])
})
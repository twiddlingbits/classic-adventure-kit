import { existsSync, readFileSync, writeFileSync } from 'node:fs'

// Keep the version in a browser-safe module that also works before the first build.
const {version} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url),'utf8'))
const file = new URL('../src/version.ts', import.meta.url)
const source = '// Generated from package.json by scripts/version.mjs\nexport const version = ' + JSON.stringify(version) + '\n'
if (!existsSync(file) || readFileSync(file,'utf8').replaceAll('\r\n','\n') !== source)
  writeFileSync(file,source)

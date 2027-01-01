import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Resolve the package itself from either cli/ or the compiled dist/cli/.
export const root = dirname(fileURLToPath(import.meta.resolve('classic-adventure-kit/package.json')))

export function createProject(dir: string) {
  const id = basename(dir)
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(id) || /^(constructor|con|prn|aux|nul|com\d|lpt\d)$/.test(id))
    throw Error('Choose a short lowercase folder name such as lost-city.')
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const starter = join(root, 'examples/orchard')
  try {
    mkdirSync(dir)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw Error('Choose a new folder. ' + dir + ' already exists.')
    throw error
  }

  // The game ID separates saves. Preserve the orchard location ID and all references to it.
  for (const file of ['game.cak.ts', 'adventure.cak.json']) {
    const text = readFileSync(join(starter, file), 'utf8')
    const marker = file === 'game.cak.ts' ? "id: 'orchard'" : '"id": "orchard"'
    writeFileSync(join(dir, file), text.replace(marker, marker.replace('orchard', id)))
  }
  cpSync(join(starter, 'tests'), join(dir, 'tests'), { recursive: true })
  cpSync(join(starter, 'game.test.ts'), join(dir, 'game.test.ts'))
  cpSync(join(root, 'docs/starter.md'), join(dir, 'AGENTS.md'))
  writeFileSync(join(dir, '.gitignore'), 'node_modules/\n.env*\n.saves/\n*.log\ndist/\n')
  const project = {
    name: id, private: true, type: 'module',
    scripts: { start: 'cak play', check: 'cak check', test: 'cak test' },
    dependencies: { 'classic-adventure-kit': version }
  }
  writeFileSync(join(dir, 'package.json'), JSON.stringify(project, null, 2) + '\n')
  try {
    execSync('npm install --prefix . --no-global --workspaces=false --ignore-scripts --no-audit --no-fund --package-lock --bin-links',
      { cwd: dir, stdio: 'inherit', windowsHide: true })
    // A lockfile-only install also exits successfully, but leaves no local command.
    const installed = join(dir, 'node_modules/classic-adventure-kit/package.json')
    if (!existsSync(join(dir, 'package-lock.json')) || !existsSync(join(dir, 'node_modules/.bin/cak')) ||
        JSON.parse(readFileSync(installed, 'utf8')).version !== version)
      throw Error('Missing local installation.')
  } catch {
    throw Error('The game files are in ' + dir + '. Local installation failed. Run npm install there with dry-run and package-lock-only off.')
  }
  console.log('Created The Orchard in ' + dir + '\nRun these commands in that folder.\n' +
    '  npx cak check\n  npx cak test --both\n  npx cak play --ansi\n' +
    'JSON is the default. Add --typescript for the trusted TypeScript edition. See AGENTS.md for editing instructions.')
}

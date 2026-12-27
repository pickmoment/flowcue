import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises'
import { join, sep, relative } from 'node:path'
import { createHash } from 'node:crypto'
import { zipSync, unzipSync } from 'fflate'
import assert from 'node:assert/strict'

const files = {}
const paths = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name))
  .sort()
for (const path of paths) {
  files[relative('dist', path).split(sep).join('/')] = await readFile(path)
}
const archive = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) })
const packed = unzipSync(archive)
const worker = new TextDecoder().decode(packed['sw.js'])
const manifest = JSON.parse(worker.match(/const entries = (\[.*?\])(?:;|\r?\n)/)[1])
assert.deepEqual(
  Object.keys(packed).sort(),
  ['sw.js', ...manifest.map((entry) => decodeURIComponent(entry.path))].sort(),
)
assert(!Object.keys(packed).some((path) => path.startsWith('guides/') || path.endsWith('.mp3')))
for (const { path, integrity } of manifest) {
  const bytes = packed[decodeURIComponent(path)]
  assert.equal('sha256-' + createHash('sha256').update(bytes).digest('base64'), integrity, path)
}
const output = join('releases', 'flowcue-web.zip')
await mkdir('releases', { recursive: true })
await writeFile(output, archive)
console.log(
  'Verified ' + output + ' (' + Object.keys(packed).length + ' files, ' + archive.length + ' bytes)',
)

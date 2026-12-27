import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

async function listFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name)
      return entry.isDirectory() ? listFiles(path) : [path]
    }),
  )
  return files.flat()
}

export function offlineWorker(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'flowcue-offline-worker',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    writeBundle: {
      order: 'post',
      async handler(options) {
        const workerSource = await readFile(join(config.root, 'src/pwa/worker.js'), 'utf8')
        const output = resolve(config.root, options.dir ?? config.build.outDir)
        const filePaths = (await listFiles(output)).filter((path) => path !== join(output, 'sw.js'))
        const entries = await Promise.all(
          filePaths.sort().map(async (filePath) => ({
            path: relative(output, filePath).split(sep).map(encodeURIComponent).join('/'),
            integrity:
              'sha256-' +
              createHash('sha256')
                .update(await readFile(filePath))
                .digest('base64'),
          })),
        )
        const manifest = JSON.stringify(entries)
        const version = createHash('sha256').update(workerSource).update(manifest).digest('hex').slice(0, 20)
        const worker = workerSource.replace('__ENTRIES__', () => manifest).replace('__VERSION__', version)
        await writeFile(join(output, 'sw.js'), worker)
      },
    },
  }
}

import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

// Report the full static dependency tree of the HTML entry, including React.
// Do not count the service worker's independent offline installation.
export function bundleReport(): Plugin {
  return {
    name: 'flowcue-bundle-report',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const initial = new Set<string>()
        let raw = 0,
          gzipped = 0,
          total = 0
        const visit = (path: string): void => {
          if (initial.has(path)) return
          const chunk = bundle[path]
          if (chunk?.type !== 'chunk') return
          for (const id of chunk.moduleIds) {
            const feature = id.replaceAll('\\', '/').match(/\/src\/features\/([^/]+)\//)?.[1]
            if (feature && !['home', 'player'].includes(feature)) {
              this.error('Unexpected feature in initial JavaScript: ' + id)
            }
          }
          initial.add(path)
          raw += Buffer.byteLength(chunk.code)
          gzipped += gzipSync(chunk.code).length
          for (const dep of chunk.imports) visit(dep)
        }
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== 'chunk') continue
          total++
          if (chunk.isEntry) visit(chunk.fileName)
        }
        if (total === initial.size) this.error('No deferred JavaScript chunks found.')
        console.info(`Initial JS (${initial.size} of ${total} chunks): ${raw} bytes, gzip ${gzipped} bytes`)
      },
    },
  }
}

// Render short sections with Chromium's Web Audio implementation. Use a shared
// texture bank to compare each parameter against identical input samples.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } })
await server.listen()
try {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage()
    await page.goto(server.resolvedUrls.local[0])
    const results = await page.evaluate(async () => {
      const { TextureBank } = await import('/src/core/audio/textureBank.ts')
      const { Background } = await import('/src/core/audio/background.ts')
      const { soundscapes, suggested } = await import('/src/core/audio/ambience.ts')
      const bank = new TextureBank()
      const results = []
      const rate = 24000
      for (const [ambience, { controls: specs }] of Object.entries(soundscapes)) {
        async function render(settings) {
          // Crystal bowl's first note matches the unpitched sequence.
          // Include the second strike so changes to its tune are measurable.
          const duration = ambience.endsWith('싱잉볼') ? 12 : 5
          const ctx = new OfflineAudioContext(2, rate * duration, rate)
          const bg = new Background(ctx, bank, ctx.destination, 0, duration)
          bg.update({ ambience, tuning: { [ambience]: settings } })
          const output = await ctx.startRendering()
          return output.getChannelData(0)
        }
        const initial = suggested(ambience)
        const samples = await render(initial)
        const peak = (data) => data.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0)
        const rms = Math.sqrt(samples.reduce((n, v) => n + v * v, 0) / samples.length)
        const max = await render(specs.map((s) => s.max))
        // Check the pitches of two consecutive notes, independent of UI state.
        if (initial[3]) {
          const [base, first, second, at] = {
            '앰비언트 패드': [261.63, 0, 4, 2.6],
            싱잉볼: [220, 7, 3, 4.2],
            풍경소리: [523.25, 2, 7, 1.1],
            칼림바: [392, 0, 4, 2.26],
            핸드팬: [146.83, 2, 7, 1.04],
            모노코드: [130.81, 7, 3, 3],
            '대나무 피리': [293.66, 7, 3, 3],
            '크리스털 싱잉볼': [329.63, 0, 4, 4.24],
          }[ambience]
          const phrase = ambience.endsWith('싱잉볼') ? await render([0, 4, 65, initial[3]]) : samples
          function strength(time, note) {
            const w = (2 * Math.PI * base * 2 ** (note / 12)) / rate
            let x = 0,
              y = 0
            const n = rate * 0.22
            for (let j = 0; j < n; j++) {
              const v = phrase[Math.round(time * rate) + j]
              x += v * Math.cos(w * j)
              y += v * Math.sin(w * j)
            }
            return (Math.hypot(x, y) * 2) / n
          }
          if (
            strength(0.48, first) < 0.013 ||
            strength(at, second) < 0.013 ||
            strength(at, second) < 2 * strength(0.48, second)
          )
            throw new Error('Unexpected melody in ' + ambience)
        }
        if (ambience === '목탁') {
          for (const taps of [1, 2, 3]) {
            const rhythm = await render([0, 3, 50, taps - 1])
            for (const [index, time] of [0, 0.235, 0.46].entries()) {
              const amplitude = peak(
                rhythm.subarray(Math.floor(time * rate), Math.floor((time + 0.03) * rate)),
              )
              if (amplitude > 0.055 !== index < taps) throw new Error('Unexpected 목탁 rhythm')
            }
          }
          for (const pitch of [-12, 0, 12]) {
            const hits = await render([pitch, 2, 80])
            for (let second = 0; second < 5; second++) {
              const amplitude = peak(hits.subarray(second * rate, second * rate + rate / 10))
              if (second % 2 ? amplitude > 0.001 : amplitude < 0.1)
                throw new Error('목탁 timing ' + pitch + ' at ' + second)
            }
          }
        }
        const differences = []
        for (let i = 0; i < specs.length; i++) {
          const v = initial.slice()
          v[i] = v[i] === specs[i].min ? specs[i].max : specs[i].min
          const other = await render(v)
          differences.push(
            Math.sqrt(other.reduce((n, x, j) => n + (samples[j] - x) ** 2, 0) / samples.length),
          )
        }
        results.push({
          ambience,
          rms,
          peak: peak(samples),
          maxPeak: peak(max),
          minChange: Math.min(...differences),
        })
      }
      return results
    })
    console.table(results)
    for (const row of results) {
      assert(row.rms > 0.005 && row.rms < 0.3, row.ambience + ' signal')
      assert(row.peak < 1 && row.maxPeak < 1, row.ambience + ' headroom')
      assert(row.minChange > 0.0001, row.ambience + ' parameters')
    }
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}

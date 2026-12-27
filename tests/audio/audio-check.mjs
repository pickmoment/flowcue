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
    const pitches = await page.evaluate(async () => {
      const { createBreathGuide } = await import('/src/core/audio/breathGuide.ts')
      const { expand } = await import('/src/core/timer/timeline.ts')
      const { getFeatured } = await import('/src/core/catalog.ts')
      const rate = 24000
      const ctx = new OfflineAudioContext(1, rate * 14, rate)
      const guide = createBreathGuide(ctx.destination, 0, expand(getFeatured('box')))
      for (let t = 0; t < 11; t += 0.04) guide.sync(t)
      // Natural breathing must silence the already scheduled second hold.
      const stopped = ctx.suspend(11).then(() => {
        guide.stop()
        return ctx.resume()
      })
      const output = await ctx.startRendering()
      await stopped
      const samples = output.getChannelData(0)
      return [0.05, 0.32, 4.05, 4.32, 8.05, 8.32, 12.05].map((time) => {
        const start = Math.round(time * rate)
        let cycles = 0
        let negative = false
        for (let i = start; i < start + rate / 10; i++) {
          if (samples[i] < -0.002) negative = true
          if (negative && samples[i] > 0.002) {
            negative = false
            cycles++
          }
        }
        return cycles * 10
      })
    })
    for (const [i, expected] of [350, 520, 440, 0, 520, 350, 0].entries()) {
      assert(Math.abs(pitches[i] - expected) <= 10, 'Unexpected breath cue ' + pitches.join(', '))
    }
    const results = await page.evaluate(async () => {
      const { TextureBank } = await import('/src/core/audio/textureBank.ts')
      const { Background } = await import('/src/core/audio/background.ts')
      const { soundscapes, suggested } = await import('/src/core/audio/ambience.ts')
      const bank = new TextureBank()
      const results = []
      const rate = 24000
      // Compare controls against the same weather and events. Preload cached
      // noise so the first render consumes the same random draws as the rest.
      const scratch = new OfflineAudioContext(2, 1, rate)
      for (const name of ['pink', 'white', 'brown']) bank.get(scratch, name)
      for (const [ambience, { controls: specs }] of Object.entries(soundscapes)) {
        // Include the second bowl strike so changes to its tune are measurable.
        async function render(settings, duration = ambience.endsWith('싱잉볼') ? 12 : 5) {
          const ctx = new OfflineAudioContext(2, rate * duration, rate)
          const bg = new Background(ctx, bank, ctx.destination, 0, duration)
          const random = Math.random
          let seed = 9182
          try {
            Math.random = () => {
              seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
              return seed / 2 ** 32
            }
            bg.update({ ambience, tuning: { [ambience]: settings } })
          } finally {
            Math.random = random
          }
          const output = await ctx.startRendering()
          return output.getChannelData(0)
        }
        const initial = suggested(ambience)
        const samples = await render(initial)
        const peak = (data) => data.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0)
        const rms = Math.sqrt(samples.reduce((n, v) => n + v * v, 0) / samples.length)
        const max = await render(specs.map((s) => s.max))
        const oldLoop = { 빗소리: 17, 시냇물: 13, 숲속: 31, 장작불: 19 }[ambience]
        if (oldLoop) {
          // Isolate the transients and compare two windows one old loop apart.
          const muted = initial.slice()
          muted[ambience === '숲속' ? 0 : 1] = 0
          const full = await render(initial, oldLoop + 12)
          const bed = await render(muted, oldLoop + 12)
          let first = 0,
            second = 0,
            cross = 0
          for (let i = 0; i < 12 * rate; i++) {
            const j = i + oldLoop * rate
            const x = full[i] - bed[i]
            const y = full[j] - bed[j]
            first += x * x
            second += y * y
            cross += x * y
          }
          if (!first || !second || Math.abs(cross) > 0.25 * Math.sqrt(first * second))
            throw new Error('Missing or repeating details in ' + ambience)
        }
        if (ambience === '파도' || ambience === '산들바람') {
          // A fixed oscillator repeats its loudness envelope every period.
          const period = ambience === '파도' ? initial[0] : initial[1]
          const data = await render(initial, period * 8)
          const envelope = []
          const step = rate / 4
          for (let i = 0; i < data.length; i += step) {
            let energy = 0
            for (let j = i; j < i + step; j++) energy += data[j] ** 2
            envelope.push(Math.sqrt(energy / step))
          }
          const lag = period * 4
          const changes = envelope.slice(lag).map((x, i) => Math.abs(x - envelope[i]))
          if (changes.reduce((sum, x) => sum + x, 0) / changes.length < 0.01)
            throw new Error('Repeating swell in ' + ambience)
        }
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

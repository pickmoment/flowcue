import { describe, expect, it } from 'vitest'
import { trimWave } from './audioTrim'

describe('trimWave', () => {
  const channels = [new Float32Array([0, 1, 0, -1]), new Float32Array([0, -1, 1, 0])]
  const audio = {
    sampleRate: 8000,
    numberOfChannels: channels.length,
    length: channels[0].length,
    getChannelData: (channel: number) => channels[channel],
  } as AudioBuffer

  it('writes only the selected frames into a stereo PCM WAV', async () => {
    const { blob, seconds } = await trimWave(audio, 1 / 8000, 3 / 8000)
    const bytes = new DataView(await blob.arrayBuffer())
    expect(blob.type).toBe('audio/wav')
    expect(seconds).toBe(2 / 8000)
    expect(bytes.getUint32(0)).toBe(0x52494646)
    expect(bytes.getUint16(22, true)).toBe(2)
    expect(bytes.getUint32(40, true)).toBe(8)
    expect([44, 46, 48, 50].map((offset) => bytes.getInt16(offset, true))).toEqual([32767, -32768, 0, 32767])
  })

  it('rejects an empty selection', async () => {
    await expect(trimWave(audio, 0, 0)).rejects.toThrow()
  })
})

function offlineContext(channels: number, frames: number, rate: number) {
  const browser = window as Window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }
  const Context = window.OfflineAudioContext ?? browser.webkitOfflineAudioContext
  if (!Context) throw new Error('이 브라우저에서는 소리를 편집할 수 없어요.')
  return new Context(channels, frames, rate)
}

export async function decodeForTrim(blob: Blob): Promise<AudioBuffer> {
  return offlineContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer())
}

export async function trimWave(
  buffer: AudioBuffer,
  start: number,
  end: number,
): Promise<{ blob: Blob; seconds: number }> {
  const rate = buffer.sampleRate
  const first = Math.floor(start * rate)
  const frames = Math.min(buffer.length, Math.ceil(end * rate)) - first
  if (first < 0 || !Number.isFinite(frames) || frames < 1) throw new Error('자를 구간을 다시 선택해 주세요.')

  const channels = Math.min(buffer.numberOfChannels, 2)
  const dataSize = frames * channels * 2
  if (dataSize > 0xffffffff - 36) throw new Error('선택한 구간이 너무 길어요. 더 짧게 잘라 주세요.')

  let samples: Float32Array[]
  if (buffer.numberOfChannels > channels) {
    const context = offlineContext(channels, frames, rate)
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.start(0, first / rate, frames / rate)
    const mixed = await context.startRendering()
    samples = Array.from({ length: channels }, (_, channel) => mixed.getChannelData(channel))
  } else {
    samples = Array.from({ length: channels }, (_, channel) =>
      buffer.getChannelData(channel).subarray(first, first + frames),
    )
  }

  const wave = new DataView(new ArrayBuffer(44 + dataSize))
  const writeChunkId = (offset: number, id: string) => {
    for (let index = 0; index < id.length; index++) {
      wave.setUint8(offset + index, id.charCodeAt(index))
    }
  }
  writeChunkId(0, 'RIFF')
  wave.setUint32(4, 36 + dataSize, true)
  writeChunkId(8, 'WAVE')
  writeChunkId(12, 'fmt ')
  wave.setUint32(16, 16, true)
  wave.setUint16(20, 1, true)
  wave.setUint16(22, channels, true)
  wave.setUint32(24, rate, true)
  wave.setUint32(28, rate * channels * 2, true)
  wave.setUint16(32, channels * 2, true)
  wave.setUint16(34, 16, true)
  writeChunkId(36, 'data')
  wave.setUint32(40, dataSize, true)

  let output = 44
  for (let frame = 0; frame < frames; frame++) {
    for (const channel of samples) {
      const sample = Math.max(-1, Math.min(1, channel[frame]))
      wave.setInt16(output, sample * (sample < 0 ? 32768 : 32767), true)
      output += 2
    }
  }
  return { blob: new Blob([wave.buffer], { type: 'audio/wav' }), seconds: frames / rate }
}

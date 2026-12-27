import { describe, expect, it } from 'vitest'
import { groups, melodic, instruments, soundscapes, validLandscape, values, suggested } from './ambience'
import { getFeatured } from '../catalog'
import { exportLibrary, readBackup } from '../storage/backup'
import { deleteSound } from '../storage/soundFiles'
import type { Library } from '../types'

const old: Library = { routines: [getFeatured('sleep')], history: [], favorites: [], sounds: [], recent: '' }
describe('ambient sound controls', () => {
  it('keeps composer options and presets aligned with the registered controls', () => {
    expect(instruments).toEqual([
      '앰비언트 패드',
      '풍경소리',
      '싱잉볼',
      '칼림바',
      '핸드팬',
      '대나무 피리',
      '모노코드',
      '크리스털 싱잉볼',
    ])
    for (const name of Object.values(groups).flat()) {
      const { controls } = soundscapes[name]
      expect(melodic(name)).toBe(controls[3]?.label === '멜로디')
      if (melodic(name)) {
        const { tune } = soundscapes[name]
        expect(tune.tonic).toBeGreaterThan(0)
        expect(suggested(name)[3]).toBe(tune.preset)
        expect(values(name)[3]).toBe(0)
      }
    }
  })

  it('saves singing bowls and both new metal signals in backups', async () => {
    for (const signal of ['팅샤', '공'] as const) {
      const routine = {
        ...getFeatured('scan'),
        signal,
        ambience: '크리스털 싱잉볼' as const,
        tuning: { '크리스털 싱잉볼': [-3, 7, 40, 2] },
      }
      const restored = await readBackup(await exportLibrary({ ...old, routines: [routine] }))
      expect(restored.routines[0]).toMatchObject({
        signal,
        ambience: routine.ambience,
        tuning: routine.tuning,
      })
    }
  })
  it('round trips editable scores and preserves a routine copy after removing its library entry', async () => {
    const composition = { id: 'mel', name: '산책', notes: [0, 4, -1, 7, 12], beats: [1, 2, 1, 1, 4] }
    const routine = { ...getFeatured('interval'), composition }
    const library = await readBackup(
      await exportLibrary({ ...old, melodies: [composition], routines: [routine] }),
    )
    expect(library.routines[0].composition).toEqual(library.melodies?.[0])
    expect(library.routines[0].composition?.id).not.toBe('mel')
    expect(
      (await readBackup(await exportLibrary({ ...library, melodies: [] }))).routines[0].composition?.notes,
    ).toEqual(composition.notes)
    expect(validLandscape('풍경소리', undefined, { ...composition, beats: [] })).toBe(false)
    expect(validLandscape('내 음악', undefined)).toBe(false)
  })
  it('drops deleted background references without changing the timer', () => {
    const routine = { ...getFeatured('interval'), ambience: '내 음악' as const, trackId: 'track' }
    expect(deleteSound({ ...old, routines: [routine] }, 'track').routines[0]).toMatchObject({
      ambience: '없음',
      trackId: undefined,
      blocks: routine.blocks,
    })
  })
  it('exposes every preset once with a valid default and adjustable range', () => {
    expect(Object.values(groups).flat().sort()).toEqual(Object.keys(soundscapes).sort())
    for (const name of Object.values(groups).flat()) {
      expect(validLandscape(name, { [name]: values(name) })).toBe(true)
      expect(validLandscape(name, { [name]: suggested(name) })).toBe(true)
      for (const { min, max } of soundscapes[name].controls) expect(max).toBeGreaterThan(min)
    }
  })
  it('keeps old instrumental sounds unchanged and stores new melodies separately', async () => {
    expect(values('앰비언트 패드', { '앰비언트 패드': [4, 65, 38] })).toEqual([4, 65, 38, 0, 100])
    expect(values('싱잉볼', { 싱잉볼: [-2, 6, 30] })).toEqual([-2, 6, 30, 0])
    const tuning = {
      '앰비언트 패드': [3, 50, 65, 2, 75],
      풍경소리: [0, 45, 65, 0, 100],
      싱잉볼: [2, 5, 30, 1],
      목탁: [0, 3, 50, 2],
    }
    const data = await exportLibrary({ ...old, routines: [{ ...old.routines[0], tuning }] })
    expect((await readBackup(data)).routines[0].tuning).toEqual(tuning)
    expect(validLandscape('싱잉볼', { 싱잉볼: [2, 5, 30, 4] })).toBe(false)
    expect(validLandscape('목탁', { 목탁: [2, 5, 30, 3] })).toBe(false)
  })
  it('reads unmodified backups and round-trips inactive sound settings even with sound off', async () => {
    expect((await readBackup(await exportLibrary(old))).routines[0].ambience).toBe('빗소리')
    const tuning = { 풍경소리: [-5, 35, 81], 파도: [8, 50, 30], 목탁: [-3, 1, 80] }
    for (const ambience of ['없음', ...Object.values(groups).flat()] as const) {
      const data = await exportLibrary({
        ...old,
        routines: [{ ...old.routines[0], ambience, tuning, signal: '목탁' }],
      })
      const restored = await readBackup(data)
      expect(restored.routines[0]).toMatchObject({ ambience, tuning, signal: '목탁' })
    }
  })
  it('rejects unknown sounds, missing parameters, incorrect units and invalid ranges on import', async () => {
    for (const tuning of [
      { unknown: [1] },
      { 숲속: [55, 32] },
      { 파도: [0, 32, 44] },
      { 파도: [5.1, 34, 45] },
      { 싱잉볼: [13, 8, 55] },
      { 파도: [5, 101, 33] },
    ]) {
      const data = await exportLibrary({
        ...old,
        routines: [{ ...old.routines[0], tuning } as Library['routines'][number]],
      })
      await expect(readBackup(data)).rejects.toThrow()
    }
    expect(validLandscape('toString', {})).toBe(false)
  })
})

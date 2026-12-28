import { useMemo } from 'react'
import { library, settingsStore } from './db.ts'
import { mergeList, type Settings } from './settings.ts'
import { BUILTIN_FRAMES, type Frame } from './frames.ts'
import { art } from './util.ts'

export type Background = { id: string; name: string; url: string; custom: boolean }
const B: [string, string][] = [
  ['space', '우주'], ['moon', '달나라'], ['sea', '바닷속'], ['dino', '공룡 시대'], ['castle', '동화 속 성'], ['flowers', '꽃밭'],
  ['forest', '숲속'], ['clouds', '구름 위'], ['winter', '눈 내리는 겨울'], ['park', '놀이공원'], ['beach', '해변'],
]
export const NO_BG = 'classroom'
const BUILTIN: Background[] = [
  { id: NO_BG, name: '우리 교실', url: '', custom: false },
  ...B.map(([id, name]) => ({ id, name, url: art(`bg/${id}`), custom: false })),
]
type Lib = ReturnType<typeof library.get>
export function allBackgrounds(s: Settings, lib: Lib) {
  const all = new Map([...BUILTIN, ...lib.backgrounds.map((b) => ({ id: b.id, name: b.name, url: b.url, custom: true }))].map((b) => [b.id, b]))
  return mergeList(s.backgrounds, [...all.keys()]).map((i) => ({ ...all.get(i.id)!, on: i.on }))
}
export function allFrames(s: Settings, lib: Lib) {
  const all = new Map<string, Frame>([...BUILTIN_FRAMES, ...lib.frames.map((f): Frame => ({ id: f.id, name: f.name, custom: f }))].map((f) => [f.id, f]))
  return mergeList(s.frames, [...all.keys()]).map((i) => ({ ...all.get(i.id)!, on: i.on }))
}
/** 유아 화면에 보여 줄 목록. 모두 꺼져 있어도 놀이가 멈추지 않게 하나는 남깁니다. */
export function usableFrames(s: Settings, lib: Lib) {
  const list = allFrames(s, lib).filter((f) => f.on && (!f.custom || f.custom.slots.length === s.cuts))
  return list.length ? list : [BUILTIN_FRAMES[0]]
}
export function usableBackgrounds(s: Settings, lib: Lib) {
  const list = allBackgrounds(s, lib).filter((b) => b.on)
  return list.length ? list : [BUILTIN[0]]
}
export function useBackgrounds() {
  const s = settingsStore.use(), lib = library.use()
  return useMemo(() => usableBackgrounds(s, lib), [s, lib])
}
export function useFrames() {
  const s = settingsStore.use(), lib = library.use()
  return useMemo(() => usableFrames(s, lib), [s, lib])
}

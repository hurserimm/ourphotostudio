import { library, settingsStore } from './db.ts'
import { NO_BG, usableBackgrounds, usableFrames } from './catalog.ts'
import { EMPTY_DECOR, frameLayout, type Decor } from './frames.ts'
import { neighbor, type FourLayout, type Step } from './settings.ts'
import { createStore } from './store.ts'
import { forgetImage } from './util.ts'

/** 놀이 한 번 동안의 사진은 메모리에만 있고, 처음으로 돌아가면 모두 사라집니다. */
export type Shot = { id: string; url: string; img: HTMLImageElement }
export type Final = { blob: Blob; url: string; w: number; h: number; at: number; saved: boolean }
type Session = {
  step: Step
  bgId: string
  frameId: string
  four: FourLayout
  shots: Shot[]
  picks: (string | null)[]
  retake: string | null
  decor: Decor
  history: Decor[]
  final: Final | null
}
const fresh = (): Session => ({ step: 'home', bgId: NO_BG, frameId: '', four: 'grid', shots: [], picks: [], retake: null, decor: EMPTY_DECOR, history: [], final: null })
export const session = createStore<Session>(fresh())

export function dropFinal() {
  const f = session.get().final
  if (f) forgetImage(f.url)
  session.set({ final: null })
}
export function clearShots() {
  session.get().shots.forEach((s) => forgetImage(s.url))
  dropFinal()
  session.set({ shots: [], picks: Array(settingsStore.get().cuts).fill(null), retake: null, decor: EMPTY_DECOR, history: [] })
}
export function goHome() {
  clearShots()
  session.set(fresh())
}
export function startSession() {
  clearShots()
  const s = settingsStore.get(), lib = library.get()
  const bgs = usableBackgrounds(s, lib)
  session.set({
    four: s.fourLayout,
    frameId: usableFrames(s, lib)[0].id,
    // 배경 고르기를 꺼 두면 선생님이 맨 앞에 둔 배경을 사용
    bgId: s.chroma.on ? (s.features.background ? bgs[0] : (bgs.find((b) => b.url) ?? bgs[0])).id : NO_BG,
    step: neighbor(s, 'home', 1),
  })
}
export function go(dir: 1 | -1) {
  const s = settingsStore.get(), cur = session.get()
  const step = neighbor(s, cur.step, dir)
  if (cur.step === 'capture' && dir === 1 && !s.features.select) session.set({ picks: cur.shots.slice(0, s.cuts).map((v) => v.id) })
  if (step === 'home') goHome()
  else session.set({ step })
}
export function currentFrame() {
  const s = settingsStore.get(), cur = session.get()
  const list = usableFrames(s, library.get())
  const frame = list.find((f) => f.id === cur.frameId) ?? list[0]
  return { frame, layout: frameLayout(frame, s.cuts, cur.four) }
}
export function changeDecor(next: Decor) {
  session.set((s) => ({ decor: next, history: [...s.history.slice(-49), s.decor] }))
}

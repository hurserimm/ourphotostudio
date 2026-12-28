export type Cuts = 1 | 2 | 4
export type FourLayout = 'grid' | 'strip'
export type ListItem = { id: string; on: boolean; gone?: boolean }
export type Chroma = { on: boolean; key: string; tolerance: number; strength: number; softness: number; spill: number }
export type PrintPrefs = {
  paper: '4x6' | 'a4'
  size: 'fill' | 'l' | 'm' | 's'
  orientation: 'portrait' | 'landscape'
  margin: number
  twoUp: boolean
  approval: boolean
}
export type Settings = {
  studioName: string
  className: string
  homeMessage: string
  fullscreen: boolean
  pin: { salt: string; hash: string } | null
  cuts: Cuts
  fourLayout: FourLayout
  shots: number
  timer: number
  mode: 'manual' | 'auto'
  gap: number
  reviewSec: number
  mirror: boolean
  shutterSound: boolean
  countdownSound: boolean
  flash: boolean
  features: Record<Feature, boolean>
  chroma: Chroma
  backgrounds: ListItem[]
  frames: ListItem[]
  footer: { text: string; showDate: boolean; showClass: boolean; showStudio: boolean }
  camera: { deviceId: string; facing: 'user' | 'environment'; resolution: 720 | 1080 | 2160 }
  save: { format: 'jpeg' | 'png'; download: boolean }
  print: PrintPrefs
  idleMinutes: number
  room: { id: string; key: string }
}
export const FEATURES = ['background', 'frame', 'select', 'retake', 'decorate', 'voice', 'sfx', 'save', 'print', 'remote'] as const
export type Feature = (typeof FEATURES)[number]

export const DEFAULTS: Settings = {
  studioName: '우리반 사진관',
  className: '',
  homeMessage: '오늘은 어떤 사진을 찍어 볼까?',
  fullscreen: false,
  pin: null,
  cuts: 4,
  fourLayout: 'grid',
  shots: 6,
  timer: 5,
  mode: 'manual',
  gap: 1,
  reviewSec: 2,
  mirror: true,
  shutterSound: true,
  countdownSound: true,
  flash: true,
  features: {
    background: true, frame: true, select: true, retake: true, decorate: true,
    voice: true, sfx: true, save: true, print: false, remote: false,
  },
  chroma: { on: false, key: '#3fae49', tolerance: 0.4, strength: 0.7, softness: 0.3, spill: 0.7 },
  backgrounds: [],
  frames: [],
  footer: { text: '', showDate: true, showClass: true, showStudio: true },
  camera: { deviceId: '', facing: 'user', resolution: 1080 },
  save: { format: 'jpeg', download: true },
  print: { paper: '4x6', size: 'fill', orientation: 'portrait', margin: 3, twoUp: false, approval: true },
  idleMinutes: 5,
  room: { id: '', key: '' },
}

const clamp = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback

type Dict = Record<string, unknown>
function merge<T>(base: T, raw: unknown): T {
  if (raw === undefined || raw === null) return base
  if (base === null || Array.isArray(base) || typeof base !== 'object') {
    return base === null || typeof raw === typeof base ? (raw as T) : base
  }
  if (typeof raw !== 'object') return base
  const out: Dict = {}
  for (const [k, v] of Object.entries(base as Dict)) out[k] = merge(v, (raw as Dict)[k])
  return out as T
}

/** 저장된 값(이전 버전일 수도 있음)을 항상 쓸 수 있는 설정으로 바로잡습니다. */
export function normalize(raw: unknown): Settings {
  const s = merge(DEFAULTS, raw)
  const cuts: Cuts = s.cuts === 1 || s.cuts === 2 ? s.cuts : 4
  return {
    ...s,
    cuts,
    shots: Math.round(clamp(s.shots, cuts, 8, Math.max(cuts, 6))),
    timer: Math.round(clamp(s.timer, 0, 30, 5)),
    gap: clamp(s.gap, 0, 10, 1),
    reviewSec: clamp(s.reviewSec, 0.5, 10, 2),
    idleMinutes: Math.round(clamp(s.idleMinutes, 0, 30, 5)),
    print: { ...s.print, margin: clamp(s.print.margin, 0, 30, 3) },
  }
}

/** 사진 고르기를 끄면 필요한 만큼만 찍습니다. */
export const shotsToTake = (s: Settings) => (s.features.select ? s.shots : s.cuts)

export const summary = (s: Settings) =>
  s.features.select
    ? `총 ${s.shots}번 촬영하고, 그중 ${s.cuts}장의 사진을 선택합니다.`
    : `${s.cuts}번 촬영하고, 찍은 순서대로 바로 완성합니다.`

export type Step = 'home' | 'background' | 'frame' | 'capture' | 'select' | 'decorate' | 'done'
export function stepsFor(s: Settings): Step[] {
  const f = s.features
  return [
    'home',
    ...(s.chroma.on && f.background ? (['background'] as const) : []),
    ...(f.frame ? (['frame'] as const) : []),
    'capture',
    ...(f.select ? (['select'] as const) : []),
    ...(f.decorate ? (['decorate'] as const) : []),
    'done',
  ]
}
export function neighbor(s: Settings, step: Step, dir: 1 | -1): Step {
  const all = stepsFor(s)
  return all[Math.min(all.length - 1, Math.max(0, all.indexOf(step) + dir))]
}

/** 저장된 순서를 유지하면서 새로 생긴 항목은 뒤에, 사라진 항목은 제외합니다. */
export function mergeList(saved: ListItem[], ids: string[]): ListItem[] {
  const known = new Set(ids)
  const seen = new Set(saved.map((i) => i.id))
  return [...saved.filter((i) => known.has(i.id)), ...ids.filter((id) => !seen.has(id)).map((id) => ({ id, on: true }))]
}

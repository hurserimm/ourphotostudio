import type { CustomFrame, WithUrl } from './db.ts'
import { coverRect, getLayout, type Layout, type Rect } from './layout.ts'
import type { Cuts, FourLayout, Settings } from './settings.ts'
import { dayText, loadImage, makeCanvas, sticker } from './util.ts'

type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void
export type Frame = {
  id: string
  name: string
  text?: string
  paint?: Paint
  /** 왼쪽 위, 오른쪽 위, 왼쪽 가운데, 오른쪽 가운데, 아래 왼쪽, 아래 오른쪽 */
  deco?: (string | null)[]
  radius?: number
  custom?: WithUrl<CustomFrame>
}
const solid = (color: string): Paint => (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h) }
const blend = (...colors: string[]): Paint => (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w * 0.4, h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
const dots = (base: string, dot: string, gap = 80, r = 13): Paint => (c, w, h) => {
  solid(base)(c, w, h)
  c.fillStyle = dot
  for (let y = 0, i = 0; y <= h + gap; y += gap / 2, i++) for (let x = (i % 2) * (gap / 2); x <= w + gap; x += gap) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
}
const stripes = (colors: string[], size: number, tilt = true): Paint => (c, w, h) => {
  c.save()
  if (tilt) { c.translate(w / 2, h / 2); c.rotate(-Math.PI / 4); c.translate(-h, -h) }
  for (let i = 0; i * size < h * 2; i++) { c.fillStyle = colors[i % colors.length]; c.fillRect(0, i * size, h * 2, size + 1) }
  c.restore()
}
const check = (a: string, b: string, size: number): Paint => (c, w, h) => {
  solid(a)(c, w, h)
  c.fillStyle = b
  c.globalAlpha = 0.5
  for (let x = 0; x < w; x += size * 2) c.fillRect(x, 0, size, h)
  for (let y = 0; y < h; y += size * 2) c.fillRect(0, y, w, size)
  c.globalAlpha = 1
}
export const BUILTIN_FRAMES: Frame[] = [
  { id: 'white', name: '심플 화이트', text: '#4a3a35', paint: solid('#ffffff'), radius: 6 },
  { id: 'black', name: '심플 블랙', text: '#fff6e4', paint: solid('#26221f'), radius: 6 },
  { id: 'pink', name: '파스텔 핑크', text: '#a8476a', paint: blend('#ffdbe5', '#ffc3d3'), deco: ['ribbon', null, null, null, 'heart', 'heart'] },
  { id: 'blue', name: '파스텔 블루', text: '#2f6b97', paint: blend('#d7f0fc', '#afdcf5'), deco: [null, 'cloud', null, null, 'cloud', 'star'] },
  { id: 'rainbow', name: '무지개', text: '#6b4a3c', paint: stripes(['#ffc2c9', '#ffd9b0', '#fff0b0', '#d3efb6', '#bfe5fa', '#dccbf6'], 100), deco: ['cloud', 'sun', null, null, 'rainbow', 'rainbow'] },
  { id: 'heart', name: '하트', text: '#ffffff', paint: dots('#f48aa6', '#ffb3c6', 110, 20), deco: ['heart', 'love', 'heart', 'heart', 'heart', 'heart'] },
  { id: 'star', name: '별', text: '#fff3c4', paint: dots('#3e3a7c', '#8f86d1', 90, 6), deco: ['star', 'moon', 'star', 'planet', 'star', 'star'] },
  { id: 'flower', name: '꽃', text: '#4f7a3a', paint: check('#e9f6d8', '#cfeaae', 50), deco: ['flower', 'daisy', 'tulip', 'flower', 'daisy', 'flower'] },
  { id: 'dino', name: '공룡', text: '#3f6b2f', paint: dots('#cfe9a5', '#aed67e', 130, 30), deco: ['leaf', 'volcano', null, 'footprint', 'dino', 'brachio'] },
  { id: 'sea', name: '바닷속', text: '#ffffff', paint: blend('#7fd8ea', '#3f97cc'), deco: ['air', 'fish', 'shell', 'air', 'whale', 'octopus'] },
  { id: 'animal', name: '동물', text: '#7a4f2d', paint: check('#ffeccc', '#ffd79a', 60), deco: ['bear', 'rabbit', 'chick', 'panda', 'cat', 'dog'] },
  { id: 'birthday', name: '생일 축하', text: '#a8476a', paint: dots('#fff3c2', '#ffb8cb', 100, 14), deco: ['partyhat', 'balloon', 'balloonB', 'balloonY', 'cake', 'gift'] },
  { id: 'xmas', name: '크리스마스', text: '#ffffff', paint: stripes(['#d9545a', '#cf484f'], 60), deco: ['santahat', 'snowflake', 'snowflake', 'gift', 'xmastree', 'snowman'] },
]

export type Placed = { id: string; name: string; x: number; y: number; scale: number; rot: number }
export type Stroke = { color: string; size: number; erase: boolean; points: number[] }
export type Decor = { stickers: Placed[]; strokes: Stroke[] }
export const EMPTY_DECOR: Decor = { stickers: [], strokes: [] }
/** 스티커 기본 너비(액자 너비 대비) */
export const STICKER_W = 0.26

export function frameLayout(frame: Frame, cuts: Cuts, four: FourLayout): Layout {
  if (!frame.custom) return getLayout(cuts, four)
  const f = frame.custom
  const w = Math.min(2400, Math.max(1200, f.w)), h = Math.round((w * f.h) / f.w)
  return {
    w, h,
    slots: f.slots.map((s) => ({ x: s.x * w, y: s.y * h, w: s.w * w, h: s.h * h })),
    footer: { x: w * 0.05, y: h * f.footerY - h * 0.05, w: w * 0.9, h: h * 0.1 },
  }
}

export async function prepareFrame(frame: Frame) {
  const names = [...new Set((frame.deco ?? []).filter((v): v is string => !!v))]
  const [imgs, overlay] = await Promise.all([
    Promise.all(names.map(async (n) => [n, await loadImage(sticker(n))] as const)),
    frame.custom ? loadImage(frame.custom.url) : null,
    document.fonts.load('40px Jua', '우리반 사진관 2026').catch(() => {}),
  ])
  return { deco: new Map(imgs), overlay }
}
type Prepared = Awaited<ReturnType<typeof prepareFrame>>

function drawText(c: CanvasRenderingContext2D, s: Settings, r: Rect, color: string, date: Date) {
  const f = s.footer
  const big = f.text.trim() || (f.showStudio ? s.studioName : '')
  const small = [f.text.trim() && f.showStudio ? s.studioName : '', f.showClass ? s.className : '', f.showDate ? dayText(date) : ''].filter(Boolean).join('  ·  ')
  const lines = [big && { t: big, k: 0.3 }, small && { t: small, k: 0.17 }].filter((v) => !!v) as { t: string; k: number }[]
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.save()
  if (/^#f/i.test(color)) { c.shadowColor = 'rgb(70 25 45 / 0.55)'; c.shadowBlur = r.h * 0.03 } // 밝은 글자는 무늬 위에서도 읽히게
  const total = lines.reduce((a, l) => a + l.k * 1.35, 0)
  let y = r.y + r.h / 2 - (total * r.h) / 2
  for (const l of lines) {
    const px = l.k * r.h
    c.font = `${px}px Jua, sans-serif`
    c.fillText(l.t, r.x + r.w / 2, y + px * 0.68, r.w)
    y += px * 1.35
  }
  c.restore()
}

type DrawOptions = {
  frame: Frame; layout: Layout; prepared: Prepared; settings: Settings
  photos: (CanvasImageSource & { naturalWidth: number; naturalHeight: number } | null | undefined)[]
  date: Date; placeholder?: HTMLImageElement
}
export function drawFrame(c: CanvasRenderingContext2D, o: DrawOptions) {
  const { frame, layout, prepared, settings } = o
  const { w, h } = layout
  if (frame.paint) frame.paint(c, w, h)
  else solid('#ffffff')(c, w, h)
  layout.slots.forEach((s, i) => {
    c.save()
    c.beginPath()
    c.roundRect(s.x, s.y, s.w, s.h, frame.custom ? 0 : (frame.radius ?? 34))
    c.clip()
    c.fillStyle = ['#ffe1e8', '#dcf1fb', '#fff1c4', '#e2f3cd'][i % 4]
    c.fillRect(s.x, s.y, s.w, s.h)
    const img = o.photos[i]
    if (img) {
      const r = coverRect(img.naturalWidth, img.naturalHeight, s.w / s.h)
      c.drawImage(img, r.x, r.y, r.w, r.h, s.x, s.y, s.w, s.h)
    } else if (o.placeholder) {
      const k = Math.min(s.w, s.h) * 0.8
      c.globalAlpha = 0.5
      c.drawImage(o.placeholder, s.x + (s.w - k) / 2, s.y + s.h - k, k, k)
    }
    c.restore()
  })
  if (prepared.overlay) c.drawImage(prepared.overlay, 0, 0, w, h)
  const u = Math.min(w, 1000) * 0.17
  const top = layout.slots[0], right = layout.slots.reduce((a, s) => Math.max(a, s.x + s.w), 0)
  const mid = layout.slots.length > 1 ? layout.slots[layout.slots.length === 4 && w === 1200 ? 2 : Math.ceil(layout.slots.length / 2)].y - 18 : h * 0.45
  const fy = layout.footer.y + layout.footer.h / 2
  const spots = [
    [top.x + u * 0.2, top.y + u * 0.2, 1, -14], [right - u * 0.2, top.y + u * 0.2, 1, 12],
    [top.x - 2, mid, 0.72, -8], [right + 2, mid, 0.72, 10],
    [layout.footer.x + u * 0.55, fy - 8, 1.25, -6], [layout.footer.x + layout.footer.w - u * 0.55, fy - 8, 1.25, 6],
  ]
  frame.deco?.forEach((name, i) => {
    const img = name && prepared.deco.get(name)
    if (!img) return
    const [x, y, k, rot] = spots[i]
    c.save()
    c.translate(x, y)
    c.rotate((rot * Math.PI) / 180)
    c.drawImage(img, (-u * k) / 2, (-u * k) / 2, u * k, u * k)
    c.restore()
  })
  if (!frame.custom || frame.custom.footer) {
    const side = frame.deco?.[4] ? u * 1.2 : 0
    const f = layout.footer
    drawText(c, settings, { ...f, x: f.x + side, w: f.w - side * 2 }, frame.custom?.color ?? frame.text ?? '#4a3a35', o.date)
  }
}

export function drawStrokes(c: CanvasRenderingContext2D, strokes: Stroke[], w: number, h: number) {
  c.lineCap = c.lineJoin = 'round'
  for (const s of strokes) {
    c.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'
    c.strokeStyle = s.color
    c.lineWidth = s.size * w
    c.beginPath()
    c.moveTo(s.points[0] * w, s.points[1] * h)
    if (s.points.length === 2) c.lineTo(s.points[0] * w + 0.01, s.points[1] * h)
    for (let i = 2; i < s.points.length; i += 2) c.lineTo(s.points[i] * w, s.points[i + 1] * h)
    c.stroke()
  }
  c.globalCompositeOperation = 'source-over'
}

/** 저장·인쇄에 쓰는 최종 사진 한 장을 만듭니다. */
export async function composeFinal(o: Omit<DrawOptions, 'prepared'> & { decor: Decor }) {
  const { w, h } = o.layout
  const canvas = makeCanvas(w, h), c = canvas.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  drawFrame(c, { ...o, prepared: await prepareFrame(o.frame) })
  if (o.decor.strokes.length) {
    const layer = makeCanvas(w, h)
    drawStrokes(layer.getContext('2d')!, o.decor.strokes, w, h)
    c.drawImage(layer, 0, 0)
  }
  for (const s of o.decor.stickers) {
    const img = await loadImage(sticker(s.name)), size = w * STICKER_W * s.scale
    c.save()
    c.translate(s.x * w, s.y * h)
    c.rotate((s.rot * Math.PI) / 180)
    c.drawImage(img, -size / 2, -size / 2, size, size)
    c.restore()
  }
  return canvas
}

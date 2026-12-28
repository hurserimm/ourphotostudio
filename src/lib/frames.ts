import type { CustomFrame, WithUrl } from './db.ts'
import { coverRect, getLayout, type Layout, type Rect } from './layout.ts'
import type { Cuts, FourLayout, Settings } from './settings.ts'
import { art, dayText, loadImage, makeCanvas, sticker } from './util.ts'

export type Frame = {
  id: string
  name: string
  text?: string
  /** 색연필로 칠한 액자 종이(public/art/fr) */
  paper?: string
  /** 왼쪽 위, 오른쪽 위, 왼쪽 가운데, 오른쪽 가운데, 아래 왼쪽, 아래 오른쪽 */
  deco?: (string | null)[]
  custom?: WithUrl<CustomFrame>
}
export const BUILTIN_FRAMES: Frame[] = [
  { id: 'white', name: '심플 화이트' },
  { id: 'black', name: '심플 블랙', text: '#fffaf0', paper: 'black' },
  { id: 'pink', name: '파스텔 핑크', paper: 'pink', deco: ['ribbon', null, null, null, 'heart', 'tulip'] },
  { id: 'blue', name: '파스텔 블루', paper: 'blue', deco: [null, 'cloud', null, null, 'cloud', 'balloonY'] },
  { id: 'rainbow', name: '무지개', paper: 'rainbow', deco: ['cloud', 'sun', null, null, 'rainbow', 'cloud'] },
  { id: 'heart', name: '하트', paper: 'heart', deco: ['heart', null, null, 'heart', 'heart', 'heart'] },
  { id: 'star', name: '별', text: '#fbf2c4', paper: 'star', deco: ['star', 'moon', null, 'planet', 'rocket', 'star'] },
  { id: 'flower', name: '꽃', paper: 'flower', deco: ['flower', null, null, 'leaf', 'daisy', 'tulip'] },
  { id: 'dino', name: '공룡', paper: 'dino', deco: ['leaf', 'volcano', null, null, 'dino', 'brachio'] },
  { id: 'sea', name: '바닷속', paper: 'sea', deco: [null, 'fish', 'shell', null, 'whale', 'octopus'] },
  { id: 'animal', name: '동물', paper: 'animal', deco: ['bear', 'rabbit', null, 'chick', 'cat', 'dog'] },
  { id: 'birthday', name: '생일 축하', paper: 'birthday', deco: ['partyhat', 'balloon', 'balloonB', null, 'cake', 'gift'] },
  { id: 'xmas', name: '크리스마스', paper: 'xmas', deco: ['santahat', null, null, 'gift', 'xmastree', 'snowman'] },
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
  const [imgs, overlay, paper] = await Promise.all([
    Promise.all(names.map(async (n) => [n, await loadImage(sticker(n))] as const)),
    frame.custom ? loadImage(frame.custom.url) : null,
    frame.paper ? loadImage(art(`fr/${frame.paper}`)) : null,
    document.fonts.load('40px Avocadong', '우리반 사진관 2026').catch(() => {}),
  ])
  return { deco: new Map(imgs), overlay, paper }
}
type Prepared = Awaited<ReturnType<typeof prepareFrame>>

function drawText(c: CanvasRenderingContext2D, s: Settings, r: Rect, color: string, date: Date, label = false) {
  const f = s.footer
  const big = f.text.trim() || (f.showStudio ? s.studioName : '')
  const small = [f.text.trim() && f.showStudio ? s.studioName : '', f.showClass ? s.className : '', f.showDate ? dayText(date) : ''].filter(Boolean).join('  ·  ')
  const lines = [big && { t: big, k: 0.33 }, small && { t: small, k: 0.2 }].filter((v) => !!v) as { t: string; k: number }[]
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.save()
  if (/^#f/i.test(color)) { c.shadowColor = 'rgb(70 25 45 / 0.55)'; c.shadowBlur = r.h * 0.03 } // 밝은 글자는 무늬 위에서도 읽히게
  const total = lines.reduce((a, l) => a + l.k * 1.35, 0)
  let y = r.y + r.h / 2 - (total * r.h) / 2
  if (label && lines.length) { // 무늬가 글자를 가리지 않게 종잇조각을 붙이고 그 위에 씁니다
    const wide = Math.min(r.w, Math.max(...lines.map((l) => { c.font = `${l.k * r.h}px Avocadong, 'Gowun Dodum', sans-serif`; return c.measureText(l.t).width })) + r.h * 0.5)
    const box = { x: r.x + (r.w - wide) / 2, y: y - r.h * 0.06, w: wide, h: total * r.h + r.h * 0.1 }
    c.fillStyle = '#fffefb'
    c.fillRect(box.x, box.y, box.w, box.h)
    pencilBox(c, box, 9)
    c.fillStyle = color
  }
  for (const l of lines) {
    const px = l.k * r.h
    c.font = `${px}px Avocadong, 'Gowun Dodum', sans-serif`
    c.fillText(l.t, r.x + r.w / 2, y + px * 0.68, r.w)
    y += px * 1.35
  }
  c.restore()
}

/** 사진 둘레의 살짝 흔들리는 연필선 */
function pencilBox(c: CanvasRenderingContext2D, r: Rect, seed: number) {
  let s = seed * 97 + 13
  const j = (a: number) => (((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1) * a
  c.save()
  c.lineCap = 'round'
  for (const [width, alpha] of [[2.6, 0.75], [1.4, 0.4]]) {
    const p = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]]
    c.strokeStyle = `rgb(69 66 61 / ${alpha})`
    c.lineWidth = width
    p.forEach(([x, y], i) => {
      const [u, v] = p[(i + 1) % 4]
      c.beginPath()
      c.moveTo(x + j(5), y + j(5))
      c.bezierCurveTo(x + (u - x) / 3 + j(4), y + (v - y) / 3 + j(4), x + ((u - x) * 2) / 3 + j(4), y + ((v - y) * 2) / 3 + j(4), u + j(5), v + j(5))
      c.stroke()
    })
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
  c.fillStyle = '#fffefb'
  c.fillRect(0, 0, w, h)
  if (prepared.paper) {
    const p = prepared.paper, r = coverRect(p.naturalWidth, p.naturalHeight, w / h)
    c.drawImage(p, r.x, r.y, r.w, r.h, 0, 0, w, h)
  }
  layout.slots.forEach((s, i) => {
    c.save()
    c.beginPath()
    c.rect(s.x, s.y, s.w, s.h)
    c.clip()
    c.fillStyle = '#fcfbf7'
    c.fillRect(s.x, s.y, s.w, s.h)
    const img = o.photos[i]
    if (img) {
      const r = coverRect(img.naturalWidth, img.naturalHeight, s.w / s.h)
      c.drawImage(img, r.x, r.y, r.w, r.h, s.x, s.y, s.w, s.h)
    } else if (o.placeholder) {
      const k = Math.min(s.w, s.h) * 0.8
      c.globalAlpha = 0.8
      c.drawImage(o.placeholder, s.x + (s.w - k) / 2, s.y + s.h - k, k, k)
    }
    c.restore()
    if (!frame.custom) pencilBox(c, s, i)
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
    drawText(c, settings, { ...f, x: f.x + side, w: f.w - side * 2 }, frame.custom?.color ?? frame.text ?? '#45423d', o.date, !!prepared.paper && !frame.text)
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

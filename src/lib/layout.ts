import type { Cuts, FourLayout, PrintPrefs } from './settings.ts'

export type Rect = { x: number; y: number; w: number; h: number }
export type Layout = { w: number; h: number; slots: Rect[]; footer: Rect }

export function getLayout(cuts: Cuts, four: FourLayout): Layout {
  if (cuts === 4 && four === 'strip') {
    const h = 499
    return {
      w: 800, h: 2400,
      slots: [0, 1, 2, 3].map((i) => ({ x: 50, y: 50 + i * (h + 36), w: 700, h })),
      footer: { x: 50, y: 2154, w: 700, h: 246 },
    }
  }
  const footer = { x: 60, y: 1540, w: 1080, h: 260 }
  if (cuts === 1) return { w: 1200, h: 1800, slots: [{ x: 60, y: 60, w: 1080, h: 1480 }], footer }
  if (cuts === 2) return { w: 1200, h: 1800, slots: [60, 820].map((y) => ({ x: 60, y, w: 1080, h: 720 })), footer }
  return {
    w: 1200, h: 1800,
    slots: [60, 820].flatMap((y) => [60, 620].map((x) => ({ x, y, w: 520, h: 720 }))),
    footer,
  }
}

/** 원본에서 비율에 맞는 가장 큰 가운데 영역(찌그러짐 없이 자르기) */
export function coverRect(sw: number, sh: number, aspect: number): Rect {
  const w = Math.min(sw, sh * aspect)
  const h = w / aspect
  return { x: (sw - w) / 2, y: (sh - h) / 2, w, h }
}

export const PAPERS = { '4x6': [101.6, 152.4], a4: [210, 297] } as const
const HEIGHTS = { l: 152.4, m: 114.3, s: 76.2 } as const
const GAP = 3

/** 인쇄 용지 위 사진 위치(mm). 미리보기와 실제 인쇄가 같은 값을 사용합니다. */
export function printLayout(prefs: PrintPrefs, aspect: number, copies: number) {
  const [a, b] = PAPERS[prefs.paper]
  const [W, H] = prefs.orientation === 'portrait' ? [a, b] : [b, a]
  const m = Math.min(prefs.margin, W / 2 - 5, H / 2 - 5)
  const iw = W - m * 2, ih = H - m * 2
  const max = prefs.size === 'fill' ? Infinity : HEIGHTS[prefs.size]
  const fit = (bw: number, bh: number) => Math.min(bh, bw / aspect, max)
  const per = prefs.twoUp ? 2 : 1
  const side = fit((iw - GAP) / 2, ih), stack = fit(iw, (ih - GAP) / 2)
  const row = side >= stack
  const h = per === 1 ? fit(iw, ih) : Math.max(side, stack)
  const w = h * aspect
  const cells: Rect[] = Array.from({ length: per }, (_, i) => {
    const cols = per === 2 && row ? 2 : 1, rows = per === 2 && !row ? 2 : 1
    return {
      x: (W - (w * cols + GAP * (cols - 1))) / 2 + (cols === 2 ? i * (w + GAP) : 0),
      y: (H - (h * rows + GAP * (rows - 1))) / 2 + (rows === 2 ? i * (h + GAP) : 0),
      w, h,
    }
  })
  const pages: Rect[][] = []
  for (let left = copies; left > 0; left -= per) pages.push(cells.slice(0, Math.min(per, left)))
  return { W, H, pages }
}

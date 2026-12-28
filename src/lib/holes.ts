import type { Rect } from './layout.ts'

/** PNG 액자의 투명한 구멍을 찾아 0~1 비율의 칸으로 돌려줍니다(위→아래, 왼쪽→오른쪽). 바깥 여백은 제외합니다. */
export function findHoles(rgba: ArrayLike<number>, w: number, h: number): Rect[] {
  const seen = new Uint8Array(w * h), out: Rect[] = []
  const clear = (i: number) => rgba[i * 4 + 3] < 40
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !clear(i)) continue
    let x0 = w, x1 = 0, y0 = h, y1 = 0, n = 0
    const todo = [i]
    seen[i] = 1
    while (todo.length) {
      const k = todo.pop()!, x = k % w, y = (k - x) / w
      n++
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const m = ny * w + nx
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[m] && clear(m)) { seen[m] = 1; todo.push(m) }
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1
    const outside = n < bw * bh * 0.5 // 둥근 모서리 바깥처럼 테두리만 두른 여백
    if (n > w * h * 0.02 && !outside) out.push({ x: x0 / w, y: y0 / h, w: bw / w, h: bh / h })
  }
  return out.sort((a, b) => (Math.abs(a.y - b.y) > 0.08 ? a.y - b.y : a.x - b.x))
}

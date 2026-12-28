// 브라우저 안에서 도는 연필·색연필 렌더러. 그림 조각(d, 색)을 한 획씩 흔들리게 그립니다.
window.drawPencil = ({ w, h, items, lw = 1, paper = null, seed = 7, type, q }) => {
  let s = seed
  const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  const rnd = (a, b) => a + R() * (b - a)
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const out = mk(), ctx = out.getContext('2d')
  if (paper) { ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h) }
  // 종이 결: 색연필이 닿지 않는 오톨도톨한 자리
  const grain = document.createElement('canvas'); grain.width = grain.height = 256
  { const g = grain.getContext('2d'), im = g.createImageData(256, 256)
    for (let i = 0; i < 65536; i++) im.data[i * 4 + 3] = 255 * Math.min(1, 0.42 + R() * 0.85)
    g.putImageData(im, 0, 0) }
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const tone = (c, k) => `rgb(${rgb(c).map((v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))).join(',')})`
  const noise = () => { const n = Array.from({ length: 512 }, () => rnd(-1, 1)); return (t) => { const i = Math.floor(t), f = t - i, e = f * f * (3 - 2 * f); return n[i & 511] * (1 - e) + n[(i + 1) & 511] * e } }
  const svg = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
  const flat = (d, m) => d.split(/(?=M)/).filter((v) => v.trim()).map((part) => {
    const e = document.createElementNS(svg.namespaceURI, 'path'); e.setAttribute('d', part); svg.append(e)
    const L = e.getTotalLength(), k = Math.hypot(m[0], m[1]) || 1, n = Math.max(2, Math.ceil((L * k) / 3)), pts = []
    for (let i = 0; i <= n; i++) { const p = e.getPointAtLength((L * i) / n); pts.push([m[0] * p.x + m[2] * p.y + m[4], m[1] * p.x + m[3] * p.y + m[5]]) }
    e.remove()
    return { pts, closed: /z\s*$/i.test(part), len: L * k }
  })
  const wobble = ({ pts, closed }, amp) => {
    const a = noise(), b = noise(), n = pts.length
    return pts.map(([x, y], i) => { const fade = closed ? Math.min(1, i / 8, (n - 1 - i) / 8) : 1, t = i / 9; return [x + a(t) * amp * fade, y + b(t) * amp * fade] })
  }
  const trace = (c, pts) => pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  const pencil = (c, pts, color, width, alpha) => {
    const wv = noise(), av = noise()
    c.lineCap = 'round'; c.strokeStyle = color
    for (let i = 1; i < pts.length; i++) {
      const ends = Math.min(1, 0.45 + i / 7, 0.45 + (pts.length - i) / 7)
      c.globalAlpha = Math.max(0.12, Math.min(1, alpha * (0.78 + av(i / 5) * 0.3) * rnd(0.72, 1.1)))
      c.lineWidth = Math.max(0.5, width * (1 + wv(i / 12) * 0.38) * ends)
      c.beginPath(); c.moveTo(...pts[i - 1]); c.lineTo(...pts[i]); c.stroke()
    }
    c.globalAlpha = 1
  }
  const hatch = (c, box, color, angle, gap, alpha, wid) => {
    const [x0, y0, x1, y1] = box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + 4
    const ca = Math.cos(angle), sa = Math.sin(angle)
    c.lineCap = 'round'
    for (let v = -r; v < r; v += gap * rnd(0.6, 1.4)) {
      for (let u = -r + rnd(-20, 0); u < r;) {
        const len = rnd(35, 130) * Math.max(1, gap / 3), bend = rnd(-2.5, 2.5), tilt = rnd(-0.035, 0.035) * len
        const pt = (a, b) => [cx + a * ca - b * sa, cy + a * sa + b * ca]
        c.strokeStyle = tone(color, rnd(-0.13, 0.16)); c.globalAlpha = alpha * rnd(0.45, 1.15); c.lineWidth = wid * rnd(0.6, 1.4)
        c.beginPath(); c.moveTo(...pt(u, v)); c.quadraticCurveTo(...pt(u + len / 2, v + bend), ...pt(u + len, v + tilt)); c.stroke()
        u += len * rnd(0.72, 1.06)
      }
    }
    c.globalAlpha = 1
  }
  for (const it of items) {
    const m = it.m ?? [1, 0, 0, 1, 0, 0], k = Math.hypot(m[0], m[1]), parts = flat(it.d, m)
    const amp = Math.min(3.2, 0.7 + k * 0.55) * (it.calm ? 0.4 : 1)
    if (it.fill) {
      const polys = parts.map((p) => wobble(p, amp)), all = polys.flat()
      const box = [Math.max(-20, Math.min(...all.map((p) => p[0]))), Math.max(-20, Math.min(...all.map((p) => p[1]))), Math.min(w + 20, Math.max(...all.map((p) => p[0]))), Math.min(h + 20, Math.max(...all.map((p) => p[1])))]
      const size = Math.hypot(box[2] - box[0], box[3] - box[1])
      const shape = (c, dx = 0, dy = 0) => { c.beginPath(); polys.forEach((p) => { trace(c, p.map(([x, y]) => [x + dx, y + dy])); c.closePath() }) }
      const lay = mk(), c = lay.getContext('2d')
      if (it.fill !== 'paper') {
        const dens = Math.max(2, Math.min(5.2, size / 70)), a = it.angle ?? rnd(-1.05, -0.65)
        c.save(); shape(c); c.clip()
        c.globalAlpha = it.wash ?? 0.34; c.fillStyle = it.fill; c.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); c.globalAlpha = 1
        hatch(c, box, it.fill, a, dens, 0.62, dens * 0.95)
        hatch(c, box, it.fill, a + rnd(0.2, 0.42), dens * 1.7, 0.42, dens * 0.8)
        c.restore()
        if (it.shade !== false) {
          const sh = mk(), g = sh.getContext('2d'), off = Math.min(26, size * 0.085)
          g.save(); shape(g); g.clip(); hatch(g, box, tone(it.fill, -0.3), a + 0.12, dens * 1.15, 0.5, dens * 0.8); g.restore()
          g.globalCompositeOperation = 'destination-out'; g.filter = `blur(${off / 2.4}px)`; shape(g, -off, -off * 0.8); g.fill()
          c.drawImage(sh, 0, 0)
        }
        c.globalCompositeOperation = 'destination-in'; c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(0, 0, w, h)
      }
      if (it.base !== false) { ctx.save(); shape(ctx); ctx.fillStyle = '#fffefb'; ctx.fill(); ctx.restore() }
      ctx.globalAlpha = it.op ?? 1; ctx.drawImage(lay, 0, 0); ctx.globalAlpha = 1
    }
    if (it.crayon) for (const p of parts) {
      const n = Math.max(3, Math.round((it.width * k) / 1.7))
      for (let j = 0; j < n; j++) {
        const o = ((j + 0.5) / n - 0.5) * it.width * k + rnd(-0.6, 0.6), pts = wobble(p, 0.9)
        pencil(ctx, pts.map(([x, y], i) => { const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(bx - ax, by - ay) || 1; return [x - ((by - ay) / l) * o, y + ((bx - ax) / l) * o] }), tone(it.crayon, rnd(-0.12, 0.12)), 2, 0.62)
      }
    }
    if (it.line !== false) for (const p of parts) {
      const wd = 1.25 * lw * (it.weight ?? 1), col = it.ink ?? '#45423d'
      const a = wobble(p, amp), b = wobble(p, amp * 1.35)
      if (p.closed) { a.push(...a.slice(1, 5).map(([x, y]) => [x + rnd(-1, 1), y + rnd(-1, 1)])) }
      pencil(ctx, a, col, wd, 0.86)
      const from = Math.floor(rnd(0, b.length * 0.35)), to = Math.floor(rnd(b.length * 0.6, b.length))
      if (!it.once) pencil(ctx, b.slice(from, to), col, wd * 0.62, 0.42)
    }
  }
  svg.remove()
  return out.toDataURL(type, q)
}

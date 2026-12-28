// 손그림 원본을 public/art 의 이미지로 그립니다.  실행: npm run art [이름 일부]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { drawings, extras, icons, papers, scenes } from './scenes.mjs'

const only = process.argv[2], jobs = []
const add = (file, o) => { if (!only || file.includes(only)) jobs.push({ file, type: 'image/webp', q: 0.9, seed: 7 + [...file].reduce((a, c) => a * 31 + c.charCodeAt(0), 1) % 99991, ...o }) }
const scaled = (items, k) => items.map((v) => ({ ...v, m: [k, 0, 0, k, 0, 0] }))
if (!only) rmSync('public/art', { recursive: true, force: true })
for (const d of ['s', 'i', 'bg', 'fr']) mkdirSync(`public/art/${d}`, { recursive: true })
for (const [k, v] of Object.entries(drawings)) {
  add(`public/art/s/${k}.webp`, { w: 480, h: 480, lw: 2.6, q: 0.8, items: scaled(v, 2.4) }) // 크게 보는 그림·스티커
  add(`public/art/i/${k}.webp`, { w: 160, h: 160, lw: 2.1, items: scaled(v, 0.8) }) // 작게 보는 표시
}
for (const [k, items] of Object.entries(scenes)) add(`public/art/bg/${k}.webp`, { w: 1500, h: 1500, lw: 2.6, paper: '#fffdf8', q: 0.62, items })
for (const [k, items] of Object.entries(papers)) add(`public/art/fr/${k}.webp`, { w: 900, h: 1350, lw: 1.9, paper: '#fffdf8', q: 0.68, items })
for (const [k, v] of Object.entries(extras)) add(`public/art/${k}.webp`, v)
for (const [k, v] of Object.entries(icons)) add(`public/${k}.png`, { w: 512, h: 512, lw: 3, paper: '#ffffff', type: 'image/png', out: v.size, items: v.items })

const browser = await chromium.launch({ channel: process.env.ART_BROWSER ?? 'chrome', args: ['--disable-gpu', '--disable-accelerated-2d-canvas'] }) // GPU 캔버스는 여러 장을 함께 그리면 내용이 사라질 때가 있음
const code = readFileSync(new URL('./pencil.js', import.meta.url), 'utf8')
await Promise.all(Array.from({ length: 6 }, async () => {
  const page = await browser.newPage()
  await page.addScriptTag({ content: code })
  for (let job; (job = jobs.shift());) {
    const draw = () => page.evaluate(async (j) => {
      const u = window.drawPencil(j)
      const probe = new Image(); probe.src = u; await probe.decode()
      const t = new OffscreenCanvas(100, 100).getContext('2d', { willReadFrequently: true })
      t.drawImage(probe, 0, 0, 100, 100)
      if (!t.getImageData(0, 0, 100, 100).data.some((v, i, d) => i % 4 === 0 && d[i + 3] > 8 && v < 235)) return ''
      if (!j.out || j.out === j.w) return u
      const img = new Image(); img.src = u; await img.decode()
      const c = Object.assign(document.createElement('canvas'), { width: j.out, height: j.out })
      c.getContext('2d').drawImage(img, 0, 0, j.out, j.out)
      return c.toDataURL(j.type)
    }, job).catch((e) => { throw new Error(`${job.file}: ${e.message}`) })
    const url = (await draw()) || (await draw())
    if (!url) throw new Error(`${job.file}: 빈 그림이 나왔습니다`)
    writeFileSync(job.file, Buffer.from(url.split(',')[1], 'base64'))
  }
}))
await browser.close()

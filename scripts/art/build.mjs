// 그림 원본(SVG)을 public/art 의 이미지로 굽습니다.  실행: npm run art [이름 일부]
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { defs, extras, icons, scenes, stickers } from './scenes.mjs'

const only = process.argv[2]
const jobs = []
const add = (file, w, h, vb, svg, q = 0.9, type = 'image/webp') => { if (!only || file.includes(only)) jobs.push({ file, w, h, q, type, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${svg}</svg>` }) }
for (const [k, v] of Object.entries(stickers)) add(`public/art/s/${k}.webp`, 400, 400, '0 0 200 200', defs + v)
for (const [k, v] of Object.entries(scenes)) add(`public/art/bg/${k}.webp`, 1500, 1500, '0 0 1500 1500', v, 0.82)
for (const [k, v] of Object.entries(extras)) add(`public/art/${k}.webp`, v.w, v.h, `0 0 ${v.w} ${v.h}`, v.svg)
for (const [k, v] of Object.entries(icons)) add(`public/${k}.png`, v.size, v.size, v.vb, v.svg, 1, 'image/png')
for (const d of ['public/art/s', 'public/art/bg']) mkdirSync(d, { recursive: true })

const browser = await chromium.launch({ channel: process.env.ART_BROWSER ?? 'chrome' })
await Promise.all(Array.from({ length: 4 }, async () => {
  const page = await browser.newPage()
  for (let job; (job = jobs.shift());) {
    const url = await page.evaluate(async ({ svg, w, h, q, type }) => {
      const img = new Image()
      img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      await img.decode()
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
      c.getContext('2d').drawImage(img, 0, 0, w, h)
      return c.toDataURL(type, q)
    }, job).catch((e) => { throw new Error(`${job.file}: ${e.message}`) })
    writeFileSync(job.file, Buffer.from(url.split(',')[1], 'base64'))
  }
}))
await browser.close()

// 그림 전체를 한 장으로 모아 확인합니다. 실행: node scripts/art/sheet.mjs <저장할 폴더>
import { readdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome' })
const page = await b.newPage({ viewport: { width: 1500, height: 900 } })
const im = (f, w) => `<img style="width:${w}px" src="data:image/webp;base64,${readFileSync(f).toString('base64')}">`
for (const [n, d, w] of [['stickers', 'public/art/s', 145], ['scenes', 'public/art/bg', 365]]) {
  await page.setContent(`<body style="margin:0;background:#fff3dc">${readdirSync(d).map((f) => im(`${d}/${f}`, w)).join('')}</body>`)
  await page.screenshot({ path: `${process.argv[2]}/${n}.png`, fullPage: true })
}
await b.close()

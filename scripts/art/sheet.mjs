// 그림 전체를 한 장으로 모아 확인합니다. 실행: node scripts/art/sheet.mjs <저장할 폴더>
import { readdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome' })
await Promise.all([['s', 145], ['i', 62], ['bg', 365], ['fr', 200]].map(async ([d, w]) => {
  const page = await b.newPage({ viewport: { width: 1500, height: 900 } })
  await page.setContent(`<body style="margin:0;background:#fff">${readdirSync(`public/art/${d}`).map((f) => `<img style="width:${w}px" src="data:image/webp;base64,${readFileSync(`public/art/${d}/${f}`).toString('base64')}">`).join('')}</body>`)
  await page.screenshot({ path: `${process.argv[2]}/art-${d}.png`, fullPage: true })
}))
await b.close()

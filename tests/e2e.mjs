// 실제 Chrome으로 놀이 전체를 확인합니다. 먼저 npm run build.  실행: npm run test:e2e [결과 폴더]
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'studio-e2e-'))
mkdirSync(out, { recursive: true })
const PORT = 8790, BASE = `http://localhost:${PORT}`

// 초록 천 앞에 빨간 옷을 입은 사람이 있고, 카메라 기준 왼쪽 위에 흰 표식이 있는 가짜 영상
const video = join(out, 'camera.y4m')
if (!existsSync(video)) {
  const W = 1280, H = 720, Y = Buffer.alloc(W * H), U = Buffer.alloc((W * H) / 4), V = Buffer.alloc((W * H) / 4)
  const color = (x, y) => {
    if (x > 300 && x < 400 && y > 40 && y < 140) return [245, 245, 245]
    if (((x - 640) / 90) ** 2 + ((y - 270) / 115) ** 2 < 1) return [226, 178, 150]
    if (((x - 640) / 200) ** 2 + ((y - 640) / 270) ** 2 < 1) return [205, 50, 60]
    const shade = 0.82 + 0.18 * Math.sin(x / 90)
    return [60 * shade, 170 * shade, 75 * shade]
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [r, g, b] = color(x, y)
    Y[y * W + x] = 16 + 0.257 * r + 0.504 * g + 0.098 * b
    if (!(x % 2) && !(y % 2)) { const i = (y / 2) * (W / 2) + x / 2; U[i] = 128 - 0.148 * r - 0.291 * g + 0.439 * b; V[i] = 128 + 0.439 * r - 0.368 * g - 0.071 * b }
  }
  const f = Buffer.concat([Buffer.from('FRAME\n'), Y, U, V])
  writeFileSync(video, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`), f, f, f]))
}
const server = spawn(process.execPath, ['server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', () => no(new Error('서버를 시작하지 못했습니다'))) })
const browser = await chromium.launch({ channel: process.env.E2E_BROWSER ?? 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] })
const errors = []
async function open(settings, { viewport = { width: 1280, height: 800 }, deny = false, offline = false } = {}) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true, serviceWorkers: offline ? 'allow' : 'block', permissions: deny ? [] : ['camera'] })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.addInitScript(() => {
    window.asked = []
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = (c) => { window.asked.push(c); return window.denyCamera ? Promise.reject(new DOMException('no', 'NotAllowedError')) : real(c).then((s) => (window.lastStream = s)) }
  })
  if (deny) await page.addInitScript(() => { window.denyCamera = true })
  await page.goto(BASE)
  await page.getByRole('button', { name: '사진 찍기' }).first().waitFor()
  if (settings) {
    await page.evaluate((v) => new Promise((ok, no) => {
      const r = indexedDB.open('ourphotostudio')
      r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, 'settings'); tx.oncomplete = () => { r.result.close(); ok() }; tx.onerror = no }
    }), settings)
    await page.reload()
    await page.getByRole('button', { name: '사진 찍기' }).first().waitFor()
  }
  const shot = async (n) => {
    await page.waitForFunction(() => [...document.images].every((i) => i.complete || i.loading === 'lazy') && [...document.querySelectorAll('canvas:not(.invisible)')].every((c) => c.width !== 300))
    await settle(page)
    await page.screenshot({ path: join(out, `${n}.png`) })
  }
  const tap = (name) => page.getByRole('button', { name, exact: true }).first().click()
  return { page, ctx, shot, tap }
}
/** 화면을 넘기는 움직임이 끝날 때까지 기다립니다. */
const settle = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity))
/** 이미지의 비율 좌표에서 색을 읽습니다. */
const pixels = (page, selector, spots) => page.evaluate(async ([sel, pts]) => {
  const el = document.querySelector(sel), w = el.naturalWidth || el.width, h = el.naturalHeight || el.height
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d')
  x.drawImage(el, 0, 0)
  return { w, h, c: pts.map(([a, b]) => [...x.getImageData(Math.round(a * w), Math.round(b * h), 1, 1).data].slice(0, 3)) }
}, [selector, spots])
const isGreen = ([r, g, b]) => g > r + 40 && g > b + 40
const isRed = ([r, g, b]) => r > g + 70 && r > b + 70
const fast = { timer: 0, reviewSec: 0.5, features: { voice: false } }
const shootAll = async (page, n) => {
  for (let i = 1; i <= n; i++) { await page.locator('[data-testid=shutter]:enabled').click(); await page.locator(`ol[aria-label*="${i}장 찍었어요"]`).waitFor().catch((e) => { if (i < n) throw e }) }
}
const live = (page) => page.waitForFunction(() => { const c = document.querySelector('[data-testid=live]'); return c && c.width > 400 && !c.classList.contains('invisible') })

const tests = {
  async '전체 놀이: 촬영→선택→재촬영→꾸미기→저장→처음으로'() {
    const { page, shot, tap } = await open(fast)
    await shot('01-home')
    await tap('사진 찍기')
    await page.getByRole('button', { name: '하트' }).click()
    await page.waitForTimeout(500)
    await shot('02-frame')
    await tap('다음')
    await live(page)
    await shot('03-capture')
    await shootAll(page, 6)
    await page.getByText('마음에 드는 사진을 골라 줘!').waitFor()
    const photos = page.getByTestId('photo')
    assert.equal(await photos.count(), 6)
    await page.waitForFunction(() => !window.lastStream.active, null, { timeout: 3000 }) // 고르는 동안 카메라가 꺼져야 함
    for (const i of [5, 1, 3]) await photos.nth(i).click()
    await page.getByText('사진을 한 장 더 골라 줘!').waitFor()
    assert.ok(await page.getByRole('button', { name: '다음' }).isDisabled())
    await photos.nth(0).click()
    await page.getByRole('button', { name: '1번 칸' }).click()
    await page.getByRole('button', { name: '2번 칸' }).click()
    assert.deepEqual(await page.locator('[data-testid=photo][aria-pressed=true]').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')[0] + e.parentElement.innerText.trim())), ['14', '21', '43', '62'])
    await shot('04-select')
    // 한 장만 다시 찍어도 순서는 그대로
    const before = await photos.nth(1).locator('img').getAttribute('src')
    await page.getByRole('button', { name: '크게 보기' }).nth(1).click()
    await tap('다시 찍기')
    await live(page)
    await shootAll(page, 1)
    await page.getByText('어떤 사진이 더 좋아?').waitFor()
    await shot('05-compare')
    await tap('이걸로 할래')
    assert.equal(await photos.count(), 6)
    assert.notEqual(await photos.nth(1).locator('img').getAttribute('src'), before)
    assert.equal(await page.locator('[data-testid=photo][aria-pressed=true]').count(), 4)
    await tap('다음')
    await page.getByText('우리 사진을 꾸며 볼까?').waitFor()
    await page.getByRole('button', { name: 'crown 스티커' }).click()
    await tap('크게')
    const box = await page.getByTestId('board').boundingBox()
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.2)
    await page.getByRole('tab', { name: '그리기' }).click()
    await tap('색 5')
    await tap('두껍게')
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.6)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.6, { steps: 12 })
    await page.mouse.up()
    await page.waitForTimeout(300)
    await shot('06-decorate')
    await tap('완성하기')
    await page.getByTestId('final').waitFor()
    const p = await pixels(page, '[data-testid=final]', [[0.3, 0.6], [0.325, 0.2]])
    assert.deepEqual([p.w, p.h], [1200, 1800])
    assert.ok(p.c[0][2] > 170 && p.c[0][0] < 140, `그림이 최종본에 있어야 함 ${p.c[0]}`)
    assert.ok(p.c[1][0] > 215 && p.c[1][1] > 200 && p.c[1][2] < 215, `왕관이 최종본에 있어야 함 ${p.c[1]}`)
    const [file] = await Promise.all([page.waitForEvent('download'), tap('사진 저장하기')])
    assert.match(file.suggestedFilename(), /^우리반사진관_\d{8}_\d{6}\.jpg$/)
    await file.saveAs(join(out, 'final.jpg'))
    assert.deepEqual([...readFileSync(join(out, 'final.jpg')).subarray(0, 3)], [0xff, 0xd8, 0xff])
    await page.getByText('사진을 저장했어요!').waitFor()
    await page.waitForTimeout(3000)
    await shot('07-done')
    await tap('처음으로')
    await page.getByText('오늘은 어떤 사진을 찍어 볼까?').waitFor()
    await tap('사진 찍기')
    await tap('다음')
    await live(page)
    assert.equal(await page.locator('ol[aria-label="6장 중 0장 찍었어요"]').count(), 1, '이전 사진이 남아 있으면 안 됨')
    assert.ok((await page.evaluate(() => window.asked)).every((c) => c.audio === false), '마이크를 요청하면 안 됨')
  },
  async '크로마키: 배경은 바뀌고 인물은 남으며 사진과 미리보기가 같다'() {
    const { page, shot, tap } = await open({ ...fast, cuts: 1, shots: 1, chroma: { on: true } })
    await tap('사진 찍기')
    await live(page)
    const spots = [[0.12, 0.5], [0.88, 0.5], [0.5, 0.92], [0.5, 0.38]]
    const raw = (await pixels(page, '[data-testid=live]', spots)).c
    assert.ok(isGreen(raw[0]) && isGreen(raw[1]) && isRed(raw[2]), JSON.stringify(raw))
    await tap('우주')
    await page.waitForTimeout(900)
    await shot('08-chroma')
    const keyed = (await pixels(page, '[data-testid=live]', spots)).c
    assert.ok(!isGreen(keyed[0]) && keyed[0][2] > keyed[0][1] && !isGreen(keyed[1]), JSON.stringify(keyed))
    assert.ok(isRed(keyed[2]) && Math.abs(keyed[3][0] - raw[3][0]) < 25, JSON.stringify(keyed))
    await tap('다음')
    await tap('다음')
    await live(page)
    await page.waitForTimeout(700)
    const preview = (await pixels(page, '[data-testid=live]', spots)).c
    await shootAll(page, 1)
    await page.getByTestId('photo').waitFor()
    const photo = (await pixels(page, '[data-testid=photo] img', spots)).c
    photo.forEach((c, i) => c.forEach((v, k) => assert.ok(Math.abs(v - preview[i][k]) < 14, `미리보기 ${preview[i]} / 사진 ${c}`)))
  },
  async '좌우 반전과 자동 연속 촬영, 일시정지, 간소화된 단계'() {
    const base = { ...fast, cuts: 2, timer: 1, mode: 'auto', gap: 0, features: { voice: false, frame: false, select: false, decorate: false } }
    const { page, shot, tap } = await open(base, { viewport: { width: 800, height: 1200 } })
    await tap('사진 찍기')
    await live(page)
    const marker = async (p) => { const { c } = await pixels(p, '[data-testid=live]', [[0.21, 0.12], [0.79, 0.12]]); return c.map((v) => v.every((n) => n > 200)) }
    assert.deepEqual(await marker(page), [false, true], '거울 보기에서는 왼쪽 표식이 오른쪽에')
    await shot('09-portrait')
    await page.getByTestId('shutter').click()
    await tap('잠깐 멈춤')
    await page.waitForTimeout(1600)
    const n = await page.locator('ol[aria-label*="찍었어요"] img').count()
    await page.waitForTimeout(1200)
    assert.equal(await page.locator('ol[aria-label*="찍었어요"] img').count(), n, '멈춘 동안에는 찍히지 않아야 함')
    await tap('다시 시작')
    await page.getByTestId('final').waitFor()
    const plain = await open({ ...base, mirror: false })
    await plain.tap('사진 찍기')
    await live(plain.page)
    assert.deepEqual(await marker(plain.page), [true, false])
  },
  async '휴대폰 리모컨과 키보드 리모컨'() {
    const { page, ctx, tap } = await open({ ...fast, timer: 3, features: { voice: false, remote: true }, room: { id: 'testroom23456789', key: 'testkey234567892' } })
    const phone = await ctx.newPage()
    await phone.setViewportSize({ width: 390, height: 780 })
    await phone.goto(`${BASE}/?remote=testroom23456789`)
    await phone.getByText('사진 찍는 화면을 기다리고 있어요').waitFor()
    await page.bringToFront()
    await tap('사진 찍기')
    await tap('다음')
    await live(page)
    await page.getByText('리모컨 연결됨').waitFor()
    await phone.locator('button[aria-label="사진 찍기"]:enabled').click()
    await phone.getByText('포즈!').waitFor()
    await page.waitForTimeout(400)
    await page.screenshot({ path: join(out, '10-countdown.png') })
    await phone.screenshot({ path: join(out, '11-remote.png') })
    await phone.getByText('5번 남았어요').waitFor()
    await page.locator('[data-testid=shutter]:enabled').waitFor()
    await page.evaluate(() => { for (let i = 0; i < 4; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: i > 0, cancelable: true })) })
    await page.locator('ol[aria-label*="2장 찍었어요"]').waitFor()
    await page.waitForTimeout(1500)
    assert.equal(await page.locator('ol[aria-label*="찍었어요"] img').count(), 2, '한 번 누르면 한 장만')
  },
  async '선생님 설정: 비밀번호, 저장 유지, 앨범, 사용자 액자, 인쇄'() {
    const { page, shot, tap, ctx } = await open({ ...fast, cuts: 1, shots: 1, features: { voice: false, print: true, decorate: false } })
    const enter = async () => {
      await page.getByRole('button', { name: /선생님 설정/ }).waitFor()
      await settle(page)
      const g = await page.getByRole('button', { name: /선생님 설정/ }).boundingBox()
      await page.mouse.move(g.x + 20, g.y + 20)
      await page.mouse.down()
      await page.waitForTimeout(1000)
      assert.equal(await page.locator('dialog').count(), 0, '3초 전에는 열리지 않아야 함')
      await page.waitForTimeout(2300)
      await page.mouse.up()
      await page.locator('dialog').waitFor()
    }
    const type = async (v) => { await page.keyboard.type(v); await tap('확인') }
    await page.getByRole('button', { name: /선생님 설정/ }).click()
    await page.getByText('3초 동안 꾹 눌러 주세요').waitFor()
    assert.equal(await page.locator('dialog').count(), 0, '짧게 누르면 안내만 보여야 함')
    await shot('12d-gear-hint')
    await enter()
    await type('2468')
    await type('2468')
    await page.getByText('선생님의 사진관').waitFor()
    assert.equal(new URL(page.url()).pathname, '/teacher')
    const card = (t) => page.getByRole('group', { name: t }).locator('output').innerText()
    assert.deepEqual([await card('타이머'), await card('찍는 횟수'), await card('고르는 사진')], ['바로', '1번', '1장'])
    await tap('고르는 사진 늘리기')
    await tap('타이머 늘리기')
    assert.deepEqual([await card('타이머'), await card('찍는 횟수'), await card('고르는 사진')], ['3초', '2번', '2장'], '고르는 사진보다 적게 찍을 수 없음')
    await tap('타이머 줄이기')
    await page.locator('.scroll').evaluate((e) => e.scrollTo(0, 0))
    await shot('12a-teacher-top')
    const size = page.viewportSize()
    await page.setViewportSize({ width: 390, height: 844 })
    assert.ok(await page.evaluate(() => { const e = document.querySelector('.scroll'); return e.scrollWidth <= e.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth }), '휴대폰 너비에서 옆으로 넘치지 않아야 함')
    await shot('12c-teacher-phone')
    await page.getByRole('button', { name: '배경', exact: true }).click({ trial: true, timeout: 3000 }) // 다른 버튼에 가려지지 않아야 함
    await page.setViewportSize(size)
    await tap('심플 블랙 지우기')
    await tap('지우기')
    await page.getByRole('switch', { name: '심플 블랙 보이기' }).waitFor({ state: 'detached' })
    await tap('바닷속 지우기')
    await tap('그대로 두기')
    await page.waitForTimeout(400)
    await shot('12-teacher')
    await tap('지운 기본 액자 되돌리기')
    await page.getByRole('switch', { name: '심플 블랙 보이기' }).waitFor()
    await tap('심플 블랙 지우기')
    await tap('지우기')
    await page.getByRole('button', { name: '사진관', exact: true }).click()
    await page.getByLabel('학급명', { exact: true }).fill('햇살반')
    await shot('12b-admin')
    await page.getByRole('button', { name: '촬영', exact: true }).click()
    await page.getByRole('radio', { name: '4컷' }).click()
    assert.equal(await page.getByRole('radio', { name: '4', exact: true }).getAttribute('aria-checked'), 'true')
    await page.getByRole('radio', { name: '1컷' }).click()
    await page.getByRole('radio', { name: '1', exact: true }).click()
    await page.getByText('총 1번 촬영하고, 그중 1장의 사진을 선택합니다.').waitFor()
    await shot('13-admin-shoot')
    // 투명한 구멍이 하나 있는 액자 올리기
    const png = Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 600, height: 900 }), x = c.getContext('2d'); x.fillStyle = '#7a4fd0'; x.fillRect(0, 0, 600, 900); x.clearRect(60, 90, 480, 540); return c.toDataURL('image/png').split(',')[1] }), 'base64')
    await page.getByRole('button', { name: '액자', exact: true }).click()
    await page.locator('input[type=file]').setInputFiles({ name: '보라 액자.png', mimeType: 'image/png', buffer: png })
    await page.locator('dialog').getByText('사진 칸 수').waitFor()
    assert.deepEqual(await page.locator('dialog input[type=number]').evaluateAll((l) => l.map((e) => +e.value)), [10, 10, 80, 60])
    await page.waitForTimeout(400)
    await shot('14-frame-editor')
    await tap('저장하기')
    await page.locator('dialog').waitFor({ state: 'detached' })
    await page.getByRole('button', { name: '배경', exact: true }).click()
    await page.locator('input[type=file]').setInputFiles({ name: '소풍.png', mimeType: 'image/png', buffer: png })
    await page.locator('input[aria-label="배경 이름"]').waitFor()
    await page.getByRole('switch', { name: '배경 합성 켜기' }).click()
    await live(page)
    await page.waitForTimeout(700)
    await shot('15-admin-bg')
    await page.getByRole('switch', { name: '배경 합성 켜기' }).click()
    await page.getByRole('button', { name: '기기 연결' }).click()
    await shot('16-admin-devices')
    await page.reload()
    await page.locator('dialog').getByText('숫자 비밀번호를 눌러 주세요.').waitFor() // 주소를 알아도 비밀번호가 필요함
    await tap('닫기')
    await tap('사진 찍기')
    assert.equal(await page.getByRole('button', { name: '심플 블랙' }).count(), 0, '지운 액자는 새로고침 뒤에도 보이지 않아야 함')
    await page.getByRole('button', { name: '보라 액자' }).click()
    await tap('다음')
    await live(page)
    await shootAll(page, 1)
    await page.getByTestId('photo').click()
    await tap('다음')
    await page.getByTestId('final').waitFor()
    const p = await pixels(page, '[data-testid=final]', [[0.04, 0.5], [0.5, 0.6]])
    assert.ok(p.c[0][2] > 180 && isRed(p.c[1]), JSON.stringify(p))
    await Promise.all([page.waitForEvent('download'), tap('사진 저장하기')])
    await tap('사진 인화하기')
    await type('1111')
    await page.getByText('비밀번호가 달라요.').waitFor()
    await type('2468')
    await tap('한 장 더하기')
    await page.waitForTimeout(500)
    await shot('17-print')
    await page.evaluate(() => { window.print = () => { window.printed = document.querySelectorAll('.print-page').length } })
    await tap('인화하기')
    await page.waitForFunction(() => window.printed === 2)
    const pdf = await page.pdf({ path: join(out, 'print.pdf'), preferCSSPageSize: true, printBackground: true })
    const text = pdf.toString('latin1')
    assert.equal((text.match(/\/Type\s*\/Page\b/g) ?? []).length, 2, '사진만 2쪽')
    const [, w, h] = text.match(/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/).map(Number)
    assert.ok(Math.abs(w - 288) < 2 && Math.abs(h - 432) < 2, `4×6인치 용지 ${w}x${h}`)
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    await tap('닫기')
    await tap('처음으로')
    await enter()
    await type('2468')
    await page.getByRole('button', { name: '앨범', exact: true }).click()
    await page.getByText(/사진 1장/).waitFor()
    await page.waitForTimeout(300)
    await shot('18-album')
    const [z] = await Promise.all([page.waitForEvent('download'), tap('1장 내려받기')])
    assert.match(z.suggestedFilename(), /\.zip$/)
    await tap('전체 지우기')
    await tap('지우기')
    await page.getByText('아직 저장한 사진이 없어요').waitFor()
    await ctx.close()
  },
  async '카메라 거부 안내와 다시 연결, 오프라인 실행'() {
    const { page, ctx, shot, tap } = await open(fast, { deny: true, offline: true })
    await tap('사진 찍기')
    await tap('다음')
    await page.getByText('카메라를 사용할 수 있게 허락해 주세요').waitFor()
    await shot('19-denied')
    await page.evaluate(() => { window.denyCamera = false })
    await ctx.grantPermissions(['camera'])
    await tap('다시 연결하기')
    await live(page)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.waitForFunction(async () => { for (const k of await caches.keys()) if ((await (await caches.open(k)).keys()).length > 100) return true; return false })
    await ctx.setOffline(true)
    await page.reload()
    await tap('사진 찍기')
    await tap('다음')
    await page.getByRole('button', { name: '다시 연결하기' }).waitFor()
    await page.evaluate(() => { window.denyCamera = false })
    await tap('다시 연결하기')
    await live(page)
    await shootAll(page, 1)
  },
}
Object.assign(tests, {
  async '자리를 비우면 사진을 지우고 처음으로 돌아간다'() {
    const { page, tap } = await open({ ...fast, idleMinutes: 2 })
    await tap('사진 찍기')
    await tap('다음')
    await live(page)
    await shootAll(page, 1)
    await page.locator('[data-testid=shutter]:enabled').waitFor()
    await page.clock.install()
    await page.getByRole('button', { name: '이전 화면' }).click()
    await tap('아니야')
    await page.clock.fastForward(121_000)
    await page.getByText('아직 사진관에 있어요?').waitFor()
    await page.clock.fastForward(21_000)
    await page.getByText('오늘은 어떤 사진을 찍어 볼까?').waitFor()
    assert.equal(await page.locator('img[src^="blob:"]').count(), 0)
  },
  async '휴대폰 가로·세로 화면에서 넘치지 않는다'() {
    await Promise.all([['v', 390, 780], ['h', 800, 380]].map(async ([k, width, height]) => {
      const { page, shot, tap } = await open({ ...fast, fourLayout: 'strip', shots: 4 }, { viewport: { width, height } })
      const fits = async (n) => {
        await page.waitForTimeout(500)
        await shot(`2${k}-${n}`)
        const over = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => !b.closest('.scroll') && b.offsetParent).map((b) => [b.ariaLabel || b.innerText, b.getBoundingClientRect()]).filter(([, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([t]) => t))
        assert.deepEqual(over, [], `${width}x${height} ${n}`)
      }
      await fits('1home')
      await tap('사진 찍기')
      await fits('2frame')
      await tap('다음')
      await live(page)
      await fits('3capture')
      await shootAll(page, 4)
      await page.getByTestId('photo').first().waitFor()
      await fits('4select')
      for (let i = 0; i < 4; i++) await page.getByTestId('photo').nth(i).click()
      await tap('다음')
      await fits('5decorate')
      const tray = await page.getByRole('button', { name: 'heart 스티커' }).boundingBox()
      const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.dataset.testid, [tray.x + tray.width / 2, tray.y + tray.height / 2])
      assert.equal(hit, 'sticker', '스티커가 바로 보여야 함')
      await page.getByRole('button', { name: 'heart 스티커' }).click()
      await fits('5sticker')
      await page.getByRole('tab', { name: '그리기' }).click()
      await fits('5draw')
      await tap('완성하기')
      await page.getByTestId('final').waitFor()
      await page.waitForTimeout(2800)
      await fits('6done')
    }))
  },
})
const only = process.env.E2E_ONLY
let failed = 0
await Promise.all(Object.entries(tests).filter(([n]) => !only || n.includes(only)).map(async ([name, run]) => {
  const t = Date.now()
  try { await Promise.race([run(), new Promise((_, no) => setTimeout(() => no(new Error('90초 초과')), 90_000).unref())]); console.log(`✔ ${name} (${((Date.now() - t) / 1000).toFixed(1)}초)`) } catch (e) { failed++; console.log(`✘ ${name}\n${e.stack?.split('\n').slice(0, 12).join('\n')}`) }
}))
if (errors.length) { failed++; console.log('브라우저 오류:', [...new Set(errors)]) }
await browser.close()
server.kill()
console.log(`화면 캡처: ${out}`)
process.exit(failed ? 1 : 0)

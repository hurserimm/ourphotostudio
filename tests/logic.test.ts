import assert from 'node:assert/strict'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { WebSocket } from 'ws'
import { createRelay } from '../server/relay.ts'
import { findHoles } from '../src/lib/holes.ts'
import { coverRect, getLayout, printLayout } from '../src/lib/layout.ts'
import { DEFAULTS, mergeList, neighbor, normalize, shotsToTake, stepsFor, summary } from '../src/lib/settings.ts'

test('기본 설정은 요구사항과 같다', () => {
  const s = normalize(null)
  assert.deepEqual([s.studioName, s.cuts, s.shots, s.timer, s.mode, s.reviewSec, s.mirror], ['우리반 사진관', 4, 6, 5, 'manual', 2, true])
  assert.equal(s.chroma.on, false)
  assert.deepEqual([s.features.print, s.features.remote, s.features.save, s.features.retake], [false, false, true, true])
  assert.equal(summary(s), '총 6번 촬영하고, 그중 4장의 사진을 선택합니다.')
})
test('촬영 횟수는 컷 수보다 적을 수 없고 잘못된 값은 바로잡는다', () => {
  assert.equal(normalize({ cuts: 4, shots: 2 }).shots, 4)
  assert.equal(normalize({ cuts: 1, shots: 1 }).shots, 1)
  assert.equal(normalize({ shots: 99, timer: 'x', cuts: 3 }).shots, 8)
  assert.equal(normalize({ timer: 'x' }).timer, 5)
  assert.equal(normalize({ features: { print: true } }).features.print, true)
  assert.equal(normalize({ features: { print: true } }).features.save, true)
  assert.deepEqual(normalize({ pin: { salt: 'a', hash: 'b' } }).pin, { salt: 'a', hash: 'b' })
})
test('꺼 둔 기능의 화면은 건너뛴다', () => {
  assert.deepEqual(stepsFor(DEFAULTS), ['home', 'frame', 'capture', 'select', 'decorate', 'done'])
  const s = normalize({ chroma: { on: true }, features: { frame: false, select: false, decorate: false } })
  assert.deepEqual(stepsFor(s), ['home', 'background', 'capture', 'done'])
  assert.equal(neighbor(s, 'capture', 1), 'done')
  assert.equal(neighbor(s, 'capture', -1), 'background')
  assert.equal(shotsToTake(s), 4)
})
test('목록 순서를 지키면서 새 항목을 뒤에 붙인다', () => {
  assert.deepEqual(mergeList([{ id: 'b', on: false }, { id: 'gone', on: true }], ['a', 'b', 'c']), [{ id: 'b', on: false }, { id: 'a', on: true }, { id: 'c', on: true }])
})
test('사진 칸은 액자 안에 있고 서로 겹치지 않는다', () => {
  for (const [cuts, four] of [[1, 'grid'], [2, 'grid'], [4, 'grid'], [4, 'strip']] as const) {
    const l = getLayout(cuts, four)
    assert.equal(l.slots.length, cuts)
    l.slots.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= l.w && a.y + a.h <= l.footer.y + 1)
      l.slots.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y))
    })
  }
  assert.equal(getLayout(4, 'grid').w / getLayout(4, 'grid').h, 2 / 3)
})
test('자르기는 비율을 유지한다', () => {
  const r = coverRect(1920, 1080, 0.75)
  assert.ok(Math.abs(r.w / r.h - 0.75) < 1e-9 && r.h === 1080 && r.x === (1920 - 810) / 2)
})
test('인쇄 배치: 용지를 벗어나지 않고 비율과 장수가 맞는다', () => {
  for (const paper of ['4x6', 'a4'] as const) for (const orientation of ['portrait', 'landscape'] as const) for (const size of ['fill', 'l', 'm', 's'] as const)
    for (const twoUp of [true, false]) for (const aspect of [2 / 3, 1 / 3]) for (const copies of [1, 3]) {
      const l = printLayout({ ...DEFAULTS.print, paper, orientation, size, twoUp }, aspect, copies)
      assert.equal(l.pages.flat().length, copies)
      for (const c of l.pages.flat()) {
        assert.ok(c.x >= -1e-6 && c.y >= -1e-6 && c.x + c.w <= l.W + 1e-6 && c.y + c.h <= l.H + 1e-6)
        assert.ok(Math.abs(c.w / c.h - aspect) < 1e-9)
      }
      if (l.pages[0].length === 2) { const [a, b] = l.pages[0]; assert.ok(a.x + a.w <= b.x || a.y + a.h <= b.y) }
    }
})
test('PNG 액자의 투명한 칸을 찾는다', () => {
  const w = 60, h = 90, d = new Uint8Array(w * h * 4).fill(255)
  for (const [x0, y0] of [[34, 6], [6, 6], [6, 46], [34, 46]]) for (let y = y0; y < y0 + 30; y++) for (let x = x0; x < x0 + 20; x++) d[(y * w + x) * 4 + 3] = 0
  const holes = findHoles(d, w, h)
  assert.deepEqual(holes.map((r) => [Math.round(r.x * w), Math.round(r.y * h)]), [[6, 6], [34, 6], [6, 46], [34, 46]])
})

test('원격 셔터는 명령과 상태만 전달한다', async () => {
  const relay = createRelay(), server = http.createServer()
  server.on('upgrade', relay.upgrade)
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const base = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`
  const join = (q: string) => {
    const ws = new WebSocket(`${base}?${q}`), got: Record<string, unknown>[] = []
    ws.on('message', (d) => got.push(JSON.parse(String(d))))
    const until = async (f: (m: Record<string, unknown>) => boolean) => {
      for (let i = 0; i < 200; i++) { const m = got.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 10)) }
      throw new Error(`받지 못함: ${JSON.stringify(got)}`)
    }
    return { ws, got, until, closed: new Promise<number>((r) => ws.on('close', r)) }
  }
  const room = 'abcdefgh23456789'
  const host = join(`role=host&room=${room}&key=hostkey2345678`)
  await host.until((m) => m.type === 'presence')
  const phone = join(`role=remote&room=${room}`)
  await host.until((m) => m.remotes === 1)
  phone.ws.send(JSON.stringify({ type: 'command', command: 'format-disk' }))
  phone.ws.send(JSON.stringify({ type: 'command', command: 'shutter', extra: 'x' }))
  assert.deepEqual(await host.until((m) => m.type === 'command'), { type: 'command', command: 'shutter' })
  host.ws.send(JSON.stringify({ type: 'state', state: { phase: 'count', count: 3, timer: 5, taken: 1, total: 6, paused: false, ready: true, photo: 'data:image/jpeg;base64,AAAA' } }))
  assert.deepEqual((await phone.until((m) => m.type === 'state')).state, { phase: 'count', count: 3, timer: 5, taken: 1, total: 6, paused: false, ready: true })
  assert.equal(await join(`role=host&room=${room}&key=someoneelse2345`).closed, 4003) // 다른 기기가 방을 가로챌 수 없음
  phone.ws.send('x'.repeat(5000))
  assert.equal(await phone.closed, 1009) // 큰 데이터(사진 등)는 거부
  host.ws.close()
  await host.closed
  relay.close()
  server.close()
})

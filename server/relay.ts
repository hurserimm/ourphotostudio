import type { IncomingMessage, Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'

/**
 * 원격 셔터 중계. 정해진 명령과 상태 숫자만 골라 전달하므로
 * 사진이나 영상은 이 서버를 지나갈 수 없습니다. 아무것도 저장하지 않습니다.
 */
type Room = { key: string; host: WebSocket | null; remotes: Set<WebSocket>; state: string | null }
const COMMANDS = ['shutter', 'pause', 'resume']
const PHASES = ['away', 'idle', 'count', 'snap', 'review', 'gap']
const MAX_ROOMS = 1000
const MAX_REMOTES = 8
const ID = /^[a-z0-9]{12,32}$/

function cleanState(raw: unknown) {
  const s = (raw ?? {}) as Record<string, unknown>
  if (!PHASES.includes(s.phase as string)) return null
  const n = (v: unknown) => (Number.isFinite(v) ? Math.max(0, Math.min(99, Math.round(v as number))) : 0)
  return { phase: s.phase, count: n(s.count), timer: n(s.timer), taken: n(s.taken), total: n(s.total), paused: s.paused === true, ready: s.ready === true }
}

export function createRelay() {
  const rooms = new Map<string, Room>()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  const alive = new WeakSet<WebSocket>()
  const tell = (ws: WebSocket | null, text: string) => { if (ws?.readyState === WebSocket.OPEN) ws.send(text) }
  const presence = (r: Room) => {
    const text = JSON.stringify({ type: 'presence', host: !!r.host, remotes: r.remotes.size })
    tell(r.host, text)
    r.remotes.forEach((w) => tell(w, text))
  }
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) { ws.terminate(); continue }
      alive.delete(ws)
      ws.ping()
    }
  }, 15_000)
  beat.unref()

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const q = new URL(req.url ?? '/', 'http://x').searchParams
    const id = q.get('room') ?? '', key = q.get('key') ?? '', isHost = q.get('role') === 'host'
    if (!ID.test(id) || (isHost && !ID.test(key))) return ws.close(4000, 'bad room')
    let room = rooms.get(id)
    if (!room) {
      if (rooms.size >= MAX_ROOMS) return ws.close(4001, 'busy')
      rooms.set(id, (room = { key: '', host: null, remotes: new Set(), state: null }))
    }
    const r = room
    if (isHost) {
      if (r.key && r.key !== key) return ws.close(4003, 'not yours')
      r.key = key
      const old = r.host
      r.host = ws
      old?.close(4004, 'replaced')
    } else {
      if (r.remotes.size >= MAX_REMOTES) return ws.close(4001, 'busy')
      r.remotes.add(ws)
      if (r.state) tell(ws, r.state)
    }
    alive.add(ws)
    ws.on('pong', () => alive.add(ws))
    ws.on('error', () => {})
    presence(r)

    let quota = 40
    const refill = setInterval(() => { quota = 40 }, 1000)
    ws.on('message', (data) => {
      if (quota-- <= 0) return
      let m: { type?: string; command?: string; state?: unknown }
      try { m = JSON.parse(String(data)) ?? {} } catch { return }
      if (isHost && m.type === 'state') {
        const state = cleanState(m.state)
        if (!state) return
        r.state = JSON.stringify({ type: 'state', state })
        r.remotes.forEach((w) => tell(w, r.state!))
      } else if (!isHost && m.type === 'command' && COMMANDS.includes(m.command ?? '')) {
        tell(r.host, JSON.stringify({ type: 'command', command: m.command }))
      }
    })
    ws.on('close', () => {
      clearInterval(refill)
      if (isHost) { if (r.host === ws) { r.host = null; r.state = null } } else r.remotes.delete(ws)
      if (!r.host && r.remotes.size === 0) { if (rooms.get(id) === r) rooms.delete(id) } else presence(r)
    })
  })

  const upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (new URL(req.url ?? '/', 'http://x').pathname !== '/ws') return false
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
    return true
  }
  return { upgrade, close: () => { clearInterval(beat); wss.clients.forEach((c) => c.terminate()); wss.close() } }
}

export const lanAddresses = () =>
  Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => a!.address)

const isLocal = (host = '') => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(host)
/** 같은 와이파이의 휴대폰이 접속할 주소를 알려 줍니다(교실 안 서버일 때만). */
export function infoResponse(req: IncomingMessage, server: Server) {
  const at = server.address()
  const reachable = at && typeof at === 'object' && !/^(127\.|::1$)/.test(at.address)
  return JSON.stringify({ relay: true, port: at && typeof at === 'object' ? at.port : 0, addresses: reachable && isLocal(req.headers.host) ? lanAddresses() : [] })
}

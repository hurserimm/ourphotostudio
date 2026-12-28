import { createStore } from './store.ts'

/** 서버로는 아래의 짧은 상태와 명령만 오갑니다. 사진·영상은 보내지 않습니다. */
export type HostState = {
  phase: 'away' | 'idle' | 'count' | 'snap' | 'review' | 'gap'
  count: number
  timer: number
  taken: number
  total: number
  paused: boolean
  ready: boolean
}
export type Command = 'shutter' | 'pause' | 'resume'
export const AWAY: HostState = { phase: 'away', count: 0, timer: 0, taken: 0, total: 0, paused: false, ready: false }

type Link = { status: 'off' | 'connecting' | 'online'; remotes: number; hostOnline: boolean; state: HostState }
export const link = createStore<Link>({ status: 'off', remotes: 0, hostOnline: false, state: AWAY })

let ws: WebSocket | null = null
let retry: ReturnType<typeof setTimeout> | undefined
let last: HostState = AWAY
const listeners = new Set<(c: Command) => void>()

export function connect(role: 'host' | 'remote', room: string, key = '') {
  let stopped = false, wait = 1000
  const open = () => {
    link.set({ status: 'connecting' })
    const q = new URLSearchParams({ role, room, ...(key && { key }) })
    const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${q}`)
    ws = sock
    sock.onopen = () => {
      wait = 1000
      link.set({ status: 'online' })
      if (role === 'host') publish(last)
    }
    sock.onmessage = (e) => {
      const m = JSON.parse(e.data as string)
      if (m.type === 'presence') link.set({ remotes: m.remotes, hostOnline: m.host })
      else if (m.type === 'state') link.set({ state: m.state })
      else if (m.type === 'command') listeners.forEach((f) => f(m.command))
    }
    sock.onclose = () => {
      if (stopped) return
      link.set({ status: 'connecting', remotes: 0, hostOnline: false })
      retry = setTimeout(open, wait)
      wait = Math.min(wait * 1.6, 15_000)
    }
  }
  open()
  return () => {
    stopped = true
    clearTimeout(retry)
    ws?.close()
    ws = null
    link.set({ status: 'off', remotes: 0, hostOnline: false, state: AWAY })
  }
}
const send = (v: unknown) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(v)) }
export function publish(state: HostState) { last = state; send({ type: 'state', state }) }
export const command = (c: Command) => send({ type: 'command', command: c })
export function onCommand(f: (c: Command) => void) {
  listeners.add(f)
  return () => { listeners.delete(f) }
}

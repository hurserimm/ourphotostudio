import { useEffect } from 'react'
import { settingsStore, updateSettings } from './db.ts'
import { createStore } from './store.ts'

type CameraState = {
  status: 'off' | 'starting' | 'live' | 'error'
  message: string
  stream: MediaStream | null
  back: boolean
  label: string
  size: string
  devices: MediaDeviceInfo[]
}
export const camera = createStore<CameraState>({ status: 'off', message: '', stream: null, back: false, label: '', size: '', devices: [] })

function explain(e: unknown) {
  const name = (e as DOMException)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return '카메라를 사용할 수 있게 허락해 주세요. 주소창의 카메라 표시를 눌러 "허용"으로 바꾼 뒤 다시 연결해 주세요.'
  if (name === 'NotFoundError') return '카메라를 찾을 수 없어요. 카메라가 잘 꽂혀 있는지 확인해 주세요.'
  if (name === 'NotReadableError' || name === 'AbortError') return '다른 프로그램이 카메라를 쓰고 있어요. 그 프로그램을 끄고 다시 연결해 주세요.'
  return '카메라를 켜지 못했어요. 연결을 확인하고 다시 시도해 주세요.'
}
export const refreshDevices = async () => {
  const all = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) ?? []
  camera.set({ devices: all.filter((d) => d.kind === 'videoinput') })
}

let users = 0
let turn = 0
let offTimer: ReturnType<typeof setTimeout> | undefined

function stop() {
  turn++
  camera.get().stream?.getTracks().forEach((t) => { t.onended = null; t.stop() })
  camera.set({ status: 'off', stream: null, label: '', size: '' })
}

async function openStream() {
  const { deviceId, facing, resolution } = settingsStore.get().camera
  const size = { width: { ideal: Math.round((resolution * 16) / 9) }, height: { ideal: resolution } }
  const byFacing = () => navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, ...size } })
  if (!deviceId) return byFacing()
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: { exact: deviceId }, ...size } })
  } catch (e) {
    // 골라 둔 카메라가 빠졌으면 쓸 수 있는 다른 카메라로 연결
    if (['OverconstrainedError', 'NotFoundError'].includes((e as DOMException).name)) return byFacing()
    throw e
  }
}

export async function startCamera() {
  stop()
  const mine = ++turn
  if (!navigator.mediaDevices?.getUserMedia) {
    camera.set({ status: 'error', message: '이 주소에서는 카메라를 쓸 수 없어요. https:// 로 시작하는 주소로 접속해 주세요.' })
    return
  }
  camera.set({ status: 'starting', message: '' })
  try {
    const stream = await openStream()
    if (mine !== turn) return stream.getTracks().forEach((t) => t.stop())
    const track = stream.getVideoTracks()[0]
    const info = track.getSettings()
    track.onended = () => { stop(); camera.set({ status: 'error', message: '카메라 연결이 끊어졌어요. 선을 확인하고 다시 연결해 주세요.' }) }
    camera.set({
      status: 'live', stream, label: track.label, size: `${info.width}×${info.height}`,
      back: info.facingMode === 'environment' || /back|rear|후면/i.test(track.label),
    })
    void refreshDevices()
  } catch (e) {
    if (mine === turn) camera.set({ status: 'error', message: explain(e) })
  }
}

/** 이 훅을 쓰는 화면이 있을 때만 카메라가 켜지고, 모두 사라지면 꺼집니다. */
export function useCamera() {
  useEffect(() => {
    clearTimeout(offTimer)
    if (users++ === 0 && camera.get().status !== 'live') void startCamera()
    return () => { if (--users === 0) offTimer = setTimeout(stop, 250) }
  }, [])
  return camera.use()
}

export function chooseCamera(patch: Partial<ReturnType<typeof settingsStore.get>['camera']>) {
  updateSettings((s) => ({ camera: { ...s.camera, ...patch } }))
  if (users > 0) void startCamera()
}
export function switchCamera() {
  const { stream, devices, back } = camera.get()
  const now = stream?.getVideoTracks()[0]?.getSettings()
  if (now?.facingMode) return chooseCamera({ deviceId: '', facing: back ? 'user' : 'environment' })
  const i = devices.findIndex((d) => d.deviceId === now?.deviceId)
  if (devices.length > 1) chooseCamera({ deviceId: devices[(i + 1) % devices.length].deviceId })
}
navigator.mediaDevices?.addEventListener?.('devicechange', () => {
  void refreshDevices()
  if (users > 0 && camera.get().status === 'error') void startCamera()
})

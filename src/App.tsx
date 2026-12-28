import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Admin } from './admin/Admin.tsx'
import { library, settingsStore, updateSettings } from './lib/db.ts'
import { connect } from './lib/remote.ts'
import { goHome, session } from './lib/session.ts'
import { hush } from './lib/sound.ts'
import { randomId } from './lib/util.ts'
import { CaptureScreen } from './screens/Capture.tsx'
import { BackgroundScreen, FrameScreen } from './screens/Choose.tsx'
import { DecorateScreen } from './screens/Decorate.tsx'
import { DoneScreen } from './screens/Done.tsx'
import { Home } from './screens/Home.tsx'
import { SelectScreen } from './screens/Select.tsx'
import { Confirm, Pic } from './ui/kit.tsx'
import { clearPrint } from './ui/PrintDialog.tsx'

const SCREENS = { background: BackgroundScreen, frame: FrameScreen, capture: CaptureScreen, select: SelectScreen, decorate: DecorateScreen, done: DoneScreen }
const LAST_CALL = 20_000

/** 놀이 중 자리를 비우면 다음 친구에게 사진이 보이지 않도록 처음으로 돌아갑니다. */
function useIdleReset(active: boolean, minutes: number) {
  const [asking, setAsking] = useState(false)
  const activity = session.use()
  useEffect(() => {
    if (!active || !minutes) return
    let t: ReturnType<typeof setTimeout>
    const arm = () => { clearTimeout(t); t = setTimeout(() => setAsking(true), minutes * 60_000) }
    arm()
    for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, arm)
    return () => { clearTimeout(t); for (const e of ['pointerdown', 'keydown']) window.removeEventListener(e, arm) }
  }, [active, minutes, activity])
  useEffect(() => {
    if (!asking) return
    const t = setTimeout(() => { setAsking(false); clearPrint(); goHome() }, LAST_CALL)
    return () => clearTimeout(t)
  }, [asking])
  return [asking, () => setAsking(false)] as const
}

export function App() {
  const s = settingsStore.use(), lib = library.use(), { step } = session.use()
  const [admin, setAdmin] = useState(false)
  const { needRefresh: [stale], updateServiceWorker } = useRegisterSW()
  const playing = step !== 'home'
  const [asking, stay] = useIdleReset(playing, s.idleMinutes)
  const remote = lib.ready && s.features.remote, { id, key } = s.room

  useEffect(() => { if (stale && !playing && !admin) void updateServiceWorker(true) }, [stale, playing, admin, updateServiceWorker])
  useEffect(() => { if (lib.ready && !id) updateSettings({ room: { id: randomId(16), key: randomId(24) } }) }, [lib.ready, id])
  useEffect(() => (remote && id ? connect('host', id, key) : undefined), [remote, id, key])
  useEffect(() => { document.title = s.studioName }, [s.studioName])
  useEffect(() => hush, [step])
  useEffect(() => {
    if (!playing || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined, gone = false
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { if (gone) void l.release(); else lock = l }, () => {}) }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release() }
  }, [playing])

  if (!lib.ready) return <main className="screen felt items-center justify-center"><Pic name="camera" className="animate-bob size-40" /></main>
  if (admin) return <Admin onClose={() => setAdmin(false)} />
  if (step === 'home') return <Home onAdmin={() => setAdmin(true)} />
  const Now = SCREENS[step]
  return <><Now />{asking && <Confirm pic="wink" text="아직 사진관에 있어요?" yes="응, 있어!" no="처음으로" onYes={stay} onNo={() => { stay(); clearPrint(); goHome() }} />}</>
}

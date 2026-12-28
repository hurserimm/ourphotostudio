import { useCallback, useEffect, useRef, useState } from 'react'
import { camera, switchCamera } from '../lib/camera.ts'
import { useBackgrounds } from '../lib/catalog.ts'
import { settingsStore } from '../lib/db.ts'
import { AWAY, link, onCommand, publish, type HostState } from '../lib/remote.ts'
import { clearShots, currentFrame, go, session, type Shot } from '../lib/session.ts'
import { shotsToTake } from '../lib/settings.ts'
import { hush, sfx, speak } from '../lib/sound.ts'
import { art, forgetImage } from '../lib/util.ts'
import { Button, Checked, Confirm, Icon, Pic, Round, Screen, cardClass } from '../ui/kit.tsx'
import { LiveView, type LiveHandle } from '../ui/LiveView.tsx'

type Phase = Exclude<HostState['phase'], 'away'>
const SHUTTER_KEYS = ['Enter', ' ', 'AudioVolumeUp', 'VolumeUp']
export const isShutterKey = (e: KeyboardEvent) => SHUTTER_KEYS.includes(e.key) || e.code === 'NumpadEnter'

export function CaptureScreen() {
  const s = settingsStore.use(), cam = camera.use(), remote = link.use()
  const { shots, retake, bgId } = session.use()
  const bgUrl = useBackgrounds().find((b) => b.id === bgId)?.url ?? ''
  const [slot] = useState(() => currentFrame().layout.slots[0])
  const live = useRef<LiveHandle>(null)
  const [{ phase, n }, setPhase] = useState<{ phase: Phase; n: number }>({ phase: 'idle', n: 0 })
  const [paused, setPaused] = useState(false)
  const [review, setReview] = useState<Shot | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [problem, setProblem] = useState('')
  const busy = useRef(false)
  const total = retake ? 1 : shotsToTake(s)
  const taken = retake ? (review ? 1 : 0) : shots.length
  const ready = cam.status === 'live'
  const left = Math.max(0, total - taken)
  const held = paused || leaving || !ready

  const press = useCallback(() => {
    if (phase !== 'idle' || held || left === 0) return
    hush()
    setProblem('')
    setPhase({ phase: s.timer ? 'count' : 'snap', n: s.timer })
  }, [phase, held, left, s.timer])

  const snap = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      const shot = await live.current!.capture()
      sfx.shutter()
      setReview(shot)
      if (!retake) session.set((v) => ({ shots: [...v.shots, shot] }))
      setPhase({ phase: 'review', n: 0 })
    } catch (e) {
      setProblem((e as Error).message)
      setPhase({ phase: 'idle', n: 0 })
    } finally { busy.current = false }
  }, [retake])

  useEffect(() => {
    if (phase === 'snap') { void snap(); return }
    if (held || phase === 'idle') return
    if (phase === 'count') sfx.tick()
    const wait = phase === 'count' ? 1000 : phase === 'gap' ? s.gap * 1000 : s.reviewSec * 1000
    const t = setTimeout(() => {
      if (phase === 'count') setPhase(n > 1 ? { phase, n: n - 1 } : { phase: 'snap', n: 0 })
      else if (phase === 'gap') setPhase({ phase: s.timer ? 'count' : 'snap', n: s.timer })
      else if (left === 0) {
        if (retake && review) session.set({ step: 'select', shots: [...session.get().shots, review] })
        else go(1)
      } else {
        setReview(null)
        setPhase({ phase: s.mode === 'auto' && !retake ? 'gap' : 'idle', n: 0 })
      }
    }, wait)
    return () => clearTimeout(t)
  }, [phase, n, held, left, retake, review, snap, s.gap, s.reviewSec, s.timer, s.mode])

  // 휴대폰 리모컨에 현재 상태 알리기
  useEffect(() => { publish({ phase, count: n, timer: s.timer, taken, total, paused, ready }) }, [phase, n, s.timer, taken, total, paused, ready])
  useEffect(() => () => publish(AWAY), [])
  useEffect(() => onCommand((c) => (c === 'shutter' ? press() : setPaused(c === 'pause'))), [press])

  // 블루투스 리모컨·키보드. 눌린 채 반복되는 입력은 무시해 중복 촬영을 막습니다.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (leaving || !isShutterKey(e)) return
      e.preventDefault()
      if (!e.repeat) press()
    }
    const up = (e: KeyboardEvent) => { if (!leaving && isShutterKey(e)) e.preventDefault() }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true) }
  }, [press, leaving])

  const back = () => {
    if (!retake && shots.length) return setLeaving(true)
    if (retake) {
      if (review) forgetImage(review.url)
      session.set({ step: 'select', retake: null })
    } else go(-1)
  }
  const nth = Math.min(total, taken + (phase === 'review' ? 0 : 1))
  const message = retake ? '예쁘게 다시 찍어 보자!' : `총 ${total}번 중 ${nth}번째 사진이에요!`
  useEffect(() => { if (phase === 'idle' && taken > 0 && left > 0) speak(message) }, [phase, taken, left, message])
  const canPause = phase !== 'idle' || paused

  return (
    <Screen step="capture" title={paused ? '잠깐 쉬고 있어요' : '준비됐나요? 찰칵!'} say="준비됐나요? 커다란 단추를 눌러 줘!">
      <div className="flex h-full flex-col gap-2 px-3 pb-4">
        <div className="relative min-h-0 flex-1">
          <LiveView ref={live} aspect={slot.w / slot.h} bgUrl={bgUrl} />
          <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
            {phase === 'count' && ready && (
              <div className="flex flex-col items-center gap-3" role="timer">
                <span key={n} className="animate-beat text-[min(46dvh,46vw)] leading-[0.9] text-white [-webkit-text-stroke:5px_#393733] [paint-order:stroke_fill]">{n}</span>
                <span className="flex max-w-[80vw] flex-wrap justify-center gap-2 bg-white/85 px-4 py-2">{Array.from({ length: s.timer }, (_, i) => <Icon key={i} name={i < n ? 'star' : 'starline'} className={`size-9 transition-transform duration-300 ${i < n ? '' : 'scale-50 opacity-50'}`} />)}</span>
              </div>
            )}
            {phase === 'review' && review && (
              <div className="absolute inset-0 grid place-items-center bg-white/90 p-4">
                <div className="sketch animate-pop relative max-h-full -rotate-2 bg-white p-2 pb-8"><img src={review.url} alt="방금 찍은 사진" className="max-h-[52dvh] max-w-[80vw] object-contain" /><Pic name="tape" className="absolute -top-14 left-1/2 w-32 -translate-x-1/2" /></div>
              </div>
            )}
            {phase === 'review' && s.flash && <><div className="animate-flash absolute inset-0 bg-white" /><img src={art('iris')} alt="" className="animate-iris absolute size-[150vmax] max-w-none" /></>}
            {paused && <Pic name="moon" className="size-48" />}
          </div>
          <div className="absolute top-2 left-2 flex flex-col gap-2 bg-white/85">
            <Round icon="prev" label="이전 화면" onClick={back} disabled={phase === 'snap'} />
            {cam.devices.length > 1 && phase === 'idle' && <Round icon="turn" label="카메라 바꾸기" onClick={switchCamera} />}
          </div>
          <div className="absolute top-3 right-3 flex flex-col items-end gap-3">
            <p className="bg-white/90 px-3 py-1 text-2xl" aria-live="polite">{message}</p>
            {s.features.remote && remote.remotes > 0 && <p className="flex items-center gap-1 bg-white/90 px-3 py-1 text-lg"><Pic name="phone" className="size-7" />리모컨 연결됨</p>}
          </div>
          {problem && <p role="alert" className="absolute inset-x-6 bottom-4 bg-white p-3 text-center text-xl text-danger">{problem}</p>}
        </div>
        <div className="flex h-[clamp(76px,15dvh,132px)] shrink-0 items-center gap-3">
          <ol className="grid h-full min-w-0 flex-1 auto-cols-fr grid-flow-col items-center gap-2 max-sm:grid-flow-row max-sm:grid-cols-4" aria-label={`${total}장 중 ${taken}장 찍었어요`}>
            {Array.from({ length: total }, (_, i) => {
              const shot = retake ? (i === 0 ? review : null) : shots[i]
              return (
                <li key={i} className={`relative grid h-full max-h-28 min-h-0 place-items-center odd:-rotate-1 even:rotate-1 ${i === taken && !shot ? 'picked' : 'sketch'}`}>
                  {shot ? <img src={shot.url} alt="" className="animate-pop absolute inset-0 size-full object-cover" /> : <span className="text-2xl text-soft">{i + 1}</span>}
                </li>
              )
            })}
          </ol>
          <button type="button" data-testid="shutter" onClick={press} disabled={phase !== 'idle' || held || left === 0} aria-label="사진 찍기" className="draw grid h-full shrink-0 place-items-center px-8 max-sm:px-2"><Pic name="camera" className="h-[clamp(72px,15dvh,130px)] w-auto" /></button>
          <Round icon={paused ? 'play' : 'pause'} label={paused ? '다시 시작' : '잠깐 멈춤'} className="size-16" disabled={!canPause} onClick={() => setPaused(!paused)} />
        </div>
      </div>
      {leaving && <Confirm pic="photo" text="뒤로 가면 찍은 사진이 사라져요. 뒤로 갈까?" yes="뒤로 가기" onNo={() => setLeaving(false)} onYes={() => { clearShots(); go(-1) }} />}
    </Screen>
  )
}

/** 다시 찍은 사진과 원래 사진 비교 */
export function CompareScreen({ oldShot, newShot }: { oldShot: Shot; newShot: Shot }) {
  const [pick, setPick] = useState(newShot.id)
  const done = () => {
    const [keep, drop] = pick === newShot.id ? [newShot, oldShot] : [oldShot, newShot]
    session.set((v) => ({
      shots: v.shots.filter((x) => x !== newShot).map((x) => (x.id === oldShot.id ? keep : x)),
      picks: v.picks.map((id) => (id === oldShot.id ? keep.id : id)),
      retake: null,
    }))
    forgetImage(drop.url)
  }
  return (
    <Screen step="select" title="어떤 사진이 더 좋아?" footer={<><span /><Button pic="heartphoto" onClick={done}>이걸로 할래</Button></>}>
      <div className="grid h-full grid-cols-2 gap-6 p-6">
        {[oldShot, newShot].map((x, i) => (
          <button key={x.id} type="button" aria-pressed={pick === x.id} className={`relative flex min-h-0 flex-col items-center gap-2 ${cardClass(pick === x.id)}`} onClick={() => { sfx.pop(); setPick(x.id) }}>
            {pick === x.id && <Checked />}
            <img src={x.url} alt="" className="min-h-0 flex-1 object-contain" />
            <span className="text-2xl">{i ? '새로 찍은 사진' : '아까 찍은 사진'}</span>
          </button>
        ))}
      </div>
    </Screen>
  )
}

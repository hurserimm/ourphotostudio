import { useEffect, useRef, useState } from 'react'
import { library, settingsStore } from '../lib/db.ts'
import { startSession } from '../lib/session.ts'
import { sfx, speak } from '../lib/sound.ts'
import { toggleFullscreen } from '../lib/util.ts'
import { Doodles, Icon, Pic, Round, type Doodle } from '../ui/kit.tsx'
import { PinDialog } from '../ui/PinDialog.tsx'

const HOLD = 3000
function Gear({ onOpen }: { onOpen: () => void }) {
  const [holding, setHolding] = useState(false)
  const [hint, setHint] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = () => { setHint(false); setHolding(true); clearTimeout(timer.current); timer.current = setTimeout(() => { timer.current = undefined; setHolding(false); onOpen() }, HOLD) }
  /** 3초를 채우지 못하고 손을 떼면 방법을 알려 줍니다. */
  const stop = () => { if (timer.current) setHint(true); setHolding(false); clearTimeout(timer.current); timer.current = undefined }
  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => setHint(false), 3500)
    return () => clearTimeout(t)
  }, [hint])
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <button type="button" aria-label="선생님 설정 (3초 동안 길게 누르기)" onContextMenu={(e) => e.preventDefault()}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) start() }} onKeyUp={stop} onBlur={stop}
      className="relative flex touch-none flex-col items-center p-2 text-lg text-soft">
      <Icon name="gear" className={`size-14 transition-[rotate] ease-linear tiny:size-11 ${holding ? 'rotate-180 duration-3000' : 'duration-300'}`} />
      선생님
      <span role="status" className={`absolute top-full right-0 whitespace-nowrap text-ink ${holding || hint ? 'animate-pop ruled bg-white/85 px-2 pb-3 text-xl' : ''}`}>{holding ? '계속 꾹 누르고 있어요' : hint ? '3초 동안 꾹 눌러 주세요' : ''}</span>
    </button>
  )
}
const DOODLES: Doodle[] = [
  ['moon', 12, 21, 118, -6], ['starline', 22, 12, 34, 8], ['starline', 7, 36, 26, -14], ['starline', 25, 31, 22, 20], ['starline', 79, 17, 30, -10], ['starline', 88, 38, 24, 14],
  ['photo', 14, 68, 128, -9], ['starline', 24, 82, 26, 10], ['cloud', 85, 56, 112, 4], ['film', 86, 82, 136, -8], ['starline', 74, 88, 28, 22], ['scribble', 28, 57, 54, 12],
]
export function Home({ onTeacher }: { onTeacher: () => void }) {
  const s = settingsStore.use(), lib = library.use()
  const [pin, setPin] = useState(false)
  const begin = () => {
    sfx.pop()
    if (s.fullscreen) toggleFullscreen(true)
    startSession()
  }
  return (
    <main className="screen animate-page origin-left items-center overflow-hidden">
      {lib.homeBg ? <img src={lib.homeBg} alt="" className="absolute inset-0 size-full object-cover" /> : <Doodles list={DOODLES} />}
      <div className={`absolute top-2 right-3 z-10 ${lib.homeBg ? 'bg-white/85' : ''}`}><Gear onOpen={() => setPin(true)} /></div>
      {document.fullscreenEnabled && <div className={`absolute top-3 left-3 z-10 ${lib.homeBg ? 'bg-white/85' : ''}`}><Round icon="full" label="전체 화면" className="size-11 opacity-60" onClick={() => toggleFullscreen()} /></div>}
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-[2.4dvh] px-6 py-6 text-center">
        <div className={`flex flex-col items-center ${lib.homeBg ? 'bg-white/90 px-8 py-3' : ''}`}>
          {lib.logo && <img src={lib.logo} alt="" className="mb-2 h-[9dvh] object-contain" />}
          <h1 className="text-[clamp(2.7rem,min(13dvh,12vw),6.8rem)] leading-none font-light tracking-[0.1em]">{s.studioName}</h1>
          <button type="button" onClick={() => speak(s.homeMessage)} className="mt-[1.8dvh] text-[clamp(1.3rem,min(4dvh,5vw),2.1rem)] leading-tight text-soft">{s.homeMessage}</button>
        </div>
        <button type="button" onClick={begin} className="draw flex min-h-0 flex-col items-center px-10 pb-2 text-[clamp(2rem,6.4dvh,3.6rem)] leading-none tracking-[0.08em]">
          <Pic name="camera" className="animate-bob h-[min(44dvh,74vw)] min-h-0 shrink" />사진 찍기
        </button>
      </div>
      {pin && <PinDialog onClose={() => setPin(false)} onOk={onTeacher} />}
    </main>
  )
}

import { useEffect, useRef, useState } from 'react'
import { library, settingsStore } from '../lib/db.ts'
import { startSession } from '../lib/session.ts'
import { sfx, speak } from '../lib/sound.ts'
import { art, toggleFullscreen } from '../lib/util.ts'
import { Button, Icon, Round } from '../ui/kit.tsx'
import { PinDialog } from '../ui/PinDialog.tsx'

const HOLD = 3000
function Gear({ onOpen }: { onOpen: () => void }) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = () => { setHolding(true); clearTimeout(timer.current); timer.current = setTimeout(() => { setHolding(false); onOpen() }, HOLD) }
  const stop = () => { setHolding(false); clearTimeout(timer.current) }
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div className="flex flex-col items-center">
      <button type="button" aria-label="선생님 설정 (3초 동안 길게 누르기)" onContextMenu={(e) => e.preventDefault()}
        onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
        onKeyDown={(e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) start() }} onKeyUp={stop} onBlur={stop}
        className="clay c-cream relative grid size-14 touch-none place-items-center rounded-full">
        <Icon name="gear" />
        <svg viewBox="0 0 60 60" className="pointer-events-none absolute -inset-2 -rotate-90" aria-hidden="true">
          <circle cx="30" cy="30" r="27" fill="none" stroke="var(--color-pinkd)" strokeWidth="5" strokeDasharray="170" strokeDashoffset={holding ? 0 : 170} style={{ transition: holding ? `stroke-dashoffset ${HOLD}ms linear` : 'none' }} />
        </svg>
      </button>
      <span className="mt-2 text-sm text-soft">{holding ? '꾹 누르고 있어요' : '선생님'}</span>
    </div>
  )
}
export function Home({ onAdmin }: { onAdmin: () => void }) {
  const s = settingsStore.use(), lib = library.use()
  const [pin, setPin] = useState(false)
  const begin = () => {
    sfx.pop()
    if (s.fullscreen) toggleFullscreen(true)
    startSession()
  }
  return (
    <main className="screen felt relative items-center overflow-hidden">
      {lib.homeBg && <img src={lib.homeBg} alt="" className="absolute inset-0 size-full object-cover" />}
      <div className="absolute inset-x-0 top-0 h-[13dvh] bg-size-[auto_100%] bg-center bg-repeat-x" style={{ backgroundImage: `url(${art('garland')})` }} />
      <div className="absolute top-4 right-4 z-10"><Gear onOpen={() => setPin(true)} /></div>
      {document.fullscreenEnabled && <div className="absolute top-4 left-4 z-10"><Round icon="full" label="전체 화면" onClick={() => toggleFullscreen()} /></div>}
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-[1.6dvh] px-6 pt-[14dvh] pb-6 text-center">
        <div className={`flex flex-col items-center ${lib.homeBg ? 'rounded-[36px] bg-cream/90 px-8 py-3' : ''}`}>
          {lib.logo && <img src={lib.logo} alt="" className="mb-2 h-[9dvh] object-contain" />}
          <h1 className="text-[clamp(2.8rem,min(12dvh,11vw),6.6rem)] leading-none text-[#c9506f] [text-shadow:0_2px_0_#fff,0_5px_0_#f3c4cf]">{s.studioName}</h1>
          <button type="button" onClick={() => speak(s.homeMessage)} className="mt-[1.4dvh] text-[clamp(1.3rem,min(4dvh,5vw),2.3rem)] leading-tight">{s.homeMessage}</button>
        </div>
        <button type="button" onClick={begin} aria-label="사진 찍기" className="min-h-0 flex-shrink"><img src={art('hero')} alt="" className="animate-bob max-h-[45dvh] w-auto object-contain" /></button>
        <Button big color="pink" onClick={begin} pic="star" className="shrink-0 px-14! py-[2.4dvh]! text-[clamp(2rem,6dvh,3.4rem)]!">사진 찍기</Button>
      </div>
      {pin && <PinDialog onClose={() => setPin(false)} onOk={onAdmin} />}
    </main>
  )
}

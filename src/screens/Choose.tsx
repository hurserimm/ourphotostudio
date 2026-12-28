import { useMemo } from 'react'
import { NO_BG, useBackgrounds, useFrames } from '../lib/catalog.ts'
import { settingsStore } from '../lib/db.ts'
import { frameLayout } from '../lib/frames.ts'
import { getLayout } from '../lib/layout.ts'
import { go, session } from '../lib/session.ts'
import type { FourLayout } from '../lib/settings.ts'
import { sfx, speak } from '../lib/sound.ts'
import { FrameCanvas, fitStyle } from '../ui/FrameCanvas.tsx'
import { Button, Checked, Pic, Screen, cardClass } from '../ui/kit.tsx'
import { LiveView } from '../ui/LiveView.tsx'

const Nav = () => <><Button pic="prev" onClick={() => go(-1)}>이전</Button><Button pic="next" onClick={() => go(1)}>다음</Button></>
const split = 'grid h-full grid-cols-[1.15fr_1fr] gap-4 px-5 py-2 portrait:grid-cols-1 portrait:grid-rows-[1fr_1.1fr]'

export function BackgroundScreen() {
  const { bgId, four } = session.use(), s = settingsStore.use(), list = useBackgrounds()
  const slot = getLayout(s.cuts, four).slots[0]
  return (
    <Screen step="background" doodles={[['starline', 40, 92, 24, 10], ['flower', 50, 93, 54, -8], ['starline', 58, 95, 20, -12]]} title="어디에서 사진을 찍어 볼까?" footer={<Nav />}>
      <div className={split}>
        <LiveView aspect={slot.w / slot.h} bgUrl={list.find((b) => b.id === bgId)?.url ?? ''} />
        <div className="scroll grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4 p-3">
          {list.map((b) => (
            <button key={b.id} type="button" aria-pressed={b.id === bgId} className={cardClass(b.id === bgId)} onClick={() => { sfx.pop(); speak(b.name); session.set({ bgId: b.id }) }}>
              {b.id === bgId && <Checked />}
              {b.id === NO_BG ? <span className="grid aspect-[4/3] w-full place-items-center bg-paper"><Pic name="house" className="size-3/5" /></span> : <img src={b.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />}
              <span className="block truncate pt-1 text-2xl">{b.name}</span>
            </button>
          ))}
        </div>
      </div>
    </Screen>
  )
}
export function FrameScreen() {
  const { frameId, four } = session.use(), s = settingsStore.use(), list = useFrames()
  const cards = useMemo(() => list.map((frame) => ({ frame, layout: frameLayout(frame, s.cuts, four) })), [list, s.cuts, four])
  const now = cards.find((c) => c.frame.id === frameId) ?? cards[0]
  return (
    <Screen step="frame" doodles={[['starline', 3, 22, 26, 10], ['starline', 48, 12, 22, -12], ['cloud', 50, 93, 74, 3], ['starline', 42, 90, 22, 16]]} title="어떤 액자에 사진을 담아 볼까?" footer={<Nav />}>
      <div className={split}>
        <div className="flex min-h-0 gap-4">
          {s.cuts === 4 && !now.frame.custom && (
            <div className="flex flex-col justify-center gap-4 pl-2">
              {(['grid', 'strip'] as FourLayout[]).map((v) => (
                <button key={v} type="button" aria-pressed={four === v} aria-label={v === 'grid' ? '네모 모양' : '길쭉한 모양'} onClick={() => { sfx.pop(); session.set({ four: v }) }} className={`${cardClass(four === v)} grid size-28 place-items-center tiny:size-20`}>
                  <span className={`grid gap-1 ${v === 'grid' ? 'w-11 grid-cols-2 tiny:w-9' : 'w-6 grid-cols-1 tiny:w-5 tiny:gap-0.5'}`}>{[0, 1, 2, 3].map((i) => <i key={i} className={`border-2 border-soft bg-sky/60 ${v === 'grid' ? 'h-6 tiny:h-5' : 'h-4 tiny:h-2.5'}`} />)}</span>
                </button>
              ))}
            </div>
          )}
          <div className="fitbox flex-1 p-2"><div style={fitStyle(now.layout)}><FrameCanvas {...now} width={800} /></div></div>
        </div>
        <div className="scroll grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(125px,1fr))] gap-4 p-3">
          {cards.map(({ frame, layout }) => (
            <button key={frame.id} type="button" aria-pressed={frame === now.frame} className={cardClass(frame === now.frame)} onClick={() => { sfx.pop(); speak(frame.name); session.set({ frameId: frame.id }) }}>
              {frame === now.frame && <Checked />}
              <span className="fitbox block h-36"><span className="block" style={fitStyle(layout)}><FrameCanvas frame={frame} layout={layout} width={240} /></span></span>
              <span className="block truncate pt-1 text-xl">{frame.name}</span>
            </button>
          ))}
        </div>
      </div>
    </Screen>
  )
}

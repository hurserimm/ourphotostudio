import { useEffect, useMemo, useState } from 'react'
import { settingsStore } from '../lib/db.ts'
import { clearShots, currentFrame, go, session, type Shot } from '../lib/session.ts'
import { sfx, speak } from '../lib/sound.ts'
import { FrameCanvas, fitStyle } from '../ui/FrameCanvas.tsx'
import { Button, Checked, Confirm, Modal, Round, Screen, cardClass } from '../ui/kit.tsx'
import { CompareScreen } from './Capture.tsx'

const COUNT = ['', '한', '두', '세', '네']
export function SelectScreen() {
  const s = settingsStore.use(), { shots, picks, retake } = session.use()
  const [{ frame, layout }] = useState(currentFrame)
  const [slot, setSlot] = useState<number | null>(null)
  const [zoom, setZoom] = useState<Shot | null>(null)
  const [again, setAgain] = useState(false)
  const photos = useMemo(() => picks.map((id) => shots.find((v) => v.id === id)?.img), [picks, shots])
  const need = picks.filter((v) => !v).length
  const title = need ? (need === s.cuts ? '마음에 드는 사진을 골라 줘!' : `사진을 ${COUNT[need]} 장 더 골라 줘!`) : '사진을 다 골랐어요!'

  const old = shots.find((v) => v.id === retake), fresh = retake ? shots[shots.length - 1] : undefined
  const comparing = !!old && !!fresh && old !== fresh
  useEffect(() => { if (retake && !comparing) session.set({ retake: null }) }, [retake, comparing])
  if (comparing) return <CompareScreen oldShot={old} newShot={fresh} />

  const tapPhoto = (id: string) => {
    sfx.pop()
    const next = [...picks], at = next.indexOf(id)
    if (at >= 0 && (slot === null || slot === at)) next[at] = null
    else {
      const to = slot ?? next.indexOf(null)
      if (to < 0) return speak('다 골랐어요. 바꾸고 싶으면 액자 속 사진을 먼저 눌러 줘.')
      if (at >= 0) next[at] = next[to]
      next[to] = id
    }
    setSlot(null)
    session.set({ picks: next })
  }
  const tapSlot = (i: number) => {
    sfx.pop()
    if (slot === null) return setSlot(i)
    const next = [...picks];
    [next[slot], next[i]] = [next[i], next[slot]]
    setSlot(null)
    session.set({ picks: next })
  }
  const startRetake = (id: string) => session.set({ retake: id, step: 'capture' })
  return (
    <Screen step="select" doodles={[['starline', 45, 93, 24, 8], ['cloud', 53, 94, 70, -4], ['starline', 60, 91, 20, -14]]} title={title} footer={<>
      {s.features.retake ? <Button pic="again" onClick={() => setAgain(true)}>모두 다시 찍기</Button> : <span />}
      <Button pic="next" disabled={need > 0} onClick={() => go(1)}>다음</Button>
    </>}>
      <div className="grid h-full grid-cols-[1.35fr_1fr] gap-4 px-5 py-2 portrait:grid-cols-1 portrait:grid-rows-[1fr_1fr]">
        <div className="scroll grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(max(130px,28%),1fr))] [align-content:safe_center] gap-5 p-4">
          {shots.map((v, i) => {
            const at = picks.indexOf(v.id)
            return (
              <div key={v.id} className={cardClass(at >= 0)}>
                {at >= 0 && <Checked n={at + 1} />}
                <button type="button" data-testid="photo" aria-pressed={at >= 0} aria-label={`${i + 1}번째 사진 고르기`} onClick={() => tapPhoto(v.id)} className="block w-full"><img src={v.url} alt="" className="h-[min(26dvh,240px)] w-full object-contain" /></button>
                <Round icon="zoom" label="크게 보기" className="absolute! right-1 bottom-1 size-13 bg-white/85" onClick={() => setZoom(v)} />
              </div>
            )
          })}
        </div>
        <div className="flex min-h-0 flex-col gap-2">
          <div className="fitbox flex-1 p-2">
            <div style={fitStyle(layout)}>
              <FrameCanvas frame={frame} layout={layout} photos={photos} width={800}>
                {layout.slots.map((r, i) => (
                  <button key={i} type="button" aria-label={`${i + 1}번 칸`} onClick={() => tapSlot(i)} className={`absolute ${slot === i ? 'bg-sun/45 ring-4 ring-sund' : picks[i] ? '' : 'animate-hint'}`}
                    style={{ left: `${(r.x / layout.w) * 100}%`, top: `${(r.y / layout.h) * 100}%`, width: `${(r.w / layout.w) * 100}%`, height: `${(r.h / layout.h) * 100}%` }}>
                    {!picks[i] && <span className="grid size-full place-items-center text-[clamp(1rem,8cqh,3rem)] text-soft">{i + 1}</span>}
                  </button>
                ))}
              </FrameCanvas>
            </div>
          </div>
          <p className="min-h-8 text-center text-xl">{slot !== null ? '바꿀 사진이나 다른 칸을 눌러 줘!' : ''}</p>
        </div>
      </div>
      {zoom && (
        <Modal label="크게 보기" onClose={() => setZoom(null)} wide>
          <div className="flex flex-col items-center gap-5">
            <img src={zoom.url} alt="" className="max-h-[58dvh] object-contain" />
            <div className="flex flex-wrap justify-center gap-4">
              {s.features.retake && <Button pic="again" onClick={() => startRetake(zoom.id)}>다시 찍기</Button>}
              {!picks.includes(zoom.id) && need > 0 && <Button pic="heartphoto" onClick={() => { tapPhoto(zoom.id); setZoom(null) }}>고르기</Button>}
            </div>
          </div>
        </Modal>
      )}
      {again && <Confirm pic="again" text="찍은 사진을 모두 지우고 처음부터 다시 찍을까?" yes="다시 찍기" onNo={() => setAgain(false)} onYes={() => { clearShots(); session.set({ step: 'capture' }) }} />}
    </Screen>
  )
}

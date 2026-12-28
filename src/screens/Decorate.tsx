import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrames } from '../lib/catalog.ts'
import { settingsStore } from '../lib/db.ts'
import { drawStrokes, EMPTY_DECOR, frameLayout, STICKER_W, type Decor, type Placed, type Stroke } from '../lib/frames.ts'
import { changeDecor, currentFrame, go, session } from '../lib/session.ts'
import { sfx } from '../lib/sound.ts'
import { art, randomId, sticker } from '../lib/util.ts'
import { FrameCanvas, fitStyle } from '../ui/FrameCanvas.tsx'
import { Button, cardClass, Checked, Confirm, Pic, Round, Screen } from '../ui/kit.tsx'

const STICKERS = ['heart', 'star', 'rainbow', 'flower', 'crown', 'ribbon', 'glasses', 'sunglasses', 'partyhat', 'strawhat', 'santahat', 'bunnyears', 'catears', 'bear', 'rabbit', 'cat', 'dog', 'panda', 'chick', 'dino', 'bubble', 'bubbleHi', 'happy', 'laugh', 'love', 'wink', 'surprise', 'cool', 'daisy', 'tulip', 'sun', 'cloud', 'rocket', 'whale', 'octopus', 'cake', 'balloon', 'snowflake']
const COLORS = ['#cf6f66', '#d99367', '#ecd05e', '#7f9f6a', '#6d97c4', '#9a88ba', '#45423d', '#ffffff']
const SIZES = [0.008, 0.018, 0.036]
type Tool = 'sticker' | 'draw' | 'frame'
const TOOLS: [Tool, string, string][] = [['sticker', 'star', '스티커'], ['draw', 'pencils', '그리기'], ['frame', 'frame', '액자']]
const bound = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function DecorateScreen() {
  const s = settingsStore.use(), { shots, picks, decor, history, four, frameId } = session.use(), frames = useFrames()
  const { frame, layout } = useMemo(() => (void frameId, currentFrame()), [frameId])
  const photos = useMemo(() => picks.map((id) => shots.find((v) => v.id === id)?.img), [picks, shots])
  const cards = useMemo(() => frames.map((f) => ({ frame: f, layout: frameLayout(f, s.cuts, four) })), [frames, s.cuts, four])
  const [tool, setTool] = useState<Tool>('sticker')
  const [sel, setSel] = useState<string | null>(null)
  const [color, setColor] = useState(COLORS[0])
  const [size, setSize] = useState(SIZES[1])
  const [erase, setErase] = useState(false)
  const [reset, setReset] = useState(false)
  const board = useRef<HTMLDivElement>(null)
  const ink = useRef<HTMLCanvasElement>(null)
  const points = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ base: Decor; item?: Placed; stroke?: Stroke; from: { x: number; y: number }[] } | null>(null)
  const chosen = decor.stickers.find((v) => v.id === sel)

  useEffect(() => {
    const c = ink.current!
    c.width = 900
    c.height = Math.round((900 * layout.h) / layout.w)
    drawStrokes(c.getContext('2d')!, decor.strokes, c.width, c.height)
  }, [decor.strokes, layout])

  const patch = (id: string, p: Partial<Placed>, base = decor): Decor => ({ ...base, stickers: base.stickers.map((v) => (v.id === id ? { ...v, ...p } : v)) })
  const add = (name: string) => {
    sfx.pop()
    const n = decor.stickers.length % 5
    const item: Placed = { id: randomId(), name, x: 0.5 + (n - 2) * 0.05, y: 0.42 + n * 0.035, scale: 1, rot: 0 }
    changeDecor({ ...decor, stickers: [...decor.stickers, item] })
    setSel(item.id)
  }
  const at = (e: React.PointerEvent) => {
    const r = board.current!.getBoundingClientRect()
    return { x: bound((e.clientX - r.left) / r.width, 0, 1), y: bound((e.clientY - r.top) / r.height, 0, 1) }
  }
  const begin = (base: Decor, item: Placed | undefined) => { gesture.current = { base, item, from: [...points.current.values()] } }

  const down = (e: React.PointerEvent) => {
    if (tool === 'frame') return
    const p = at(e)
    if (tool === 'draw' && points.current.size) return
    points.current.set(e.pointerId, p)
    board.current!.setPointerCapture(e.pointerId)
    if (tool === 'draw') {
      const stroke: Stroke = { color, size: erase ? size * 2 : size, erase, points: [p.x, p.y] }
      gesture.current = { base: decor, stroke, from: [p] }
      session.set({ decor: { ...decor, strokes: [...decor.strokes, stroke] } })
      return
    }
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-sticker]')?.dataset.sticker
    if (points.current.size === 1) {
      const item = decor.stickers.find((v) => v.id === id)
      if (item) { setSel(item.id); begin(decor, item) }
      else if (chosen) { const next = patch(chosen.id, p); changeDecor(next); begin(next, { ...chosen, ...p }) } // 빈 곳을 누르면 고른 스티커가 그곳으로
    } else if (gesture.current?.item) {
      const id2 = gesture.current.item.id
      begin(gesture.current.base, session.get().decor.stickers.find((v) => v.id === id2))
    }
  }
  const move = (e: React.PointerEvent) => {
    const g = gesture.current
    if (!points.current.has(e.pointerId) || !g) return
    const p = at(e)
    points.current.set(e.pointerId, p)
    if (g.stroke) {
      const [lx, ly] = g.stroke.points.slice(-2)
      if (Math.hypot(p.x - lx, p.y - ly) < 0.003) return
      g.stroke = { ...g.stroke, points: [...g.stroke.points, p.x, p.y] }
      return session.set({ decor: { ...g.base, strokes: [...g.base.strokes, g.stroke] } })
    }
    if (!g.item) return
    const now = [...points.current.values()], ratio = layout.h / layout.w
    const mid = (v: typeof now) => ({ x: v.reduce((a, q) => a + q.x, 0) / v.length, y: v.reduce((a, q) => a + q.y, 0) / v.length })
    const a = mid(g.from), b = mid(now)
    let { scale, rot } = g.item
    if (now.length === 2 && g.from.length === 2) {
      const vec = (v: typeof now) => [v[1].x - v[0].x, (v[1].y - v[0].y) * ratio]
      const [x0, y0] = vec(g.from), [x1, y1] = vec(now)
      scale = bound((scale * Math.hypot(x1, y1)) / Math.max(0.02, Math.hypot(x0, y0)), 0.3, 4)
      rot += ((Math.atan2(y1, x1) - Math.atan2(y0, x0)) * 180) / Math.PI
    }
    session.set({ decor: patch(g.item.id, { x: bound(g.item.x + b.x - a.x, 0, 1), y: bound(g.item.y + b.y - a.y, 0, 1), scale, rot }, g.base) })
  }
  const up = (e: React.PointerEvent) => {
    if (!points.current.delete(e.pointerId)) return
    const g = gesture.current, now = session.get().decor
    if (!g) return
    if (points.current.size) return begin(g.base, now.stickers.find((v) => v.id === g.item?.id))
    if (now !== g.base) session.set((v) => ({ history: [...v.history.slice(-49), g.base] }))
    gesture.current = null
  }
  const tune = (p: Partial<Placed>) => chosen && changeDecor(patch(chosen.id, p))
  const undo = () => session.set((v) => ({ decor: v.history[v.history.length - 1] ?? v.decor, history: v.history.slice(0, -1) }))

  return (
    <Screen step="decorate" doodles={[['starline', 3, 24, 26, -10], ['scribble', 50, 94, 60, 6], ['starline', 47, 14, 20, 14]]} title="우리 사진을 꾸며 볼까?" footer={<>
      <div className="flex gap-3">
        {s.features.select && <Round icon="prev" label="사진 고르기로 돌아가기" onClick={() => go(-1)} />}
        <Round icon="undo" label="방금 한 것 되돌리기" disabled={!history.length} onClick={undo} />
        <Round icon="trash" label="꾸미기 모두 지우기" disabled={!decor.stickers.length && !decor.strokes.length} onClick={() => setReset(true)} />
      </div>
      <Button pic="photo" onClick={() => go(1)}>완성하기</Button>
    </>}>
      <div className="grid h-full grid-cols-[1.2fr_1fr] gap-4 px-5 py-2 portrait:grid-cols-1 portrait:grid-rows-[1.15fr_1fr]">
        <div className="fitbox p-2">
          <div style={fitStyle(layout)}>
            <FrameCanvas frame={frame} layout={layout} photos={photos} width={1000}>
              <div ref={board} data-testid="board" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="@container absolute inset-0 touch-none">
                <canvas ref={ink} className="pointer-events-none absolute inset-0 size-full" />
                {decor.stickers.map((v) => (
                  <img key={v.id} data-sticker={v.id} src={sticker(v.name)} alt="" draggable={false}
                    className={`absolute aspect-square ${tool === 'draw' ? 'pointer-events-none' : 'cursor-grab'} ${v.id === sel && tool === 'sticker' ? 'outline-3 outline-soft outline-dashed' : ''}`}
                    style={{ width: `${STICKER_W * v.scale * 100}%`, maxWidth: 'none', left: `${v.x * 100}%`, top: `${v.y * 100}%`, transform: `translate(-50%, -50%) rotate(${v.rot}deg)` }} />
                ))}
              </div>
            </FrameCanvas>
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-3 p-4 tiny:gap-1.5 tiny:p-3">
          <div className="relative z-10 flex justify-center gap-3" role="tablist">
            {TOOLS.filter(([t]) => t !== 'frame' || s.features.frame).map(([t, pic, name]) => (
              <button key={t} type="button" role="tab" aria-selected={tool === t} onClick={() => { sfx.pop(); setTool(t); setSel(null) }} className={`flex flex-1 items-center justify-center gap-2 py-1 text-2xl tiny:gap-1 tiny:py-0 ${tool === t ? 'picked' : 'border-[12px] border-transparent opacity-70'}`}><Pic name={pic} className="size-11 tiny:size-8" /><span className="tiny:text-base">{name}</span></button>
            ))}
          </div>
          {tool === 'sticker' && <>
            <div className="scroll relative z-10 grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2 p-1 tiny:grid-cols-[repeat(auto-fill,minmax(58px,1fr))]">
              {STICKERS.map((n) => <button key={n} type="button" data-testid="sticker" aria-label={`${n} 스티커`} onClick={() => add(n)} className="draw p-1.5"><Pic name={n} className="aspect-square w-full" /></button>)}
            </div>
            <div className={`relative z-10 flex justify-center gap-3 tiny:gap-2 ${chosen ? '' : 'opacity-40 tiny:hidden'}`}>
              <Round icon="minus" label="작게" disabled={!chosen} onClick={() => tune({ scale: bound(chosen!.scale / 1.2, 0.3, 4) })} />
              <Round icon="plus" label="크게" disabled={!chosen} onClick={() => tune({ scale: bound(chosen!.scale * 1.2, 0.3, 4) })} />
              <Round icon="turnBack" label="왼쪽으로 돌리기" disabled={!chosen} onClick={() => tune({ rot: chosen!.rot - 15 })} />
              <Round icon="turn" label="오른쪽으로 돌리기" disabled={!chosen} onClick={() => tune({ rot: chosen!.rot + 15 })} />
              <Round icon="trash" label="스티커 떼기" disabled={!chosen} onClick={() => { changeDecor({ ...decor, stickers: decor.stickers.filter((v) => v.id !== sel) }); setSel(null) }} />
            </div>
          </>}
          {tool === 'draw' && (
            <div className="scroll relative z-10 flex min-h-0 flex-1 flex-col [justify-content:safe_center] gap-5 p-2 tiny:gap-2.5">
              <div className="mx-auto grid grid-cols-4 gap-4 tiny:grid-cols-8 tiny:gap-1.5">
                {COLORS.map((c, i) => <button key={c} type="button" aria-label={`색 ${i + 1}`} aria-pressed={!erase && c === color} onClick={() => { sfx.pop(); setColor(c); setErase(false) }} className={`size-16 bg-contain tiny:size-8 ${!erase && c === color ? 'scale-125' : 'scale-90 opacity-80'}`} style={{ ...(c === '#ffffff' ? { border: '2px solid #595650', borderRadius: '46% 54% 48% 52% / 52% 46% 54% 48%' } : { backgroundColor: c, maskImage: `url(${art('blob')})`, maskSize: '100% 100%' }) }} />)}
              </div>
              <div className="flex items-center justify-center gap-4 tiny:gap-2">
                {SIZES.map((v, i) => <button key={v} type="button" aria-label={['얇게', '보통', '두껍게'][i]} aria-pressed={size === v} onClick={() => { sfx.pop(); setSize(v) }} className={`grid size-16 place-items-center tiny:size-12 ${size === v ? 'picked' : 'border-[12px] border-transparent'}`}><i className="bg-ink" style={{ width: 10 + i * 13, height: 10 + i * 13, borderRadius: '47% 53% 44% 56% / 54% 45% 55% 46%' }} /></button>)}
                <button type="button" aria-pressed={erase} onClick={() => { sfx.pop(); setErase(!erase) }} className={`grid h-16 place-items-center px-2 text-xl tiny:h-12 tiny:text-base ${erase ? 'picked' : 'border-[12px] border-transparent'}`}><span className="flex items-center gap-2"><Pic name="eraser" className="size-12 tiny:size-8" />지우개</span></button>
              </div>
            </div>
          )}
          {tool === 'frame' && (
            <div className="scroll relative z-10 grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-3 p-2">
              {cards.map((c) => (
                <button key={c.frame.id} type="button" aria-label={c.frame.name} aria-pressed={c.frame.id === frame.id} className={cardClass(c.frame.id === frame.id)} onClick={() => { sfx.pop(); session.set({ frameId: c.frame.id }) }}>
                  {c.frame.id === frame.id && <Checked />}
                  <span className="fitbox block h-32"><span className="block" style={fitStyle(c.layout)}><FrameCanvas {...c} width={200} /></span></span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {reset && <Confirm pic="eraser" text="꾸민 것을 모두 지울까?" yes="지우기" onNo={() => setReset(false)} onYes={() => { changeDecor(EMPTY_DECOR); setSel(null); setReset(false) }} />}
    </Screen>
  )
}

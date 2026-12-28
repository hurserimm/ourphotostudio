import { useMemo, useRef, useState } from 'react'
import { allFrames } from '../lib/catalog.ts'
import { library, removeCustom, saveFrame, settingsStore, updateSettings, type CustomFrame } from '../lib/db.ts'
import { frameLayout, type Frame } from '../lib/frames.ts'
import { findHoles } from '../lib/holes.ts'
import type { Rect } from '../lib/layout.ts'
import { makeCanvas, randomId, shrinkImage } from '../lib/util.ts'
import { FrameCanvas, fitStyle } from '../ui/FrameCanvas.tsx'
import { Button, Confirm, Icon, Modal } from '../ui/kit.tsx'
import { OrderList, Row, Section, Segments, Slider, Text, Toggle, Upload } from './parts.tsx'

function Thumb({ frame }: { frame: Frame }) {
  const s = settingsStore.use()
  const layout = useMemo(() => frameLayout(frame, s.cuts, s.fourLayout), [frame, s.cuts, s.fourLayout])
  return <span className="fitbox block size-full"><span className="block" style={fitStyle(layout)}><FrameCanvas frame={frame} layout={layout} width={140} /></span></span>
}
const defaults = (n: number): Rect[] =>
  n === 1 ? [{ x: 0.08, y: 0.08, w: 0.84, h: 0.72 }]
    : n === 2 ? [0.06, 0.46].map((y) => ({ x: 0.08, y, w: 0.84, h: 0.37 }))
      : [0.06, 0.46].flatMap((y) => [0.07, 0.52].map((x) => ({ x, y, w: 0.41, h: 0.37 })))

/** 사진이 들어갈 칸을 옮기고 크기를 바꾸는 편집기 */
function FrameEditor({ start, onClose }: { start: CustomFrame; onClose: () => void }) {
  const [f, setF] = useState(start)
  const [sel, setSel] = useState(0)
  const [error, setError] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; from: Rect; resize: boolean } | null>(null)
  const [url] = useState(() => URL.createObjectURL(start.blob))
  const frame = useMemo<Frame>(() => ({ id: f.id, name: f.name, custom: { ...f, url } }), [f, url])
  const layout = useMemo(() => frameLayout(frame, 1, 'grid'), [frame])
  const set = (p: Partial<CustomFrame>) => setF((v) => ({ ...v, ...p }))
  const place = (i: number, r: Rect) => {
    const w = Math.min(1, Math.max(0.05, r.w)), h = Math.min(1, Math.max(0.05, r.h))
    set({ slots: f.slots.map((v, k) => (k === i ? { w, h, x: Math.min(1 - w, Math.max(0, r.x)), y: Math.min(1 - h, Math.max(0, r.y)) } : v)) })
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const r = box.current!.getBoundingClientRect(), dx = (e.clientX - d.x) / r.width, dy = (e.clientY - d.y) / r.height
    place(sel, d.resize ? { ...d.from, w: d.from.w + dx, h: d.from.h + dy } : { ...d.from, x: d.from.x + dx, y: d.from.y + dy })
  }
  const cur = f.slots[sel] ?? f.slots[0]
  return (
    <Modal label="액자 편집" onClose={onClose} wide>
      <div className="flex gap-6 max-md:flex-col">
        <div className="fitbox h-[70dvh] flex-1 max-md:h-[45dvh] max-md:flex-none">
          <div style={fitStyle(layout)}><FrameCanvas frame={frame} layout={layout} width={700}>
            <div ref={box} className="absolute inset-0 touch-none" onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
              {f.slots.map((r, i) => (
                <div key={i} onPointerDown={(e) => { setSel(i); box.current!.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, from: r, resize: (e.target as HTMLElement).dataset.resize === '1' } }}
                  className={`absolute grid cursor-move place-items-center border-4 text-4xl ${i === sel ? 'border-pinkd bg-pink/30' : 'border-dashed border-skyd bg-sky/20'}`} style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}>
                  {i + 1}<i data-resize="1" className="absolute -right-3 -bottom-3 size-9 cursor-nwse-resize rounded-full border-4 border-white bg-pinkd shadow" />
                </div>
              ))}
            </div>
          </FrameCanvas></div>
        </div>
        <div className="flex flex-1 flex-col gap-4">
          <Text label="액자 이름" value={f.name} max={14} onChange={(name) => set({ name })} />
          <Row label="사진 칸 수"><Segments label="칸 수" value={f.slots.length} options={[[1, '1컷'], [2, '2컷'], [4, '4컷']]} onChange={(n) => { set({ slots: defaults(n) }); setSel(0) }} /></Row>
          <p className="text-lg text-soft">칸을 끌어서 옮기고, 오른쪽 아래 동그라미로 크기를 바꿔요. 사진은 그림 뒤에 놓이므로 투명한 부분으로 보여요.</p>
          <div className="grid grid-cols-4 gap-2">
            {(['x', 'y', 'w', 'h'] as const).map((k) => <label key={k} className="text-base">{{ x: '왼쪽', y: '위', w: '너비', h: '높이' }[k]} %<input type="number" className="field w-full px-2!" value={Math.round(cur[k] * 100)} onChange={(e) => place(sel, { ...cur, [k]: +e.target.value / 100 })} /></label>)}
          </div>
          <Toggle label="하단 문구 넣기" on={f.footer} onChange={(footer) => set({ footer })} />
          {f.footer && <><Slider label="문구 높이" min={0.05} max={0.95} value={f.footerY} onChange={(footerY) => set({ footerY })} /><label className="flex items-center gap-3 text-xl">글자 색<input type="color" className="h-11 w-16" value={f.color} onChange={(e) => set({ color: e.target.value })} /></label></>}
          {error && <p role="alert" className="text-lg text-danger">{error}</p>}
          <Button color="pink" icon="check" disabled={!f.name.trim()} onClick={() => saveFrame(f).then(onClose, () => setError('저장하지 못했어요. 저장 공간을 확인해 주세요.'))}>저장하기</Button>
        </div>
      </div>
    </Modal>
  )
}

export function FramesTab() {
  const s = settingsStore.use(), lib = library.use(), f = s.footer
  const [edit, setEdit] = useState<CustomFrame | null>(null)
  const [gone, setGone] = useState<Frame | null>(null)
  const foot = (p: Partial<typeof f>) => updateSettings({ footer: { ...f, ...p } })
  const open = async ([file]: File[]) => {
    const { blob, w, h, canvas } = await shrinkImage(file, 2400, 'image/png')
    const k = 200 / Math.max(w, h), small = makeCanvas(w * k, h * k), c = small.getContext('2d')!
    c.drawImage(canvas, 0, 0, small.width, small.height)
    const holes = findHoles(c.getImageData(0, 0, small.width, small.height).data, small.width, small.height)
    setEdit({ id: randomId(), name: file.name.replace(/\.[^.]+$/, '').slice(0, 14) || '새 액자', blob, w, h, slots: [1, 2, 4].includes(holes.length) ? holes : defaults(s.cuts), footer: false, footerY: 0.92, color: '#4a3a35' })
  }
  return <>
    <Section title="액자 하단 글자">
      <Text label="하단 문구" value={f.text} placeholder="예: 봄 소풍 기념" max={24} onChange={(text) => foot({ text })} />
      <Toggle label="사진관 이름 표시" on={f.showStudio} onChange={(showStudio) => foot({ showStudio })} />
      <Toggle label="학급명 표시" note={s.className ? s.className : '사진관 설정에서 학급명을 먼저 적어 주세요.'} on={f.showClass} onChange={(showClass) => foot({ showClass })} />
      <Toggle label="촬영 날짜 표시" on={f.showDate} onChange={(showDate) => foot({ showDate })} />
    </Section>
    <Section title="액자 목록" note={`사진이 보일 곳이 투명한 PNG 그림을 올리면 칸을 자동으로 찾아요. 직접 올린 액자는 칸 수가 지금 설정(${s.cuts}컷)과 같을 때만 아이들에게 보여요.`}>
      <Upload accept="image/png" onFiles={open}>액자 올리기</Upload>
      <OrderList items={allFrames(s, lib)} onChange={(frames) => updateSettings({ frames })} picture={(v) => <Thumb frame={v} />}
        extra={(v) => v.custom ? (
          <div className="flex items-center gap-1"><div className="min-w-0 flex-1"><span className="block truncate text-xl">{v.name}</span><span className="text-base text-soft">{v.custom.slots.length}컷</span></div>
            <button type="button" aria-label={`${v.name} 고치기`} className="grid size-11 place-items-center" onClick={() => { const { url: _, ...rest } = v.custom!; setEdit(rest) }}><Icon name="pen" /></button>
            <button type="button" aria-label={`${v.name} 지우기`} className="grid size-11 place-items-center text-danger" onClick={() => setGone(v)}><Icon name="trash" /></button></div>
        ) : undefined} />
    </Section>
    {edit && <FrameEditor start={edit} onClose={() => setEdit(null)} />}
    {gone && <Confirm pic="frame" text={`‘${gone.name}’ 액자를 지울까요?`} yes="지우기" no="그대로 두기" onNo={() => setGone(null)} onYes={() => { void removeCustom('frames', gone.id); setGone(null) }} />}
  </>
}

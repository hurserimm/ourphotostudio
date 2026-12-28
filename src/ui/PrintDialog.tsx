import { useState } from 'react'
import { settingsStore, updateSettings } from '../lib/db.ts'
import { printLayout } from '../lib/layout.ts'
import type { PrintPrefs } from '../lib/settings.ts'
import { loadImage } from '../lib/util.ts'
import { Button, Modal, Round } from './kit.tsx'

export function clearPrint() { document.querySelectorAll('.print-root, #print-size').forEach((e) => e.remove()) }
async function printPhoto(url: string, layout: ReturnType<typeof printLayout>) {
  clearPrint()
  await loadImage(url)
  const style = Object.assign(document.createElement('style'), { id: 'print-size', textContent: `@page { size: ${layout.W}mm ${layout.H}mm; margin: 0 }` })
  const root = Object.assign(document.createElement('div'), { className: 'print-root' })
  for (const cells of layout.pages) {
    const page = Object.assign(document.createElement('div'), { className: 'print-page' })
    page.style.cssText = `width:${layout.W}mm;height:${layout.H - 0.3}mm`
    for (const c of cells) {
      const img = Object.assign(document.createElement('img'), { src: url })
      img.style.cssText = `left:${c.x}mm;top:${c.y}mm;width:${c.w}mm;height:${c.h}mm`
      page.append(img)
    }
    root.append(page)
  }
  document.head.append(style)
  document.body.append(root)
  await Promise.all([...root.querySelectorAll('img')].map((i) => i.decode().catch(() => {})))
  await new Promise<void>((done) => {
    window.addEventListener('afterprint', () => { setTimeout(clearPrint, 500); done() }, { once: true })
    window.print()
  })
}

type Opt<T> = [T, string][]
function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Opt<T>; onChange: (v: T) => void }) {
  return <label className="flex flex-col gap-1 text-lg">{label}<select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
}
export function PrintOptions({ value, onChange }: { value: PrintPrefs; onChange: (p: Partial<PrintPrefs>) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Pick label="용지" value={value.paper} options={[['4x6', '4×6인치 사진 용지'], ['a4', 'A4 용지']]} onChange={(paper) => onChange({ paper })} />
      <Pick label="사진 크기" value={value.size} options={[['fill', '용지에 꽉 차게'], ['l', '높이 15cm'], ['m', '높이 11cm'], ['s', '높이 7.5cm']]} onChange={(size) => onChange({ size })} />
      <Pick label="용지 방향" value={value.orientation} options={[['portrait', '세로'], ['landscape', '가로']]} onChange={(orientation) => onChange({ orientation })} />
      <label className="flex flex-col gap-1 text-lg">여백 {value.margin}mm<input type="range" min={0} max={20} value={value.margin} onChange={(e) => onChange({ margin: +e.target.value })} /></label>
      <label className="col-span-2 flex min-h-11 items-center gap-3 text-lg"><input type="checkbox" className="size-6 accent-danger" checked={value.twoUp} onChange={(e) => onChange({ twoUp: e.target.checked })} />한 용지에 같은 사진 2장 놓기</label>
    </div>
  )
}
export function PrintDialog({ url, aspect, onClose, teacher }: { url: string; aspect: number; onClose: () => void; teacher?: boolean }) {
  const settings = settingsStore.use()
  const [copies, setCopies] = useState(1)
  const [state, setState] = useState<'ready' | 'busy' | 'closed'>('ready')
  const layout = printLayout(settings.print, aspect, copies)
  const change = (p: Partial<PrintPrefs>) => updateSettings((s) => ({ print: { ...s.print, ...p } }))
  const go = async () => {
    setState('busy')
    try { await printPhoto(url, layout) } finally { setState('closed') }
  }
  return (
    <Modal label="사진 인화하기" onClose={() => { clearPrint(); onClose() }} wide>
      <div className="flex gap-7 max-sm:flex-col">
        <div className="fitbox h-[min(62dvh,520px)] flex-1 max-sm:h-[34dvh] max-sm:flex-none" aria-label="인쇄 미리보기">
          <div className="relative bg-white outline-1 outline-line" style={{ aspectRatio: layout.W / layout.H, width: `min(100cqw, calc(100cqh * ${layout.W / layout.H}))` }}>
            {layout.pages[0].map((c, i) => <img key={i} src={url} alt="" className="absolute" style={{ left: `${(c.x / layout.W) * 100}%`, top: `${(c.y / layout.H) * 100}%`, width: `${(c.w / layout.W) * 100}%` }} />)}
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-center gap-5">
          <h2 className="text-3xl">사진을 몇 장 뽑을까?</h2>
          <div className="flex items-center justify-center gap-6">
            <Round icon="minus" label="한 장 빼기" className="size-16" disabled={copies <= 1} onClick={() => setCopies((c) => c - 1)} />
            <output className="w-16 text-center text-6xl font-light">{copies}</output>
            <Round icon="plus" label="한 장 더하기" className="size-16" disabled={copies >= 10} onClick={() => setCopies((c) => c + 1)} />
          </div>
          <p className="text-center text-lg text-soft">용지 {layout.pages.length}장을 사용해요.</p>
          {teacher && <PrintOptions value={settings.print} onChange={change} />}
          <Button pic="printer" disabled={state === 'busy'} onClick={() => void go()}>{state === 'closed' ? '한 번 더 뽑기' : '인화하기'}</Button>
          {state === 'closed' && <p role="status" className="text-lg leading-snug">인쇄 창을 닫았어요. 사진이 나오지 않았다면 프린터가 켜져 있는지 확인하고, 프린터가 없으면 ‘사진 저장하기’로 저장해 주세요.</p>}
        </div>
      </div>
    </Modal>
  )
}

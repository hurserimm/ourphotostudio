import { useRef, useState, type ReactNode } from 'react'
import type { ListItem } from '../lib/settings.ts'
import { Button, Icon } from '../ui/kit.tsx'

export const Section = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <section className="rounded-3xl bg-cream p-5 shadow-sm max-sm:p-4">
    <h2 className="text-2xl">{title}</h2>
    {note && <p className="mt-1 text-lg leading-snug text-soft">{note}</p>}
    <div className="mt-4 flex flex-col gap-4">{children}</div>
  </section>
)
export const Row = ({ label, note, children }: { label: string; note?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-x-6 gap-y-2 max-sm:flex-col max-sm:items-start">
    <div className="min-w-0"><div className="text-xl">{label}</div>{note && <div className="text-base leading-snug text-soft">{note}</div>}</div>
    <div className="shrink-0 max-sm:w-full">{children}</div>
  </div>
)
export const Switch = ({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={`relative h-11 w-20 shrink-0 rounded-full border-2 transition-colors disabled:opacity-40 ${on ? 'border-leafd bg-leaf' : 'border-[#d5c3a2] bg-[#e9dcc2]'}`}>
    <i className={`absolute top-1 left-1 size-8 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-9' : ''}`} />
  </button>
)
export const Toggle = (p: { label: string; note?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => <Row label={p.label} note={p.note}><Switch {...p} /></Row>
export function Segments<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)} className={`min-h-12 min-w-14 rounded-2xl border-2 px-4 text-xl ${v === value ? 'border-pinkd bg-pink' : 'border-line bg-white'}`}>{t}</button>)}
    </div>
  )
}
export const Slider = ({ label, note, value, min = 0, max = 1, step = 0.01, show, onChange }: { label: string; note?: string; value: number; min?: number; max?: number; step?: number; show?: string; onChange: (v: number) => void }) => (
  <label className="block"><span className="flex justify-between text-xl">{label}<span className="text-soft">{show ?? `${Math.round(value * 100)}%`}</span></span>{note && <span className="block text-base text-soft">{note}</span>}<input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></label>
)
export const Text = ({ label, value, onChange, placeholder, max = 30 }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; max?: number }) => (
  <label className="flex flex-col gap-1 text-xl">{label}<input className="field" value={value} placeholder={placeholder} maxLength={max} onChange={(e) => onChange(e.target.value)} /></label>
)
export function Upload({ children, accept = 'image/jpeg,image/png,image/webp', multiple, onFiles }: { children: ReactNode; accept?: string; multiple?: boolean; onFiles: (f: File[]) => Promise<void> }) {
  const ref = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div>
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={async (e) => {
        const files = [...(e.target.files ?? [])]
        e.target.value = ''
        if (!files.length) return
        setError('')
        const good = files.filter((f) => accept.split(',').includes(f.type))
        setBusy(true)
        try {
          if (good.length) await onFiles(good)
          if (good.length < files.length) setError(`${files.length - good.length}개는 지원하지 않는 형식이라 올리지 못했어요.`)
        } catch (err) { console.error(err); setError((err as Error).name === 'QuotaExceededError' ? '저장 공간이 부족해요. 앨범에서 사진을 정리해 주세요.' : '그림을 저장하지 못했어요. 다른 파일로 해 보세요.') }
        setBusy(false)
      }} />
      <Button icon="plus" color="sky" disabled={busy} onClick={() => ref.current?.click()}>{busy ? '저장하는 중' : children}</Button>
      {error && <p role="alert" className="mt-2 text-lg text-danger">{error}</p>}
    </div>
  )
}
/** 순서 바꾸기, 켜고 끄기, 지우기가 있는 목록 */
export function OrderList<T extends { id: string; name: string; on: boolean }>({ items, onChange, picture, extra }: { items: T[]; onChange: (v: ListItem[]) => void; picture: (v: T) => ReactNode; extra?: (v: T) => ReactNode }) {
  const list = items.map(({ id, on }) => ({ id, on }))
  const swap = (i: number, k: number) => { const n = [...list];[n[i], n[k]] = [n[k], n[i]]; onChange(n) }
  const arrow = 'grid size-11 place-items-center rounded-xl border-2 border-line bg-white disabled:opacity-30'
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,430px),1fr))] gap-3">
      {items.map((v, i) => (
        <li key={v.id} className={`flex items-center gap-3 rounded-2xl border-2 border-line bg-white p-2 ${v.on ? '' : 'bg-white/50'}`}>
          <div className={`h-18 w-20 shrink-0 overflow-hidden rounded-xl ${v.on ? '' : 'opacity-40 grayscale'}`}>{picture(v)}</div>
          <div className="min-w-0 flex-1">{extra?.(v) ?? <span className="block truncate text-xl">{v.name}</span>}</div>
          <button type="button" aria-label={`${v.name} 앞으로`} className={arrow} disabled={i === 0} onClick={() => swap(i, i - 1)}><Icon name="up" /></button>
          <button type="button" aria-label={`${v.name} 뒤로`} className={arrow} disabled={i === items.length - 1} onClick={() => swap(i, i + 1)}><Icon name="down" /></button>
          <Switch label={`${v.name} 보이기`} on={v.on} onChange={(on) => onChange(list.map((x) => (x.id === v.id ? { ...x, on } : x)))} />
        </li>
      ))}
    </ul>
  )
}

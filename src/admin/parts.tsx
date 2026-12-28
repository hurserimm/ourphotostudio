import { useRef, useState, type ReactNode } from 'react'
import type { ListItem } from '../lib/settings.ts'
import { Button, Icon, Round } from '../ui/kit.tsx'

export const Section = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <section>
    <h2 className="ruled inline-block pr-6 pb-3 text-3xl font-light">{title}</h2>
    {note && <p className="note mt-2 text-base leading-relaxed text-soft">{note}</p>}
    <div className="mt-4 flex flex-col gap-4">{children}</div>
  </section>
)
export const Row = ({ label, note, children }: { label: string; note?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-x-6 gap-y-1 max-sm:flex-col max-sm:items-start">
    <div className="min-w-0"><div className="text-2xl">{label}</div>{note && <div className="note text-base leading-snug text-soft">{note}</div>}</div>
    <div className="shrink-0 max-sm:w-full">{children}</div>
  </div>
)
/** 네모 칸에 체크하기 */
export const Switch = ({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className="draw relative grid size-13 shrink-0 place-items-center">
    <span className="sketch size-9" />{on && <Icon name="check" className="animate-pop absolute -top-1.5 left-1 size-13" />}
  </button>
)
export const Toggle = (p: { label: string; note?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => <Row label={p.label} note={p.note}><Switch {...p} /></Row>
export function Segments<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-x-1">
      {options.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)} className={`draw min-h-13 min-w-13 px-1.5 text-2xl leading-none ${v === value ? 'picked' : 'border-[12px] border-transparent text-soft'}`}>{t}</button>)}
    </div>
  )
}
/** 그림 아래에서 숫자를 늘리고 줄이기 */
export const Counter = ({ pic, title, text, onLess, onMore, canLess, canMore, note }: { pic: string; title: string; text: string; onLess: () => void; onMore: () => void; canLess: boolean; canMore: boolean; note?: string }) => (
  <div className="flex w-60 flex-col items-center text-center" role="group" aria-label={title}>
    <Icon name={pic} className="size-24" />
    <div className="mt-1 text-2xl">{title}</div>
    <div className="flex items-center gap-1"><Round icon="minus" label={`${title} 줄이기`} disabled={!canLess} onClick={onLess} /><output className="min-w-24 text-5xl leading-none font-light">{text}</output><Round icon="plus" label={`${title} 늘리기`} disabled={!canMore} onClick={onMore} /></div>
    {note && <p className="note text-sm text-soft">{note}</p>}
  </div>
)
export const Slider = ({ label, note, value, min = 0, max = 1, step = 0.01, show, onChange }: { label: string; note?: string; value: number; min?: number; max?: number; step?: number; show?: string; onChange: (v: number) => void }) => (
  <label className="block"><span className="flex justify-between text-2xl">{label}<span className="text-soft">{show ?? `${Math.round(value * 100)}%`}</span></span>{note && <span className="note block text-base text-soft">{note}</span>}<input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></label>
)
export const Text = ({ label, value, onChange, placeholder, max = 30 }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; max?: number }) => (
  <label className="flex flex-col text-2xl">{label}<input className="field text-xl" value={value} placeholder={placeholder} maxLength={max} onChange={(e) => onChange(e.target.value)} /></label>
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
      <Button icon="plus" disabled={busy} onClick={() => ref.current?.click()}>{busy ? '저장하는 중' : children}</Button>
      {error && <p role="alert" className="note mt-2 text-base text-danger">{error}</p>}
    </div>
  )
}
type Item = { id: string; name: string; on: boolean }
type ListProps<T> = { items: T[]; onChange: (v: ListItem[]) => void; picture: (v: T) => ReactNode; onRemove: (v: T) => void; canRemove?: (v: T) => boolean }
/** 그림을 눌러 켜고 끄고, 휴지통으로 지우는 간단한 목록 */
export const Gallery = <T extends Item>({ items, onChange, picture, onRemove, canRemove = () => true }: ListProps<T>) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(122px,1fr))] gap-x-3 gap-y-4">
    {items.map((v) => (
      <li key={v.id} className="relative flex flex-col items-center text-center">
        <button type="button" role="switch" aria-checked={v.on} aria-label={`${v.name} 보이기`} onClick={() => onChange(items.map(({ id, on }) => ({ id, on: id === v.id ? !on : on })))} className={`draw relative h-28 w-full ${v.on ? '' : 'opacity-30 grayscale'}`}>
          {picture(v)}{v.on && <Icon name="check" className="absolute -top-3 right-0 size-10" />}
        </button>
        <span className="flex w-full items-center justify-center text-lg"><span className="truncate">{v.name}</span>{canRemove(v) && <Round icon="trash" label={`${v.name} 지우기`} className="size-10" onClick={() => onRemove(v)} />}</span>
      </li>
    ))}
  </ul>
)
/** 순서와 이름까지 바꾸는 자세한 목록 */
export function OrderList<T extends Item>({ items, onChange, picture, extra, onRemove, canRemove = () => true }: ListProps<T> & { extra?: (v: T) => ReactNode }) {
  const list = items.map(({ id, on }) => ({ id, on }))
  const swap = (i: number, k: number) => { const n = [...list];[n[i], n[k]] = [n[k], n[i]]; onChange(n) }
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,440px),1fr))] gap-x-8 gap-y-3">
      {items.map((v, i) => (
        <li key={v.id} className="flex items-center gap-1">
          <div className={`h-20 w-22 shrink-0 ${v.on ? '' : 'opacity-30 grayscale'}`}>{picture(v)}</div>
          <div className="min-w-0 flex-1 px-2">{extra?.(v) ?? <span className="block truncate text-2xl">{v.name}</span>}</div>
          <Round icon="up" label={`${v.name} 앞으로`} className="size-10" disabled={i === 0} onClick={() => swap(i, i - 1)} />
          <Round icon="down" label={`${v.name} 뒤로`} className="size-10" disabled={i === items.length - 1} onClick={() => swap(i, i + 1)} />
          {canRemove(v) ? <Round icon="trash" label={`${v.name} 지우기`} className="size-10" onClick={() => onRemove(v)} /> : <span className="size-10" />}
          <Switch label={`${v.name} 보이기`} on={v.on} onChange={(on) => onChange(list.map((x) => (x.id === v.id ? { ...x, on } : x)))} />
        </li>
      ))}
    </ul>
  )
}

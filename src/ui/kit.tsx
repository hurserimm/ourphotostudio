import { useEffect, useRef, useState, type ReactNode } from 'react'
import { settingsStore } from '../lib/db.ts'
import { stepsFor, type Step } from '../lib/settings.ts'
import { sfx, speak } from '../lib/sound.ts'
import { sticker } from '../lib/util.ts'

export type Color = 'sun' | 'pink' | 'sky' | 'leaf' | 'cream'
export const Pic = ({ name, className = '' }: { name: string; className?: string }) => (
  <img src={sticker(name)} alt="" draggable={false} className={`object-contain ${className}`} />
)

const LINES: Record<string, string> = {
  prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12.5l4.5 4.5L19 7.5', close: 'M6 6l12 12M18 6L6 18',
  pause: 'M9 6v12M15 6v12', play: 'M8 5.5l10 6.5-10 6.5z', zoom: 'M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L20 20M10.5 8v5M8 10.5h5',
  gear: 'M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  undo: 'M8 5L4 9l4 4M4 9h9a6 6 0 010 12h-3', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', turn: 'M19 12a7 7 0 11-2-5M19 4v4h-4', turnBack: 'M5 12a7 7 0 102-5M5 4v4h4',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', swap: 'M4 8h13l-3-3M20 16H7l3 3',
  pen: 'M4 20l1-4L16 5l3 3L8 19z', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', down2: 'M12 4v11M8 11l4 4 4-4M5 20h14',
}
export const Icon = ({ name, className = 'size-7' }: { name: keyof typeof LINES; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={LINES[name]} /></svg>
)

type ButtonProps = { onClick?: () => void; children?: ReactNode; pic?: string; icon?: string; iconEnd?: string; color?: Color; big?: boolean; disabled?: boolean; className?: string; label?: string }
export function Button({ onClick, children, pic, icon, iconEnd, color = 'sun', big, disabled, className = '', label }: ButtonProps) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={() => { sfx.pop(); onClick?.() }}
      className={`clay c-${color} inline-flex items-center justify-center gap-2 rounded-full leading-none whitespace-nowrap ${big ? 'px-8 py-3 text-3xl tiny:px-5 tiny:py-2.5 tiny:text-2xl' : 'min-h-14 px-5 py-2 text-2xl max-sm:px-4 max-sm:text-xl'} ${className}`}>
      {icon && <Icon name={icon} />}
      {pic && <Pic name={pic} className={big ? 'size-16 max-sm:size-12' : 'size-10 max-sm:size-8'} />}
      {children}
      {iconEnd && <Icon name={iconEnd} />}
    </button>
  )
}
export const Round = ({ icon, label, onClick, color = 'cream', className = 'size-14 tiny:size-12', disabled }: { icon: string; label: string; onClick: () => void; color?: Color; className?: string; disabled?: boolean }) => (
  <button type="button" aria-label={label} title={label} disabled={disabled} onClick={() => { sfx.pop(); onClick() }} className={`clay c-${color} grid shrink-0 place-items-center rounded-full ${className}`}><Icon name={icon} /></button>
)

const STEP_PICS: Record<Exclude<Step, 'home'>, string> = { background: 'picture', frame: 'frame', capture: 'camera', select: 'heart', decorate: 'palette', done: 'photo' }
export function Screen({ step, title, say = title, children, footer }: { step: Step; title: string; say?: string; children: ReactNode; footer?: ReactNode }) {
  const steps = stepsFor(settingsStore.use()).filter((s): s is Exclude<Step, 'home'> => s !== 'home')
  const at = steps.findIndex((s) => s === step)
  useEffect(() => speak(say), [say])
  return (
    <main className="screen felt">
      <header className="flex shrink-0 items-center justify-between gap-4 px-5 pt-3 pb-1 max-sm:flex-col-reverse max-sm:gap-1">
        <h1 className="text-[clamp(1.5rem,4.2vmin,2.7rem)] leading-tight">{title}</h1>
        <ol className="flex gap-1.5" aria-label={`${steps.length}단계 중 ${at + 1}단계`}>
          {steps.map((s, i) => (
            <li key={s} className={`grid place-items-center rounded-full transition-all ${i === at ? 'size-12 bg-cream shadow-md ring-4 ring-pink max-sm:size-10' : `size-10 max-sm:size-8 ${i < at ? '' : 'opacity-35 grayscale'}`}`}><Pic name={STEP_PICS[s]} className="size-8 max-sm:size-6" /></li>
          ))}
        </ol>
      </header>
      <div className="min-h-0 flex-1">{children}</div>
      {footer && <footer className="flex shrink-0 items-center justify-between gap-3 px-5 pt-2 pb-5">{footer}</footer>}
    </main>
  )
}
export const Checked = ({ n }: { n?: number }) => (
  <span className="animate-pop absolute -top-2 -right-2 z-10 grid size-12 place-items-center rounded-full bg-pinkd text-2xl text-white shadow-md ring-4 ring-white max-sm:size-10">{n ?? <Icon name="check" />}</span>
)
export const cardClass = (on: boolean) => `relative rounded-3xl bg-cream p-1.5 shadow-md transition-transform active:scale-95 ${on ? 'ring-[6px] ring-pinkd' : 'ring-2 ring-line'}`

export function Modal({ children, onClose, label, wide }: { children: ReactNode; onClose?: () => void; label: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose?.() }}
      className={`patch animate-pop m-auto max-h-[94dvh] overflow-visible p-0 text-ink backdrop:bg-[#4a3a35]/55 ${wide ? 'w-[min(94vw,980px)]' : 'w-[min(92vw,500px)]'}`}>
      {onClose && <Round icon="close" label="닫기" onClick={onClose} className="absolute! -top-4 -right-3 z-20 size-13" />}
      <div className="scroll relative z-10 max-h-[92dvh] p-7 max-sm:p-5">{children}</div>
    </dialog>
  )
}
export function Confirm({ pic, text, yes, no = '아니야', onYes, onNo }: { pic: string; text: string; yes: string; no?: string; onYes: () => void; onNo: () => void }) {
  useEffect(() => speak(text), [text])
  return (
    <Modal label={text} onClose={onNo}>
      <div className="flex flex-col items-center gap-5 text-center">
        <Pic name={pic} className="size-28" />
        <p className="text-3xl leading-snug">{text}</p>
        <div className="flex flex-wrap justify-center gap-4"><Button color="cream" icon="prev" onClick={onNo}>{no}</Button><Button color="pink" icon="check" onClick={onYes}>{yes}</Button></div>
      </div>
    </Modal>
  )
}

export function useBlobUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) return setUrl('')
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

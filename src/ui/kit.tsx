import { useEffect, useRef, useState, type ReactNode } from 'react'
import { settingsStore } from '../lib/db.ts'
import { stepsFor, type Step } from '../lib/settings.ts'
import { sfx, speak } from '../lib/sound.ts'
import { art, sticker } from '../lib/util.ts'

export const Pic = ({ name, className = '' }: { name: string; className?: string }) => <img src={sticker(name)} alt="" draggable={false} className={`object-contain ${className}`} />
/** 작게 볼 때도 연필선이 또렷한 그림 */
export const Icon = ({ name, className = 'size-8' }: { name: string; className?: string }) => <img src={art(`i/${name}`)} alt="" draggable={false} className={`shrink-0 object-contain ${className}`} />

type ButtonProps = { onClick?: () => void; children?: ReactNode; pic?: string; icon?: string; disabled?: boolean; className?: string }
/** pic: 그림이 버튼이 되고 아래에 손글씨가 붙습니다. pic이 없으면 연필로 그린 네모 안의 글씨입니다. */
export function Button({ onClick, children, pic, icon, disabled, className = '' }: ButtonProps) {
  const press = () => { sfx.pop(); onClick?.() }
  if (pic) return (
    <button type="button" disabled={disabled} onClick={press} className={`draw flex shrink-0 flex-col items-center px-4 text-2xl leading-none whitespace-nowrap tiny:px-1.5 tiny:text-xl ${className}`}>
      <Pic name={pic} className="size-[clamp(3.2rem,10.5dvh,6rem)]" />{children}
    </button>
  )
  return <button type="button" disabled={disabled} onClick={press} className={`draw sketch inline-flex items-center justify-center gap-2 px-2 text-xl leading-tight whitespace-nowrap ${className}`}>{icon && <Icon name={icon} className="size-7" />}{children}</button>
}
export const Round = ({ icon, label, onClick, className = 'size-14 tiny:size-12', disabled }: { icon: string; label: string; onClick: () => void; className?: string; disabled?: boolean }) => (
  <button type="button" aria-label={label} title={label} disabled={disabled} onClick={() => { sfx.pop(); onClick() }} className={`draw grid shrink-0 place-items-center p-1 ${className}`}><Icon name={icon} className="size-full" /></button>
)

/** 여백에 놓는 작은 낙서: 이름, 가로 %, 세로 %, 크기(px), 기울기 */
export type Doodle = [string, number, number, number, number]
export const Doodles = ({ list }: { list: Doodle[] }) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden tiny:hidden" aria-hidden="true">
    {list.map(([name, x, y, w, rot], i) => (
      <span key={i} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: w, transform: `translate(-50%, -50%) rotate(${rot}deg)` }}>
        <Icon name={name} className={`w-full ${/star|sparkle/.test(name) ? 'animate-twinkle' : ''}`} />
      </span>
    ))}
  </div>
)

const STEP_PICS: Record<Exclude<Step, 'home'>, string> = { background: 'picture', frame: 'frame', capture: 'camera', select: 'heartphoto', decorate: 'pencils', done: 'photo' }
export function Screen({ step, title, say = title, children, footer, doodles = [] }: { step: Step; title: string; say?: string; children: ReactNode; footer?: ReactNode; doodles?: Doodle[] }) {
  const steps = stepsFor(settingsStore.use()).filter((s): s is Exclude<Step, 'home'> => s !== 'home')
  const at = steps.findIndex((s) => s === step)
  useEffect(() => speak(say), [say])
  return (
    <main className="screen animate-page origin-left overflow-hidden">
      <Doodles list={doodles} />
      <header className="relative flex shrink-0 items-center justify-between gap-4 px-8 pt-4 pb-1 tiny:px-4 tiny:pt-2 max-sm:flex-col-reverse max-sm:gap-0">
        <h1 className="text-[clamp(1.7rem,5vmin,3.1rem)] leading-tight font-light tracking-[0.08em] max-sm:text-center max-sm:tracking-[0.04em]">{title}</h1>
        <ol className="flex items-center gap-3 tiny:gap-1.5" aria-label={`${steps.length}단계 중 ${at + 1}단계`}>
          {steps.map((s, i) => <li key={s} className={i === at ? 'ruled pb-2' : i < at ? 'opacity-70' : 'opacity-35 grayscale'}><Icon name={STEP_PICS[s]} className={i === at ? 'size-13 tiny:size-9' : 'size-9 tiny:size-7'} /></li>)}
        </ol>
      </header>
      <div className="relative min-h-0 flex-1">{children}</div>
      {footer && <footer className="relative flex shrink-0 items-center justify-between gap-3 px-8 pt-1 pb-4 tiny:px-3 tiny:pb-2">{footer}</footer>}
    </main>
  )
}
/** 빨간 색연필로 체크를 그립니다 */
export const Checked = ({ n }: { n?: number }) => (
  <span className="pointer-events-none absolute -top-5 -right-4 z-10 size-16 tiny:-top-3 tiny:-right-3 tiny:size-12">
    {n ? <span className="animate-pop absolute inset-1.5 grid place-items-center bg-contain text-3xl tiny:text-2xl" style={{ backgroundImage: `url(${art('i/sun')})`, backgroundSize: '165%', backgroundPosition: 'center' }}>{n}</span> : (
      <svg viewBox="0 0 64 64" className="size-full" fill="none" stroke="#b7503f" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path pathLength="1" strokeDasharray="1" className="animate-draw" strokeWidth="5" d="M10 33C15 38 20 45 25 53C32 37 43 21 57 9" />
        <path pathLength="1" strokeDasharray="1" className="animate-draw" strokeWidth="2" opacity=".55" d="M12 31C17 37 22 44 26 50C34 35 44 20 55 11" />
      </svg>
    )}
  </span>
)
export const cardClass = (on: boolean) => `draw ${on ? 'picked scale-[1.03]' : 'border-[12px] border-transparent odd:-rotate-1 even:rotate-1'} relative`

export function Modal({ children, onClose, label, wide }: { children: ReactNode; onClose?: () => void; label: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose?.() }}
      className={`sketch animate-pop m-auto max-h-[94dvh] overflow-visible bg-white p-0 text-ink backdrop:bg-white/80 ${wide ? 'w-[min(94vw,980px)]' : 'w-[min(92vw,500px)]'}`}>
      <Icon name="tape" className="pointer-events-none absolute -top-13 left-1/2 z-20 w-28 -translate-x-1/2 -rotate-2" />
      {onClose && <Round icon="close" label="닫기" onClick={onClose} className="absolute! top-0 right-0 z-20 size-13" />}
      <div className="scroll relative z-10 max-h-[90dvh] p-7 max-sm:p-4">{children}</div>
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
        <div className="flex flex-wrap justify-center gap-12"><Button pic="prev" onClick={onNo}>{no}</Button><Button pic="check" onClick={onYes}>{yes}</Button></div>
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

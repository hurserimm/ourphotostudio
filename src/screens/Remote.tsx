import { useEffect, useState } from 'react'
import { command, connect, link } from '../lib/remote.ts'
import { Icon, Pic, Round } from '../ui/kit.tsx'

/** 휴대폰 리모컨. 카메라 권한도, 사진도 필요 없습니다. */
export function RemoteApp({ room }: { room: string }) {
  const { status, hostOnline, state: h } = link.use()
  const [sent, setSent] = useState(false)
  useEffect(() => connect('remote', room), [room])
  useEffect(() => { setSent(false) }, [h])
  useEffect(() => {
    if (!sent) return
    const t = setTimeout(() => setSent(false), 1500)
    return () => clearTimeout(t)
  }, [sent])
  const online = status === 'online' && hostOnline
  const left = Math.max(0, h.total - h.taken)
  const can = online && h.phase === 'idle' && h.ready && !h.paused && left > 0 && !sent
  const text = status !== 'online' ? '연결하고 있어요' : !hostOnline ? '사진관 기기를 기다리고 있어요' : h.phase === 'away' ? '사진 찍는 화면을 기다리고 있어요' : !h.ready ? '카메라를 준비하고 있어요' : h.paused ? '잠깐 쉬고 있어요' : { idle: '눌러서 찰칵!', count: '포즈!', snap: '찰칵!', review: '찰칵! 잘 찍혔어요', gap: '다음 포즈!' }[h.phase]
  return (
    <main className="screen felt items-center justify-between gap-3 p-5 text-center">
      <p role="status" className={`flex items-center gap-2 rounded-full px-5 py-2 text-xl ${online ? 'bg-leaf' : 'bg-cream'}`}><i className={`size-4 rounded-full ${online ? 'bg-[#3f7d22]' : 'bg-[#c9b18a]'}`} />{online ? '사진관과 연결됐어요' : '연결 안 됨'}</p>
      <h1 className="text-3xl">{text}</h1>
      <button type="button" disabled={!can} aria-label="사진 찍기" onClick={() => { navigator.vibrate?.(60); setSent(true); command('shutter') }} className={`clay c-pink grid aspect-square w-[min(78vw,46dvh)] place-items-center rounded-full ${online && ['count', 'snap', 'review', 'gap'].includes(h.phase) ? 'keep' : ''}`}>
        {h.phase === 'count' && online ? <span key={h.count} className="animate-beat text-[9rem] leading-none text-white [-webkit-text-stroke:5px_#d86a89] [paint-order:stroke_fill]">{h.count}</span> : <Pic name="camera" className="w-3/5" />}
      </button>
      <div className="flex min-h-7 flex-wrap justify-center gap-2" aria-hidden="true">{h.phase === 'count' && Array.from({ length: h.timer }, (_, i) => <i key={i} className={`size-5 rounded-full ${i < h.count ? 'bg-pinkd' : 'bg-line'}`} />)}</div>
      <div className="flex w-full max-w-md items-center justify-between gap-4">
        <div>
          <p className="text-2xl">{h.phase === 'away' ? '' : `${left}번 남았어요`}</p>
          <div className="mt-1 flex gap-1.5">{Array.from({ length: h.total }, (_, i) => <span key={i} className={`grid size-8 place-items-center rounded-lg border-2 ${i < h.taken ? 'border-pinkd bg-pink' : 'border-dashed border-[#dcc296]'}`}>{i < h.taken && <Icon name="check" className="size-5" />}</span>)}</div>
        </div>
        <Round icon={h.paused ? 'play' : 'pause'} label={h.paused ? '다시 시작' : '잠깐 멈춤'} color={h.paused ? 'leaf' : 'cream'} className="size-18" disabled={!online || h.phase === 'away' || (h.phase === 'idle' && !h.paused)} onClick={() => command(h.paused ? 'resume' : 'pause')} />
      </div>
    </main>
  )
}

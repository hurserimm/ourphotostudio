import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { startCamera, useCamera } from '../lib/camera.ts'
import { ChromaKeyer } from '../lib/chroma.ts'
import { settingsStore } from '../lib/db.ts'
import { coverRect } from '../lib/layout.ts'
import type { Shot } from '../lib/session.ts'
import { loadImage, randomId, toBlob } from '../lib/util.ts'
import { Button, Pic } from './kit.tsx'

export type LiveHandle = { capture: () => Promise<Shot> }
type Props = { aspect: number; bgUrl: string; ref?: Ref<LiveHandle>; onPick?: (hex: string) => void }

/** 화면에 보이는 캔버스를 그대로 사진으로 저장하므로 미리보기와 사진이 항상 같습니다. */
export function LiveView({ aspect, bgUrl, ref, onPick }: Props) {
  const cam = useCamera()
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const draw = useRef<() => boolean>(() => false)

  useEffect(() => {
    const v = video.current!
    v.srcObject = cam.stream
    if (!cam.stream) return
    const play = () => { if (document.visibilityState === 'visible') v.play().catch(() => {}) }
    play()
    document.addEventListener('visibilitychange', play)
    return () => document.removeEventListener('visibilitychange', play)
  }, [cam.stream])

  useEffect(() => {
    let scene: HTMLImageElement | null = null, keyer: ChromaKeyer | null = null, gone = false, raf = 0
    if (bgUrl) {
      keyer = new ChromaKeyer()
      loadImage(bgUrl).then((i) => { if (!gone) scene = i }, () => {})
    }
    draw.current = () => {
      const v = video.current, out = canvas.current
      if (!v || !out || v.readyState < 2 || !v.videoWidth) return false
      const s = settingsStore.get(), mirror = s.mirror && !cam.back
      const crop = coverRect(v.videoWidth, v.videoHeight, aspect)
      const w = Math.round(crop.w), h = Math.round(crop.h)
      if (out.width !== w || out.height !== h) { out.width = w; out.height = h }
      const c = out.getContext('2d')!
      if (scene && keyer?.render(v, scene, crop, mirror, s.chroma)) c.drawImage(keyer.canvas, 0, 0)
      else {
        c.save()
        if (mirror) { c.translate(w, 0); c.scale(-1, 1) }
        c.drawImage(v, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h)
        c.restore()
      }
      return true
    }
    const loop = () => { draw.current(); raf = requestAnimationFrame(loop) }
    loop()
    return () => { gone = true; cancelAnimationFrame(raf); keyer?.dispose() }
  }, [aspect, bgUrl, cam.back])

  useImperativeHandle(ref, () => ({
    capture: async () => {
      if (!draw.current()) throw new Error('카메라가 아직 준비되지 않았어요')
      const url = URL.createObjectURL(await toBlob(canvas.current!))
      return { id: randomId(), url, img: await loadImage(url) }
    },
  }), [])

  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current!, r = c.getBoundingClientRect()
    const x = Math.round(((e.clientX - r.left) / r.width) * c.width), y = Math.round(((e.clientY - r.top) / r.height) * c.height)
    const d = c.getContext('2d')!.getImageData(Math.max(0, x - 4), Math.max(0, y - 4), 9, 9).data
    const sum = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k]
    onPick?.('#' + sum.map((v) => Math.round(v / 81).toString(16).padStart(2, '0')).join(''))
  }
  const live = cam.status === 'live'
  return (
    <div className="fitbox relative size-full overflow-hidden rounded-[28px] bg-[#5b4a45]">
      {bgUrl && <img src={bgUrl} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl" />}
      <video ref={video} muted playsInline className={`absolute inset-0 size-full scale-110 object-cover opacity-50 blur-xl ${bgUrl ? 'invisible' : ''}`} />
      <canvas ref={canvas} data-testid="live" onPointerDown={onPick ? pick : undefined}
        style={{ aspectRatio: aspect, width: `min(100cqw, calc(100cqh * ${aspect}))` }}
        className={`relative block rounded-[22px] shadow-[0_0_0_5px_#fff] ${live ? '' : 'invisible'} ${onPick ? 'cursor-crosshair' : ''}`} />
      {!live && (
        <div className="absolute inset-0 grid place-items-center bg-[#fff3dc] p-6 text-center">
          <div className="flex max-w-lg flex-col items-center gap-4" role={cam.status === 'error' ? 'alert' : 'status'}>
            <Pic name="camera" className={`size-28 max-h-[22dvh] ${cam.status === 'error' ? 'grayscale' : 'animate-bob'}`} />
            <p className="text-2xl leading-snug">{cam.status === 'error' ? cam.message : '카메라를 켜고 있어요'}</p>
            {cam.status === 'error' && <Button pic="again" color="sky" onClick={() => void startCamera()}>다시 연결하기</Button>}
          </div>
        </div>
      )}
    </div>
  )
}

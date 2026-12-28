import { useEffect, useRef, type ReactNode } from 'react'
import { settingsStore } from '../lib/db.ts'
import { drawFrame, prepareFrame, type Frame } from '../lib/frames.ts'
import type { Layout } from '../lib/layout.ts'
import { loadImage, sticker } from '../lib/util.ts'

type Props = { frame: Frame; layout: Layout; photos?: (HTMLImageElement | null | undefined)[]; width?: number; className?: string; children?: ReactNode }
const NONE: NonNullable<Props['photos']> = []
/** 저장되는 사진과 같은 그리기 코드를 쓰는 액자 미리보기 */
export function FrameCanvas({ frame, layout, photos = NONE, width = 700, className = '', children }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const settings = settingsStore.use()
  useEffect(() => {
    let gone = false
    Promise.all([prepareFrame(frame), loadImage(sticker('child'))]).then(([prepared, placeholder]) => {
      const el = ref.current
      if (gone || !el) return
      const k = width / layout.w
      el.width = width
      el.height = Math.round(layout.h * k)
      const c = el.getContext('2d')!
      c.scale(k, k)
      c.imageSmoothingQuality = 'high'
      drawFrame(c, { frame, layout, prepared, settings, photos, date: new Date(), placeholder })
    }, () => {})
    return () => { gone = true }
  }, [frame, layout, photos, width, settings])
  return (
    <div className={`relative overflow-hidden shadow-[0_1px_5px_rgb(57_55_51/0.22)] ${className}`} style={{ aspectRatio: layout.w / layout.h }}>
      <canvas ref={ref} className="block size-full" />
      {children}
    </div>
  )
}
export const fitStyle = (l: Layout) => ({ width: `min(100cqw, calc(100cqh * ${l.w / l.h}))` })

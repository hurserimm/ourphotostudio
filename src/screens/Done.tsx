import { useCallback, useEffect, useState } from 'react'
import { album, settingsStore } from '../lib/db.ts'
import { composeFinal } from '../lib/frames.ts'
import { currentFrame, dropFinal, goHome, session } from '../lib/session.ts'
import { sfx, speak } from '../lib/sound.ts'
import { art, canShare, download, fileName, makeCanvas, randomId, share, toBlob } from '../lib/util.ts'
import { Button, Pic, Screen } from '../ui/kit.tsx'
import { PinDialog } from '../ui/PinDialog.tsx'
import { clearPrint, PrintDialog } from '../ui/PrintDialog.tsx'

export function DoneScreen() {
  const s = settingsStore.use(), { final } = session.use()
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [dialog, setDialog] = useState<'pin' | 'print' | null>(null)

  const make = useCallback(async () => {
    setError('')
    const { shots, picks, decor } = session.get(), at = Date.now()
    try {
      const canvas = await composeFinal({ ...currentFrame(), settings: settingsStore.get(), photos: picks.map((id) => shots.find((v) => v.id === id)?.img), decor, date: new Date(at) })
      const blob = await toBlob(canvas, `image/${settingsStore.get().save.format}`)
      if (session.get().step !== 'done') return
      dropFinal()
      session.set({ final: { blob, url: URL.createObjectURL(blob), w: canvas.width, h: canvas.height, at, saved: false } })
      sfx.printer()
      setTimeout(sfx.done, 1700)
    } catch (e) { console.error(e); setError('사진을 만들지 못했어요. 다시 해 볼까?') }
  }, [])
  useEffect(() => { void make() }, [make])

  const save = async () => {
    if (!final) return
    const name = fileName(s.studioName, final.at, final.blob.type)
    try {
      if (!final.saved) {
        const k = 360 / Math.max(final.w, final.h), t = makeCanvas(final.w * k, final.h * k)
        t.getContext('2d')!.drawImage(await createImageBitmap(final.blob), 0, 0, t.width, t.height)
        await album.add({ id: randomId(), createdAt: final.at, blob: final.blob, thumb: await toBlob(t, 'image/jpeg', 0.85), w: final.w, h: final.h })
        session.set({ final: { ...final, saved: true } })
      }
      setNote('사진을 저장했어요!')
      speak('사진을 저장했어요!')
    } catch (e) {
      console.error(e)
      setNote('앨범에 저장하지 못했어요. 선생님께 저장 공간을 확인해 달라고 말해 줘!')
      if (!s.save.download) return
    }
    if (s.save.download) download(final.blob, name)
  }
  const send = () => final && share(final.blob, fileName(s.studioName, final.at, final.blob.type)).catch(() => setNote('사진을 보내지 못했어요.'))
  const home = () => { clearPrint(); goHome() }
  return (
    <Screen step="done" doodles={[['starline', 12, 30, 34, 10], ['sparkle', 20, 48, 40, 0], ['heart', 10, 62, 40, -14], ['starline', 88, 28, 30, -12], ['sparkle', 80, 44, 36, 12], ['moon', 90, 60, 74, 8], ['starline', 17, 74, 24, 20]]} title="짜잔! 우리 사진이 완성됐어요!" footer={
      <div className="flex w-full flex-wrap items-center justify-center gap-x-10 gap-y-1 max-sm:gap-x-4">
        {s.features.decorate && <Button pic="pencils" onClick={() => { dropFinal(); session.set({ step: 'decorate' }) }}>다시 꾸미기</Button>}
        {s.features.save && <Button pic="envelope" disabled={!final} onClick={() => void save()}>사진 저장하기</Button>}
        {s.features.save && final?.saved && canShare(final.blob) && <Button pic="share" onClick={send}>사진첩으로 보내기</Button>}
        {s.features.print && <Button pic="printer" disabled={!final} onClick={() => setDialog(s.print.approval ? 'pin' : 'print')}>사진 인화하기</Button>}
        <Button pic="house" onClick={home}>처음으로</Button>
      </div>}>
      <div className="relative flex h-full flex-col items-center px-5 pt-1">
        <img src={art('slot')} alt="" className="relative z-10 h-[clamp(48px,11dvh,96px)] w-[min(86vw,560px)] shrink-0" />
        <div className="fitbox -mt-[clamp(14px,3.2dvh,30px)] w-full flex-1 overflow-hidden px-4 pb-3">
          {final && <img key={final.url} src={final.url} alt="완성된 우리 사진" data-testid="final" className="animate-print shadow-md" style={{ width: `min(100cqw, calc(100cqh * ${final.w / final.h}))` }} />}
          {!final && !error && <Pic name="camera" className="animate-bob size-32" />}
          {error && <div role="alert" className="flex flex-col items-center gap-4 text-2xl">{error}<Button pic="again" onClick={() => void make()}>다시 만들기</Button></div>}
        </div>
        <p role="status" className="min-h-8 text-center text-xl">{note}</p>
      </div>
      {dialog === 'pin' && <PinDialog title="선생님, 인화해도 될까요?" onClose={() => setDialog(null)} onOk={() => setDialog('print')} />}
      {dialog === 'print' && final && <PrintDialog url={final.url} aspect={final.w / final.h} onClose={() => setDialog(null)} />}
    </Screen>
  )
}

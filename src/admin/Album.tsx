import { zip } from 'fflate'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { album, settingsStore, type AlbumPhoto } from '../lib/db.ts'
import { dayText, download, fileName } from '../lib/util.ts'
import { Button, Checked, Confirm, Modal, Pic, useBlobUrl } from '../ui/kit.tsx'
import { PrintDialog } from '../ui/PrintDialog.tsx'
import { Section } from './parts.tsx'

const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)}GB` : `${Math.max(0.1, n / 1e6).toFixed(1)}MB`)
function Thumb({ photo, picked, selecting, onClick }: { photo: AlbumPhoto; picked: boolean; selecting: boolean; onClick: () => void }) {
  const url = useBlobUrl(photo.thumb)
  return (
    <button type="button" aria-pressed={selecting ? picked : undefined} aria-label={`${new Date(photo.createdAt).toLocaleTimeString('ko-KR')} 사진`} onClick={onClick} className={`relative rounded-2xl bg-white p-1.5 ${picked ? 'ring-[5px] ring-pinkd' : 'ring-1 ring-line'}`}>
      {picked && <Checked />}{url && <img src={url} alt="" className="h-44 w-full object-contain" />}
      <span className="block py-1 text-base text-soft">{new Date(photo.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</span>
    </button>
  )
}
function Viewer({ photo, onClose, onDelete }: { photo: AlbumPhoto; onClose: () => void; onDelete: () => void }) {
  const url = useBlobUrl(photo.blob), s = settingsStore.use()
  const [print, setPrint] = useState(false)
  if (print) return <PrintDialog teacher url={url} aspect={photo.w / photo.h} onClose={() => setPrint(false)} />
  return (
    <Modal label="사진 크게 보기" onClose={onClose} wide>
      <div className="flex flex-col items-center gap-4">
        {url && <img src={url} alt="" className="max-h-[66dvh] object-contain shadow-lg" />}
        <div className="flex flex-wrap justify-center gap-3">
          <Button color="leaf" icon="down2" onClick={() => download(photo.blob, fileName(s.studioName, photo.createdAt, photo.blob.type))}>내려받기</Button>
          <Button color="sky" pic="printer" onClick={() => setPrint(true)}>인화하기</Button>
          <Button color="cream" icon="trash" onClick={onDelete}>지우기</Button>
        </div>
      </div>
    </Modal>
  )
}
export function AlbumTab() {
  const s = settingsStore.use()
  const [photos, setPhotos] = useState<AlbumPhoto[] | null>(null)
  const [error, setError] = useState('')
  const [day, setDay] = useState('')
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState(new Set<string>())
  const [open, setOpen] = useState<AlbumPhoto | null>(null)
  const [ask, setAsk] = useState<{ text: string; run: () => Promise<void> } | null>(null)
  const [space, setSpace] = useState({ used: 0, total: 0, kept: false })
  const [packing, setPacking] = useState(false)
  const load = useCallback(async () => {
    try { setPhotos(await album.list()) } catch { setPhotos([]); setError('앨범을 열지 못했어요. 브라우저의 저장 기능이 막혀 있는지 확인해 주세요.') }
    const e = await navigator.storage?.estimate?.()
    setSpace({ used: e?.usage ?? 0, total: e?.quota ?? 0, kept: (await navigator.storage?.persisted?.()) ?? false })
  }, [])
  useEffect(() => { void Promise.resolve(navigator.storage?.persist?.()).finally(load) }, [load])

  const days = useMemo(() => {
    const m = new Map<string, AlbumPhoto[]>()
    for (const p of photos ?? []) { const k = dayText(new Date(p.createdAt)); m.set(k, [...(m.get(k) ?? []), p]) }
    return [...m]
  }, [photos])
  const shown = days.filter(([d]) => !day || d === day)
  const visible = shown.flatMap(([, v]) => v)
  const target = selecting ? visible.filter((p) => picked.has(p.id)) : visible
  const stop = () => { setSelecting(false); setPicked(new Set()) }
  const remove = (ids: string[], text: string) => setAsk({ text, run: async () => { await album.remove(ids); setOpen(null); stop(); await load() } })

  const downloadAll = async () => {
    setPacking(true)
    try {
      const files: Record<string, Uint8Array> = {}
      for (const p of target) {
        let name = fileName(s.studioName, p.createdAt, p.blob.type)
        for (let i = 2; files[name]; i++) name = fileName(s.studioName, p.createdAt, p.blob.type).replace(/(\.\w+)$/, `_${i}$1`)
        files[name] = new Uint8Array(await p.blob.arrayBuffer())
      }
      const data = await new Promise<Uint8Array>((ok, no) => zip(files, { level: 0 }, (e, d) => (e ? no(e) : ok(d))))
      download(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), fileName(s.studioName, Date.now(), '').replace(/jpg$/, 'zip'))
    } catch { setError('사진을 묶지 못했어요. 날짜별로 나누어 내려받아 주세요.') }
    setPacking(false)
  }
  return <>
    <Section title="사진 앨범" note="사진은 이 기기의 이 브라우저에만 저장돼요. 브라우저 데이터(쿠키·사이트 데이터)를 지우면 사진도 함께 사라지니, 간직할 사진은 꼭 내려받아 주세요.">
      <p className="text-lg">사진 {photos?.length ?? 0}장 · 사용 중 {size(space.used)}{space.total > 0 && ` / 쓸 수 있는 공간 약 ${size(space.total)}`}{!space.kept && ' · 기기 공간이 부족하면 브라우저가 사진을 지울 수 있어요.'}</p>
      {error && <p role="alert" className="text-xl text-danger">{error}</p>}
      {!!photos?.length && (
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="날짜 고르기" className="field text-lg" value={day} onChange={(e) => { setDay(e.target.value); setPicked(new Set()) }}><option value="">전체 사진</option>{days.map(([d, v]) => <option key={d} value={d}>{d} ({v.length}장)</option>)}</select>
          <Button color={selecting ? 'pink' : 'cream'} icon="check" onClick={() => (selecting ? stop() : setSelecting(true))}>{selecting ? '고르기 끝' : '여러 장 고르기'}</Button>
          <Button color="leaf" icon="down2" disabled={!target.length || packing} onClick={() => void downloadAll()}>{packing ? '묶는 중' : `${target.length}장 내려받기`}</Button>
          {selecting ? <Button color="cream" icon="trash" disabled={!target.length} onClick={() => remove(target.map((p) => p.id), `고른 사진 ${target.length}장을 지울까요? 되돌릴 수 없어요.`)}>고른 사진 지우기</Button>
            : <Button color="cream" icon="trash" onClick={() => setAsk({ text: `앨범의 사진 ${photos.length}장을 모두 지울까요? 되돌릴 수 없어요.`, run: async () => { await album.clear(); setDay(''); await load() } })}>전체 지우기</Button>}
        </div>
      )}
      {photos?.length === 0 && !error && <div className="flex flex-col items-center gap-3 py-8 text-xl text-soft"><Pic name="photo" className="size-28" />아직 저장한 사진이 없어요. 완성 화면에서 ‘사진 저장하기’를 누르면 여기에 모여요.</div>}
      {shown.map(([d, list]) => (
        <div key={d}><h3 className="mb-2 text-xl">{d}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
            {list.map((p) => <Thumb key={p.id} photo={p} selecting={selecting} picked={picked.has(p.id)} onClick={() => { if (!selecting) return setOpen(p); const n = new Set(picked); if (!n.delete(p.id)) n.add(p.id); setPicked(n) }} />)}
          </div>
        </div>
      ))}
    </Section>
    {open && !ask && <Viewer photo={open} onClose={() => setOpen(null)} onDelete={() => remove([open.id], '이 사진을 지울까요? 되돌릴 수 없어요.')} />}
    {ask && <Confirm pic="photo" text={ask.text} yes="지우기" no="그대로 두기" onNo={() => setAsk(null)} onYes={() => { void ask.run().catch(() => setError('사진을 지우지 못했어요.')); setAsk(null) }} />}
  </>
}

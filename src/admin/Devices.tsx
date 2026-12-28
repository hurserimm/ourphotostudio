import QRCode from 'qrcode'
import { useEffect, useMemo, useState } from 'react'
import { camera, chooseCamera, startCamera, useCamera } from '../lib/camera.ts'
import { settingsStore, updateSettings } from '../lib/db.ts'
import { drawFrame, BUILTIN_FRAMES, prepareFrame } from '../lib/frames.ts'
import { getLayout } from '../lib/layout.ts'
import { link } from '../lib/remote.ts'
import { loadImage, makeCanvas, randomId, sticker, toBlob } from '../lib/util.ts'
import { isShutterKey } from '../screens/Capture.tsx'
import { Button, Pic, useBlobUrl } from '../ui/kit.tsx'
import { LiveView } from '../ui/LiveView.tsx'
import { PrintDialog, PrintOptions } from '../ui/PrintDialog.tsx'
import { Row, Section, Segments, Toggle } from './parts.tsx'

function CameraTest() {
  const cam = useCamera(), s = settingsStore.use()
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="h-[38dvh] min-h-56"><LiveView aspect={4 / 3} bgUrl="" /></div>
      <div className="flex flex-col gap-4">
        <p role="status" className="text-xl">{cam.status === 'live' ? `연결됨: ${cam.label || '카메라'} (${cam.size})` : cam.status === 'starting' ? '연결하고 있어요' : '연결되지 않았어요'}</p>
        <label className="flex flex-col gap-1 text-lg">사용할 카메라
          <select className="field" value={s.camera.deviceId || s.camera.facing} onChange={(e) => (e.target.value === 'user' || e.target.value === 'environment' ? chooseCamera({ deviceId: '', facing: e.target.value }) : chooseCamera({ deviceId: e.target.value }))}>
            <option value="user">자동 (앞 카메라 먼저)</option><option value="environment">자동 (뒤 카메라 먼저)</option>
            {cam.devices.map((d, i) => d.deviceId && <option key={d.deviceId} value={d.deviceId}>{d.label || `카메라 ${i + 1}`}</option>)}
          </select>
        </label>
        <Row label="해상도"><Segments label="해상도" value={s.camera.resolution} options={[[720, '720p'], [1080, '1080p'], [2160, '최대']]} onChange={(resolution) => chooseCamera({ resolution })} /></Row>
        <Button color="cream" pic="again" onClick={() => void startCamera()}>다시 연결하기</Button>
      </div>
    </div>
  )
}

type Info = { port: number; addresses: string[] } | 'none' | null
function RemoteSetup() {
  const s = settingsStore.use(), l = link.use()
  const [info, setInfo] = useState<Info>(null)
  const [ip, setIp] = useState('')
  const [qr, setQr] = useState('')
  useEffect(() => {
    fetch('/api/info', { cache: 'no-store' }).then((r) => r.json()).then((v) => { setInfo(v.relay ? v : 'none'); setIp(v.addresses?.[0] ?? '') }).catch(() => setInfo('none'))
  }, [])
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname)
  const base = ip && info && info !== 'none' ? `http://${ip}:${info.port}` : local ? '' : location.origin
  const url = base && s.room.id ? `${base}/?remote=${s.room.id}` : ''
  useEffect(() => { if (url) void QRCode.toDataURL(url, { width: 480, margin: 2, color: { dark: '#4a3a35', light: '#ffffff' } }).then(setQr) }, [url])
  if (info === 'none') return <p role="alert" className="text-xl text-danger">지금 접속한 서버에는 리모컨 중계 기능이 없어요. 이 앱에 들어 있는 서버(npm start)로 실행하면 사용할 수 있어요. 블루투스 리모컨은 그대로 쓸 수 있어요.</p>
  if (!info) return <p className="text-xl">서버를 확인하고 있어요.</p>
  if (!url) return <p role="alert" className="text-xl text-danger">휴대폰이 접속할 주소를 찾지 못했어요. 이 컴퓨터가 와이파이에 연결되어 있는지 확인하고, 개발 서버라면 “npm run dev -- --host”로 실행해 주세요.</p>
  return (
    <div className="flex flex-wrap items-center gap-6">
      {qr && <img src={qr} alt="리모컨 접속 QR코드" className="size-60 rounded-2xl border-2 border-line" />}
      <div className="flex min-w-64 flex-1 flex-col gap-3 text-xl">
        <p role="status" className="flex items-center gap-2"><Pic name="phone" className="size-11" />{l.status !== 'online' ? '서버에 연결하고 있어요' : l.remotes ? `휴대폰 ${l.remotes}대가 연결됐어요` : '아직 연결된 휴대폰이 없어요'}</p>
        <p className="text-lg leading-snug text-soft">같은 와이파이에 연결한 휴대폰 카메라로 QR코드를 비춰 주세요. 휴대폰에는 단추만 보이고 사진은 보내지 않아요.</p>
        {info.addresses.length > 1 && <label className="text-lg">휴대폰에서 열리지 않으면 다른 주소를 골라 보세요.<select className="field mt-1 w-full" value={ip} onChange={(e) => setIp(e.target.value)}>{info.addresses.map((a) => <option key={a}>{a}</option>)}</select></label>}
        <p className="text-base break-all select-text">{url}</p>
        <Button color="cream" pic="again" onClick={() => updateSettings({ room: { id: randomId(16), key: randomId(24) } })}>새 QR코드 만들기</Button>
      </div>
    </div>
  )
}
function KeyTest() {
  const [on, setOn] = useState(false)
  const [got, setGot] = useState<{ key: string; ok: boolean; n: number } | null>(null)
  useEffect(() => {
    if (!on) return
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.key === 'Escape') return
      e.preventDefault()
      if (!e.repeat) setGot((g) => ({ key: e.key === ' ' ? 'Space' : e.key, ok: isShutterKey(e), n: (g?.n ?? 0) + 1 }))
    }
    const up = (e: KeyboardEvent) => { if (isShutterKey(e)) e.preventDefault() }
    window.addEventListener('keydown', f, true)
    window.addEventListener('keyup', up, true)
    return () => { window.removeEventListener('keydown', f, true); window.removeEventListener('keyup', up, true) }
  }, [on])
  return <>
    <Row label="리모컨 눌러 보기"><Button color={on ? 'pink' : 'cream'} onClick={() => { setOn(!on); setGot(null) }}>{on ? '시험 끝내기' : '시험 시작'}</Button></Row>
    {on && <p role="status" className={`rounded-2xl p-4 text-xl leading-snug ${got?.ok ? 'bg-leaf' : 'bg-white'}`}>{!got ? '리모컨 단추를 눌러 주세요. 아무 반응이 없으면 이 기기의 브라우저가 그 리모컨을 알아듣지 못하는 것이에요.' : got.ok ? `신호를 받았어요! (${got.key}, ${got.n}번째) 촬영에 쓸 수 있어요.` : `‘${got.key}’ 신호를 받았지만 촬영 단추로는 쓸 수 없어요. 리모컨에 Enter나 Space 방식이 있는지 확인해 주세요.`}</p>}
  </>
}
export function DevicesTab() {
  const s = settingsStore.use(), cam = camera.use()
  const [test, setTest] = useState(false)
  const [print, setPrint] = useState<Blob | null>(null)
  const url = useBlobUrl(print), layout = useMemo(() => getLayout(4, 'grid'), [])
  const sample = async () => {
    const c = makeCanvas(layout.w, layout.h), frame = BUILTIN_FRAMES[4]
    drawFrame(c.getContext('2d')!, { frame, layout, prepared: await prepareFrame(frame), settings: s, photos: [], date: new Date(), placeholder: await loadImage(sticker('child')) })
    setPrint(await toBlob(c))
  }
  return <>
    <Section title="카메라" note="USB 웹캠은 꽂은 뒤 목록에서 골라 주세요.">
      {test ? <CameraTest /> : <Button color="sky" pic="camera" onClick={() => setTest(true)}>카메라 켜서 확인하기</Button>}
      {test && cam.status !== 'off' && <Button color="cream" onClick={() => setTest(false)}>카메라 끄기</Button>}
    </Section>
    <Section title="휴대폰 리모컨">
      <Toggle label="원격 촬영 켜기" on={s.features.remote} onChange={(remote) => updateSettings((x) => ({ features: { ...x.features, remote } }))} />
      {s.features.remote && <RemoteSetup />}
    </Section>
    <Section title="블루투스 리모컨·키보드" note="기기의 블루투스 설정에서 먼저 연결해 주세요. Enter나 Space 신호를 보내는 리모컨으로 찍을 수 있어요. 음량 단추 방식만 있는 리모컨은 대부분의 브라우저에서 쓸 수 없어요."><KeyTest /></Section>
    <Section title="프린터" note="이 기기에 설치된 프린터를 인쇄 창에서 골라요. 브라우저는 프린터가 연결됐는지 미리 알 수 없으니 시험 인쇄로 확인해 주세요. 인쇄 창의 용지 크기도 아래와 똑같이 맞춰 주세요.">
      <Toggle label="아이들 화면에 인화하기 보이기" on={s.features.print} onChange={(v) => updateSettings((x) => ({ features: { ...x.features, print: v } }))} />
      <Toggle label="인화하기 전에 선생님 비밀번호 확인" on={s.print.approval} onChange={(approval) => updateSettings((x) => ({ print: { ...x.print, approval } }))} />
      <PrintOptions value={s.print} onChange={(p) => updateSettings((x) => ({ print: { ...x.print, ...p } }))} />
      <Button color="sky" pic="printer" onClick={() => void sample()}>시험 인쇄하기</Button>
    </Section>
    {print && url && <PrintDialog teacher url={url} aspect={layout.w / layout.h} onClose={() => setPrint(null)} />}
  </>
}

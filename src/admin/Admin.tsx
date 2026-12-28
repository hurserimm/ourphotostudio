import { useState } from 'react'
import { library, setAsset, settingsStore, updateSettings } from '../lib/db.ts'
import { shotsToTake, summary, type Cuts, type Feature, type Settings } from '../lib/settings.ts'
import { shrinkImage, toggleFullscreen } from '../lib/util.ts'
import { Button, Icon } from '../ui/kit.tsx'
import { PinDialog } from '../ui/PinDialog.tsx'
import { AlbumTab } from './Album.tsx'
import { BackgroundsTab } from './Backgrounds.tsx'
import { DevicesTab } from './Devices.tsx'
import { FramesTab } from './Frames.tsx'
import { OverviewTab } from './Overview.tsx'
import { Row, Section, Segments, Slider, Text, Toggle, Upload } from './parts.tsx'

const TABS = [
  ['overview', 'notebook', '한눈에'], ['shoot', 'stopwatch', '촬영'], ['frame', 'frame', '액자'], ['bg', 'picture', '배경'],
  ['features', 'pencils', '기능'], ['devices', 'phone', '기기 연결'], ['album', 'album', '앨범'], ['studio', 'house', '사진관'],
] as const
type Tab = (typeof TABS)[number][0]

export function Admin({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('overview')
  const { storageOk } = library.use()
  const View = { overview: OverviewTab, studio: StudioTab, shoot: ShootTab, bg: BackgroundsTab, frame: FramesTab, features: FeaturesTab, devices: DevicesTab, album: AlbumTab }[tab]
  return (
    <main className="screen animate-page origin-left">
      <header className="flex items-start justify-between gap-6 px-8 pt-4 max-md:flex-col max-md:gap-1 max-md:px-4">
        <h1 className="pt-3 text-4xl font-light tracking-[0.08em] max-md:mb-5 max-md:pt-0 max-md:text-3xl">선생님의 사진관</h1>
        <nav className="flex max-w-full gap-1 overflow-x-auto overflow-y-hidden pb-2" aria-label="설정 메뉴">
          {TABS.map(([id, pic, name]) => <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)} className={`draw flex w-20 shrink-0 flex-col items-center text-xl leading-tight whitespace-nowrap ${tab === id ? 'ruled pb-3' : 'opacity-60'}`}><Icon name={pic} className="size-14 max-md:size-11" />{name}</button>)}
        </nav>
        <Button pic="camera" onClick={onClose} className="max-md:absolute max-md:top-1 max-md:right-2 max-md:[zoom:0.6]">끝내기</Button>
      </header>
      <div className="scroll min-h-0 flex-1 px-8 pt-4 pb-16 select-text max-md:px-4">
        <div key={tab} className="animate-pop mx-auto flex max-w-5xl flex-col gap-12">
          {!storageOk && <p role="alert" className="note text-lg text-danger">이 브라우저에 저장할 수 없어요. 시크릿 모드인지, 저장 공간이 남아 있는지 확인해 주세요. 지금 바꾼 설정은 창을 닫으면 사라져요.</p>}
          <View />
        </div>
      </div>
    </main>
  )
}

function StudioTab() {
  const s = settingsStore.use(), lib = library.use()
  const [pin, setPin] = useState(false)
  const image = (name: 'logo' | 'homeBg', label: string, max: number, type: string) => (
    <Row label={label}>
      <div className="flex flex-wrap items-center gap-3">
        {lib[name] && <><img src={lib[name]} alt="" className="h-16" /><Button icon="trash" onClick={() => void setAsset(name, null)}>빼기</Button></>}
        <Upload onFiles={async ([f]) => setAsset(name, (await shrinkImage(f, max, type)).blob)}>그림 고르기</Upload>
      </div>
    </Row>
  )
  return <>
    <Section title="사진관 꾸미기">
      <Text label="사진관 이름" value={s.studioName} max={16} onChange={(studioName) => updateSettings({ studioName })} />
      <Text label="학급명" value={s.className} placeholder="예: 햇살반" max={16} onChange={(className) => updateSettings({ className })} />
      <Text label="첫 화면 문구" value={s.homeMessage} max={40} onChange={(homeMessage) => updateSettings({ homeMessage })} />
      {image('logo', '로고', 600, 'image/png')}
      {image('homeBg', '첫 화면 배경 그림', 2000, 'image/jpeg')}
    </Section>
    <Section title="화면과 보호">
      <Toggle label="놀이를 시작할 때 전체 화면으로" on={s.fullscreen} onChange={(fullscreen) => updateSettings({ fullscreen })} />
      {document.fullscreenEnabled && <Row label="지금 전체 화면 켜고 끄기"><Button icon="full" onClick={() => toggleFullscreen()}>전체 화면</Button></Row>}
      <Slider label="자리를 비우면 처음으로 돌아가기" note="다음 친구에게 이전 사진이 보이지 않게 해요." min={0} max={15} step={1} value={s.idleMinutes} show={s.idleMinutes ? `${s.idleMinutes}분 뒤` : '사용 안 함'} onChange={(idleMinutes) => updateSettings({ idleMinutes })} />
      <Row label="관리자 비밀번호"><Button onClick={() => setPin(true)}>바꾸기</Button></Row>
    </Section>
    {pin && <PinDialog renew onClose={() => setPin(false)} onOk={() => setPin(false)} />}
  </>
}

const seconds = (n: number) => (n ? `${n}초` : '바로')
function ShootTab() {
  const s = settingsStore.use()
  const custom = ![0, 3, 5, 10].includes(s.timer)
  const feature = (k: Feature, v: boolean) => updateSettings((x) => ({ features: { ...x.features, [k]: v } }))
  return <>
    <p className="text-center text-3xl font-light" role="status">{summary(s)}</p>
    <Section title="몇 장을 찍을까요?">
      <Row label="완성 사진 컷 수"><Segments label="컷 수" value={s.cuts} options={[[1, '1컷'], [2, '2컷'], [4, '4컷']]} onChange={(cuts: Cuts) => updateSettings({ cuts, shots: Math.max(cuts, s.shots) })} /></Row>
      {s.cuts === 4 && <Row label="네 컷 모양" note={s.features.frame ? '액자 고르기에서 아이들이 바꿀 수도 있어요.' : undefined}><Segments label="네 컷 모양" value={s.fourLayout} options={[['grid', '2×2'], ['strip', '세로로 길게']]} onChange={(fourLayout) => updateSettings({ fourLayout })} /></Row>}
      <Row label="총 촬영 횟수" note={s.features.select ? '완성 사진 컷 수보다 적게 고를 수 없어요.' : `사진 고르기가 꺼져 있어서 ${shotsToTake(s)}번만 찍어요.`}>
        <Segments label="총 촬영 횟수" value={s.shots} options={[1, 2, 3, 4, 5, 6, 7, 8].filter((n) => n >= s.cuts).map((n) => [n, `${n}`])} onChange={(shots) => updateSettings({ shots })} />
      </Row>
    </Section>
    <Section title="어떻게 찍을까요?">
      <Row label="촬영 방식" note={s.mode === 'auto' ? '한 번만 누르면 끝까지 이어서 찍어요.' : '찍을 때마다 단추를 눌러요.'}><Segments label="촬영 방식" value={s.mode} options={[['manual', '한 장씩'], ['auto', '자동으로 이어서']]} onChange={(mode) => updateSettings({ mode })} /></Row>
      <Row label="촬영 타이머"><Segments label="타이머" value={custom ? -1 : s.timer} options={[[0, '바로'], [3, '3초'], [5, '5초'], [10, '10초'], [-1, '직접']]} onChange={(v) => updateSettings({ timer: v < 0 ? 7 : v })} /></Row>
      {custom && <Slider label="타이머 직접 정하기" min={1} max={30} step={1} value={s.timer} show={seconds(s.timer)} onChange={(timer) => updateSettings({ timer })} />}
      {s.mode === 'auto' && <Slider label="촬영 간격" note="사진을 보여 준 뒤 다음 촬영까지 쉬는 시간" min={0} max={10} step={0.5} value={s.gap} show={seconds(s.gap)} onChange={(gap) => updateSettings({ gap })} />}
      <Slider label="찍은 사진 보여 주는 시간" min={0.5} max={10} step={0.5} value={s.reviewSec} show={seconds(s.reviewSec)} onChange={(reviewSec) => updateSettings({ reviewSec })} />
      <Toggle label="다시 찍기 허용" on={s.features.retake} onChange={(v) => feature('retake', v)} />
      <Toggle label="카메라 좌우 반전" note="거울처럼 보여요. 저장되는 사진도 똑같아요. 뒤 카메라에는 적용하지 않아요." on={s.mirror} onChange={(mirror) => updateSettings({ mirror })} />
    </Section>
    <Section title="소리와 효과">
      <Toggle label="셔터 효과음" on={s.shutterSound} disabled={!s.features.sfx} onChange={(shutterSound) => updateSettings({ shutterSound })} />
      <Toggle label="카운트다운 효과음" on={s.countdownSound} disabled={!s.features.sfx} onChange={(countdownSound) => updateSettings({ countdownSound })} />
      <Toggle label="음성 안내" on={s.features.voice} onChange={(v) => feature('voice', v)} />
      <Toggle label="촬영 플래시 효과" on={s.flash} onChange={(flash) => updateSettings({ flash })} />
    </Section>
  </>
}

const FEATURE_TEXT: [Feature, string, string, string][] = [
  ['background', 'picture', '배경 고르기', '끄면 배경 목록 맨 앞의 그림을 모두 함께 써요.'], ['frame', 'frame', '액자 고르기', '끄면 액자 목록 맨 앞의 액자를 써요.'],
  ['select', 'heartphoto', '사진 고르기', '끄면 필요한 만큼만 찍고 순서대로 넣어요.'], ['retake', 'again', '다시 찍기', '마음에 들지 않는 사진을 다시 찍어요.'],
  ['decorate', 'pencils', '사진 꾸미기', '스티커와 그림으로 꾸며요.'], ['voice', 'bubble', '음성 안내', '안내 문구를 읽어 줘요.'],
  ['sfx', 'bubbleHi', '효과음', '단추, 셔터, 완성 소리를 내요.'], ['save', 'envelope', '사진 저장', '완성 사진을 앨범에 저장해요.'],
  ['print', 'printer', '사진 인화', '이 기기에 연결된 프린터로 뽑아요.'], ['remote', 'phone', '원격 촬영', '휴대폰을 리모컨으로 써요. 기기 연결에서 QR코드를 확인하세요.'],
]
function FeaturesTab() {
  const s = settingsStore.use()
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => updateSettings({ [k]: v } as Partial<Settings>)
  return <>
    <Section title="아이들이 쓸 기능" note="끈 기능은 아이들 화면에서 보이지 않아요. 어린 반은 몇 가지만 남겨 단계를 줄여 보세요.">
      {FEATURE_TEXT.map(([k, pic, name, note]) => (
        <div key={k} className="flex items-center gap-3"><Icon name={pic} className="size-13" /><div className="flex-1"><Toggle label={name} on={s.features[k]} onChange={(v) => set('features', { ...s.features, [k]: v })}
          note={k === 'background' && !s.chroma.on ? '배경 합성이 꺼져 있어 지금은 보이지 않아요. 배경에서 켤 수 있어요.' : note} /></div></div>
      ))}
    </Section>
    <Section title="저장 방법">
      <Row label="사진 형식"><Segments label="사진 형식" value={s.save.format} options={[['jpeg', 'JPEG'], ['png', 'PNG']]} onChange={(format) => set('save', { ...s.save, format })} /></Row>
      <Toggle label="앨범에 넣으면서 기기에도 내려받기" on={s.save.download} onChange={(download) => set('save', { ...s.save, download })} />
    </Section>
  </>
}

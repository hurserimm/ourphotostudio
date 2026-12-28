import { useState } from 'react'
import { allBackgrounds, hasRemoved, NO_BG, removeItem, restoreBuiltins, saveList, type Background } from '../lib/catalog.ts'
import { chromaSupported } from '../lib/chroma.ts'
import { library, saveBackground, settingsStore, updateSettings } from '../lib/db.ts'
import { DEFAULTS, type Chroma } from '../lib/settings.ts'
import { art, randomId, shrinkImage } from '../lib/util.ts'
import { Button, Confirm, Icon } from '../ui/kit.tsx'
import { LiveView } from '../ui/LiveView.tsx'
import { OrderList, Row, Section, Segments, Slider, Toggle, Upload } from './parts.tsx'

const GREEN = DEFAULTS.chroma.key, BLUE = '#2f62c4'
function Keying() {
  const s = settingsStore.use(), lib = library.use(), c = s.chroma
  const [picking, setPicking] = useState(false)
  const list = allBackgrounds(s, lib).filter((b) => b.url)
  const [bg, setBg] = useState(list[0]?.id ?? '')
  const set = (p: Partial<Chroma>) => updateSettings((x) => ({ chroma: { ...x.chroma, ...p } }))
  const kind = c.key === GREEN ? 'green' : c.key === BLUE ? 'blue' : 'custom'
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div className="h-[46dvh] min-h-64"><LiveView aspect={4 / 3} bgUrl={picking ? '' : (list.find((b) => b.id === bg)?.url ?? list[0]?.url ?? art('bg/space'))} onPick={picking ? (key) => { set({ key }); setPicking(false) } : undefined} /></div>
        {picking ? <p role="status" className="text-xl">화면에서 천이 있는 곳을 눌러 주세요.</p> : (
          <label className="flex items-center gap-3 text-lg">시험해 볼 배경<select className="field flex-1" value={bg} onChange={(e) => setBg(e.target.value)}>{list.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <Row label="천 색깔"><Segments label="천 색깔" value={kind} options={[['green', '초록'], ['blue', '파랑'], ['custom', '직접']]} onChange={(v) => (v === 'custom' ? setPicking(true) : set({ key: v === 'green' ? GREEN : BLUE }))} /></Row>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-lg"><input type="color" value={c.key} onChange={(e) => set({ key: e.target.value })} className="h-12 w-16" />지울 색</label>
          <Button icon="zoom" onClick={() => setPicking(!picking)}>{picking ? '그만 고르기' : '화면에서 고르기'}</Button>
        </div>
        <Slider label="색상 허용 범위" note="천이 남아 보이면 올리고, 옷까지 지워지면 내려 주세요." value={c.tolerance} onChange={(tolerance) => set({ tolerance })} />
        <Slider label="배경 제거 강도" note="높일수록 경계가 또렷해져요." value={c.strength} onChange={(strength) => set({ strength })} />
        <Slider label="가장자리 부드러움" value={c.softness} onChange={(softness) => set({ softness })} />
        <Slider label="색 번짐 지우기" note="머리카락이나 얼굴에 비친 천 색을 줄여요." value={c.spill} onChange={(spill) => set({ spill })} />
        <Button icon="undo" onClick={() => updateSettings((x) => ({ chroma: { ...DEFAULTS.chroma, on: x.chroma.on } }))}>처음 값으로</Button>
      </div>
    </div>
  )
}
export const BgPicture = ({ bg }: { bg: Background }) => (bg.id === NO_BG ? <Icon name="house" className="mx-auto h-full" /> : <img src={bg.url} alt="" className="size-full object-cover" />)
export const AddBackground = () => (
  <Upload multiple onFiles={async (files) => { for (const f of files) await saveBackground({ id: randomId(), name: f.name.replace(/\.[^.]+$/, '').slice(0, 14) || '새 배경', blob: (await shrinkImage(f, 2000)).blob }) }}>배경 더하기</Upload>
)
/** 지우기 확인과 지운 기본 그림 되돌리기 */
export function useRemoval(kind: 'frames' | 'backgrounds') {
  const s = settingsStore.use()
  const [gone, setGone] = useState<{ id: string; name: string } | null>(null)
  const word = kind === 'frames' ? '액자' : '배경'
  const view = <>
    {hasRemoved(kind, s) && <div><Button icon="undo" onClick={() => restoreBuiltins(kind)}>지운 기본 {word} 되돌리기</Button></div>}
    {gone && <Confirm pic={kind === 'frames' ? 'frame' : 'picture'} text={`‘${gone.name}’ ${word}을 지울까요?`.replace('액자을', '액자를')} yes="지우기" no="그대로 두기" onNo={() => setGone(null)} onYes={() => { void removeItem(kind, gone.id); setGone(null) }} />}
  </>
  return { ask: (v: { id: string; name: string }) => setGone(v), view }
}
export function BackgroundsTab() {
  const s = settingsStore.use(), lib = library.use(), removal = useRemoval('backgrounds')
  const ok = chromaSupported()
  return <>
    <Section title="배경 합성(크로마키)" note="아이들 뒤에 초록색이나 파란색 천을 주름 없이 펴고, 천 전체에 빛이 고르게 닿게 해 주세요. 천과 같은 색 옷은 함께 지워져요.">
      {ok ? <Toggle label="배경 합성 켜기" on={s.chroma.on} onChange={(on) => updateSettings((x) => ({ chroma: { ...x.chroma, on } }))} /> : <p role="alert" className="text-xl text-danger">이 기기의 브라우저는 배경 합성을 지원하지 않아요.</p>}
      {ok && s.chroma.on && <Keying />}
    </Section>
    <Section title="배경 목록" note="앞에 있는 배경이 아이들 화면에 먼저 나와요. 놀이 주제에 맞는 그림도 올려 보세요(JPG, PNG, WEBP).">
      <AddBackground />
      <OrderList items={allBackgrounds(s, lib)} onChange={(v) => saveList('backgrounds', v)} picture={(b) => <BgPicture bg={b} />} onRemove={removal.ask} canRemove={(b) => b.id !== NO_BG}
        extra={(b) => b.custom ? <input aria-label="배경 이름" className="field w-full min-w-0 text-lg" maxLength={14} defaultValue={b.name} onBlur={(e) => { const v = lib.backgrounds.find((x) => x.id === b.id), name = e.target.value.trim(); if (v && name && name !== v.name) void saveBackground({ id: v.id, blob: v.blob, name }) }} /> : undefined} />
      {removal.view}
    </Section>
  </>
}

import { allBackgrounds, allFrames, saveList } from '../lib/catalog.ts'
import { chromaSupported } from '../lib/chroma.ts'
import { library, settingsStore, updateSettings } from '../lib/db.ts'
import { summary, type Cuts } from '../lib/settings.ts'
import { AddBackground, BgPicture, useRemoval } from './Backgrounds.tsx'
import { AddFrame, FrameThumb } from './Frames.tsx'
import { NO_BG } from '../lib/catalog.ts'
import { Counter, Gallery, Row, Section, Segments, Toggle } from './parts.tsx'

const TIMES = [0, 3, 5, 10, 15, 20, 30], CUTS: Cuts[] = [1, 2, 4]
/** 놀이 준비에 필요한 것을 한 장에 모은 첫 페이지 */
export function OverviewTab() {
  const s = settingsStore.use(), lib = library.use()
  const cut = CUTS.indexOf(s.cuts)
  const setCuts = (cuts: Cuts) => updateSettings({ cuts, shots: Math.max(cuts, s.shots) })
  const frames = useRemoval('frames'), bgs = useRemoval('backgrounds')
  return <>
    <div>
      <p role="status" className="mb-6 text-center text-3xl font-light">{summary(s)}</p>
      <div className="flex flex-wrap justify-center gap-x-10 gap-y-6">
        <Counter pic="stopwatch" title="타이머" text={s.timer ? `${s.timer}초` : '바로'} canLess={s.timer > 0} canMore={s.timer < 30}
          onLess={() => updateSettings({ timer: TIMES.findLast((t) => t < s.timer) ?? 0 })} onMore={() => updateSettings({ timer: TIMES.find((t) => t > s.timer) ?? 30 })} />
        <Counter pic="camera" title="찍는 횟수" text={`${s.shots}번`} canLess={s.shots > s.cuts} canMore={s.shots < 8} note={s.features.select ? undefined : `사진 고르기가 꺼져 있어 ${s.cuts}번만 찍어요`}
          onLess={() => updateSettings({ shots: s.shots - 1 })} onMore={() => updateSettings({ shots: s.shots + 1 })} />
        <Counter pic="heartphoto" title="고르는 사진" text={`${s.cuts}장`} canLess={cut > 0} canMore={cut < 2} onLess={() => setCuts(CUTS[cut - 1])} onMore={() => setCuts(CUTS[cut + 1])} />
      </div>
    </div>
    <div className="flex flex-col gap-2">
      <Row label="촬영 방식"><Segments label="촬영 방식" value={s.mode} options={[['manual', '한 장씩'], ['auto', '자동으로 이어서']]} onChange={(mode) => updateSettings({ mode })} /></Row>
      {s.cuts === 4 && <Row label="네 컷 모양"><Segments label="네 컷 모양" value={s.fourLayout} options={[['grid', '2×2'], ['strip', '세로로 길게']]} onChange={(fourLayout) => updateSettings({ fourLayout })} /></Row>}
    </div>
    <Section title="액자" note="그림을 누르면 아이들 화면에서 켜지고 꺼져요. 투명한 PNG 액자를 더할 수 있어요.">
      <AddFrame />
      <Gallery items={allFrames(s, lib)} onChange={(v) => saveList('frames', v)} picture={(v) => <FrameThumb frame={v} />} onRemove={frames.ask} />
      {frames.view}
    </Section>
    <Section title="크로마키 배경" note="아이들 뒤에 초록색이나 파란색 천이 있을 때 켜 주세요. 천 색깔과 지우는 정도는 ‘배경’에서 맞춰요.">
      {chromaSupported() ? <Toggle label="배경 합성 켜기" on={s.chroma.on} onChange={(on) => updateSettings((x) => ({ chroma: { ...x.chroma, on } }))} /> : <p role="alert" className="text-xl text-danger">이 기기의 브라우저는 배경 합성을 지원하지 않아요.</p>}
      <AddBackground />
      <Gallery items={allBackgrounds(s, lib)} onChange={(v) => saveList('backgrounds', v)} picture={(b) => <BgPicture bg={b} />} onRemove={bgs.ask} canRemove={(b) => b.id !== NO_BG} />
      {bgs.view}
    </Section>
  </>
}

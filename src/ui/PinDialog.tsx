import { useEffect, useState } from 'react'
import { settingsStore, updateSettings, wipeAll } from '../lib/db.ts'
import { hashPin } from '../lib/util.ts'
import { Button, Icon, Modal } from './kit.tsx'

let fails = 0
let lockedUntil = 0

/** 비밀번호가 아직 없으면 만들고, 있으면 확인합니다. */
export function PinDialog({ onOk, onClose, title = '선생님 비밀번호', renew }: { onOk: () => void; onClose: () => void; title?: string; renew?: boolean }) {
  const { pin } = settingsStore.use()
  const creating = renew || !pin
  const [value, setValue] = useState('')
  const [first, setFirst] = useState('')
  const [message, setMessage] = useState('')
  const [forgot, setForgot] = useState(false)
  const [word, setWord] = useState('')
  const hint = creating ? (first ? '한 번 더 똑같이 눌러 주세요.' : '새로 쓸 숫자 4~8자리를 정해 주세요.') : '숫자 비밀번호를 눌러 주세요.'

  const submit = async () => {
    if (value.length < 4) return
    setValue('')
    try {
      if (creating) {
        if (!first) { setFirst(value); setMessage(''); return }
        if (first !== value) { setFirst(''); setMessage('두 번호가 달라요. 처음부터 다시 정해 주세요.'); return }
        updateSettings({ pin: await hashPin(value) })
        return onOk()
      }
      const wait = Math.ceil((lockedUntil - Date.now()) / 1000)
      if (wait > 0) return setMessage(`${wait}초 뒤에 다시 눌러 주세요.`)
      if ((await hashPin(value, pin.salt)).hash === pin.hash) { fails = 0; return onOk() }
      if (++fails % 5 === 0) lockedUntil = Date.now() + 30_000
      setMessage(fails % 5 === 0 ? '여러 번 틀렸어요. 30초 뒤에 다시 눌러 주세요.' : '비밀번호가 달라요.')
    } catch (e) { setMessage((e as Error).message) }
  }
  const press = (k: string) => setValue((v) => (k === 'del' ? v.slice(0, -1) : (v + k).slice(0, 8)))
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (forgot) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('del')
      else if (e.key === 'Enter') { e.preventDefault(); void submit() }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  })

  if (forgot) return (
    <Modal label="비밀번호 초기화" onClose={onClose}>
      <div className="flex flex-col gap-4 text-xl">
        <h2 className="text-3xl">모두 지우고 새로 시작하기</h2>
        <p>사진 앨범을 지키기 위해 비밀번호만 따로 없앨 수는 없어요. 계속하면 <b className="text-danger">앨범의 모든 사진, 올린 배경과 액자, 설정</b>이 지워지고 되돌릴 수 없어요.</p>
        <label className="flex flex-col gap-1">계속하려면 “모두 지우기”라고 써 주세요.<input className="field" value={word} onChange={(e) => setWord(e.target.value)} /></label>
        <Button color="pink" icon="trash" disabled={word.trim() !== '모두 지우기'} onClick={() => void wipeAll()}>모두 지우기</Button>
      </div>
    </Modal>
  )
  return (
    <Modal label={title} onClose={onClose}>
      <div className="flex flex-col items-center gap-3 text-center">
        <h2 className="text-3xl">{creating ? '비밀번호 만들기' : title}</h2>
        <p className="text-xl text-soft">{hint}</p>
        <div className="flex h-10 items-center gap-2" aria-label={`${value.length}자리 입력됨`}>{Array.from({ length: Math.max(4, value.length) }, (_, i) => <span key={i} className={`size-5 rounded-full ${i < value.length ? 'bg-pinkd' : 'bg-line'}`} />)}</div>
        <p role="alert" className="min-h-7 text-xl text-danger">{message}</p>
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map((k) => (
            <button key={k} type="button" aria-label={k === 'del' ? '지우기' : k === 'ok' ? '확인' : k} disabled={k === 'ok' && value.length < 4} onClick={() => (k === 'ok' ? void submit() : press(k))}
              className={`clay grid h-15 w-22 place-items-center rounded-2xl text-3xl ${k === 'ok' ? 'c-leaf' : 'c-cream'}`}>{k === 'del' ? <Icon name="prev" /> : k === 'ok' ? <Icon name="check" /> : k}</button>
          ))}
        </div>
        {!creating && <button type="button" className="mt-2 p-2 text-lg text-soft underline" onClick={() => setForgot(true)}>비밀번호를 잊었어요</button>}
      </div>
    </Modal>
  )
}

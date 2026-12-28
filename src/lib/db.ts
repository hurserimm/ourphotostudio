import { openDB, type DBSchema } from 'idb'
import { normalize, type Settings } from './settings.ts'
import type { Rect } from './layout.ts'
import { createStore } from './store.ts'

export type CustomBg = { id: string; name: string; blob: Blob }
export type CustomFrame = {
  id: string; name: string; blob: Blob; w: number; h: number
  slots: Rect[] // 0~1 비율 좌표
  footer: boolean; footerY: number; color: string
}
export type AlbumPhoto = { id: string; createdAt: number; blob: Blob; thumb: Blob; w: number; h: number }
type AssetName = 'logo' | 'homeBg'

interface Schema extends DBSchema {
  kv: { key: string; value: unknown }
  backgrounds: { key: string; value: CustomBg }
  frames: { key: string; value: CustomFrame }
  assets: { key: string; value: Blob }
  album: { key: string; value: AlbumPhoto; indexes: { createdAt: number } }
}
const open = () => openDB<Schema>('ourphotostudio', 1, {
  upgrade(db) {
    db.createObjectStore('kv')
    db.createObjectStore('backgrounds', { keyPath: 'id' })
    db.createObjectStore('frames', { keyPath: 'id' })
    db.createObjectStore('assets')
    db.createObjectStore('album', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
  },
})
let dbp: ReturnType<typeof open> | undefined
const db = () => (dbp ??= open())

export type WithUrl<T> = T & { url: string }
type Library = {
  ready: boolean
  storageOk: boolean
  backgrounds: WithUrl<CustomBg>[]
  frames: WithUrl<CustomFrame>[]
  logo: string
  homeBg: string
}
export const settingsStore = createStore<Settings>(normalize(null))
export const library = createStore<Library>({ ready: false, storageOk: true, backgrounds: [], frames: [], logo: '', homeBg: '' })

const withUrl = <T extends { blob: Blob }>(v: T): WithUrl<T> => ({ ...v, url: URL.createObjectURL(v.blob) })

export async function boot() {
  try {
    const d = await db()
    const [saved, backgrounds, frames, logo, homeBg] = await Promise.all([
      d.get('kv', 'settings'), d.getAll('backgrounds'), d.getAll('frames'), d.get('assets', 'logo'), d.get('assets', 'homeBg'),
    ])
    settingsStore.set(normalize(saved))
    library.set({
      backgrounds: backgrounds.map(withUrl), frames: frames.map(withUrl),
      logo: logo ? URL.createObjectURL(logo) : '', homeBg: homeBg ? URL.createObjectURL(homeBg) : '',
    })
  } catch (e) {
    console.error('IndexedDB를 열 수 없습니다', e)
    library.set({ storageOk: false })
  }
  library.set({ ready: true })
}

let writing: Promise<unknown> = Promise.resolve()
export function updateSettings(patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) {
  const cur = settingsStore.get()
  settingsStore.set(normalize({ ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }))
  const next = settingsStore.get()
  writing = writing.then(async () => (await db()).put('kv', next, 'settings')).then(
    () => library.get().storageOk || library.set({ storageOk: true }),
    () => library.set({ storageOk: false }),
  )
}

export async function saveBackground(v: CustomBg) {
  await (await db()).put('backgrounds', v)
  library.set((s) => {
    const old = s.backgrounds.find((b) => b.id === v.id)
    return { backgrounds: old ? s.backgrounds.map((b) => (b.id === v.id ? { ...v, url: b.url } : b)) : [...s.backgrounds, withUrl(v)] }
  })
}
export async function saveFrame(v: CustomFrame) {
  await (await db()).put('frames', v)
  library.set((s) => {
    const old = s.frames.find((b) => b.id === v.id)
    return { frames: old ? s.frames.map((b) => (b.id === v.id ? { ...v, url: b.url } : b)) : [...s.frames, withUrl(v)] }
  })
}
export async function removeCustom(kind: 'backgrounds' | 'frames', id: string) {
  await (await db()).delete(kind, id)
  const gone = library.get()[kind].find((v) => v.id === id)
  if (kind === 'frames') library.set((s) => ({ frames: s.frames.filter((v) => v.id !== id) }))
  else library.set((s) => ({ backgrounds: s.backgrounds.filter((v) => v.id !== id) }))
  if (gone) URL.revokeObjectURL(gone.url)
}
export async function setAsset(name: AssetName, blob: Blob | null) {
  const d = await db()
  if (blob) await d.put('assets', blob, name)
  else await d.delete('assets', name)
  const old = library.get()[name]
  library.set({ [name]: blob ? URL.createObjectURL(blob) : '' })
  if (old) URL.revokeObjectURL(old)
}

export const album = {
  add: async (p: AlbumPhoto) => { await (await db()).put('album', p) },
  list: async () => (await (await db()).getAllFromIndex('album', 'createdAt')).reverse(),
  remove: async (ids: string[]) => {
    const tx = (await db()).transaction('album', 'readwrite')
    await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done])
  },
  clear: async () => { await (await db()).clear('album') },
}

/** 비밀번호를 잊었을 때: 사진과 설정을 모두 지웁니다. */
export async function wipeAll() {
  const d = await db()
  await Promise.all((['kv', 'backgrounds', 'frames', 'assets', 'album'] as const).map((s) => d.clear(s)))
  location.reload()
}

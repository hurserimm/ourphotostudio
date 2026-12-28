export const art = (name: string) => `${import.meta.env.BASE_URL}art/${name}.webp`
export const sticker = (name: string) => art(`s/${name}`)

export function randomId(bytes = 12) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => alphabet[b % alphabet.length]).join('')
}

const cache = new Map<string, Promise<HTMLImageElement>>()
export function loadImage(url: string): Promise<HTMLImageElement> {
  let p = cache.get(url)
  if (!p) {
    p = new Promise((ok, fail) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = () => { cache.delete(url); fail(new Error('그림을 불러오지 못했어요')) }
      img.src = url
    })
    cache.set(url, p)
  }
  return p
}
export function forgetImage(url: string) {
  cache.delete(url)
  URL.revokeObjectURL(url)
}

export const makeCanvas = (w: number, h: number) =>
  Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) })

export const toBlob = (c: HTMLCanvasElement, type = 'image/jpeg', q = 0.95) =>
  new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('사진을 만들지 못했어요'))), type, q))

/** 업로드한 그림을 알맞은 크기로 줄여 저장합니다(위치 정보 같은 메타데이터도 함께 사라집니다). */
export async function shrinkImage(file: Blob, max: number, type = 'image/jpeg') {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = makeCanvas(img.naturalWidth * k, img.naturalHeight * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return { blob: await toBlob(c, type, 0.9), w: c.width, h: c.height, canvas: c }
  } finally {
    forgetImage(url)
  }
}

const two = (n: number) => String(n).padStart(2, '0')
export const dayText = (d: Date) => `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`
export function fileName(studio: string, at: number, type: string) {
  const d = new Date(at)
  const name = studio.replace(/[\s\\/:*?"<>|]/g, '') || '우리반사진관'
  return `${name}_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${type === 'image/png' ? 'png' : 'jpg'}`
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
const asFile = (blob: Blob, name: string) => new File([blob], name, { type: blob.type })
export const canShare = (blob: Blob) => !!navigator.canShare?.({ files: [asFile(blob, 'a.jpg')] })
export async function share(blob: Blob, name: string) {
  try {
    await navigator.share({ files: [asFile(blob, name)] })
  } catch (e) {
    if ((e as Error).name !== 'AbortError') throw e
  }
}
export function toggleFullscreen(on = !document.fullscreenElement) {
  const p = on ? document.documentElement.requestFullscreen?.() : document.fullscreenElement ? document.exitFullscreen() : undefined
  p?.catch(() => {})
}

async function digest(text: string) {
  if (!crypto.subtle) throw new Error('보안 연결(HTTPS)에서만 비밀번호를 쓸 수 있어요')
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(text), 'PBKDF2', false, ['deriveBits'])
  return (salt: string) => crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 150_000, salt: new TextEncoder().encode(salt) }, key, 256)
}
export async function hashPin(pin: string, salt = randomId(16)) {
  const bits = await (await digest(pin))(salt)
  return { salt, hash: Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('') }
}

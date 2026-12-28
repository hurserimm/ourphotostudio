import { settingsStore } from './db.ts'

let ac: AudioContext | undefined
function ctx() {
  ac ??= new AudioContext()
  if (ac.state === 'suspended') void ac.resume()
  return ac
}
function tone(freq: number, at: number, dur: number, vol = 0.2, type: OscillatorType = 'sine', to = freq) {
  const c = ctx(), t = c.currentTime + at
  const o = c.createOscillator(), g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur)
}
function click(at: number, freq: number) {
  const c = ctx(), len = c.sampleRate * 0.06
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  s.buffer = buf
  f.type = 'bandpass'
  f.frequency.value = freq
  g.gain.value = 1.4
  s.connect(f).connect(g).connect(c.destination)
  s.start(c.currentTime + at)
}
const on = () => settingsStore.get().features.sfx
export const sfx = {
  pop: () => { if (on()) tone(420, 0, 0.11, 0.18, 'sine', 780) },
  tick: () => { if (on() && settingsStore.get().countdownSound) tone(740, 0, 0.16, 0.2, 'triangle') },
  shutter: () => { if (on() && settingsStore.get().shutterSound) { click(0, 2600); click(0.09, 1500) } },
  done: () => { if (on()) [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.32, 0.18, 'triangle')) },
  printer: () => { if (on()) for (let i = 0; i < 9; i++) tone(170 + (i % 3) * 25, i * 0.16, 0.12, 0.05, 'square') },
}

export function speak(text: string) {
  if (!settingsStore.get().features.voice || !('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const ko = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('ko'))
  u.voice = ko.find((v) => v.localService) ?? ko[0] ?? null // 기기 안의 목소리를 먼저 사용
  u.lang = 'ko-KR'
  u.rate = 0.95
  u.pitch = 1.2
  speechSynthesis.speak(u)
}
export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel() }

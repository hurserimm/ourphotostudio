import { C, S, at, circ, defs, ell, p } from './shapes.mjs'
// 1500x1500. 가운데는 아이들이 서는 자리라 비워 두고, 가장자리 위주로 꾸밉니다.
const N = 1500
const felt = (s) => `<g filter="url(#felt)">${s}</g>`
const fill = (f) => `<rect x="-40" y="-40" width="1580" height="1580" fill="${f}"/>`
const hill = (d, f) => felt(`<path d="${d} L1560 1560 L-60 1560Z" fill="${f}"/>`)
const grad = (id, stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`
const scatter = (n, seed, fn) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, () => fn(r)).join('') }
const stars = (n, seed, maxY = N) => scatter(n, seed, (r) => circ(r() * N, r() * maxY, 2 + r() * 6, r() > 0.6 ? '#FFE9A8' : '#ffffff'))
const scene = (id, stops, body) => `${defs}<defs>${grad('sky' + id, stops)}</defs>${felt(fill(`url(#sky${id})`))}${body}`

export const scenes = {
  space: scene('a', [[0, '#2F2A6B'], [0.6, '#5B4AA3'], [1, '#9A6FC4']],
    stars(90, 11) + at('planet', 330, 300, 1.7, -8) + at('earth', 1180, 1190, 1.7) + at('rocket', 1170, 330, 1.7, 24) + at('ufo', 330, 1010, 1.3, -10) + at('star', 750, 130, 0.7, 10) + at('star', 270, 640, 0.6, -12) + at('star', 1260, 720, 0.7, 14) + at('moon', 90, 1250, 1.2) + at('planet', 1430, 90, 0.8, 30) + at('star', 460, 1360, 0.8, 8)),
  moon: scene('b', [[0, '#232455'], [1, '#6460AE']],
    stars(80, 23, 1000) + at('earth', 1130, 290, 1.6) + at('star', 300, 420, 0.7, -10) + at('star', 700, 150, 0.6, 8) + at('rocket', 280, 800, 2, -6)
    + hill('M-60 1040Q300 940 750 1020T1560 980', '#D9D2C4') + hill('M-60 1240Q400 1140 800 1230T1560 1190', '#EFE7D6')
    + [[260, 1370, 90], [820, 1400, 120], [1240, 1310, 80], [1080, 1090, 54], [560, 1130, 46]].map(([x, y, r]) => p(ell(x, y, r, r * 0.4, '#C6BBA8'), 1)).join('') + at('rabbit', 1230, 1080, 1.15) + at('star', 130, 130, 0.7)),
  sea: scene('c', [[0, '#8FE0EE'], [0.55, '#4FB4DC'], [1, '#3183BE']],
    `<g opacity=".25" fill="#fff"><path d="M200 -40L420 -40L300 1200L0 1200Z"/><path d="M680 -40L820 -40L900 1100L620 1100Z"/><path d="M1080 -40L1300 -40L1520 1200L1240 1200Z"/></g>`
    + at('whale', 1120, 300, 2.1) + at('fish', 320, 330, 1.2) + at('fish', 290, 720, 0.9) + at('octopus', 1210, 850, 1.3, 6)
    + hill('M-60 1270Q400 1190 800 1270T1560 1230', '#F8DDA4') + at('seaweed', 170, 1100, 2) + at('coral', 380, 1200, 1.4) + at('coral', 1360, 1140, 1.7) + at('seaweed', 1130, 1200, 1.4) + at('starfish', 700, 1400, 0.8, 12) + at('shell', 960, 1410, 0.75, -10)
    + scatter(16, 5, (r) => at('air', r() * N, r() * 1100, 0.12 + r() * 0.35))),
  dino: scene('d', [[0, '#FFE1A8'], [0.7, '#FFC9A0'], [1, '#F8B78E']],
    at('sun', 330, 230, 1.3) + at('volcano', 1140, 610, 3.4) + at('cloud', 740, 200, 1) + hill('M-60 860Q300 720 700 850T1560 800', '#B9DB8C') + at('brachio', 290, 800, 3) + at('palm', 90, 860, 2.4) + at('palm', 1390, 850, 2.6)
    + hill('M-60 1180Q400 1060 850 1160T1560 1110', '#8CC46E') + at('dino', 1180, 1120, 1.7) + at('leaf', 90, 1370, 1.6, -20) + at('leaf', 1420, 1400, 1.6, 18) + at('footprint', 520, 1360, 0.7, 20) + at('footprint', 760, 1420, 0.7, 14)),
  castle: scene('e', [[0, '#C9B6F0'], [0.6, '#FBCADB'], [1, '#FFE3C9']],
    at('rainbow', 420, 470, 3.6) + at('castle', 1080, 640, 4.2) + at('cloud', 260, 250, 1.4) + at('cloud', 1330, 190, 1.2) + hill('M-60 1000Q400 900 800 1000T1560 960', '#BEE09B') + hill('M-60 1240Q500 1130 900 1240T1560 1180', '#9ED07F')
    + at('tree', 200, 950, 1.8) + at('tulip', 340, 1240, 1.1) + at('tulip', 1240, 1250, 1.1) + at('daisy', 160, 1330, 0.7) + at('flower', 1380, 1290, 0.8) + at('star', 700, 160, 0.6) + at('daisy', 560, 1410, 0.6) + at('flower', 960, 1420, 0.6)),
  flowers: scene('f', [[0, '#A9DDF5'], [1, '#E6F6E9']],
    at('sun', 1160, 260, 1.5) + at('cloud', 340, 270, 1.6) + at('cloud', 780, 160, 0.9) + hill('M-60 780Q400 650 800 770T1560 720', '#C6E6A0') + hill('M-60 1010Q400 920 900 1010T1560 950', '#A6D681')
    + [[110, 850, 0.8], [330, 790, 0.6], [1120, 780, 0.65], [1370, 830, 0.8]].map(([x, y, s], i) => at(i % 2 ? 'daisy' : 'flower', x, y, s)).join('')
    + [[90, 1110, 1.5, 'tulip'], [270, 1050, 1.2, 'daisy'], [1230, 1060, 1.2, 'flower'], [1410, 1110, 1.6, 'tulip'], [180, 1340, 1.5, 'flower'], [440, 1320, 1.2, 'tulip'], [650, 1420, 0.9, 'daisy'], [880, 1410, 0.9, 'flower'], [1080, 1320, 1.3, 'tulip'], [1310, 1360, 1.5, 'daisy']].map(([x, y, s, n]) => at(n, x, y, s)).join('')),
  forest: scene('g', [[0, '#CDEBD0'], [1, '#EAF5C8']],
    [[80, 1.9], [400, 1.6], [720, 1.5], [1060, 1.6], [1400, 2]].map(([x, s]) => at('tree', x, 640, s * 1.4, 0, false, 0.55)).join('') + hill('M-60 900Q400 820 800 900T1560 860', '#A8D487') + at('tree', 190, 720, 3.5) + at('tree', 1330, 700, 3.7)
    + hill('M-60 1190Q500 1090 900 1180T1560 1130', '#7DBB6B') + at('mushroom', 370, 1180, 1.3) + at('mushroom', 230, 1300, 0.9) + at('bear', 1180, 1110, 1.3) + at('rabbit', 420, 910, 0.85) + at('leaf', 720, 1400, 0.8, 40) + at('mushroom', 1390, 1330, 1.2) + at('daisy', 960, 1400, 0.6)),
  clouds: scene('h', [[0, '#7FC6F0'], [0.6, '#BFE4F8'], [1, '#FDE0EA']],
    at('sun', 300, 280, 1.4) + at('rainbow', 1080, 480, 3.4) + at('cloud', 760, 160, 1) + at('balloon', 210, 740, 1.4, -6) + at('balloonY', 360, 660, 1.2, 8) + at('balloonB', 1330, 860, 1.3, 6)
    + [[80, 1090, 2.4], [430, 1150, 2.2], [1110, 1130, 2.4], [1450, 1080, 2.4], [760, 1220, 2.5], [200, 1370, 2.8], [600, 1420, 2.8], [1000, 1410, 2.8], [1380, 1370, 2.8]].map(([x, y, s]) => at('cloud', x, y, s)).join('')),
  winter: scene('i', [[0, '#8FB9E3'], [1, '#E2F0FA']],
    hill('M-60 820Q300 700 750 810T1560 760', '#D9E9F6') + at('xmastree', 210, 700, 2.7) + at('xmastree', 1330, 680, 2.9) + at('xmastree', 430, 760, 1.5) + hill('M-60 1090Q400 1000 850 1080T1560 1040', '#F6FAFD') + at('snowman', 1170, 1060, 2) + at('gift', 330, 1160, 1) + hill('M-60 1360Q400 1290 850 1370T1560 1320', '#FFFFFF')
    + scatter(34, 9, (r) => at('snowflake', r() * N, r() * 1200, 0.15 + r() * 0.35, r() * 60))),
  park: scene('j', [[0, '#FFC6D5'], [0.7, '#FFE7C6'], [1, '#FFF1D6']],
    at('cloud', 740, 210, 1.1) + at('ferris', 1090, 560, 4.4) + at('tent', 330, 780, 2.8) + at('balloon', 180, 360, 1.3, -8) + at('balloonB', 320, 300, 1.3, 4) + at('balloonY', 440, 390, 1.1, 10) + hill('M-60 1080Q400 1000 850 1070T1560 1030', '#BFE19A') + hill('M-60 1290Q400 1230 850 1300T1560 1260', '#F5D9A6') + at('tree', 1410, 980, 1.6) + at('balloonB', 1270, 1130, 1.1, 5) + at('star', 700, 90, 0.5) + at('star', 1420, 160, 0.6)),
  beach: scene('k', [[0, '#8AD3F4'], [0.5, '#D9F2F8'], [1, '#D9F2F8']],
    at('sun', 330, 250, 1.4) + at('cloud', 1110, 230, 1.6) + at('cloud', 740, 150, 0.8) + hill('M-60 700Q100 670 260 700T580 700T900 700T1220 700T1560 700', '#5DBFE0') + hill('M-60 850Q100 815 260 850T580 850T900 850T1220 850T1560 850', '#86D6EA') + hill('M-60 1010Q400 950 850 1010T1560 980', '#FBE3B0')
    + at('palm', 1310, 780, 3.4) + at('umbrella', 270, 950, 2.5) + at('crab', 1170, 1190, 1.1) + at('shell', 330, 1330, 0.8, -12) + at('starfish', 1040, 1400, 0.8, 14) + at('shell', 1370, 1370, 0.7, 20) + at('starfish', 620, 1410, 0.6)),
}
const mascot = `${at('camera', 512, 470, 3)}`
export const icons = {
  'icon-512': { size: 512, vb: '0 0 200 200', svg: `${defs}<rect width="200" height="200" rx="44" fill="#FFF3DC"/>${S.camera}` },
  'icon-192': { size: 192, vb: '0 0 200 200', svg: `${defs}<rect width="200" height="200" rx="44" fill="#FFF3DC"/>${S.camera}` },
  'icon-maskable': { size: 512, vb: '0 0 200 200', svg: `${defs}<rect width="200" height="200" fill="#FFF3DC"/><g transform="translate(30 30) scale(.7)">${S.camera}</g>` },
}
const pennants = Array.from({ length: 13 }, (_, i) => {
  const x = 50 + i * 125, y = 30 + Math.sin((i / 12) * Math.PI) * 45
  const col = [C.pink, C.yellow, C.blue, C.green][i % 4]
  return felt(`<path d="M${x - 46} ${y}H${x + 46}L${x} ${y + 100}Z" fill="${col}" stroke="${col}" stroke-width="8" stroke-linejoin="round"/>`)
}).join('')
export const extras = {
  hero: { w: 1024, h: 800, svg: `${defs}${at('film', 170, 620, 1.4, -16)}${at('photo', 868, 580, 1.55, 8)}${at('flower', 200, 170, 0.8, -10)}${at('star', 830, 150, 0.95, 12)}${at('heart', 100, 380, 0.6, -14)}${at('heart', 950, 340, 0.5, 14)}${mascot}` },
  garland: { w: 1600, h: 215, svg: `${defs}<path d="M-20 25Q800 130 1620 25" fill="none" stroke="#C99B7A" stroke-width="7"/>${pennants}` },
  felt: { w: 512, h: 512, svg: `<filter id="t" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.21484375" numOctaves="4" stitchTiles="stitch" seed="3" result="n"/><feDiffuseLighting in="n" surfaceScale="0.42" diffuseConstant="1.19" lighting-color="#FFFFFF"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting></filter><rect width="512" height="512" filter="url(#t)"/>` },
}
export { S as stickers, defs }

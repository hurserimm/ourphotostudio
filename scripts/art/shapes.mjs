// 클레이/펠트 느낌의 그림 조각들. 모든 조각은 200x200 좌표계를 사용합니다.
export const C = {
  pink: '#F79DB3', deepPink: '#EE6F92', red: '#EE6468', orange: '#F9A65A', yellow: '#FFD152',
  green: '#A5D472', deepGreen: '#62AC63', blue: '#86CBEE', deepBlue: '#4C97CF', violet: '#B99CE4',
  white: '#FFFCF5', ink: '#4A3A35', brown: '#BC8659', cream: '#FFE6C4', grey: '#C9CCD6',
}

const clay = (id, blur, scale, shadow) => `
<filter id="${id}" x="-20%" y="-20%" width="140%" height="145%" color-interpolation-filters="sRGB">
  <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n"/>
  <feComposite in="b" in2="n" operator="arithmetic" k1="0.12" k2="0.94" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="${scale}" diffuseConstant="1.12" lighting-color="#fffaf2" result="d"><feDistantLight azimuth="238" elevation="58"/></feDiffuseLighting>
  <feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="0.92" k2="0.12" result="lit"/>
  <feSpecularLighting in="h" surfaceScale="${scale}" specularConstant="0.42" specularExponent="20" lighting-color="#fff" result="s"><feDistantLight azimuth="235" elevation="52"/></feSpecularLighting>
  <feComposite in="lit" in2="s" operator="arithmetic" k2="1" k3="0.55" result="ls"/>
  <feComposite in="ls" in2="SourceAlpha" operator="in" result="body"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="${shadow}" result="sb"/>
  <feOffset in="sb" dy="${shadow * 1.1}" result="so"/>
  <feFlood flood-color="#7a4b35" flood-opacity="0.3"/><feComposite in2="so" operator="in" result="sh"/>
  <feMerge><feMergeNode in="sh"/><feMergeNode in="body"/></feMerge>
</filter>`

export const defs = `<defs>
${clay('c1', 2, 3, 1)}${clay('c2', 4.5, 7, 2)}${clay('c3', 8, 13, 3)}
<filter id="felt" x="-5%" y="-5%" width="110%" height="112%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="3" seed="7" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="7" result="f"/>
  <feDiffuseLighting in="n" surfaceScale="1.5" diffuseConstant="1.22" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
  <feComposite in="f" in2="l" operator="arithmetic" k1="0.75" k2="0.27" result="t"/>
  <feComposite in="t" in2="f" operator="in" result="body"/>
  <feGaussianBlur in="f" stdDeviation="7" result="b"/><feOffset in="b" dy="-3" result="o"/>
  <feColorMatrix in="o" values="0 0 0 0 .3  0 0 0 0 .2  0 0 0 0 .25  0 0 0 .3 0" result="sh"/>
  <feMerge><feMergeNode in="sh"/><feMergeNode in="body"/></feMerge>
</filter></defs>`

const p = (s, size = 2) => `<g filter="url(#c${size})">${s}</g>`
const circ = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`
const ell = (x, y, rx, ry, f, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" transform="rotate(${rot} ${x} ${y})"/>`
const rr = (x, y, w, h, r, f, rot = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"/>`
const path = (d, f) => `<path d="${d}" fill="${f}" stroke="${f}" stroke-width="6" stroke-linejoin="round"/>`
const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const eye = (x, y, r = 7) => ell(x, y, r, r * 1.15, C.ink) + circ(x - r * 0.3, y - r * 0.4, r * 0.35, '#fff')
const cheeks = (x1, x2, y, r = 10) => `<g opacity=".75">${ell(x1, y, r, r * 0.7, '#FF9AA8')}${ell(x2, y, r, r * 0.7, '#FF9AA8')}</g>`
const smile = (x, y, w = 10) => line(`M${x - w} ${y}Q${x} ${y + w * 1.1} ${x + w} ${y}`, C.ink, 4.5)
const face = (cy = 105, gap = 26) => eye(100 - gap, cy) + eye(100 + gap, cy) + cheeks(100 - gap - 17, 100 + gap + 17, cy + 15) + smile(100, cy + 10)
const starD = (cx, cy, R, r, n = 5) => {
  let d = ''
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? r : R
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * k).toFixed(1)} ${(cy + Math.sin(a) * k).toFixed(1)}`
  }
  return d + 'Z'
}
const heartD = 'M100 172C40 128 24 98 28 68C33 36 78 26 100 62C122 26 167 36 172 68C176 98 160 128 100 172Z'
const petals = (n, dist, r, f, cx = 100, cy = 100) =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return p(circ(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, f)) }).join('')
const emo = (inner) => p(circ(100, 100, 78, C.yellow), 3) + cheeks(50, 150, 118, 13) + inner

export const S = {
  heart: p(path(heartD, C.deepPink), 3),
  star: p(`<path d="${starD(100, 106, 76, 42)}" fill="${C.yellow}" stroke="${C.yellow}" stroke-width="22" stroke-linejoin="round"/>`, 2) + face(108, 20),
  rainbow: [[80, C.red], [66, C.orange], [52, C.yellow], [38, C.green], [24, C.blue]].map(([r, c]) => p(line(`M${100 - r} 138A${r} ${r} 0 0 1 ${100 + r} 138`, c, 15), 1)).join('')
    + p(circ(26, 146, 17, C.white) + circ(46, 142, 20, C.white) + circ(62, 150, 14, C.white)) + p(circ(174, 146, 17, C.white) + circ(154, 142, 20, C.white) + circ(138, 150, 14, C.white)),
  flower: petals(6, 46, 31, C.pink) + p(circ(100, 100, 32, C.yellow)) + eye(90, 97, 4.5) + eye(110, 97, 4.5) + smile(100, 105, 7),
  daisy: petals(8, 48, 23, C.white) + p(circ(100, 100, 30, C.orange)),
  tulip: p(line('M100 105V182', C.deepGreen, 10), 1) + p(ell(74, 152, 11, 32, C.green, -38) + ell(126, 152, 11, 32, C.green, 38), 1) + p(path('M58 40Q76 52 80 66Q88 40 100 30Q112 40 120 66Q124 52 142 40Q152 116 100 116Q48 116 58 40Z', C.red)),
  crown: p(path('M30 62L64 98L100 40L136 98L170 62L156 152H44Z', C.yellow)) + p(rr(40, 138, 120, 24, 12, C.orange), 1) + p(circ(30, 58, 12, C.pink) + circ(100, 38, 13, C.blue) + circ(170, 58, 12, C.pink), 1) + p(circ(100, 118, 12, C.red), 1) + p(circ(68, 124, 8, C.blue) + circ(132, 124, 8, C.blue), 1),
  ribbon: p(path('M96 100L62 168L88 160L104 172Z', C.deepPink) + path('M104 100L138 168L112 160L96 172Z', C.deepPink), 1) + p(path('M94 92C60 48 24 48 22 66Q18 94 24 120C30 138 66 130 94 108Z', C.pink)) + p(path('M106 92C140 48 176 48 178 66Q182 94 176 120C170 138 134 130 106 108Z', C.pink)) + p(rr(78, 76, 44, 46, 18, C.deepPink)),
  glasses: p(line('M84 96Q100 84 116 96', C.red, 11), 1) + p(`<g fill="#bfe6fa" fill-opacity=".45" stroke="${C.red}" stroke-width="13"><circle cx="52" cy="102" r="35"/><circle cx="148" cy="102" r="35"/></g>`, 1) + line('M36 92Q42 82 52 80', '#fff', 6) + line('M132 92Q138 82 148 80', '#fff', 6),
  sunglasses: p(path(`M100 92Q90 60 56 66Q20 58 14 84Q14 142 52 142Q88 142 94 104Q100 96 106 104Q112 142 148 142Q186 142 186 84Q180 58 144 66Q110 60 100 92Z`, C.pink)) + ell(54, 102, 28, 27, '#5a4a72') + ell(146, 102, 28, 27, '#5a4a72') + line('M38 96Q42 84 54 84', '#fff', 6) + line('M130 96Q134 84 146 84', '#fff', 6),
  partyhat: p(path('M100 34L154 158Q100 180 46 158Z', C.blue)) + p(circ(88, 100, 9, C.yellow) + circ(118, 112, 9, C.pink) + circ(80, 140, 9, C.pink) + circ(108, 146, 9, C.yellow) + circ(132, 146, 8, C.white), 1) + p(circ(100, 32, 19, C.pink)),
  strawhat: p(ell(100, 138, 90, 28, '#F5D487')) + p(path('M50 134Q48 58 100 56Q152 58 150 134Q100 150 50 134Z', '#FBE2A2')) + p(line('M50 124Q100 142 150 124', C.red, 16), 1),
  bunnyears: p(ell(64, 92, 27, 76, C.white, -12) + ell(136, 92, 27, 76, C.white, 12), 3) + p(ell(65, 98, 12, 54, C.pink, -12) + ell(135, 98, 12, 54, C.pink, 12), 1),
  catears: p(path('M18 156Q20 60 38 42Q76 62 92 122Q56 128 18 156Z', C.orange) + path('M182 156Q180 60 162 42Q124 62 108 122Q144 128 182 156Z', C.orange), 2) + p(path('M36 126Q36 82 44 70Q64 84 74 112Q54 116 36 126Z', C.pink) + path('M164 126Q164 82 156 70Q136 84 126 112Q146 116 164 126Z', C.pink), 1),
  bear: p(circ(46, 52, 25, C.brown) + circ(154, 52, 25, C.brown)) + p(circ(46, 52, 12, C.cream) + circ(154, 52, 12, C.cream), 1) + p(ell(100, 108, 76, 70, C.brown), 3) + p(ell(100, 130, 31, 23, C.cream), 1) + ell(100, 120, 9, 7, C.ink) + smile(100, 130, 8) + eye(66, 102) + eye(134, 102) + cheeks(48, 152, 122),
  rabbit: p(ell(70, 50, 18, 48, C.white, -8) + ell(130, 50, 18, 48, C.white, 8)) + p(ell(70, 54, 8, 32, C.pink, -8) + ell(130, 54, 8, 32, C.pink, 8), 1) + p(ell(100, 126, 68, 60, C.white), 3) + eye(72, 122) + eye(128, 122) + cheeks(54, 146, 140) + ell(100, 134, 6, 5, C.deepPink) + smile(100, 141, 8),
  cat: p(path('M36 100L40 36L88 62Z', C.orange) + path('M164 100L160 36L112 62Z', C.orange)) + p(ell(100, 112, 76, 66, C.orange), 3) + p(ell(100, 132, 28, 18, C.white), 1) + ell(100, 124, 6, 5, C.deepPink) + smile(100, 131, 8) + eye(66, 108) + eye(134, 108) + line('M28 122L48 126M28 142L48 138M172 122L152 126M172 142L152 138', C.ink, 3.5) + line('M100 54V72M84 58V70M116 58V70', '#D97F3A', 6),
  dog: p(ell(100, 108, 70, 66, C.cream), 3) + p(ell(34, 100, 21, 46, C.brown, 14) + ell(166, 100, 21, 46, C.brown, -14)) + p(ell(134, 92, 24, 27, C.brown), 1) + eye(68, 98) + eye(134, 96) + p(ell(100, 124, 13, 9, C.ink), 1) + smile(100, 136, 10) + ell(102, 152, 8, 9, C.deepPink) + cheeks(50, 150, 126),
  panda: p(circ(44, 50, 24, C.ink) + circ(156, 50, 24, C.ink)) + p(ell(100, 108, 78, 70, C.white), 3) + ell(66, 104, 20, 24, C.ink, 24) + ell(134, 104, 20, 24, C.ink, -24) + circ(68, 100, 7, '#fff') + circ(132, 100, 7, '#fff') + ell(100, 124, 9, 7, C.ink) + smile(100, 132, 8) + cheeks(48, 152, 134),
  chick: p(path('M92 44Q96 20 104 40Q116 24 110 48Z', C.orange), 1) + p(circ(100, 112, 70, C.yellow), 3) + p(ell(30, 120, 14, 27, C.yellow, 24) + ell(170, 120, 14, 27, C.yellow, -24)) + eye(72, 100) + eye(128, 100) + cheeks(54, 146, 120) + p(path('M88 112H112L100 128Z', C.orange), 1),
  dino: p(path('M50 58L62 30L78 52L94 22L108 50L128 30L134 60Z', C.yellow), 1) + p(path('M36 96Q34 48 92 48Q152 46 160 92Q190 96 188 122Q186 146 150 146H60Q36 140 36 96Z', C.green), 3) + eye(110, 88, 9) + cheeks(98, 98, 116, 11) + circ(172, 108, 4, C.ink) + line('M120 126Q150 136 176 124', C.ink, 4.5) + p(circ(56, 90, 8, C.deepGreen) + circ(70, 112, 6, C.deepGreen) + circ(52, 116, 5, C.deepGreen), 1),
  brachio: p(path('M44 176V132Q46 102 84 102Q112 100 116 66Q116 26 146 26Q178 28 176 52Q174 68 146 66Q146 120 134 142V176H112V152H70V176Z', C.blue), 3) + p(path('M46 134Q22 142 12 168Q36 164 58 150Z', C.blue), 1) + eye(148, 44, 6) + line('M158 56Q166 58 172 54', C.ink, 4) + p(circ(74, 122, 7, C.deepBlue) + circ(94, 130, 6, C.deepBlue) + circ(112, 116, 6, C.deepBlue), 1),
  bubble: p(path('M34 40H166Q184 40 184 60V120Q184 140 166 140H96L62 172L66 140H34Q16 140 16 120V60Q16 40 34 40Z', C.white), 2) + p(`<path transform="translate(66 58) scale(.34)" d="${heartD}" fill="${C.pink}"/>`, 1) + p(circ(48, 92, 8, C.blue) + circ(152, 92, 8, C.yellow), 1),
  bubbleHi: p(path('M34 40H166Q184 40 184 60V120Q184 140 166 140H138L142 172L104 140H34Q16 140 16 120V60Q16 40 34 40Z', C.yellow), 2) + `<text x="100" y="112" text-anchor="middle" font-family="Malgun Gothic" font-weight="700" font-size="56" fill="${C.ink}">안녕!</text>`,
  happy: emo(eye(72, 92, 9) + eye(128, 92, 9) + line('M70 116Q100 146 130 116', C.ink, 7)),
  laugh: emo(line('M58 94Q70 78 82 94M118 94Q130 78 142 94', C.ink, 7) + `<path d="M64 112H136Q132 152 100 152Q68 152 64 112Z" fill="${C.ink}"/>` + ell(100, 142, 18, 8, C.red)),
  love: emo(['32 56', '92 56'].map((t) => `<path transform="translate(${t}) scale(.36)" d="${heartD}" fill="${C.red}"/>`).join('') + line('M74 124Q100 148 126 124', C.ink, 7)),
  wink: emo(eye(72, 92, 9) + line('M116 94Q130 82 144 94', C.ink, 7) + line('M74 118Q100 144 126 118', C.ink, 7) + p(path('M94 134Q108 138 116 130Q120 154 106 154Q94 152 94 134Z', C.deepPink), 1)),
  surprise: emo(eye(70, 90, 10) + eye(130, 90, 10) + ell(100, 134, 14, 18, C.ink)),
  cool: emo(`<path d="M34 78H166Q162 118 132 116Q108 114 104 90H96Q92 114 68 116Q38 118 34 78Z" fill="${C.ink}"/>` + line('M52 88L62 88M122 88L132 88', '#fff', 5) + line('M76 132Q104 146 126 126', C.ink, 7)),
  fish: p(path('M146 100L186 62Q178 100 186 138Z', C.orange)) + p(ell(90, 100, 68, 50, C.orange), 3) + p(line('M100 62Q116 100 100 138M126 74Q136 100 126 126', C.white, 11), 1) + eye(56, 90, 9) + smile(42, 112, 7) + cheeks(68, 68, 114, 9),
  whale: p(path('M150 104Q150 64 128 46Q160 40 166 60Q178 42 196 56Q182 82 176 116Z', C.deepBlue)) + p(path('M14 112Q16 62 78 62Q134 64 146 104H178Q172 160 96 162Q14 160 14 112Z', C.deepBlue), 3) + p(path('M20 130Q80 146 142 138Q120 158 88 158Q32 156 20 130Z', C.white), 1) + eye(52, 108, 7) + cheeks(66, 66, 124, 9) + p(line('M76 52Q74 34 58 32M76 52Q78 34 94 32', C.blue, 8), 1),
  octopus: p([34, 64, 100, 136, 166].map((x, i) => line(`M${70 + i * 15} 120Q${x} 140 ${x} 172`, C.violet, 21)).join('')) + p(ell(100, 88, 62, 60, C.violet), 3) + face(92, 24),
  shell: p(path('M100 162Q28 146 26 92Q34 40 100 38Q166 40 174 92Q172 146 100 162Z', C.pink)) + p(line('M100 152V58M88 150L58 64M112 150L142 64M80 146L38 88M120 146L162 88', C.deepPink, 5), 1),
  starfish: p(`<path d="${starD(100, 104, 74, 34)}" fill="${C.orange}" stroke="${C.orange}" stroke-width="26" stroke-linejoin="round"/>`) + face(104, 16),
  coral: p(line('M100 180V90M100 130L62 100V62M100 116L142 88V50M62 82L40 66M142 72L164 58M100 92L84 44', C.red, 19)),
  seaweed: p(line('M80 184Q56 150 80 116Q104 82 80 30', C.deepGreen, 20) + line('M124 184Q148 156 124 128Q104 104 124 70', C.green, 18)),
  air: `<circle cx="100" cy="100" r="74" fill="#d8f3ff" fill-opacity=".35" stroke="#fff" stroke-opacity=".9" stroke-width="7"/>` + line('M52 84Q62 56 88 50', '#fff', 11) + circ(140, 138, 8, '#fff'),
  cake: p(rr(24, 104, 152, 66, 16, C.cream), 3) + p(path('M26 116Q24 82 44 82H156Q176 82 174 116Q162 136 150 116Q136 138 124 118Q112 138 98 118Q86 138 74 118Q60 138 50 118Q38 134 26 116Z', C.pink)) + p(rr(56, 44, 13, 42, 6, C.blue) + rr(94, 38, 13, 48, 6, C.yellow) + rr(132, 44, 13, 42, 6, C.green), 1) + [62, 100, 138].map((x, i) => p(ell(x, (i === 1 ? 26 : 32), 7, 11, C.orange), 1)).join('') + p(circ(46, 150, 7, C.red) + circ(82, 152, 7, C.yellow) + circ(118, 152, 7, C.blue) + circ(154, 150, 7, C.red), 1),
  gift: p(rr(34, 84, 132, 92, 12, C.blue), 3) + p(rr(26, 68, 148, 32, 10, C.deepBlue)) + p(rr(88, 70, 24, 104, 6, C.yellow), 1) + p(path('M98 66C70 24 44 30 46 50Q52 70 98 68Z', C.yellow) + path('M102 66C130 24 156 30 154 50Q148 70 102 68Z', C.yellow), 1),
  balloon: line('M100 142Q88 164 104 192', '#9a7b6c', 4) + p(path('M92 146L108 146L100 134Z', C.red), 1) + p(ell(100, 78, 54, 62, C.red), 3),
  balloonB: line('M100 142Q112 164 96 192', '#9a7b6c', 4) + p(path('M92 146L108 146L100 134Z', C.deepBlue), 1) + p(ell(100, 78, 54, 62, C.blue), 3),
  balloonY: line('M100 142Q88 164 104 192', '#9a7b6c', 4) + p(path('M92 146L108 146L100 134Z', C.orange), 1) + p(ell(100, 78, 54, 62, C.yellow), 3),
  xmastree: p(rr(84, 156, 32, 30, 8, C.brown), 1) + p(path('M100 88L168 160H32Z', C.deepGreen)) + p(path('M100 56L154 120H46Z', C.deepGreen)) + p(path('M100 28L138 82H62Z', C.deepGreen)) + p(circ(70, 146, 9, C.red) + circ(106, 142, 9, C.yellow) + circ(138, 148, 9, C.pink) + circ(82, 106, 8, C.blue) + circ(118, 108, 8, C.red) + circ(98, 70, 7, C.yellow), 1) + p(`<path d="${starD(100, 26, 19, 9)}" fill="${C.yellow}" stroke="${C.yellow}" stroke-width="6" stroke-linejoin="round"/>`, 1),
  santahat: p(path('M34 128Q46 44 118 40Q166 44 178 104L152 112Q150 84 134 84Q160 104 158 134Z', C.red), 3) + p(circ(168, 116, 21, C.white)) + p(rr(20, 122, 146, 38, 19, C.white)),
  snowman: p(circ(100, 138, 50, C.white), 3) + p(circ(100, 72, 38, C.white), 3) + eye(86, 66, 5) + eye(114, 66, 5) + p(path('M98 76L126 82L98 86Z', C.orange), 1) + p(line('M66 100Q100 116 134 100M122 106L130 136', C.red, 14), 1) + p(rr(74, 14, 52, 26, 8, C.ink) + rr(62, 34, 76, 11, 5, C.ink), 1) + circ(100, 134, 5, C.ink) + circ(100, 154, 5, C.ink),
  snowflake: p(Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60} 100 100)">${line('M100 100V26M100 52L82 38M100 52L118 38', C.white, 13)}</g>`).join(''), 1),
  leaf: p(path('M100 26Q174 78 100 174Q26 78 100 26Z', C.deepGreen)) + line('M100 52V160M100 92L74 78M100 92L126 78M100 122L76 106M100 122L124 106', '#8fd08a', 5),
  mushroom: p(rr(74, 100, 52, 74, 22, C.cream)) + p(path('M22 110Q22 36 100 34Q178 36 178 110Q100 126 22 110Z', C.red), 3) + p(circ(66, 78, 14, C.white) + circ(112, 62, 12, C.white) + circ(144, 92, 11, C.white), 1) + eye(88, 134, 5) + eye(112, 134, 5) + smile(100, 142, 6),
  cloud: p(circ(56, 116, 36, C.white) + circ(100, 90, 48, C.white) + circ(146, 114, 38, C.white) + rr(40, 108, 126, 46, 23, C.white), 3),
  sun: p(Array.from({ length: 10 }, (_, i) => `<g transform="rotate(${i * 36} 100 100)">${rr(91, 10, 18, 40, 9, C.orange)}</g>`).join(''), 1) + p(circ(100, 100, 52, C.yellow), 3) + face(98, 18),
  moon: p(path('M124 28Q54 36 52 104Q56 170 128 174Q86 144 88 102Q88 56 124 28Z', C.yellow), 2) + eye(72, 96, 5) + cheeks(76, 76, 112, 8),
  planet: p(circ(100, 100, 56, C.violet), 3) + p(line('M56 84Q100 100 146 72M52 112Q100 130 152 104', '#d3bdf2', 11), 1) + p(line('M50 128Q10 152 18 160Q40 170 116 124Q188 78 184 60Q176 48 150 72', C.yellow, 13), 1),
  earth: p(circ(100, 100, 72, C.deepBlue), 3) + p(path('M58 54Q90 38 104 60Q98 86 74 92Q46 98 58 54Z', C.green) + path('M112 100Q152 88 158 112Q146 148 124 154Q104 132 112 100Z', C.green) + path('M52 126Q76 122 74 148Q58 146 52 126Z', C.green), 1),
  rocket: p(path('M84 158Q100 200 116 158Z', C.orange), 1) + p(path('M66 110Q36 130 42 166L74 148ZM134 110Q164 130 158 166L126 148Z', C.red)) + p(path('M100 14Q152 66 130 154H70Q48 66 100 14Z', C.white), 3) + p(path('M100 14Q124 38 131 64H69Q76 38 100 14Z', C.red), 1) + p(circ(100, 96, 22, C.deepBlue), 1) + circ(100, 96, 14, '#c9eeff'),
  ufo: p(path('M62 92Q64 44 100 44Q136 44 138 92Z', '#c9eeff')) + p(ell(100, 112, 86, 32, C.violet), 3) + p(circ(46, 114, 9, C.yellow) + circ(82, 124, 9, C.pink) + circ(118, 124, 9, C.yellow) + circ(154, 114, 9, C.pink), 1) + eye(88, 78, 6) + eye(112, 78, 6),
  footprint: p(ell(100, 124, 44, 40, C.brown) + ell(56, 70, 16, 24, C.brown, -22) + ell(100, 54, 16, 25, C.brown) + ell(144, 70, 16, 24, C.brown, 22)),
  tree: p(rr(82, 118, 36, 70, 12, C.brown)) + p(circ(62, 88, 40, C.deepGreen) + circ(138, 88, 40, C.deepGreen) + circ(100, 60, 46, C.deepGreen) + circ(100, 104, 40, C.deepGreen), 3),
  palm: p(line('M96 186Q88 130 108 74', C.brown, 20)) + p(path('M108 72Q64 34 20 74Q66 62 108 72Z', C.deepGreen) + path('M108 72Q100 20 50 20Q88 38 108 72Z', C.green) + path('M108 72Q122 20 172 26Q130 42 108 72Z', C.green) + path('M108 72Q156 42 192 90Q150 68 108 72Z', C.deepGreen)) + p(circ(98, 82, 11, '#8a5a3a') + circ(118, 84, 11, '#8a5a3a'), 1),
  castle: p(rr(56, 86, 88, 96, 6, '#FBD9E2'), 3) + p(rr(20, 70, 44, 112, 8, C.white) + rr(136, 70, 44, 112, 8, C.white), 2) + p(path('M42 16L70 74H14ZM158 16L186 74H130Z', C.violet)) + p(rr(78, 50, 44, 50, 6, C.white), 1) + p(path('M100 6L128 56H72Z', C.deepPink)) + p(path('M80 182V146Q80 126 100 126Q120 126 120 146V182Z', C.brown), 1) + circ(42, 106, 9, C.deepBlue) + circ(158, 106, 9, C.deepBlue) + circ(100, 78, 8, C.deepBlue),
  volcano: p(path('M66 50H134L190 178H10Z', '#A9776A'), 3) + p(path('M66 50Q100 62 134 50Q140 76 128 92Q120 74 112 100Q100 122 94 90Q84 70 76 88Q60 74 66 50Z', C.red), 1) + p(circ(84, 28, 15, C.orange) + circ(112, 20, 17, C.red) + circ(100, 40, 14, C.yellow), 1),
  ferris: p(line('M100 98L56 184M100 98L144 184', C.deepBlue, 11), 1) + p(`<circle cx="100" cy="92" r="66" fill="none" stroke="${C.pink}" stroke-width="10"/>` + line('M100 26V158M34 92H166M54 46L146 138M146 46L54 138', C.pink, 5), 1) + [C.red, C.yellow, C.green, C.blue, C.violet, C.orange, C.red, C.blue].map((c, i) => { const a = i * Math.PI / 4; return p(rr(100 + Math.cos(a) * 66 - 13, 92 + Math.sin(a) * 66 - 11, 26, 26, 9, c), 1) }).join('') + p(circ(100, 92, 13, C.yellow), 1),
  tent: p(path('M100 30L184 96L172 178H28L16 96Z', C.red), 3) + p(path('M100 30L74 178H46L42 92ZM100 30L126 178H154L158 92Z', C.white), 1) + p(path('M100 100L126 180H74Z', C.ink), 1) + p(path('M100 32V8L128 18L102 26Z', C.yellow), 1),
  umbrella: p(line('M104 70L82 190', C.white, 9), 1) + p(path('M18 96Q30 24 110 26Q186 34 186 110Q160 92 144 104Q122 84 100 98Q80 82 62 96Q40 82 18 96Z', C.red), 3) + p(path('M110 28Q74 46 62 94Q80 82 100 97Q104 58 110 28ZM112 28Q142 56 144 102Q160 92 184 108Q184 44 112 28Z', C.white), 1),
  crab: p(line('M50 128L22 146M58 144L36 168M150 128L178 146M142 144L164 168M52 100L34 74M148 100L166 74', C.red, 11), 1) + p(circ(30, 58, 20, C.red) + circ(170, 58, 20, C.red)) + p(ell(100, 122, 60, 42, C.red), 3) + face(116, 20),
  camera: p(rr(58, 34, 62, 34, 14, C.deepPink)) + p(rr(136, 44, 28, 20, 8, C.yellow), 1) + p(rr(18, 56, 164, 116, 30, C.pink), 3) + p(rr(20, 98, 160, 30, 4, C.white), 1) + p(circ(100, 114, 47, C.white)) + p(circ(100, 114, 35, '#5B4D6E')) + circ(100, 114, 22, '#3a3050') + circ(89, 102, 9, '#fff') + circ(112, 126, 5, '#a99cc6') + p(circ(154, 82, 9, C.yellow), 1),
  photo: p(rr(38, 26, 126, 148, 10, C.white, 6), 2) + `<g transform="rotate(6 100 100)">${rr(52, 40, 98, 94, 6, C.blue)}<clipPath id="ph"><rect x="52" y="40" width="98" height="94" rx="6"/></clipPath><g clip-path="url(#ph)">${p(circ(101, 142, 44, C.green), 1)}${p(circ(101, 90, 30, C.cream), 1)}${eye(91, 90, 4)}${eye(111, 90, 4)}${smile(101, 98, 6)}</g></g>`,
  film: p(rr(20, 54, 160, 92, 12, '#5B4D6E')) + [34, 62, 90, 118, 146].map((x) => rr(x, 62, 16, 12, 4, C.cream) + rr(x, 126, 16, 12, 4, C.cream)).join('') + rr(32, 82, 40, 36, 5, C.pink) + rr(80, 82, 40, 36, 5, C.yellow) + rr(128, 82, 40, 36, 5, C.blue),
  printer: p(rr(52, 22, 96, 60, 8, C.white), 1) + p(rr(20, 66, 160, 84, 24, C.blue), 3) + p(rr(46, 112, 108, 12, 6, C.deepBlue), 1) + p(rr(56, 116, 88, 66, 8, C.white)) + rr(68, 124, 64, 40, 4, C.yellow) + `<path transform="translate(86 130) scale(.14)" d="${heartD}" fill="${C.red}"/>` + p(circ(154, 90, 7, C.green), 1),
  album: p(rr(30, 30, 140, 142, 16, C.green), 3) + p(rr(30, 30, 26, 142, 10, C.deepGreen), 1) + p(rr(70, 62, 84, 74, 8, C.white), 1) + `<path transform="translate(84 68) scale(.28)" d="${heartD}" fill="${C.deepPink}"/>`,
  palette: p(path('M100 28Q180 30 180 100Q178 128 146 122Q120 118 124 146Q126 174 92 172Q22 162 22 98Q26 32 100 28Z', C.cream), 3) + p(circ(62, 84, 15, C.red) + circ(98, 60, 15, C.yellow) + circ(138, 78, 15, C.blue) + circ(62, 126, 15, C.green), 1),
  house: p(path('M100 28L180 98H20Z', C.red), 3) + p(rr(40, 92, 120, 82, 12, C.cream)) + p(rr(82, 118, 36, 56, 10, C.brown), 1) + circ(110, 148, 4, C.yellow),
  again: p(line('M154 74A62 62 0 1 0 162 112', C.deepBlue, 24)) + p(path('M168 40V88H120Z', C.deepBlue)),
  frame: p(rr(30, 22, 140, 158, 14, C.yellow), 3) + rr(48, 40, 104, 122, 8, C.white) + p(path('M52 158L84 104L108 136L124 116L148 158Z', C.green), 1) + p(circ(122, 72, 14, C.red), 1),
  picture: p(rr(18, 36, 164, 128, 20, C.white), 3) + rr(32, 50, 136, 100, 10, C.blue) + p(path('M36 146L78 88L110 128L130 106L164 146Z', C.green), 1) + p(circ(134, 76, 13, C.yellow), 1),
  child: p(circ(46, 84, 20, '#7A5140') + circ(154, 84, 20, '#7A5140')) + p(circ(100, 84, 56, '#7A5140'), 3) + p(path('M44 200Q48 142 100 142Q152 142 156 200Z', C.yellow)) + p(ell(100, 96, 46, 44, '#FFDCC0'), 2) + p(path('M54 88Q60 46 100 46Q140 46 146 88Q120 78 104 60Q88 82 54 88Z', '#7A5140'), 1) + face(100, 19),
  phone: p(rr(52, 16, 96, 168, 20, '#5B4D6E'), 3) + rr(62, 34, 76, 124, 8, C.cream) + p(circ(100, 96, 27, C.red)) + p(circ(100, 171, 6, C.cream), 1),
}
export const at = (name, x, y, s = 1, rot = 0, flip = false, op = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip ? -s : s} ${s}) translate(-100 -100)"${op < 1 ? ` opacity="${op}"` : ''}>${S[name]}</g>`
export { p, circ, ell, rr, path, line, starD }

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, createReadStream } from 'node:fs'
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import https from 'node:https'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generate } from 'selfsigned'
import { createRelay, infoResponse, lanAddresses } from './relay.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const cloud = !!process.env.PORT // 호스팅 서비스는 PORT를 정해 주고 HTTPS를 앞단에서 처리합니다
const PORT = Number(process.env.PORT ?? 8080)
const HTTPS_PORT = Number(process.env.HTTPS_PORT ?? 8443)

if (!existsSync(join(dist, 'index.html'))) {
  console.error('먼저 "npm run build"를 실행해 주세요.')
  process.exit(1)
}
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json',
}
const relay = createRelay()

function handle(req: IncomingMessage, res: ServerResponse) {
  let path: string
  try { path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname) } catch { res.writeHead(400).end(); return }
  if (path === '/api/info') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(infoResponse(req, server)); return }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return }
  let file = normalize(join(dist, path))
  if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
    if (extname(path)) { res.writeHead(404).end(); return }
    file = join(dist, 'index.html')
  }
  res.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff',
    'permissions-policy': 'camera=(self), microphone=()',
  })
  if (req.method === 'HEAD') res.end()
  else createReadStream(file).pipe(res)
}
const onUpgrade = (...a: Parameters<typeof relay.upgrade>) => { if (!relay.upgrade(...a)) a[1].destroy() }

const server = http.createServer(handle)
server.on('upgrade', onUpgrade)
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n📷 우리반 사진관\n  이 컴퓨터에서:  http://localhost:${PORT}`)
})

/** 같은 와이파이의 태블릿에서 카메라를 쓰려면 HTTPS가 필요해서 임시 인증서를 만듭니다. */
async function certificate() {
  const dir = join(root, '.cert'), file = join(dir, 'cert.json'), hosts = ['127.0.0.1', ...lanAddresses()]
  if (existsSync(file)) {
    const c = JSON.parse(readFileSync(file, 'utf8'))
    if (hosts.every((h) => c.hosts.includes(h)) && c.until > Date.now()) return c
  }
  const days = 365
  const pem = await generate([{ name: 'commonName', value: 'ourphotostudio.local' }], {
    keySize: 2048,
    notAfterDate: new Date(Date.now() + days * 864e5),
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, ...hosts.map((ip) => ({ type: 7 as const, ip }))] }],
  })
  const c = { key: pem.private, cert: pem.cert, hosts, until: Date.now() + (days - 5) * 864e5 }
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, JSON.stringify(c), { mode: 0o600 })
  return c
}
if (!cloud) {
  const { key, cert } = await certificate()
  const secure = https.createServer({ key, cert }, handle)
  secure.on('upgrade', onUpgrade)
  secure.listen(HTTPS_PORT, '0.0.0.0', () => {
    for (const ip of lanAddresses()) console.log(`  태블릿에서:     https://${ip}:${HTTPS_PORT}  (처음 한 번 "안전하지 않음" 안내에서 계속 진행)`)
    console.log('')
  })
}

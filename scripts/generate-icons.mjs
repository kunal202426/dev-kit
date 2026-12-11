import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.resolve(__dirname, '..')
const buildDir = path.join(appDir, 'build')
const publicDir = path.join(appDir, 'public')

const STOP1 = [0x63, 0x66, 0xf1]
const STOP2 = [0x8b, 0x5c, 0xf6]
const STOP3 = [0x06, 0xb6, 0xd4]

function clamp01(value) {
  return Math.max(0, Math.min(1, value))
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function gradientColor(t) {
  const x = clamp01(t)
  if (x <= 0.5) return mix(STOP1, STOP2, x / 0.5)
  return mix(STOP2, STOP3, (x - 0.5) / 0.5)
}

function insideRoundedRect(x, y, inset, radius) {
  const left = inset
  const top = inset
  const right = 1 - inset
  const bottom = 1 - inset
  if (x < left || x > right || y < top || y > bottom) return false
  const r = radius
  const cx = x < left + r ? left + r : x > right - r ? right - r : x
  const cy = y < top + r ? top + r : y > bottom - r ? bottom - r : y
  const dx = x - cx
  const dy = y - cy
  return dx * dx + dy * dy <= r * r
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax
  const vy = by - ay
  const wx = px - ax
  const wy = py - ay
  const lengthSquared = vx * vx + vy * vy
  const t = lengthSquared === 0 ? 0 : clamp01((wx * vx + wy * vy) / lengthSquared)
  const dx = px - (ax + vx * t)
  const dy = py - (ay + vy * t)
  return Math.sqrt(dx * dx + dy * dy)
}

function sampleIcon(x, y) {
  if (!insideRoundedRect(x, y, 0.035, 0.22)) return [0, 0, 0, 0]

  const t = clamp01((x + y) / 2)
  let [r, g, b] = gradientColor(t)

  const highlight = Math.max(0, 1 - Math.hypot((x - 0.3) / 0.55, (y - 0.18) / 0.5))
  const white = highlight * 0.3
  r = r + (255 - r) * white
  g = g + (255 - g) * white
  b = b + (255 - b) * white

  const stroke = 0.082
  const d1 = distanceToSegment(x, y, 0.275, 0.535, 0.445, 0.7)
  const d2 = distanceToSegment(x, y, 0.445, 0.7, 0.745, 0.355)
  if (Math.min(d1, d2) <= stroke / 2) {
    const edge = Math.min(d1, d2)
    const alpha = clamp01((stroke / 2 - edge) * 90)
    const shade = 245 - Math.round((1 - alpha) * 30)
    return [shade, shade, shade, 255]
  }

  return [Math.round(r), Math.round(g), Math.round(b), 255]
}

function renderIcon(size) {
  const samples = size <= 64 ? 5 : 3
  const rgba = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const px = (x + (sx + 0.5) / samples) / size
          const py = (y + (sy + 0.5) / samples) / size
          const [cr, cg, cb, ca] = sampleIcon(px, py)
          r += cr * ca
          g += cg * ca
          b += cb * ca
          a += ca
        }
      }
      const count = samples * samples
      const out = (y * size + x) * 4
      if (a === 0) {
        rgba[out] = 0
        rgba[out + 1] = 0
        rgba[out + 2] = 0
        rgba[out + 3] = 0
      } else {
        rgba[out] = Math.round(r / a)
        rgba[out + 1] = Math.round(g / a)
        rgba[out + 2] = Math.round(b / a)
        rgba[out + 3] = Math.round(a / count)
      }
    }
  }
  return rgba
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii')
  const body = Buffer.concat([typeBuffer, data])
  const out = Buffer.alloc(8 + data.length + 4)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), 8 + data.length)
  return out
}

function encodePng(size, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const idat = zlib.deflateSync(raw, { level: 9 })
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

function encodeIco(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  const entries = Buffer.alloc(16 * images.length)
  let offset = 6 + entries.length
  images.forEach((image, index) => {
    const entry = index * 16
    entries.writeUInt8(image.size >= 256 ? 0 : image.size, entry)
    entries.writeUInt8(image.size >= 256 ? 0 : image.size, entry + 1)
    entries.writeUInt8(0, entry + 2)
    entries.writeUInt8(0, entry + 3)
    entries.writeUInt16LE(1, entry + 4)
    entries.writeUInt16LE(32, entry + 6)
    entries.writeUInt32LE(image.png.length, entry + 8)
    entries.writeUInt32LE(offset, entry + 12)
    offset += image.png.length
  })
  return Buffer.concat([header, entries, ...images.map((image) => image.png)])
}

const ICNS_TYPES = new Map([
  [16, 'icp4'],
  [32, 'icp5'],
  [64, 'icp6'],
  [128, 'ic07'],
  [256, 'ic08'],
  [512, 'ic09'],
  [1024, 'ic10'],
])

function encodeIcns(images) {
  const entries = images.map((image) => {
    const type = ICNS_TYPES.get(image.size)
    if (!type) throw new Error(`Unsupported icns size ${image.size}`)
    const header = Buffer.alloc(8)
    header.write(type, 0, 'ascii')
    header.writeUInt32BE(image.png.length + 8, 4)
    return Buffer.concat([header, image.png])
  })
  const body = Buffer.concat(entries)
  const header = Buffer.alloc(8)
  header.write('icns', 0, 'ascii')
  header.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([header, body])
}

function main() {
  fs.mkdirSync(buildDir, { recursive: true })
  fs.mkdirSync(publicDir, { recursive: true })

  const cache = new Map()
  const pngFor = (size) => {
    if (!cache.has(size)) {
      const rgba = renderIcon(size)
      cache.set(size, encodePng(size, rgba))
    }
    return cache.get(size)
  }

  const master = pngFor(1024)
  fs.writeFileSync(path.join(buildDir, 'icon.png'), master)
  fs.writeFileSync(path.join(publicDir, 'favicon.png'), pngFor(256))

  const icoSizes = [256, 128, 64, 48, 32, 16]
  const ico = encodeIco(icoSizes.map((size) => ({ size, png: pngFor(size) })))
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), ico)

  const icnsSizes = [16, 32, 64, 128, 256, 512, 1024]
  const icns = encodeIcns(icnsSizes.map((size) => ({ size, png: pngFor(size) })))
  fs.writeFileSync(path.join(buildDir, 'icon.icns'), icns)

  console.log(`Generated build/icon.png (${master.length} bytes)`)
  console.log(`Generated build/icon.ico (${ico.length} bytes)`)
  console.log(`Generated build/icon.icns (${icns.length} bytes)`)
  console.log(`Generated public/favicon.png (${cache.get(256).length} bytes)`)
}

main()

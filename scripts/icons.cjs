// Draws the menu bar and system tray icons in assets/, and makes the Windows app icon, icon.ico,
// from icon.png. Run with `npm run icons`. The picture itself, icon.png, is not drawn here.
const { app, BrowserWindow } = require('electron')
const { readFileSync, writeFileSync } = require('node:fs')
const path = require('node:path')

// The cup is Lucide's "coffee" (ISC license), as in the Miunit status bar.
const cup =
  '<path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>'
const steam = '<path d="M10 2v2M14 2v2M6 2v2"/>'
const glyph = (body, color, width = 2) =>
  `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
const svg = (size, box, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${box}">${body}</svg>`
const tray = (size, body, color, box = '0 0 24 24') => svg(size, box, glyph(body, color))

const images = {}
// Windows shows its icons small, so there the cup fills the whole width.
for (const [name, body, windowsBox] of [
  ['idle', cup, '1.5 4 21 21'],
  ['awake', cup + steam, '1.5 1 21 21'],
])
  for (const [suffix, scale] of [
    ['', 1],
    ['@2x', 2],
  ]) {
    images[`tray-${name}Template${suffix}.png`] = [18 * scale, tray(18 * scale, body, '#000')]
    // Windows taskbars are light or dark, so this one uses a color that shows on both.
    images[`tray-${name}${suffix}.png`] = [
      16 * scale,
      tray(16 * scale, body, '#3b8cf5', windowsBox),
    ]
  }

// icon.png has the empty border of a Mac icon, which looks too small on a Windows taskbar. Here the
// picture fills the icon, and small sizes come closer to the cup and are brighter.
const whole = { x: 102, y: 102, side: 820, filter: 'none' }
const closer = { x: 202, y: 186, side: 700, filter: 'brightness(1.18) saturate(1.1)' }
const windowsSizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]

// Runs in the page.
async function drawAppIcon(source, { x, y, side, filter }, size) {
  const image = new Image()
  image.src = source
  await image.decode()
  const canvas = (width) => {
    const element = Object.assign(document.createElement('canvas'), { width, height: width })
    const context = element.getContext('2d')
    context.imageSmoothingQuality = 'high'
    return { element, context }
  }
  let { element, context } = canvas(1024)
  context.beginPath()
  context.roundRect(0, 0, 1024, 1024, 205)
  context.clip()
  context.filter = filter
  context.drawImage(image, x, y, side, side, 0, 0, 1024, 1024)
  // Halving step by step keeps small sizes clean.
  while (element.width > size) {
    const next = canvas(Math.max(size, element.width / 2))
    next.context.drawImage(element, 0, 0, next.element.width, next.element.width)
    element = next.element
  }
  return element.toDataURL('image/png')
}

/** Puts PNG pictures into one .ico file: a header, a list of the pictures, then the pictures. */
function ico(pictures) {
  const header = Buffer.alloc(6 + 16 * pictures.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pictures.length, 4)
  let offset = header.length
  pictures.forEach(({ size, png }, index) => {
    const entry = 6 + 16 * index
    header.writeUInt8(size % 256, entry) // 0 stands for 256.
    header.writeUInt8(size % 256, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...pictures.map(({ png }) => png)])
}

const asset = (name) => path.join(__dirname, '../assets', name)
const decode = (url) => Buffer.from(url.split(',')[1], 'base64')

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  await window.loadURL('data:text/html,')
  for (const [name, [size, source]] of Object.entries(images)) {
    const url = await window.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const image = new Image()
      image.onerror = reject
      image.onload = () => {
        const canvas = Object.assign(document.createElement('canvas'), { width: ${size}, height: ${size} })
        canvas.getContext('2d').drawImage(image, 0, 0, ${size}, ${size})
        resolve(canvas.toDataURL('image/png'))
      }
      image.src = ${JSON.stringify('data:image/svg+xml,' + encodeURIComponent(source))}
    })`)
    writeFileSync(asset(name), decode(url))
  }
  const source = `data:image/png;base64,${readFileSync(asset('icon.png')).toString('base64')}`
  const pictures = []
  for (const size of windowsSizes) {
    const input = [source, size > 48 ? whole : closer, size].map((value) => JSON.stringify(value))
    const url = await window.webContents.executeJavaScript(`(${drawAppIcon})(${input})`)
    pictures.push({ size, png: decode(url) })
  }
  writeFileSync(asset('icon.ico'), ico(pictures))
  app.quit()
})

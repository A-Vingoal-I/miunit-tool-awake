// Draws every icon in assets/ from the shapes below. Run with `npm run icons`.
const { app, BrowserWindow } = require('electron')
const { writeFileSync } = require('node:fs')
const path = require('node:path')

// The cup is Lucide's "coffee" (ISC license), as in the Miunit status bar.
const cup =
  '<path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>'
const steam = '<path d="M10 2v2M14 2v2M6 2v2"/>'
const glyph = (body, color, width = 2) =>
  `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
const svg = (size, box, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}">${body}</svg>`
const tile = (inset, radius) => `
  <defs><linearGradient id="g" x2="1" y2="1">
    <stop stop-color="#1e8cff"/><stop offset=".55" stop-color="#4a4dff"/><stop offset="1" stop-color="#a63cff"/>
  </linearGradient></defs>
  <rect x="${inset}" y="${inset}" width="${1024 - 2 * inset}" height="${1024 - 2 * inset}" rx="${radius}" fill="url(#g)"/>
  <g transform="translate(272 262) scale(20)">${glyph(cup + steam, '#fff', 1.9)}</g>`
const tray = (size, body, color) => svg(size, 24, glyph(body, color))

const images = {
  'icon.png': [1024, svg(1024, 1024, tile(100, 185))],
}
for (const [name, body] of [
  ['idle', cup],
  ['awake', cup + steam],
])
  for (const [suffix, scale] of [
    ['', 1],
    ['@2x', 2],
  ]) {
    images[`tray-${name}Template${suffix}.png`] = [18 * scale, tray(18 * scale, body, '#000')]
    // Windows taskbars are light or dark, so this one uses a color that shows on both.
    images[`tray-${name}${suffix}.png`] = [16 * scale, tray(16 * scale, body, '#3b8cf5')]
  }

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
    writeFileSync(path.join(__dirname, '../assets', name), Buffer.from(url.split(',')[1], 'base64'))
  }
  app.quit()
})

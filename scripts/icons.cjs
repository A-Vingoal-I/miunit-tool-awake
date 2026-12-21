// Draws every icon in assets/ from the shapes below. Run with `npm run icons`.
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
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}">${body}</svg>`
const logo = readFileSync(path.join(__dirname, 'miunit-logo.png'), 'base64')
// The Miunit logo with a cup of coffee beside it, on a night sky.
const appIcon = `
  <defs>
    <linearGradient id="night" x2="0" y2="1"><stop stop-color="#26315e"/><stop offset="1" stop-color="#0d1230"/></linearGradient>
    <linearGradient id="cup" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#cdd8f6"/></linearGradient>
    <linearGradient id="coffee" x2="0" y2="1"><stop stop-color="#8a5236"/><stop offset="1" stop-color="#5a301f"/></linearGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#0a1033" flood-opacity=".45"/>
    </filter>
  </defs>
  <rect x="100" y="100" width="824" height="824" rx="185" fill="url(#night)"/>
  <image href="data:image/png;base64,${logo}" x="152" y="142" width="575" height="575"/>
  <g transform="translate(500 610) scale(.88)" filter="url(#shadow)">
    <path d="M292 62h22a62 62 0 0 1 0 124h-40" fill="none" stroke="#d5def8" stroke-width="32"/>
    <path d="M0 30H300V140a110 110 0 0 1-110 110H110A110 110 0 0 1 0 140Z" fill="url(#cup)"/>
    <ellipse cx="150" cy="30" rx="150" ry="34" fill="#fff"/>
    <ellipse cx="150" cy="31" rx="126" ry="23" fill="url(#coffee)"/>
  </g>`
const tray = (size, body, color) => svg(size, 24, glyph(body, color))

const images = {
  'icon.png': [1024, svg(1024, 1024, appIcon)],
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
      image.onload = async () => {
        await image.decode()
        // The logo inside the drawing is decoded on its own.
        await new Promise((done) => setTimeout(done, 200))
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

// Generates resources/icon.png, resources/icon.ico and docs/icon.png.
// Run with: npm run icon

const sharp = require('sharp')
const fs = require('fs')

// The bolt is point-symmetric around the centre of the 512 grid, so it sits optically centred.
// src/renderer/src/components/controls.tsx uses the same path for the in-app mark.
const BOLT = 'M296 76 156 276h124l-64 160 140-200H232l64-160Z'

// Full-size icon: dark rounded square, soft light behind the bolt, white bolt.
const fullSvg = `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#262626"/>
      <stop offset="1" stop-color="#111111"/>
    </linearGradient>
    <radialGradient id="light" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.13"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bolt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#d4d4d4"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0.03"/>
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="480" height="480" rx="108" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="200" fill="url(#light)"/>
  <rect x="17" y="17" width="478" height="478" rx="107" fill="none" stroke="url(#edge)" stroke-width="2"/>
  <path d="${BOLT}" fill="url(#bolt)" stroke="url(#bolt)" stroke-width="14" stroke-linejoin="round"/>
</svg>`

// Small sizes (tray, taskbar, Explorer lists): no glow or edge, and a bigger bolt so it stays legible.
const smallSvg = `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="512" height="512" rx="112" fill="#1c1c1c"/>
  <g transform="translate(256 256) scale(1.16) translate(-256 -256)">
    <path d="${BOLT}" fill="#ffffff" stroke="#ffffff" stroke-width="16" stroke-linejoin="round"/>
  </g>
</svg>`

const render = (svg, size) =>
  sharp(Buffer.from(svg), { density: 72 * (size / 512) * 4 })
    .resize(size, size)
    .png()
    .toBuffer()

async function main() {
  const png = await render(fullSvg, 512)
  fs.writeFileSync('resources/icon.png', png)
  fs.writeFileSync('docs/icon.png', png)

  // Each ICO size is rendered from the vector instead of downscaled from 512 px.
  const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
  const frames = await Promise.all(
    sizes.map((size) => render(size <= 32 ? smallSvg : fullSvg, size))
  )
  const { default: pngToIco } = await import('png-to-ico')
  fs.writeFileSync('resources/icon.ico', await pngToIco(frames))

  console.log(
    `Wrote resources/icon.png, docs/icon.png and resources/icon.ico (${sizes.join(', ')})`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

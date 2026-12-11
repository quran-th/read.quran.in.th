import { backgroundFromColor, type ShareCardBackground } from '~/utils/shareCard'

export interface SharePreset {
  id: string
  background: ShareCardBackground
  text: string
}

// Ordered light to dark, each tuned to a mood common in the Qur'an
export const SHARE_PRESETS: SharePreset[] = [
  { id: 'nur', background: { base: '#f7f0dc', blobs: ['#fffaf0', '#f1dca6', '#fbefd0', '#e8d3a0'] }, text: '#3a2f1c' },
  { id: 'dawn', background: { base: '#3d5f73', blobs: ['#e9a77f', '#3f8a8c', '#c7627a', '#f0c27b'], scrim: 0.12 }, text: '#ffffff' },
  { id: 'blossom', background: { base: '#f6dcd6', blobs: ['#f3b7c3', '#fde3c3', '#cfe1ea', '#f0c9d8'] }, text: '#3b2a33' },
  { id: 'forgiveness', background: { base: '#d9d1ea', blobs: ['#efe8f6', '#b9acd8', '#f2dfe6', '#c7d3ea'] }, text: '#2f2840' },
  { id: 'firdaus', background: { base: '#e6eed6', blobs: ['#fdfcf3', '#c6ddb0', '#f2e4b0', '#b5d6c3'] }, text: '#26361f' },
  { id: 'paper', background: { base: '#f6f1e6', blobs: ['#ead9bd', '#dfe6d3', '#f3dccd', '#e6ddc9'] }, text: '#2b2925' },
  { id: 'mist', background: { base: '#c9ced3', blobs: ['#e6e9ec', '#aab4bd', '#dde2e0', '#b8c2c8'] }, text: '#2a3038' },
  { id: 'desert', background: { base: '#d1a473', blobs: ['#ecd0a6', '#b8794e', '#f3e0bf', '#a8643f'] }, text: '#2e1f14' },
  { id: 'sage', background: { base: '#4d6b58', blobs: ['#9db59a', '#2f4437', '#c9b98f', '#6f8f7a'], scrim: 0.06 }, text: '#fbf8f1' },
  { id: 'orchard', background: { base: '#47652f', blobs: ['#a9c46a', '#e2b95a', '#2c4a22', '#c9814f'], scrim: 0.08 }, text: '#fbf6e6' },
  { id: 'rivers', background: { base: '#2c6658', blobs: ['#7cc4ad', '#d5e6b0', '#2f8a78', '#9fcfdc'], scrim: 0.1 }, text: '#ffffff' },
  { id: 'garden', background: { base: '#1f4d3a', blobs: ['#4f9a6b', '#a7c97f', '#173a2c', '#2f7a6a'], scrim: 0.08 }, text: '#f6f3e4' },
  { id: 'shade', background: { base: '#142e24', blobs: ['#2d5a44', '#8db679', '#0d1f17', '#5d8c68'] }, text: '#eef3e2' },
  { id: 'rain', background: { base: '#2f5d66', blobs: ['#7fb7b0', '#3e7f7a', '#a9c8c0', '#25474f'], scrim: 0.1 }, text: '#ffffff' },
  { id: 'lagoon', background: { base: '#16424d', blobs: ['#2a9d8f', '#9cc5a1', '#1d3557', '#e9c46a'], scrim: 0.1 }, text: '#ffffff' },
  { id: 'sea', background: { base: '#0b2a3f', blobs: ['#145a7a', '#0f3d5c', '#2f8aa0', '#06192a'] }, text: '#e9f4f7' },
  { id: 'dusk', background: { base: '#2b2150', blobs: ['#7b4f9e', '#e07a5f', '#3d5a80', '#f2a65a'], scrim: 0.1 }, text: '#ffffff' },
  { id: 'hereafter', background: { base: '#2b2f3a', blobs: ['#8a8f9c', '#3c4252', '#c9b48a', '#1c1f28'], scrim: 0.1 }, text: '#f3efe6' },
  { id: 'lonely', background: { base: '#3a4250', blobs: ['#5b6676', '#2a313d', '#6f7b8a', '#232933'], scrim: 0.06 }, text: '#e6eaef' },
  { id: 'majesty', background: { base: '#080a1f', blobs: ['#2a2a6e', '#4b2d6b', '#0e1233', '#1c4766'] }, text: '#f2dfa6' },
  { id: 'night', background: { base: '#0e1524', blobs: ['#1f3358', '#174a5e', '#4b3466', '#0f2238'] }, text: '#f3e7c6' },
  { id: 'ember', background: { base: '#2a1512', blobs: ['#7a2e1f', '#3d1a14', '#a8552c', '#1c0d0b'] }, text: '#f6e6d8' },
  { id: 'hellfire', background: { base: '#120504', blobs: ['#2a0a06', '#4a0f0a', '#c2410c', '#7f1d1d'] }, text: '#fde8d4' },
  { id: 'despair', background: { base: '#0b0c0f', blobs: ['#1a1d24', '#121418', '#22262e', '#08090b'] }, text: '#c9ccd3' },
]

/** The share card's mesh as CSS, for previews and cards drawn in the page rather than on canvas */
export function meshCss(bg: ShareCardBackground) {
  const [a, b, c, d] = bg.blobs
  return `radial-gradient(circle at 15% 15%, ${a}, transparent 60%), radial-gradient(circle at 95% 45%, ${b}, transparent 60%), radial-gradient(circle at 20% 85%, ${c}, transparent 60%), radial-gradient(circle at 85% 100%, ${d ?? c}, transparent 60%), ${bg.base}`
}

export const SHARE_PRESET_IDS = new Set(SHARE_PRESETS.map((p) => p.id))
const HEX = /^[0-9a-f]{6}$/i

/** A card design as it travels in a shared link: a preset id or a custom hex background, plus an optional text colour */
export interface ShareDesign {
  bg: string
  tc?: string
}

export function designFromQuery(bg: unknown, tc: unknown): ShareDesign | null {
  if (typeof bg !== 'string' || !(SHARE_PRESET_IDS.has(bg) || HEX.test(bg))) return null
  return { bg: bg.toLowerCase(), tc: typeof tc === 'string' && HEX.test(tc) ? tc.toLowerCase() : undefined }
}

/** The colours the OG worker draws: base plus mesh blobs, scrim and text */
export function designColors(design: ShareDesign) {
  const preset = SHARE_PRESETS.find((p) => p.id === design.bg)
  const background: ShareCardBackground = preset ? preset.background : backgroundFromColor(`#${design.bg}`)
  const text = design.tc ? `#${design.tc}` : preset?.text ?? '#ffffff'
  return { background, text }
}

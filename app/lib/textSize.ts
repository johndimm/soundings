export const TEXT_SIZES = [62, 75, 87, 100, 115, 130]
export const DEFAULT_TEXT_SIZE = 100
export const TEXT_SIZE_EVENT = 'earprint-text-size'
const KEY = 'earprint-text-size'

export function readTextSize(): number {
  try {
    const saved = Number(localStorage.getItem(KEY))
    if (TEXT_SIZES.includes(saved)) return saved
  } catch {}
  return DEFAULT_TEXT_SIZE
}

export function applyTextSize(size: number) {
  document.documentElement.style.fontSize = `${size}%`
  try { localStorage.setItem(KEY, String(size)) } catch {}
  window.dispatchEvent(new CustomEvent(TEXT_SIZE_EVENT, { detail: size }))
}

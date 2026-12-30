import { arrange } from './arrange'

/** Works in the background, so that the page keeps moving meanwhile. */
self.onmessage = (e: MessageEvent<{ key: number; ask: Parameters<typeof arrange> }>) => {
  self.postMessage({ key: e.data.key, places: arrange(...e.data.ask) })
}

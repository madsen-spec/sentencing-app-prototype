/* The page scanner that iPhone and iPad bring along (ios/App/App/PageScanner.swift). It finds the edges of each page and lays it flat. Every other device uses the camera in the app (Camera.jsx).
   The pages come over one at a time and stay in memory. The plugin writes no file. */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { log, platform } from '../platform.js';

const plugin = platform === 'ios' && Capacitor.isPluginAvailable('PageScanner') ? registerPlugin('PageScanner') : null;
export const canScanPages = !!plugin;
const fileOf = data => {
  const text = atob(data),
    b = new Uint8Array(text.length);
  for (let i = 0; i < b.length; i++) b[i] = text.charCodeAt(i);
  return new File([b], 'page.jpg', { type: 'image/jpeg' });
};
/* An iPhone or iPad copies a photo or PDF that was chosen into the temporary folder of the app. Such copies go when a scan closes. Android hands the app the file itself. */
export const clearPicks = () => plugin?.clean().catch(() => {});
/* → { pages, over, missed }: the pages, none when the person closed the scanner, how many were too many, and the numbers of those that did not come over. null when it could not start.
   step(n, total) is told before each page. A person who stops keeps the pages that are here. */
export async function scanPages(most, step, signal) {
  try {
    const { count } = await plugin.scan(),
      total = Math.min(count, most),
      pages = [],
      missed = [];
    for (let i = 0; i < total; i++) {
      if (signal?.aborted) {
        missed.push(i + 1);
        continue;
      }
      step?.(i + 1, total);
      const one = () => plugin.page({ index: i }).then(x => fileOf(x.data));
      try {
        pages.push(await one().catch(one));
      } catch (e) {
        log('a page of the scanner did not come over', e);
        missed.push(i + 1);
      }
    }
    return { pages, over: Math.max(0, count - most), missed };
  } catch (e) {
    log('the page scanner did not start', e);
    return null;
  } finally {
    plugin.done().catch(() => {});
  }
}

/* A photo as the pixels that the reader works on, and the page that it gives back as a picture for the screen. Both stay in memory. */
const LONGEST = 3300;
const drawn = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
const drop = c => (c.width = c.height = 1);
export async function pixelsOf(file) {
  const url = URL.createObjectURL(file),
    img = new Image();
  try {
    img.src = url;
    await img.decode();
    const k = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight)),
      c = drawn(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)),
      g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
    drop(c);
    return { data, width, height, channels: 4 };
  } finally {
    img.src = '';
    URL.revokeObjectURL(url);
  }
}
export async function urlOf({ data, width, height }) {
  const c = drawn(width, height),
    g = c.getContext('2d'),
    out = g.createImageData(width, height);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    out.data[j] = data[i];
    out.data[j + 1] = data[i + 1];
    out.data[j + 2] = data[i + 2];
    out.data[j + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
  drop(c);
  if (!blob) throw Object.assign(new Error('memory'), { code: 'memory' });
  return URL.createObjectURL(blob);
}

/* The pages of one complaint before they are read: what was chosen or photographed, in order, with what a person did to each. Everything stays in memory, and the photo itself is never changed. */
import { plainPicture, pictureOf } from '../../reader/packet.mjs';

const MB = 1024 * 1024;
export const MOST = 20,
  LARGEST = 40 * MB,
  ALL = 120 * MB;
/* Thrown with words for the screen. */
export class Refused extends Error {}
const refuse = t => {
  throw new Refused(t);
};
const hex = b => Array.from(new Uint8Array(b), n => n.toString(16).padStart(2, '0')).join('');
export const digest = async bytes => hex(await crypto.subtle.digest('SHA-256', bytes));
export function kindOf(b) {
  const starts = (...a) => a.every((n, i) => b[i] === n);
  if (starts(37, 80, 68, 70, 45)) return 'pdf';
  if (starts(255, 216, 255)) return 'jpg';
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return 'png';
  return '';
}
let serial = 0;
/* from: camera, scanner, photo or file. */
export async function pageOf(file, from) {
  if (!file.size) refuse('That file is empty.');
  if (file.size > LARGEST) refuse('That file is larger than 40 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer()),
    type = kindOf(bytes);
  if (!type)
    refuse('Choose a PDF, or pictures in JPEG or PNG form. Other forms, such as HEIC or Word, cannot be read here.');
  if (type !== 'pdf') {
    let p = null;
    try {
      p = pictureOf(bytes);
    } catch {
      refuse('That picture is damaged. Take it again or choose another.');
    }
    if (p.deepGray)
      refuse('This PNG keeps its gray in 16 bits, and the print would fade here. Save it as a JPEG and choose that.');
    if (p.width * p.height > 42e6) refuse('That picture has too many pixels. Choose one under 42 megapixels.');
  }
  return {
    id: 'page' + ++serial,
    type,
    from,
    bytes,
    hash: await digest(bytes),
    /* look: the reader's first look at it. corners, turn and even: what is cut, turned and lit evenly. final: the picture that comes of it. */
    look: null,
    corners: null,
    turn: 0,
    even: false,
    pages: 1,
    final: null,
    thumb: null,
    state: 'new',
  };
}
export function fitsWith(items, more) {
  const all = [...items, ...more];
  if (all.length > 1 && all.some(x => x.type === 'pdf'))
    refuse('Use one PDF, or pictures of one complaint, but not both. Remove what is not needed first.');
  if (all.length > MOST) refuse(`One complaint can have up to ${MOST} pages here.`);
  if (all.reduce((n, x) => n + x.bytes.length, 0) > ALL)
    refuse('Together these pages are larger than 120 MB. Use smaller pictures.');
  if (new Set(all.map(x => x.hash)).size !== all.length) refuse('That page is already in the list.');
  return all;
}
export const edited = x => !!x.corners || x.turn % 4 !== 0 || x.even;
/* What goes to the reader for one page, and whether that is the file as it came. Among several, only a plain JPEG can go in untouched. */
export const needsDrawing = (x, alone) =>
  x.type !== 'pdf' && (edited(x) || (alone ? !!pictureOf(x.bytes).more : !plainPicture(x.bytes)));
/* Which original each page of the document came from, and what was done to it. */
export const manifestOf = items =>
  items.map((x, i) => ({
    page: i + 1,
    from: x.from,
    sha256: x.hash,
    turned: (x.turn % 4) * 90,
    lit: x.even,
    cut: x.corners ? x.corners.map(p => p.map(n => +n.toFixed(4))) : null,
  }));

/* What a person should know about a picture before it is read. The limits were set with the fictional pages (tests/reader/pages.test.mjs). A picture past them can still be read: the person decides. */
export const LIMITS = { short: 1000, sharp: 0.45, paper: 60, burnt: 0.04, printed: 3, even: 0.9 };
export function troubles(q) {
  if (!q) return [];
  if (q.printed < LIMITS.printed) return ['blank'];
  return [
    q.sharp < LIMITS.sharp && 'blurred',
    q.short < LIMITS.short && 'small',
    q.paper < LIMITS.paper && 'dark',
    q.burnt > LIMITS.burnt && 'burnt',
  ].filter(Boolean);
}
/* Strong shadows hide print from the reader, so such a page is lit evenly first. */
export const needsLight = q => !!q && (q.even < LIMITS.even || q.paper < 95);
export const TROUBLE = {
  blurred: 'The print looks blurred. Hold still and take it again.',
  small: 'The page is small in this picture. Move closer.',
  dark: 'The page is dark. Add light.',
  burnt: 'A bright spot hides part of the page. Move the lamp or turn the light off.',
  blank: 'No print can be seen on this page.',
};

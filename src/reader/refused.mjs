/* Whether this device refused an engine more memory for good.
   Not every engine says so itself. PDFium leaves the picture of a page white, and the page would count as blank. OpenCV fails without a reason. So the asking is watched: an engine asks three times, each time for a little less, and any growth that is granted ends the row.
   Where this says yes, the result cannot be trusted and is given up. */
const real = WebAssembly.Memory.prototype.grow;
let row = new WeakMap(),
  yes = false;
WebAssembly.Memory.prototype.grow = function (pages) {
  try {
    const before = real.call(this, pages);
    row.delete(this);
    return before;
  } catch (e) {
    const n = (row.get(this) || 0) + 1;
    row.set(this, n);
    if (n > 2) yes = true;
    throw e;
  }
};
export const refused = () => yes;
export const forgetRefused = () => {
  row = new WeakMap();
  yes = false;
};

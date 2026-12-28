/* What went wrong, as one word. ours: the word for what the reader itself does not accept. Its own errors come over as errors of Python and carry a type. Anything else is an engine that stopped. */
const MEMORY = /(out of|not enough|insufficient) memory|allocat/i;
export const failed = (e, ours) =>
  Object.assign(e, {
    code:
      (typeof e.code === 'string' && e.code) ||
      (/Memory/.test(e.type || '') || MEMORY.test(e.message || '')
        ? 'memory'
        : e.type && !/^Js|^InternalError/.test(e.type)
        ? ours
        : 'stopped'),
  });
/* The reader goes on after a page that failed and marks it. Where the device was the reason, the whole reading is given up instead, so no page is missing without a word. */
export const broken = x => {
  const flags = x.pages.flatMap(p => p.flags);
  return flags.some(f => /^page_error_.*Memory/.test(f))
    ? 'memory'
    : flags.some(f => /^page_error_(Js|Internal)|^ocr_unavailable$/.test(f))
    ? 'stopped'
    : '';
};

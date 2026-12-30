/* The texts come over when somebody first asks for them, one title at a time, so the app opens as fast as before. In an installed app and in the copy that the web version keeps, they are on the device. */
import { load, parts, texts } from './law-files.js';
const held = new Map();
const get = (files, path) => {
  if (!files[path]) return Promise.resolve({});
  if (!held.has(path))
    held.set(
      path,
      load(files[path]).catch(e => {
        held.delete(path); // a lost connection is not kept, so the next tap tries again
        throw e;
      }),
    );
  return held.get(path);
};
export const lawOf = async title => {
  const [statutes, elements] = await Promise.all([
    get(texts, `../../../statutes/${title}.json`),
    get(parts, `../../../content/elements/${title}.json`),
  ]);
  return { statutes, elements };
};

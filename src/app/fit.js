/* Whether the rules and the lists in this copy are the ones its calculator was built with. A browser can keep an old file beside a new one, and a figure made from such a pair was never tested. So the start compares each file with the print taken when this copy was built. With one difference nothing is calculated (main.jsx). */
import built from 'virtual:versions';
import { dataPrint } from '../engine/versions.mjs';
const files = import.meta.glob(
  ['../../rules/*.json', '../data/*.json', '../../content/plain.json', '../../content/guide.json'],
  { eager: true, import: 'default' },
);
export const printOfData = dataPrint;
let differ = null;
/* The files that do not fit, by their place in the project. None means that the copy is whole. */
export function fits() {
  if (differ) return differ;
  const here = Object.fromEntries(
    Object.entries(files).map(([f, value]) => [
      f.replace(/^(\.\.\/)+/, '').replace(/^data\//, 'src/data/'),
      dataPrint(value),
    ]),
  );
  return (differ = Object.keys({ ...built.fits, ...here })
    .filter(f => built.fits[f] !== here[f])
    .sort());
}

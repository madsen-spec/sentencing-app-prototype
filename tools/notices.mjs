/* The licenses of the parts that ship inside the app: a list, and the same as one text. */
import fs from 'node:fs';
const read = f => fs.readFileSync(f, 'utf8');
/* These two hold work by more people than their license file names. The file that is used carries their notices, and the build of the app leaves every comment out. */
const HOLDS = { jspdf: 'dist/jspdf.es.min.js', pako: 'dist/pako.esm.mjs' },
  held = f => [
    ...new Set(
      (read(f).match(/\/\*[^]*?\*\/|^\/\/.*(?:\n\/\/.*)*/gm) || []).filter(c => /licen[cs]e|copyright|\(c\)/i.test(c)),
    ),
  ];
/* The tools that build the app put a few small helpers of their own into it. Vite's file goes on with the licenses of what is inside Vite and not in the app. */
const TOOLS = ['node_modules/vite', 'node_modules/rolldown'],
  own = t => t.split(/^# Licenses of bundled/m)[0].trim();
export const notices = Object.entries(JSON.parse(read('package-lock.json')).packages)
  .filter(([k, p]) => k && (TOOLS.includes(k) || (!p.dev && !p.optional && !p.devOptional)))
  .map(([k, p]) => {
    const dir = fs.existsSync(k) ? fs.readdirSync(k) : [],
      f = dir.find(x => /^(licen[cs]e|copying)(\.|$)/i.test(x)),
      name = k.replace(/^.*node_modules\//, ''),
      more = HOLDS[name] ? held(k + '/' + HOLDS[name]) : [];
    return {
      name,
      version: p.version,
      license: p.license,
      text: [
        f ? own(read(k + '/' + f)) : '',
        ...(more.length ? ['The notices inside it, word for word:', ...more] : []),
      ].join('\n\n'),
    };
  });
const line = n => `${n.name} ${n.version} (${n.license || 'license not stated'})`;
export const noticesText = [
  'Parts of this app were written by others. Each is listed here with its license.',
  '',
  ...notices.map(line),
  '',
  ...notices.map(n =>
    ['-'.repeat(72), line(n), '', n.text || 'The package does not include a copy of its license.', ''].join('\n'),
  ),
].join('\n');

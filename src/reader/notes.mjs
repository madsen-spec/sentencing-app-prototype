/* What the reader noted about the fields of one row: the places it doubts, other readings of the same print, and where to look. It says what the reader's own review page says, under the same conditions and in the same words (Charge Reader 1.8.1, review.js: sourcePanels and card). Only its form is new: a list that a screen of this app can draw. */
import { explain } from './messages.mjs';

export const LABELS = {
  number: 'No.',
  counts: 'Quantity',
  grade: 'Grade',
  title: 'Title',
  section: 'Section',
  subsection: 'Subsection',
  description: 'Description as printed',
  original_number: 'Original no.',
  inchoate: 'Inchoate offense',
  offense_date: 'Offense date',
  disposition: 'Disposition as printed',
};
const word = s => String(s || '').replaceAll('_', ' '),
  named = k => LABELS[k] || word(k).replace(/^./, c => c.toUpperCase()),
  unique = l => [...new Set(l)],
  show = v => (v === null || v === undefined || v === '' ? 'blank' : String(v)),
  texts = l => unique(l.filter(s => typeof s === 'string' && s.trim()));
export const isBox = b =>
  Array.isArray(b) && b.length === 4 && b.every(n => n >= 0 && n <= 1) && b[2] > b[0] && b[3] > b[1];
const citation = v => {
  const code = !v.title && /^LO \d/.test(v.section || '');
  return [
    code ? 'LO § ' + v.section.slice(3) : (v.title || '?') + ' § ' + (v.section || '?'),
    v.subsection || '',
    v.grade ? ' · ' + v.grade : '',
  ]
    .filter(Boolean)
    .join(' ');
};

/* → [{ title, lines, places: [{ label, page, box }] }] */
export function notesOf(row) {
  const out = [],
    ev = row.evidence,
    f = ev.fields || {},
    note = (title, lines = [], places = []) =>
      out.push({
        title,
        lines: lines.filter(Boolean),
        places: places
          .filter(p => p && isBox(p[1]))
          .map(([label, box, page]) => ({ label, box, page: page || ev.page })),
      });
  if (row.provisional && !f.printed_table && !row.flags.includes('check_description_boundary'))
    note('Possible handwritten addition', [
      'Check the notation on the original before counting it. A nearby mark may refer to something else. No quantity has been assumed.',
    ]);

  const caption = f.description;
  if (caption?.withheld && caption.column_band)
    note(
      'Check the complaint row',
      [
        'The charge boxes are legible enough to review. The reader could not confirm a separate description. Leave it blank unless you can identify the heading on this form.',
      ],
      [
        ['Form labels', caption.column_band],
        ['Complaint row', ev.box],
        ['Surrounding text', caption.panel_bounds],
        ['Possible heading', caption.review_band],
      ],
    );

  const t = f.printed_table;
  if (t) {
    const obs = t.observations || {},
      cite = obs.citation || {},
      desc = obs.description || {},
      before = f.earlier_docket_reading,
      values = t.values || {},
      lines = [],
      places = [];
    if (row.flags.includes('unresolved_negative')) lines.push(explain('unresolved_negative'));
    const checks = desc.checked_words?.words || [];
    if (checks.length) {
      lines.push(explain('check_critical_words'));
      checks.forEach(c => places.push([`“${c.word}” on line ${c.line}`, desc.boxes?.[c.line - 1]]));
    }
    if (t.status === 'new_row')
      lines.push('Check the printed sequence and each column. One listed row may repeat elsewhere in this packet.');
    if (t.status === 'unclear')
      lines.push('The image check was inconclusive. The earlier reading remains in the fields below.');
    for (const key of t.differences || []) {
      if (key === 'description' && f.description_scan) continue;
      const seen = Object.hasOwn(values, key) ? show(values[key]) : 'unclear',
        text = t.changed?.includes(key)
          ? `${show((before?.values || row)[key])} → ${show(row[key])}`
          : `${show(row[key])} retained`;
      lines.push(`${named(key)}: ${text}. Image reading: ${seen}`);
    }
    if (cite.pending?.length) {
      lines.push(
        `Unconfirmed on image: ${cite.pending
          .map(k => named(k).toLowerCase())
          .join(', ')}. Confirm the printed citation before using it.`,
      );
      if (cite.optical_candidate) lines.push(`Possible reading only: ${citation(cite.optical_candidate)}`);
    }
    if (desc.outside_column?.outside?.length) {
      lines.push(
        'The earlier text included material outside the description column. Check the boundary before accepting the shorter wording.',
      );
      desc.outside_column.outside.forEach((x, i) => {
        lines.push(`${x.text} (${word(x.role)})`);
        places.push([`Excluded fragment ${i + 1}`, x.box]);
      });
    }
    if (desc.aligned_case_reading)
      lines.push('Two image readings agree on capitalization. Compare the upright letter in the line alternatives.');
    if (['ambiguous_internal_stem', 'ambiguous_stem'].includes(cite.selection_reason))
      lines.push(
        'The image may show 1, capital I, lowercase i or lowercase l. The unresolved subsection is blank. Compare the source with the alternative readings.',
      );
    (desc.lines || []).forEach((l, i) => {
      if (l.disputed_punctuation?.length) {
        lines.push('Readers disagree on a comma or period. Confirm the punctuation on the page.');
        places.push([`Punctuation on line ${i + 1}`, desc.boxes?.[i]]);
      }
      if (l.measured_separator) {
        lines.push('A diagonal stroke supported a second reading of this line. Verify the mark on the page.');
        places.push([`Separator on line ${i + 1}`, desc.boxes?.[i]]);
      }
    });
    if (desc.sides?.length)
      lines.push('A mark appears beside the description. Check its placement before including it.');
    places.push(
      ['Full printed row', t.box],
      ['Citation cell', cite.box],
      ['Court headings', t.heading?.box],
      ['Earlier area', before?.box],
      ...(desc.sides || []).map((b, i) => [`Side mark ${i + 1}`, b]),
    );
    if (cite.raw || cite.alternatives?.length)
      lines.push(`Citation: ${texts([cite.raw, ...(cite.alternatives || [])]).join(' / ')}`);
    for (const k of ['number', 'original_number', 'grade', 'offense_date'])
      if (obs[k]) {
        lines.push(`${named(k)}: ${unique([show(values[k]), ...(obs[k].alternatives || [])]).join(' / ')}`);
        places.push([named(k), obs[k].box]);
      }
    (desc.lines || []).forEach((l, i) => {
      lines.push(
        `Line ${i + 1}: ${unique([
          l.reading || 'unclear',
          ...(l.alternatives || []),
          ...(l.disputed_punctuation || []).map(v => v.reading),
        ]).join(' / ')}`,
      );
      places.push([`Description line ${i + 1}`, desc.boxes?.[i]]);
    });
    note(
      {
        new_row: 'Row recovered from the printed table',
        changed: 'Check the revised table reading',
        compared: 'Compare the printed columns',
        unclear: 'Verify this table row manually',
      }[t.status] || 'Check the table row',
      lines,
      places,
    );
  }

  for (const key of ['counts', 'grade']) {
    const x = f[key];
    if (!x?.box_review && !x?.literal_check) continue;
    const label = key === 'counts' ? 'quantity' : 'grade',
      seen = texts([x.uncertain_reading, x.raw, x.literal_check?.candidate, ...(x.alternatives || [])]);
    note(
      `Check the printed ${label}`,
      [
        x.literal_check?.candidate
          ? 'Several readings suggest an abbreviation. Check every letter and any added marks before entering it. No degree was inferred.'
          : row[key] == null
          ? `The reader left this ${label} blank. Enter a value only if the print is clear.`
          : `Check the print and nearby marks before accepting this ${label}.`,
        seen.length && `Source readings: ${seen.join(' / ')}`,
      ],
      [[label.replace(/^./, c => c.toUpperCase()), x.box]],
    );
  }
  const count = f.counts;
  if (count?.conflicting_quantities?.length > 1)
    note(
      'Conflicting quantities',
      [
        `The count box has conflicting readings of ${count.conflicting_quantities.join(' and ')}.`,
        'Check the source and enter the printed quantity. Leave it blank if unclear.',
      ],
      [['Quantity', count.box]],
    );
  const desc = f.description,
    next = f.table_transition;
  if (next?.box)
    note('Check the end of the charge table', [`Next printed line: ${next.raw}`], [['Following heading', next.box]]);
  const scan = f.description_scan;
  if (scan && scan.status !== 'agrees')
    note(
      {
        measured_column: 'Check the wording in the measured column',
        printed_word: 'Printed word differs from the text layer',
        verified_print: 'Compare the printed words and spacing',
        separated_column: 'Check the grade and description columns',
        verified_caption_start: 'Confirm the first word and the missing grade',
        stream_order: 'Check the word order on the scan',
      }[scan.status] || 'Check the printed description',
      [
        scan.outside && `Earlier text to the left: ${scan.outside}`,
        scan.source && `Earlier reading: ${scan.source}`,
        scan.image_reading
          ? `Image reading: ${scan.image_reading}`
          : 'An independent reading of the whole cell was inconclusive.',
        scan.word && `Compare “${scan.word.prior}” and “${scan.word.observed}” on the page.`,
        scan.verification?.words?.length &&
          `Check the source at “${scan.verification.words.map(w => w.word).join(' ')}”.`,
      ],
      [
        scan.box ? ['Printed description', scan.box] : ['Source row', ev.box],
        ...(scan.lines?.length > 1 ? scan.lines.map((l, i) => [`Printed line ${i + 1}`, l.box]) : []),
      ],
    );
  const layer = f.image_text_layer;
  if (layer?.box)
    note(
      'Charge table recovered from the image',
      [
        `Searchable text: ${layer.raw}`,
        layer.previous?.description && `Earlier description: ${layer.previous.description}`,
        f.visible_reading?.raw && `Image reading: ${f.visible_reading.raw}`,
      ],
      [
        ['Printed row', ev.box],
        ['Table heading', layer.heading_box],
        ['Image reading', f.visible_reading?.raw && f.visible_reading.box],
      ],
    );
  if (f.document_footer)
    note('Text separated from the charge', [f.document_footer.raw], [['Court footer', f.document_footer.box]]);
  const prefix = f.dated_prefix;
  if (prefix?.box)
    note(
      'Docket columns',
      [`First reading: ${prefix.raw}`, `Selected reading: ${prefix.observed_prefix}`],
      [
        ['Citation', prefix.citation_box || prefix.box],
        ['Sequence', prefix.sequence_box],
      ],
    );
  const entry = desc?.entry_check;
  if (entry?.geometry?.value_band || entry?.geometry?.heading_lines)
    note(
      'Complaint description',
      [
        desc.before_entry_check && `First reading: ${desc.before_entry_check}`,
        row.description ? `Selected reading: ${row.description}` : 'No confirmed wording in the box.',
      ],
      [
        ['Instruction', entry.geometry.heading_bounds],
        ...(entry.geometry.heading_lines || []).map((b, i) => [`Instruction line ${i + 1}`, b]),
        ['Entry', entry.geometry.value_band || entry.geometry.value_bounds || desc.box],
      ],
    );
  const marks = f.subsection?.symbol_check;
  if (marks)
    note(
      'Check the subsection ending',
      [
        marks.review_only
          ? 'The ending needs a visual check.'
          : 'The image suggests repeated marks. Verify their number and shape.',
        `Earlier reading: ${marks.prior || 'unclear'}`,
        `Current reading: ${row.subsection || 'unclear'}`,
      ],
      [['Full subsection', f.subsection.box], ...(marks.mark_boxes || []).map((b, i) => [`Mark ${i + 1}`, b])],
    );
  if (desc?.page && desc.page !== ev.page)
    note(
      'Heading on another page',
      [`Row ${row.number} has its heading on the preceding page. Confirm both letters.`],
      [[`Description on page ${desc.page}`, desc.box, desc.page]],
    );
  if (f.lead)
    note(
      `Lead designation: ${f.lead.marked === true ? 'marked' : f.lead.marked === false ? 'not marked' : 'unclear'}`,
      ['Not verified.'],
      [['Lead mark', f.lead.box]],
    );
  for (const c of (desc?.caption_checks || []).filter(x => x.check === 'conflicting_numerals'))
    note(
      'Disputed number in description',
      [`First reading ${c.before}. Another reading ${c.observed}. Verify both digits on the page.`],
      [['Disputed number', desc.box]],
    );
  if (desc?.numeric_review?.reading)
    note(
      'Different numbers on an alternate reading',
      [desc.numeric_review.reading, 'Check each number, sign and decimal point in the image. This line is unverified.'],
      [['Disputed numbers', desc.box]],
    );
  return out;
}

/* Other readings of the print of one field, without the one that stands in it. */
export function othersOf(row, field, now) {
  const x = row.evidence.fields?.[field];
  if (!x) return [];
  return texts([
    field === 'description' ? row.description : null,
    x.raw,
    x.before_print_check,
    ...(x.alternatives || []),
    x.optical,
    x.uncertain_reading,
    x.readable_prefix,
    ...(x.ending_review?.readings || []),
    ...(x.other_first_lines || []).map(l => l.text),
  ])
    .map(s => s.trim())
    .filter((s, i, l) => s !== String(now ?? '') && l.indexOf(s) === i);
}
/* Everything else that was read around the row and belongs to no field that the screen shows: [{ label, texts, box, mark }] */
export function restOf(row, shown) {
  return Object.entries(row.evidence.fields || {})
    .filter(([k]) => !shown.includes(k))
    .map(([k, x]) => ({
      label: /^line_\d+$/.test(k) ? 'Line' : named(k),
      texts: texts([x.raw, ...(x.alternatives || []), x.optical, x.uncertain_reading, x.marked_label]),
      box: isBox(x.box) ? x.box : null,
      page: x.page || row.evidence.page,
      mark: x.possible_mark === true,
    }))
    .filter(x => x.texts.length || x.mark);
}

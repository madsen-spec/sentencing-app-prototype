/* What each remark of the reader means. The words are the reader's own, copied unchanged from its review page (Charge Reader 1.8.1, review.js), so both say the same about the same mark. */
const messages = {
  check_page_curvature: 'The page bends across the form. Check each box against the original.',
  check_split_complaint:
    'Charge names and statutes are on separate pages. Check the headers, letters and any added notes.',
  check_grade_in_narrative: 'The grid does not give a grade. Review the narrative separately.',
  unconfirmed_split_complaint:
    'Could not confirm that these pages go together. Check the labels and defendant headers.',
  lettered_table_without_confirmed_captions: 'A lettered statute row could not be linked to a heading.',
  lettered_descriptions_without_confirmed_table: 'Lettered charge names need a matching statute table.',
  check_lead: 'The lead designation could not be read. Verify the mark if present.',
  check_ambiguous_letters: 'Some letters look alike. Verify them on the original.',
  check_handwritten_subsection: 'Read the handwritten subsection and punctuation from the original.',
  handwriting_with_optical_support:
    'Two readers support a handwritten value. Verify every letter, digit and parenthesis.',
  check_grade_trace: 'Too little ink to confirm the proposed grade.',
  check_handwritten_grade: 'The grade appears handwritten. Confirm it from the original.',
  conflicting_description_numbers: 'Optical readings disagree about a number in the description.',
  check_conflicting_caption: 'Optical readings disagree. Check the complete printed description.',
  check_description_qualifier: 'Another reading changes a qualifier. Compare both with the printed words and symbols.',
  check_caption_reading: 'The reader compared individual words. Confirm the final spelling and punctuation.',
  pagination_unverified: 'Some page numbers could not be read. Check the sequence against the original.',
  possible_missing_pages: 'The numbering suggests a page may be missing.',
  multiple_pagination_systems: 'Check both the header and footer. They give different page numbers.',
  check_page_number_marks: 'Verify handwritten or unclear page numbering in the footer.',
  check_handwritten_pagination: 'Check page totals against the original. Handwritten numbers are tentative.',
  check_description_edge: 'Several readings ended before a stray mark. Check the end of the description.',
  check_print_description:
    'The reader compared several images of the same printed entry. Confirm the wording against the page.',
  check_description_numbers:
    'Optical readings disagree about numbers within the description. Check each number and decimal point.',
  check_wrapped_description: 'Several lines were read separately. Verify the beginning, line breaks and final words.',
  check_combined_description:
    'The description combines words from separate readings of the same line. Verify the exact text.',
  check_named_title: 'The title was interpreted from a printed code name. Check the original wording.',
  sequence_gap: 'A sequence number may be missing or misread.',
  repeated_sequence: 'A number appears more than once. Keep separate charges separate.',
  check_handwriting_and_continuations: 'Check handwritten additions, strikeouts and continuation pages.',
  provisional_handwritten_rows:
    'A possible handwritten charge is included for review. Verify it separately before counting.',
  unnumbered_complaint_caption: 'Review the unnumbered complaint caption. No quantity or section has been assigned.',
  general_statutory_reference: 'General statutory reference. Check the allegations before assigning a section.',
  review_unnumbered_complaint: 'Read the private complaint and its allegations. There is no numbered charge grid.',
  verify_lead_offense_only: 'The warrant lists a lead offense. Check the full complaint for additional charges.',
  verify_bond_lead_only:
    'This bail bond has a field for one lead offense. Check the original and any additional charge pages before counting.',
  unconfirmed_bond_lead:
    'The lead offense could not be confirmed from this bond. Check the printed field or handwriting.',
  separate_bond_lead: 'A separate bond field appears on this page. Check it independently from the table.',
  detached_quantity:
    'A separate quantity appears next to the description. Verify the number and its meaning before entering it.',
  check_overlapping_lists: 'Notices and attached lists may repeat other charges. Compare each group separately.',
  secondary_charge_list:
    'This is a secondary charge listing. Check for overlap with the complaint, docket or another page.',
  possible_margin_writing: 'Look for writing beyond the last printed box.',
  no_charge_rows_extracted: 'No charge rows were recognized. Check the entire source.',
  multiple_charge_groups: 'This packet has separate charge lists. Review each list independently.',
  unresolved_source_text: 'Review the highlighted areas before treating the list as complete.',
  possible_partial_form_row: 'Partly filled or unclear form box',
  check_possible_handwritten_addition: 'Possible handwritten addition',
  check_handwritten_change: 'Check for a handwritten change. A pen stroke alone does not establish deletion.',
  possible_handwritten_change: 'A mark crosses a printed heading.',
  unconfirmed_title_section: 'The local reference could not confirm this title and section. Check the print.',
  line_crosses_fields: 'A line crosses the printed fields. Read the original closely.',
  check_version: 'Check whether this is an amended or superseding version.',
  docx_logical_pages: 'Word page numbers indicate explicit breaks, which can differ from print pages.',
  embedded_images_not_read: 'Embedded Word images need separate review.',
  visual_check_required: 'Check these readings against the image.',
  no_readable_text: 'No readable text was found.',
  image_text_layer: 'Check the text layer against the source image.',
  check_secondary_ocr: 'A second reading recovered additional count headings.',
  check_index_assisted_title: 'The local index favored another OCR reading of the title.',
  check_index_assisted_section: 'The local index favored another OCR reading of the section.',
  unclear_final_subsection:
    'The last character is unclear. The subsection stays blank pending review. See the readings and original box.',
  check_combined_narrative:
    'The form puts the description and allegations in one field. Verify the exact end of the heading.',
  check_legacy_docket_table:
    'Check each lettered sequence on the ruled transcript. Compare any other copy before counting.',
  check_inchoate: 'Verify every marked box. Review the specific option and caption on older forms.',
  check_combined_cell: 'The section and subsection share a printed box. Check both against the image.',
  check_cell_boundaries:
    'The border of a charge box is uncertain. Check the entire row, including its number and grade.',
  check_complaint_layout:
    'This form uses a reduced, damaged or unfamiliar grid. Count the rows, including the first and last boxes.',
  check_local_rules: 'Some printed lines are faint or interrupted. Compare every box with the page.',
  check_statute_prompt: 'Check where the printed instructions end and the actual description begins.',
  check_subsection_suffix:
    'Check the end of the subsection, including letters, punctuation and repeated marks, against the printed field.',
  check_blank_description: 'This box appears blank. Look for faint text or a handwritten entry before accepting it.',
  check_dated_columns: 'Check the sequence, citation and grade against the printed columns. Preserve any asterisks.',
  unresolved_dated_row: 'This line has a date but its charge fields could not be separated. Check for a missing row.',
  outside_description_column:
    'This fragment lies beyond the charge description. Check the table, margin and disposition separately.',
  check_printed_number_under_stroke:
    'A stroke crosses the printed row number. Verify the number and how the row is marked before counting it.',
  check_printed_prefix:
    'Check the printed prefix and the complete citation. The section and subsection may share a cell.',
  possible_overwrite_subsection:
    'There may be writing over the subsection. Review the original and any added text separately.',
  check_annotated_subsection:
    'The annotation appears to match a citation elsewhere on this row. Check both readings and the underlying print.',
  check_repeated_compact_subsection:
    'Another citation in this row supports the subsection. Check its letters and punctuation against the small box.',
  check_statutory_summary:
    'Verify the heading against the separate charge summary, including quantity, grade and any inchoate offense.',
  check_slash_position: 'The placement of a slash differs between readings. Check its position on the page.',
  check_touching_dashes: 'Check the spacing and number of dashes in the printed description.',
  check_full_line_reading:
    'An alternate reading of the full line was selected. Compare the earlier text and every number to the page.',
  partial_description: 'Only a readable portion is shown. The source cuts through or obscures the ending.',
  check_mdj_columns:
    'The printed magistrate docket columns and initial text differ. Check the sequence, title, section and subsection.',
  check_cp_docket_cell: 'An image check changed a Common Pleas docket field. Compare the original row.',
  conflicting_docket_text:
    'The printed first line and embedded docket text may differ. Check the image, including any continuation.',
  check_docket_text: 'The description has conflicting readings. Verify it against the image.',
  check_scan_description:
    'The printed description could not be confirmed from the image. Check it against the original.',
  check_printed_spacing:
    'This PDF appears to contain repeated spaces inside the description. Compare the exact wording and spacing on the original page.',
  check_table_transition: 'Check the boundary between the last charge and the following table on this page.',
  check_description_column:
    'Compare the wording with the printed description column. Confirm where the section and grade end.',
  check_recovered_dated_rows:
    'The scan and its text layer disagree on a date separator. Verify every recovered row, including sequence, section, grade and offense date.',
  check_printed_initial:
    'The full line and the first word suggest a different initial capital. Compare the first letter with the earlier reading.',
  check_description_initial:
    'Check the capital letter after the slash. It can look like a lowercase l or i in this scan.',
  check_docket_alignment:
    'The printed columns and text lines did not align. Verify the grade, date and description together with adjacent rows.',
  check_visible_docket_table:
    'Compare the recovered lines with the visible table, including any canceled or repeated rows.',
  check_disposition: 'Check the disposition separately against the printed row.',
  check_recovered_first_row:
    'A faint upper box was recovered. Check the entire charge, including the start and end of the description.',
  check_image_text_layer: 'The searchable layer may combine rows or omit headings.',
  check_page_identity:
    'The page image and embedded text disagree on the case identifier. Verify the case before relying on these entries.',
  unresolved_layer_disagreement:
    'The image check did not confirm the whole table. Count every printed row, including continuations.',
  docket_image_check_unavailable: 'Could not complete the separate image check. Review the original.',
  check_docket_footer: 'A court form number and print information were separated from this charge.',
  check_footer_jump: 'Page numbers skip ahead. Look for an omitted sheet or a second numbering system.',
  footer_check_unavailable: 'The separate footer image check did not finish. Check the bottom of the original page.',
  check_footer_conflict: 'The footer differs from another page number. Check the packet and form numbering separately.',
  check_docket_heading:
    'The charge table heading is damaged. Check where the list starts and ends and count the printed rows.',
  check_subsection: 'Verify the subsection, including every letter, numeral and printed symbol.',
  check_date_boundary:
    'A mark next to the description could be the first digit of the offense date. Check both fields.',
  unconfirmed_docket_row:
    'A numbered citation and date appear without a verified charge heading. Check the table before counting this row.',
  check_docket_grade: 'Verify the grade against its own printed column.',
  check_table_border: 'Review the last charge and the start of the next table.',
  check_description_ending: 'The end of the description is uncertain. Check every final character against the image.',
  check_offense_date: 'The text layer contains a damaged date. Check the image before using it.',
  sequence_reading_changed: 'A disputed number has a second reading. Check the printed sequence.',
  check_multiscale_section: 'A closer reading of the same cell favored another section. Check the alternatives.',
  check_multiscale_title: 'A closer reading of the same cell favored another title. Check the alternatives.',
  check_multiscale_number: 'The proposed number fits the sequence and several OCR readings. Confirm on the original.',
  conflicting_section_readings: 'The section was left blank because the readings conflict.',
  check_quantity_box: 'Check the printed quantity before using any total.',
  check_grade_box: 'Inspect the grade box for unclear letters or nearby marks.',
  check_literal_grade: 'Confirm the exact printed abbreviation.',
  conflicting_count_readings: 'The quantity is unresolved. Read the count box before using any total.',
  check_title_and_section: 'Check the title and section as a pair.',
  check_sequence_number: 'Verify this number, then check for missing or duplicated rows.',
  check_multiple_docket_references: 'More than one docket number is visible. Verify the case before comparing.',
  check_new_document_boundary: 'A new charge list may start on this page. Check which document it belongs to.',
  check_optical_identifier: 'The tracking number came from a scan. Verify it on the page before relying on a match.',
  check_page_orientation: 'The page was rotated during recognition. Check the original.',
  check_table_ocr: 'Check the columns against the source table.',
  check_clipped_description: 'A closer reading of the printed line differs from the first reading. Verify its wording.',
  check_printed_table: 'Compare the image with the reported rows, including the first and last entry.',
  check_table_scope:
    'Check which section contains this table. Some entries may concern dispositions or other court activity.',
  separate_docket_section:
    'The printed title indicates a different section. The possible entry is outside the charge list.',
  unverified_table_heading:
    'The printed table has no clear title. Verify the type of entry before adding it to the list.',
  check_critical_words: 'Confirm the disputed wording, especially numbers and negative terms.',
  unresolved_negative: 'The readings disagree about a negative term. The description is blank pending review.',
  pending_printed_citation: 'Some printed citation fields could not be confirmed. Inspect all suffix characters.',
  unassigned_docket_row:
    'An identifier conflicts. Inspect this printed row and verify the docket before assigning any values.',
  check_original_number: 'Check the original sequence number in its own column.',
  missing_original_number: 'The original sequence number is unclear or blank.',
  check_description_boundary:
    'A possible charge row lacks a clear description boundary. Review the full complaint panel.',
  check_citation: 'Inspect each part of the printed citation.',
  check_grade: 'Verify the grade in its own box.',
  check_description: 'Check the spelling and completeness of the description.',
};
const KINDS = {
  cp_docket: 'Common Pleas docket',
  mdj_docket: 'MDJ docket',
  complaint: 'Complaint',
  private_complaint: 'Private complaint',
  notice: 'Hearing notice',
  bail_bond: 'Bail bond',
  warrant: 'Warrant',
  summons: 'Summons',
  charge_attachment: 'Attached charge list',
  charge_list: 'Charge list',
  information: 'Information',
  non_charging: 'Other material',
  other: 'Other material',
  unreadable: 'Unreadable page',
  dispositions: 'Disposition section',
  blank: 'Possible blank page',
};
const word = s => String(s || '').replaceAll('_', ' ');
export const kindOf = k => KINDS[k] || word(k);
/* The kit names the kind of error here, which helps nobody. */
const FAILED = 'The reader failed on this page. Compare the whole page with the rows, or take it again.';
export const explain = s =>
  messages[s] ||
  (/^page_error_|^image_processing_failed$/.test(s) ? FAILED : word(s).replace(/^./, c => c.toUpperCase()));
export const known = s => s in messages;

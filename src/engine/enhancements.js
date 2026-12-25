/* Conditional guideline-factor reference; no OGS arithmetic or state changes.
 * Numeric table rows follow § 303a.12. Detailed conditions are in § 303a.3(b)(6).
 * Fixed OGS 27 combination/order is intentionally not decided here.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SGEnhancementReference = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CODE = 'https://www.pacodeandbulletin.gov/secure/pacode/data/204/chapter303a/';
  function text(value) { return value == null ? '' : String(value); }
  function normalize(value) { return text(value).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function identity(entry) {
    var cite = text(entry.cite), title = text(entry.title || ((cite.match(/^\s*(\d+)\b/) || [])[1]));
    var key = text(entry.key || ((cite.match(/§\s*(.*)/) || [])[1])).toLowerCase().replace(/\s+/g, '');
    var section = (key.match(/^\d+(?:\.\d+)?/) || [])[0] || '';
    return { title: title, key: key, section: section };
  }
  function get(row) {
    row = row || {};
    var entry = row.entry;
    if (!entry || typeof entry !== 'object') return [];
    var who = identity(entry), out = [];
    var desc = normalize(text(entry.parentDescription) + ' ' + text(entry.desc));
    var grade = normalize(row.grade || entry.grade || entry.cls).replace(/\^\d+/g, '').replace(/\s+/g, '').replace(/^([fm])([123])$/, '$1-$2');
    var ogs = text(row.ogs || entry.ogs).toUpperCase(), level = text(row.cell && row.cell.level).toUpperCase();
    function add(id, label, value, subsection, included) {
      var item = { id: id, label: label, cite: '204 Pa. Code §§ 303a.3(b)' + subsection + ', 303a.12', url: CODE + 's303a.3.html', referenceOnly: true };
      if (typeof value === 'number') item.delta = value;
      else if (value && typeof value.fixed === 'number') item.fixed = value.fixed;
      if (included === true) item.included = true;
      out.push(item);
    }
    if (/^[GH][1-6]$/.test(ogs) || /^[GH][1-6]$/.test(text(entry.ogs).toUpperCase()) || /^[GH]$/.test(level)) {
      add('no-adjustments-gh', 'Enhancement adjustments do not apply to offenses assigned to Level G or H. The published murder row and current-law sentencing rules require separate review.', null, '(3)');
      return out;
    }
    if (who.title !== '18') return out;
    if (who.section === '3011' || who.section === '3012') {
      var prefix = who.section + '-';
      add(prefix + 'sexual-servitude', 'Sexual servitude, unless that circumstance is already included in the selected OGS description.', 2, '(6)(iii)(A)', /sexual servitude/.test(desc));
      add(prefix + 'kidnapping-rape-idsi', 'In the course of the trafficking or involuntary-servitude offense, the person also violated 18 Pa.C.S. § 2901 (kidnapping), § 3121 (rape), or § 3123 (IDSI). The table prints OGS 27, with a life maximum under 42 Pa.C.S. § 9720.2. This reference does not combine that fixed assignment with other adjustments.', { fixed: 27 }, '(6)(iii)(D)');
      add(prefix + 'victim-13-to-under-18', 'Victim age 13 to less than 18, unless already counted. This age band and the under-13 band are alternatives.', 2, '(6)(iii)(B)', /(?:13\s*(?:-|to)\s*(?:<|under|less than)\s*18|13 to less than 18)/.test(desc));
      add(prefix + 'victim-under-13', 'Victim less than 13, unless already counted. Do not also add the age-13-to-under-18 adjustment.', 4, '(6)(iii)(C)', /(?:victim\s*(?:<|under|less than)\s*13|\(\s*<\s*13)/.test(desc));
      if (/minor/.test(desc) && /sexual servitude/.test(desc)) add(prefix + 'listed-minor-servitude', 'The selected description already includes minor and sexual-servitude circumstances. Check which facts produced its listed OGS before applying any further factor; the same circumstance cannot be counted again.', null, '(2)–(3)');
    } else if (who.section === '3133') {
      add('3133-suicide', 'The complainant attempts suicide resulting in serious bodily injury, or dies by suicide, within 90 days of the offense, as a proximate result of trauma experienced during or following the offense; only if not already counted.', 1, '(6)(iv)(B)');
      add('3133-subcategorization', 'Victim age, intellectual disability, and the actor’s position of trust or supervisory or disciplinary power are reflected in separate listed OGS categories. They are not additional numeric rows in the enhancement table.', null, '(6)(iv)(A)');
    } else if (who.section === '3301' && /^3301\((?:a|a\.1)\)(?:$|\()/.test(who.key)) {
      var isF1 = grade === 'f-1', lower = /^(?:f-[23]|m-[123]|m)$/.test(grade);
      var branches = isF1 ? [{ suffix: '', amount: 2, grade: 'For an F-1 offense: ' }] : lower ? [{ suffix: '', amount: 3, grade: 'For an offense lower than F-1: ' }] : [{ suffix: '-f1', amount: 2, grade: 'If the offense is F-1: ' }, { suffix: '-lower', amount: 3, grade: 'If the offense is lower than F-1: ' }];
      branches.forEach(function (branch) {
        add('3301-people' + branch.suffix, branch.grade + 'more than three persons were present inside the property at the time of the offense; only if not already counted.', branch.amount, '(6)(v)(B)(I)');
        add('3301-damage' + branch.suffix, branch.grade + 'the fire caused more than $1 million in property damage; exactly $1 million does not meet this threshold. Only if not already counted.', branch.amount, '(6)(v)(B)(II)');
        add('3301-device' + branch.suffix, branch.grade + 'the actor used, attempted to use, or possessed an explosive or incendiary device as defined in 18 Pa.C.S. § 5515(a); only if not already counted.', branch.amount, '(6)(v)(B)(III)');
      });
      add('3301-subcategorization', 'Injury to the listed emergency responders or serious bodily injury to a civilian is addressed through the selected offense’s listed OGS subcategories, not by adding another number from the table.', null, '(6)(v)(A)');
    } else if (who.section === '3502') {
      add('3502-domestic-animal', 'A domestic animal was harmed or killed in the course of the burglary; only if that circumstance has not already been counted. The enhancement provision is 18 Pa.C.S. § 3502(d.1).', 1, '(6)(vi)(B)');
      if (/bodily injury/.test(desc)) add('3502-listed-bodily-injury', 'The selected burglary description already reflects its person-present and bodily-injury circumstances. The table treats that category through subcategorization, not another numeric increment.', null, '(6)(vi)(A)', true);
    } else if (who.section === '3503') {
      add('3503-domestic-animal', 'A domestic animal was harmed or killed in the course of the criminal trespass; only if that circumstance has not already been counted. The enhancement provision is 18 Pa.C.S. § 3503(c.2).', 1, '(6)(vii)(A)');
      if (/damage.*(?:plant|animal)/.test(desc)) add('3503-listed-animal-alternative', 'This listed category already refers to plant or animal damage. Check whether the same domestic-animal harm was used for its grade or OGS before adding an enhancement.', null, '(2)–(3)');
    } else if (who.section === '6312') {
      add('6312-nature-character', 'An image possessed depicts bondage of a child; a dangerous weapon used in a sexual context; penetration or attempted penetration of a child; or an act constituting an offense under Crimes Code Chapter 25, 27, or 31. The fact that material depicts sexual abuse does not by itself establish this factor. Only if not already counted.', 1, '(6)(x)(C)');
      add('6312-child-known', 'The child depicted is known to the person; only if that circumstance has not already been counted.', 1, '(6)(x)(D)');
      add('6312-images-51-200', 'More than 50 and no more than 200 images possessed. Each photograph, picture, computer-generated image or similar depiction counts as one; each video, video clip, movie or similar depiction counts as 50. Use only one image-count band.', 1, '(6)(x)(B)');
      add('6312-images-201-500', 'More than 200 and no more than 500 images possessed, using the same image-count rules. Use only one image-count band.', 2, '(6)(x)(B)');
      add('6312-images-over-500', 'More than 500 images possessed, using the same image-count rules. Use only one image-count band.', 3, '(6)(x)(B)');
      add('6312-subcategorization', 'Age, prepubescence and indecent-contact circumstances are already represented in the listed OGS subcategories. Do not add another numeric increment for those same facts; review overlap with any other enhancement.', null, '(6)(x)(A)');
    } else if (who.section === '2505') {
      add('2505-subcategorization', 'Victim age under 18, intellectual disability, or autism spectrum disorder is addressed through the enhanced listed OGS category, not a separate numeric adjustment.', null, '(6)(ii)');
    } else if (who.section === '3702') {
      add('3702-subcategorization', 'The motor-vehicle-robbery circumstance is addressed through the selected listed OGS category; § 303a.12 does not assign another numeric increment for it.', null, '(6)(viii)');
    } else if (who.section === '6105') {
      add('6105-subcategorization', 'Prior-conviction and firearm-possession or control circumstances are addressed through separate listed OGS categories. They are not additional numeric increments in § 303a.12.', null, '(6)(ix)');
    }
    if (out.length && row.adjustments && typeof row.adjustments === 'object') {
      var selected = [], adj = row.adjustments;
      if (adj.inchoate === true) selected.push('attempt, solicitation or conspiracy');
      if (adj.dw === 'possessed') selected.push('deadly weapon possessed');
      if (adj.dw === 'used') selected.push('deadly weapon used');
      if (adj.school === true) selected.push('school zone');
      if (adj.gang === true) selected.push('criminal gang');
      if (adj.dv === true) selected.push('family or household member');
      if (selected.length) add('selected-adjustment-context', 'Selections carried on this charge: ' + selected.join('; ') + '. Verify that each selection qualifies. The offense-specific references above are not additional adjustments already applied by this panel; the same factor cannot be counted through both routes.', null, '(1)–(3)');
    }
    if (out.length) add('enhancement-global-rails', 'These are conditional guideline references, not extra adjustments already included in the displayed OGS. The court determines a factor at sentencing by a preponderance of the evidence. Do not count a factor that is an element, is already reflected in the selected OGS, or was applied through another enhancement. Enhancement adjustments cannot raise OGS above 30 and do not apply at Levels G or H. Fixed OGS 27 combination questions are not calculated here.', null, '(1)–(3)');
    return out;
  }
  return { get: get };
}));

/* How consequence rules are grouped on screen and on paper. No legal rule is stated here. */
import { SAYS } from '../engine/accepted.mjs';
export const AREAS = [
  { id: 'firearms', label: 'Firearms', icon: 'Crosshair' },
  { id: 'driving', label: 'Driving', icon: 'Car' },
  { id: 'registration', label: 'Sex-offense registration', icon: 'MapPin' },
  { id: 'immigration', label: 'Immigration', icon: 'Plane' },
  { id: 'licensing', label: 'Professional licenses', icon: 'Award' },
  { id: 'work', label: 'Work and public office', icon: 'Briefcase' },
  { id: 'civic', label: 'Family, housing and civic life', icon: 'House' },
  { id: 'sentencing', label: 'Programs and supervision', icon: 'Route' },
  { id: 'record', label: 'Record clearing', icon: 'FileCheck' },
];
const MOVE = { 'record-clearing': 'record', 'sex-probation': 'sentencing' };
/* What has to be kept apart before the rules of an area are read [B08, A06]. It stands above them on the screen and in both of the lawyer's reports, where the area says anything. */
export const LEADS = {
  registration: SAYS.B08,
  driving:
    'License suspension, ignition interlock and the commercial license are separate checks. The grade of the charge does not settle them.',
  sentencing:
    'Placement, RRRI eligibility and waiver, restrictive conditions, reentry supervision and release are separate checks.',
};
export const areaOf = rule => MOVE[rule.subject] || rule.area;

export const SUBJECTS = {
  'pa-firearms': 'Pennsylvania firearm rights',
  'fed-firearms': 'Federal firearm rights',
  ltcf: 'License to carry',
  'other-weapons': 'Stun guns, explosives and body armor',
  'gun-dealer': 'License to sell firearms',
  license: 'Driver’s license',
  interlock: 'Ignition interlock',
  cdl: 'Commercial license',
  'alcohol-assessment': 'Evaluation, school and treatment',
  habitual: 'Habitual offender',
  boating: 'Boating',
  'hunting-fishing': 'Hunting and fishing',
  registration: 'Registration',
  'registration-start': 'First registration',
  svp: 'Sexually violent predator assessment',
  'sex-probation': 'Added probation',
  'sex-repeat': 'Repeat-offense minimums',
  immigration: 'Immigration',
  licensing: 'Every licensed profession',
  'health-license': 'Health care licenses',
  childcare: 'Work with children',
  school: 'School employment',
  educator: 'Educator certificate',
  eldercare: 'Elder care',
  'health-exclusion': 'Medicare and Medicaid',
  police: 'Police certification',
  security: 'Armed security and detectives',
  attorney: 'Law license',
  'public-office': 'Public office',
  pension: 'Public pension',
  banking: 'Banking',
  transport: 'Ports, hazmat and airports',
  insurance: 'Insurance and bail bonds',
  gaming: 'Casinos and gaming',
  rideshare: 'Ride-share driving',
  notary: 'Notary public',
  ems: 'EMS certification',
  cannabis: 'Medical marijuana work or caregiver',
  liquor: 'Liquor license',
  securities: 'Securities',
  pilot: 'Pilot certificate',
  hiring: 'Private hiring',
  custody: 'Child custody',
  jury: 'Jury service',
  dna: 'DNA sample',
  voting: 'Voting',
  housing: 'Public housing',
  benefits: 'Public benefits',
  travel: 'Travel and passport',
  military: 'Military service',
  victims: 'Restitution and collection',
  forfeiture: 'Property forfeiture',
  estate: 'Inheritance',
  name: 'Name change',
  animals: 'Animal ownership',
  'victim-contact': 'Contact with the victim',
  'civil-liability': 'Civil liability',
  rrri: 'RRRI minimum',
  'treatment-program': 'State Drug Treatment Program',
  'restrictive-probation': 'Restrictive probation',
  immunity: 'Immunity',
  alternative: 'Disposition before judgment',
  ard: 'ARD',
  'without-verdict': 'Probation without verdict',
  place: 'County or state',
  reentry: 'Reentry supervision',
  'short-parole': 'Short sentence parole',
  'probation-review': 'Probation review',
  costs: 'Fines and costs',
  merger: 'Merger',
  'record-clearing': 'Record clearing',
};
/* What the user can say about the person, and the subjects each answer brings to the top. An answer is true, false, or missing: a question nobody asked is not a no. Citizenship has answers of its own (CITIZEN).
   q: the question, where the label is too short for one. why: what hangs on it. ask: its name in the list of what is still to be asked. soon: a deadline or detention can hang on it. apart: it stands beside the charges, so it is asked whatever they are, and no rule is listed under it. */
export const FLAGS = [
  {
    id: 'noncitizen',
    label: 'Not a U.S. citizen',
    q: 'Is the person a U.S. citizen?',
    why: 'A green card, a visa or a work permit is not citizenship. Anyone who is not a citizen needs immigration advice before a plea, and an arrest alone can lead to detention.',
    ask: 'citizenship',
    soon: true,
    row: 'Immigration',
    subjects: ['immigration'],
  },
  {
    id: 'gun',
    label: 'Owns firearms',
    q: 'Owns or keeps firearms, or has a license to carry',
    ask: 'firearms',
    soon: true,

    row: 'Firearms',
    subjects: ['pa-firearms', 'fed-firearms', 'ltcf', 'other-weapons', 'gun-dealer'],
  },
  {
    id: 'cdl',
    label: 'Commercial driver',
    q: 'Drives commercially, or has a commercial license',
    ask: 'commercial driving',
    row: 'Commercial license',
    subjects: ['cdl'],
  },
  {
    id: 'licensed',
    label: 'Licensed or regulated work',
    ask: 'licensed work',
    row: 'License or job',
    subjects: [],
  },
  {
    id: 'children',
    label: 'Works with children',
    q: 'Works or volunteers with children',
    why: 'Or has or lives in a foster, adoptive or host home. Written notice can be due within 72 hours of an arrest.',
    ask: 'work with children',
    soon: true,
    row: 'Work with children',
    subjects: ['childcare', 'school', 'educator'],
  },
  {
    id: 'elder',
    label: 'Works in health or elder care',
    ask: 'health and elder care',
    row: 'Health and elder care',
    subjects: ['eldercare', 'health-exclusion'],
  },
  {
    id: 'family',
    label: 'Custody case',
    q: 'Custody case or custody order',
    ask: 'custody',
    soon: true,

    row: 'Child custody',
    subjects: ['custody'],
  },
  {
    id: 'order',
    label: 'Protection order',
    q: 'Protection order against the person, or accused of breaking one',
    why: 'An order is a case of its own. It can bar guns and contact, and start a time of 24 hours.',
    ask: 'protection orders',
    soon: true,

    apart: true,
    row: 'Protection order',
    subjects: [],
  },
  {
    id: 'publicjob',
    label: 'Public employee',
    ask: 'public employment',
    row: 'Public employment',
    subjects: ['pension', 'public-office', 'police'],
  },
  {
    id: 'military',
    label: 'Military',
    q: 'In the military, the Guard or the Reserve',
    ask: 'military service',
    row: 'Military service',
    subjects: ['military', 'fed-firearms'],
  },
  {
    id: 'housing',
    label: 'Public housing or benefits',
    ask: 'housing and benefits',
    row: 'Housing and benefits',
    subjects: ['housing', 'benefits'],
  },
];
/* Citizenship is asked as a plain question with three answers (since December 28, 2026: the earlier “Not a U.S. citizen, or not sure” was a double negative). What is kept is still about not being a citizen, so that everything that asks “is this true?” goes on as before: false for a citizen, 'not a citizen' for someone who is not one, 'unsure' where nobody knows yet. The words are written out because a window of 0.4.0 that is still open prints them under the older question, where a bare “no” would say the opposite. true is the answer of an earlier version, whose words took in both, and is shown as neither. */
export const CITIZEN = [
  ['yes', 'Yes', false],
  ['no', 'No', 'not a citizen'],
  ['unsure', 'Unsure', 'unsure'],
];
export const EARLIER_CITIZEN = 'Not a U.S. citizen, or not sure';
/* What the three answers and the earlier one are called where they are repeated. */
export const citizenWords = v =>
  v === undefined || v === null
    ? 'Not asked'
    : v === true
    ? `“${EARLIER_CITIZEN}”, from an earlier version`
    : (CITIZEN.find(x => x[2] === v) || CITIZEN[2])[1];
/* An answer about the person as a list names it. Nobody is called a noncitizen because nobody knew. */
export const flagName = (f, v) =>
  f.id !== 'noncitizen' || v === 'not a citizen'
    ? f.label
    : v === 'unsure'
    ? 'U.S. citizenship not known'
    : EARLIER_CITIZEN;
/* The order in which they are asked: what can have a deadline comes first. */
export const ASK = [
  'children',
  'gun',
  'noncitizen',
  'family',
  'order',
  'cdl',
  'licensed',
  'elder',
  'publicjob',
  'military',
  'housing',
];
/* The roles with children, for the notices that go with them (engine/duties.mjs). More than one can be true. */
export const ROLES = [
  ['employee', 'Paid work with children'],
  ['volunteer', 'Volunteer work with children'],
  ['school', 'School employee or applicant'],
  ['daycare', 'Child day-care center or home'],
  ['foster', 'Foster or adoptive parent, or applying'],
  ['resident', 'Lives in a foster or adoptive home'],
  ['host', 'Lives in a host, family living or community home'],
  ['edge', 'Something close to these'],
];
/* Work that is licensed or screened outside the state boards. One is chosen like a board and kept beside the boards as “job:” and its subject. */
export const JOBS = [
  'attorney',
  'banking',
  'gaming',
  'ems',
  'insurance',
  'liquor',
  'cannabis',
  'notary',
  'pilot',
  'transport',
  'rideshare',
  'securities',
  'security',
].sort((a, b) => SUBJECTS[a].localeCompare(SUBJECTS[b]));
/* The subject that a chosen board or job brings to the top. */
export const subjectOf = key => (key.startsWith('job:') ? key.slice(4) : 'lic:' + key);
/* Licenses held by people whose work is paid for by Medicare or Medicaid. */
export const HEALTH = new Set([
  'chiropractic',
  'dentistry',
  'massage',
  'medicine',
  'nursing',
  'nursing-home',
  'ot',
  'optometry',
  'osteopathic',
  'pharmacy',
  'pt',
  'podiatry',
  'psychology',
  'social-work',
  'speech',
  'job:ems',
]);
export const STATUS = { yes: 'Applies', depends: 'Depends', review: 'Review', none: 'None found', off: 'Not covered' };
export const RANK = { yes: 3, depends: 2, review: 1, none: 0, off: 0 };
/* The subjects of the rules that matter to this client: the boards and jobs the lawyer named, and the roles that were marked. */
export function subjectsFor(profile) {
  const p = profile || {},
    chosen = p.licensed ? p.boards || [] : [];
  return new Set([
    ...chosen.map(subjectOf),
    ...(chosen.some(x => HEALTH.has(x)) ? ['health-license', 'health-exclusion'] : []),
    ...FLAGS.filter(f => p[f.id]).flatMap(f => f.subjects),
  ]);
}

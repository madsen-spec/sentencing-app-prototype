/* node tools/build-licensing.mjs  -> rules/licensing.json and rules/boards.json
 * Sources: 49 Pa. Code §§ 43b.401-.452 (current through 56 Pa.B. 6640), 63 Pa.C.S. ch. 31 as amended by Act 41 of 2026, 42 Pa.C.S. § 9714(g), the practice acts.
 * S(...) below is each board's schedule, item by item, with its paragraph number. Items the Commission's offense list does not carry are in "unlisted".
 * 62 P.S. § 1407 is in both: the app has a line of its own for it (src/engine/unlisted.mjs), so the schedules that name it reach that line. */
import fs from 'node:fs';
const DATE = '2026-12-23';
const code = n =>
  `https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/049/chapter43b/s43b.${n}.html&d=reduce`;
const cons = (t, c, s) =>
  `https://www.palegis.us/statutes/consolidated/view-statute?iFrame=true&txtType=HTM&ttl=${t}&div=00.&chpt=${String(
    c,
  ).padStart(3, '0')}.&sctn=${String(s).padStart(3, '0')}.&subsctn=000.`;
const act = (y, n) => `https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/${y}/0/${String(n).padStart(4, '0')}..HTM`;
const A = (cite, url, weight = 'binding') => ({ cite, url, weight, read: true });
const S3113 = p => A(`63 Pa.C.S. § 3113${p}`, cons(63, 31, 13));
const R = (n, p = '') => A(`49 Pa. Code § 43b.${n}${p}`, code(n));
const ALMUSA = A(
  'Almusa v. State Bd. of Medicine, No. 25 MAP 2024 (Pa. Mar. 13, 2025)',
  'https://www.pacourts.us/assets/opinions/Supreme/out/J-71-2024mo%20-%20106303390303222046.pdf?cb=1',
);
const GHADERI = A(
  'Ghaderi v. State Bd. of Osteopathic Medicine, 302 A.3d 240 (Pa. Cmwlth. 2023)',
  'https://www.pacourts.us/assets/opinions/Commonwealth/out/515CD22_8-30-23.pdf?cb=1',
);
const ACT41 = A('Act 41 of 2026, § 8', act(2026, 41));
const S3112 = A('63 Pa.C.S. § 3112', cons(63, 31, 12)),
  S3112_1 = A('63 Pa.C.S. § 3112.1', cons(63, 31, 12).replace('subsctn=000', 'subsctn=001'));
const MCGRATH = A(
  'McGrath v. Bureau of Prof. & Occupational Affairs, 173 A.3d 656 (Pa. 2017)',
  'https://caselaw.findlaw.com/court/pa-supreme-court/1880624.html',
);
const PB52 = A(
  '52 Pa.B. 7108 (Nov. 19, 2022) (proposed rulemaking)',
  'https://www.pacodeandbulletin.gov/Display/pabull?file=/secure/pabulletin/data/vol52/52-47/1781.html',
  'agency',
);
const BUNCH = A(
  'Bunch v. State Bd. of Auctioneer Examiners, 620 A.2d 578 (Pa. Cmwlth. 1993)',
  'https://static.case.law/pa-commw/152/html/0616-01.html',
);
const POOK = A(
  'Pook v. State Bd. of Auctioneer Examiners, 735 A.2d 134 (Pa. Cmwlth. 1999)',
  'https://cases.justia.com/pennsylvania/commonwealth-court/2428cd98.pdf',
);

/* The Drug Act paragraphs common to seven schedules. Dentistry adds (33). Simple possession, (a)(16), is on none. */
const CSA = [2, 5, 6, 12, 13, 14, 17, 21, 25, 26, 27, 28, 30, 35, 36, 37];
const drug = (pin, more = []) => [...CSA, ...more].map(n => [pin, `35:780-113(a)(${n})`]);
/* 'pin section[@grade]' ; title 18 unless the section says otherwise */
const S = str =>
  str
    .split(',')
    .map(x => x.trim())
    .filter(Boolean)
    .map(x => {
      const [pin, c] = x.split(' ');
      const [k, g] = c.split('@');
      return [pin, k.includes(':') ? k : '18:' + k, g];
    });
const FEL = ['f-1', 'f-2', 'f-3', 'f'],
  MIS = ['m-1', 'm-2', 'm-3', 'm'];
const HC = ['23 Pa.C.S. § 6319 (failure to report suspected child abuse)', '62 P.S. § 1407 (Medicaid fraud)'],
  FEDHC = ['18 U.S.C. § 1035 (false statements, health care)', '18 U.S.C. § 1347 (health care fraud)'];

const B = [
  {
    slug: 'accountancy',
    name: 'State Board of Accountancy',
    short: 'Accountancy',
    licenses: ['Certified public accountant', 'Public accountant', 'Accounting firm'],
    sec: 423,
    s: S(
      'i 3927,ii 4104,iii 4105@F,iv 4106@F,v 4108,vi 4110,vii 4111,viii 4113,ix 4902,x 4903,xi 4904,xii 4913,xiii 7326',
    ),
    unlisted: [
      '15 U.S.C. § 78j(b) (securities fraud)',
      '26 U.S.C. §§ 7201-7207, 7212, 7213, 7215 and 7216 (federal tax offenses)',
    ],
  },
  {
    slug: 'architects',
    name: 'State Architects Licensure Board',
    short: 'Architects',
    licenses: ['Architect', 'Certified interior designer'],
    sec: 424,
    s: S('i 4101,ii 4103,iii 4104(a)@M,iv 4913'),
    unlisted: ['73 P.S. § 517.8 (home improvement fraud)'],
  },
  {
    slug: 'auctioneers',
    name: 'State Board of Auctioneer Examiners',
    short: 'Auctioneers',
    licenses: [
      'Auctioneer',
      'Apprentice auctioneer',
      'Auction company',
      'Trading assistant',
      'Trading assistant company',
    ],
    sec: 425,
    s: S(
      'i 3924,ii 3925,iii 3927,iv 4102,v 4104,vi 4107,vii 4108,viii 4109,ix 4112,x 4113,xi 4114,xii 4119,xiii 4911,xiv 4913',
    ),
    unlisted: ['63 P.S. § 734.29(a) (unlicensed practice)'],
  },
  {
    slug: 'barbers',
    name: 'State Board of Barber Examiners',
    short: 'Barbers',
    licenses: ['Barber', 'Barber manager', 'Barber teacher'],
    sec: 426,
    s: S('i 4913'),
    unlisted: [],
    restricted: true,
  },
  {
    slug: 'appraisers',
    name: 'State Board of Certified Real Estate Appraisers',
    short: 'Real estate appraisers',
    licenses: [
      'Certified general appraiser',
      'Certified residential appraiser',
      'Broker/appraiser',
      'Licensed appraiser trainee',
      'Certified Pennsylvania evaluator (assessor)',
      'Appraisal management company',
    ],
    sec: 427,
    s: S(
      'i 4101,ii 4103,iii 4104@M,iv 4107,v 4108,vi 4110,vii 4114,viii 4115,ix 4117,x 4902,xi 4903,xii 4904,xiii 4911,xiv 4913,xv 7331',
    ),
    unlisted: [],
  },
  {
    slug: 'chiropractic',
    name: 'State Board of Chiropractic',
    short: 'Chiropractic',
    licenses: ['Chiropractor'],
    sec: 428,
    health: true,
    drug: 'i',
    para: 3,
    s: S('i 2713,ii 4913,iv 62:1407'),
    unlisted: [...HC, '63 P.S. §§ 625.701 and 625.702 (Chiropractic Practice Act offenses)', ...FEDHC],
    auto: { cite: 'Chiropractic Practice Act § 506(e), 63 P.S. § 625.506(e)', url: act(1986, 188), ten: '§ 527(b)' },
  },
  {
    slug: 'cosmetology',
    name: 'State Board of Cosmetology',
    short: 'Cosmetology',
    licenses: [
      'Cosmetologist',
      'Esthetician',
      'Nail technician',
      'Cosmetology teacher',
      'Esthetician teacher',
      'Nail technology teacher',
    ],
    sec: 429,
    s: S('i 4913'),
    unlisted: [],
    restricted: true,
  },
  {
    slug: 'crane',
    name: 'State Board of Crane Operators',
    short: 'Crane operators',
    licenses: ['Crane operator'],
    sec: 430,
    drug: 'ii',
    s: [],
    unlisted: [],
    auto: { cite: 'Crane Operator Licensure Act § 705(b), 63 P.S. § 2400.705(b)', url: act(2008, 100) },
  },
  {
    slug: 'dentistry',
    name: 'State Board of Dentistry',
    short: 'Dentistry',
    licenses: [
      'Dentist (including restricted faculty license)',
      'Dental hygienist',
      'Public health dental hygiene practitioner',
      'Expanded function dental assistant',
    ],
    sec: 431,
    health: true,
    drug: 'iii',
    para: 3,
    tenFor: ['a dentist', 'dental hygienists or expanded function dental assistants'],
    s: [...S('i 4913,vi 62:1407'), ...drug('v', [33])],
    unlisted: [...FEDHC, ...HC, '63 P.S. § 129 (Dental Law offenses)', '63 P.S. § 390-8 (Pharmacy Act offenses)'],
    auto: {
      cite: 'The Dental Law § 5.1 (Act of May 1, 1933, P.L. 216, No. 76)',
      url: act(1933, 76),
      ten: '§ 4.1(b)(3)',
    },
  },
  {
    slug: 'engineers',
    name: 'State Registration Board for Professional Engineers, Land Surveyors and Geologists',
    short: 'Engineers, surveyors, geologists',
    licenses: [
      'Professional engineer',
      'Professional land surveyor',
      'Professional geologist',
      'Engineer-in-training (engineer intern)',
      'Surveyor-in-training',
      'Geologist-in-training',
    ],
    sec: 432,
    s: S('i 4101,ii 4103,iii 4104(a)@M,iv 4913'),
    unlisted: ['73 P.S. § 517.8 (home improvement fraud)'],
    auto: {
      cite: 'Engineer, Land Surveyor and Geologist Registration Law § 10.1(b) (Act of May 23, 1945, P.L. 913, No. 367)',
      url: act(1945, 367),
      limits: 'The act says license. It does not name the in-training certificates.',
    },
  },
  {
    slug: 'funeral',
    name: 'State Board of Funeral Directors',
    short: 'Funeral directors',
    licenses: ['Funeral director', 'Funeral supervisor', 'Resident intern', 'Funeral trainee'],
    sec: 433,
    s: S('i 3927,ii 4104(a)@M,iii 4107,iv 4113,v 4910,vi 4911,vii 4913,viii 5510,ix 7310'),
    unlisted: [],
  },
  {
    slug: 'landscape',
    name: 'State Board of Landscape Architects',
    short: 'Landscape architects',
    licenses: ['Landscape architect'],
    sec: 434,
    s: S('i 4101,ii 4104(a)@M,iii 4913'),
    unlisted: [],
  },
  {
    slug: 'massage',
    name: 'State Board of Massage Therapy',
    short: 'Massage therapy',
    licenses: ['Massage therapist'],
    sec: 435,
    drug: 'iv',
    para: 3,
    s: S('i 2713,ii 2713.1,iii 3121,iv 3123,v 3124.1,vi 3125,vii 3126,viii 5902(b),viii 5902(b.1)'),
    unlisted: [HC[0]],
  },
  {
    slug: 'medicine',
    name: 'State Board of Medicine',
    short: 'Medicine',
    licenses: [
      'Physician (M.D.)',
      'Physician assistant',
      'Nurse-midwife',
      'Certified midwife',
      'Athletic trainer',
      'Respiratory therapist',
      'Acupuncturist',
      'Practitioner of Oriental medicine',
      'Behavior specialist',
      'Genetic counselor',
      'Naturopathic doctor',
      'Perfusionist',
      'Prosthetist, orthotist, pedorthist or orthotic fitter',
    ],
    sec: 436,
    health: true,
    drug: 'v',
    para: 3,
    tenFor: [
      'a physician, physician assistant, midwife, prosthetist, orthotist, pedorthist or orthotic fitter',
      'the other licenses this Board issues',
    ],
    s: [...S('i 2713,ii 2713.1,iii 3212,iv 3216,v 4305,vi 4913,vii 4958,xi 62:1407'), ...drug('x')],
    unlisted: [
      HC[0],
      '23 Pa.C.S. § 6346 (failure to cooperate in child abuse investigation)',
      HC[1],
      ...FEDHC,
      '63 P.S. § 271.11(a) or (b), § 390-8 and § 422.39(a) (practice act offenses)',
    ],
    auto: { cite: 'Medical Practice Act of 1985 § 40(b), 63 P.S. § 422.40(b)', url: act(1985, 112), ten: '§ 43(b)' },
  },
  {
    slug: 'navigation',
    name: 'Navigation Commission for the Delaware River and its Navigable Tributaries',
    short: 'River pilots',
    licenses: ['Delaware River pilot'],
    sec: 437,
    s: S('i 75:3742.1'),
    unlisted: [],
    body: 'Commission',
  },
  {
    slug: 'nursing',
    name: 'State Board of Nursing',
    short: 'Nursing',
    licenses: [
      'Registered nurse',
      'Practical nurse',
      'Certified registered nurse practitioner',
      'Certified registered nurse anesthetist',
      'Clinical nurse specialist',
      'Dietitian-nutritionist',
    ],
    sec: 438,
    health: true,
    drug: 'vi',
    para: 3,
    s: [
      ...S(
        'i 2505,ii 2605,iii 2713,iv 2713.1,v 3212,vi 3216,vii 4305,viii 4906.1,ix 4913,x 4958,xi 5106,xii 5112,xiii 5510,xiv 7508.2,xv 7509,xxii 62:1407',
      ),
      ...drug('xix'),
    ],
    unlisted: [
      ...FEDHC,
      ...HC,
      '35 P.S. § 10231.1302 and § 10231.1306 (medical marijuana diversion and adulteration)',
      '63 P.S. § 223(a), § 390-8(13) and (15), and § 665 (practice act offenses)',
    ],
    auto: {
      cite: 'Professional Nursing Law § 15.1(b), 63 P.S. § 225.1(b)',
      url: act(1951, 69),
      more: [
        A('Practical Nurse Law § 17.1(b) (Act of Mar. 2, 1956, P.L. (1955) 1211, No. 376)', act(1955, 376)),
        MCGRATH,
      ],
      relief:
        'The Nursing Law sets no fixed ten-year wait for reinstatement (McGrath). A felony drug conviction below the trafficking weights does not trigger the suspension.',
    },
  },
  {
    slug: 'nursing-home',
    name: 'State Board of Examiners of Nursing Home Administrators',
    short: 'Nursing home administrators',
    licenses: ['Nursing home administrator'],
    sec: 439,
    s: S('i 2505,ii 2713,iii 2713.1,iv 4911,v 4913,vi 5106,vii 5112,viii 5510,ix 7509,xii 62:1407'),
    unlisted: [
      ...FEDHC,
      HC[1],
      '63 P.S. § 390-8(13) (procuring a drug by fraud)',
      '63 P.S. § 1111 (practice act offenses)',
    ],
    auto: {
      cite: 'Nursing Home Administrators License Act § 8.1(b) (Act of June 22, 1970, P.L. 378, No. 122)',
      url: act(1970, 122),
    },
  },
  {
    slug: 'ot',
    name: 'State Board of Occupational Therapy Education and Licensure',
    short: 'Occupational therapy',
    licenses: ['Occupational therapist', 'Occupational therapy assistant'],
    sec: 440,
    health: true,
    s: S('i 2713,ii 4913,iv 62:1407'),
    unlisted: [
      ...HC,
      '63 P.S. § 1516 (practice act offenses)',
      "77 P.S. § 1039.2 (workers' compensation fraud)",
      ...FEDHC,
    ],
  },
  {
    slug: 'optometry',
    name: 'State Board of Optometry',
    short: 'Optometry',
    licenses: ['Optometrist'],
    sec: 441,
    health: true,
    drug: 'vii',
    para: 3,
    s: [...S('i 2713,ii 2713.1'), ...drug('iv')],
    unlisted: [HC[0], '63 P.S. § 390-8(13) (procuring a drug by fraud)'],
    auto: {
      cite: 'Optometric Practice and Licensure Act § 7(g) (Act of June 6, 1980, P.L. 197, No. 57)',
      url: act(1980, 57),
    },
  },
  {
    slug: 'osteopathic',
    name: 'State Board of Osteopathic Medicine',
    short: 'Osteopathic medicine',
    licenses: [
      'Osteopathic physician (D.O.)',
      'Physician assistant',
      'Athletic trainer',
      'Respiratory therapist',
      'Acupuncturist',
      'Genetic counselor',
      'Perfusionist',
    ],
    sec: 442,
    health: true,
    drug: 'viii',
    para: 3,
    tenFor: ['an osteopathic physician', 'the other licenses this Board issues'],
    s: [...S('i 2713,ii 2713.1,iii 3212,iv 3216,v 4305,vi 4913,vii 4958,xi 62:1407'), ...drug('x')],
    unlisted: [
      HC[0],
      '23 Pa.C.S. § 6346 (failure to cooperate in child abuse investigation)',
      HC[1],
      ...FEDHC,
      '63 P.S. § 271.11(a) or (b), § 390-8 and § 422.39(a) (practice act offenses)',
    ],
    auto: { cite: 'Osteopathic Medical Practice Act § 14(b), 63 P.S. § 271.14(b)', url: act(1978, 261) },
  },
  {
    slug: 'pharmacy',
    name: 'State Board of Pharmacy',
    short: 'Pharmacy',
    licenses: ['Pharmacist', 'Pharmacy intern', 'Pharmacy technician', 'Pharmacy technician trainee'],
    sec: 443,
    health: true,
    drug: 'ix',
    para: 3,
    s: [...S('i 3313,ii 3929.3,iii 4913,viii 62:1407'), ...drug('v')],
    unlisted: [
      HC[0],
      '35 P.S. § 10231.1302 and § 10231.1306 (medical marijuana diversion and adulteration)',
      HC[1],
      ...FEDHC,
      '63 P.S. § 390-8 (Pharmacy Act offenses)',
    ],
    auto: {
      cite: 'Pharmacy Act § 7(d.2) (Act of Sept. 27, 1961, P.L. 1700, No. 699)',
      url: act(1961, 699),
      ten: '§ 5(d)',
      limits:
        'The act says license. It extends § 7 to technician and trainee registrations (§ 3.3(a)(5)). It does not name interns.',
    },
  },
  {
    slug: 'pt',
    name: 'State Board of Physical Therapy',
    short: 'Physical therapy',
    licenses: ['Physical therapist', 'Physical therapist assistant'],
    sec: 444,
    health: true,
    drug: 'x',
    para: 3,
    tenFor: ['a physical therapist', 'physical therapist assistants'],
    s: S('i 2713,ii 2713.1,iv 62:1407'),
    unlisted: [...HC, ...FEDHC, '63 P.S. § 1312(a) (practice act offenses)'],
    auto: {
      cite: 'Physical Therapy Practice Act § 11.1 (Act of Oct. 10, 1975, P.L. 383, No. 110)',
      url: act(1975, 110),
    },
  },
  {
    slug: 'podiatry',
    name: 'State Board of Podiatry',
    short: 'Podiatry',
    licenses: ['Podiatrist'],
    sec: 445,
    health: true,
    drug: 'schedule',
    para: 3,
    s: [...drug('ii'), ...S('iii 62:1407')],
    unlisted: [...HC, ...FEDHC, '63 P.S. § 42.13 and § 390-8 (practice act offenses)'],
    auto: {
      cite: 'Podiatry Practice Act § 16.1(b) (Act of Mar. 2, 1956, P.L. (1955) 1206, No. 375)',
      url: act(1955, 375),
    },
  },
  {
    slug: 'psychology',
    name: 'State Board of Psychology',
    short: 'Psychology',
    licenses: ['Psychologist'],
    sec: 446,
    health: true,
    drug: 'xi',
    para: 3,
    s: S('i 2505,ii 4906.1,iii 4958,v 62:1407'),
    unlisted: [...HC, ...FEDHC, '63 P.S. § 1211 (practice act offenses)'],
    auto: {
      cite: 'Professional Psychologists Practice Act § 8(e) (Act of Mar. 23, 1972, P.L. 136, No. 52)',
      url: act(1972, 52),
    },
  },
  {
    slug: 'real-estate',
    name: 'State Real Estate Commission',
    short: 'Real estate',
    licenses: [
      'Real estate salesperson',
      'Real estate broker',
      'Associate broker',
      'Builder-owner salesperson',
      'Cemetery broker',
      'Cemetery salesperson',
      'Time-share salesperson',
      'Campground membership salesperson',
      'Rental listing referral agent',
    ],
    sec: 447,
    body: 'Commission',
    s: S(
      'i 3927,ii 3932,iii 4101,iv 4103,v 4104(a)@M,vi 4107,vii 4108,viii 4110,ix 4111,x 4114,xi 4911,xii 4913,xiii 7310,xiv 7331',
    ),
    unlisted: [],
  },
  {
    slug: 'social-work',
    name: 'State Board of Social Workers, Marriage and Family Therapists and Professional Counselors',
    short: 'Social work and counseling',
    licenses: [
      'Social worker',
      'Clinical social worker',
      'Bachelor social worker',
      'Marriage and family therapist',
      'Associate marriage and family therapist',
      'Professional counselor',
      'Associate professional counselor',
    ],
    sec: 448,
    health: true,
    partHealth: true,
    drug: 'xii',
    tenAct:
      'Social Workers, Marriage and Family Therapists and Professional Counselors Act § 7 (Act of July 9, 1987, P.L. 220, No. 39)',
    tenNote:
      '§ 43b.404(d)(2)(xii) does not name the associate licenses. Section 7(e.1)(1)(vii) and (f.1)(1)(vii) of the practice act set the same ten-year rule for them.',
    s: S('i 2505,ii 2713,iii 2713.1,iv 4303,v 4958,viii 62:1407'),
    unlisted: [HC[0], '23 Pa.C.S. § 6346 (failure to cooperate in child abuse investigation)', HC[1]],
    auto: {
      cite: 'Social Workers, Marriage and Family Therapists and Professional Counselors Act § 11(e) (Act of July 9, 1987, P.L. 220, No. 39)',
      url: act(1987, 39),
    },
  },
  {
    slug: 'speech',
    name: 'State Board of Examiners in Speech-Language Pathology and Audiology',
    short: 'Speech-language and audiology',
    licenses: ['Speech-language pathologist', 'Audiologist'],
    sec: 449,
    health: true,
    s: S('i 2713,ii 4913,iv 62:1407'),
    unlisted: [
      ...HC,
      '63 P.S. § 1718(a) (practice act offenses)',
      "77 P.S. § 1039.2 (workers' compensation fraud)",
      ...FEDHC,
    ],
  },
  {
    slug: 'vehicle',
    name: 'State Board of Vehicle Manufacturers, Dealers and Salespersons',
    short: 'Vehicle sales',
    licenses: [
      'Vehicle salesperson',
      'Vehicle representative',
      'Vehicle dealer',
      'Vehicle manufacturer',
      'Vehicle distributor',
      'Vehicle auction',
    ],
    sec: 450,
    s: S('i 4101,ii 4104(a)@M,iii 4107,iv 4114,v 4118,vi 4913,vii 75:7122,viii 75:7132'),
    unlisted: [],
  },
  {
    slug: 'veterinary',
    name: 'State Board of Veterinary Medicine',
    short: 'Veterinary medicine',
    licenses: ['Veterinarian', 'Veterinary technician', 'Euthanasia technician'],
    sec: 451,
    drug: 'xiii',
    para: 3,
    tenFor: ['a veterinarian', 'veterinary technicians or euthanasia technicians'],
    s: S(
      'i 3129,ii 5532,iii 5533,iv 5534,v 5535,vi 5536,vii 5537,viii 5538,ix 5539,x 5540,xi 5541,xii 5542,xiii 5543,xiv 5544,xv 5545,xvi 5546,xvii 5547,xviii 5548,xix 5549',
    ),
    unlisted: [],
    auto: {
      cite: 'Veterinary Medicine Practice Act § 25(c) (Act of Dec. 27, 1974, P.L. 995, No. 326)',
      url: act(1974, 326),
      limits: 'The act says license. Whether it reaches a veterinary technician certificate is unsettled.',
    },
  },
];

/* ---- § 43b.421 and 63 Pa.C.S. § 3113(i) ---- */
/* Sexual servitude is an element of § 3011(a)(1) and (2). Paragraphs (3) and (4) are labor servitude. § 3012 covers both kinds. */
const SEX_YES = [
  {
    cite: [
      '18:2910',
      '18:3011(a)(1)',
      '18:3011(a)(2)',
      '18:3013',
      '18:3027',
      '18:4302',
      '18:6301(a)(1)(ii)',
      '18:6312',
      '18:6318',
      '18:6320',
      '18:7507.1',
    ],
  },
  { range: ['18:3121-3133'] },
  { cite: ['18:5903'], desc: 'minor' },
];
const SEX_DEP = [
  [
    ['18:3011(a)(3)', '18:3011(a)(4)', '18:3012', '18:3014', '18:3015', '18:3016', '18:3028'],
    'servitude',
    'the offense involved sexual servitude',
    null,
  ],
  [['18:4304(a)(1)', '18:6301(a)(1)(i)'], 'contact', 'the offense involved sexual contact with the victim', null],
  [['18:5901', '18:5903'], 'minor', 'the offense involved a minor under 18', 'minor'],
];
/* ---- 42 Pa.C.S. § 9714(g) and § 43b.422 ---- */
const COV = [
  {
    cite: ['18:2502', '18:2507', '18:2604'],
    inchoate: true,
  } /* the list's own lines for attempt, solicitation or conspiracy to murder */,
  {
    cite: [
      '18:2502(c)',
      '18:2503',
      '18:2506(a)',
      '18:2507(c)',
      '18:2507(d)',
      '18:2604(c)',
      '18:2606',
      '18:2702(a)(1)',
      '18:2702(a)(2)',
      '18:2702.1(a)(1)',
      '18:2716(b)',
      '18:2901',
      '18:3121',
      '18:3123',
      '18:3124.1',
      '18:3125',
      '18:3301(a)',
      '18:3301(a.1)',
      '18:3502(a)(1)',
      '18:3701(a)(1)(i)',
      '18:3701(a)(1)(ii)',
      '18:3701(a)(1)(iii)',
      '18:3702',
      '18:4302',
    ],
  },
  { cite: ['18:2718'], grade: ['f-1', 'f-2', 'f-3'] },
  { cite: ['18:3011'], grade: ['f-1'] },
];
/* ---- 63 Pa.C.S. § 3113(i) weights. Lines wholly below the weight, and Schedule II-V catch-all lines with no listed substance, are left out. ---- */
const T = ['35:780-113(a)(14)', '35:780-113(a)(30)'];
const TRAFF = [
  'heroin \\(\\s*(>1,000|100-1,000|50-<100) g',
  'fentanyl[^(]*\\(\\s*(>=100|50-<100|10-<50|1-<10) g',
  'narcotics,? Sched I & II \\(\\s*(>1,000|100-1,000) (g|pills)',
  '(cocaine|methamphetamine|PCP) \\(\\s*(>1,000|100-1,000) g',
  'MDMA \\(\\s*(>1,000|100-1,000|50-<100) g',
  'marijuana \\(\\s*(>1,000 lbs|50-1,000 lbs|>5,000 plants|51-5,000 plants)',
  '-Sched I(?! ?[&IV])',
].map(desc => ({ cite: T, desc }));
const WEIGHT_NEEDS =
  'the drug and amount meet 63 Pa.C.S. § 3113(i), such as heroin 50 g, fentanyl 10 g, carfentanil 1 g, cocaine, methamphetamine, PCP or a Schedule I or II narcotic 100 g, MDMA 300 g or 1,000 doses, marijuana 50 lbs. or 51 plants';
const T_INCH =
  'The definition names violations of 35 P.S. § 780-113(a)(14), (30) and (37). It does not name attempt, solicitation or conspiracy.';

const compact = d =>
  `{"area":${JSON.stringify(d.area)},"checked":${JSON.stringify(d.checked)},"coverage":${JSON.stringify(
    d.coverage,
  )},"rules":[\n${d.rules.map(r => JSON.stringify(r)).join(',\n')}\n]}`;
const rules = [];
const add = (b, id, o) =>
  rules.push({
    id: `lic-${b.slug}-${id}`,
    area: 'licensing',
    subject: `lic:${b.slug}`,
    board: b.name,
    confidence: 'high',
    ...o,
  });
for (const b of B) {
  const body = b.body || 'Board',
    type = 'the license is as a clinical social worker, marriage and family therapist or professional counselor';
  if (b.health) {
    const ref = b.partHealth
      ? 'This bar reaches clinical social workers, marriage and family therapists and professional counselors. '
      : '';
    const cites = [S3113('(d), (i)'), R(421), R(404, '(b)'), R(b.sec, '(a)'), GHADERI];
    const inch = {
      inchoate: 'yes',
      inchoateNote:
        'The regulation reaches attempt, conspiracy and solicitation. The statute names only conspiracy and solicitation.',
    };
    const base = {
      title: 'Sexual offense: the Board may not license the person to practice',
      duration: 'No end date in the statute',
      ...inch,
      authority: cites,
      ...(b.partHealth
        ? {
            note: '§ 43b.402(13) names clinical social workers, marriage and family therapists and professional counselors. It does not name the associate licenses.',
          }
        : {}),
    };
    add(b, 'sexual', {
      ...base,
      status: b.partHealth ? 'depends' : 'yes',
      match: SEX_YES,
      ...(b.partHealth
        ? {
            needs: type,
            relief:
              "The bar names only those three licenses. For the Board's other licenses, the schedule still makes the conviction a ground to refuse, suspend or revoke (§ 43b.448(a)).",
          }
        : {}),
      text: `This is a listed sexual offense. The Board may not issue a license or otherwise allow the person to practice as a health care practitioner. The bar covers current licensees as well as applicants, and the offense is a ground to suspend or revoke. ${ref}The statute has no waiting period and no exception for rehabilitation.`,
    });
    for (const [cite, id, needs, not] of SEX_DEP)
      add(b, 'sexual-' + id, {
        ...base,
        status: 'depends',
        match: [{ cite, ...(not ? { notDesc: not } : {}) }],
        needs: needs + (b.partHealth ? ', and ' + type : ''),
        ...(b.partHealth
          ? {
              relief:
                "The bar names only those three licenses. If this is a sexual offense, it is still a ground to refuse, suspend or revoke the Board's other licenses (§ 43b.448(a)).",
            }
          : {}),
        title: 'If a sexual offense: the Board may not license the person',
        text: `This offense counts as a sexual offense only on an added fact. If it does, the Board may not issue a license or otherwise allow the person to practice as a health care practitioner. ${ref}The statute has no waiting period.`,
      });
    add(b, 'sexual-5902b', {
      ...base,
      status: 'review',
      confidence: 'medium',
      match: [{ cite: ['18:5902(b)', '18:5902(b.1)'] }],
      title: 'Possible sexual offense barring licensure',
      text:
        'The regulation still lists former § 5902(b) and (b.1) as sexual offenses, which bar practice as a health care practitioner. ' +
        ref +
        "Act 41 of 2026 removed them from the statute's list and added § 3027, effective September 18, 2026. Whether the bar still reaches a conviction under the former section is unsettled.",
      authority: [...cites, ACT41],
      note: 'Act 41, § 8, deleted § 3113(i) "sexual offense" (7) and added § 3027 to (2), with no savings clause. § 43b.421(7) was not updated. § 3102 defines criminal conviction to include an equivalent crime under earlier Pennsylvania law, which supports coverage. No decision was found.',
    });
    add(b, 'sexual-5902d', {
      ...base,
      status: 'review',
      confidence: 'medium',
      match: [{ cite: ['18:5902(d)'] }],
      title: 'Possible sexual offense barring licensure',
      text: 'Former § 5902(d), living off prostitutes, was never named as a sexual offense. Act 41 of 2026 moved similar conduct to § 3027(a)(4), which the statute now names. Whether the Board would treat the former offense as equivalent is unsettled.',
    });
  }
  const covBase = {
    inchoate: 'yes',
    duration: '3 years, conviction-free',
    authority: [
      S3113('(e)'),
      A('42 Pa.C.S. § 9714(g)', cons(42, 97, 14)),
      R(422),
      R(404, '(c)'),
      ...(b.restricted ? [S3112, PB52] : []),
    ],
    relief:
      'After 3 conviction-free years, the person must show significant rehabilitation and no substantial risk. Parole violations toll the period.' +
      (b.restricted
        ? ' During the wait, the Board may issue a restricted license for 1 to 2 years instead (§ 3112).'
        : ''),
    ...(b.restricted
      ? {
          note: '§ 3112(a) opens "Notwithstanding any provision of law to the contrary" and reaches a person otherwise ineligible for licensure because of a criminal conviction. The Commissioner read it the same way for crimes of violence in the proposed rulemaking.',
        }
      : {}),
  };
  const covText = `No ${
    b.restricted ? 'unrestricted ' : ''
  }license may be granted until at least 3 years after release from incarceration, or 3 years after sentencing if the sentence was not confinement in a county or state facility. The ${body} may also suspend or revoke an existing license.`;
  const covTitle = b.restricted
    ? 'Crime of violence: 3-year wait for an unrestricted license'
    : 'Crime of violence: 3-year wait before a license may issue';
  add(b, 'violence', {
    ...covBase,
    status: 'yes',
    match: COV,
    title: covTitle,
    text:
      'This is a listed crime of violence. ' +
      covText +
      (b.health
        ? ' If it is also a sexual offense, the bar on health care practice applies too and has no end date.'
        : ''),
  });
  add(b, 'violence-graded', {
    ...covBase,
    status: 'depends',
    match: [{ cite: ['18:2717', '18:3311'] }],
    title: covTitle,
    text:
      'This counts as a crime of violence only in its most serious form. If it does: ' +
      covText[0].toLowerCase() +
      covText.slice(1),
    needs:
      'the underlying offense is a first degree felony (18 Pa.C.S. § 2717(b)(2) for terrorism, § 3311(b)(3) for ecoterrorism)',
    note: '§ 43b.422(10) says terrorism "when graded as a felony of the first degree". That could also reach terrorism raised one degree under § 2717(b)(1). 42 Pa.C.S. § 9714(g) names only § 2717(b)(2).',
  });
  add(b, 'violence-suicide', {
    ...covBase,
    status: 'depends',
    confidence: 'medium',
    match: [{ cite: ['18:2505(a)'], desc: 'homicide/(murder 3|vol)' }],
    title: covTitle,
    text:
      'Causing suicide under § 2505(a) is prosecuted as criminal homicide. The list names third degree murder and voluntary manslaughter, not § 2505. If the conviction is for one of those: ' +
      covText[0].toLowerCase() +
      covText.slice(1).split('. The ')[0] +
      '.',
    needs: 'the conviction is entered as third degree murder or voluntary manslaughter',
  });
  add(b, 'violence-murder', {
    ...covBase,
    status: 'review',
    confidence: 'medium',
    match: [
      { cite: ['18:2502(a)', '18:2502(b)', '18:2507(a)', '18:2507(b)', '18:2604(a)', '18:2604(b)'], inchoate: false },
      { cite: ['18:2505(a)'], desc: 'homicide/murder [12]' },
    ],
    title: 'First or second degree murder: general review',
    text: 'The crime of violence list names third degree murder. It reaches first and second degree murder only through attempt, conspiracy or solicitation to commit murder. For a completed first or second degree murder, the general risk assessment applies instead.',
    relief: undefined,
    duration: undefined,
    note: undefined,
  });
  add(b, 'violence-fluids', {
    ...covBase,
    status: 'review',
    confidence: 'medium',
    match: [{ cite: ['18:2702.1(a)(2)'] }],
    title: 'Possible crime of violence: 3-year wait before a license',
    text: 'The regulation lists all of § 2702.1 as a crime of violence. The statute it carries out, through 42 Pa.C.S. § 9714(g), names only § 2702.1(a)(1). Whether the 3-year wait reaches § 2702.1(a)(2) is unsettled.',
  });

  if (b.s.length) {
    const p = b.health ? `(b)(${b.para || 2})` : `(a)(${b.para || 2})`,
      plain = b.s.filter(x => !x[2]).map(x => x[1]),
      graded = b.s.filter(x => x[2]);
    const match = [
      ...(plain.length ? [{ cite: plain }] : []),
      ...graded.map(([, c, g]) => ({ cite: [c], grade: g === 'F' ? FEL : MIS })),
    ];
    const pins = {};
    for (const [pin, c] of b.s) pins[c] = `§ 43b.${b.sec}${p}(${pin})`;
    add(b, 'schedule', {
      status: 'yes',
      match,
      inchoate: 'yes',
      title: `On the ${body}'s schedule: presumption against a license`,
      duration: 'Presumption ends 5 years after conviction',
      text: `The ${body} lists this offense as directly related to the profession. That raises a rebuttable presumption that licensing the person poses a substantial risk. It is not automatic. The ${body} must assess the person individually, and may refuse, suspend or revoke.`,
      relief: `The presumption can be rebutted with proof of rehabilitation. After 5 years the offense is no longer treated as directly related.${
        b.restricted ? ' The Board may instead issue a restricted license for 1 to 2 years (§ 43b.405).' : ''
      }`,
      authority: [R(b.sec, p), R(404, '(a)'), R(452), S3113('(b), (c)')],
      pins,
    });
  }
  if (b.slug === 'auctioneers') {
    /* The Act names forgery, embezzlement, false pretenses, extortion and criminal conspiracy to defraud, or a like offense. */
    const named = ['18:3922', '18:3923', '18:3927', '18:4101'],
      like = ['18:3921', '18:4106', '18:4107', '18:4113', '18:4114', '18:4117', '18:4120'],
      AUCTION = p =>
        A(
          `Auctioneer Licensing and Trading Assistant Registration Act ${p} (Act of Dec. 22, 1983, P.L. 327, No. 85)`,
          act(1983, 85),
        ),
      S9124 = A('18 Pa.C.S. § 9124(a.1)(3)', cons(18, 91, 24)),
      inchoateNote =
        'Section 26(a) names criminal conspiracy to defraud. It does not name attempt or solicitation. Those count only if the Board finds a like offense.';
    add(b, 'mandatory', {
      status: 'depends',
      metBy: 'auction',
      confidence: 'medium',
      match: [{ cite: named }],
      inchoate: 'yes',
      inchoateNote,
      title: 'Possible mandatory suspension or revocation of a current license',
      text: 'Section 26(a) of the Auctioneer Act says the Board shall revoke or suspend a license after a conviction during its term for forgery, embezzlement, false pretenses, extortion or criminal conspiracy to defraud, once a certified record is filed. Since December 28, 2020, § 3113 has told boards to assess each person instead of using laws that disqualify for a conviction. Whether § 26(a) is still mandatory is unsettled.',
      needs:
        'the conviction comes during the license term, and a certified or exemplified copy of the record is filed with the Board',
      authority: [AUCTION('§ 26(a)'), S3113('(a), (a.1), (g)'), S9124, R(425, '(a)'), BUNCH],
      note: '63 P.S. § 734.26(a). A license term ends on the last day of February of each odd-numbered year, § 5(e). The act does not say whether the plea, the verdict or the sentence is the conviction, so test each day. It speaks of a conviction “in this or any other state,” so a federal conviction is an open point. Bunch said the Board was required to revoke or suspend, then reversed on another ground. It predates Act 53 of 2020. The Board’s own schedule, 49 Pa. Code § 43b.425(a), says since 2024 that a listed conviction may be a ground to suspend or revoke. § 3113(g) keeps a board’s other disciplinary powers. No later decision was found.',
    });
    add(b, 'like', {
      status: 'review',
      metBy: 'auction',
      confidence: 'medium',
      match: [{ cite: like }],
      inchoate: 'yes',
      inchoateNote,
      title: 'The Board may treat this as an offense like forgery or embezzlement',
      text: 'Section 26(a) of the Auctioneer Act does not name this offense. It also reaches a like offense, and the Board decides what that is. If it finds one, the same rule applies: a conviction during the license term and a certified record filed with the Board. A taking by an employee may be argued to be embezzlement. Whether § 26(a) is still mandatory after § 3113 is unsettled.',
      authority: [AUCTION('§ 26(a)'), S3113('(a), (a.1), (g)'), BUNCH, POOK],
      note: 'Bunch deferred to the Board’s view that federal bid pooling was a like offense, then was reversed on another ground. Pook only noted that the Board had used the comparison. Access device fraud, deceptive business practices, documents by deception, insurance fraud, identity theft and theft by unlawful taking are included as possible like offenses.',
    });
    add(b, 'discretion', {
      status: 'review',
      confidence: 'medium',
      match: [{ cite: [...named, ...like] }],
      inchoate: 'yes',
      inchoateNote,
      title: 'The Board has separate power over a license, now and later',
      text: 'The Board may refuse, suspend or revoke a license, or fine up to $10,000, for a conviction of an offense the Act names within five years before the current license was issued. While a charge for one of these or another offense is pending, it may suspend the license. An applicant with a conviction gets an individual assessment under § 3113(a.1), so the five-year bar in § 28(b) of the Act is not automatic.',
      duration: 'After a revocation, the Act allows no new license for at least five years. Then the Board decides',
      authority: [AUCTION('§§ 20(a)(4), 26(b), 28'), S3113('(a.1), (b), (c), (g)'), S9124, POOK],
      note: '63 P.S. §§ 734.20(a)(4), 734.26(b), 734.28(a), (b). § 26(b) speaks of a licensee “indicted.” Whether a Pennsylvania complaint or information counts is an open point. The five years in § 28(a) run from the revocation and do not turn on the conviction. Pook affirmed a denial after a revocation, before Act 53 of 2020.',
    });
  }
  if (b.slug === 'nursing')
    add(b, 'multistate', {
      status: 'depends',
      match: [
        { grade: [...FEL, 'murder'] },
        { cite: ['18:2502Inchoate', '18:2507Inchoate', '18:2604Inchoate', '18:2704Inchoate', '18:6318'], grade: [''] },
        { cite: ['35:780-113'], grade: [''], notDesc: 'Sched V\\b' },
        { cite: ['18:901', '18:902', '18:903', '18:2710', '18:2717', '18:3016', '18:3311'], maxUnknown: true },
      ],
      inchoate: 'yes',
      title: 'Felony: no multistate nursing license',
      needs:
        'the offense is graded a felony and the person is a registered or practical nurse who holds or wants a multistate license',
      text: 'Pennsylvania has issued multistate licenses to registered and practical nurses since July 7, 2025. A felony conviction, a guilty finding or an agreed disposition bars one, and a multistate license already held is revoked or deactivated. The Department of State counts ARD on a felony as an agreed disposition. A misdemeanor related to nursing is reviewed case by case.',
      relief:
        "The bar is on the multistate license. A Pennsylvania single-state license follows the Board's ordinary rules.",
      authority: [
        A('Nurse Licensure Compact art. III(c)(7), (8), (g)(2) (Act 68 of 2021)', act(2021, 68)),
        A(
          'Pa. Dept. of State, Nurse Licensure Compact',
          'https://www.pa.gov/agencies/dos/department-and-offices/bpoa/boards-commissions/nursing/nlc',
          'agency',
        ),
      ],
    });
  if (b.slug === 'massage')
    add(b, 'schedule-3027', {
      status: 'review',
      confidence: 'medium',
      match: [{ cite: ['18:3027'] }],
      inchoate: 'yes',
      title: "Possible match to the Board's schedule",
      duration: 'If the presumption applies, it ends 5 years after conviction',
      text: "The Board's schedule lists promoting prostitution under former § 5902(b) and (b.1), and an equivalent Pennsylvania crime. Act 41 of 2026 moved the offense to § 3027 and the schedule was not updated, so compare the elements. If the Board finds them equivalent, the offense is directly related and raises a rebuttable presumption of substantial risk. If not, the Board can still weigh the conduct individually.",
      relief:
        'The presumption can be rebutted with proof of rehabilitation. After 5 years the offense is no longer treated as directly related. The Board may still find a substantial risk from the conduct in an individual assessment.',
      authority: [
        R(435, '(a)(3)(viii), (xi)'),
        R(404, '(a)'),
        R(452),
        A('18 Pa.C.S. § 3027', cons(18, 30, 27)),
        S3113('(b)'),
      ],
    });

  if (b.drug === 'schedule')
    add(b, 'trafficking', {
      status: 'depends',
      confidence: 'medium',
      match: TRAFF,
      inchoate: 'depends',
      inchoateNote: T_INCH,
      title: 'Drug trafficking offense: ground to refuse or revoke',
      needs: WEIGHT_NEEDS,
      text: "The Board's schedule makes a drug trafficking offense a ground to refuse, suspend or revoke. It refers to the 10-year rule in § 43b.404(d), but that rule's list of boards omits Podiatry, and the Podiatry Practice Act sets no waiting period for a new license. Whether a fixed 10-year wait applies here is unsettled.",
      authority: [
        R(445, '(b)(2)'),
        R(404, '(d)'),
        S3113('(f), (i)'),
        A('Podiatry Practice Act § 16(a)(6) (Act of Mar. 2, 1956, P.L. (1955) 1206, No. 375)', act(1955, 375)),
      ],
      note: "Appendix C of the Department of State's Act 53 best practices guide lists 13 boards for the 10-year rule. It also omits Podiatry.",
    });
  else if (b.drug)
    add(b, 'trafficking', {
      status: 'depends',
      match: TRAFF,
      inchoate: 'depends',
      inchoateNote: T_INCH,
      title: 'Drug trafficking offense: 10-year wait for a license',
      duration: '10 years from conviction',
      needs: (b.tenFor ? `the license is as ${b.tenFor[0]}, and ` : '') + WEIGHT_NEEDS,
      text: 'If the amount makes this a drug trafficking offense, the Board may not grant a license until at least 10 years after the conviction. The person must then show significant progress in rehabilitation. The Board may prove the weight by a preponderance of the evidence.',
      relief: b.tenFor
        ? `Below the listed weights, the 10-year rule does not apply. The rule does not name ${b.tenFor[1]}. In those cases the Board makes the ordinary individual assessment.`
        : 'Below the listed weights, the 10-year rule does not apply. The Board makes the ordinary individual assessment.',
      authority: [S3113('(f), (i)'), R(404, `(d)(1), (2)(${b.drug})`), ...(b.tenAct ? [A(b.tenAct, b.auto.url)] : [])],
      ...(b.tenNote ? { note: b.tenNote } : {}),
    });
  if (b.auto) {
    const a = b.auto;
    add(b, 'automatic', {
      status: 'depends',
      match: TRAFF,
      inchoate: 'depends',
      inchoateNote: 'The practice act names a felony under the Drug Act. ' + T_INCH,
      title: 'Automatic suspension of an existing license',
      needs: 'the offense is a felony, and ' + WEIGHT_NEEDS,
      text: `The practice act suspends an existing license automatically on conviction of a felony under the Drug Act. A guilty or no contest plea counts. An appeal does not stay it. Since Act 53 of 2020, this reaches only a drug trafficking offense.${
        a.ten ? ` Reinstatement may be sought after 10 years (${a.ten}).` : ''
      }`,
      relief:
        (a.relief ||
          'A felony drug conviction below the trafficking weights does not trigger automatic suspension. The Board may still bring an ordinary disciplinary case.') +
        (a.limits ? ' ' + a.limits : ''),
      authority: [A(a.cite, a.url), ...(a.more || []), S3113('(f)'), ALMUSA],
      ...(b.slug === 'medicine'
        ? {}
        : {
            note: 'Almusa construed § 3113(f) with the Medical Practice Act. § 3113(f) speaks of the respective practice acts, so the same reading is applied here.',
          }),
    });
  }
}
rules.push({
  id: 'licensing-general',
  area: 'licensing',
  subject: 'licensing',
  status: 'depends',
  match: [{ all: true }],
  inchoate: 'yes',
  confidence: 'high',
  title: 'Report within 30 days; every board may weigh this conviction',
  needs: 'the person holds or seeks a license, certificate, registration or permit from a Pennsylvania licensing board',
  text: 'A licensee must report a felony or misdemeanor conviction, plea or ARD to the board in writing within 30 days. Failure to report is itself a ground for discipline. An offense on no schedule can still count if its nature shows a substantial risk, after an individual assessment. Boards may also discipline under each practice act.',
  relief:
    'Before applying, a person may ask the board for a preliminary determination. The board answers within 45 days. The fee is $45, with a waiver for indigence. A board may also issue a restricted license for 1 to 2 years instead of refusing one: for barbers and cosmetologists (§ 3112), and for any occupation in which a county correctional facility or the Department of Corrections offers training (§ 3112.1). In November 2022 the Commissioner reported no such training outside barbering and cosmetology (52 Pa.B. 7108).',
  authority: [
    A('63 Pa.C.S. § 3104', cons(63, 31, 4)),
    S3113('(b), (c), (g)'),
    A('63 Pa.C.S. § 3115', cons(63, 31, 15)),
    A('63 Pa.C.S. § 3117(d)', cons(63, 31, 17)),
    S3112,
    S3112_1,
    R(201),
    R(403),
    R(404, '(a)'),
    PB52,
  ],
  note: '§ 3104(a)(2) also lists probation without verdict and disposition in lieu of trial. 18 Pa.C.S. § 9124(b) bars use of summary convictions, expunged or limited-access records and pardoned convictions on an application. 63 Pa.C.S. § 3114 bars use of juvenile adjudications.',
});

rules.push({
  id: 'licensing-4117',
  area: 'licensing',
  subject: 'health-license',
  status: 'yes',
  match: [{ cite: ['18:4117(b)(2)'] }],
  inchoate: 'depends',
  confidence: 'medium',
  title: 'The prosecutor must report this conviction to the licensing board',
  inchoateNote:
    'The statute speaks of a conviction for a violation of the paragraph. It does not mention an attempt, solicitation or conspiracy.',
  text: 'On conviction of a health care provider, the prosecutor must certify it to the licensing board in the Department of State. The statute says the board shall suspend or revoke the license. Since 2020, 63 Pa.C.S. § 3113(a) overrides laws that disqualify a person because of a conviction. Whether the board must still suspend or revoke is unsettled.',
  note: 'The section does not define “health care provider.” It speaks of a patient, so the app shows this rule for the boards that license health care, and not for veterinary medicine.',
  authority: [
    A('18 Pa.C.S. § 4117(b)(2)', 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/18/00.041.017.000..HTM'),
    S3113('(a)'),
  ],
});

/* Curly quotation marks in the words people read, like the other rule files. */
const curl = t =>
  t
    .replace(/(^|[\s(\[“])'(?=\S)/g, '$1‘')
    .replace(/'/g, '’')
    .replace(/(^|[\s(\[])"(?=\S)/g, '$1“')
    .replace(/"/g, '”');
for (const r of rules)
  for (const k of ['title', 'text', 'needs', 'relief', 'duration', 'inchoateNote', 'note']) if (r[k]) r[k] = curl(r[k]);

fs.writeFileSync(
  new URL('../rules/licensing.json', import.meta.url),
  compact({
    area: 'licensing',
    checked: DATE,
    rules,
    coverage:
      'Covers the 29 boards and commissions of the Bureau of Professional and Occupational Affairs that have a conviction schedule in 49 Pa. Code ch. 43b. It does not cover the State Board of Electrical Licensure, created by Act 108 of 2026, which has no schedule yet. Lawyers, teachers, insurance, banking, securities, gaming, liquor, medical marijuana, EMS, notaries, pilots, ride-share drivers, security guards, facility employment bans and exclusion from federal health programs are under Work and public office. Commercial drivers are under Driving. Interstate compact licenses other than the multistate nursing license are not covered. Some schedules also list offenses that are not on the sentencing list. Medicaid provider fraud, 62 P.S. § 1407, is matched here. Others, such as federal health care fraud, are not.',
  }) + '\n',
);
fs.writeFileSync(
  new URL('../rules/boards.json', import.meta.url),
  JSON.stringify(
    B.map(b => ({
      slug: b.slug,
      name: b.name,
      short: b.short,
      licenses: b.licenses,
      sec: `49 Pa. Code § 43b.${b.sec}`,
      url: code(b.sec),
      health: !!b.health,
      drug: !!b.drug && b.drug !== 'schedule',
      ...(b.partHealth
        ? {
            healthNote:
              'Only clinical social workers, marriage and family therapists and professional counselors are health care practitioners under § 43b.402.',
          }
        : {}),
      ...(b.drug === 'schedule'
        ? { drugNote: '§ 43b.445(b)(2) lists drug trafficking, but § 43b.404(d)(2) does not name this board.' }
        : {}),
      automatic: !!b.auto,
      unlisted: b.unlisted,
    })),
    null,
    1,
  ) + '\n',
);
console.log(B.length, 'boards;', rules.length, 'rules');

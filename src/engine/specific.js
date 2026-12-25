/* Source-grounded Title 18 exceptions. Independently maintained from the keyed listings.
 * Pure functions: no storage, requests, DOM access or sentence predictions.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SGSpecificPenalties = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var gradeCaps = {'F-1':[20,25000],'F-2':[10,25000],'F-3':[7,15000],'M-1':[5,10000],'M-2':[2,5000],'M-3':[1,2500],'S':[90/365,300]};
  var rootURL = 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/';
  function url(section, title) {
    var a = String(section).split('.'), n = Number(a[0]);
    return rootURL + (title || '18') + '/00.' + String(Math.floor(n / 100)).padStart(3,'0') + '.' + String(n % 100).padStart(3,'0') + '.' + String(a[1] || 0).padStart(3,'0') + '..HTM';
  }
  function money(n) { return '$' + Number(n).toLocaleString('en-US'); }
  function identify(row) {
    var e = row && row.entry || {}, m = String(e.cite || '').match(/^(\d+)\s.*?§\s*([\d.]+)(.*)$/);
    return {entry:e,title:m && m[1],section:m && m[2],key:m ? (m[2]+m[3]).replace(/\s/g,'') : '',desc:String(e.desc || ''),grade:String(row && row.grade || e.cls || ''),ogs:String(row && row.ogs || ''),formal:!!(row && row.adjustments && row.adjustments.inchoate) || /Inchoate/i.test(e.cite || '')};
  }
  function result() { return {mandatory:[],overrides:[],sources:[],questions:[]}; }
  function source(r, cite, section, title, customURL) {
    var x = {cite:cite,url:customURL || url(section,title)};
    if (!r.sources.some(function (s) { return s.cite === x.cite && s.url === x.url; })) r.sources.push(x);
    return x;
  }
  function note(r, kind, text, cite, section, status, title, customURL) {
    var s = source(r,cite,section,title,customURL);
    r[kind].push({text:text,cite:s.cite,url:s.url,status:status || 'offense-specific'});
  }
  function question(r, key, label, options) {
    if (!r.questions.some(function (q) { return q.key === key; })) r.questions.push({key:key,label:label,options:[{value:'',label:'Not known'}].concat(options)});
  }
  function yesNo(r, key, label) { question(r,key,label,[{value:'no',label:'No'},{value:'yes',label:'Yes'}]); }
  function ordinary(p) { return gradeCaps[p.grade] || null; }
  function ordinaryFine(p) { var c=ordinary(p); return c ? 'Ordinary cap: '+money(c[1]) : 'The applicable grade-based cap'; }
  function fine(r, minimum, maximum, detail) {
    r.fine={minimum:minimum,maximum:maximum,note:detail+' These are criminal fines; restitution, costs and assessments are separate. A separately authorized gain-based fine may be higher.'};
  }
  function recidivist(f) { return f.violentPriors==='1'||f.violentPriors==='2'||f.sexualPriors==='1'||f.sexualPriors==='2'; }
  function maximum(r, f, text, detail) {
    if (!recidivist(f)) r.maximum={text:text,note:detail};
    else r.overrides.push({text:'The offense-specific ceiling below must be read with the qualifying recidivist provision shown for this charge: '+text+'. '+detail,cite:'Offense-specific ceiling and recidivist rule',status:'conditional'});
  }
  function repeat(r,p,f,key,label) {
    var answer=f[key], d=p.desc;
    if (!answer) {
      if (/3rd|third/i.test(d)) answer='third';
      else if (/(?:2nd|second)[/\s-]*(?:subsq|subsequent)/i.test(d)) answer='later';
      else if (/1st[/\s-]*2nd|first[/\s-]*second/i.test(d)) answer='early';
      else if (/2nd|second/i.test(d)) answer='second';
      else if (/1st|first/i.test(d)) answer='first';
    }
    if (!answer || answer==='later' || answer==='early') {
      var opts=[{value:'first',label:'First offense'},{value:'second',label:'Second offense'},{value:'third',label:'Third or later offense'}];
      if(answer==='later') opts=opts.slice(1);
      if(answer==='early') opts=opts.slice(0,2);
      question(r,key,label || 'Which offense number applies under this statute?',opts);
    }
    return answer;
  }
  function additiveFine(r,p,amount,cite,section,detail) {
    var c=ordinary(p);
    fine(r,'Required additional '+money(amount),c ? 'Ordinary combined cap: '+money(c[1]+amount) : 'Applicable base fine plus '+money(amount),detail+' The '+money(amount)+' is additional, not a replacement for the base fine.');
    note(r,'mandatory','An additional '+money(amount)+' fine is required for each qualifying offense. '+detail,cite,section,'required additional fine');
  }
  function formalReview(r,p) {
    if(!p.formal) return false;
    note(r,'overrides','A formal attempt, solicitation or conspiracy is a separate conviction. The completed-offense fine additions and mandatory provisions below are not automatically imposed on that separate inchoate conviction.','18 Pa. Cons. Stat. §§ 901–905', '905','formal inchoate');
    return true;
  }

  // 1. Rape: special child maxima and the expressly additional covert-substance penalty.
  function rape(r,p,f) {
    var child=/^3121\(c\)$/.test(p.key), injury=/^3121\(d\)$/.test(p.key);
    source(r,'18 Pa. Cons. Stat. § 3121(b), (e)', '3121');
    if(p.formal) {
      if(child) {
        question(r,'formalKind','Which formal inchoate offense is this?',[{value:'attempt',label:'Attempt'},{value:'solicitation',label:'Solicitation'},{value:'conspiracy',label:'Conspiracy'}]);
        maximum(r,f,f.formalKind==='attempt'?'40 years':f.formalKind==='solicitation'||f.formalKind==='conspiracy'?'This inchoate maximum requires review':'Attempt: 40 years; other inchoate offenses require review','Published precedent identifies the 40-year ceiling for attempted rape of a child. This module does not extend that holding to solicitation or conspiracy.');
        note(r,'overrides','Attempted child rape has a 40-year maximum under §§ 3121(e)(1) and 905(a). The guideline inchoate OGS reduction does not reduce that statutory ceiling.','Commonwealth v. Helsel, 2012 PA Super 198, slip op. at 7 n.4 (Sept. 14, 2012)','3121','binding published opinion','18','https://law.justia.com/cases/pennsylvania/superior-court/2012/1643-wda-2011.html');
      } else if(injury) maximum(r,f,'Special inchoate maximum requires review','The completed child-rape-with-SBI offense authorizes a life maximum. The completed-offense provision is not silently extended to a separate inchoate conviction.');
      formalReview(r,p); return;
    }
    if(injury) maximum(r,f,'Life imprisonment authorized','Section 3121(e)(2) authorizes a maximum of life for rape of a child with serious bodily injury. This is a maximum, not a finding of mandatory life without parole.');
    else if(child) maximum(r,f,'40 years','Section 3121(e)(1) replaces the ordinary F-1 20-year maximum for rape of a child under 13.');
    else if(/^3121\(a\)/.test(p.key)) {
      var known=/\(uses substance to impair\)/i.test(p.desc), a=f.rapeSubstance || (known?'yes':'');
      if(!known) yesNo(r,'rapeSubstance','Was a substance used without the person’s knowledge to substantially impair appraisal or control and prevent resistance through the effects described in § 3121(b)?');
      if(a==='yes') {
        maximum(r,f,'Up to 30 years','Ordinary § 3121(a) F-1 maximum of 20 years, plus up to 10 additional years under the specific covert-substance provision. The statutory factor must be established.');
        fine(r,'No fixed minimum identified for this factor','Ordinary combined cap: $125,000','The ordinary $25,000 base cap may be increased by up to $100,000 additional under § 3121(b), when that precise covert-substance factor applies.');
      } else if(a!=='no') {
        maximum(r,f,'20 years; up to 30 if the covert-substance provision applies','Section 3121(b) permits up to 10 additional years. Incapacity or impairment alone does not establish its covert administration and purpose requirements.');
        fine(r,'No fixed minimum identified for this factor','Ordinary $25,000; up to $125,000 with § 3121(b)','The possible $100,000 is additional to the base fine.');
      }
      note(r,'overrides','The precise covert-substance factor permits up to 10 additional years and up to $100,000 additional fine. Ordinary unconsciousness or substantial impairment alone does not establish every condition.','18 Pa. Cons. Stat. § 3121(b)','3121');
    }
  }

  // 2. IDSI: no borrowing of rape's drugging addition.
  function idsi(r,p,f) {
    var child=p.key==='3123(b)', injury=p.key==='3123(c)';
    if(!child&&!injury) return;
    if(p.formal) { maximum(r,f,'Special inchoate maximum requires review','The completed-offense child-IDSI ceiling is not automatically extended to a formal inchoate conviction.'); formalReview(r,p); return; }
    maximum(r,f,injury?'Life imprisonment authorized':'40 years',injury?'Section 3123(d)(2) authorizes a life maximum for the child/SBI subsection. This does not itself establish mandatory life without parole.':'The child-under-13 subsection has a special 40-year maximum under § 3123(d)(1).');
    note(r,'overrides',injury?'Child IDSI with SBI authorizes a maximum of life.':'Child IDSI under subsection (b) has a 40-year maximum.','18 Pa. Cons. Stat. § 3123(d)','3123');
  }

  // 3. Trafficking and involuntary servitude: the general engine handles § 9720.2 life.
  function trafficking(r,p,f) {
    if(formalReview(r,p)) return;
    additiveFine(r,p,5000,'18 Pa. Cons. Stat. § 3064(b)(1)','3064','Applies to each conviction under § 3011 or § 3012.');
    if(p.section==='3011'&&/^3011\(a\)\([12]\)$/.test(p.key)) {
      var selected=/minor being subjected to sexual servitude, course of conduct/i.test(p.desc), minor=selected?'yes':f.traffickingMinor, course=selected?'yes':f.traffickingCourse;
      if(!selected) {
        yesNo(r,'traffickingMinor','Did this offense subject a minor to sexual servitude?');
        if(minor!=='no') yesNo(r,'traffickingCourse','Was it part of a course of conduct subjecting minors to sexual servitude?');
      }
      if(f.traffickingLife!=='yes') {
        if(minor==='yes'&&course==='yes') maximum(r,f,'40 years','Both minor sexual servitude and the course-of-conduct condition in § 3011(b) apply. Section 9720.2 or a qualifying recidivist rule may supersede this ceiling.');
        else if(minor!=='no'&&course!=='no') maximum(r,f,'20 years; 40 if both minor/course conditions apply','The 40-year branch requires both conditions, not minor status alone. The separate § 9720.2 life rule remains available above.');
      }
      note(r,'overrides','Section 3011(b) sets a 40-year maximum only for subsection (a)(1)/(2) where a minor is subjected to sexual servitude as part of a course of conduct subjecting minors to sexual servitude.','18 Pa. Cons. Stat. § 3011(b)','3011');
    }
  }

  // 4. Patronizing a sexual-servitude victim: base range plus the separate § 3064 fine.
  function servitudePatron(r,p,f) {
    if(formalReview(r,p)) return;
    var minor=/minor victim|victim\s*<\s*18|^3013\(a\)\(3\)/i.test(p.desc+' '+p.key), a=f.servitudeMinor || (minor?'yes':''), n;
    if(!minor) yesNo(r,'servitudeMinor','Was the victim of sexual servitude under 18?');
    if(a!=='yes') n=repeat(r,p,f,'servitudeOffense');
    var low,high;
    if(a==='yes') {low=10000;high=50000;}
    else if(n==='third') {low=10000;high=50000;}
    else if(n==='second') {low=5000;high=25000;}
    else if(n==='first') {low=1000;high=ordinary(p)?ordinary(p)[1]:null;}
    if(low) fine(r,'Required at least '+money(low+5000)+' including the additional $5,000',high?'Ordinary combined cap: '+money(high+5000):'Applicable § 1101 cap plus $5,000','Section 3013(c) supplies the base range; § 3064(b)(1) adds $5,000 for each conviction. '+(a!=='yes'?'If the victim was a minor, the base range is $10,000–$50,000 instead.':''));
    else fine(r,'Required base fine, plus $5,000 for each conviction','First: § 1101 cap + $5,000; second: $30,000; third+/minor: $55,000','Base minimum: first $1,000; second $5,000; third or later $10,000; minor victim $10,000. Add the required $5,000 in every conviction branch.');
    note(r,'mandatory','Section 3013(c): first base fine $1,000 to the applicable § 1101 cap; second $5,000–$25,000; third or later $10,000–$50,000; minor victim $10,000–$50,000. A conviction also carries an additional $5,000 under § 3064(b)(1).','18 Pa. Cons. Stat. §§ 3013(c), 3064(b)(1)','3013','required fine');
    source(r,'18 Pa. Cons. Stat. § 3064(b)(1)','3064');
  }

  // 5. Arson: (a.1) alone supplies the injury-based 40-year branch; profit fines are separate.
  function arson(r,p,f) {
    if(formalReview(r,p)) return;
    var homicide=/^H[1-6]$/.test(p.ogs)||/murder-[12](?:st|nd) degree/i.test(p.desc);
    if(homicide) {
      var first=p.ogs==='H6'||/murder-1st/i.test(p.desc);
      maximum(r,f,first?'Life; death authorized for qualifying first-degree murder':'Life imprisonment',first?'The murder branch is subject to capital procedure, age and constitutional requirements.':'The statute prints a second-degree-murder life penalty. Lee requires the current-law culpability assessment; this is not an automatic LWOP conclusion.');
      r.mandatorySummary=first?'Life or qualifying death sentence':'Individual culpability assessment required';
      fine(r,'No fixed minimum in § 1101','Ordinary cap: $50,000','This selected arson line is a murder branch. The consideration-based fine below may change the amount.');
      note(r,'mandatory','Death-result arson is a murder branch. First-degree requires the specified purpose of causing death; the second-degree branch must be read with the current-law Lee caution.','18 Pa. Cons. Stat. § 3301(a)(2), (a.1)(2), (b)(1); Commonwealth v. Lee, 357 A.3d 356, 395–97 (Pa. 2026)','3301','current-law caution');
    } else if(/^3301\(a\.1\)/.test(p.key)) {
      var selected=/cause SBI to civilian|cause BI to firefighter/i.test(p.desc), a=f.arsonInjury || (selected?'yes':'');
      if(!selected) yesNo(r,'arsonInjury','Did bodily injury result to a firefighter/police officer/person fighting the fire, or serious bodily injury to a civilian?');
      if(a==='yes') maximum(r,f,'40 years','The aggravated-arson injury condition in § 3301(b)(2) applies. An attempt to cause injury is not the same as injury resulting.');
      else if(a!=='no') maximum(r,f,'20 years; 40 if the specified injury resulted','Only aggravated arson under (a.1) receives this injury-based 40-year ceiling.');
      note(r,'overrides','The 40-year maximum requires a subsection (a.1) conviction plus bodily injury to a responder/person fighting the fire, or serious bodily injury to a civilian. It is not a blanket maximum for every arson line.','18 Pa. Cons. Stat. § 3301(b)(2)','3301');
    }
    yesNo(r,'arsonConsideration','Was consideration paid or payable for the arson?');
    if(f.arsonConsideration==='yes') {
      fine(r,'Required: greater of twice consideration or the maximum lawful § 1101 fine','Greater of twice consideration or the maximum lawful § 1101 fine','Section 3308 provides this required fine formula in addition to imprisonment. It is not the ordinary cap plus twice consideration.');
      note(r,'mandatory','For arson committed for consideration, the required fine is greater of twice consideration and the maximum lawful § 1101 fine.','18 Pa. Cons. Stat. § 3308(a)','3308','required fine');
    } else if(f.arsonConsideration!=='no') {
      var cap=homicide?'$50,000':ordinary(p)?money(ordinary(p)[1]):'the applicable grade cap';
      fine(r,'A consideration-based mandatory fine may apply','Ordinary '+cap+'; profit rule can be higher','If consideration was paid or payable, § 3308 requires the greater of twice consideration and the maximum lawful § 1101 fine.');
      note(r,'overrides','The consideration-based arson fine is a separate statutory rule. The obsolete “arson murder” reference in § 3308 does not make it a drug-delivery-death fine.','18 Pa. Cons. Stat. § 3308(a) and official reference note','3308');
    }
  }

  // 6. Drug delivery resulting in death has a Title 18 40-year maximum.
  function deliveryDeath(r,p,f) {
    if(formalReview(r,p)) {maximum(r,f,'Special inchoate maximum requires review','The completed § 2506 offense has a 40-year maximum; applicability to this separate inchoate conviction was not established here.');return;}
    maximum(r,f,'40 years','Section 2506(b)(1) replaces the ordinary F-1 maximum. Its same-act under-13 third-degree-murder exception needs separate review.');
    note(r,'overrides','The completed offense has a 40-year maximum. Section 2506(b)(2) excepts a same-act third-degree-murder conviction where the victim is under 13.','18 Pa. Cons. Stat. § 2506(b)(1)–(2)','2506');
    note(r,'overrides','Assets subject to a pending forfeiture petition or an indicated intention to seek forfeiture cannot be subjected to a fine under § 2506(f); unsuccessful-forfeiture assets are treated differently.','18 Pa. Cons. Stat. § 2506(f)','2506');
  }

  // 7–8. Terrorism and ecoterrorism depend on the underlying offense's actual grade.
  function terror(r,p,f) {
    if(formalReview(r,p)) return;
    var eco=p.section==='3311', key=eco?'ecoUnderlyingGrade':'terrorUnderlyingGrade', g=f[key];
    var opts=['F-1','F-2','F-3','M-1','M-2'];if(eco)opts=opts.concat(['M-3','S']);
    question(r,key,eco?'What was the grade of the specified underlying property offense?':'What was the grade of the underlying violent offense?',opts.map(function(x){return {value:x,label:x==='S'?'Summary':x};}));
    var raised={'F-2':'F-1','F-3':'F-2','M-1':'F-3','M-2':'M-1','M-3':'M-2','S':'M-3'}, out=raised[g], c=gradeCaps[out];
    if(g==='F-1') {
      maximum(r,f,'40 years','The underlying offense, before the terrorism/ecoterrorism increase, is a felony of the first degree.');
      fine(r,'No fixed minimum identified for this provision','Ordinary cap: $100,000','This is a specific fine cap for the F-1-predicate branch, not an additional $100,000.');
    } else if(c) {
      maximum(r,f,c[0]+' '+(c[0]===1?'year':'years'),'The underlying '+g+' offense is raised to '+out+' under this statute; the ordinary cap for that resulting grade applies.');
      fine(r,'No fixed minimum identified for this provision','Ordinary cap: '+money(c[1]),'This uses the resulting '+out+' classification, not the underlying grade.');
    } else {
      maximum(r,f,'F-1 predicate: 40 years; lower grades: one degree higher','Choose the grade of the underlying offense to resolve the statutory maximum. The OGS +2 rule does not resolve the statutory grade.');
      fine(r,'No fixed minimum identified for this provision','F-1 predicate: $100,000; otherwise the resulting grade cap','The underlying grade controls. Ecoterrorism restitution is a separate obligation, not part of this fine.');
    }
    note(r,'overrides',eco?'A summary predicate becomes M-3; other qualifying lower grades rise one degree; an F-1 predicate has a 40-year maximum and up to $100,000 fine.':'A qualifying underlying violent offense of a lower grade rises one degree; an F-1 predicate has a 40-year maximum and up to $100,000 fine.','18 Pa. Cons. Stat. § '+p.section+(eco?'(b)(1)–(3)':'(b)(1)–(2)'),p.section);
  }

  // 9. Agricultural trespass fine terms do not carry over to biosecurity trespass.
  function agricultural(r,p,f) {
    if(!/^3503\(b\.2\)\(1\)\((?:i|ii)\)$/.test(p.key)||formalReview(r,p)) return;
    var ordered=/\(ii\)$/.test(p.key);
    fine(r,ordered?'Statutory fine range begins at $500':'Statutory fine range begins at $250',ordered?'$5,000':'Ordinary cap: $2,500','This subsection says the offense is punishable by the stated fine and imprisonment. These terms do not apply to the different agricultural-biosecurity subsection (b.3).');
    maximum(r,f,ordered?'2 years':'1 year','The agricultural-trespass subsection supplies this prison limit.');
    note(r,'overrides',ordered?'Agricultural trespass defying a personally communicated order is M-2, punishable by up to two years and a fine of $500–$5,000.':'Agricultural trespass on posted/enclosed land is M-3, punishable by up to one year and a fine of at least $250.','18 Pa. Cons. Stat. § 3503(b.2)(2)','3503');
  }

  // 10. Motor-fuel retail theft fine is optional and additional, not an automatic floor.
  function fuel(r,p,f) {
    if(formalReview(r,p)) return;
    yesNo(r,'retailMotorFuel','Was the merchandise motor fuel?');
    if(f.retailMotorFuel==='no') return;
    var n=f.retailMotorFuel==='yes'?repeat(r,p,f,'fuelOffense','Which motor-fuel retail-theft offense number applies?'):null;
    var extra=n==='first'?'$100–$250':n==='second'?'$250–$500':n==='third'?'at least $500, or a 30-day driving suspension':'first $100–$250; second $250–$500; third or later at least $500, or a 30-day driving suspension';
    fine(r,'No automatic mandatory motor-fuel fine','Base '+ordinaryFine(p)+'; optional motor-fuel addition','The court may impose an additional motor-fuel sanction: '+extra+'. The third-or-later paragraph supplies no separate numeric ceiling.');
    note(r,'overrides','For retail theft of motor fuel, § 3929(b)(1.1) permits an additional sanction: '+extra+'. Its introductory “may” does not establish an automatic mandatory fine.','18 Pa. Cons. Stat. § 3929(b)(1.1)','3929');
  }

  // 11. Trademark counterfeiting uses a retail-value ceiling, not merely offender gain.
  function counterfeit(r,p,f) {
    if(formalReview(r,p)) return;
    fine(r,'A fine is required; no positive dollar floor stated','Greater of '+ordinaryFine(p)+' and 3 × statutory retail value','Section 4119(e) uses the greater existing-law/three-times-retail-value ceiling. Retail value has a specific statutory definition and aggregation rule.');
    note(r,'mandatory','A fine must be imposed under § 4119(e); the statute provides a greater-of ceiling but no positive numerical floor.','18 Pa. Cons. Stat. § 4119(d)–(e), (i)','4119','required fine');
  }

  // 12. The proceeds fine is an alternative to imprisonment, not mandatory in every disposition.
  function proceeds(r,p,f) {
    if(formalReview(r,p)) return;
    maximum(r,f,'20 years','Section 5111(b) provides imprisonment up to 20 years, its fine alternative, or both.');
    fine(r,'No fine required if imprisonment alone is imposed','If imposed: greater of $100,000 and 2 × transaction property value','The statute states this fine formula, or imprisonment up to 20 years, or both. The separate civil penalty is not included.');
    note(r,'overrides','The criminal fine alternative is greater of $100,000 and twice transaction property value. Do not treat the separate civil penalty as part of the criminal fine.','18 Pa. Cons. Stat. § 5111(b)–(d)','5111');
  }

  // 13. Stored communications has special fines and ungraded imprisonment terms.
  function communications(r,p,f) {
    if(formalReview(r,p)) return;
    var listedGain=/for gain/i.test(p.desc), a=f.communicationsPurpose || (listedGain?'yes':'');
    if(!listedGain) yesNo(r,'communicationsPurpose','Was the purpose commercial advantage, malicious destruction/damage, or private commercial gain?');
    if(a==='no') {
      maximum(r,f,'6 months','The other-purpose branch of § 5741(b)(2) applies.');
      fine(r,'No fixed minimum identified','Cap: $5,000','This is the other-purpose branch of § 5741(b)(2).');
    } else if(a==='yes') {
      var n=repeat(r,p,f,'communicationsOffense','Was this the first stored-communications offense?');
      maximum(r,f,n==='first'?'1 year':n==='second'||n==='third'||n==='later'?'2 years':'First: 1 year; subsequent: 2 years','Section 5741(b)(1) supplies special prison terms for the qualifying-purpose branch.');
      fine(r,'No fixed minimum identified','Cap: $250,000','The qualifying-purpose branch permits this special fine, imprisonment, or both.');
    } else {
      maximum(r,f,'Qualifying purpose: 1–2 years; otherwise 6 months','The purpose and offense sequence control the statutory branch.');
      fine(r,'No fixed minimum identified','Qualifying purpose: $250,000; otherwise $5,000','The purpose controls the special fine ceiling.');
    }
    note(r,'overrides','Commercial advantage, malicious destruction/damage or private commercial gain: fine up to $250,000 and prison up to one year first offense, two years subsequent. Other cases: fine up to $5,000 and prison up to six months. The statute permits fine, imprisonment or both.','18 Pa. Cons. Stat. § 5741(b)','5741');
  }

  // 14. Chop-shop and VIN crimes have fines above the ordinary grade ceilings.
  function vehicles(r,p,f) {
    if(formalReview(r,p)) return;
    var chop=p.section==='7702';
    maximum(r,f,chop?'10 years':'7 years','The offense statute supplies this maximum, consistent with its F-2/F-3 classification.');
    fine(r,'No fixed minimum identified',chop?'Cap: $100,000':'Cap: $50,000','This special fine ceiling replaces the ordinary grade-based amount; it is not an additional fine.');
    note(r,'overrides',chop?'Chop-shop offenses carry a maximum of ten years or a fine up to $100,000, or both.':'The VIN offense carries a maximum of seven years or a fine up to $50,000, or both.','18 Pa. Cons. Stat. § '+p.section,p.section);
  }

  // 15. Furnishing alcohol to minors has an express mandatory fine floor.
  function alcohol(r,p,f) {
    if(formalReview(r,p)) return;
    var n=repeat(r,p,f,'alcoholMinorOffense','Was this the first furnishing-alcohol-to-a-minor violation?'), low=n==='first'?1000:n==='second'||n==='third'||n==='later'?2500:null;
    fine(r,low?'Required minimum: '+money(low):'First: at least $1,000; subsequent: at least $2,500','Ordinary cap: $2,500','Section 6310.1(c) forbids a lesser or suspended minimum, subject to the maximum lawful sentence. An independently authorized higher fine may alter the ordinary cap.');
    note(r,'mandatory','Furnishing alcohol to minors carries a required fine of at least $1,000 first violation and at least $2,500 subsequent violation, subject to the maximum lawful sentence.','18 Pa. Cons. Stat. § 6310.1(c)','6310.1','required fine');
  }

  // 16. Adult false-ID manufacture/sale fine, not the separate juvenile adjudication amount.
  function falseID(r,p,f) {
    if(formalReview(r,p)) return;
    var n=repeat(r,p,f,'falseIDOffense','Was this the first false-ID manufacture/sale violation?'), low=n==='first'?1000:n==='second'||n==='third'||n==='later'?2500:null;
    fine(r,low?'Required minimum: '+money(low):'First: at least $1,000; subsequent: at least $2,500','Ordinary cap: $5,000','This is the adult-conviction rule in § 6310.2(b). Juvenile adjudication fines in (c) are separate.');
    note(r,'mandatory','For an adult conviction, the required fine floor is $1,000 first violation and $2,500 subsequent violation, with no lesser/suspended minimum and subject to the lawful maximum.','18 Pa. Cons. Stat. § 6310.2(b)','6310.2','required fine');
  }

  // 17. Representing age / inducing purchases: do not apply to different underage-drinking offenses.
  function minorAge(r,p,f) {
    if(formalReview(r,p)) return;
    fine(r,'Required minimum: $300',ordinaryFine(p),'This specific $300 minimum applies to § '+p.section+'; it is not a rule for every offense involving a minor and alcohol.');
    note(r,'mandatory','The selected statute requires a fine of at least $300, subject to the maximum lawful sentence.','18 Pa. Cons. Stat. § '+p.section+'(b)',p.section,'required fine');
  }

  // 18. Former prostitution branches expressly named in § 3064. No silent new-section migration.
  function formerProstitution(r,p,f) {
    var promoting=/^5902\(b(?:\.1)?\)/.test(p.key), patron=/^5902\(e\)/.test(p.key);
    if(!promoting&&!patron) return;
    if(formalReview(r,p)) return;
    question(r,'prostitutionLawDate','Was the offense committed before September 18, 2026?',[{value:'before',label:'Before September 18, 2026'},{value:'after',label:'On or after September 18, 2026'}]);
    if(f.prostitutionLawDate==='after') {
      fine(r,'Confirm the current charge before using a former-section fine','Former § 5902 branch needs current-section review','Act 41 added §§ 3027–3028. Section 3064 still names old § 5902 subsections; this tool does not silently substitute them.');
    } else {
      var amount=5000;
      if(patron) {
        yesNo(r,'formerPatronMinor','Did the person know, or should the person have known, that the victim was under 18?');
        amount=f.formerPatronMinor==='yes'?5000:2500;
      }
      additiveFine(r,p,amount,'18 Pa. Cons. Stat. § 3064(b)(1)–(3)','3064','For the former § 5902 subsection expressly named in the statute, subject to the offense-date/version question.'+(patron&&f.formerPatronMinor!=='yes'&&f.formerPatronMinor!=='no'?' The additional fine rises to $5,000 if the known/should-have-known minor condition applies.':''));
    }
    note(r,'overrides','Act 41 added current promoting/patronizing provisions effective September 18, 2026. Current § 3064 still expressly names former § 5902(b)/(b.1)/(e); migration of the cross-references needs legal review.','18 Pa. Cons. Stat. §§ 3027–3028, 3064(b); Act of July 20, 2026, P.L. 492, No. 41','3028','effective-date review');
  }

  // 19. New patronizing-prostitution section has its own express fine brackets.
  function patronProstitution(r,p,f) {
    if(formalReview(r,p)) return;
    var minor=/minor victim/i.test(p.desc), a=f.prostitutionMinor || (minor?'yes':''), n;
    if(!minor) yesNo(r,'prostitutionMinor','Was the person a minor victim of sexual servitude?');
    if(a!=='yes') n=repeat(r,p,f,'prostitutionOffense','Which patronizing-prostitution offense number applies?');
    var low=a==='yes'||n==='third'?10000:n==='second'?5000:n==='first'?2500:null;
    var high=a==='yes'||n==='third'?50000:n==='second'?25000:n==='first'&&ordinary(p)?ordinary(p)[1]:null;
    fine(r,low?'Required minimum: '+money(low):'First: $2,500; second: $5,000; third+/minor: $10,000',high?'Cap under this branch: '+money(high):'First: applicable § 1101 cap; second: $25,000; third+/minor: $50,000','Section 3028 took effect September 18, 2026. A minor victim of sexual servitude takes the $10,000–$50,000 branch. Section 3064’s old § 5902 cross-references are not automatically added to this new section.');
    note(r,'mandatory','Current § 3028(c) requires a fine after a judicial disposition other than acquittal/dismissal: first $2,500 to the applicable § 1101 cap; second $5,000–$25,000; third or later $10,000–$50,000; minor victim of sexual servitude $10,000–$50,000.','18 Pa. Cons. Stat. § 3028(c)','3028','required fine');
    note(r,'overrides','The new section became effective September 18, 2026. Earlier conduct and former § 5902 charges require the applicable earlier statutory text.','Act of July 20, 2026, P.L. 492, No. 41 (60-day effective date)','3028','effective-date review');
  }

  // 20. Firearm grade conditions: ammunition availability does not select the statutory grade.
  function prohibitedFirearm(r,p,f) {
    if(formalReview(r,p)) return;
    note(r,'overrides','For the qualifying felony prohibition, § 6105(a.1)(1) ordinarily makes the offense F-2. Paragraph (1.1)(i) makes it F-1 if there was a prior § 6105(a) conviction at commission, or physical possession/control/within reach. Loaded/ammunition availability affects the listing’s OGS distinctions; it does not replace these statutory grading conditions. Other § 6105 branches have different grades.','18 Pa. Cons. Stat. § 6105(a.1)(1)–(1.1)','6105');
  }

  var records = [
    {id:'rape',sections:['3121'],run:rape},
    {id:'idsi',sections:['3123'],run:idsi},
    {id:'trafficking',sections:['3011','3012'],run:trafficking},
    {id:'servitude-patronage',sections:['3013'],run:servitudePatron},
    {id:'arson',sections:['3301'],run:arson},
    {id:'delivery-death',sections:['2506'],run:deliveryDeath},
    {id:'terrorism',sections:['2717'],run:terror},
    {id:'ecoterrorism',sections:['3311'],run:terror},
    {id:'agricultural-trespass',sections:['3503'],run:agricultural},
    {id:'retail-motor-fuel',sections:['3929'],run:fuel},
    {id:'trademark',sections:['4119'],run:counterfeit},
    {id:'unlawful-proceeds',sections:['5111'],run:proceeds},
    {id:'stored-communications',sections:['5741'],run:communications},
    {id:'chop-shop-vin',sections:['7702','7703','7704'],run:vehicles},
    {id:'alcohol-minors',sections:['6310.1'],run:alcohol},
    {id:'false-id',sections:['6310.2'],run:falseID},
    {id:'minor-age-inducement',sections:['6309','6310'],run:minorAge},
    {id:'former-prostitution',sections:['5902'],run:formerProstitution},
    {id:'new-prostitution-patronage',sections:['3028'],run:patronProstitution},
    {id:'prohibited-firearm',sections:['6105'],run:prohibitedFirearm}
  ];
  function analyze(row, facts) {
    var p=identify(row||{});if(p.title!=='18')return null;
    var selected=records.filter(function(record){return record.sections.indexOf(p.section)!==-1;});if(!selected.length)return null;
    var r=result(), f=facts||{};selected.forEach(function(record){record.run(r,p,f);});
    if(!r.maximum&&!r.fine&&!r.mandatory.length&&!r.overrides.length&&!r.sources.length&&!r.questions.length)return null;
    return r;
  }
  return {analyze:analyze,recordIds:records.map(function(record){return record.id;})};
}));

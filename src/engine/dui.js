/* DUI statutory penalty adapter. Pure; no storage, DOM, network or PRS inference.
 * Primary sources: 75 Pa.C.S. §§3803,3804,3806; Acts58/2025 and36/2026;
 * 18 Pa.C.S. §§1101,1103,1104 for verified-grade fallback limits.
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SGDUIPenalties=factory();
}(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var URL={dui:'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/75/00.038..HTM',grade:'https://www.palegis.us/statutes/consolidated/view-statute?91=&chpt=038.&div=00.&iFrame=true&sctn=003.&subsctn=000.&ttl=75&txtType=HTM',prior:'https://www.palegis.us/WU01/LI/LI/CT/HTM/75/00.038.006.000..HTM',crimes:'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/18/00.011..HTM',act58:'https://www.palegis.us/WU01/LI/LI/US/HTM/2025/0/0058..HTM',act36:'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/2026/0/0036..HTM'};
  var B={
    A1:{minimum:'No mandatory imprisonment under this paragraph; 6 months of probation is required',fine:[300,300],p:'(a)(1)'},
    A2:{minimum:'At least 5 days of imprisonment',fine:[300,2500],p:'(a)(2)'},
    A3:{minimum:'At least 10 days of imprisonment',fine:[500,5000],p:'(a)(3)'},
    B1:{minimum:'At least 48 consecutive hours of imprisonment',fine:[500,5000],p:'(b)(1)'},
    B2:{minimum:'At least 30 days of imprisonment',fine:[750,5000],p:'(b)(2)'},
    B3:{minimum:'At least 90 days of imprisonment',fine:[1500,10000],p:'(b)(3)'},
    B4:{minimum:'At least 1 calendar year of imprisonment',fine:[1500,10000],p:'(b)(4)'},
    C1:{minimum:'At least 72 consecutive hours of imprisonment',fine:[1000,5000],p:'(c)(1)'},
    C2:{minimum:'At least 90 days of imprisonment',fine:[1500,null],p:'(c)(2)'},
    C3:{minimum:'At least 1 calendar year of imprisonment',fine:[2500,null],p:'(c)(3)'}
  };
  function money(n){return '$'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');}
  function rule(text,cite,url,status){return {text:text,cite:cite,url:url||URL.dui,status:status||'statutory'};}
  function source(cite,url){return {cite:cite,url:url||URL.dui};}
  function question(key,label,values){return {key:key,label:label,options:[{value:'',label:'Not sure / not answered'}].concat(values.map(function(x){return {value:x[0],label:x[1]};}))};}
  function yes(v){return v===true||v==='yes';}
  function knownNo(v){return v===false||v==='no';}
  function eraFromDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return '';return value<'2025-12-22'?'before58':value<'2026-07-20'?'interim':'current';}
  function normalizedGrade(e,row){return String(e.cls||e.grade||row.grade||'').toUpperCase().replace(/\^\d+/g,'').replace(/\s+/g,'').replace(/^([FM])([123])$/,'$1-$2');}
  function inference(e){
    var d=String(e.desc||''),c=String(e.cite||''),h=/3802\(h\)/i.test(c),match=d.match(/\((\d+)(?:st|nd|rd|th)(?:\/subsq)?\s+off(?:ense)?\)/i),minor=d.match(/(\d+)(?:st|nd|rd|th)(?:\/subsq)?\s+violation involving minor occupant/i);
    var tier='';
    if(h){if(/refused testing/i.test(d)||/\([cd]\)/i.test(d))tier='C';else if(/accident|damage to a vehicle|\([bef]\)/i.test(d))tier='B';else if(/general impairment|\(a\)\([12]\)/i.test(d))tier='A';}
    else if(/3802\([cd]\)/i.test(c)||/refused testing/i.test(d))tier='C';
    else if(/3802\([bef]\)/i.test(c)||/accident|damage to vehicle|damage to a vehicle/i.test(d))tier='B';
    else if(/3802\(a\)/i.test(c))tier='A';
    return {tier:tier,ordinal:match?+match[1]:null,h:h,refusal:/refused testing/i.test(d),minorOrdinal:minor?+minor[1]:null,prior3735:/prior conviction 75-3735/i.test(d)};
  }
  function branch(tier,n){if(!tier||!n)return null;return tier==='A'?'A'+Math.min(n,3):tier==='B'?'B'+Math.min(n,4):'C'+Math.min(n,3);}
  function gradeCap(g){return {'M':{text:'6 calendar months',months:6},'M-1':{text:'5 calendar years',months:60},'M-2':{text:'2 calendar years',months:24},'M-3':{text:'1 calendar year',months:12},'F-3':{text:'7 calendar years',months:84},'F-2':{text:'10 calendar years',months:120},'F-1':{text:'20 calendar years',months:240}}[g]||null;}
  function fineCap(g){return {'M-1':10000,'M-2':5000,'M-3':2500,'F-3':15000,'F-2':25000,'F-1':25000}[g]||null;}
  function analyze(row,facts){
    row=row||{};facts=facts||{};var e=row.entry||row,cite=String(e.cite||'');
    if(!/^75\s+Pa\.C\.S\.\s*§\s*3802(?:\(|\s|$)/i.test(cite))return null;
    var inf=inference(e),tier=inf.tier,n=inf.ordinal,g=normalizedGrade(e,row),questions=[],mandatory=[],overrides=[],sources=[source('75 Pa.C.S. §§ 3803–3804'),source('75 Pa.C.S. § 3806',URL.prior)];
    var dateEra=eraFromDate(row.offenseDate||facts.duiOffenseDate),era=dateEra||facts.duiEra||'',conditional=[],route=facts.duiHRoute||'';
    var maximum={text:'Depends on the controlling DUI grade',note:'The offense’s statutory prior count is separate from the prior record score.'},fine={minimum:null,maximum:null,note:'Fines only; costs, assessments and restitution are separate.'};
    if(!tier){questions.push(question('duiTier','Which statutory DUI penalty tier applies?',[['A','General impairment — § 3804(a)'],['B','High-rate / minor-driver / commercial / qualifying accident — § 3804(b)'],['C','Highest-rate / drugs / qualifying refusal — § 3804(c)']]));tier=/^[ABC]$/.test(facts.duiTier||'')?facts.duiTier:'';}
    if(!inf.h&&!n){questions.push(question('duiOffenseNumber','What DUI offense number applies under § 3806?',[['1','First'],['2','Second'],['3','Third'],['4','Fourth or later']]));if(/^[1-4]$/.test(String(facts.duiOffenseNumber||'')))n=+facts.duiOffenseNumber;}
    if(inf.refusal){
      questions.push(question('duiRefusalTier','Does the refusal meet § 3804(c): breath under § 1547, or blood testing under a valid search warrant?',[['yes','Yes — highest-tier penalty branch'],['no','No — use the other underlying tier'],['other','The legal basis or penalty tier needs review']]));
      if(knownNo(facts.duiRefusalTier)){
        var clearlyHigh=/3802\([bef]\)/i.test(cite)||/accident|damage to (?:a )?vehicle|property damage/i.test(String(e.desc||''));
        if(clearlyHigh)tier='B';
        else{questions.push(question('duiOtherTier','If the highest-tier refusal rule does not apply, which underlying tier governs?',[['A','General impairment — no qualifying accident'],['B','Qualifying accident / high-rate / minor-driver / commercial tier']]));tier=/^[AB]$/.test(facts.duiOtherTier||'')?facts.duiOtherTier:'';}
      }
      else if(!yes(facts.duiRefusalTier))conditional.push('Highest-tier figures assume the refusal circumstances specified in § 3804(c); the grading clauses use different wording.');
    }
    if(inf.h){
      questions.push(question('duiHRoute','Which post-diversion penalty category applies?',[['first','First § 3802(h)(1) violation'],['later2','Second offense following a § 3802(h)(1) conviction'],['later3','Third or later offense following a § 3802(h)(1) conviction']]));
      if(!dateEra)questions.push(question('duiEra','When did this post-diversion DUI occur?',[['before58','Before December 22, 2025'],['interim','December 22, 2025–July 19, 2026'],['current','July 20, 2026 or later']]));
      if(era==='before58')return {maximum:{text:'Section 3802(h)(1) was not yet enacted',note:'Choose the applicable earlier offense; this later statute is not applied backward.'},fine:{minimum:null,maximum:null,note:'No penalty is assigned to a pre-enactment § 3802(h)(1) charge.'},mandatory:[rule('Section 3802(h)(1) took effect December 22, 2025.','Act 58 of 2025 §§ 3, 10',URL.act58,'not-applicable')],overrides:[],sources:sources.concat([source('Act 58 of 2025 §§ 3–6, 10',URL.act58)]),questions:questions,coverage:'The selected post-diversion statute does not apply to this offense date.',mandatorySummary:'Not applicable before enactment'};
      n=route==='later3'?4:route==='later2'?3:2;
      if(route==='later2'||route==='later3')conditional.push('The later post-diversion penalty category is selected; the controlling grade must be resolved separately from the first-(h) listing grade.');
      if(!route)conditional.push('The displayed ceiling and base figures are the first post-diversion branch; later offenses after a prior § 3802(h)(1) conviction use the additional branches below.');
      if(era==='interim'||!era)conditional.push('For December 22, 2025–July 19, 2026, confirm the historical underlying-tier rule; the explicit tier qualification was added July 20, 2026.');
      if(inf.refusal&&(era==='interim'||!era))maximum={text:era==='interim'?'6 calendar months if the interim ungraded branch governs':'6 months under the interim branch; 5 years under the current M1 branch',note:'Act 36 added refusal-underlying § 3802(a)(1) to § 3803(c)(2) effective July 20, 2026. Confirm the historical branch before relying on its ceiling.'};
      sources.push(source('Act 58 of 2025 §§ 3–6, 10',URL.act58),source('Act 36 of 2026 §§ 8, 12(2)',URL.act36));
    }else if(n&&(n===2||n===3)){
      questions.push(question('duiPriorH','Does a qualifying prior § 3802(h)(1) conviction trigger a special post-diversion rule for this charge?',[['no','No'],['yes','Yes'],['unresolved','Not determined']]));
      if(yes(facts.duiPriorH)){
        if(!dateEra)questions.push(question('duiEra','When did this DUI occur?',[['before58','Before December 22, 2025'],['interim','December 22, 2025–July 19, 2026'],['current','July 20, 2026 or later']]));
        if(era==='before58')conditional.push('A later-enacted prior-(h) escalation is not automatically applied to this earlier offense.');
        else{n=Math.max(3,n+1);conditional.push('The special prior-(h) category is being used; its statutory count and controlling grade must match the current offense.');}
      }else if(!knownNo(facts.duiPriorH))conditional.push('The ordinary numbered-offense branch is shown; a qualifying prior § 3802(h)(1) conviction can change these penalties.');
    }
    var id=branch(tier,n),b=id?B[id]:null,cap=gradeCap(g),effectiveGrade=g;
    if(yes(facts.duiPriorH)&&era!=='before58'&&!inf.h&&inf.ordinal===2){effectiveGrade=tier==='A'?'M-2':tier==='B'?'M-1':'F-3';cap=gradeCap(effectiveGrade);}
    if(yes(facts.duiPriorH)&&era!=='before58'&&!inf.h&&inf.ordinal===3&&tier==='C'){effectiveGrade='F-2';cap=gradeCap(effectiveGrade);}
    if(cap&&!(inf.h&&inf.refusal&&(era==='interim'||!era))){maximum={text:cap.text,valueMonths:cap.months,note:'Based on the selected '+g+' listing and applicable DUI grading branch; special grading facts can change the ceiling.'};if(g==='M')maximum.note='Six months applies to the specific ungraded DUI branches in § 3803, not a generic ungraded-misdemeanor default.';}
    if(inf.h&&cap&&(!route||route!=='first')&&!(inf.refusal&&(era==='interim'||!era))){maximum.text=cap.text+' under the selected post-diversion branch';maximum.note+=' This is conditional: later post-diversion offenses or additional prior-count grading may require a different controlling branch.';}
    if(!inf.h&&tier==='B'&&inf.ordinal===1&&g==='M')maximum={text:'6 months if the selected ungraded DUI branch governs',note:'The Commission lists this line as M. Current § 3803(b)(1) literally says one prior; the controlling ceiling for a zero-prior high-tier charge needs separate legal confirmation.'};
    if(yes(facts.duiPriorH)&&inf.ordinal===3&&tier==='B')maximum={text:'5 or 7 years, depending on the controlling grading clause',note:'The special prior-(h) § 3803(a)(4) clause and § 3803(b)(3) overlap. Do not choose a ceiling by last-match priority.'};
    if(yes(facts.duiPriorH)&&!era&&!inf.h&&cap){var ordinaryCap=gradeCap(g);maximum.text+=' if the Act 58 prior-(h) rule governs'+(ordinaryCap&&ordinaryCap.months!==cap.months?'; otherwise the selected line uses '+ordinaryCap.text:'');maximum.note+=' The offense-date era is unanswered; later-enacted escalation is not treated as governing an earlier offense.';}
    if(cap)sources.push(source(g.charAt(0)==='F'?'18 Pa.C.S. § 1103':'18 Pa.C.S. § 1104',URL.crimes));
    sources.push(source('75 Pa.C.S. § 3803',URL.grade));
    if(b){
      var fc=b.fine[1]===null?fineCap(effectiveGrade):b.fine[1];
      fine.minimum=money(b.fine[0]);fine.maximum=fc===null?'Depends on the controlling grade':money(fc);
      fine.note+=(b.fine[1]===null?' Section 3804 gives a fine minimum here; the stated maximum uses the '+effectiveGrade+' fallback in 18 Pa.C.S. § 1101, subject to a specific or pecuniary-gain override.':' The stated fine range is printed in § 3804'+b.p+'.');
      mandatory.push(rule(b.minimum+'.','75 Pa.C.S. § 3804'+b.p,URL.dui,conditional.length?'conditional':'statutory'));
      if(b.fine[1]===null)sources.push(source('18 Pa.C.S. § 1101(2)–(6), (8)–(9)',URL.crimes));
    }else{
      mandatory.push(rule('General: first offense requires 6 months probation; second requires at least 5 days; third or later at least 10 days. High tier: 48 consecutive hours, 30 days, 90 days, then 1 year. Highest tier: 72 consecutive hours, 90 days, then 1 year. Select the statutory tier and offense number to show its fine.','75 Pa.C.S. § 3804(a)–(c)',URL.dui,'conditional'));
    }
    if(inf.h&&!route&&tier){
      var later=B[branch(tier,3)],last=B[branch(tier,4)];
      mandatory.push(rule('If this is the second offense following a § 3802(h)(1) conviction: '+later.minimum.toLowerCase()+', fine at least '+money(later.fine[0])+(later.fine[1]!==null?' and no more than '+money(later.fine[1]):'; maximum depends on the controlling grade')+'.','75 Pa.C.S. § 3804'+later.p,URL.dui,'conditional'));
      if(last!==later)mandatory.push(rule('If it is the third or later offense following that conviction: '+last.minimum.toLowerCase()+', fine '+money(last.fine[0])+'–'+money(last.fine[1])+'.','75 Pa.C.S. § 3804'+last.p,URL.dui,'conditional'));
    }
    if(inf.minorOrdinal){
      var mn=inf.minorOrdinal;
      var text=mn===1?'Additional minor-occupant penalty: fine of at least $1,000 and 100 hours of community service.':mn===2?'Additional minor-occupant penalty: fine of at least $2,500 and imprisonment of 1–6 calendar months.':'Additional minor-occupant penalty: imprisonment of 6 calendar months–2 calendar years; this paragraph supplies no additional fine amount.';
      mandatory.push(rule(text,'75 Pa.C.S. § 3804(c.1)('+Math.min(mn,3)+')',URL.dui,'additional'));
      if(mn<=2){var additional=mn===1?1000:2500;if(fine.minimum)fine.minimum+=' base + at least '+money(additional)+' additional';if(fine.maximum)fine.maximum+=' base; additional fine ceiling needs review';}
      fine.note+=' The minor-occupant paragraph imposes additional sanctions shown below; they are not silently combined with this base fine.';
      overrides.push(rule('The selected line identifies the '+(mn===1?'first':mn===2?'second':'third or later')+' minor-occupant violation separately from the overall DUI offense number. Review § 3803(b)(5) with the other grading clauses; no automatic priority is assigned.','75 Pa.C.S. §§ 3803(b)(5), 3804(c.1)',URL.dui));
    }
    if(!inf.h&&inf.ordinal&&inf.ordinal>=3||yes(facts.duiPriorH)&&era!=='before58')overrides.push(rule('This statutory category requires consecutive service to other sentences being served or then imposed, except where merger is required by law.','75 Pa.C.S. § 3804(c.2)',URL.dui));
    else overrides.push(rule('Compulsory consecutive service applies with two or more qualifying priors, or the applicable prior-§ 3802(h)(1) route; merger remains a separate question.','75 Pa.C.S. § 3804(c.2)',URL.dui,'conditional'));
    overrides.push(rule('If the statutory additional-treatment finding is made, the maximum imposed must equal the statutorily available maximum.','75 Pa.C.S. § 3804(d)',URL.dui,'conditional'));
    if(tier==='C'&&inf.ordinal&&inf.ordinal>=5)overrides.push(rule('Section 3804(c.3) directs a guideline enhancement for the specified four-or-more-prior category. The selected listing and lookup handle guideline scoring; no extra OGS is added here.','75 Pa.C.S. § 3804(c.3)',URL.dui));
    overrides.push(rule('DUI penalties do not yield to a lower guideline recommendation. These figures do not decide eligibility for restrictive DUI probation or other treatment alternatives.','75 Pa.C.S. § 3804(g); 42 Pa.C.S. § 9763(c)',URL.dui));
    if(inf.prior3735)overrides.push(rule('The selected line includes a prior homicide-by-vehicle-while-DUI conviction, a special grading fact that is separate from the numbered DUI offense.','75 Pa.C.S. § 3803(a)(3)',URL.grade));
    if(conditional.length)overrides.unshift(rule(conditional.join(' '),'75 Pa.C.S. §§ 3803–3804',URL.dui,'conditional'));
    var summary=b?b.minimum:'Choose the tier and statutory offense number';
    if(inf.minorOrdinal)summary+='; additional minor-occupant sanction below';
    if(conditional.length)summary+=' — conditional on the branch facts below';
    return {maximum:maximum,fine:fine,mandatory:mandatory,overrides:overrides,sources:sources,questions:questions,coverage:'DUI statutory penalties from the selected offense description; PRS is not used to count DUI priors. '+(conditional.length?'Open answers leave the affected branch conditional. ':'')+'Calendar units are retained. Fines exclude costs and restitution.',mandatorySummary:summary,branch:id,inferred:{tier:tier,offenseNumber:inf.ordinal,minorOccupantViolation:inf.minorOrdinal,postDiversion:inf.h}};
  }
  return {analyze:analyze};
}));

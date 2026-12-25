/* Current Drug Act penalty references, not guideline sentence predictions.
 * Pure UMD: no storage, requests, DOM or mutation of the Commission's data.
 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.SGDrugPenalties=factory();}(typeof self!=='undefined'?self:this,function(){
 'use strict';
 var ACT='https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1972/0/0064..HTM';
 var C11='https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/18/00.011..HTM';
 var COUSINS='https://www.pacourts.us/assets/opinions/Supreme/out/J-9-2019mo%20-%2010406695768862477.pdf';
 var FINNEGAN='https://www.pacourts.us/assets/opinions/Superior/out/Opinion%20%20Affirmed%20%2010386615249536295.pdf?cb=1';
 var HOKE='https://law.justia.com/cases/pennsylvania/supreme-court/2009/j-167-2008mo.html';
 function source(cite,url){return{cite:cite,url:url||ACT};}
 function money(n){return '$'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');}
 function yesNo(value,fallback){if(value===true||value==='yes')return'yes';if(value===false||value==='no')return'no';return fallback||'unknown';}
 function has(list,n){return list.indexOf(n)>=0;}
 function analyze(row,facts){
  row=row||{};facts=facts||{};var e=row.entry||row, key=String(e.key||e.cite||'').replace(/\s+/g,'');
  if(String(e.title||'')!=='35'&&!/^35\s+/.test(String(e.cite||'')))return null;
  var m=key.match(/780-113(?:\.(\d+))?\((a|b)\)\((\d+)\)(?:\((i|ii|iii)\))?/i);
  if(!m)return null;
  var decimal=m[1]||'',part=m[2].toLowerCase(),clause=+m[3],sub=(m[4]||'').toLowerCase(),desc=String(e.desc||''),parent=String((e.parent&&e.parent.desc)||e.parentDescription||row.parentDescription||''),full=(parent+' '+desc).toLowerCase();
  var result={maximum:{text:'Requires the specific penalty provision',note:''},fine:{minimum:'No fixed minimum in this provision',maximum:'Requires the specific penalty provision',note:''},mandatory:[],overrides:[],sources:[],questions:[],coverage:'drug-act-specific',mandatorySummary:'The identified penalty provision states a maximum, not a fixed minimum confinement term. Other mandatory laws may require separate review.'};
  var base=null,marijuanaUnknown=false,prisonFactor=1,fineFactor=1,extraMaximum='',inchoate=!!(row.adjustments&&row.adjustments.inchoate),choice;
  function cite(c,u){if(!result.sources.some(function(s){return s.cite===c;}))result.sources.push(source(c,u));}
  function note(text,c,u){result.overrides.push({text:text,cite:c,url:u||ACT});cite(c,u);}
  function question(k,label,opts){if(result.questions.some(function(q){return q.key===k;}))return;result.questions.push({key:k,label:label,options:opts||[{value:'unknown',label:'Not known'},{value:'no',label:'No'},{value:'yes',label:'Yes'}]});}
  function set(years,fine,section,assets,andFine){base={years:years,fine:fine,section:section,assets:!!assets,andFine:!!andFine};cite(section);}
  function priorFromDescription(){return /2nd|subsq|subsequent/.test(full)?'yes':/1st|first/.test(full)?'no':'unknown';}
  function category(ignoreFacts){
   if(!ignoreFacts&&facts.drugCategory&&facts.drugCategory!=='unknown')return facts.drugCategory;
   if(/\bghb\b|gamma hydroxy/.test(full))return'ghb';
   if(/\bmdma\b|\bmda\b|\bmmda\b|methylenedioxy/.test(full))return'mdma';
   if(/heroin|fentanyl|other narcotics/.test(full))return'narcotic_i_ii';
   if(/cocaine|methamphetamine|\bpcp\b|phencyclidine/.test(full))return'cocaine_meth_pcp';
   if(/marijuana|marihuana/.test(full))return'marijuana';
   if(/sched(?:ule)?\s*iv\b/.test(full))return'iv';
   if(/sched(?:ule)?\s*v\b/.test(full))return'v';
   if(/sched(?:ule)?\s*(?:iii|ii|i)\b/.test(full))return'other_i_iii';
   return'unknown';
  }
  if(decimal){
   if(decimal==='1'&&clause===1)set(5,10000,'35 P.S. § 780-113.1(b)',false,true);
   else if(decimal==='1'&&has([2,3,4],clause))set(7,15000,'35 P.S. § 780-113.1(c)',false,true);
   else if(decimal==='4'&&part==='a'&&clause===1){set(10,25000,'35 P.S. § 780-113.4(a)(2)');cite('18 Pa.C.S. §§ 1101(2), 1103(2)',C11);}
   else if(decimal==='4'&&part==='a'&&clause===3){set(20,25000,'35 P.S. § 780-113.4(a)(3)');cite('18 Pa.C.S. §§ 1101(2), 1103(1)',C11);}
   else if(decimal==='4'&&part==='b'&&clause===1){set(7,15000,'35 P.S. § 780-113.4(b)(1)');cite('18 Pa.C.S. §§ 1101(3), 1103(3)',C11);}
   else result.coverage='drug-act-needs-specific-provision';
   if(decimal==='4')note('Cleanup restitution and reimbursement are separate from the fine figures. A laboratory/precursor label does not by itself establish every manufacturing mandatory-minimum predicate.','35 P.S. §§ 780-113.4(c), 780-113.5; 18 Pa.C.S. § 1110');
  } else if(has([12,14,16,30,34],clause)&&category()==='ghb'){
   set(15,250000,'35 P.S. § 780-113(n)',true);
   note('The GHB-specific provision includes simple possession and advertisement and takes priority over the ordinary one-year branches. Its chemical definition expressly excepts GBL.','35 P.S. § 780-113(n)');
  } else if(has([12,14,30],clause)){
   choice=category();
   if(choice==='narcotic_i_ii')set(15,250000,'35 P.S. § 780-113(f)(1)',true);
   else if(choice==='cocaine_meth_pcp')set(10,100000,'35 P.S. § 780-113(f)(1.1)',true);
   else if(choice==='mdma')set(15,250000,'35 P.S. § 780-113(o)',true);
   else if(choice==='iv')set(3,10000,'35 P.S. § 780-113(f)(3)');
   else if(choice==='v')set(1,5000,'35 P.S. § 780-113(f)(4)');
   else if(choice==='other_i_iii'){set(5,15000,'35 P.S. § 780-113(f)(2)');note('This is the residual Schedule I–III branch, excluding narcotics and the specifically higher-penalty substances such as MDMA or GHB.','35 P.S. § 780-113(f)(1)–(2), (n)–(o)');}
   else if(choice==='marijuana'){
    var weight=facts.marijuanaWeight;
    if(!weight){if(/\(\s*>\s*1,000\s*lbs?\.?\)/.test(full))weight='over1000';else if(/lbs?\.?/.test(full)&&!/>\s*1,000/.test(full))weight='atMost1000';else weight='unknown';}
    if(weight==='over1000')set(10,100000,'35 P.S. § 780-113(f)(1.1)',true);
    else if(weight==='atMost1000')set(5,15000,'35 P.S. § 780-113(f)(2)');
    else{marijuanaUnknown=true;result.maximum.text='5 years at no more than 1,000 lb; 10 years over 1,000 lb';result.fine.maximum='$15,000 at no more than 1,000 lb; $100,000 or a higher asset/profit amount over 1,000 lb';result.coverage='drug-act-conditional-weight';question('marijuanaWeight','Actual marijuana weight for the statutory ceiling (plant count alone does not establish this)',[{value:'unknown',label:'Not known / plants only'},{value:'atMost1000',label:'No more than 1,000 lb'},{value:'over1000',label:'Over 1,000 lb'}]);cite('35 P.S. § 780-113(f)(1.1)–(2)');}
    if(/plants/.test(full)||Object.prototype.hasOwnProperty.call(facts,'marijuanaWeight'))question('marijuanaWeight','Actual marijuana weight for the statutory ceiling (plant count alone does not establish this)',[{value:'unknown',label:'Not known / plants only'},{value:'atMost1000',label:'No more than 1,000 lb'},{value:'over1000',label:'Over 1,000 lb'}]);
    note('The 1,000-lb threshold changes the statutory maximum; exactly 1,000 lb is in the lower branch. Guideline plant categories do not supply a statutory weight conversion.','35 P.S. § 780-113(f)(1.1)–(2)');
   }else{
    result.coverage='drug-act-conditional-substance';question('drugCategory','Which statutory substance category applies?',[{value:'unknown',label:'Not known'},{value:'narcotic_i_ii',label:'Schedule I/II narcotic (for example heroin/fentanyl)'},{value:'cocaine_meth_pcp',label:'Cocaine, methamphetamine or PCP'},{value:'mdma',label:'MDMA/MDA/MMDA statutory group'},{value:'ghb',label:'GHB statutory group (not GBL)'},{value:'marijuana',label:'Marijuana'},{value:'other_i_iii',label:'Other Schedule I/II/III substance'},{value:'iv',label:'Schedule IV'},{value:'v',label:'Schedule V'}]);cite('35 P.S. § 780-113(f), (n)–(o)');
   }
  } else if(has([1,2,3,4,5,6,7,8,9,10,11,13,15,16,17,18,19,20,37],clause)){
   var prior=yesNo(facts.priorSection13,priorFromDescription());
   if(prior==='yes')set(3,25000,'35 P.S. § 780-113(b)');
   else if(prior==='no')set(has([4,6,7,8,9,19],clause)?3:1,5000,'35 P.S. § 780-113(b)');
   else{result.maximum.text=(has([4,6,7,8,9,19],clause)?'3 years':'1 year, or 3 years after a qualifying final prior');result.fine.maximum='$5,000, or $25,000 after a qualifying final prior';question('priorSection13','Was a qualifying prior § 13 conviction final before this offense?');cite('35 P.S. § 780-113(b)');result.coverage='drug-act-conditional-prior';}
   if(priorFromDescription()==='unknown')question('priorSection13','Was a qualifying prior § 13 conviction final before this offense?');
   note('For this subsection, the prior need not be the same charge: prior small-marijuana and paraphernalia convictions can qualify. Finality and timing still matter.','Commonwealth v. Cousins, 212 A.3d 34 (Pa. 2019)',COUSINS);
  } else if(has([21,22,24,39],clause)){
   var repeat=yesNo(facts.repeatAdministrative,priorFromDescription());
   if(repeat==='yes')set(2,25000,'35 P.S. § 780-113(c)(2)');else if(repeat==='no'){set(.5,10000,'35 P.S. § 780-113(c)(1)');base.display='6 months';}else{result.maximum.text='6 months for a first offense; 2 years for a second or subsequent offense';result.fine.maximum='$10,000 first; $25,000 second or subsequent';question('repeatAdministrative','Is this a second or subsequent offense in this statutory branch?');cite('35 P.S. § 780-113(c)(1)–(2)');result.coverage='drug-act-conditional-prior';}
   if(priorFromDescription()==='unknown')question('repeatAdministrative','Is this a second or subsequent offense in this statutory branch?');
  } else if(clause===23)set(3,15000,'35 P.S. § 780-113(d)');
  else if(has([25,26,27,28,29],clause))set(3,25000,'35 P.S. § 780-113(e)');
  else if(clause===31){set(null,500,'35 P.S. § 780-113(g)');base.days=30;note('This branch covers the statutory small amount only for personal use or no-sale distribution/intent. It is not the ordinary marijuana sale/PWID penalty.','35 P.S. § 780-113(a)(31)(i)–(iii), (g)');}
  else if(has([32,33,34],clause)){
   var minorDelivery=clause===33?yesNo(facts.paraphernaliaMinorDelivery,/under 18\/3 yrs/.test(full)?'yes':/not to a minor/.test(full)?'no':'unknown'):'no';
   if(minorDelivery==='yes'){set(2,5000,'35 P.S. § 780-113(i), second sentence');note('The enhanced paraphernalia branch requires delivery to a person under 18 who is at least three years younger. Delivery has its statutory meaning, including an attempted transfer; mere possession with intent does not establish that predicate.','35 P.S. § 780-113(i), second sentence');}
   else{set(1,2500,'35 P.S. § 780-113(i)');if(clause===33&&!/under 18\/3 yrs|not to a minor/.test(full))question('paraphernaliaMinorDelivery','Was paraphernalia delivered (as defined by the Act) to a person under 18 at least three years younger?');}
  } else if(clause===35)set(5,10000,'35 P.S. § 780-113(j)');
  else if(clause===36)set(15,250000,'35 P.S. § 780-113(l)');
  else if(clause===38){var injury=sub==='ii'||/\(bi of child/.test(full);set(injury?10:7,injury?50000:25000,'35 P.S. § 780-113(p)('+(injury?'2':'1')+')',true,true);}
  else{result.coverage='drug-act-needs-specific-provision';cite('35 P.S. § 780-113');}
  if(!decimal&&has([12,14,30],clause)&&category(true)==='unknown')question('drugCategory','Which statutory substance category applies?',[{value:'unknown',label:'Not known'},{value:'narcotic_i_ii',label:'Schedule I/II narcotic (for example heroin/fentanyl)'},{value:'cocaine_meth_pcp',label:'Cocaine, methamphetamine or PCP'},{value:'mdma',label:'MDMA/MDA/MMDA statutory group'},{value:'ghb',label:'GHB statutory group (not GBL)'},{value:'marijuana',label:'Marijuana'},{value:'other_i_iii',label:'Other Schedule I/II/III substance'},{value:'iv',label:'Schedule IV'},{value:'v',label:'Schedule V'}]);
  // Distinct statutory factors: a listed alternative carries its own OGS already.
  if(!decimal&&has([14,30],clause)){
   var minor=yesNo(facts.distributionMinor,/780-114/.test(desc)?'yes':'unknown');
   var recid=clause===30?yesNo(facts.repeatPwid,/780-115/.test(desc)?'yes':'unknown'):'no';
   if(!/780-114/.test(desc))question('distributionMinor','Does § 14 apply: distribution (as defined by the Act) by a non-drug-dependent person age 21+, to someone under 18 at least four years younger?');
   if(clause===30&&!/780-115/.test(desc))question('repeatPwid','Was there a qualifying prior PWID or similar conviction before this offense?');
   if(minor==='yes'){
    if((base&&/\(f\)/.test(base.section))||marijuanaUnknown){prisonFactor=2;note('The § 14 minor-distribution branch permits twice the § 13(f) prison term. It does not itself double the fine. All age, distribution and nondependency conditions must hold. Statutory delivery includes an attempted transfer; possession with intent alone does not establish distribution.','35 P.S. § 780-114');}
    else{extraMaximum='The § 14 interaction with this special/nonresolved penalty branch needs separate interpretation; no doubled special ceiling is asserted.';note(extraMaximum,'35 P.S. §§ 780-113(n)–(o), 780-114');result.coverage='drug-act-unresolved-enhancement-intersection';}
   }
   if(recid==='yes'){
    if(!inchoate){prisonFactor=2;fineFactor=2;note('A qualifying prior (a)(30) or similar conviction before commission permits up to twice the otherwise authorized prison term and fine. It does not mean the OGS or cell is multiplied again.','35 P.S. § 780-115(a)–(b)');}
    else note('The repeat substantive-offense enhancement is not automatically transferred to an inchoate conviction.','35 P.S. § 780-115(a)–(b)');
   }
   if(minor==='yes'&&recid==='yes'){extraMaximum='Both enhancement predicates are selected. Their cumulative effect is unresolved here; the individually doubled reference is not a verified combined ceiling.';result.coverage='drug-act-unresolved-enhancement-intersection';note('No automatic fourfold prison maximum is calculated when both §§ 14 and 15 are selected.','35 P.S. §§ 780-114 to 780-115');}
   if(minor==='unknown'||recid==='unknown')note('The ordinary base reference is shown while qualifying minor-distribution or prior-conviction facts remain unknown; an applicable enhancement can increase it. Selecting the correct alternative line also changes its listed OGS.','35 P.S. §§ 780-114 to 780-115');
  }
  if(marijuanaUnknown){result.maximum.text='Up to '+(5*prisonFactor)+' years at no more than 1,000 lb; '+(10*prisonFactor)+' years over 1,000 lb';result.maximum.note=extraMaximum||'The actual weight category is unresolved; no plant-to-weight conversion is assumed.';result.fine.maximum=money(15000*fineFactor)+' at no more than 1,000 lb; '+money(100000*fineFactor)+' or a higher asset/profit amount over 1,000 lb';}
  if(base){
   result.maximum.text=base.days?'Up to '+base.days+' days':'Up to '+(base.display&&prisonFactor===1?base.display:String(base.years*prisonFactor)+' '+(base.years*prisonFactor===1?'year':'years'));
   result.maximum.note=extraMaximum||'Statutory ceiling for the selected/conditional branch, not the guideline minimum or a predicted sentence.';
   result.fine.maximum='Up to '+money(base.fine*fineFactor)+(base.assets?', or a higher asset/profit-based amount':'');
   result.fine.note=(base.andFine?'This penalty text uses imprisonment and a fine; it specifies no positive dollar minimum.':'The penalty provision authorizes imprisonment, a fine, or both; it specifies no positive dollar minimum.')+(base.assets?' The asset/profit clause and applicable forfeiture limits require separate review.':'');
  }
  var meth=/(?:\b(?:methamphetamine|amphetamine|phenylacetone)\b|phenyl-2-)/.test(full);
  if(meth){
   var conduct=facts.conduct||(inchoate?'inchoate':clause===38?'manufacture':'unknown');
   if(clause!==38&&!inchoate)question('conduct','Which conviction conduct applies for § 13(k)?',[{value:'unknown',label:'Not known'},{value:'manufacture',label:'Actual manufacture of the named substance'},{value:'pwid_or_delivery',label:'Possession/PWID/delivery, without manufacture'},{value:'inchoate',label:'Attempt, solicitation or conspiracy'}]);
   var applicable=conduct==='manufacture'&&!inchoate;
   result.mandatory.push({text:conduct==='pwid_or_delivery'&&!inchoate?'The selected possession/PWID/delivery conduct, without manufacture, does not trigger the manufacturing minimum in § 13(k). Other mandatory laws remain separate.':applicable?'At least 2 years of total confinement; the statute excludes probation, parole and work release.':'If the conviction is for actual manufacture of the specified amphetamine/methamphetamine substances, § 13(k) prescribes at least 2 years of total confinement. The drug name or PWID label alone does not establish applicability.',cite:'35 P.S. § 780-113(k)',url:ACT,status:conduct==='pwid_or_delivery'&&!inchoate?'not-triggered-by-selected-conduct':applicable?'conditional-on-selected-manufacture':'conditional'});
   cite('35 P.S. § 780-113(k)');cite('Commonwealth v. Finnegan, 203 A.3d 1016 (Pa. Super. Ct. 2019)',FINNEGAN);
   if(conduct==='inchoate'||inchoate)note('The § 13(k) manufacturing minimum does not extend to conspiracy to manufacture. Other inchoate consequences require their own rule.','Commonwealth v. Hoke, 962 A.2d 664 (Pa. 2009)',HOKE);
   result.mandatorySummary=applicable?'Section 13(k): at least 2 years if the selected actual-manufacture conviction and named-substance conditions hold. Other mandatory laws remain separate.':'The manufacturing minimum is conditional; it is not automatically a minimum for meth possession or PWID.';
  }
  // These schemes were invalidated as a whole; they are not merely unknown fact branches.
  result.mandatory.push({text:'The older drug-weight mandatory prison/fine scheme in 18 Pa.C.S. § 7508 was held unconstitutional in its entirety. Its still-printed tiers are not applied as current mandatory penalties.',cite:'Commonwealth v. Vargas, 108 A.3d 858, 876–77 (Pa. Super. Ct. 2014) (en banc)',url:'https://www.pacourts.us/assets/opinions/Superior/out/J-E01004-14o%20-%201020595552966808.pdf',status:'invalidated'});
  cite('Commonwealth v. Vargas, 108 A.3d 858, 876–77 (Pa. Super. Ct. 2014) (en banc)','https://www.pacourts.us/assets/opinions/Superior/out/J-E01004-14o%20-%201020595552966808.pdf');
  result.mandatory.push({text:'The older five-year drug/firearm mandatory scheme in 42 Pa.C.S. § 9712.1 was held unconstitutional. It is not applied as a mandatory floor; a lawful guideline weapon adjustment is a separate question.',cite:'Commonwealth v. Newman, 99 A.3d 86, 98, 101–03 (Pa. Super. Ct. 2014) (en banc)',url:'https://www.pacourts.us/assets/opinions/Superior/out/j-e01002-14o%20-%201019151762532003.pdf',status:'invalidated'});
  cite('Commonwealth v. Newman, 99 A.3d 86, 98, 101–03 (Pa. Super. Ct. 2014) (en banc)','https://www.pacourts.us/assets/opinions/Superior/out/j-e01002-14o%20-%201019151762532003.pdf');
  if(inchoate){result.coverage='drug-act-object-offense-reference';result.maximum.text='Object-offense reference: '+result.maximum.text;result.fine.maximum='Object-offense reference: '+result.fine.maximum;note('These are object-offense penalty references. The actual attempt, solicitation or conspiracy conviction requires its own statutory treatment; no mandatory floor or recidivist enhancement is automatically transferred.','18 Pa.C.S. § 905; Commonwealth v. Hoke, 962 A.2d 664 (Pa. 2009)',HOKE);}
  if(!base&&result.coverage==='drug-act-needs-specific-provision'){result.fine.minimum='Not determined for this provision';result.mandatorySummary='This provision’s sentencing rule has not been resolved here; no minimum or maximum is inferred.';}
  var coverageText={
    'drug-act-specific':'Specific Drug Act penalty references are available for this selected line.',
    'drug-act-conditional-weight':'Actual marijuana weight is needed to choose between the statutory penalty branches.',
    'drug-act-conditional-prior':'The qualifying prior-conviction condition determines which statutory penalty branch applies.',
    'drug-act-conditional-substance':'The statutory substance category is needed to identify this penalty.',
    'drug-act-unresolved-enhancement-intersection':'The interaction between these enhancement provisions needs separate legal determination.',
    'drug-act-object-offense-reference':'Object-offense references only: the actual inchoate conviction needs its own penalty treatment.',
    'drug-act-needs-specific-provision':'This Drug Act provision needs a specific penalty check.'
  };
  result.coverage=coverageText[result.coverage]||'The specific statutory penalty still needs review.';
  return result;
 }
 return{analyze:analyze};
}));

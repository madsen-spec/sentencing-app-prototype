/* Per-charge statutory reference, independently maintained from the Commission's keyed data.
 * No sentence prediction, cross-charge totals, storage, or requests. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SGPenalties=api;}(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  var caps={'F-1':[20,25000],'F-2':[10,25000],'F-3':[7,15000],'M-1':[5,10000],'M-2':[2,5000],'M-3':[1,2500]};
  var chapter11='https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/18/00.011..HTM';
  function url(title,section){var s=String(section).split('.');return 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/'+title+'/00.'+String(Math.floor(Number(s[0])/100)).padStart(3,'0')+'.'+String(Number(s[0])%100).padStart(3,'0')+'.'+String(s[1]||0).padStart(3,'0')+'..HTM';}
  function money(n){return '$'+Number(n).toLocaleString('en-US');}
  function identify(row){var e=row.entry||{},m=(e.cite||'').match(/^(\d+)\s.*?§\s*([\d.-]+)(.*)$/);return {title:m?m[1]:'',key:m?(m[2]+m[3]).replace(/\s/g,''):'',section:m?m[2]:'',desc:e.desc||'',e:e,grade:row.grade||e.cls||''};}
  function yesNo(key,label){return {key:key,label:label,options:[{value:'',label:'Not known'},{value:'no',label:'No'},{value:'yes',label:'Yes'}]};}
  function countQuestion(key,label){return {key:key,label:label,options:[{value:'',label:'Not known'},{value:'0',label:'None'},{value:'1',label:'One qualifying prior'},{value:'2',label:'Two or more qualifying priors'}]};}
  function add(result,kind,text,cite,link,status){result[kind].push({text:text,cite:cite,url:link,status:status||'conditional'});result.sources.push({cite:cite,url:link});}
  function rule(result,kind,text,cite,title,section,status){add(result,kind,text,cite,url(title,section),status);}
  function cov(p,row){if(p.title!=='18')return false;var k=p.key,s=p.section;
    if(/\bAttempt\/solicitation\/conspiracy to murder/i.test(p.desc))return true;
    if(['2502(c)','2507(d)','2702(a)(1)','2702(a)(2)','2702.1(a)(1)'].some(function(x){return k===x;})||/^(?:2507\(c\)|2604\(c\))/.test(k))return true;
    if(['2503','2606','3121','3123','3125','4302','3124.1','2901','3702','2506'].indexOf(s)!==-1)return true;
    if(s==='2716'&&/^2716\(b\)/.test(k))return true;
    if(s==='2717')return /\(b\)\(2\)/.test(k)||/death|SBI/i.test(p.desc);
    if(s==='2718')return /^F-/.test(p.grade);
    if(s==='3011')return p.grade==='F-1';
    if(s==='3301')return /^3301\(a(?:\.1)?\)/.test(k);
    if(s==='3311')return /\(b\)\(3\)/.test(k);
    if(s==='3502')return /^3502\(a\)\(1\)/.test(k);
    if(s==='3701')return /^3701\(a\)\(1\)\((?:i|ii|iii)\)$/.test(k);
    return false;
  }
  function sexCandidate(p){if(p.title!=='18')return false;var s=p.section,k=p.key;
    if(['2910','3013','3121','3123','3124.1','3124.2','3124.3','3125','3126','6312','6318','6320','7507.1'].indexOf(s)!==-1)return true;
    if(s==='3011')return p.grade==='F-1';
    if(s==='3122.1')return /^3122\.1\((?:b|a\)\(2)\)/.test(k);
    return /^2901\(a\.1\)|^290[23]\(b\)|^2904|^3012|^3027\(b\)|^4302\(b\)|^6301\(a\)\(1\)\(ii\)|^5903\(a\)\((?:3\)\(ii|4\)\(ii|5\)\(ii|6)\)/.test(k)||/^5902\(b\.1\)/.test(k);
  }
  function base(row,p){var cap=caps[p.grade];return {maximum:{text:cap?'Ordinary limit: '+cap[0]+' '+(cap[0]===1?'year':'years'):'Not established from this line',note:cap?'Based on the listed grade. A specific statute or qualifying prior conviction can change this limit.':'An ungraded offense, missing grade or underlying-offense cross-reference needs its own penalty statute.'},fine:{minimum:'No fixed minimum in § 1101',maximum:cap?'Ordinary cap: '+money(cap[1]):'Not established from this line',note:'These are criminal fines, separate from restitution, court costs and assessments. A specific statute may set a higher or lower fine; a larger gain-based fine may also be authorized.'},mandatorySummary:'No minimum identified in the checked rules',mandatory:[],overrides:[],enhancements:[],questions:[],sources:[{cite:'18 Pa. Cons. Stat. §§ 1101, 1103–1104 (binding statutes)',url:chapter11}],coverage:'Draft statutory reference. Rules shown are conditional on this offense line and the facts supplied. This is not an exhaustive check of every sentencing statute.'};}
  function homicide(r,p,row,f){var inchoate=/\bAttempt\/solicitation\/conspiracy to murder/i.test(p.desc)||/Inchoate/.test(p.e.cite||'');
    if(inchoate&&/murder/i.test(p.desc)){
      r.maximum={text:/no SBI/i.test(p.desc)?'20 years':/SBI/i.test(p.desc)?'40 years':'20 years without SBI; 40 years with SBI',note:'The serious-bodily-injury finding controls the § 1102(c) ceiling.'};
      r.questions.push({key:'murderInchoate',label:'Which inchoate offense is this?',options:[{value:'',label:'Not known'},{value:'attempt',label:'Attempted murder'},{value:'solicitation',label:'Solicitation to murder'},{value:'conspiracy',label:'Conspiracy to murder'}]});
      r.fine.maximum=f.murderInchoate==='attempt'?'Ordinary cap: $50,000':f.murderInchoate?'Ordinary cap: $25,000':'Attempt: $50,000; solicitation/conspiracy: $25,000';
      add(r,'overrides','Attempted murder has a $50,000 ordinary fine cap. The same fine provision does not name solicitation or conspiracy.','18 Pa. Cons. Stat. §§ 1101(1)–(2), 1102(c)',chapter11);return;
    }
    if(p.title==='18'&&(['2502','2507','2604'].indexOf(p.section)!==-1||(p.section==='2505'&&/as homicide\/murder/i.test(p.desc)))){
      if(!/^2507\([cd]\)/.test(p.key))r.fine.maximum='Ordinary cap: $50,000';
      if(p.section==='2505')rule(r,'overrides','Section 2505(a) permits a criminal-homicide conviction for suicide intentionally caused by force, duress or deception. The selected homicide degree must be the actual conviction; the penalty follows that degree.','18 Pa. Cons. Stat. § 2505(a)','18','2505');
      if(/3rd|third|murder 3/i.test(p.desc)||p.key==='2502(c)'||p.key==='2604(c)'){
        r.maximum={text:'40 years',note:'Third-degree murder; repeat-homicide and other mandatory provisions can supersede this ceiling.'};
        r.questions.push(yesNo('priorHomicide','Prior murder or voluntary-manslaughter conviction (including a substantially equivalent offense)?'));
        rule(r,'mandatory','Third-degree murder with a qualifying prior murder or voluntary-manslaughter conviction carries mandatory life imprisonment. Notice and the prior-conviction record must be reviewed.','42 Pa. Cons. Stat. § 9715(a)–(b)','42','9715');
        if(f.priorHomicide==='yes'){r.lifeRequired=true;r.maximum={text:'Life imprisonment',note:'If § 9715 applies after notice and proof of the qualifying prior.'};r.mandatorySummary='Life, if § 9715 applies';}
      }else if(/^H[1-6]$/.test(String(row.ogs))){
        r.maximum={text:row.ogs==='H6'&&p.section!=='2604'?'Life; death authorized for qualifying first-degree murder':'Life imprisonment',note:'Murder sentencing requires age, degree and current-law review. The printed matrix is not the sentencing statute.'};
        var mins={H1:'At least 20 years to life',H2:'At least 25 years to life, or qualifying LWOP',H3:'At least 30 years to life',H4:'At least 35 years to life, or qualifying LWOP',H5:'Individual culpability assessment required',H6:'Life or qualifying death sentence'};
        if(row.ogs==='H6'&&p.section==='2604')mins.H6='Life imprisonment; death is not authorized for unborn-child murder';
        r.mandatorySummary=mins[row.ogs];
        add(r,'mandatory',row.ogs==='H5'?'The statute prints life imprisonment, but Lee rejects automatic life without parole for every second-degree murder conviction. See the full current-law caution shown with this charge.':mins[row.ogs]+'. Juvenile constitutional protections and the statutory age bands require separate review.','18 Pa. Cons. Stat. §§ 1102–1102.1; Commonwealth v. Lee, 357 A.3d 356, 395–97 (Pa. 2026)',chapter11,'current-law caution');
      }
    }
  }
  function recidivism(r,p,row,f){
    if(cov(p,row)){
      r.questions.push(countQuestion('violentPriors','Qualifying crimes-of-violence convictions before this offense (§ 9714)?'));
      rule(r,'mandatory','A qualifying prior crime of violence can require at least 10 years. Two or more qualifying priors from separate criminal transactions can require at least 25 years, with life possible. PRS does not answer this question; conviction sequence, equivalence, notice and the statutory definition matter.','42 Pa. Cons. Stat. § 9714(a), (d), (g)','42','9714');
      if(f.violentPriors==='1'||f.violentPriors==='2'){
        var floor=Math.max(r.minimumYears||0,f.violentPriors==='1'?10:25);r.minimumYears=floor;r.mandatorySummary='At least '+floor+' years, if the identified mandatory rules apply';
        r.maximum={text:'Twice the minimum imposed under § 9714',note:f.violentPriors==='1'?'At least a 20-year maximum if the minimum is 10 years; a higher imposed minimum changes the maximum.':'At least a 50-year maximum if the minimum is 25 years; life without parole may be imposed under the statute.'};
      }else if(f.violentPriors!=='0'&&!r.minimumYears&&!r.lifeRequired)r.mandatorySummary='Check prior violent convictions';
      rule(r,'overrides','Under § 9714, the mandatory maximum is twice the mandatory minimum imposed. This can override the ordinary grade-based maximum.','42 Pa. Cons. Stat. § 9714(a.1), (e)','42','9714');
    }
    if(sexCandidate(p)){
      r.questions.push(countQuestion('sexualPriors','Qualifying prior convictions under § 9718.2 / § 9799.14 before this offense?'));
      rule(r,'mandatory','For an offense actually enumerated in § 9799.14, a qualifying prior can require at least 25 years; two or more qualifying priors from separate transactions can require life. Confirm the exact subsection, qualifying circumstances, conviction sequence and notice. This is not determined by PRS.','42 Pa. Cons. Stat. § 9718.2(a), (c); § 9799.14','42','9718.2');
      if(f.sexualPriors==='1'){r.minimumYears=Math.max(r.minimumYears||0,25);r.mandatorySummary='At least 25 years, if § 9718.2 applies';r.maximum={text:'Twice the minimum imposed under § 9718.2',note:'A 25-year minimum produces a 50-year maximum; the ordinary grade cap is superseded.'};}
      else if(f.sexualPriors==='2'){r.lifeRequired=true;r.mandatorySummary='Life, if § 9718.2 applies';r.maximum={text:'Life imprisonment',note:'Subject to the statutory qualifying-prior and notice requirements.'};}
      else if(f.sexualPriors!=='0'&&r.mandatorySummary==='No minimum identified in the checked rules')r.mandatorySummary='Check qualifying prior sexual offenses';
      rule(r,'overrides','Registration, mandatory probation and treatment-before-parole rules may also apply. This panel identifies sentencing references; it does not calculate registration or collateral consequences.','42 Pa. Cons. Stat. §§ 9718.1, 9718.5, 9799.14','42','9718.1');
    }
  }
  function infant(r,p,row,f){if(p.title!=='18'||row.adjustments&&row.adjustments.inchoate||/Inchoate/.test(p.e.cite||''))return;
    var k=p.key,basic=0,under13=0;
    if(['2702(a)(1)','2702(a)(4)'].indexOf(k)!==-1){basic=2;if(k==='2702(a)(1)')under13=5;}
    if(/^3121\(a\)\([1-5]\)$/.test(k)||p.section==='3123')basic=10;
    if(/^3125\(a\)\([1-6]\)$/.test(k))basic=5;
    if(p.section==='2502'&&k==='2502(c)')under13=15;
    var ofChild=/^3125\(a\)\([1-6]\)$/.test(k)&&/of a child/i.test(p.desc);
    if(/^3121\([cd]\)$/.test(k)||k==='3125(b)'||ofChild)basic=10;
    if(k==='3125(a)(7)')basic=5;
    if(!basic&&!under13)return;
    var known13=/<\s*13|under 13/i.test(p.desc),known16=/<\s*16|under 16/i.test(p.desc),direct=/^3121\([cd]\)$/.test(k)||k==='3125(b)'||k==='3125(a)(7)'||ofChild;
    if(!known13&&!known16&&!direct)r.questions.push({key:'victimAge',label:'Victim’s age for the § 9718 rule',options:[{value:'',label:'Not known'},{value:'under13',label:'Under 13'},{value:'13to15',label:'13–15'},{value:'16plus',label:'16 or older'}]});
    var age=known13?'under13':known16?'13to15':f.victimAge,n=direct?basic:age==='under13'?(under13||basic):age==='13to15'?basic:0;
    var text=(under13?'Victim under 13: at least '+under13+' years. ':'')+(basic?(direct?'This subsection: at least '+basic+' years. ':'Victim under 16: at least '+basic+' years. '):'')+'The applicable enhancing facts require pre-conviction notice and proof beyond a reasonable doubt under the amended statute.';
    rule(r,'mandatory',text,'42 Pa. Cons. Stat. § 9718(a), (c)–(e)','42','9718');
    if(!n&&f.victimAge!=='16plus'&&r.mandatorySummary==='No minimum identified in the checked rules')r.mandatorySummary='Check victim age for § 9718';
    if(n)r.minimumYears=Math.max(r.minimumYears||0,n);
    if(n&&!['1','2'].includes(f.violentPriors)&&!['1','2'].includes(f.sexualPriors))r.mandatorySummary='At least '+n+' years, if § 9718 applies';
  }
  function specific(r,p,row,f){var k=p.key,s=p.section,inchoate=!!(row.adjustments&&row.adjustments.inchoate)||/Inchoate/.test(p.e.cite||'');if(inchoate)return;
    if(p.title==='18'){
      if(k==='2702.1(a)(1)'){r.maximum={text:'40 years',note:'The special maximum supersedes the ordinary F-1 ceiling.'};r.minimumYears=20;r.mandatorySummary='At least 20 years';rule(r,'mandatory','A conviction under § 2702.1(a)(1) requires at least 20 years; the separate offense statute authorizes a 40-year maximum.','42 Pa. Cons. Stat. § 9719.1(a)–(b); 18 Pa. Cons. Stat. § 2702.1(b)','42','9719.1','offense-specific');}
      if(k==='5123(a)'){r.minimumYears=2;r.mandatorySummary='At least 2 years';rule(r,'mandatory','Providing controlled-substance contraband under subsection (a) carries at least two years of total confinement. This provision does not apply automatically to an inmate’s different possession offense under (a.2).','18 Pa. Cons. Stat. § 5123(a.1)','18','5123','offense-specific');}
      if(s==='6121'){r.mandatorySummary='Special 5-year term: review required';rule(r,'mandatory','Section 6121(c) specifies a term of at least five years, additional to the underlying crime, prohibits concurrent service and states no parole. Do not treat this as an ordinary F-3 indeterminate term; sentence structure and current-law application require attorney review.','18 Pa. Cons. Stat. § 6121(c)','18','6121','special sentence');}
      if(k==='2716(b)(1)'&&/death/i.test(p.desc)){r.maximum={text:'Life imprisonment',note:'The death-result provision supersedes the ordinary F-1 ceiling.'};r.lifeRequired=true;r.mandatorySummary='Life imprisonment';rule(r,'mandatory','If the § 2716(b)(1) offense results in death, the statute requires life imprisonment.','18 Pa. Cons. Stat. § 2716(c)(2)','18','2716','offense-specific');}
      if(s==='2704'){r.maximum={text:'Second-degree-murder penalty',note:'Special life-prisoner offense. Current constitutional and Lee-related application requires attorney review.'};r.mandatorySummary='Special murder-equivalent rule';rule(r,'overrides','Assault by a life prisoner carries the same penalty as second-degree murder. The matrix and an ordinary felony cap do not settle its current-law sentence.','18 Pa. Cons. Stat. § 2704','18','2704');}
      if(s==='3011'||s==='3012'){r.questions.push(yesNo('traffickingLife','Was kidnapping, rape or IDSI committed in the course of this trafficking/servitude offense?'));rule(r,'overrides','Trafficking or involuntary servitude committed while violating kidnapping, rape or IDSI can carry a life maximum. The linked OGS-27 factor is separate from the statutory penalty.','42 Pa. Cons. Stat. § 9720.2','42','9720.2');if(f.traffickingLife==='yes')r.maximum={text:'Life imprisonment',note:'If the predicate violation for § 9720.2 is established.'};}
      if(['2702','3121','3123','3922'].indexOf(s)!==-1&&!/^(?:2702\(a\)\([89]\)|3121\([cd]\)|3123\((?:a\)\(7|b|c)\))/.test(k)){rule(r,'mandatory','If the defendant was under 60 and the victim over 60 and not a police officer, § 9717 lists age-related terms: qualifying aggravated assault, two years; rape/IDSI, five years; theft by deception, a discretionary 12 months with written justifiable cause. Applicability and constitutional proof requirements need attorney review; no automatic age-based floor is applied here.','42 Pa. Cons. Stat. § 9717; Commonwealth v. McAllister, 2026 PA Super 172, slip op. at 28–34','42','9717','review');}
    }
    if(p.title==='75'){
      if(s==='3742'){var dead=/\(death\)/i.test(p.desc),sbi=/\(SBI\)|serious bodily/i.test(p.desc);if(dead||sbi){r.mandatorySummary=dead?'At least 3 years':'At least 90 days';r.fine.minimum=dead?'$2,500':'$1,000';rule(r,'mandatory',dead?'A death-result conviction requires at least three years and a $2,500 minimum fine.':'A serious-bodily-injury conviction requires at least 90 days and a $1,000 minimum fine.','75 Pa. Cons. Stat. § 3742(b)(2)–(3), (c)','75','3742','offense-specific');}}
      if(s==='1543'){
        var high=/^1543\(b\)\(1\.1\)/.test(k),third=/\(iii\)$/.test(k),second=/\(ii\)$/.test(k);
        if((!high&&third)||(high&&(second||third))){r.mandatorySummary=high&&third?'At least 2 years':'At least 6 months';r.fine.minimum=r.fine.maximum=high&&third?'$5,000':'$2,500';rule(r,'mandatory','For this misdemeanor subsection: '+r.mandatorySummary.toLowerCase()+' imprisonment and a fixed '+r.fine.minimum+' fine. Do not import the invalidated older summary-offense provisions into this misdemeanor branch.','75 Pa. Cons. Stat. § 1543(b)(1)(iii), (1.1)(ii)–(iii)','75','1543','offense-specific');}
      }
      if(k==='3735(a)(1)(i)'){
        var cite='75 Pa.C.S. § 3735(a)(2), (b)', link=url('75','3735');
        var terms='The court must impose consecutive three-year terms for each death covered by this provision.';
        var months=36, term=months+' months ('+(months/12)+' years) of imprisonment';
        r.statutoryFloor={months:months,term:term,cite:cite,url:link,terms:terms};
        r.mandatorySummary='At least '+term;
        add(r,'mandatory','A conviction on this line requires at least 36 months of imprisonment. '+terms,cite,link,'offense-specific');
      }
      else if(s==='3735'){r.mandatorySummary='Check the conviction subsection, qualifying priors and offense date';rule(r,'mandatory','Section 3735(a)(1)(i) requires at least three years. The qualifying-prior branch requires five years with one qualifying prior, seven with at least two or a qualifying prior § 3802(h)(1). Current (a)(1)(iii) / (a)(4) provides five years for the new diversion offense. The statute requires a separate consecutive term for each death. The charge sheet adds them.','75 Pa. Cons. Stat. § 3735(a)(2)–(4)','75','3735');rule(r,'overrides','Act 58 changed the diversion-related branches effective December 22, 2025. The selected Commission line does not resolve offense-date, diversion treatment or all qualifying-prior questions.','Act of Dec. 22, 2025, P.L. 363, No. 58, §§ 3, 10','75','3735');}
      if(s==='3808'){var intox=/^3808\(a\)\(2\)/.test(k);r.maximum={text:intox?'1 year':'90 days',note:'Special interlock penalties; Act 36’s later wording takes effect November 20, 2027.'};r.fine.minimum=intox?'$1,000':'$300';r.fine.maximum=intox?'$1,000':'$1,000';if(intox){r.mandatorySummary='At least 90 days';rule(r,'mandatory','The subsection (a)(2) alcohol/controlled-substance branch carries a fixed $1,000 fine and at least 90 days; the M-3 ceiling is one year.','75 Pa. Cons. Stat. § 3808(a)(2); 18 Pa. Cons. Stat. § 1104(3)','75','3808','offense-specific');}}
      if(['3732','3732.1'].includes(s)){rule(r,'overrides','Specified additional convictions, emergency/work-zone circumstances or interactive-device violations can authorize additional confinement. These factors may already appear in the Commission’s selected line. The exact statutory branch and effective date require review; the ordinary grade limit above is not a complete combined maximum.','75 Pa. Cons. Stat. §§ 3732(b), 3732.1(b)','75',s);}
    }
  }
  function analyze(row,facts){var f=facts||{},p=identify(row),r=base(row,p),g=typeof globalThis!=='undefined'?globalThis:{};
    var special=g.SGDrugPenalties&&g.SGDrugPenalties.analyze(row,f)||g.SGDUIPenalties&&g.SGDUIPenalties.analyze(row,f);
    if(special){Object.keys(special).forEach(function(k){r[k]=special[k];});}
    homicide(r,p,row,f);specific(r,p,row,f);recidivism(r,p,row,f);infant(r,p,row,f);
    if(g.SGSpecificPenalties){var extra=g.SGSpecificPenalties.analyze(row,f);if(extra){['mandatory','overrides','sources','questions'].forEach(function(k){if(extra[k])r[k]=r[k].concat(extra[k]);});['maximum','fine','mandatorySummary','lifeRequired','minimumYears'].forEach(function(k){if(extra[k])r[k]=extra[k];});}}
    if(r.minimumYears&&(f.violentPriors==='1'||f.violentPriors==='2'||f.sexualPriors==='1')){r.mandatorySummary='At least '+r.minimumYears+' years, if the identified mandatory rules apply';r.maximum={text:'Twice the applicable minimum imposed',note:'The identified repeat-offender rule overrides the ordinary ceiling. With a '+r.minimumYears+'-year minimum, the maximum is '+(r.minimumYears*2)+' years; a higher imposed minimum changes it. Competing mandatory provisions require review.'};}
    if(r.lifeRequired){r.maximum={text:'Life imprisonment',note:'A mandatory life provision is identified; it supersedes the ordinary finite limit.'};r.mandatorySummary='Life, if the identified life provision applies';}
    if(p.title==='30'&&p.section==='5502.1'){r.mandatorySummary='At least 36 months';rule(r,'mandatory','Homicide by watercraft while operating under the influence is F-2 and requires at least 36 months. The statute requires a consecutive 36-month term for each death. These details do not combine charges or add another base term on top of every victim term.','30 Pa. Cons. Stat. § 5502.1(a)–(b)','30','5502.1','offense-specific');}
    if(p.title==='18'&&['2717','3311'].includes(p.section))rule(r,'overrides','The exact terrorism or ecoterrorism predicate can also trigger the repeat-violent-offender rules. Section 9714(g) names § 2717(b)(2) and § 3311(b)(3); the generic listing citation alone does not settle that classification.','42 Pa. Cons. Stat. § 9714(g)','42','9714');
    if(g.SGStatuteCorrections)g.SGStatuteCorrections.apply(row,r);
    if(g.SGEnhancementReference)r.enhancements=g.SGEnhancementReference.get(row);
    if(!r.mandatory.length)r.mandatory.push({text:'No mandatory imprisonment provision was identified in the rules checked for this line. This does not establish that none applies; qualifying priors, special statutes and facts outside this prototype may change the answer.',cite:'Coverage limit',status:'not exhaustive'});
    add(r,'overrides','An ordinary indeterminate minimum cannot exceed one-half of the maximum imposed. The guideline cell addresses a minimum term; the statutory maximum is a different limit. Special determinate and other statutory exceptions require separate review.','42 Pa. Cons. Stat. § 9756(a)–(c.2)',url('42','9756'),'general');
    add(r,'overrides','A discretionary fine requires the statutory findings about ability to pay and restitution; gain, deterrence or correction may support an additional fine. Mandatory fine provisions require their own analysis. The figures shown exclude costs, restitution and other assessments.','42 Pa. Cons. Stat. § 9726(b)–(d); 18 Pa. Cons. Stat. § 1101(8)–(9)',url('42','9726'),'general');
    if(row.adjustments&&row.adjustments.dw&&row.adjustments.dw!=='none')add(r,'overrides','A deadly-weapon guideline adjustment is not the old five-year firearm mandatory. Sections 9712 and 9713 were held unconstitutional; a valid separate offense or other mandatory provision requires its own analysis.','Commonwealth v. Valentine, 101 A.3d 801, 811–12 (Pa. Super. Ct. 2014) (binding)','https://www.pacourts.us/assets/opinions/Superior/out/J-S52026-14o.pdf','invalid older mandatory');
    var seen={};r.sources=r.sources.filter(function(x){var key=x.cite+'|'+x.url;if(seen[key])return false;seen[key]=true;return true;});return r;
  }
  return {analyze:analyze,identify:identify,caps:caps,isCrimeOfViolence:cov};
}));

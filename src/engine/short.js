/* Presentation-only selection of existing penalty-engine results.
 * No new penalty rules, figures, source data, requests, storage or arithmetic.
 * The full engine remains the reference. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SGShortPenalties=factory();
}(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var COPY={
    maximumLabel:'Maximum sentence',mandatoryLabel:'Mandatory minimum',fineLabel:'Fine',
    depends:'Depends on the facts',
    neutral:'This lookup has no confirmed minimum for this line. Other rules may apply.',
    violent:'Possible mandatory minimum under 42 Pa.C.S. § 9714: at least 10 years if, when this offense was committed, the person had already been convicted of a crime of violence; at least 25 years if, at that time, the person had already been convicted of two or more crimes of violence arising from separate criminal transactions. For the 25-year minimum, the Pennsylvania Supreme Court requires the earlier strikes to be sequential, each followed by sentencing and an opportunity to reform before the next offense. After a third or later conviction for a crime of violence, the court may impose life without parole if it finds 25 years is not enough to protect the public. When the court imposes a minimum term of years under § 9714, the maximum is twice that minimum. The court decides at sentencing whether a prior conviction qualifies; the prior record score shown here does not decide it.',
    priority:'This mandatory minimum overrides a lower guideline range. 204 Pa. Code § 303a.3(c).',
    limits:'These are the limits the law sets, not a prediction of your sentence. Costs, restitution and other assessments are separate.',
    about:'About these figures'
  };
  function text(v){return v==null?'':String(v);}
  function identity(row){var e=row.entry||{},cite=text(e.cite),m=cite.match(/^(\d+)\s.*?§\s*([\d.-]+)(.*)$/);return {title:m?m[1]:'',key:m?(m[2]+m[3]).replace(/\s/g,''):'',desc:text(e.desc)};}
  function citations(items){var seen={};return (items||[]).filter(function(x){var k=text(x.cite)+'|'+text(x.url);if(!x.cite||seen[k])return false;seen[k]=true;return true;}).map(function(x){return {cite:x.cite,url:x.url||''};});}
  function firstMatch(items,pattern){for(var i=0;i<(items||[]).length;i++)if(pattern.test(text(items[i].cite)))return items[i];return null;}
  function maximum(result){
    if((result.maximum||{}).short)return {value:result.maximum.short,reason:'Read from the statute for this line'};
    var raw=text((result.maximum||{}).text).trim(),note=text((result.maximum||{}).note),coverage=text(result.coverage);
    if(/unresolved|conditional-(?:weight|prior|substance)|object-offense-reference/.test(coverage))return {value:COPY.depends,reason:'Unresolved/conditional engine coverage: '+coverage};
    if(/(?:\bif\b|depending|depends|under the selected|not established|requires|second-degree-murder penalty|object-offense reference|;|\bor\b)/i.test(raw))return {value:COPY.depends,reason:'Conditional or unresolved maximum.text'};
    if(/(?:factor must be established|conditions? (?:must|require)|subject to the statutory qualifying-prior|conditional:|cumulative effect is unresolved)/i.test(note))return {value:COPY.depends,reason:'Conditional maximum.note'};
    if(/^Life imprisonment(?: authorized)?$/i.test(raw))return {value:'Life imprisonment',reason:'maximum.text (life ceiling; existing current-law caution remains on the card)'};
    var m=raw.match(/^(?:(?:Ordinary limit:|Up to)\s*)?(\d+(?:\.\d+)?)\s+(?:calendar\s+)?(years?|months?|days?)$/i);
    if(m)return {value:'Up to '+m[1]+' '+m[2].toLowerCase(),reason:'maximum.text (same number and unit; presentation prefix only)'};
    return {value:COPY.depends,reason:'Engine maximum is not a single resolved ceiling'};
  }
  function moneyMatch(v){var m=text(v).match(/\$\d(?:[\d,]*\d)?(?:\.\d+)?/);return m?m[0]:null;}
  function fine(result){
    if((result.fine||{}).short)return {value:result.fine.short,reason:'Read from the statute for this line'};
    var f=result.fine||{},lo=text(f.minimum),hi=text(f.maximum),coverage=text(result.coverage),amount=moneyMatch(hi);
    if(/unresolved|conditional-(?:weight|prior|substance)|object-offense-reference/.test(coverage))return {value:COPY.depends,reason:'Unresolved/conditional engine fine coverage: '+coverage};
    if(!amount||/\bdepends\b|not established|requires|first:|first;|first,|second:|second or subsequent|otherwise|\bif\b.*\bwith\b|up to\s*\$[\d,]+\s+with|additional fine ceiling needs review/i.test(hi))return {value:COPY.depends,reason:'Conditional or unresolved fine.maximum'};
    // A combined alternative is not resolved by selecting its first dollar value.
    var dollars=hi.match(/\$\d(?:[\d,]*\d)?(?:\.\d+)?/g)||[];
    if(dollars.length>1)return {value:COPY.depends,reason:'fine.maximum contains unresolved alternative dollar limits'};
    var exactMinimum=/^\$[\d,]+(?:\.\d+)?$/.test(lo.trim())||/^(?:Required minimum:|Statutory fine range begins at|Required at least|Required additional)\s*\$[\d,]+/i.test(lo.trim());
    if(/\bbase\s*\+|required base fine|first:|subsequent:/i.test(lo))return {value:COPY.depends,reason:'fine.minimum contains an unresolved base/additional or prior-dependent amount'};
    var minimum=exactMinimum?moneyMatch(lo):null;
    var value=minimum?(minimum===amount?amount:minimum+' to '+amount):'Up to '+amount;
    if(/profit|asset/.test(hi))value+=', or more based on profits';
    else if(/greater of|retail value|transaction property value/.test(hi))value+=', or more based on value';
    // Optional motor-fuel wording is deliberately omitted from this short version.
    return {value:value,reason:(minimum?'fine.minimum + fine.maximum':'fine.maximum')+(/motor.fuel/i.test(hi)?' (optional motor-fuel clause omitted)':'')};
  }
  function duiEligible(p,result){
    return p.title==='75'&&/^3802\([abcdef]\)/i.test(p.key)&&!/^3802\(h\)/i.test(p.key)&&
      !/minor occupant|prior conviction\s*75-3735/i.test(p.desc)&&
      /\(\d+(?:st|nd|rd|th)(?:\/subsq)?\s+off(?:ense)?\)/i.test(p.desc)&&
      !!(result.inferred&&result.inferred.tier&&result.inferred.offenseNumber)&&/^[ABC][1-4]$/.test(text(result.branch));
  }
  function minimumFromRule(item){
    if(!item)return null;
    var raw=text(item.text),probation=raw.match(/(\d+)\s+months?\s+(?:of\s+)?probation/i);
    if(probation&&/no mandatory imprisonment|no jail required/i.test(raw))return {value:probation[1]+' months of probation; no jail required',jail:false};
    var m=raw.match(/At least\s+(\d+)\s+(calendar\s+)?(consecutive\s+)?(hours?|days?|years?)\s+(?:of\s+)?(?:imprisonment|total confinement|in jail)/i);
    if(m)return {value:'At least '+m[1]+' '+(m[3]||'')+m[4].toLowerCase()+' in jail',term:m[1]+'-'+m[4].toLowerCase().replace(/s$/,''),jail:true};
    return null;
  }
  function summarize(row,result){
    row=row||{};result=result||{};var p=identity(row),mx=maximum(result),fi=fine(result),mandatory=COPY.neutral,group='neutral',figure=false,jail=false,item=null;
    if(result.statutoryFloor){
      item=firstMatch(result.mandatory,/§ 3735\(a\)\(2\)/);
      mandatory=result.mandatorySummary;group='dui-homicide-3735-a-2';figure=true;jail=true;
    }else if(p.title==='75'&&p.key==='3735(a)(1)(ii)'&&(item=firstMatch(result.mandatory,/§ 3735\(a\)\(2\)–\(4\)/))){
      mandatory='5 or 7 years, depending on qualifying priors and the law for the offense date.';
      group='dui-homicide-prior-dependent';
    }else if(duiEligible(p,result)){
      item=firstMatch(result.mandatory,/75\s+Pa\.(?:C\.S\.|\s*Cons\.\s*Stat\.)\s*§\s*3804\([abc]\)\(\d\)/i);
      var minimum=minimumFromRule(item);
      if (minimum) {
        mandatory = minimum.value;
        group = 'dui-fixed-tier-and-offense-number';
        figure = true;
        jail = minimum.jail;
        if (jail && Number(result.inferred.offenseNumber) <= 3) {
          mandatory = minimum.term + ' mandatory minimum. Instead of jail, the court may order probation with restrictive DUI conditions, such as house arrest with electronic monitoring, for at least that long, after a drug and alcohol assessment. This lookup does not decide whether that option is available.';
        }
      }
    }else if (p.title === '75' && /^1543\(b\)(?:\(1\)\(iii\)|\(1\.1\)\((?:ii|iii)\))$/.test(p.key)) {
      item = firstMatch(result.mandatory, /§\s*1543\(b\)/);
      if (item) {
        mandatory = result.mandatorySummary + ' of imprisonment. For some DUI-related suspended-license convictions, the court may use restrictive probation, such as house arrest with electronic monitoring, for all or part of the minimum term after a drug and alcohol assessment. The conviction history and the county program matter. This lookup cannot determine eligibility (42 Pa.C.S. § 9763(a), (c)).';
        group = 'suspended-license-misdemeanor';
        figure = true;
        jail = true;
      }
    }else if(p.title==='18'&&p.key==='2702.1(a)(1)'&&!(row.adjustments&&row.adjustments.inchoate)){
      item=firstMatch(result.mandatory,/§\s*9719\.1/);
      var term=item&&text(item.text).match(/at least\s+(\d+)\s+years/i);
      if(term){mandatory='At least '+term[1]+' years';group='officer-assault-9719.1';figure=true;jail=true;}
    }
    var violence=(result.questions||[]).some(function(q){return q.key==='violentPriors';});
    var violentItem=violence?firstMatch(result.mandatory,/§\s*9714\(/):null;
    var sources=citations(result.sources);
    return {
      maximum:mx.value,mandatory:mandatory,fine:fi.value,
      labels:{maximum:COPY.maximumLabel,mandatory:COPY.mandatoryLabel,fine:COPY.fineLabel},
      violentPriorNote:violentItem?COPY.violent:'',priority:jail?COPY.priority:'',minimumFigure:figure,minimumGroup:group,
      limitsNote:COPY.limits,about:COPY.about,
      provenance:{maximum:{field:'maximum.text',value:text((result.maximum||{}).text),note:text((result.maximum||{}).note),selection:mx.reason},mandatory:{field:item?'mandatory[]':'public neutral fallback',value:item?text(item.text):'',citation:item?text(item.cite):'',selection:group},fine:{field:'fine.minimum / fine.maximum',minimum:text((result.fine||{}).minimum),maximum:text((result.fine||{}).maximum),selection:fi.reason},violentPriorNote:violentItem?{field:'questions[violentPriors] + mandatory[§9714]',value:violentItem.text,citation:violentItem.cite}:null},
      citations:{maximum:sources,mandatory:citations(item?[item]:[]),fine:sources,violentPriorNote:citations(violentItem?[violentItem]:[])},
      copyIds:{maximum:'SG-67',mandatory:'SG-68',fine:'SG-69',limits:'SG-70'}
    };
  }
  return {summarize:summarize,copy:COPY,labels:{maximum:COPY.maximumLabel,mandatory:COPY.mandatoryLabel,fine:COPY.fineLabel}};
}));

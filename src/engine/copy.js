/* Presentation only. The underlying penalty results stay unchanged.
 * Every replacement below retains the existing figure, condition and authority.
 * No statute, grade, mandatory rule or numeric penalty is selected here.
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SGFullPenaltyCopy=factory();
}(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var IDS={maximum:'SG-72',mandatory:'SG-73',fine:'SG-74',motorFuel:'SG-75'};
  var NEUTRAL='Depends on your record and the facts. Ask a lawyer whether one applies.';
  function clone(value){return value==null?{}:JSON.parse(JSON.stringify(value));}
  function maximumText(value){
    if(typeof value!=='string')return value;
    var s=value.replace(/^Ordinary limit:\s*/, '');
    if(/^\d+(?:\.\d+)?\s+(?:calendar\s+)?(?:days?|months?|years?)$/.test(s))return 'Up to '+s;
    if(s==='Not established from this line')return 'Depends on the applicable penalty statute';
    if(s==='Requires the specific penalty provision')return 'Depends on the applicable penalty provision';
    return s;
  }
  function mandatoryText(value){
    if(typeof value!=='string')return value;
    var exact={
      'No minimum identified in the checked rules':NEUTRAL,
      'Check prior violent convictions':'Depends on qualifying prior convictions for crimes of violence.',
      'Check qualifying prior sexual offenses':'Depends on qualifying prior sexual-offense convictions.',
      'Check victim age for § 9718':'Depends on the victim’s age under § 9718.',
      'The identified penalty provision states a maximum, not a fixed minimum confinement term. Other mandatory laws may require separate review.':'This penalty provision sets a maximum. Other laws may require a minimum sentence.',
      'This provision’s sentencing rule has not been resolved here; no minimum or maximum is inferred.':'Depends on this provision’s sentencing rule; no minimum or maximum is assumed.',
      'Individual culpability assessment required':'No automatic life without parole; the court must assess individual culpability (Commonwealth v. Lee).',
      'Special murder-equivalent rule':'Depends on the special murder-equivalent sentencing rule.',
      'Special 5-year term: review required':'Depends on the special 5-year sentencing rule; attorney review required.'
    };
    if(Object.prototype.hasOwnProperty.call(exact,value))return exact[value];
    return value
      .replace(/^No mandatory imprisonment under this paragraph; 6 months of probation is required/, '6 months of probation; no jail required under this paragraph')
      .replace(/^Section 13\(k\): at least 2 years if the selected actual-manufacture conviction and named-substance conditions hold\. Other mandatory laws remain separate\.$/, 'At least 2 years if the selected actual-manufacture conviction and named-substance conditions hold. Other mandatory laws remain separate. § 13(k).');
  }
  function fineMinimum(value){
    if(typeof value!=='string')return value;
    if(/^\$[\d,]+$/.test(value))return 'At least '+value;
    if(/^Required additional\s/.test(value))return value.replace(/^Required additional\s*/, 'An additional ')+' is required.';
    return value
      .replace(/^Required minimum:\s*/, 'At least ')
      .replace(/^Required at least\s*/, 'At least ')
      .replace(/^Statutory fine range begins at\s*/, 'At least ')
      .replace(/^No fixed minimum in § 1101$/, 'No set minimum in § 1101')
      .replace(/^No fixed minimum in this provision$/, 'No set minimum in this provision')
      .replace(/^No fixed minimum identified for this (provision|factor)$/, 'No set minimum stated for this $1')
      .replace(/^No fixed minimum identified$/, 'No set minimum stated here')
      .replace(/^Not determined for this provision$/, 'Depends on the applicable penalty provision')
      .replace(/^A consideration-based mandatory fine may apply$/, 'Depends on whether consideration was paid or payable');
  }
  function fineMaximum(value){
    if(typeof value!=='string')return value;
    var s=value
      .replace(/^Base Ordinary cap:\s*/, 'Up to ')
      .replace(/^Ordinary (?:combined )?cap:\s*/, 'Up to ')
      .replace(/^Cap(?: under this branch)?:\s*/, 'Up to ')
      .replace(/^Ordinary (\$[\d,]+)/, 'Up to $1')
      .replace(/Greater of Ordinary cap:\s*/, 'Greater of ');
    if(/^\$[\d,]+$/.test(s))s='Up to '+s;
    if(s==='Not established from this line')s='Depends on the applicable penalty statute';
    if(s==='Requires the specific penalty provision')s='Depends on the applicable penalty provision';
    return s;
  }
  function format(row,rawResult){
    row=row||{};var out=clone(rawResult),changes=[],sources=clone(out.sources||[]),facts=row.penaltyFacts||{};
    function change(object,key,next,path,id){
      var old=object[key];if(old===next)return;
      object[key]=next;changes.push({copyId:id,path:path,old:old,new:next,citations:sources});
    }
    out.maximum=out.maximum||{};out.fine=out.fine||{};
    change(out.maximum,'text',maximumText(out.maximum.text),'maximum.text',IDS.maximum);
    change(out,'mandatorySummary',mandatoryText(out.mandatorySummary),'mandatorySummary',IDS.mandatory);
    change(out.fine,'minimum',fineMinimum(out.fine.minimum),'fine.minimum',IDS.fine);
    change(out.fine,'maximum',fineMaximum(out.fine.maximum),'fine.maximum',IDS.fine);
    (out.questions||[]).forEach(function(q,index){
      // The Yes/No question must still name the fact precisely. A
      // gas-pump-only substitute would narrow the existing statutory question.
      if(q.key==='fuelOffense'){
        change(q,'label','Which fuel-theft offense number applies?','questions['+index+'].label',IDS.motorFuel);q.copyId=IDS.motorFuel;
      }
    });
    var fuelFine=typeof out.fine.minimum==='string'&&/motor.fuel/i.test(out.fine.minimum);
    if(fuelFine){
      change(out.fine,'minimum','No automatic additional fine','fine.minimum',IDS.motorFuel);
      if(facts.retailMotorFuel==='yes'){
        change(out.fine,'maximum',out.fine.maximum.replace('; optional motor-fuel addition', '; a motor-fuel sanction may be added'),'fine.maximum',IDS.motorFuel);
      }else{
        change(out.fine,'maximum',out.fine.maximum.replace('; optional motor-fuel addition',''),'fine.maximum',IDS.motorFuel);
        if(typeof out.fine.note==='string')change(out.fine,'note',out.fine.note.replace(/^The court may impose an additional motor-fuel sanction: [\s\S]*?The third-or-later paragraph supplies no separate numeric ceiling\.\s*/,''),'fine.note',IDS.motorFuel);
      }
    }
    if(facts.retailMotorFuel!=='yes')out.overrides=(out.overrides||[]).filter(function(item,index){
      var hidden=item.cite==='18 Pa. Cons. Stat. § 3929(b)(1.1)'&&/^For retail theft of motor fuel,/.test(item.text||'');
      if(hidden)changes.push({copyId:IDS.motorFuel,path:'overrides['+index+']',old:item.text,new:'Hidden until the fuel question is answered Yes.',citations:[{cite:item.cite,url:item.url}],visibilityOnly:true});
      return !hidden;
    });
    out.copyChanges=changes;out.copyIds=clone(IDS);return out;
  }
  return {format:format,copyIds:IDS};
}));

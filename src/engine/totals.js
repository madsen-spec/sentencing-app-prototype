/* The charge sheet's arithmetic: what the added charges come to if they run together, and if they run one after another.
 * Pure: no DOM, storage or requests. It adds the figures each charge already shows and decides no merger.
 *  - Consecutive minimums add up, and so do consecutive maximums: 42 Pa.C.S. § 9757; 204 Pa. Code § 303a.1(d) (aggregate).
 *  - With concurrent terms the longest controls: 42 Pa.C.S. § 9761(a).
 *  - A few statutes make a sentence run on top of the others; each charge names the one that applies.
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./limits.js'));
  else root.SGChargeTotals=factory(root.SGChargeLimits);
}(typeof self!=='undefined'?self:this,function(L){
  'use strict';
  var link=L.link,money=L.money;
  var CASE={
    dui:{cite:'Commonwealth v. Hill, 238 A.3d 399 (Pa. 2020)',url:''},
    scene:{cite:'Commonwealth v. Satterfield, 255 A.3d 438 (Pa. 2021)',url:''},
    part:{cite:'Commonwealth v. Tanner, 61 A.3d 1043 (Pa. Super. Ct. 2013)',url:''}
  };
  function zero(){return L.term();}
  function plus(a,b){return {y:a.y+b.y,m:a.m+b.m,d:a.d+b.d,h:a.h+b.h};}
  function longer(a,b){return !a?b:L.inMonths(b)>L.inMonths(a)?b:a;}
  function none(t){return !t||!(t.y||t.m||t.d||t.h);}
  /* parts: [{id,term,stack}] ; stack 'all' runs on top of everything, 'death' runs on top of the other deaths */
  function together(parts){
    var top=null,deaths=zero(),count=0,rest=zero();
    parts.forEach(function(p){if(p.stack==='all')rest=plus(rest,p.term);else if(p.stack==='death'){deaths=plus(deaths,p.term);count++;}else top=longer(top,p.term);});
    if(count)top=longer(top,deaths);
    return plus(top||zero(),rest);
  }
  /* Is the top of the combined range a "less than" figure? Only if the charge that sets it prints one. */
  function belowTop(list){
    var top=function(x){return L.inMonths(inGuidelineMonths(x.range.hi||x.range.lo));},alone=list.filter(function(x){return !x.stack;}),deaths=list.filter(function(x){return x.stack==='death';});
    if(list.some(function(x){return x.stack==='all'&&x.range.less;}))return true;
    var most=alone.reduce(function(t,x){return Math.max(t,top(x));},0),sum=deaths.reduce(function(t,x){return t+top(x);},0);
    if(deaths.length&&sum>=most)return deaths.some(function(x){return x.range.less;});
    var set=alone.filter(function(x){return top(x)===most;});
    return set.length>0&&set.every(function(x){return x.range.less;});
  }
  function apart(parts){return parts.reduce(function(t,p){return plus(t,p.term);},zero());}
  /* Guideline figures are counted in months, so a minimum stated in years is counted in months too. */
  function inGuidelineMonths(t){t=L.term(t);return {y:0,m:t.y*12+t.m,d:t.d,h:t.h};}

  function fine(words){
    var t=String(words||''),base=t.split(', or up to ')[0],day=/ a day$/.test(t),n=function(s){return Number(s.replace(/[$,]/g,''));},all=(base.match(/\$\d[\d,]*/g)||[]).map(n);
    if(!all.length||/^One grade/.test(t))return null;
    var m,extra=0,open=/ or more|at least/i.test(base);
    if((m=base.match(/, plus (?:at least )?(\$[\d,]+)/))){extra=n(m[1]);all=all.slice(0,-1);}
    return {low:(/^Up to/.test(base)?0:all[0])+extra,high:all[all.length-1]+extra,open:open,perDay:day,other:base!==t};
  }

  /* One conviction, one sentence: counts that usually come from the same drive or the same crash. */
  function group(row){
    var p=L.identify(row),d=p.desc,n;
    if(p.title==='75'&&p.section==='3802'){n=/^3802\(h\)/.test(p.key)?'1':(d.match(/\((\d)(?:st|nd|rd|th)/)||[])[1];return n?'dui-'+n:null;}
    if(p.title==='30'&&p.section==='5502'){n=(d.match(/\((\d)(?:st|nd|rd|th)/)||[])[1];return n?'boat-'+n:null;}
    if(p.title==='75'&&p.section==='3742')return 'scene';
    return null;
  }
  /* Which of two counts for one act carries more: the longer maximum, then the longer mandatory jail term, then the higher lowest fine, then the higher score.
     Mandatory probation is not jail, so six months of it never outranks 72 hours of jail. */
  function weigh(item){
    var i=item.info,f=i.minimum.fixed,jail=f&&(f.kind==='probation'?f.jailToo:f.term),pay=fine(i.short.fine);
    return [i.limit.life?1e6:i.limit.months||0,jail?L.inMonths(jail):0,pay?pay.low:0,parseFloat(item.row.ogs)||0];
  }
  function heavier(a,b){var p=weigh(a),q=weigh(b);for(var k=0;k<p.length;k++)if(p[k]!==q[k])return p[k]>q[k];return false;}
  /* The crimes that already include the impaired driving or boating itself. */
  function whole(row,kind){var p=L.identify(row);return kind==='dui'?p.title==='75'&&(p.section==='3735'||p.section==='3735.1'):p.title==='30'&&p.section==='5502.1';}
  /* items: [{id,row,info,choice}] ; choice true/false is the visitor's own, undefined is ours */
  function decide(items){
    var best={},owner=function(kind){return items.filter(function(x){return whole(x.row,kind);}).reduce(function(b,x){return !b||heavier(x,b)?x:b;},null);},over={dui:owner('dui'),boat:owner('boat')};
    items.forEach(function(x){x.group=group(x.row);if(x.group&&(!best[x.group]||heavier(x,best[x.group])))best[x.group]=x;});
    items.forEach(function(x){
      var b=x.group&&best[x.group],o=x.group&&over[x.group.split('-')[0]];x.part=!!o;x.twin=o?o.id:b&&b!==x?b.id:null;
      x.counted=x.choice===undefined?!x.twin:x.choice;
    });
    return items;
  }

  function measure(item){
    var i=item.info,s=i.minimum.stack,f=i.minimum.fixed,r=i.range?i.range.sum:null;
    return {id:item.id,stack:s?s.with:null,law:s,maximum:i.limit,fixed:f,range:r,note:i.minimum.note||'',fine:fine(i.short.fine),probationFloor:f&&f.kind==='probation'?f.term:null};
  }
  function names(ids){return (ids.length===1?'charge ':'charges ')+(ids.length<3?ids.join(' and '):ids.slice(0,-1).join(', ')+' and '+ids[ids.length-1]);}
  function spell(t){return L.termText(t);}
  function yearsToo(t){var n=t.m;return t.d||t.h||n<24||n!==Math.floor(n)?spell(t):L.monthsText(n);}
  function rangeWords(lo,hi,less){
    var plain=!(lo.d||lo.h||hi.d||hi.h)&&lo.m===Math.floor(lo.m)&&hi.m===Math.floor(hi.m);
    if(L.inMonths(lo)===L.inMonths(hi))return yearsToo(lo);
    if(!plain){var a=spell(lo),b=spell(hi);return a+(/ plus /.test(a+b)?(less?', up to less than ':', up to '):less?' to less than ':' to ')+b;}
    var tail='';if(hi.m>=24){var y=function(n){return (Math.round(n/12*10)/10).toString();};tail=' ('+y(lo.m)+' to '+(less?'less than ':'')+y(hi.m)+' years)';}
    return lo.m+' to '+(less?'less than ':'')+hi.m+' months'+tail;
  }

  function total(items){
    decide(items);
    var on=items.filter(function(x){return x.counted;}),m=on.map(measure),out={counted:on.map(function(x){return x.id;}),left:items.filter(function(x){return !x.counted;}).map(function(x){return x.id;}),rows:[],forced:[],notes:[]};
    if(!on.length)return out;
    function parts(list,pick){return list.map(function(x){return {id:x.id,term:pick(x),stack:x.stack};});}
    function row(key,label,both,one,after,gaps){out.rows.push({key:key,label:label,together:one,apart:after,gaps:gaps||[],both:both||null});}

    /* the guideline range for the minimum */
    var need=m.filter(function(x){return !x.range;}),life=m.filter(function(x){return x.range&&x.range.life;}),conf=m.filter(function(x){return x.range&&x.range.lo;}),prob=m.filter(function(x){return x.range&&(x.range.probation||x.range.sanctions);});
    var openTop=conf.filter(function(x){return x.range.openTop;}),gaps=[];
    if(need.length)gaps.push('Choose a prior record score for '+names(need.map(function(x){return x.id;}))+'.');
    if(life.length){var words5=life.some(function(x){return x.fixed;})?'Life':'Life without parole on the matrix; see Details for current law';row('range','Guideline range for the minimum',null,words5,words5,gaps);}
    else if(conf.length){
      var lo=parts(conf,function(x){return inGuidelineMonths(x.range.lo);}),hi=parts(conf,function(x){return inGuidelineMonths(x.range.hi||x.range.lo);});
      var up=openTop.length?' or more':'',a=together(lo),b=together(hi),c=apart(lo),d=apart(hi),anyLess=conf.some(function(x){return x.range.less;});
      row('range','Guideline range for the minimum',null,rangeWords(a,b,belowTop(conf))+up,rangeWords(c,d,anyLess)+up,gaps);
      out.minimum={together:[a,b],apart:[c,d]};
    }else if(gaps.length)row('range','Guideline range for the minimum',null,'—','—',gaps);
    if(prob.length&&!life.length){
      var plo=parts(prob,function(x){return {y:0,m:x.range.sanctions?0:x.range.probation,d:0,h:0};}),phi=parts(prob,function(x){return {y:0,m:x.range.probation,d:0,h:0};});
      var pa=together(plo),pb=together(phi),pc=apart(plo),pd=apart(phi);
      if(L.inMonths(pd)>0){row('probation','Probation in the guideline ranges',null,rangeWords(pa,pb),rangeWords(pc,pd));out.probation=[pb,pd];}
      else if(!conf.length)row('range','Guideline range',null,'Restorative sanctions, such as a fine, restitution or community service','The same for each charge',gaps);
    }

    /* mandatory minimums the charges carry by themselves */
    var jail=m.filter(function(x){return x.fixed&&(x.fixed.kind==='jail'||x.fixed.jailToo);}),lifeMin=m.filter(function(x){return x.fixed&&x.fixed.kind==='life';}),toLife=m.filter(function(x){return x.fixed&&x.fixed.kind==='years-to-life';}),pf=m.filter(function(x){return x.probationFloor;});
    var jp=parts(jail,function(x){return L.term(x.fixed.jailToo||x.fixed.term);}).concat(parts(toLife,function(x){return L.term(x.fixed.term);}));
    var judged=m.filter(function(x){return x.note;}).map(function(x){return x.id;}),ng=judged.length?['Not counting '+names(judged)+', where the minimum depends on the court’s own assessment.']:[];
    if(lifeMin.length)row('minimum','Mandatory minimum',null,'Life','Life',ng);
    else if(jp.length||pf.length){
      var words=function(how){var t=jp.length?spell(how(jp))+(toLife.length?' to life':''):'',p=pf.length?spell(how(parts(pf,function(x){return L.term(x.probationFloor);})))+' of probation':'';return t&&p?t+', and '+p:t||p;};
      row('minimum','Mandatory minimum',null,words(together),words(apart),ng);
      out.floor=jp.length?{together:together(jp),apart:apart(jp)}:null;
    }else{var no=judged.length===m.length?'Depends on the court’s assessment':'None on these charges by themselves';row('minimum','Mandatory minimum',null,no,no,judged.length===m.length?[]:ng);}

    /* the longest sentence the law allows */
    var known=m.filter(function(x){return x.maximum.term;}),lifeMax=m.filter(function(x){return x.maximum.life;}),open=m.filter(function(x){return x.maximum.unknown;}),mg=[];
    if(open.length)mg.push('Not counting '+names(open.map(function(x){return x.id;}))+'. The maximum there depends on a fact or on another crime.');
    m.filter(function(x){return x.maximum.other;}).forEach(function(x){mg.push('Charge '+x.id+' counts as '+x.maximum.plain+'. It is '+x.maximum.other.mostWords+' if '+x.maximum.other.fact+'.');});
    if(lifeMax.length)row('maximum','Maximum',null,'Life','Life',mg);
    else if(known.length){var mp=parts(known,function(x){return x.maximum.term;});row('maximum','Maximum',null,spell(together(mp)),spell(apart(mp)),mg);out.maximum={together:together(mp),apart:apart(mp)};}
    else row('maximum','Maximum',null,'Depends on the facts','Depends on the facts',mg.slice(0,open.length?0:undefined));

    /* fines are set charge by charge, so they add up either way */
    var fk=m.filter(function(x){return x.fine&&!x.fine.perDay;}),fd=m.filter(function(x){return x.fine&&x.fine.perDay;}),fu=m.filter(function(x){return !x.fine;}),fg=[];
    if(fd.length)fg.push('Not counting '+names(fd.map(function(x){return x.id;}))+', where the fine runs by the day.');
    m.filter(function(x){return x.fine&&x.fine.other;}).forEach(function(x){fg.push('Charge '+x.id+' counts as '+money(x.fine.high)+'. Its details show when it can differ.');});
    if(fu.length)fg.push('Not counting '+names(fu.map(function(x){return x.id;}))+', where the fine depends on the facts.');
    if(fk.length){
      var low=fk.reduce(function(t,x){return t+x.fine.low;},0),high=fk.reduce(function(t,x){return t+x.fine.high;},0),more=fk.some(function(x){return x.fine.open;});
      row('fine','Fines, added together',(low===high?money(low):low?money(low)+' to '+money(high):'Up to '+money(high))+(more?', or more':''),null,null,fg);
      out.fine={low:low,high:high,open:more};
    }else row('fine','Fines, added together','Depends on the facts',null,null,fd.length?fg:[]);

    out.forced=m.filter(function(x){return x.stack==='all';}).map(function(x){return {id:x.id,law:x.law};});
    if(m.filter(function(x){return x.stack==='death';}).length>1)out.deaths=m.filter(function(x){return x.stack==='death';}).map(function(x){return x.id;});
    return out;
  }

  /* Rules the added charges bring into play. Each entry: words, statute or case, link. */
  function rules(items,t){
    var on=items.filter(function(x){return x.counted;}),out=[],p={};
    items.forEach(function(x){p[x.id]=L.identify(x.row);});
    function add(words,cite,url){out.push({text:words,cite:cite||'',url:url||''});}
    t.forced.forEach(function(f){add('Charge '+f.id+' must run after the other sentences, so it is added in both columns'+(/3804/.test(f.law.cite)?', unless the law merges it with another charge':'')+'.',f.law.cite,f.law.url);});
    if(t.deaths)add('The mandatory terms on '+names(t.deaths)+' must run one after another, so they are added together in both columns.',on.filter(function(x){return x.id===t.deaths[0];})[0].info.minimum.stack.cite,on.filter(function(x){return x.id===t.deaths[0];})[0].info.minimum.stack.url);
    on.forEach(function(x){if(x.info.minimum.after)add('Charge '+x.id+': '+x.info.minimum.after.text.charAt(0).toLowerCase()+x.info.minimum.after.text.slice(1),x.info.minimum.after.cite,x.info.minimum.after.url);});
    var burglary=on.filter(function(x){return p[x.id].title==='18'&&p[x.id].section==='3502';}),lesser=on.filter(function(x){return !/^F-[12]|^Murder|^H/.test(String(x.row.grade||''))&&!(p[x.id].title==='18'&&p[x.id].section==='3502');});
    if(burglary.length&&lesser.length)add((lesser.length===1?'If charge '+lesser[0].id+' is the crime intended in the burglary, it':'If the crime intended in the burglary is among '+names(lesser.map(function(x){return x.id;}))+', it')+' brings no separate sentence, because it is not a first- or second-degree felony.','18 Pa.C.S. § 3502(d)',link('18','3502'));
    var started=on.filter(function(x){return x.row.adjustments&&x.row.adjustments.inchoate||/Inchoate/.test(p[x.id].cite)||/^90[123]/.test(p[x.id].key)&&p[x.id].title==='18';});
    if(started.length>1)add('A person can be convicted of only one attempt, solicitation or conspiracy aimed at the same crime. Check '+names(started.map(function(x){return x.id;}))+'.','18 Pa.C.S. § 906',link('18','906'));
    var use=on.filter(function(x){return /^780-113\(a\)\((?:16|31)\)/.test(p[x.id].key);}),sell=on.filter(function(x){return /^780-113\(a\)\(30\)/.test(p[x.id].key);});
    if(use.length&&sell.length)add('Simple possession is part of possession with intent to deliver. If '+names(use.concat(sell).map(function(x){return x.id;}).sort(function(a,b){return a-b;}))+' involve the same drugs, uncheck '+names(use.map(function(x){return x.id;}))+'.','42 Pa.C.S. § 9765',link('42','9765'));
    var three=on.filter(function(x){return L.tierThree(x.row);});
    if(three.length)add('A conviction on '+(three.length===1?'charge ':'any of ')+(three.length===1?three[0].id:names(three.map(function(x){return x.id;})))+' adds three years of probation after every other sentence. It is not in the totals.','42 Pa.C.S. § 9718.5',link('42','9718.5'));
    else if(t.minimum&&!t.rows.some(function(r){return r.together==='Life';})&&L.inMonths(t.minimum.apart[1])>=48)add('If the total minimum in state prison is four years or more, 12 months of reentry supervision comes after it. That is not in the totals.','61 Pa.C.S. § 6137.2',link('61','6137.2'));
    if(t.probation&&L.inMonths(t.probation[1])>60)add('The guidelines encourage judges to keep total probation to five years or less.','204 Pa. Code § 303a.7(e)','');
    return out;
  }
  /* Minimums that depend on a fact. They are listed, not counted. */
  function conditions(items){
    var out=[];
    items.filter(function(x){return x.counted;}).forEach(function(x){
      x.info.minimum.when.forEach(function(w){out.push({id:x.id,text:w.text,cite:w.cite,url:w.url});});
      if(x.info.short.violentPriorNote)out.push({id:x.id,text:'At least 10 years if the person had already been convicted of a crime of violence, or at least 25 years with two or more.',cite:'42 Pa.C.S. § 9714(a)',url:link('42','9714')});
    });
    var seen=[];
    out.forEach(function(w){var s=seen.filter(function(q){return q.text===w.text&&q.cite===w.cite;})[0];if(s)s.ids.push(w.id);else seen.push({ids:[w.id],text:w.text,cite:w.cite,url:w.url});});
    return seen;
  }
  function twinNote(item){
    var g=item.group||'',boat=/^boat/.test(g);
    if(!item.twin)return null;
    if(item.part)return {text:(boat?'Boating':'Driving')+' under the influence is part of charge '+item.twin+', so from the same '+(boat?'accident':'crash')+' it brings no separate sentence. Check the box if it was a separate '+(boat?'trip':'drive')+'.',cite:boat?'42 Pa.C.S. § 9765':CASE.part.cite,url:boat?link('42','9765'):CASE.part.url};
    if(/^scene/.test(g))return {text:'One crash brings one sentence for leaving the scene, however many people were hurt, so only charge '+item.twin+' is counted. Check the box if it was a separate crash.',cite:CASE.scene.cite,url:CASE.scene.url};
    return {text:'One '+(boat?'trip':'drive')+' normally brings one sentence for driving '+(boat?'a boat ':'')+'under the influence, so only charge '+item.twin+' is counted. Check the box if it was a separate '+(boat?'trip':'drive')+'.',cite:boat?'42 Pa.C.S. § 9765':CASE.dui.cite,url:boat?link('42','9765'):CASE.dui.url};
  }
  return {total:total,rules:rules,conditions:conditions,twinNote:twinNote,fine:fine,group:group,rangeWords:rangeWords,names:names};
}));

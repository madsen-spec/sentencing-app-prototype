/* One charge's legal limit and mandatory minimum, and its guideline range held between the two.
 * Pure: no DOM, storage, requests or cross-charge totals. It reads the penalty engine's result; it sets no new grade or score.
 *  - A minimum may not pass half of the maximum: 42 Pa.C.S. § 9756(b)(1); 204 Pa. Code §§ 303a.5(c)(2)(iii), 303a.6(c)(5).
 *  - Probation may not run past the maximum: 42 Pa.C.S. § 9754(a).
 *  - A mandatory minimum controls over a lower range: 204 Pa. Code §§ 303a.3(c)(1), 303a.6(d)(5).
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SGChargeLimits=factory();
}(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var LAW={
    half:{cite:'42 Pa.C.S. § 9756(b)(1)',url:link('42','9756')},
    probation:{cite:'42 Pa.C.S. § 9754(a)',url:link('42','9754')},
    floor:{cite:'204 Pa. Code § 303a.3(c)(1)',url:'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/chap303atoc.html'}
  };
  function link(title,section){var s=String(section).split('.');return 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/'+title+'/00.'+String(Math.floor(Number(s[0])/100)).padStart(3,'0')+'.'+String(Number(s[0])%100).padStart(3,'0')+'.'+String(s[1]||0).padStart(3,'0')+'..HTM';}
  function text(v){return v==null?'':String(v);}
  function money(n){return '$'+Number(n).toLocaleString('en-US');}
  function identify(row){
    var e=row.entry||{},m=text(e.cite).match(/^(\d+)\s.*?§§?\s*([\d.-]+)(.*)$/);
    return {title:m?m[1]:'',section:m?m[2]:'',key:m?(m[2]+m[3]).replace(/\s/g,''):'',cite:text(e.cite),src:text(e.src),ogs:text(row.ogs||e.ogs),grade:text(row.grade||e.cls),desc:(e.parentDescription?e.parentDescription+' — ':'')+text(e.desc)};
  }

  /* ---------- terms: {y,m,d,h}; hours and days stay in the statute's own unit ---------- */
  function term(t){return {y:t&&t.y||0,m:t&&t.m||0,d:t&&t.d||0,h:t&&t.h||0};}
  function inMonths(t){t=term(t);return t.y*12+t.m+t.d/30+t.h/720;}
  function unit(n,word){return n+' '+word+(n===1?'':'s');}
  function join(parts){return parts.length<2?parts.join(''):parts.length===2?parts.join(' and '):parts.slice(0,-1).join(', ')+' and '+parts[parts.length-1];}
  function termText(t){
    t=term(t);var whole=Math.floor(t.m),days=t.d+Math.round((t.m-whole)*30),x=[],rest=[];
    if(t.y)x.push(unit(t.y,'year'));if(whole)x.push(unit(whole,'month'));if(days)rest.push(unit(days,'day'));if(t.h)rest.push(unit(t.h,'hour'));
    /* "1 month and 90 days" reads oddly, so a sum like that keeps its two parts: "90 days plus 1 month". */
    if(x.length&&days>=30)return days>(t.y*12+whole)*30?join(rest)+' plus '+join(x):join(x)+' plus '+join(rest);
    return join(x.concat(rest))||'0 months';
  }
  /* A length in months, with years once it reaches two of them, as the cards already print it. */
  function years(n){var r=(Math.round(n/12*10)/10).toString();return r+(r==='1'?' year':' years');}
  function monthsText(n){return n!==Math.floor(n)?unit(Math.round(n*30),'day'):n>=24?unit(n,'month')+' ('+years(n)+')':unit(n,'month');}

  /* ---------- the legal limit ---------- */
  function limit(shown,maximum,row){
    var v=text(shown).trim(),x=maximum||{},m=v.match(/^Up to (\d+(?:\.\d+)?) (years?|months?|days?)$/i);
    function known(n,u,other){var t={};t[u.charAt(0)]=n;return {months:u==='year'?n*12:u==='month'?n:n/30,term:term(t),plain:unit(n,u),adjective:n+'-'+u,other:other||null};}
    if(x.either)return known(x.either.least/12,'year',x.either);
    if(x.months)return known(Number(x.adjective.split('-')[0]),x.adjective.split('-')[1]);
    if(x.life||/^Life imprisonment/i.test(v))return {life:true,months:null,plain:'life'};
    if(m)return known(Number(m[1]),m[2].toLowerCase().replace(/s$/,''));
    var e=row&&row.entry,under=e&&(/underlying|corresponding/i.test(text(e.cls))||/^18 Pa\.C\.S\. § (?:90[123]|2710|2717|3311)(?!\d|\.)/.test(text(e.cite)));
    return {months:null,unknown:true,why:under?'This charge takes its maximum from the underlying crime, so this range has not been checked against a legal limit.':e?'This charge’s legal limit depends on a fact, so this range has not been checked against it.':row&&row.grade?'An unlisted offense’s own statute sets its legal limit, so this range has not been checked against it.':'No offense is chosen, so this range has not been checked against a legal limit.'};
  }

  /* ---------- the mandatory minimum ---------- */
  var DUI={A1:{m:6},A2:{d:5},A3:{d:10},B1:{h:48},B2:{d:30},B3:{d:90},B4:{y:1},C1:{h:72},C2:{d:90},C3:{y:1}};
  var DUI_CITE={A1:'(a)(1)',A2:'(a)(2)',A3:'(a)(3)',B1:'(b)(1)',B2:'(b)(2)',B3:'(b)(3)',B4:'(b)(4)',C1:'(c)(1)',C2:'(c)(2)',C3:'(c)(3)'};
  var BOAT_CITE={A1:'(1)(i)',A2:'(1)(ii)',A3:'(1)(iii)',B1:'(2)(i)',B2:'(2)(ii)',B3:'(2)(iii)',B4:'(2)(iv)',C1:'(3)(i)',C2:'(3)(ii)',C3:'(3)(iii)'};
  var PASSENGER={
    1:{term:null,text:'Because a passenger was under 18, the court must also impose a fine of at least $1,000 and 100 hours of community service.'},
    2:{term:{m:1},text:'Because a passenger was under 18, the court must also impose 1 to 6 months in jail and a fine of at least $2,500.'},
    3:{term:{m:6},text:'Because a passenger was under 18, the court must also impose 6 months to 2 years in jail.'}
  };
  /* The Commission's boating lines name the tier, the offense number and any passenger under 18. */
  function boat(p){
    if(p.title!=='30'||p.section!=='5502')return null;
    var n=p.desc.match(/\((\d)(?:st|nd|rd|th)(?:\/subsq)?\s+off\)/i),k=p.desc.match(/(\d)(?:st|nd|rd|th)(?:\/subsq)?\s+(?:violation involving )?minor/i);
    if(!n)return null;
    var tier=/refused testing/i.test(p.desc)||/^5502\(a\.[23]\)/.test(p.key)?'C':/accident/i.test(p.desc)||/^5502\(a\.[14]\)/.test(p.key)?'B':'A',most=tier==='B'?4:3;
    return {tier:tier,offense:Number(n[1]),branch:tier+Math.min(Number(n[1]),most),passenger:k?Math.min(Number(k[1]),3):null};
  }
  function minimum(row,raw){
    var p=identify(row),out={fixed:null,when:[],stack:null,after:null},s=p.section,k=p.key,d=p.desc;
    var attempt=!!(row.adjustments&&row.adjustments.inchoate)||/Inchoate/.test(p.cite)||/attempt\/solicitation\/conspiracy/i.test(d);
    raw=raw||{};
    function fixed(kind,t,words,cite,url,more){out.fixed={kind:kind,term:t?term(t):null,text:words,cite:cite,url:url,more:more||[]};}
    function when(words,cite,url){out.when.push({text:words,cite:cite,url:url});}
    function prison(t,cite,url,more){fixed('jail',t,'At least '+termText(t)+' in prison.',cite,url,more);}
    function under(branch,passenger,offense,cite,url,home){
      var t=term(DUI[branch]),extra=passenger?PASSENGER[passenger]:null,more=extra?[extra.text]:[],one=t.y?t.y+'-year':t.d?t.d+'-day':t.h+'-hour';
      if(branch==='A1')fixed('probation',{m:6},'6 months of probation; no jail required.',cite,url,more);
      else{
        fixed('jail',t,home&&offense<=3?one+' mandatory minimum. Instead of jail, the court may order probation with restrictive DUI conditions, such as house arrest with electronic monitoring, for at least that long, after a drug and alcohol assessment. This lookup does not decide whether that option is available.':'At least '+(t.h?t.h+' consecutive hours':termText(t))+' in jail.',cite,url,more);
      }
      if(extra&&extra.term){
        if(branch==='A1')out.fixed.jailToo=term(extra.term);
        else ['y','m','d','h'].forEach(function(u){out.fixed.term[u]+=extra.term[u]||0;});
      }
    }
    if(p.title==='75'&&s==='3802'&&raw.branch&&DUI[raw.branch]){
      var inf=raw.inferred||{},n=inf.offenseNumber||(inf.postDiversion?2:1);
      under(raw.branch,inf.minorOccupantViolation?Math.min(inf.minorOccupantViolation,3):null,n,'75 Pa.C.S. § 3804'+DUI_CITE[raw.branch]+(inf.minorOccupantViolation?', (c.1)('+Math.min(inf.minorOccupantViolation,3)+')':''),link('75','3804'),true);
      if(inf.offenseNumber>=3)out.stack={with:'all',cite:'75 Pa.C.S. § 3804(c.2)',url:link('75','3804')};
      return out;
    }
    var b=boat(p);
    if(b){under(b.branch,b.passenger,b.offense,'30 Pa.C.S. § 5502(c.1)'+BOAT_CITE[b.branch]+(b.passenger?', (5)':''),link('30','5502'),false);return out;}
    if(p.title==='75'){
      if(s==='1543'&&/^1543\(b\)(?:\(1\)\(iii\)|\(1\.1\)\((?:ii|iii)\))$/.test(k)){
        var two=/\(1\.1\)\(iii\)$/.test(k);
        fixed('jail',two?{y:2}:{m:6},'At least '+(two?'2 years':'6 months')+' of imprisonment. For some DUI-related suspended-license convictions, the court may use restrictive probation, such as house arrest with electronic monitoring, for all or part of the minimum term after a drug and alcohol assessment. The conviction history and the county program matter. This lookup cannot determine eligibility (42 Pa.C.S. § 9763(a), (c)).','75 Pa.C.S. § 1543(b)'+(two?'(1.1)(iii)':/1\.1/.test(k)?'(1.1)(ii)':'(1)(iii)'),link('75','1543'));
      }
      if(k==='3735(a)(1)(i)'){prison({y:3},'75 Pa.C.S. § 3735(a)(2)',link('75','3735'),['The court must impose a separate three-year term for each death, one after another.']);out.stack={with:'death',cite:'75 Pa.C.S. § 3735(a)(2)',url:link('75','3735')};}
      if(k==='3735(a)(1)(ii)'){fixed('jail',{y:5},'At least 5 years in prison with one qualifying earlier offense, or at least 7 years with two or more or with an earlier conviction for DUI after diversion.','75 Pa.C.S. § 3735(a)(3)',link('75','3735'),['The court must impose a separate term for each death, one after another.']);out.stack={with:'death',cite:'75 Pa.C.S. § 3735(a)(3)',url:link('75','3735')};}
      if(s==='3742'&&/\(death\)/i.test(d))prison({y:3},'75 Pa.C.S. § 3742(b)(3)(i)',link('75','3742'));
      if(s==='3742'&&/\(SBI\)/i.test(d))fixed('jail',{d:90},'At least 90 days in jail.','75 Pa.C.S. § 3742(b)(2)',link('75','3742'));
      if(/^3808\(a\)\(2\)/.test(k))fixed('jail',{d:90},'At least 90 days in jail.','75 Pa.C.S. § 3808(a)(2)',link('75','3808'));
      return out;
    }
    if(p.title==='30'){
      if(s==='5502.1'){prison({y:3},'30 Pa.C.S. § 5502.1(a)',link('30','5502.1'),['The court must impose a separate three-year term for each death, one after another.']);out.stack={with:'death',cite:'30 Pa.C.S. § 5502.1(a)',url:link('30','5502.1')};}
      return out;
    }
    if(p.title==='35'){
      var act='https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1972/0/0064..HTM';
      if(/^780-113\(a\)\(38\)/.test(k)&&!attempt)prison({y:2},'35 P.S. § 780-113(k)',act);
      else if(/^780-113\(a\)\(30\)/.test(k)&&(raw.mandatory||[]).some(function(x){return /780-113\(k\)/.test(text(x.cite));})&&!attempt)when('At least 2 years if the conviction is for manufacturing methamphetamine or amphetamine.','35 P.S. § 780-113(k)',act);
      if(p.src!=='unpub'&&/hazardous waste/i.test(d))when('At least 2 years if the court imposes a prison term.','35 P.S. § 6018.606('+(p.grade==='F-1'?'g':'f')+')','https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1980/0/0097..HTM');
      if(/hazardous air pollutant/i.test(d))when('At least 2 years if the court imposes a prison term.','35 P.S. § 4009(c)(1)','https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1959/0/0787..HTM');
      return out;
    }
    if(p.title!=='18')return out;
    var ch=link('18','1102'),young=link('18','1102.1');
    if(/^H[1-6]$/.test(p.ogs)&&!attempt){
      if(p.ogs==='H6')fixed('life',null,s==='2604'?'Life imprisonment.':'Life imprisonment, or death in a qualifying case.','18 Pa.C.S. § 1102(a)'+(s==='2604'?'(2)':'(1)'),ch);
      if(p.ogs==='H4')fixed('years-to-life',{y:35},'At least 35 years to life, or life without parole.','18 Pa.C.S. § 1102.1(a)(1)',young);
      if(p.ogs==='H2')fixed('years-to-life',{y:25},'At least 25 years to life, or life without parole.','18 Pa.C.S. § 1102.1(a)(2)',young);
      if(p.ogs==='H3')fixed('years-to-life',{y:30},'At least 30 years to life.','18 Pa.C.S. § 1102.1(c)(1)',young);
      if(p.ogs==='H1')fixed('years-to-life',{y:20},'At least 20 years to life.','18 Pa.C.S. § 1102.1(c)(2)',young);
      if(p.ogs==='H5'){
        if(s==='2716')fixed('life',null,'Life imprisonment.','18 Pa.C.S. § 2716(c)(2)',link('18','2716'));
        else out.note=s==='2704'?'Depends on the special murder-equivalent sentencing rule.':'No automatic life without parole; the court must assess individual culpability (Commonwealth v. Lee).';
      }
      return out;
    }
    if(s==='2717'||s==='3311')when('At least 10 years if the underlying crime was a first-degree felony and the person has an earlier conviction for a crime of violence, or at least 25 years with two or more.','42 Pa.C.S. § 9714(a), (g)',link('42','9714'));
    /* An attempt, solicitation or conspiracy can still count: 42 Pa.C.S. § 9799.14 lists them. */
    function repeatOffender(){if((raw.mandatory||[]).some(function(x){return /§ 9718\.2/.test(text(x.cite));}))when((s==='3012'?'If the case involves sexual servitude: at':'At')+' least 25 years if the person has an earlier conviction for a sexual offense that requires registration, or life with two or more from separate events.','42 Pa.C.S. § 9718.2(a)',link('42','9718.2'));}
    if(attempt){repeatOffender();return out;}
    var kids=link('42','9718');
    if(k==='2502(c)'){
      if(/victim <13/i.test(d)){prison({y:15},'42 Pa.C.S. § 9718(a)(2)',kids);out.stack={with:'all',cite:'42 Pa.C.S. § 9711.1(c)',url:link('42','9711.1')};}
      else when('At least 15 years if the victim was under 13.','42 Pa.C.S. § 9718(a)(2)',kids);
    }
    if((raw.mandatory||[]).some(function(x){return /§ 9715/.test(text(x.cite));}))when('Life imprisonment if the person has an earlier conviction for murder or voluntary manslaughter.','42 Pa.C.S. § 9715(a)',link('42','9715'));
    if(k==='2702(a)(1)')when('At least 2 years if the victim was under 16, or at least 5 years if the victim was under 13.','42 Pa.C.S. § 9718(a)(1)–(2)',kids);
    if(k==='2702(a)(4)')when('At least 2 years if the victim was under 16.','42 Pa.C.S. § 9718(a)(1)',kids);
    if(k==='2702.1(a)(1)')fixed('jail',{y:20},'At least 20 years in prison.','42 Pa.C.S. § 9719.1(a)',link('42','9719.1'));
    if(s==='2703')out.after={text:'This sentence must run after the one the person is already serving.',cite:'18 Pa.C.S. § 2703(b)',url:link('18','2703')};
    if(/^3121\([cd]\)$/.test(k))prison({y:10},'42 Pa.C.S. § 9718(a)(3)',kids);
    if(/^3121\(a\)\([1-5]\)$/.test(k))when('At least 10 years if the victim was under 16.','42 Pa.C.S. § 9718(a)(1)',kids);
    if(s==='3123'){if(/^3123\((?:a\)\(7|b|c)\)$/.test(k))prison({y:10},'42 Pa.C.S. § 9718(a)(1)',kids);else when('At least 10 years if the victim was under 16.','42 Pa.C.S. § 9718(a)(1)',kids);}
    if(s==='3125'){
      if(/of a child/i.test(d)||k==='3125(b)')prison({y:10},'42 Pa.C.S. § 9718(a)(3); 18 Pa.C.S. § 3125(b)',kids);
      else if(k==='3125(a)(7)')prison({y:5},'42 Pa.C.S. § 9718(a)(3)',kids);
      else if(/^3125\(a\)\([1-6]\)$/.test(k))when('At least 5 years if the victim was under 16.','42 Pa.C.S. § 9718(a)(1)',kids);
    }
    if(k==='5123(a)')prison({y:2},'18 Pa.C.S. § 5123(a.1)',link('18','5123'));
    if(s==='6111'&&/2nd\/subsq/i.test(d))when('At least 5 years if, at sentencing, the person has been convicted of another § 6111 offense, including one in the same case.','18 Pa.C.S. § 6111(h)',link('18','6111'));
    if(s==='6121'){prison({y:5},'18 Pa.C.S. § 6121(c)',link('18','6121'),['It is added to the sentence for the underlying crime and cannot run at the same time as any other term.']);out.stack={with:'all',cite:'18 Pa.C.S. § 6121(c)',url:link('18','6121')};}
    repeatOffender();
    return out;
  }

  /* Everything a card or a sheet needs about one charge, from the penalty engine's own answer. */
  function charge(row,cell){
    var g=typeof globalThis!=='undefined'?globalThis:self,raw=g.SGPenalties.analyze(row,row.penaltyFacts||{}),short=g.SGShortPenalties.summarize(row,raw),lim=limit(short.maximum,raw.maximum,row),min=minimum(row,raw);
    return {raw:raw,short:short,limit:lim,minimum:min,range:fit(cell,lim,min)};
  }

  /* Tier III sexual offenses carry three years of probation after everything else: 42 Pa.C.S. § 9718.5; the list is § 9799.14(d). */
  function tierThree(row){
    var p=identify(row),k=p.key;if(p.title!=='18')return false;
    return /^(?:2901\(a\.1\)|3121|3122\.1\(b\)|3123|3124\.1|3124\.2\(a\.1\)|3124\.2\(a\.4\)\(2\)|3125|3126\(a\)\(7\)|4302\(b\))/.test(k);
  }

  /* ---------- the range, held between the two ---------- */
  var STEP={C:3,D:6,E:9,F:12,H:24,G:12};
  function read(cellText){
    var t=text(cellText).replace(/\s\(\d+-\d+\)$/,''),m;
    if(/^LWOP/.test(t))return {kind:'life'};
    if((m=t.match(/^(\d+)-(<?)(\d+|SL)( \(RC\))?$/)))return {kind:'confinement',lo:+m[1],hi:m[3]==='SL'?null:+m[3],open:m[3]==='SL',less:m[2]==='<',rc:!!m[4]};
    if((m=t.match(/^(\d+)$/)))return {kind:'confinement',lo:+m[1],hi:+m[1],single:true};
    if((m=t.match(/^(\d+) P(?: \/ (\d+)(?:-(\d+))? RC)?$/)))return {kind:'probation',p:+m[1],rc:m[2]?[+m[2],+(m[3]||m[2])]:null};
    if((m=t.match(/^RS(?: - (\d+) P)?$/)))return {kind:'sanctions',p:m[1]?+m[1]:0};
    return {kind:'other'};
  }
  function rangeText(lo,hi,less){return less?unit(lo,'month')+' up to, but less than, '+unit(hi,'month'):hi>=24?lo+' to '+hi+' months ('+years(lo).replace(/ years?$/,'')+' to '+years(hi)+')':lo+' to '+hi+' months';}
  function fit(cell,lim,min){
    if(!cell)return null;
    var d=read(cell.text),level=cell.level,printed=text(cell.text).replace(/\s\(\d+-\d+\)$/,''),half=lim&&lim.months!=null?lim.months/2:null,most=lim&&lim.months!=null?lim.months:null;
    var need=min&&min.fixed||null,jail=need&&(need.kind==='jail'||need.kind==='years-to-life')?need.term:need&&need.jailToo||null,floor=jail?inMonths(jail):null,floorWords=jail?termText(jail):'',whole=jail&&!jail.d&&!jail.h,floorCount=whole?String(floor):floorWords,floorMonths=whole?unit(floor,'month'):floorWords;
    var r={printed:printed,big:printed,plain:null,changed:false,notes:[],aggravated:null,mitigated:null,sum:{},limit:'none',floor:'none'};
    function note(words,law){r.notes.push({text:words,cite:law?law.cite:'',url:law?law.url:''});}
    var other=lim&&lim.other;
    function also(over){if(other&&over)note('If '+other.fact+', the maximum is '+other.mostWords+' and that limit is '+monthsText(other.most/2)+'.',{cite:other.cite,url:other.url});}
    var NONE_HIGH='None. The mandatory minimum is higher.',NONE_LOW='None. The mandatory minimum is the lowest sentence allowed.';
    if(d.kind==='life'){r.sum={life:true};return r;}
    if(d.kind==='confinement'){
      var lo=d.lo,hi=d.open?half:d.hi,less=d.less,step=STEP[level],all=half!==null&&lo>=half&&!(lo===half&&(d.single||hi===half)),top=half!==null&&!all&&(d.open||hi>half);
      if(all){lo=hi=half;less=false;r.limit='all';}else if(top){hi=half;less=false;r.limit=d.open?'resolved':'top';}
      var known=hi!==null&&hi!==undefined;
      if(floor!==null){
        if(known&&(floor>hi||floor===hi||(less&&floor>=hi)))r.floor=floor===lo&&lo===hi?'none':'all';
        else if(floor>lo)r.floor='part';
      }
      var loText=r.floor==='part'?(jail.y||jail.m)&&!jail.d&&!jail.h?String(inMonths(jail)):floorWords:String(lo);
      r.changed=r.limit!=='none'||r.floor!=='none';
      if(r.floor==='all'){r.big='At least '+floorWords;r.plain='';}
      else if(r.limit==='all'){r.big=monthsText(half);r.plain='';}
      else if(r.changed&&known){
        var spelled=r.floor==='part'&&/\D/.test(loText),days=hi!==Math.floor(hi),hiText=days?monthsText(hi):unit(hi,'month');
        r.big=spelled||days?(spelled?loText:unit(lo,'month'))+(/ plus /.test(loText)?', up to ':' to ')+(less?'less than ':'')+hiText+(d.rc?' (RC)':''):loText+'-'+(less?'<':'')+hi+(d.rc?' (RC)':'');
        r.plain=spelled||days?'':rangeText(r.floor==='part'?floor:lo,hi,less);
        if(d.rc)r.plain+=(r.plain?'; ':'')+'RC: probation with restrictive conditions is an alternative';
      }else if(r.changed){r.big=loText+' and up';r.plain='';}
      if(r.limit==='all')note('The matrix prints '+printed+'. The law allows a minimum of no more than '+monthsText(half)+' on this charge, half of its '+lim.adjective+' maximum.',LAW.half);
      if(r.limit==='top')note('The matrix prints '+printed+'. The range stops at '+monthsText(half)+', the longest minimum the law allows on this charge: half of its '+lim.adjective+' maximum.',LAW.half);
      if(r.limit==='resolved')note('SL on the matrix is this charge’s legal limit: '+monthsText(half)+', half of its '+lim.adjective+' maximum.',LAW.half);
      also(r.limit!=='none');
      if(lim&&lim.unknown)note(lim.why);
      if(r.floor==='all')note((r.limit==='all'||r.limit==='top'?'':'The matrix prints '+printed+'. ')+'This charge’s mandatory minimum is higher, so it controls.',LAW.floor);
      if(r.floor==='part')note('The range starts at '+floorWords+', this charge’s mandatory minimum.',LAW.floor);
      // Aggravated: up to the level's step above the printed top, never past the limit. § 303a.6(c).
      var a0=d.open?null:d.hi,a1=a0===null?null:a0+step,general='Up to '+step+' months above the top of the standard range';
      if(level==='G')r.aggravated='None. The standard range already includes the statutory limit.';
      else if(d.open)r.aggravated=half===null?'none above the statutory limit (§ 303a.6(c)(5))':'None. The range already reaches the legal limit, '+monthsText(half)+'.';
      else if(half!==null&&(a0>half||(a0===half&&!less)))r.aggravated='None. The range already reaches the legal limit, '+monthsText(half)+'.';
      else if(half!==null&&a0===half)r.aggravated=monthsText(half)+', the legal limit';
      else if(floor!==null&&floor>=a1)r.aggravated=NONE_HIGH;
      else if(floor!==null&&half!==null&&floor>=half)r.aggravated=monthsText(half)+', the legal limit';
      else if(level==='H'||d.less||d.single)r.aggravated=general+(half!==null&&a1>half?', but never past the legal limit, '+monthsText(half)+'.':'.');
      else r.aggravated=(floor!==null&&floor>a0?floorCount:'more than '+a0)+' up to '+(half!==null&&a1>half?monthsText(half)+', the legal limit':unit(a1,'month'));
      // Mitigated: the same step below the printed bottom, never under a mandatory minimum. § 303a.6(d).
      var b0=d.lo-step,least=half===null?d.lo:Math.min(d.lo,half);
      if(floor!==null&&floor>=least)r.mitigated=NONE_LOW;
      else if(level==='C'&&d.lo<=3)r.mitigated=floor!==null?floorMonths+' or more but less than '+unit(d.lo,'month'):'RS (restorative sanctions)';
      else if(half!==null&&b0>=half)r.mitigated='Also held to the legal limit, '+monthsText(half)+'.';
      else if(half!==null&&d.lo>half)r.mitigated=(floor!==null&&floor>b0?floorMonths:unit(b0,'month'))+' or more, up to '+monthsText(half)+', the legal limit';
      else if(level==='G'||level==='H')r.mitigated='Up to '+step+' months below the bottom of the standard range'+(floor!==null&&floor>b0?', but never under '+floorWords+', the mandatory minimum.':'.');
      else r.mitigated=(floor!==null&&floor>b0?floorMonths:unit(b0,'month'))+' or more but less than '+unit(d.lo,'month');
      r.sum=r.floor==='all'?{lo:jail,hi:jail,atLeast:true}:{lo:r.floor==='part'?jail:{m:lo},hi:known?{m:hi}:null,less:less,openTop:!known};
      return r;
    }
    if(d.kind==='probation'||d.kind==='sanctions'){
      var p=d.p,cut=most!==null&&p>most,q=cut?most:p,prob=need&&need.kind==='probation'?inMonths(need.term):null,rc=d.rc,rcCut=rc&&most!==null&&rc[1]>most;
      if(rcCut)rc=[Math.min(rc[0],most),most];
      if(prob!==null&&q<prob){q=prob;r.floor='part';}
      if(jail){r.floor='all';r.big='At least '+floorWords;r.plain='';r.changed=true;}
      else if(cut||rcCut||r.floor==='part'){
        r.changed=true;r.limit=cut?'all':rcCut?'top':'none';
        var rcWords=rc?(rc[0]===rc[1]?monthsText(rc[0]):rc[0]===Math.floor(rc[0])&&rc[1]===Math.floor(rc[1])?rc[0]+'-'+rc[1]+' months':monthsText(rc[0])+' to '+monthsText(rc[1])):'';
        r.big=q===Math.floor(q)?(d.kind==='sanctions'&&r.floor!=='part'?'RS - ':'')+q+' P'+(rc?' / '+(rc[0]===Math.floor(rc[0])&&rc[1]===Math.floor(rc[1])?(rc[0]===rc[1]?rc[0]:rc[0]+'-'+rc[1])+' RC':rcWords+' RC'):''):monthsText(q)+' of probation';
        r.plain=(d.kind==='sanctions'&&r.floor!=='part'?'Restorative sanctions (RS) up to ':'')+monthsText(q)+' of probation'+(rc?', with '+rcWords+' of restrictive conditions (RC)':'');
      }
      if(jail)note('The matrix prints '+printed+'. This charge’s mandatory minimum is higher, so it controls'+(cut?', and probation cannot run longer than the charge’s '+lim.adjective+' maximum':'')+'.',LAW.floor);
      else if(cut)note('The matrix prints '+printed+'. Probation cannot run longer than this charge’s '+lim.adjective+' maximum.',LAW.probation);
      if(r.floor==='part'&&!cut)note('The matrix prints '+printed+'. This charge’s mandatory minimum is higher, so it controls.',LAW.floor);
      if(!jail&&(cut||rcCut)&&other)note('If '+other.fact+', the maximum is '+other.mostWords+'.',{cite:other.cite,url:other.url});
      if(lim&&lim.unknown&&p>0)note(lim.why);
      var add=level==='B'?6:3,up=p+add,more=d.rc?' Confinement or restrictive conditions longer than the cell designates is a procedural departure.':'';
      if(jail)r.aggravated=NONE_HIGH;
      else if(most!==null&&p>=most)r.aggravated='None. Probation is already at this charge’s '+lim.adjective+' maximum.';
      else r.aggravated=(p?'More than '+p+' up to ':'Up to ')+(most!==null&&up>most?monthsText(most)+' of general probation, this charge’s maximum':up+' months of general probation')+(more?'.'+more:'');
      if(jail||prob!==null&&prob>=q)r.mitigated=NONE_LOW;
      else if(level==='A')r.mitigated='None. The bottom of the range is restorative sanctions.';
      else if(most!==null&&p-6>=most)r.mitigated='Also held to this charge’s '+lim.adjective+' maximum.';
      else{
        r.mitigated=p===6?'Restorative sanctions or less than 6 months of general probation':(p-6)+' months or more'+(cut?', up to '+monthsText(most)+', this charge’s maximum':' but less than '+p+' months of general probation');
        if(d.rc&&d.rc[0]===1)r.mitigated+='. A 1-month restrictive-condition minimum can drop to none.';
      }
      r.sum=jail?{lo:jail,hi:jail,atLeast:true}:{probation:q,sanctions:d.kind==='sanctions'};
      return r;
    }
    return r;
  }
  return {identify:identify,charge:charge,limit:limit,minimum:minimum,fit:fit,boat:boat,tierThree:tierThree,termText:termText,monthsText:monthsText,inMonths:inMonths,term:term,read:read,money:money,law:LAW,link:link};
}));

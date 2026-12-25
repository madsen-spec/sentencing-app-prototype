/* Figures and dates that the listed grade alone does not give, each read in the current statute on December 22, 2026.
 * Pure: it adjusts the penalty engine's result for the lines named here and touches nothing else.
 *  short  – the words the card shows      either – two possible limits and the fact that decides between them
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./limits.js'));
  else root.SGStatuteCorrections=factory(root.SGChargeLimits);
}(typeof self!=='undefined'?self:this,function(L){
  'use strict';
  var money=L.money,link=L.link;
  var ACT={waste:'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1980/0/0097..HTM',air:'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1959/0/0787..HTM',water:'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1937/0/0394..HTM'};
  function years(n){return n+(n===1?' year':' years');}
  function span(lo,hi,tail){return (lo?money(lo)+' to ':'Up to ')+money(hi)+(tail||'');}
  function source(r,cite,url){r.sources=(r.sources||[]).concat([{cite:cite,url:url}]);}
  function setFine(r,words,cite,url){r.fine=r.fine||{};r.fine.short=words;r.fine.minimum=words;r.fine.maximum=words;source(r,cite,url);r.overrides.push({text:'Fine for this charge: '+words.charAt(0).toLowerCase()+words.slice(1)+'.',cite:cite,url:url,status:'offense-specific'});}
  function setMaximum(r,n,unit,more,cite,url){
    r.maximum={text:'Up to '+n+' '+unit+(n===1?'':'s'),note:'',short:'Up to '+n+' '+unit+(n===1?'':'s')+(more?more:'')};
    r.maximum.months=unit==='year'?n*12:n;r.maximum.adjective=n+'-'+unit;source(r,cite,url);
  }
  /* The base limit, and the longer one that a named fact would allow. */
  function setEither(r,least,most,fact,cite,url){
    r.maximum={text:'Up to '+years(least),note:'',short:'Up to '+years(least)+', or up to '+most+' if '+fact,either:{least:least*12,most:most*12,leastWords:least+'-year',mostWords:years(most),fact:fact,cite:cite,url:url}};
    source(r,cite,url);
  }

  /* [title, pattern for section and subsection, pattern for the description, fine, statute, link] */
  var FINES=[
    ['18',/^4904\(a\)/,null,span(1000,5000),'18 Pa.C.S. §§ 1101(5), 4904(d)',link('18','4904')],
    ['18',/^4904\(b\)/,null,span(1000,2500),'18 Pa.C.S. §§ 1101(6), 4904(d)',link('18','4904')],
    ['18',/^5535\(a\)/,null,span(0,5000),'18 Pa.C.S. § 5535(c)',link('18','5535')],
    ['18',/^6501\(a\)\([12]\)/,/2nd/,span(300,1000),'18 Pa.C.S. § 6501(b)(2)',link('18','6501')],
    ['18',/^6501\(a\)\(3\)/,/1st off/,span(500,5000),'18 Pa.C.S. § 6501(b)(3)',link('18','6501')],
    ['18',/^6501\(a\)\(3\)/,/2nd/,span(1000,10000),'18 Pa.C.S. § 6501(b)(4)',link('18','6501')],
    ['75',/^8306\(b\)/,null,span(1000,25000),'75 Pa.C.S. § 8306(b)',link('75','8306')],
    ['75',/^8306\(c\)/,null,span(2500,50000),'75 Pa.C.S. § 8306(c)',link('75','8306')]
  ];
  /* Environmental lines are listed by act, so the description tells them apart. */
  var ACTS=[
    [/^35 P\.S\. §§ 6018/,/^Knowingly transports/,span(10000,500000,' a day'),'35 P.S. § 6018.606(g)',ACT.waste],
    [/^35 P\.S\. §§ 6018/,/^Transports/,span(2500,100000,' a day'),'35 P.S. § 6018.606(f)',ACT.waste],
    [/^35 P\.S\. §§ 6018/,/^Violation of Act/,span(1000,25000,' a day'),'35 P.S. § 6018.606(b)',ACT.waste],
    [/^35 P\.S\. §§ 4001/,/^Knowingly releases/,span(25000,100000,' a day'),'35 P.S. § 4009(c)(1)',ACT.air],
    [/^35 P\.S\. §§ 4001/,/^Negligently releases/,span(5000,50000),'35 P.S. § 4009(b)(3)',ACT.air],
    [/^35 P\.S\. §§ 4001/,/^Violation of Act/,span(1000,50000),'35 P.S. § 4009(b)(1)',ACT.air],
    [/^35 P\.S\. §§ 691/,/^Violation of Act/,span(2500,25000),'35 P.S. § 691.602(b)',ACT.water]
  ];
  var BOAT={A1:[300,300],A2:[300,2500],A3:[500,5000],B1:[500,5000],B2:[750,5000],B3:[1500,10000],B4:[1500,10000],C1:[1000,5000],C2:[1500,null],C3:[2500,null]};
  var CAP={'M-1':10000,'M-2':5000,'M-3':2500,'F-3':15000,'F-2':25000,'F-1':25000};
  function passengerFine(n){return n===1?', plus at least $1,000 for the passenger under 18':n===2?', plus at least $2,500 for the passenger under 18':'';}

  function boating(r,p,row){
    var b=L.boat(p);if(!b)return false;
    var f=BOAT[b.branch],hi=f[1]===null?CAP[p.grade]:f[1],words=(hi===f[0]?money(hi):money(f[0])+' to '+money(hi))+passengerFine(b.passenger),url=link('30','5502'),m=L.minimum(row,r).fixed;
    r.fine.short=words;r.fine.minimum=words;r.fine.maximum=words;
    if(p.grade==='M'){setMaximum(r,6,'month','','30 Pa.C.S. § 5502(c)',url);}
    source(r,'30 Pa.C.S. § 5502(c), (c.1)',url);
    r.mandatory=[{text:m.text+(m.more.length?' '+m.more.join(' '):'')+' Fine: '+words+'. The court must also order a boating safety course.',cite:m.cite,url:url,status:'statutory'}];
    return true;
  }
  function dui(r,p){
    if(p.title!=='75'||p.section!=='3802')return;
    var url=link('75','3803'),inf=r.inferred||{},law=null;
    if(/^3802\(h\)/.test(p.key)){
      if(p.grade==='M-1')setMaximum(r,5,'year','','75 Pa.C.S. § 3803(c)(2); 18 Pa.C.S. § 1104(1)',url);
      else setMaximum(r,6,'month','','75 Pa.C.S. § 3803(c)(1)',url);
      if(r.branch==='C2'&&p.grade==='M'){r.fine.short='At least $1,500';}
    }else if(p.grade==='M'&&inf.tier==='B'&&inf.offenseNumber===1){
      if(/^3802\(a\)\(1\)/.test(p.key))setMaximum(r,6,'month','','75 Pa.C.S. § 3803(a)(1)',url);
      else{
        setMaximum(r,6,'month','','75 Pa.C.S. § 3803(b)(1)',url);
        r.maximum.gap='The DUI grading law sets six months for a second offense at this level and for a first offense at the highest rate, but it leaves out a first offense at this level. This lookup uses six months. A court could read the gap differently.';
        r.maximum.gapCite='75 Pa.C.S. § 3803(b)(1)–(2)';r.maximum.gapUrl=url;
      }
    }
    if(inf.minorOccupantViolation){
      var lo=String(r.fine.minimum||'').match(/^\$[\d,]+/),hi=String(r.fine.maximum||'').match(/^\$[\d,]+/);
      if(lo&&hi)r.fine.short=(lo[0]===hi[0]?lo[0]:lo[0]+' to '+hi[0])+passengerFine(Math.min(inf.minorOccupantViolation,3));
    }
  }
  function apply(row,r){
    var p=L.identify(row),m;r.overrides=r.overrides||[];r.mandatory=r.mandatory||[];r.fine=r.fine||{};
    var attempt=!!(row.adjustments&&row.adjustments.inchoate)||/Inchoate/.test(p.cite);
    if(!boating(r,p,row))dui(r,p);
    /* Two possible limits, and the fact that decides between them. */
    var words=String((r.maximum||{}).text||''),fine=String((r.fine||{}).maximum||'');
    if((m=words.match(/Up to (\d+) years at no more than 1,000 lb; (\d+) years over 1,000 lb/))){
      setEither(r,+m[1],+m[2],'the marijuana weighed more than 1,000 pounds','35 P.S. § 780-113(f)(1.1), (2)','https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1972/0/0064..HTM');
      if((m=fine.match(/(\$[\d,]+) at no more than 1,000 lb; (\$[\d,]+)/)))r.fine.short='Up to '+m[1]+', or up to '+m[2]+' if the marijuana weighed more than 1,000 pounds';
    }
    if(/^20 years; up to 30 if the covert-substance/.test(words))r.fine.short='Up to $25,000, or up to $125,000 if a substance was given secretly to prevent resistance';
    if(/^20 years; up to 30 if the covert-substance/.test(words))setEither(r,20,30,'a substance was given secretly to prevent resistance','18 Pa.C.S. § 3121(b)',link('18','3121'));
    if(/^20 years; 40 if the specified injury/.test(words))setEither(r,20,40,'the fire injured a firefighter, an officer or anyone fighting it, or seriously injured a civilian','18 Pa.C.S. § 3301(b)(2)',link('18','3301'));
    if(/^20 years; 40 if both minor\/course/.test(words))setEither(r,20,40,'a minor was subjected to sexual servitude as part of a course of conduct','18 Pa.C.S. § 3011(b)',link('18','3011'));
    if(/^Up to 30 years$/.test(words)&&/^3121\(a\)/.test(p.key)&&!attempt)setMaximum(r,30,'year',': 20 plus up to 10 more','18 Pa.C.S. §§ 1103(1), 3121(b)',link('18','3121'));
    if(p.title==='75'&&/\^[12]$/.test(p.grade)&&/^3732(?:\.1)?\(a\)/.test(p.key)){
      var most=p.section==='3732'?12:9,extra=most-7,cite='75 Pa.C.S. § '+(p.section==='3732'?'3732(b)(1)–(1.1)':'3732.1(b)(1)–(2)'),listed='the crash was in an active work zone, or there is also a conviction for a listed traffic violation';
      if(/from each of the following two categories/.test(p.desc))setMaximum(r,most,'year',': 7 plus up to '+extra+' more',cite,link('75',p.section));
      else setEither(r,7,most,listed,cite,link('75',p.section));
      if(!r.fine.short){r.fine.short='Up to $15,000';}
    }
    if(p.title==='75'&&p.key==='3735.1(a.1)')setMaximum(r,12,'year',': 10 plus up to 2 more','75 Pa.C.S. § 3735.1(a.1); 18 Pa.C.S. § 1103(2)',link('75','3735.1'));
    if(p.title==='18'&&p.ogs==='H6'&&p.section!=='2604'&&!attempt)r.maximum={text:'Life imprisonment',note:'',short:'Life imprisonment, or death in a qualifying case',life:true};
    if((m=fine.match(/^Attempt: (\$[\d,]+); solicitation\/conspiracy: (\$[\d,]+)$/)))r.fine.short='Up to '+m[1]+' for attempt, or up to '+m[2]+' for solicitation or conspiracy';
    /* Fines set by the charge's own statute. */
    if(!attempt)FINES.forEach(function(x){if(p.title===x[0]&&x[1].test(p.key)&&(!x[2]||x[2].test(p.desc)))setFine(r,x[3],x[4],x[5]);});
    ACTS.forEach(function(x){if(x[0].test(p.cite)&&x[1].test(p.desc))setFine(r,x[2],x[3],x[4]);});
    if(/^35 P\.S\. §§ 691/.test(p.cite)&&/^Violation of Act/.test(p.desc))setMaximum(r,2,'year','','35 P.S. § 691.602(b)',ACT.water);
    if(p.title==='75'&&/^3733\(a\)/.test(p.key)&&p.grade==='M-2'){r.fine.short='Up to $5,000, plus $500 more';source(r,'75 Pa.C.S. § 3733(a.2)(1)',link('75','3733'));}
    if(p.title==='18'&&(p.section==='2717'||p.section==='3311'))r.maximum.short='One grade above the underlying crime, or up to 40 years if that crime is a first-degree felony';
    var end=ends(row);if(end)r.ends=end;
    return r;
  }

  /* Listings the legislature has since replaced. The dates are the last day each one was in force. */
  function ends(row){
    var p=L.identify(row),k=p.key,old=p.src!=='new';if(!old)return null;
    if(p.title==='18'&&p.section==='5902')return {through:'September 17, 2026',next:'For a later offense, use the new listings under § 3027, § 3028 or § 5902.',cite:'Act 41 of 2026'};
    if(p.title==='18'&&p.section==='3929.3')return {through:'June 30, 2024',next:'For a later offense, use the new listings: $2,500 to $9,999, $10,000 to $49,999, or $50,000 and up.',cite:'Act 42 of 2023'};
    if(p.title==='18'&&p.section==='3131')return {through:'December 27, 2024',next:'For a later offense, use the new § 3131 listings. The scores did not change.',cite:'Act 125 of 2024'};
    if(p.title==='18'&&k==='3011(a)(1)')return {through:'February 11, 2024',next:'For a later offense, use the new § 3011(a)(1) listings. The scores did not change.',cite:'Act 39 of 2023'};
    if(p.title==='75'&&p.section==='3367')return {through:'September 15, 2025',next:'For a later offense, a repeat violation is a summary offense, which the guidelines do not cover.',cite:'Act 103 of 2024'};
    return null;
  }
  return {apply:apply,ends:ends};
}));

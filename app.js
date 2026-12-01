(function(){
'use strict';
var A=window.ACK,CFG=window.ACK_CONFIG,L=A.L,ORDER=Object.keys(L);
var NAMES_IDS=Object.keys(A.art);
var GR={g1:'s3 s7 s14 s30 s50 s100 s200 s365 s500',g2:'t1 t10 t25 t50 t100 t200 t250 t500 t1000',
 g3:'early night lastmin weekend comeback month newyear ambassador downloads',g4:'noon mondays week early7 day24 special1 allmonths leap anniversary'};
Object.keys(GR).forEach(function(g){GR[g]=GR[g].split(' ');});
// ---------- mémoire de l'appareil
function read(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var H=read('ack24.data',null)||{};H.days=H.days||{};H.shares=H.shares||0;H.downloads=H.downloads||0;
function save(){write('ack24.data',H);}
function newId(){var a=new Uint8Array(12);(window.crypto||{getRandomValues:function(x){for(var i=0;i<x.length;i++)x[i]=Math.random()*256;}}).getRandomValues(a);return Array.prototype.map.call(a,function(b){return('0'+b.toString(16)).slice(-2);}).join('');}
if(!H.vid){H.vid=newId();save();}
// ---------- langue
function pickLang(){
  try{var s=localStorage.getItem('ack24.lang');if(s&&L[s])return s;}catch(e){}
  var p=(navigator.languages&&navigator.languages.length)?navigator.languages:[navigator.language];
  for(var i=0;i<p.length;i++){var c=String(p[i]||'').toLowerCase().split('-')[0];if(c==='hr'||c==='bs')c='sr';if(Object.prototype.hasOwnProperty.call(L,c))return c;}
  return 'en';
}
var TZ='UTC';try{TZ=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch(e){}
var S={lang:pickLang(),view:'home',menu:false,party:null,install:false,cheat:false,cheatSeen:false,step:1,msg:'',sending:false,tab:'g1',badge:null,ptab:0,toast:''};
var day=read('ack24.day',null),sync=null,loading=false,lastTry=0,failed=false;
// ---------- heure : celle du serveur, avancée avec une horloge que l'utilisateur ne peut pas régler
function now(){return sync?sync.server+(performance.now()-sync.perf):Date.now();}
var fmt;
function parts(ms){
  if(!fmt){var o={year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'};
    try{o.timeZone=(day&&day.tz)||TZ;fmt=new Intl.DateTimeFormat('en-CA',o);}catch(e){delete o.timeZone;fmt=new Intl.DateTimeFormat('en-CA',o);}}
  var p={};fmt.formatToParts(new Date(ms)).forEach(function(x){p[x.type]=x.value;});
  return {date:p.year+'-'+p.month+'-'+p.day,h:+p.hour%24,m:+p.minute,s:+p.second};
}
function localDate(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function rpc(name,body){
  var ctl=window.AbortController?new AbortController():null,timer=ctl&&setTimeout(function(){ctl.abort();},10000);
  return fetch(CFG.url+'/rest/v1/rpc/'+name,{method:'POST',signal:ctl?ctl.signal:undefined,cache:'no-store',
    headers:{apikey:CFG.key,Authorization:'Bearer '+CFG.key,'Content-Type':'application/json'},body:JSON.stringify(body)})
  .then(function(r){clearTimeout(timer);if(!r.ok)throw new Error(r.status);return r.text();}).then(function(t){return t?JSON.parse(t):null;});
}
function load(){
  if(loading)return;loading=true;lastTry=performance.now();
  var t0=performance.now();
  rpc('ack24_day',{p_tz:TZ}).then(function(d){
    var t1=performance.now();if(!d||!d.date)throw new Error('vide');
    sync={server:d.now+(t1-t0)/2,perf:t1,wall:Date.now()};
    var changed=!day||day.date!==d.date;day=d;fmt=null;write('ack24.day',d);failed=false;loading=false;
    if(changed){S.party=null;storyKey='';}
    // horloge de l'appareil en avance au point de changer de date
    if(!S.cheatSeen&&Date.now()-now()>600000&&localDate(new Date())>d.date)S.cheat=true;
    if(H.visit!==d.date){H.visit=d.date;save();track('visit');}
    draw();
  }).catch(function(){loading=false;failed=true;draw();});
}
function track(kind){rpc('ack24_event',{p_kind:kind,p_lang:S.lang,p_tz:TZ,p_vid:H.vid}).catch(function(){});}
// la mission affichée est utilisable si le serveur l'a confirmée, ou si la copie gardée est bien celle d'aujourd'hui
function current(){return day&&!day.soon&&day.date===(sync?parts(now()).date:localDate(new Date()))?day:null;}
// ---------- série et badges, calculés à partir des jours validés
function num(d){return Math.round(Date.parse(d+'T00:00:00Z')/86400000);}
function iso(n){return new Date(n*86400000).toISOString().slice(0,10);}
function compute(days,shares,downloads,start){
  var keys=Object.keys(days).sort(),nums=keys.map(num),on={},run=0,best=0,prev=null,broke=false,early=0,months={},mondayRun=0,lastMonday=null,perMonth={};
  keys.forEach(function(k,i){
    var n=nums[i],e=days[k],dow=new Date(n*86400000).getUTCDay(),md=k.slice(5);
    if(prev!==null&&n===prev+1)run++;else{if(prev!==null)broke=true;run=1;}
    prev=n;if(run>best)best=run;
    if(broke&&run>=3)on.comeback=1;
    if(e.h<8){on.early=1;early++;}
    if(e.h===22)on.night=1;
    if(e.h===23)on.lastmin=1;
    if(e.h===12)on.noon=1;
    if(dow===0&&days[iso(n-1)])on.weekend=1;
    if(dow===0){var all=true;for(var j=1;j<7;j++)if(!days[iso(n-j)])all=false;if(all)on.week=1;}
    if(dow===1){mondayRun=(lastMonday!==null&&n-lastMonday===7)?mondayRun+1:1;lastMonday=n;if(mondayRun>=4)on.mondays=1;}
    if(md==='01-01')on.newyear=1;
    if(md==='02-29')on.leap=1;
    if(k.slice(8)==='24')on.day24=1;
    if(e.sp)on.special1=1;
    if(e.sp==='anniversary'||(start&&k>start&&md===start.slice(5)))on.anniversary=1;
    months[md.slice(0,2)]=1;
    var ym=k.slice(0,7);perMonth[ym]=(perMonth[ym]||0)+1;
    var y=+k.slice(0,4),m=+k.slice(5,7);if(perMonth[ym]===new Date(Date.UTC(y,m,0)).getUTCDate())on.month=1;
  });
  if(early>=7)on.early7=1;
  if(Object.keys(months).length===12)on.allmonths=1;
  if(shares>=10)on.ambassador=1;
  if(downloads>=10)on.downloads=1;
  [3,7,14,30,50,100,200,365,500].forEach(function(v){if(best>=v)on['s'+v]=1;});
  [1,10,25,50,100,200,250,500,1000].forEach(function(v){if(keys.length>=v)on['t'+v]=1;});
  return {on:on,total:keys.length,best:best,early:early};
}
function streakAt(days,today){var n=num(today),c=0;if(!days[iso(n)])n--;while(days[iso(n)]){c++;n--;}return c;}
window.ackCompute=compute;window.ackStreak=streakAt;
function today(){return day&&!day.soon?day.date:localDate(new Date());}
function dayText(n){var f='other';try{f=new Intl.PluralRules(S.lang).select(n);}catch(e){}var t=L[S.lang];return (t['d_'+f]||t.d_other).replace('{n}',n);}
function pad(n){return ('00'+n).slice(-Math.max(3,String(n).length));}
function challenge(){var x=day&&day.texts||{};return x[S.lang]||x.orig||x.en||x.fr||'';}
function specialLabel(){var t=L[S.lang];return day&&day.special==='anniversary'?t.spl_anniv:t.spl;}
// ---------- validation
function toggle(){
  var d=current();if(!d)return;
  var before=compute(H.days,H.shares,H.downloads,d.start).on;
  if(H.days[d.date]){delete H.days[d.date];save();track('undo');S.party=null;storyKey='';draw();return;}
  var e={h:parts(now()).h,n:d.number};if(d.special)e.sp=d.special;
  H.days[d.date]=e;save();track('done');
  var after=compute(H.days,H.shares,H.downloads,d.start).on;
  var fresh=NAMES_IDS.filter(function(i){return after[i]&&!before[i];});
  var rank=['anniversary','newyear','leap','s500','s365','t1000','s200','t500','s100','t250','t200','s50','t100','s30','allmonths','month','t50','s14','mondays','week','s7','t25','t10','early7','comeback','s3','special1','day24','weekend','lastmin','night','noon','early','t1'];
  fresh.sort(function(a,b){return rank.indexOf(a)-rank.indexOf(b);});
  var n=streakAt(H.days,d.date);if(n===7)track('streak7');
  S.party={badge:fresh[0]||null};storyKey='';draw();
}
// ---------- image à partager, dessinée sur l'appareil (1080 x 1920)
var storyKey='',storyBlob=null,checkImg=new Image();
checkImg.onload=function(){storyKey='';draw();};
checkImg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(A.check);
var DISPLAY="'Chakra Petch','Exo 2',sans-serif",BODY="Inter,sans-serif";
function spaced(c,text,x,y,gap){var chars=Array.from(text),w=chars.reduce(function(a,ch){return a+c.measureText(ch).width+gap;},-gap),p=x-w/2;c.textAlign='left';chars.forEach(function(ch){c.fillText(ch,p,y);p+=c.measureText(ch).width+gap;});c.textAlign='center';}
function wrap(c,text,max){var out=[],line='';text.split(' ').forEach(function(w){var t=line?line+' '+w:w;if(c.measureText(t).width>max&&line){out.push(line);line=w;}else line=t;});out.push(line);return out;}
function fit(c,text,size,weight,family,max){do{c.font=weight+' '+size+'px '+family;if(c.measureText(text).width<=max)break;size-=1;}while(size>18);}
function paint(){
  var t=L[S.lang],cv=document.createElement('canvas');cv.width=1080;cv.height=1920;var c=cv.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,1080,1920);c.textBaseline='middle';c.textAlign='center';
  var seed=24;function rnd(){seed=(seed*9301+49297)%233280;return seed/233280;}
  c.fillStyle='rgba(255,106,0,.21)';c.font='500 36px '+DISPLAY;
  for(var x=40;x<1080;x+=84){var y=rnd()*900;for(var i=0;i<14;i++)c.fillText('ACK24'.charAt(Math.floor(rnd()*5)),x,y+i*58);}
  c.font='400 74px Michroma,sans-serif';var a=c.measureText('ACK').width,gap=14,total=0;
  Array.from('ACK24').forEach(function(ch){total+=c.measureText(ch).width+gap;});total-=gap;
  var px=540-total/2;c.textAlign='left';Array.from('ACK24').forEach(function(ch,i){c.fillStyle=i<3?'#fff':'#ff6a00';c.fillText(ch,px,210);px+=c.measureText(ch).width+gap;});c.textAlign='center';
  c.font='700 78px '+DISPLAY;var lines=wrap(c,challenge(),900),lh=96;
  var sponsored=day.source==='sponsor',special=!!day.special;
  var blockH=366+90+60+lines.length*lh+(sponsored||special?130:0)+140,top=Math.max(330,330+(1130-blockH)/2);
  if(checkImg.complete&&checkImg.naturalWidth)c.drawImage(checkImg,540-183,top,366,366);
  var y2=top+366+80;c.fillStyle='#ff6a00';var sd=t.sdone.replace('{n}',pad(day.number));fit(c,sd,42,'500',DISPLAY,920);spaced(c,sd,540,y2,4);
  y2+=110;c.fillStyle='#fff';c.font='700 78px '+DISPLAY;lines.forEach(function(l){c.fillText(l,540,y2);y2+=lh;});
  function box(text,yy,color){fit(c,text,40,'500',BODY,880);var w=c.measureText(text).width+90;c.strokeStyle=color;c.lineWidth=3;c.strokeRect(540-w/2,yy-48,w,96);c.fillStyle=color==='#ff6a00'?'#ff6a00':'#fff';c.fillText(text,540,yy+2);}
  if(sponsored){box(t.spon+' '+(day.sponsor||''),y2+30,'#2e2e2e');y2+=130;}
  else if(special){box(specialLabel().toUpperCase(),y2+30,'#ff6a00');y2+=130;}
  box(t.sprefix+' : '+dayText(streakAt(H.days,day.date)),y2+40,'#2e2e2e');
  c.fillStyle='#fff';fit(c,t.sask,44,'400',BODY,920);c.fillText(t.sask,540,1610);
  c.fillStyle='#ff6a00';c.font='700 92px '+DISPLAY;c.fillText('#ACK24',540,1710);
  c.fillStyle='#fff';c.font='500 38px '+BODY;spaced(c,'ACK24.ACKFIX.COM',540,1805,3);
  return cv;
}
// l'image est préparée à l'avance : certains navigateurs refusent le partage après un délai
function prepare(){
  var d=current();if(!d||!H.days[d.date])return;
  var key=d.date+S.lang;if(key===storyKey)return;storyKey=key;storyBlob=null;
  var go=function(){if(storyKey!==key)return;paint().toBlob(function(b){if(storyKey===key)storyBlob=b;},'image/png');};
  if(document.fonts&&document.fonts.load){var sample=challenge()+L[S.lang].sask+L[S.lang].sdone+'ACK24';
    Promise.all(['700 78px "Chakra Petch"','500 40px "Chakra Petch"','700 78px "Exo 2"','400 74px Michroma','400 44px Inter','500 40px Inter'].map(function(f){return document.fonts.load(f,sample).catch(function(){});})).then(go,go);}
  else go();
}
function fileName(){return 'ACK24-'+pad(day.number)+'.png';}
function saveFile(){
  if(!storyBlob)return false;
  var u=URL.createObjectURL(storyBlob),a=document.createElement('a');a.href=u;a.download=fileName();document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(u);},60000);return true;
}
function download(){if(saveFile()){H.downloads++;save();track('download');toast(L[S.lang].saved);}}
function share(){
  if(!storyBlob)return;
  var done=function(){H.shares++;save();track('share');draw();};
  var file=null;try{file=new File([storyBlob],fileName(),{type:'image/png'});}catch(e){}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
    navigator.share({files:[file],text:'#ACK24 ACK24.ACKFIX.COM'}).then(done).catch(function(e){if(e&&e.name!=='AbortError'){download();}});
  }else{saveFile();done();toast(L[S.lang].saved);}
}
var toastTimer;function toast(m){S.toast=m;clearTimeout(toastTimer);toastTimer=setTimeout(function(){S.toast='';draw();},2500);draw();}
// ---------- proposition
function val(id){var e=document.getElementById(id);return e?e.value.trim():'';}
function send(){
  var t=L[S.lang],box=document.getElementById('ok');
  var n=val('nom'),m=val('mission'),e=val('mail');
  if(!n||m.length<5||!e||!box||!box.checked){S.msg='err_fill';draw();return;}
  S.sending=true;S.msg='';draw();
  rpc('ack24_propose',{p_name:n,p_mission:m,p_email:e,p_lang:S.lang,p_site:val('site')}).then(function(r){
    S.sending=false;S.msg=r==='ok'?'sent':r==='limit'?'err_limit':'err_mail';
    if(r==='ok'){['mission','mail','nom'].forEach(function(i){var el=document.getElementById(i);if(el)el.value='';});box.checked=false;}
    draw();
  }).catch(function(){S.sending=false;S.msg='err_net';draw();});
}
// ---------- appareil
var ua=navigator.userAgent,isIOS=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),isAndroid=/Android/.test(ua);
function standalone(){return !!(navigator.standalone||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches));}
// ---------- affichage
function go(view){return function(){S.view=view;S.menu=false;S.party=null;draw();window.scrollTo(0,0);};}
function vals(){
  var t=L[S.lang],d=current(),real=day&&!day.soon,done=!!(d&&H.days[d.date]),T=today();
  var p=parts(now()),left=86400-(p.h*3600+p.m*60+p.s),f=function(v){return ('0'+v).slice(-2);};
  var R=compute(H.days,H.shares,H.downloads,day&&day.start),streak=streakAt(H.days,T),soon=day&&day.soon&&(!sync||day.date===p.date);
  var st={},pick={},sel={};
  var tab=S.tab,chosen=GR[tab].indexOf(S.badge)>=0?S.badge:GR[tab][0];
  NAMES_IDS.forEach(function(i){
    var k=i.charAt(0),n=+i.slice(1),isNum=(k==='s'||k==='t')&&n>0,v=k==='s'?streak:R.total,on=!!R.on[i];
    st[i]={on:on,cls:on?'on':'off',prog:isNum&&!on?v+' / '+n:''};
    pick[i]=function(){S.badge=i;S.menu=false;draw();};sel[i]=i===chosen;
  });
  var x={t:t,st:st,pick:pick,sel:sel,info:{n:t.badge[chosen].n,d:t.badge[chosen].d,p:st[chosen].prog},
    count:Object.keys(R.on).length+' / '+NAMES_IDS.length};
  Object.keys(GR).forEach(function(g){x['is_'+g]=tab===g;x['tab_'+g]=function(){S.tab=g;S.badge=null;S.menu=false;draw();};});
  ORDER.forEach(function(k){x['set_'+k]=function(){S.lang=k;S.menu=false;S.msg='';try{localStorage.setItem('ack24.lang',k);}catch(e){}draw();};x['on_'+k]=S.lang===k;x['ring_'+k]=S.lang===k?'#ff6a00':'transparent';});
  x.menu=S.menu;x.openMenu=function(){S.menu=!S.menu;draw();};
  x.isHome=S.view==='home';x.isProp=S.view==='propose';x.isBadges=S.view==='badges';x.isInfo=S.view==='info';x.showBar=true;
  x.goHome=go('home');x.goBadges=go('badges');x.goInfo=go('info');
  x.goProp=function(){S.step=1;S.msg='';go('propose')();};
  x.step1=S.step!==2;x.step2=S.step===2;x.formCls=S.step===2?'form':'';
  x.nextStep=function(){S.step=2;S.menu=false;draw();};x.prevStep=function(){S.step=1;S.msg='';draw();};
  x.send=send;x.sending=S.sending;x.sendLabel=S.sending?t.sending:t.send;x.formMsg=S.msg?t[S.msg]:'';
  // mission
  x.clock=f(Math.floor(left/3600))+':'+f(Math.floor(left%3600/60))+':'+f(left%60);
  x.today=t.today+(real?' · '+t.mission+' '+pad(day.number):'');
  x.chal=d?challenge():soon?t.soon:(failed||(!loading&&day))?t.off:'…';
  x.offline=!d&&!soon&&failed;x.retry=function(){failed=false;load();draw();};
  x.showSpon=!!(d&&d.source==='sponsor');x.sponsor=d&&d.sponsor||'';x.special=!!(d&&d.special);x.specialLabel=specialLabel();
  x.done=done;x.todo=!done;x.locked=!d;x.mainLabel=t.done;x.actCls=done?'isdone':'';
  x.clockColor=!done&&left<3600?'#ff6a00':'#ffffff';
  x.toggle=toggle;x.share=share;x.download=download;x.toast=S.toast;
  x.streakText=dayText(streak);for(var b=1;b<=7;b++)x['b'+b]=b<=streak?'#ff6a00':'#2e2e2e';
  x.party=!!S.party;var nb=S.party&&S.party.badge;x.hasNew=!!nb;x.newName=nb?t.badge[nb].n:'';x.newArt=nb?A.art[nb]:'';
  x.closeParty=function(){S.party=null;if(!H.hint&&(isIOS||isAndroid)&&!standalone()){S.install=true;H.hint=1;save();}draw();};
  x.install=S.install;x.closeInstall=function(){S.install=false;draw();};x.ios=isIOS;x.android=!isIOS;
  x.cheat=S.cheat;x.closeCheat=function(){S.cheat=false;S.cheatSeen=true;draw();};
  // confidentialité et règles
  for(var k2=0;k2<3;k2++)(function(i){x['pt'+i]=t.p_tabs[i];x['pon'+i]=S.ptab===i;x['p'+i]=function(){S.ptab=i;draw();};})(k2);
  for(var k3=0;k3<4;k3++){x['line'+k3]=t.p_text[S.ptab][k3]||'';x['has'+k3]=!!t.p_text[S.ptab][k3];}
  return x;
}
var render=window.ackMount(document.getElementById('tpl'),document.getElementById('app'));
function draw(){document.documentElement.lang=S.lang;prepare();render(vals());}
function tick(){
  if(sync){
    // l'appareil a dormi ou l'heure a été changée : on redemande l'heure au serveur
    var drift=Math.abs((Date.now()-sync.wall)-(performance.now()-sync.perf));
    if(drift>60000&&performance.now()-lastTry>15000)load();
    if(day&&parts(now()).date!==day.date&&performance.now()-lastTry>10000)load();
  }else if(performance.now()-lastTry>20000)load();
  draw();
}
document.addEventListener('visibilitychange',function(){if(!document.hidden){H=read('ack24.data',H);load();}});
window.addEventListener('online',load);
window.addEventListener('pageshow',function(e){if(e.persisted)load();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&S.menu){S.menu=false;draw();}});
draw();load();setInterval(tick,1000);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(function(){});
})();

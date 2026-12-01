(function(){
'use strict';
var CFG=window.ACK_CONFIG,LANGS={fr:'Français',en:'English',de:'Deutsch',it:'Italiano',es:'Español',pt:'Português',tr:'Türkçe',sr:'Srpski',sq:'Shqip',nl:'Nederlands',pl:'Polski',ru:'Русский'};
var PER=[[1,'24 h','dernières 24 heures'],[7,'7 jours','7 derniers jours'],[30,'30 jours','30 derniers jours'],[90,'90 jours','90 derniers jours'],[0,'Tout','depuis le début']];
var ST={'new':'En attente',accepted:'Acceptée',paid:'Payée',scheduled:'Programmée',refused:'Refusée'};
var COUNTRY={'Europe/Zurich':'Suisse','Europe/Paris':'France','Europe/Brussels':'Belgique','Europe/Berlin':'Allemagne','Europe/Busingen':'Allemagne','Europe/Vienna':'Autriche','Europe/Rome':'Italie','Europe/Madrid':'Espagne','Atlantic/Canary':'Espagne','Europe/Lisbon':'Portugal','Europe/Istanbul':'Turquie','Asia/Istanbul':'Turquie','Europe/Belgrade':'Serbie','Europe/Sarajevo':'Bosnie-Herzégovine','Europe/Zagreb':'Croatie','Europe/Podgorica':'Monténégro','Europe/Skopje':'Macédoine du Nord','Europe/Ljubljana':'Slovénie','Europe/Tirane':'Albanie','Europe/Amsterdam':'Pays-Bas','Europe/Warsaw':'Pologne','Europe/Moscow':'Russie','Europe/London':'Royaume-Uni','Europe/Dublin':'Irlande','Europe/Luxembourg':'Luxembourg','Europe/Athens':'Grèce','Europe/Bucharest':'Roumanie','Europe/Sofia':'Bulgarie','Europe/Budapest':'Hongrie','Europe/Prague':'Tchéquie','Europe/Stockholm':'Suède','Europe/Oslo':'Norvège','Europe/Copenhagen':'Danemark','Europe/Helsinki':'Finlande','Europe/Kyiv':'Ukraine','Europe/Kiev':'Ukraine','Africa/Casablanca':'Maroc','Africa/Algiers':'Algérie','Africa/Tunis':'Tunisie','Africa/Dakar':'Sénégal','Africa/Abidjan':'Côte d’Ivoire','America/Toronto':'Canada','America/Montreal':'Canada','America/Vancouver':'Canada','America/New_York':'États-Unis','America/Chicago':'États-Unis','America/Denver':'États-Unis','America/Los_Angeles':'États-Unis','America/Sao_Paulo':'Brésil','America/Mexico_City':'Mexique','America/Argentina/Buenos_Aires':'Argentine','America/Buenos_Aires':'Argentine','Asia/Tokyo':'Japon','Asia/Shanghai':'Chine','Asia/Kolkata':'Inde','Asia/Calcutta':'Inde','Asia/Dubai':'Émirats arabes unis','Australia/Sydney':'Australie'};
var S={code:'',data:null,tab:0,per:2,fil:'all',mail:null,story:false,style:0,hide:{},note:'',busy:false,confirm:''};
try{S.code=sessionStorage.getItem('ack24.code')||'';}catch(e){}
var root=document.getElementById('app');
function h(tag,attrs){
  var el=document.createElement(tag),a=attrs||{};
  Object.keys(a).forEach(function(k){if(a[k]==null||a[k]===false)return;if(k==='onclick')el.addEventListener('click',a[k]);else if(k==='value')el.value=a[k];else el.setAttribute(k,a[k]===true?'':a[k]);});
  // tout texte passe par des noeuds texte : rien de ce que les gens envoient n'est interprété
  Array.prototype.slice.call(arguments,2).forEach(function add(c){if(c==null||c===false)return;if(Array.isArray(c))c.forEach(add);else el.appendChild(typeof c==='object'?c:document.createTextNode(String(c)));});
  return el;
}
function btn(label,fn,cls){return h('button',{type:'button','class':cls||'line',onclick:fn,disabled:S.busy},label);}
function chip(label,on,fn){return h('button',{type:'button','class':'chip','aria-pressed':on?'true':'false',onclick:fn},label);}
function rpc(name,body){
  return fetch(CFG.url+'/rest/v1/rpc/'+name,{method:'POST',cache:'no-store',headers:{apikey:CFG.key,Authorization:'Bearer '+CFG.key,'Content-Type':'application/json'},body:JSON.stringify(body)})
  .then(function(r){if(!r.ok)throw new Error(r.status);return r.text();}).then(function(t){return t?JSON.parse(t):null;});
}
function load(){
  S.busy=true;draw();
  rpc('ack24_admin',{p_code:S.code,p_days:PER[S.per][0]}).then(function(d){
    S.busy=false;
    if(!d){S.data=null;S.code='';try{sessionStorage.removeItem('ack24.code');}catch(e){}S.note='Code refusé.';}
    else{S.data=d;try{sessionStorage.setItem('ack24.code',S.code);}catch(e){}}
    draw();
  }).catch(function(){S.busy=false;S.note='Connexion impossible à la base. Réessaie dans un instant.';draw();});
}
function action(name,body,ok){
  S.busy=true;S.confirm='';draw();body.p_code=S.code;
  rpc(name,body).then(function(r){S.busy=false;S.note=r==='ok'?(ok||'Enregistré.'):'Non enregistré : '+r;if(r==='ok')S.mail=null;load();})
  .catch(function(){S.busy=false;S.note='Connexion impossible. Rien n’a été confirmé : actualise pour vérifier.';draw();});
}
// bouton à deux appuis pour les actions sensibles
function sure(key,label,fn,cls){return btn(S.confirm===key?'Confirmer ?':label,function(){if(S.confirm===key)fn();else{S.confirm=key;draw();}},cls);}
function fdate(d,o){try{return new Date(d.length===10?d+'T12:00:00':d).toLocaleDateString('fr-CH',o||{day:'2-digit',month:'2-digit',year:'numeric'});}catch(e){return d;}}
function textOf(t){return t?(t.fr||t.orig||t.en||''):'';}
// « en: texte » ligne par ligne
function parseTr(s){var o={},bad=[];String(s||'').split('\n').forEach(function(l){l=l.trim();if(!l)return;var m=l.match(/^([a-z]{2})\s*:\s*(.+)$/i);if(m&&LANGS[m[1].toLowerCase()])o[m[1].toLowerCase()]=m[2].trim();else bad.push(l);});return {o:o,bad:bad};}
function val(id){var e=document.getElementById(id);return e?e.value.trim():'';}
// ---------- résumé
function card(v,l){return h('div',{'class':'box'},h('div',{'class':'big'},v),h('div',{'class':'small'},l));}
function title(t){return h('h2',null,t);}
function bars(rows){
  var tot=rows.reduce(function(a,r){return a+r[1];},0);
  if(!tot)return h('div',{'class':'box small'},'Pas encore de données.');
  var top=rows.slice(0,6),rest=rows.slice(6).reduce(function(a,r){return a+r[1];},0);if(rest)top.push(['Autres',rest]);
  return h('div',{'class':'box col'},top.map(function(r){var p=Math.round(r[1]/tot*100),b=h('div',{'class':'fill'});b.style.width=p+'%';return h('div',{'class':'bar'},h('span',null,r[0]),h('div',null,b),h('b',null,p+' %'));}));
}
function chart(list){
  if(!list.length)return h('div',{'class':'box small'},'Pas encore de visites.');
  var max=Math.max.apply(null,list.map(function(x){return x.v;}).concat([1]));
  return h('div',{'class':'box'},h('div',{'class':'chart'},list.map(function(x){var i=h('i',{title:fdate(x.j)+' : '+x.v+' visites, '+x.d+' missions'});i.style.height=Math.max(2,Math.round(x.v/max*100))+'%';return i;})),
    h('div',{'class':'axis'},h('span',null,fdate(list[0].j)),h('span',null,'max '+max),h('span',null,fdate(list[list.length-1].j))));
}
var STK=[['visits','Visites'],['done','Missions accomplies'],['shares','Partages'],['downloads','Téléchargements']];
var THEMES=[['Sombre','#000000','#ffffff','#ff6a00'],['Orange','#ff6a00','#000000','#000000'],['Clair','#ffffff','#000000','#ff6a00']];
function storyCanvas(){
  var d=S.data,T=THEMES[S.style],c=document.createElement('canvas');c.width=1080;c.height=1920;var x=c.getContext('2d');
  x.fillStyle=T[1];x.fillRect(0,0,1080,1920);x.textAlign='center';x.textBaseline='middle';
  x.fillStyle=T[2];x.font='400 76px Michroma,sans-serif';x.fillText('ACK24',540,230);
  var rows=STK.filter(function(k){return !S.hide[k[0]];}),top=960-(420+rows.length*140)/2;
  x.fillStyle=T[3];x.font="700 280px 'Chakra Petch',sans-serif";x.fillText(d.visitors,540,top+150);
  x.fillStyle=T[2];x.font='400 46px Inter,sans-serif';x.fillText('visiteurs · '+PER[S.per][2],540,top+340);
  rows.forEach(function(k,i){var y=top+460+i*140;x.strokeStyle=T[3];x.lineWidth=3;x.strokeRect(120,y,840,108);x.fillStyle=T[2];x.font='400 42px Inter,sans-serif';x.textAlign='left';x.fillText(k[1],160,y+56);x.font='600 46px Inter,sans-serif';x.textAlign='right';x.fillText(d[k[0]],920,y+56);x.textAlign='center';});
  x.fillStyle=T[3];x.font="700 96px 'Chakra Petch',sans-serif";x.fillText('#ACK24',540,1720);
  return c;
}
function story(){
  var cv=storyCanvas(),blob=null;cv.className='story';cv.toBlob(function(b){blob=b;},'image/png');
  function dl(){if(!blob)return;var u=URL.createObjectURL(blob),a=h('a',{href:u,download:'ACK24-stats.png'});document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},60000);}
  function share(){if(!blob)return;var f=new File([blob],'ACK24-stats.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(function(){});else dl();}
  return h('div',{'class':'box col'},h('div',{'class':'between'},h('strong',null,'Ma story'),btn('Fermer',function(){S.story=false;draw();})),cv,
    h('div',{'class':'row'},THEMES.map(function(t,i){return chip(t[0],S.style===i,function(){S.style=i;draw();});})),
    h('div',{'class':'small'},'Touche les éléments pour les afficher ou les cacher.'),
    h('div',{'class':'row'},STK.map(function(k){return chip(k[1],!S.hide[k[0]],function(){S.hide[k[0]]=!S.hide[k[0]];draw();});})),
    h('div',{'class':'row grow'},btn('Partager',share,'solid'),btn('Télécharger l’image',dl)));
}
function summary(){
  var d=S.data;
  var countries={};(d.zones||[]).forEach(function(z){var n=COUNTRY[z.k]||String(z.k||'?').split('/').pop().replace(/_/g,' ');countries[n]=(countries[n]||0)+z.c;});
  var cs=Object.keys(countries).map(function(k){return [k,countries[k]];}).sort(function(a,b){return b[1]-a[1];});
  return [h('div',{'class':'row'},PER.map(function(p,i){return chip(p[1],S.per===i,function(){S.per=i;S.note='';load();});})),
    title('Visiteurs · '+PER[S.per][2]),h('div',{'class':'grid'},card(d.visits,'visites'),card(d.visitors,'visiteurs')),
    title('Défis'),h('div',{'class':'grid'},card(d.done,'missions accomplies'),card(d.shares,'appuis sur « Partager » réussis'),card(d.downloads,'images téléchargées'),card(d.streak7,'séries de 7 jours'),card(d.proposals,'propositions reçues')),
    title('Visites dans le temps'),chart(d.chart||[]),
    title('Langues utilisées'),bars((d.langs||[]).map(function(l){return [LANGS[l.k]||l.k,l.c];})),
    title('Pays les plus actifs'),bars(cs),h('div',{'class':'small'},'Pays estimés d’après le fuseau horaire de l’appareil, sans position.'),
    h('div',{'class':'row grow'},btn('Actualiser',function(){S.note='';load();},'solid'),btn('Partager en story',function(){S.story=!S.story;draw();})),
    S.story?story():null];
}
// ---------- propositions
function mailFor(p,kind){
  var fr=p.lang==='fr',ref=kind==='refuse';
  var FR={s:ref?'ACK24 – Proposition de mission':'ACK24 – Proposition acceptée',
    b:ref?'Merci pour la proposition de mission. Elle n’a pas été retenue cette fois. Il n’y a rien à payer.':'La proposition de mission est acceptée. Voici le lien de paiement : [lien PayPal]. Le prix est de 24 CHF : merci d’envoyer le montant en CHF, les éventuels frais de conversion sont à la charge de la personne qui paie. La mission sera programmée après le paiement.'};
  var EN={s:ref?'ACK24 – Your mission idea':'ACK24 – Your mission is accepted',
    b:ref?'Thank you for the mission idea. It was not selected this time. There is nothing to pay.':'Your mission idea is accepted. Here is the payment link: [lien PayPal]. The price is 24 CHF: please send the amount in CHF; any conversion fees are paid by the sender. The mission will be scheduled after payment.'};
  var m=fr?FR:EN,body=(fr?'Bonjour,':'Hello,')+'\n\n'+m.b+'\n\n« '+p.mission+' »\n\n'+(fr?'Merci et à bientôt,':'Thank you,')+'\nACK24';
  return {to:p.email,subject:m.s,body:body,fr:fr?null:FR.b};
}
function proposal(p){
  var els=[h('div',{'class':'between small'},h('span',null,h('b',{'class':'o'},ST[p.status]||p.status),' · '+p.name+' · '+(LANGS[p.lang]||p.lang||'?')),h('span',null,fdate(p.created))),
    h('div',{'class':'mission'},p.mission),h('div',{'class':'small'},p.email)];
  var m=S.mail&&S.mail.id===p.id?S.mail.kind:null;
  if(m){
    var M=mailFor(p,m),href='mailto:'+encodeURIComponent(M.to).replace('%40','@')+'?subject='+encodeURIComponent(M.subject)+'&body='+encodeURIComponent(M.body);
    els.push(h('div',{'class':'mail col'},h('div',null,h('b',null,'Objet : '),M.subject),h('div',{'class':'pre'},M.body),
      M.fr?h('div',{'class':'small'},'En français : '+M.fr):null,
      m==='accept'?h('div',{'class':'small'},'Remplace [lien PayPal] avant l’envoi, et vérifie le nom affiché par PayPal.'):null,
      h('div',{'class':'small'},'Vérifie que le champ « De » est admin@ackfix.com.'),
      h('a',{'class':'solid',href:href},'1. Ouvrir l’e-mail'),
      sure('mail'+p.id,m==='accept'?'2. Marquer comme acceptée':'2. Marquer comme refusée',function(){action('ack24_admin_proposal',{p_id:p.id,p_action:m},'Statut enregistré.');}),
      btn('Annuler',function(){S.mail=null;S.confirm='';draw();})));
  }else if(p.status==='new'){
    els.push(h('div',{'class':'row grow'},btn('Accepter',function(){S.mail={id:p.id,kind:'accept'};draw();},'solid'),btn('Refuser',function(){S.mail={id:p.id,kind:'refuse'};draw();})));
  }else if(p.status==='accepted'){
    els.push(h('div',{'class':'row grow'},sure('paid'+p.id,'Marquer comme payée',function(){action('ack24_admin_proposal',{p_id:p.id,p_action:'paid'});},'solid'),
      btn('Revoir l’e-mail',function(){S.mail={id:p.id,kind:'accept'};draw();})));
  }else if(p.status==='paid'){
    els.push(h('label',{'for':'day'+p.id,'class':'small'},'Jour de la mission (au plus tôt : '+fdate(S.data.earliest)+')'),
      h('input',{id:'day'+p.id,type:'date',min:S.data.earliest}),
      h('label',{'for':'tr'+p.id,'class':'small'},'Traductions (facultatif, une par ligne : « en: texte »). Sans traduction, le texte envoyé s’affiche partout.'),
      h('textarea',{id:'tr'+p.id,rows:'3'}),
      btn('Programmer',function(){var day=val('day'+p.id),tr=parseTr(val('tr'+p.id));if(!day){S.note='Choisis une date.';draw();return;}if(tr.bad.length){S.note='Ligne de traduction non comprise : '+tr.bad[0];draw();return;}action('ack24_admin_proposal',{p_id:p.id,p_action:'schedule',p_day:day,p_texts:tr.o},'Mission programmée.');},'solid'));
  }else if(p.status==='scheduled'){
    els.push(h('div',null,'Programmée le '+fdate(p.day)),sure('un'+p.id,'Annuler la date',function(){action('ack24_admin_proposal',{p_id:p.id,p_action:'unschedule'},'Date annulée.');}));
  }
  if(!m&&p.status!=='scheduled')els.push(sure('del'+p.id,'Supprimer définitivement',function(){action('ack24_admin_proposal',{p_id:p.id,p_action:'delete'},'Proposition supprimée.');},'link'));
  return h('div',{'class':'box col'},els);
}
function proposals(){
  var list=S.data.list||[],F=[['all','Toutes'],['new','En attente'],['accepted','Acceptées'],['paid','Payées'],['scheduled','Programmées'],['refused','Refusées']];
  var shown=list.filter(function(p){return S.fil==='all'||p.status===S.fil;});
  return [h('div',{'class':'row'},F.map(function(f){var n=f[0]==='all'?list.length:list.filter(function(p){return p.status===f[0];}).length;return chip(f[1]+' '+n,S.fil===f[0],function(){S.fil=f[0];S.mail=null;draw();});})),
    shown.length?shown.map(proposal):h('div',{'class':'small'},'Aucune proposition ici.')];
}
// ---------- défis
var SRC={list:'Liste',custom:'Défi personnalisé',sponsor:'Sponsorisée',special:'Mission spéciale'};
function challenges(){
  var d=S.data;
  function lines(){var fr=val('c-fr'),tr=parseTr(val('c-tr'));if(fr.length<5){S.note='Écris le défi en français.';draw();return null;}if(tr.bad.length){S.note='Ligne de traduction non comprise : '+tr.bad[0];draw();return null;}var o=tr.o;o.fr=fr;o.orig=o.en||fr;return o;}
  return [title('Jour 1'),h('div',{'class':'box col'},h('div',null,'La mission 001 est le ',h('b',null,fdate(d.start)),'.'),
      h('input',{id:'start',type:'date',value:d.start,'aria-label':'Date du jour 1'}),
      sure('start','Changer la date du jour 1',function(){var v=S.startValue;if(!v)return;action('ack24_admin_calendar',{p_action:'start',p_day:v},'Date du jour 1 enregistrée.');}),
      h('div',{'class':'small'},'À choisir avant le lancement : après, la changer décale les numéros de mission.')),
    title('Les 45 prochains jours'),
    h('div',{'class':'box col'},(d.calendar||[]).map(function(c){return h('div',{'class':'day'},h('div',{'class':'small'},fdate(c.day,{weekday:'short',day:'2-digit',month:'2-digit'})+' · '+String(c.number).padStart(3,'0')+' · ',h('b',{'class':c.source==='list'?'':'o'},SRC[c.source]||c.source),c.sponsor?' · '+c.sponsor:''),h('div',null,textOf(c.texts)),
      c.source==='custom'?sure('rm'+c.day,'Retirer ce défi',function(){action('ack24_admin_calendar',{p_action:'custom',p_day:c.day,p_texts:null},'Défi retiré.');},'link'):null);})),
    title('Ajouter un défi'),h('div',{'class':'box col'},h('div',{'class':'small'},'La liste contient '+d.total+' défis. Elle tourne en boucle.'),
      h('label',{'for':'c-fr','class':'small'},'Défi en français'),h('textarea',{id:'c-fr',rows:'2',maxlength:'160'}),
      h('label',{'for':'c-tr','class':'small'},'Traductions (facultatif, une par ligne : « en: texte »). Sans anglais, les autres langues voient le français.'),h('textarea',{id:'c-tr',rows:'4'}),
      btn('Ajouter à la fin de la liste',function(){var o=lines();if(o)action('ack24_admin_calendar',{p_action:'add',p_texts:o},'Défi ajouté à la liste.');},'solid'),
      h('label',{'for':'c-day','class':'small'},'Ou l’imposer à une date précise'),h('input',{id:'c-day',type:'date',min:d.earliest}),
      btn('Programmer à cette date',function(){var day=val('c-day');if(!day){S.note='Choisis une date.';draw();return;}var o=lines();if(o)action('ack24_admin_calendar',{p_action:'custom',p_day:day,p_texts:o},'Défi programmé.');}))];
}
// ---------- page
function draw(){
  // la saisie est gardée quand la page est redessinée
  var kept={};Array.prototype.forEach.call(root.querySelectorAll('input[id],textarea[id]'),function(e){kept[e.id]=e.value;});
  if(kept.start)S.startValue=kept.start;
  var y=window.scrollY,els=[h('h1',null,h('span',{'class':'logo'},'ACK',h('span',{'class':'o'},'24')),' · Statistiques'),h('div',{'class':'small'},'Page privée, non référencée.'),
    S.note?h('div',{'class':'note',role:'status'},S.note):null];
  if(!S.data){
    var input=h('input',{id:'code',type:'password',placeholder:'Code d’accès','aria-label':'Code d’accès',autocomplete:'current-password'});
    els.push(h('form',{id:'login','class':'row'},input,h('button',{type:'submit','class':'solid',disabled:S.busy},S.busy?'…':'Voir')));
  }else{
    els.push(h('div',{'class':'row grow'},['Résumé','Propositions ('+(S.data.list||[]).filter(function(p){return p.status==='new';}).length+')','Défis'].map(function(n,i){return chip(n,S.tab===i,function(){S.tab=i;S.note='';S.mail=null;S.confirm='';draw();});})),
      S.tab===0?summary():S.tab===1?proposals():challenges(),
      btn('Verrouiller',function(){S.code='';S.data=null;S.note='';try{sessionStorage.removeItem('ack24.code');}catch(e){}root.textContent='';draw();}));
  }
  var wrapper=h('main',null,els);root.textContent='';root.appendChild(wrapper);
  Object.keys(kept).forEach(function(id){var e=document.getElementById(id);if(e&&id!=='code')e.value=kept[id];});
  var st=document.getElementById('start');if(st)st.addEventListener('input',function(){S.startValue=st.value;});
  if(st&&!S.startValue)S.startValue=st.value;
  var f=document.getElementById('login');if(f)f.addEventListener('submit',function(e){e.preventDefault();var c=val('code');if(!c)return;S.code=c;S.note='';load();});
  window.scrollTo(0,y);
}
draw();if(S.code)load();
})();

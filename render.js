// petit moteur d'affichage : <sc-if> et {{ valeurs }}, sans redessiner ce qui ne change pas
(function(){
'use strict';
var HOLE=/\{\{\s*([\w.]+)\s*\}\}/g, SVG='http://www.w3.org/2000/svg';
function get(v,path){return path.split('.').reduce(function(o,k){return o==null?o:o[k];},v);}
function filler(str){return function(v){return str.replace(HOLE,function(_,p){var x=get(v,p);return x==null?'':String(x);});};}
function compile(node,parent,binds,ctx){
  if(node.nodeType===3){
    var t=document.createTextNode(node.nodeValue);parent.appendChild(t);
    if(node.nodeValue.indexOf('{{')>=0){var f=filler(node.nodeValue),last;binds.push(function(v){var s=f(v);if(s!==last){last=s;t.nodeValue=s;}});}
    return;
  }
  if(node.nodeType!==1)return;
  if(node.localName==='sc-if'){
    var path=node.getAttribute('value').replace(/[{}\s]/g,'');
    var anchor=document.createComment('if');parent.appendChild(anchor);
    var frag=document.createDocumentFragment(),inner=[];
    Array.prototype.forEach.call(node.childNodes,function(c){compile(c,frag,inner,ctx);});
    var nodes=Array.prototype.slice.call(frag.childNodes),shown=false;
    // les contenus gardent leurs noeuds : un formulaire ne perd pas ce qui est saisi
    binds.push(function(v){
      var want=!!get(v,path);
      if(want){inner.forEach(function(b){b(v);});}
      if(want!==shown){shown=want;
        if(want){var f=document.createDocumentFragment();collect().forEach(function(n){f.appendChild(n);});anchor.parentNode.insertBefore(f,anchor);}
        else{collect().forEach(function(n){if(n.parentNode){frag.appendChild(n);}});}
      }
    });
    // les sc-if imbriqués ajoutent des noeuds avant leur repère : on prend la liste entre deux repères
    var start=document.createComment('start');frag.insertBefore(start,frag.firstChild);
    var end=document.createComment('end');frag.appendChild(end);
    function collect(){var out=[],n=start;while(n){out.push(n);if(n===end)break;n=n.nextSibling;}return out;}
    return;
  }
  var el=node.namespaceURI===SVG?document.createElementNS(SVG,node.localName):document.createElement(node.localName);
  Array.prototype.forEach.call(node.attributes,function(a){
    var name=a.name,val=a.value;
    if(name==='data-on'){var h=val.replace(/[{}\s]/g,'');el.addEventListener('click',function(e){var fn=get(ctx.vals,h);if(fn)fn(e);});return;}
    if(name.indexOf('hint-')===0)return;
    if(name==='data-html'){var last0;binds.push(function(v){var s=get(v,val)||'';if(s!==last0){last0=s;el.innerHTML=s;}});return;}
    if(val.indexOf('{{')<0){el.setAttributeNS(a.namespaceURI,name,val);return;}
    var f=filler(val),last;
    if(name==='disabled'){binds.push(function(v){el.disabled=!!get(v,val.replace(/[{}\s]/g,''));});return;}
    binds.push(function(v){var s=f(v);if(s!==last){last=s;el.setAttribute(name,s);}});
  });
  parent.appendChild(el);
  Array.prototype.forEach.call(node.childNodes,function(c){compile(c,el,binds,ctx);});
}
window.ackMount=function(tpl,root){
  var ctx={vals:{}},binds=[],frag=document.createDocumentFragment();
  Array.prototype.forEach.call(tpl.content.childNodes,function(c){compile(c,frag,binds,ctx);});
  root.appendChild(frag);
  return function(v){ctx.vals=v;binds.forEach(function(b){b(v);});};
};
})();

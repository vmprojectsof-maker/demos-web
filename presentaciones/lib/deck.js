/* Motor de las presentaciones V&M: escala, entradas, transiciones por tema, demos en vivo. */
window.DECK=function(o){
var D=document,$=function(s,c){return(c||D).querySelector(s)},$$=function(s,c){return Array.prototype.slice.call((c||D).querySelectorAll(s))};
var rm=matchMedia('(prefers-reduced-motion: reduce)').matches,st=$('#st'),tr=$('#tr'),S=$$('.s'),n=S.length,cur=-1,ocu=false,TL=[],fr=null,ui=$('.ui');
gsap.registerPlugin(SplitText);gsap.defaults({ease:'power3.out',duration:1});
function esc(){var k=Math.min(innerWidth/1920,innerHeight/1080);st.style.transform='translate('+(innerWidth-1920*k)/2+'px,'+(innerHeight-1080*k)/2+'px) scale('+k+')'}esc();addEventListener('resize',esc);
/* entradas: data-t tipo, data-d segundo de inicio */
function linea(s){var t=gsap.timeline({paused:true}),at=.15;
 $$('[data-t]',s).forEach(function(e){var k=e.dataset.t,d=e.dataset.d!==undefined?+e.dataset.d:at,kids=e.dataset.h!==undefined?Array.prototype.slice.call(e.children):e,sg=+(e.dataset.s||.12);
  if(k==='letras'||k==='lineas'||k==='palabras'){var sp=SplitText.create(e,k==='lineas'?{type:'lines',mask:'lines',linesClass:'ln'}:k==='palabras'?{type:'words'}:{type:'words,chars'}),q=k==='lineas'?sp.lines:k==='palabras'?sp.words:sp.chars;
   if(k==='lineas')t.from(q,{yPercent:115,duration:1.1,ease:'power4.out',stagger:.11},d);else if(k==='palabras')t.from(q,{opacity:0,y:40,duration:.8,stagger:.07},d);else t.from(q,Object.assign({opacity:0,duration:.9,stagger:.035,ease:'power4.out'},o.letra||{yPercent:60}),d);at=d+.35}
  else if(k==='dibuja'){$$('path,line,circle,polyline,ellipse,rect',e).forEach(function(p,i){var L=p.getTotalLength?p.getTotalLength():0;if(L){t.fromTo(p,{strokeDasharray:L+1,strokeDashoffset:L+1},{strokeDashoffset:0,duration:+(e.dataset.dur||1.6),ease:'power2.inOut'},d+i*sg)}});at=d+.2}
  else if(k==='logo'){t.from($('.li',e),{x:-260,opacity:0,duration:.9,ease:'expo.out'},d).from($('.ld',e),{x:260,opacity:0,duration:.9,ease:'expo.out'},d).from($$('.q',e),{x:220,y:-260,rotation:180,opacity:0,transformOrigin:'50% 50%',stagger:.1,duration:.9,ease:'expo.out'},d+.35).from($$('tspan',e),{opacity:0,stagger:.04,duration:.3},d+.7);at=d+.6}
  else{var f={up:{y:70,opacity:0},down:{y:-70,opacity:0},left:{x:-110,opacity:0},right:{x:110,opacity:0},zoom:{scale:.82,opacity:0},pop:{scale:0,ease:'back.out(1.6)'},gira:{rotation:-40,scale:.6,opacity:0},fade:{opacity:0},abre:{clipPath:'inset(100% 0% 0% 0%)',ease:'power4.inOut',duration:1.2},lado:{clipPath:'inset(0% 100% 0% 0%)',ease:'power4.inOut',duration:1.2},cae:{y:-900,rotation:-8,ease:'bounce.out',duration:1.3}}[k]||{opacity:0};
   if(f.clipPath)t.fromTo(kids,{clipPath:f.clipPath},{clipPath:'inset(0% 0% 0% 0%)',ease:f.ease,duration:f.duration,stagger:sg},d);else t.from(kids,Object.assign({stagger:sg},f),d);at=d+.22}});
 if(o.extra&&o.extra[s.dataset.k])o.extra[s.dataset.k](s,t);return t}
/* demos en vivo */
var tm=[];function limpia(){tm.forEach(clearTimeout);tm=[];if(fr){var v=fr.parentNode;v.classList.remove('vivo');v.removeChild(fr);fr=null}$$('[data-recorre]').forEach(function(b){b.setAttribute('aria-pressed','false');b.textContent='Recorrer solo'})}
function monta(s){var v=$('.v[data-u]',s);if(!v)return;tm.push(setTimeout(function(){var f=D.createElement('iframe'),w=+v.dataset.w,h=v.clientHeight*w/v.clientWidth;f.title='Demo en vivo';f.width=w;f.height=Math.round(h);f.style.width=w+'px';f.style.height=h+'px';f.style.transform='scale('+v.clientWidth/w+')';f.src=v.dataset.u;fr=f;v.appendChild(f);f.addEventListener('load',function(){tm.push(setTimeout(function(){v.classList.add('vivo')},700));if(!rm)tm.push(setTimeout(function(){recorre(true)},6200))})},rm?100:1300))}
function recorre(si){if(!fr)return;var b=$('[data-recorre]',S[cur]);var on=si===undefined?b.getAttribute('aria-pressed')!=='true':si;b.setAttribute('aria-pressed',on);b.textContent=on?'Pausar':'Recorrer solo';fr.contentWindow.postMessage({vm:on?'recorre':'para'},'*')}
addEventListener('message',function(e){if(!fr||e.source!==fr.contentWindow||!e.data)return;if(e.data.vm==='tecla')tecla(e.data.k);if(e.data.vm==='parado'){var b=$('[data-recorre]',S[cur]);if(b){b.setAttribute('aria-pressed','false');b.textContent='Recorrer solo'}tm.forEach(clearTimeout);tm=[];fr.parentNode.classList.add('vivo')}});
$$('[data-recorre]').forEach(function(b){b.addEventListener('click',function(){recorre()})});
/* fotos: primero la lamina actual y las dos siguientes; el resto, ya con la portada en pantalla */
function carga(i){if(S[i])$$("img[data-src]",S[i]).forEach(function(m){m.src=m.dataset.src;m.removeAttribute("data-src")})}
/* cambio */
function pon(i){if(cur>=0){S[cur].classList.remove('on');S[cur].inert=true;limpia()}cur=i;carga(i);carga(i+1);carga(i+2);var s=S[i];s.classList.add('on');s.inert=false;history.replaceState(null,'','#'+(i+1));$('.ui span').textContent=(i+1)+' / '+n;$('.nota').textContent=s.dataset.n||'';o.progreso&&o.progreso(i/(n-1),i,n,rm);
 if(rm)TL[i].progress(1);else TL[i].play(0)}
function va(i){if(ocu||i<0||i>=n||i===cur)return;if(rm){pon(i);monta(S[i]);return}ocu=true;var dir=i>cur?1:-1;TL[cur]&&TL[cur].pause();
 o.transicion(tr,dir,function(){pon(i);TL[i].pause(0);},function(){TL[i].play(0)},function(){tr.innerHTML='';ocu=false;monta(S[i])})}
function tecla(k){if(k==='ArrowRight'||k==='PageDown'||k===' ')va(cur+1);else if(k==='ArrowLeft'||k==='PageUp')va(cur-1);else if(k==='Home')va(0);else if(k==='End')va(n-1);else if(k==='f'||k==='F')full();else if(k==='n'||k==='N')$('.nota').classList.toggle('ve');else if(k==='r'||k==='R')recorre()}
function full(){if(D.fullscreenElement)D.exitFullscreen();else if(D.documentElement.requestFullscreen)D.documentElement.requestFullscreen()}
D.addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key===' '&&e.target.closest('button,a'))return;if([' ','ArrowRight','ArrowLeft','PageDown','PageUp'].indexOf(e.key)>=0)e.preventDefault();tecla(e.key)});
var wt=0;addEventListener('wheel',function(e){var t=Date.now();if(Math.abs(e.deltaY)<25||t-wt<1500)return;wt=t;va(cur+(e.deltaY>0?1:-1))},{passive:true});
var tx=null,ty;addEventListener('touchstart',function(e){tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});addEventListener('touchend',function(e){if(tx===null)return;var d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>60&&Math.abs(d)>Math.abs(e.changedTouches[0].clientY-ty))va(cur+(d<0?1:-1));tx=null});
$('[data-a="-1"]').onclick=function(){va(cur-1)};$('[data-a="1"]').onclick=function(){va(cur+1)};$('[data-a="f"]').onclick=full;$('[data-a="n"]').onclick=function(){$('.nota').classList.toggle('ve')};
var ut;function ve(){ui.classList.remove('ido');clearTimeout(ut);ut=setTimeout(function(){ui.classList.add('ido')},2600)}addEventListener('pointermove',ve);addEventListener('pointerdown',ve);ve();
addEventListener('hashchange',function(){var i=parseInt(location.hash.slice(1),10)-1;if(i>=0&&i<n)va(i)});
var ya=false;function go(){if(ya)return;ya=true;S.forEach(function(s,i){s.inert=true;TL[i]=linea(s)});o.inicia&&o.inicia(rm);var i=parseInt(location.hash.slice(1),10)-1;i=i>=0&&i<n?i:0;pon(i);monta(S[i]);window.DECK.va=va;window.DECK.listo=true;D.documentElement.classList.add("listo");var k=0,fin=function(){if(k<n){carga(k++);setTimeout(fin,500)}};setTimeout(fin,2500)}
Promise.race([D.fonts?D.fonts.ready:Promise.resolve(),new Promise(function(r){setTimeout(r,1800)})]).then(go);
};
/* utilidades para transiciones */
window.CAPA=function(p,css,html){var e=document.createElement('div');e.style.cssText='position:absolute;'+css;if(html)e.innerHTML=html;p.appendChild(e);return e};

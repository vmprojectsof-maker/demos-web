/* Base comun de los demos: scroll suave, revelados y utilidades. */
(function(){
var rm=matchMedia('(prefers-reduced-motion: reduce)').matches,fino=matchMedia('(hover:hover) and (pointer:fine)').matches,D=document,H=D.documentElement;
gsap.registerPlugin(ScrollTrigger,SplitText);
gsap.defaults({ease:'power3.out',duration:.9});
ScrollTrigger.config({ignoreMobileResize:true});
var VM=window.VM={rm:rm,fino:fino,ok:true,lenis:null};
VM.$=function(s,c){return(c||D).querySelector(s)};VM.$$=function(s,c){return Array.prototype.slice.call((c||D).querySelectorAll(s))};
if(!rm&&fino){var l=VM.lenis=new Lenis({lerp:.1,smoothWheel:true});l.on('scroll',ScrollTrigger.update);gsap.ticker.add(function(t){l.raf(t*1000)});gsap.ticker.lagSmoothing(0)}
VM.ir=function(t){if(VM.lenis)VM.lenis.scrollTo(t,{duration:1.4});else{var e=typeof t==='string'?VM.$(t):t;if(e)e.scrollIntoView({behavior:rm?'auto':'smooth'})}};
D.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a)return;var h=a.getAttribute('href');e.preventDefault();cierra();
 if(h==='#'||h==='#inicio'){VM.ir(D.body);return}var t=VM.$(h);if(t){VM.ir(t);t.setAttribute('tabindex','-1');t.focus({preventScroll:true})}});
/* menu de celular */
var b=VM.$('[data-burger]'),m=VM.$('[data-menu]');
function cierra(){if(!b||!H.classList.contains('menu'))return;H.classList.remove('menu');b.setAttribute('aria-expanded','false');if(m)m.inert=true;VM.lenis&&VM.lenis.start()}
if(b&&m){m.inert=true;b.addEventListener('click',function(){var o=H.classList.toggle('menu');b.setAttribute('aria-expanded',o);m.inert=!o;if(VM.lenis)o?VM.lenis.stop():VM.lenis.start()});D.addEventListener('keydown',function(e){if(e.key==='Escape'){var o=H.classList.contains('menu');cierra();o&&b.focus()}})}
/* barra: se esconde al bajar */
var nav=VM.$('[data-nav]');if(nav){var y0=0;ScrollTrigger.create({start:0,end:'max',onUpdate:function(s){var y=s.scroll();if(Math.abs(y-y0)<6)return;nav.classList.toggle('fuera',y>y0&&y>200&&!H.classList.contains('menu'));nav.classList.toggle('solida',y>80);y0=y}})}
VM.revela=function(){if(rm)return;
 ScrollTrigger.batch('[data-r]',{start:'top 88%',once:true,onEnter:function(e){gsap.fromTo(e,{y:38,opacity:0},{y:0,opacity:1,stagger:.08,clearProps:'transform',overwrite:true})}});
 VM.$$('[data-l]').forEach(function(e){SplitText.create(e,{type:'lines',mask:'lines',linesClass:'ln',autoSplit:true,onSplit:function(s){return gsap.from(s.lines,{yPercent:112,duration:1.05,ease:'power4.out',stagger:.1,scrollTrigger:{trigger:e,start:'top 86%',once:true}})}})});
 VM.$$('[data-par]').forEach(function(f){var i=VM.$('img',f);if(i)gsap.fromTo(i,{yPercent:-6},{yPercent:6,ease:'none',scrollTrigger:{trigger:f,start:'top bottom',end:'bottom top',scrub:true}})});
 VM.$$('[data-abre]').forEach(function(f){gsap.fromTo(f,{clipPath:f.dataset.abre||'inset(100% 0 0 0)'},{clipPath:'inset(0% 0% 0% 0%)',duration:1.2,ease:'power4.inOut',scrollTrigger:{trigger:f,start:'top 82%',once:true}})})};
VM.iman=function(s){if(rm||!fino)return;VM.$$(s).forEach(function(e){var x=gsap.quickTo(e,'x',{duration:.45}),y=gsap.quickTo(e,'y',{duration:.45});e.addEventListener('pointermove',function(v){var r=e.getBoundingClientRect();x((v.clientX-r.left-r.width/2)*.22);y((v.clientY-r.top-r.height/2)*.22)});e.addEventListener('pointerleave',function(){x(0);y(0)})})};
/* acordeon accesible */
VM.acordeon=function(s){VM.$$(s).forEach(function(b){var p=D.getElementById(b.getAttribute('aria-controls'));p.style.display='grid';p.style.gridTemplateRows='0fr';p.style.transition='grid-template-rows .45s cubic-bezier(.22,1,.36,1)';p.firstElementChild.style.overflow='hidden';p.inert=true;
 b.addEventListener('click',function(){var o=b.getAttribute('aria-expanded')==='true';VM.$$(s).forEach(function(c){c.setAttribute('aria-expanded','false');var q=D.getElementById(c.getAttribute('aria-controls'));q.style.gridTemplateRows='0fr';q.inert=true});if(!o){b.setAttribute('aria-expanded','true');p.style.gridTemplateRows='1fr';p.inert=false}setTimeout(function(){ScrollTrigger.refresh()},500)})})};
/* grupos de opciones tipo chip (botones con aria-pressed) */
VM.chips=function(g,f){g=typeof g==='string'?VM.$(g):g;g.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;VM.$$('button',g).forEach(function(x){x.setAttribute('aria-pressed',x===b)});f&&f(b.dataset.v||b.textContent.trim(),b)})};
VM.dias=function(n){var r=[],d=new Date();for(var i=1;i<=n;i++){r.push(new Date(d.getFullYear(),d.getMonth(),d.getDate()+i))}return r};
VM.fecha=function(d,o){return d.toLocaleDateString(document.documentElement.lang==='en'?'en-US':'es-HN',o||{weekday:'long',day:'numeric',month:'long'})};
/* prepara durante la entrada lo que cuesta pintar por primera vez (formularios, trazos): sin esto hay un tiron al bajar */
VM.tibia=function(){if(rm)return;var c=VM.$$('[data-tibia]');if(!c.length)return;var b=D.createElement('div');b.setAttribute('aria-hidden','true');b.inert=true;b.style.cssText='position:fixed;inset:0;z-index:101;opacity:.004;pointer-events:none;overflow:hidden;contain:strict';c.forEach(function(e){var k=e.cloneNode(true);VM.$$('[id],[name],[for],[data-r],[data-l]',k).concat(k).forEach(function(x){['id','name','for','data-r','data-l','data-tibia'].forEach(function(a){x.removeAttribute(a)})});var w=D.createElement('div');w.className=e.dataset.tibia||'';w.style.cssText='position:absolute;inset:0;padding:20px;height:auto;display:block;background:none';w.appendChild(k);b.appendChild(w)});D.body.appendChild(b);setTimeout(function(){D.body.contains(b)&&D.body.removeChild(b)},1300)};
/* vm-puente: dentro de una presentacion, se recorre solo y pasa las flechas */
if(window.parent!==window){H.style.scrollbarWidth='none';var rt=null,para=function(av){if(!rt)return;rt.kill();rt=null;if(av)parent.postMessage({vm:'parado'},'*')};
 addEventListener('message',function(e){if(e.source!==parent||!e.data)return;if(e.data.vm==='para')para();if(e.data.vm==='recorre'){para();var fin=D.documentElement.scrollHeight-innerHeight,ob={y:scrollY>fin-40?0:scrollY};rt=gsap.to(ob,{y:fin,duration:Math.max(4,(fin-ob.y)/420),ease:'none',delay:.2,onUpdate:function(){if(VM.lenis)VM.lenis.scrollTo(ob.y,{immediate:true,force:true});else scrollTo(0,ob.y)},onComplete:function(){para(true)}})}});
 ['wheel','pointerdown','touchstart'].forEach(function(n){addEventListener(n,function(){if(rt)para(true);else parent.postMessage({vm:'parado'},'*')},{passive:true})});
 D.addEventListener('keydown',function(e){if(['ArrowRight','ArrowLeft','PageUp','PageDown'].indexOf(e.key)>=0&&!e.target.closest('input,select,textarea,[role=tablist]')){e.preventDefault();parent.postMessage({vm:'tecla',k:e.key},'*')}})}
/* arranque tras las fuentes, con tope */
VM.inicia=function(f){var h=false;function go(){if(h)return;h=true;f();VM.revela();setTimeout(VM.tibia,150);ScrollTrigger.sort();ScrollTrigger.refresh()}(D.fonts&&D.fonts.ready?D.fonts.ready:Promise.resolve()).then(go);setTimeout(go,1500);addEventListener('load',function(){ScrollTrigger.refresh()})};
})();

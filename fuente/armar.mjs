// Arma los demos: node fuente/armar.mjs
import {readFileSync,writeFileSync,existsSync,readdirSync,copyFileSync} from "fs";import {execSync} from "child_process";
const R=new URL("..",import.meta.url).pathname.slice(1).replace(/%20/g," ");
let dim={};const cache=R+"fuente/medidas.json";
execSync(`python -c "import glob,json;from PIL import Image;json.dump({f.replace(chr(92),'/'):Image.open(f).size for f in glob.glob('*/img/*.webp')},open('fuente/medidas.json','w'))"`,{cwd:R});dim=JSON.parse(readFileSync(cache));
for(const f of readdirSync(R+"fuente").filter(f=>f.endsWith(".html"))){const n=f.slice(0,-5);let s=readFileSync(R+"fuente/"+f,"utf8");
 const raiz=n==="index";const L=raiz?"lib/":"../lib/";
 const meta=JSON.parse(s.match(/<!--meta(.*?)-->/s)[1]);s=s.replace(/<!--meta.*?-->\s*/s,"");
 const im=(nom,alt,sizes="100vw",attrs="loading=\"lazy\"")=>{const c=raiz?nom.split("/")[0]:n,b=raiz?nom.split("/")[1]:nom,p=raiz?c+"/img/":"img/";const k=`${c}/img/${b}.webp`;if(!dim[k])throw Error("falta "+k);const[w,h]=dim[k],[wm]=dim[`${c}/img/${b}-m.webp`];
  return `<img src="${p}${b}.webp" srcset="${p}${b}-m.webp ${wm}w, ${p}${b}.webp ${w}w" sizes="${sizes}" width="${w}" height="${h}" alt="${alt}" decoding="async" ${attrs}>`};
 s=s.replace(/\{\{img:(.+?)\}\}/g,(_,x)=>im(...x.split("|")));
 const libs=["gsap.min.js","ScrollTrigger.min.js","SplitText.min.js",...(meta.libs||[]),"lenis.min.js","base.js"].map(x=>`<script src="${L}${x}"></script>`).join("\n");
 const[css,resto]=s.split("<!--cuerpo-->");const[cuerpo,js]=resto.split("<!--js-->");
 const pie=raiz?"":`<div class="vm"><span>${meta.pie||"Sitio de demostración: el negocio, los precios y los datos son ficticios."}</span><span><a href="creditos.html">Créditos de fotos</a> &nbsp; <a href="../index.html">Ver todos los demos</a> &nbsp; <a href="https://vmprojects.site" target="_blank" rel="noopener">Diseño: V&amp;M Projects</a></span></div>`;
 const out=`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><script>/* abierto desde la PC: ir a la misma pagina en internet, para que el enlace se pueda compartir */if(location.protocol==="file:"){var vmP=decodeURIComponent(location.pathname).match(/\\/demos-web\\/(.*)$/);if(vmP&&!/(^|\\/)fuente\\//.test(vmP[1]))location.replace("https://vmprojectsof-maker.github.io/demos-web/"+vmP[1].replace(/(^|\\/)index\\.html$/,"$1")+location.hash)}</script><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${meta.titulo}</title><meta name="description" content="${meta.desc}"><meta name="robots" content="noindex"><meta name="theme-color" content="${meta.color}">
<meta property="og:title" content="${meta.titulo}"><meta property="og:description" content="${meta.desc}"><meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='${encodeURIComponent(meta.icono||meta.color)}'/%3E%3C/svg%3E">
<script>document.documentElement.classList.add('js');setTimeout(function(){if(!window.VM||!VM.ok)document.documentElement.classList.remove('js')},4000)</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${meta.fuentes}&display=swap">
<link rel="stylesheet" href="${L}base.css">
${css.trim()}
</head><body><a class="skip" href="#contenido">Saltar al contenido</a>
${cuerpo.replace("{{vm}}",pie).trim()}
${libs}
${js.trim()}
</body></html>`;
 writeFileSync(R+(raiz?"index.html":n+"/index.html"),out);console.log(n,(out.length/1024).toFixed(0)+"KB")}
const cr=JSON.parse(readFileSync(R+"creditos-fotos.json"));
for(const c in cr)writeFileSync(`${R}${c}/creditos.html`,`<!doctype html><html lang="es"><meta charset="utf-8"><script>/* abierto desde la PC: ir a la misma pagina en internet, para que el enlace se pueda compartir */if(location.protocol==="file:"){var vmP=decodeURIComponent(location.pathname).match(/\\/demos-web\\/(.*)$/);if(vmP&&!/(^|\\/)fuente\\//.test(vmP[1]))location.replace("https://vmprojectsof-maker.github.io/demos-web/"+vmP[1].replace(/(^|\\/)index\\.html$/,"$1")+location.hash)}</script><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Créditos de fotos</title><body style="font:17px/1.7 system-ui;max-width:640px;margin:48px auto;padding:0 20px"><h1>Créditos de fotos</h1>${cr[c].length&&typeof cr[c]!=="string"?`<p>Fotografías de Unsplash, usadas con su licencia gratuita.</p><ul>${cr[c].map(x=>`<li><a href="${x.link}">${x.autor.replace(/</g,"&lt;")}</a></li>`).join("")}</ul>`:(typeof cr[c]==="string"?"<p>"+cr[c]+"</p>":"<p>Este demo no usa fotografías: los productos son dibujos y modelos 3D hechos para el demo.</p>")}<p><a href="index.html">Volver al demo</a></p></body></html>`);

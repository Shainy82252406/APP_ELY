window.ADAPT=(function(){
const V="aeiouáéíóúü",STRONG="aeoáéóíú";/* í ú acentuadas rompen diptongo: se tratan como fuertes */
const clean=s=>String(s).replace(/\((?:ON|OFF|G|GESTOS?|OFF\/ON)\)/gi," ").replace(/\([^)]*\)/g," ").replace(/[\/]+/g," | ").replace(/\[[^\]]*\]/g," ");
function wordNuclei(w){/* devuelve lista de índices de letra donde empieza cada núcleo y el mapa letra->núcleo */
 w=w.toLowerCase();let s=w.replace(/qu(?=[eiéí])/g,"qX").replace(/gu(?=[eiéí])/g,"gX");
 if(s==="y")s="i";s=s.replace(/y$/,"i");
 const nuc=[];let i=0;while(i<s.length){if(V.includes(s[i])){let j=i;const grp=[];while(j<s.length&&V.includes(s[j])){grp.push(j);j++}
   let k=0;nuc.push(grp[0]);for(k=1;k<grp.length;k++){const a=s[grp[k-1]],b=s[grp[k]];if(STRONG.includes(a)&&STRONG.includes(b))nuc.push(grp[k])}i=j}else i++}
 return{s,nuc}}
const vcls=g=>/[aá]/.test(g)?"A":/[eoéó]/.test(g)?"E":"I";/* A abierta, E media (e/o), I cerrada (i/u) */
function analyze(text){const raw=clean(text);const toks=raw.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|[.,;:!?¡¿…|]+/g)||[];
 let syl=0,lab=[],prevEndV=false,words=[],vow=[],groups=1,pend=false;
 toks.forEach(t=>{if(/^[.,;:!?¡¿…|]+$/.test(t)){prevEndV=false;if(syl&&/[.!?…|]/.test(t))pend=true;return}
  const {s,nuc}=wordNuclei(t);if(!nuc.length){prevEndV=false;return}
  if(pend){groups++;pend=false}
  const startsV=V.includes(s[0])||(s[0]==="h"&&V.includes(s[1]||""));
  let base=syl;if(prevEndV&&startsV){base=syl-1}/* sinalefa */
  s.split("").forEach((c,ci)=>{if("bvpm".includes(c)){let k=nuc.findIndex(n=>n>ci);if(k<0)k=nuc.length-1;lab.push(base+k)}});
  nuc.forEach((n,k)=>{let e=n;while(e<s.length&&V.includes(s[e])&&(k+1>=nuc.length||e<nuc[k+1]))e++;const c=vcls(s.slice(n,e));const at=base+k;
   if(vow[at]===undefined)vow[at]=c;else if(c==="A"||(c==="E"&&vow[at]==="I"))vow[at]=c});
  syl=base+nuc.length;words.push(t);prevEndV=V.includes(s[s.length-1])});
 return{syl,lab:[...new Set(lab)],words,vow,groups}}

/* regionalismos frecuentes -> opción neutra (pensada para doblaje latinoamericano) */
const REG=[["carro","auto","«Carro» es de México, Colombia y Venezuela; «coche» es de España. «Auto» se entiende en todo el continente."],["coche","auto","«Coche» suena a España."],["pileta","piscina","«Pileta» es rioplatense; «alberca» es mexicano."],["alberca","piscina","«Alberca» es mexicano."],
 ["plata","dinero","«Plata» por dinero es sudamericano coloquial."],["lana","dinero","«Lana» por dinero es mexicano."],["guita","dinero","«Guita» es rioplatense."],["chido","genial","«Chido» es mexicano."],["chévere","genial","«Chévere» es caribeño y andino."],["bacán","genial","«Bacán» es chileno y peruano."],["padrísimo","genial","Mexicano."],["guay","genial","«Guay» es de España."],
 ["chamba","trabajo","Mexicano y andino coloquial."],["laburo","trabajo","Rioplatense."],["curro","trabajo","España."],["parce","amigo","Colombiano."],["pana","amigo","Venezolano y ecuatoriano."],["güey","amigo","Mexicano."],["wey","amigo","Mexicano."],["pibe","chico","Rioplatense."],["chamo","chico","Venezolano."],["mae","amigo","Costarricense."],["tío","amigo","Como muletilla es de España."],["tía","amiga","Como muletilla es de España."],
 ["vale","de acuerdo","«Vale» es de España."],["vosotros","ustedes","En Latinoamérica no se usa «vosotros»."],["coger","tomar","«Coger» es vulgar en varios países (Argentina, México)."],["cono","helado","«Chupar cono» (helado) es colombiano; fuera de Colombia no se entiende o tiene doble sentido."],
 ["frutilla","fresa","«Frutilla» es del Cono Sur."],["patata","papa","«Patata» es de España."],["zumo","jugo","«Zumo» es de España."],["ordenador","computadora","«Ordenador» es de España."],["móvil","celular","«Móvil» es de España."],["guagua","autobús","Caribeño (en Chile es «bebé»)."],["camión","autobús","«Camión» por bus es mexicano."],["rebajas","ofertas","«Rebajas» es más de España; «ofertas» es general."],["barata","oferta","«Barata» como venta con descuento es mexicano."],["cabrón","desgraciado","Su fuerza cambia mucho por país: grosería fuerte en México, casi amistosa en otros. En neutro se suaviza."],["ahorita","ahora","«Ahorita» cambia de sentido según el país."],["platicar","conversar","«Platicar» es mexicano y centroamericano."],["mola","me encanta","«Mola» es jerga de España."],["mogollón","un montón","«Mogollón» es de España."],["manches","me digas","«No manches» es mexicano."],["che","oye","«Che» es rioplatense."],["boludo","amigo","«Boludo» es rioplatense y fuera de allí es un insulto."],["tenés","tienes","El voseo («tenés») es rioplatense y centroamericano; el doblaje neutro usa «tú»."],["mango","peso","«Mango» por dinero es argentino; en el resto es una fruta."],["parcero","amigo","Colombiano."],["full","mucho","«Full» como «mucho» es colombiano y venezolano."],["flojo","perezoso","«Flojo» es perezoso en México o Chile, pero débil en Argentina."],["mijo","hijo","Afectivo y muy usado, pero coloquial."],["mijito","hijito","Afectivo y muy usado, pero coloquial."],["chamaco","niño","Mexicano."],["pírate","vete","España."],["desmadre","desorden","Mexicano y vulgar en otros países."],["tinto","café","En Colombia es café; en el resto del continente es vino."],["bravo","enojado","«Bravo» es enojado en Colombia, pero valiente en otros países."]];
/* puntuación y tipografía del español (RAE). Devuelve el texto corregido y qué se corrigió. Solo cambia signos, espacios y mayúscula inicial */
function ortho(text){let t=String(text).trim();const issues=[];if(!t)return{text:t,issues};
 const fix=(re,to,msg)=>{const n=t.replace(re,to);if(n!==t){t=n;if(msg&&!issues.includes(msg))issues.push(msg)}};
 fix(/…/g,"...","");
 fix(/\.{4,}/g,"...","Los puntos suspensivos son siempre tres.");
 fix(/([^.\s])\.\.(?!\.)/g,"$1...","Los puntos suspensivos son siempre tres.");
 fix(/\s+([,;:?!»”])/g,"$1","No va espacio antes de coma, dos puntos ni signos de cierre.");
 fix(/([^\s.])\s+(\.{1,3})(?=\s|$)/g,"$1$2","El punto y los puntos suspensivos van pegados a la palabra anterior.");
 fix(/([¿¡«“])\s+/g,"$1","Los signos de apertura van pegados a la palabra que sigue.");
 fix(/([?!])\.(?!\.)/g,"$1","Después de ? o ! no se escribe punto.");
 fix(/\?{2,}/g,"?","Un solo signo de pregunta basta.");fix(/!{2,}/g,"!","Un solo signo de exclamación basta.");fix(/¿{2,}/g,"¿","");fix(/¡{2,}/g,"¡","");
 fix(/([,;?!])(?=[A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡])(?<![?!](?=[¿]))/g,"$1 ","Va un espacio después del signo de puntuación.");
 fix(/([a-záéíóúüñ])-$/i,"$1...","Una frase interrumpida se cierra con puntos suspensivos, no con guion.");
 fix(/\s{2,}/g," ","Hay espacios dobles.");
 fix(/^((?:\([^)]*\)\s*|[¡¿"“«\s])*)([a-záéíóúüñ])/,(m,a,b)=>a+b.toUpperCase(),"Empieza con mayúscula.");
 fix(/([^.][.]|[?!])(\s+[¿¡"“«]*)([a-záéíóúüñ])/g,(m,a,s,b)=>/[?!]/.test(a)?m:a+s+b.toUpperCase(),"Después de punto va mayúscula.");
 if(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]$/.test(t)){t+=".";issues.push("Falta el punto final.")}
 return{text:t,issues}}
const VOS=/\b(habéis|tenéis|sois|estáis|queréis|vosotros|vosotras|os\s+\w+)\b/i;
function regionals(text){const low=" "+String(text).toLowerCase().replace(/[^a-záéíóúüñ\s]/g," ")+" ";return REG.filter(([w])=>low.includes(" "+w+" "))}
function grammar(text){const t=String(text).trim(),out=[];if(!t)return out;
 if((t.match(/¿/g)||[]).length!==(t.match(/\?/g)||[]).length)out.push("Revisa los signos de pregunta: en español se abren (¿) y se cierran (?).");
 if((t.match(/¡/g)||[]).length!==(t.match(/!/g)||[]).length)out.push("Revisa los signos de exclamación: abre con ¡ y cierra con !.");
 ortho(t).issues.forEach(x=>out.push(x));
if(VOS.test(t))out.push("Usas formas de «vosotros»: en Latinoamérica se dice «ustedes».");
 if(/\b(\w+)\s+\1\b/i.test(t))out.push("Hay una palabra repetida seguida.");return out}

/* comparación contra el original */
function compare(orig,adapt,on,mo){const o=analyze(orig),a=analyze(adapt);const d=a.syl-o.syl;
 /* mo = mapa de la boca del actor original {lab:[posición relativa 0–1], fin:"A"|"E"|"I"|null}; si no hay, se usa la pista literal */
 const lo=mo?mo.lab:o.lab.map(x=>x/Math.max(1,o.syl-1)),la=a.lab.map(x=>x/Math.max(1,a.syl-1));
 const tol=Math.max(.12,1.5/Math.max(1,o.syl));
 const miss=lo.filter(q0=>!la.some(q=>Math.abs(q-q0)<=tol)).map(q=>Math.round(q*Math.max(1,a.syl-1)));
 const labScore=!on?null:lo.length?Math.round((1-miss.length/lo.length)*4)+1:(a.lab.length>2?4:5);
 /* vocales: compara la apertura de la boca sílaba a sílaba (posición relativa) y la vocal final */
 let vm=0;const n=o.vow.length;for(let i=0;i<n;i++){const j=a.vow.length?Math.round(i*(a.vow.length-1)/Math.max(1,n-1)):-1;if(j>=0&&a.vow[j]===o.vow[i])vm++}
 const ofin=mo&&"fin" in mo?mo.fin:o.vow[o.vow.length-1];
 const vPct=n?vm/n:1,fin=!ofin||(a.vow.length&&ofin===a.vow[a.vow.length-1]);
 const vowScore=!on?null:Math.max(1,Math.min(5,Math.round(vPct*4+(fin?1:0)+.4)));
 const reg=regionals(adapt),gr=grammar(adapt);
 const met=Math.max(1,5-Math.abs(d)),neu=reg.length===0?5:reg.length===1?3:1,pz=o.groups===a.groups;
 return{o,a,d,miss,labScore,vowScore,vPct,fin,ofin,met,neu,reg,gr,pz}}
function tips(c){const t=[];if(!c.a.syl)return t;
 if(c.d<0)t.push(`Te ${-c.d===1?"falta 1 sílaba":"faltan "+(-c.d)+" sílabas"}: alarga con «ya», «muy», «tan», «aquí» o usa una palabra más larga.`);
 if(c.d>0)t.push(`Te ${c.d===1?"sobra 1 sílaba":"sobran "+c.d+" sílabas"}: quita muletillas («bueno», «realmente», «entonces») o busca sinónimos más cortos.`);
 if(c.d===0)t.push("Métrica exacta: misma cantidad de sílabas que el original.");
 c.miss.forEach(x=>t.push(`Cerca de tu sílaba ${x+1} el actor cierra los labios: pon ahí una palabra con M, B o P.`));
 if(c.vowScore!==null&&c.a.syl){const nm={A:"abierta (a)",E:"media (e/o)",I:"cerrada (i/u)"};if(!c.fin)t.push(`El actor original cierra la frase con boca ${nm[c.ofin]}; la tuya con ${nm[c.a.vow[c.a.vow.length-1]]}. En cámara se nota: busca una palabra final con esa vocal.`);
  else if(c.vPct<.5)t.push("La apertura de la boca no se parece a la del actor: intenta que las vocales fuertes (a) caigan donde él abre la boca.")}
 if(!c.pz&&c.a.syl)t.push(`El original tiene ${c.o.groups} bloque${c.o.groups>1?"s":""} de frase y tu versión ${c.a.groups}: respeta las pausas del actor (marca / donde respira).`);
 c.reg.forEach(([w,n,why])=>t.push(`«${w}» → «${n}». ${why}`));c.gr.forEach(g=>t.push(g));return t}
return{analyze,compare,tips,regionals,grammar,ortho,REG,vcls}})();

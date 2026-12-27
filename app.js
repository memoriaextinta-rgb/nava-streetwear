'use strict';
{
const $=i=>document.getElementById(i), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- datos: vienen de config.js ---------- */
const S0=window.SITIO,UN=S0.unidades,KEYS=Object.keys(UN),FLOORS=S0.pisos.lista,z=n=>S0.pisos.z0+(n-FLOORS[0])*S0.pisos.alto;
const wa=t=>`https://wa.me/${S0.wa}?text=${encodeURIComponent(t)}`,saludo=`Hola Sergio, vi la página de ${S0.nombre}. `;
/* ---------- cámaras: mismas cifras que blender/cams.py ---------- */
const wide=()=>innerWidth/innerHeight>.95;
const HC=S0.hero,MOV=innerWidth/innerHeight<=.95,VV=MOV?'p':'l',PRI='hero_'+VV+'_',DES=MOV?HC.giro:0,LEN=HC.lens[VV],ASP=MOV?.5:1.6;HC.a0+=DES*3;const HERO=a=>{const r=(a+HC.a0-90)*Math.PI/180;return{loc:[HC.c[0]+HC.dist*Math.cos(r),HC.c[1]+HC.dist*Math.sin(r),HC.h],to:[HC.c[0],HC.c[1],HC.h],lens:LEN}};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
function proj(c,p,asp){const f=nrm(sub(c.to,c.loc)),r=nrm(cross(f,[0,0,1])),u=cross(r,f),d=sub(p,c.loc),k=c.lens/36/dot(d,f),w=Math.max(1,asp)/asp,h=Math.max(1,asp);return[.5+dot(d,r)*k*(asp>1?1:1/asp),.5-dot(d,u)*k*(asp>1?asp:1)]}
/* ---------- estado ---------- */
let view='torre',unit=KEYS[0],ang=0,sel=null,asp=1.6,night=0,busy=false;
const cam={x:0,y:0,s:1}, world=$('world'), stage=$('stage');
const src=(n,k)=>`img/${n}${k}.webp`;
const has={spin:0,panos:{}};
function names(){const o=wide()?'l':'p';return view==='torre'?[PRI,ASP]:view==='proyecto'?['arr_'+o,o==='l'?1.6:.5]:['plan_'+unit+'_'+o,o==='l'?1.6:.5]}
const ready=s=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=s});
let shown='',token=0;
async function show(){const [n,a]=names();if(n===shown)return;const t=++token;const im0=await ready(src(n,0));if(t!==token)return;shown=n;asp=a;$('day').src=src(n,0);$('night').removeAttribute('src');ready(src(n,1)).then(im=>{if(shown===n){$('night').src=src(n,1);}}).catch(()=>{});fit()}
function limit(){const W=innerWidth,H=innerHeight,b=box();const sw=b.w*cam.s,sh=b.h*cam.s;cam.x=Math.min(0,Math.max(W-sw,cam.x));cam.y=Math.min(0,Math.max(H-sh,cam.y))}
function box(){const W=innerWidth,H=innerHeight,w=Math.max(W,H*asp);return{w,h:w/asp}}
function place(){limit();world.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;$('pins').style.setProperty('--k',1/cam.s);$('pins').querySelectorAll('.pin span').forEach(e=>{const o=e._d||0,r=e.getBoundingClientRect(),l=r.left-o,x=r.right-o,d=x<0||l>innerWidth?0:l<8?8-l:x>innerWidth-8?innerWidth-8-x:0;if(d!==o){e._d=d;e.style.setProperty('--dx',d+'px')}})}
function fit(){const b=box();world.style.width=b.w+'px';world.style.height=b.h+'px';cam.s=1;cam.x=(innerWidth-b.w)/2;cam.y=(innerHeight-b.h)/2;place();draw()}
/* ---------- giro de la torre ---------- */
/* 120 fotos reales por vuelta. Entre una y la siguiente, cada punto se desliza hasta su lugar según la profundidad real del modelo (mapas mov_), así el giro es continuo. En reposo siempre queda una foto real. */
const K=120,STEP=360/K,REST=STEP,mod=(a,b)=>((a%b)+b)%b,capa=()=>({im:{},tx:{},q:{},mal:{},n:0}),SP=[capa(),capa(),capa()];
const url=(k,j)=>`img/${k===2?'mov_'+VV:'spin_'+VV+k}_${String(mod(j+DES,K)).padStart(3,'0')}.webp`;
const sc=$('spin');sc.width=MOV?720:1280;sc.height=MOV?1440:800;let sg=null,su={},s2=null;
const VS='attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;varying vec2 v;uniform float t,n;uniform sampler2D A,B,C,D,M;
vec2 f(vec3 m){return(m.xy*2.-1.)*vec2(.27,.02);}
void main(){if(t==0.){gl_FragColor=vec4(mix(texture2D(A,v),texture2D(C,v),n).rgb,1.);return;}
vec3 m=texture2D(M,v).rgb;m=texture2D(M,v-(t-.5)*f(m)).rgb;m=texture2D(M,v-(t-.5)*f(m)).rgb;vec2 d=f(m),a=v-t*d,b=v+(1.-t)*d;
float x=(1.-t)*clamp(m.b*2.,.02,1.),y=t*clamp(2.-m.b*2.,.02,1.);y/=x+y;
vec3 c=mix(texture2D(A,a),texture2D(B,b),y).rgb;if(n>0.)c=mix(c,mix(texture2D(C,a),texture2D(D,b),y).rgb,n);gl_FragColor=vec4(c,1.);}`;
function initSpin(){sg=sc.getContext('webgl',{alpha:false,antialias:false});if(!sg){s2=sc.getContext('2d');return}const g=sg,sh=(t,c)=>{const o=g.createShader(t);g.shaderSource(o,c);g.compileShader(o);return o},p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(p);g.useProgram(p);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const l=g.getAttribLocation(p,'p');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0);for(const k of'tnABCDM')su[k]=g.getUniformLocation(p,k);[...'ABCDM'].forEach((k,i)=>g.uniform1i(su[k],i));g.viewport(0,0,sc.width,sc.height);for(const s of SP){s.tx={};s.q={}}}
sc.addEventListener('webglcontextlost',e=>e.preventDefault());sc.addEventListener('webglcontextrestored',()=>{initSpin();if(ang)kick()});
const lejos=j=>{const x=mod(j-ang/STEP,K);return Math.min(x,K-x)};
/* se bajan siempre primero las vistas más cercanas al ángulo actual: el giro avanza sin saltear ninguna */
function loadSpin(k){const S=SP[k];if(S.on)return;S.on=1;const left=[...Array(K).keys()],tries={};
 const next=()=>{if(!left.length)return;let m=0;for(let i=1;i<left.length;i++)if(lejos(left[i])<lejos(left[m]))m=i;const j=left.splice(m,1)[0],im=new Image;
  im.onload=()=>{S.im[j]=im;if(++S.n>=30&&SP[0].n>=30&&!has.spin){has.spin=1;ui()}if(view==='torre'){if(ang)kick();else if(sg)want(k,1)}next()};im.onerror=()=>{if((tries[j]=(tries[j]||0)+1)<3)left.push(j);else S.mal[j]=1;setTimeout(next,400)};im.src=url(k,j)};for(let i=0;i<5;i++)next()}
/* solo las vistas cercanas viven en la memoria gráfica */
function want(k,dir){const S=SP[k],c=Math.floor(ang/STEP+1e-4),L=dir<0?[0,1,-1,-2,-3,-4,-5,2]:[0,1,2,3,4,5,6,-1];for(const o of L){const j=mod(c+o,K);if(S.im[j]&&!S.tx[j]&&!S.q[j]&&Object.keys(S.q).length<4){S.q[j]=1;const put=b=>{if(!sg||!S.q[j])return;const g=sg,t=g.createTexture();g.activeTexture(g.TEXTURE7);g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,b);for(const[a,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,a,v);S.tx[j]=t;delete S.q[j];if(b.close)b.close();
   const ks=Object.keys(S.tx).map(Number);if(ks.length>14){const f=ks.sort((a,b)=>lejos(b)-lejos(a))[0];g.deleteTexture(S.tx[f]);delete S.tx[f]}if(ang||S.n)kick()};
   self.createImageBitmap?createImageBitmap(S.im[j]).then(put,()=>put(S.im[j])):put(S.im[j])}}}
/* pinta el ángulo actual; false si todavía falta alguna de las vistas que necesita */
function spin(){ang=mod(ang,360);if(ang<.02||ang>359.98){ang=0;sc.classList.remove('on');return true}
 const c=ang/STEP,i=Math.floor(c+1e-3)%K,j=(i+1)%K;let t=Math.max(0,c-i);if(t<.004||t>1)t=0;
 if(s2){const f=SP[0].im[Math.round(c)%K];if(!f)return false;s2.drawImage(f,0,0,sc.width,sc.height);sc.classList.add('on');return true}
 const dir=vel||goal-turnA;if(night>0)loadSpin(1);want(0,dir);want(2,dir);if(night>0)want(1,dir);
 const D=SP[0],N=SP[1],M=SP[2],g=sg,roto=D.mal[i]||D.mal[j]||M.mal[i];let a=D.tx[i],b=D.tx[j],m=M.tx[i],p=N.tx[i],q=N.tx[j],n=night;
 if(roto||N.mal[i]||N.mal[j]){t=0;a=a||b;b=a;p=p||q;if(!a){const ks=Object.keys(D.tx).map(Number).sort((x,y)=>lejos(x)-lejos(y));if(!ks.length)return false;a=D.tx[ks[0]];p=null}if(!p)n=0}
 else if(!a||t&&(!b||!m)||n>0&&(!p||t&&!q))return false;
 [a,b||a,n?p:a,n?q||p:a,m||a].forEach((x,u)=>{g.activeTexture(g.TEXTURE0+u);g.bindTexture(g.TEXTURE_2D,x)});g.uniform1f(su.t,t);g.uniform1f(su.n,n);g.drawArrays(g.TRIANGLES,0,3);sc.classList.add('on');return true}
/* movimiento: el ángulo persigue al dedo, conserva la inercia y termina suavemente en la foto más cercana */
let goal=0,vel=0,mraf=0,mt=0,still=true;
function kick(){if(!mraf){mt=0;mraf=requestAnimationFrame(tick)}}
function tick(now){mraf=0;if(view!=='torre'||busy)return;const dt=mt?Math.min(50,now-mt):16;mt=now;const held=P.size>0;
 if(!held){if(Math.abs(vel)>4&&!calm){const q=Math.exp(-dt/420);goal+=vel*.42*(1-q);vel*=q}else{vel=0;goal+=(Math.round(goal/REST)*REST-goal)*(1-Math.exp(-dt/160))}}
 const keep=turnA;turnA+=(goal-turnA)*(1-Math.exp(-dt/55));const rest=!held&&!vel&&Math.abs(Math.round(turnA/REST)*REST-turnA)<.03;if(rest){turnA=goal=Math.round(turnA/REST)*REST}
 ang=turnA;const listo=spin();if(!listo){ang=turnA=keep;const f=goal-keep;if(Math.abs(f)>45&&!held)goal=keep+Math.sign(f)*45}if(rest&&listo){turnA=goal=ang;if(!still){still=true;draw();$('floors').style.visibility=''}return}
 mraf=requestAnimationFrame(tick)}
let turnA=0;function turn(d){pickUnit(null);if(still){still=false;turnA=goal=ang;$('floors').style.visibility='hidden'}loadSpin(0);loadSpin(2);goal+=d;kick()}
function stopSpin(){cancelAnimationFrame(mraf);mraf=0;vel=goal=turnA=ang=0;still=true;$('floors').style.visibility='';sc.classList.remove('on')}
initSpin();
/* ---------- selección de piso ---------- */
const UNITS=[];for(const n of FLOORS)S0.pisos.cajas.forEach((b,i)=>UNITS.push({id:String(n),n,o:[[b[0],b[2]],[b[1],b[2]],[b[1],b[3]],[b[0],b[3]]],c:[(b[0]+b[1])/2,(b[2]+b[3])/2]}));
function hull(p){p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const c=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),h=q=>{const r=[];for(const v of q){while(r.length>1&&c(r[r.length-2],r[r.length-1],v)<=0)r.pop();r.push(v)}r.pop();return r};return h(p).concat(h([...p].reverse()))}
function draw(){const sv=$('floors'),pins=$('pins');sv.style.display=view==='torre'?'':'none';
 if(view==='torre'){pins.innerHTML='';const c=HERO(ang),dist=u=>Math.hypot(u.c[0]-c.loc[0],u.c[1]-c.loc[1]);
  sv.innerHTML=[...UNITS].sort((a,b)=>dist(b)-dist(a)).map(u=>{const pts=[];for(const p of u.o)for(const h of[-.35,2.65])pts.push(proj(c,[...p,z(u.n)+h],ASP));return`<path data-u="${u.id}" class="${sel===u.id?'on':''}" d="M${hull(pts).map(q=>(q[0]*1600).toFixed(1)+' '+(q[1]*1000).toFixed(1)).join('L')}Z"/>`}).join('')}
 else if(view==='proyecto')pins.innerHTML='';
 else{const c=UN[unit].cams[wide()?'l':'p'];pins.innerHTML=UN[unit].rooms.map((r,i)=>{const q=proj(c,r.pin,asp);return`<button class="pin" type="button" data-r="${i}" style="left:${q[0]*100}%;top:${q[1]*100}%" aria-label="Entrar a ${r.nom} en 360 grados"><i>360°</i><span>${r.nom}</span></button>`}).join('');place()}}
function pickUnit(id){if(sel===id)return;sel=id;document.querySelectorAll('#floors path').forEach(p=>p.classList.toggle('on',p.dataset.u===id));const c=$('card');if(!id){c.classList.remove('on');return}
 const n=+id;c.innerHTML=`<h2>${S0.pisos.nombre} ${n}</h2><p>${S0.pisos.texto}</p><div class="tip">${KEYS.concat(Object.keys(S0.sinplano||{})).filter(k=>!(UN[k]||S0.sinplano[k]).pisos||(UN[k]||S0.sinplano[k]).pisos.includes(n)).map(k=>{const u=UN[k]||S0.sinplano[k];return`<button type="button" ${UN[k]?`data-unit="${k}"`:`data-pedir="${k}"`}><b>${u.nombre}</b><span>${u.dorm}</span></button>`}).join('')}</div>`;
 const p=document.querySelector(`#floors path[data-u="${id}"]`).getBoundingClientRect(),W=innerWidth;c.style.left=(p.right+300<W?p.right+30:Math.max(16,p.left-300))+'px';c.style.top=Math.min(innerHeight-400,Math.max(90,p.top-60))+'px';c.classList.add('on')}
/* ---------- navegación ---------- */
const wait=t=>new Promise(r=>setTimeout(r,calm?0:t));
let pend=null;async function go(v,n,px){if(busy){pend=[v,n,px];return}busy=true;const h0=location.hash;pickUnit(null);list(false);const b=box(),o=px||[innerWidth/2,innerHeight*.45];
 if(!calm){world.classList.add('go');const k=px?2.6:1.35;world.style.transform=`translate(${o[0]-(o[0]-cam.x)*k}px,${o[1]-(o[1]-cam.y)*k}px) scale(${cam.s*k})`;world.style.filter='blur(16px) brightness(.55)'}
 view=v;if(n)unit=n;ui();const nm=names()[0];const pre=ready(src(nm,0)).catch(()=>{});await wait(720);await pre;stopSpin();await show();world.classList.remove('go');fit();
 if(!calm){const W=innerWidth/2,H=innerHeight/2;world.style.transform=`translate(${W-(W-cam.x)*1.22}px,${H-(H-cam.y)*1.22}px) scale(1.22)`;world.getBoundingClientRect();world.classList.add('in');world.style.filter='';place();await wait(850);world.classList.remove('in')}
 busy=false;const h=v==='torre'?'edificio':v==='proyecto'?'proyecto':'depto-'+unit;if(location.hash===h0&&h0.slice(1)!==h)history.replaceState(null,'','#'+h);if(pend){const q=pend;pend=null;go(...q)}}
function ui(){document.body.dataset.v=view;document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.go===view));const u=UN[unit],pl=view==='depto';
 $('picker').hidden=!pl;$('info').hidden=!pl;$('proy').hidden=view!=='proyecto';$('pickv').textContent=u.nombre;
 $('hint').textContent=view==='torre'?(has.spin?'Arrastrá para girar el edificio. ':'')+`Tocá un ${S0.pisos.nombre.toLowerCase()} para ver los departamentos.`:pl?'Tocá un círculo para entrar al ambiente en 360°.':'';
 if(pl)$('info').innerHTML=`<h1>${u.nombre}</h1><p class="dorm">${u.dorm}</p><dl>${u.datos.map(d=>`<div><dt>${d[0]}</dt><dd>${d[1]}</dd></div>`).join('')}</dl>${u.nota?`<p class="nota">${u.nota}</p>`:''}<div class="dos">${S0.planos?'<button class="sec" type="button" data-plano>Ver plano</button>':''}<a class="cta" target="_blank" rel="noopener" href="${wa(saludo+`Quiero saber precio y disponibilidad del departamento ${u.nombre} (${u.dorm.toLowerCase()}).`)}">Consultar por WhatsApp</a></div>`;
 $('list').innerHTML=KEYS.map(k=>`<button type="button" data-unit="${k}" ${pl&&k===unit?'aria-current="true"':''}><b>${UN[k].nombre}</b><span>${UN[k].dorm}</span></button>`).join('')+Object.entries(S0.sinplano||{}).map(([k,u])=>`<button type="button" data-pedir="${k}"><b>${u.nombre}</b><span>${u.dorm}</span></button>`).join('')}
function list(o){$('list').hidden=!o;$('pick').setAttribute('aria-expanded',o)}
function hour(){night=$('hour').value/100;$('night').style.opacity=night;const m=11*60+night*600;$('clock').textContent=`${Math.floor(m/60)}:${String(Math.floor(m%60)).padStart(2,'0')}`;if(view==='torre'&&ang)kick();dirty=true}
/* ---------- gestos ---------- */
const P=new Map;let moved=0,pinch=0,mv=[];
stage.addEventListener('pointerdown',e=>{if(busy)return;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1)moved=0;vel=0;mv=[];if(P.size===2){const[a,b]=[...P.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}stage.classList.add('drag')});
addEventListener('pointermove',e=>{if(!P.has(e.pointerId)){if(e.pointerType==='mouse'&&view==='torre'&&!busy&&e.target.closest){const p=e.target.closest('#floors path');if(p)pickUnit(p.dataset.u)}return}
 const o=P.get(e.pointerId),dx=e.clientX-o[0],dy=e.clientY-o[1];P.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);if(moved<7&&P.size<2)return;
 if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoom(d/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch=d;return}
 if(view==='torre'&&cam.s<1.05){mv.push([e.timeStamp,dx]);if(mv.length>12)mv.shift();turn(-dx*DEG())}else{cam.x+=dx;cam.y+=dy;place()}});
const DEG=()=>Math.min(.32,150/innerWidth);
const up=e=>{if(!P.delete(e.pointerId))return;if(!P.size){stage.classList.remove('drag');if(moved<7&&e.type==='pointerup'){const t=document.elementFromPoint(e.clientX,e.clientY),p=t&&t.closest('#floors path');if(p){pickUnit(p.dataset.u)}else if(view==='torre'&&t&&!t.closest('#card'))pickUnit(null)}else if(view==='torre'){const r=mv.filter(m=>e.timeStamp-m[0]<90);vel=r.length>1?Math.max(-200,Math.min(200,-r.reduce((a,m)=>a+m[1],0)*DEG()*1000/Math.max(24,e.timeStamp-r[0][0]))):0;if(Math.abs(vel)>4){const v=vel;vel=(Math.round((goal+v*.42)/REST)*REST-goal)/.42;if(vel*v<0)vel=0}kick()}}};
addEventListener('pointerup',up);addEventListener('pointercancel',up);
function zoom(k,x,y){const s=Math.min(3.2,Math.max(1,cam.s*k));k=s/cam.s;cam.x=x-(x-cam.x)*k;cam.y=y-(y-cam.y)*k;cam.s=s;place()}
stage.addEventListener('wheel',e=>{e.preventDefault();if(!busy)zoom(Math.exp(-e.deltaY*.0016),e.clientX,e.clientY)},{passive:false});
function enter(k){const p=view==='torre'&&sel&&document.querySelector(`#floors path[data-u="${sel}"]`),r=p&&p.getBoundingClientRect();go('depto',k,r&&[r.x+r.width/2,r.y+r.height/2])}
document.addEventListener('click',e=>{const q=s=>e.target.closest(s);let t;if(t=q('[data-unit]')){list(false);if(view!=='depto'||t.dataset.unit!==unit)enter(t.dataset.unit)}else if(t=q('[data-pedir]')){list(false);form(t.dataset.pedir)}else if(t=q('[data-go]'))go(t.dataset.go);else if(q('#home'))go('torre');else if(q('#pick'))list($('list').hidden);else if(t=q('[data-r]'))room(+t.dataset.r);else if(q('#book,[data-book]'))form();else if(!q('#picker'))list(false)});
addEventListener('keydown',e=>{if($('room').open){const d={ArrowLeft:-6,ArrowRight:6}[e.key];if(d&&e.target===$('pano')){if(auto)seat();sy+=d*2;auto=false}return}if($('form').open||/INPUT|SELECT/.test(e.target.tagName))return;if(e.key==='Escape'&&view!=='torre')go('torre');if(view==='torre'){if(e.key==='ArrowLeft')turn(-15);if(e.key==='ArrowRight')turn(15);const i=FLOORS.indexOf(sel?+sel:FLOORS[2]);if(e.key==='ArrowUp')pickUnit(String(FLOORS[Math.min(FLOORS.length-1,i+1)]));if(e.key==='ArrowDown')pickUnit(String(FLOORS[Math.max(0,i-1)]))}});
/* ---------- visor 360° ---------- */
const cv=$('pano'),gl=cv.getContext('webgl');let yaw=0,pitch=-4,fov=72,dirty=false,auto=true,ri=0,tex=[null,null],U={},raf=0;
if(gl){const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},pr=gl.createProgram();
 gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
 gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,'precision highp float;varying vec2 v;uniform sampler2D a,b;uniform float n,y,x,f,r;void main(){vec3 d=normalize(vec3(v.x*f*r,1.,v.y*f));float c=cos(x),s=sin(x);d=vec3(d.x,d.y*c-d.z*s,d.y*s+d.z*c);float t=atan(d.x,d.y)+y;vec2 u=vec2(fract(t/6.2831853+.5),.5-asin(clamp(d.z,-1.,1.))/3.14159265);gl_FragColor=mix(texture2D(a,u),texture2D(b,u),n);}'));
 gl.linkProgram(pr);gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(pr,'p'),2,gl.FLOAT,false,0,0);for(const k of'abnyxfr')U[k]=gl.getUniformLocation(pr,k);gl.uniform1i(U.a,0);gl.uniform1i(U.b,1)}
function upload(k,im){if(!tex[k])tex[k]=gl.createTexture();gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,tex[k]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);dirty=true}
let nightOk=false;
let pt=0,vy=0,vp=0,sy=0,sp=0;const seat=()=>{sy=yaw;sp=pitch;vy=vp=0};
function paint(now){if(!$('room').open){raf=pt=0;return}raf=requestAnimationFrame(paint);const dt=pt&&now?Math.min(50,now-pt):16;pt=now||0;if(auto&&!calm){sy+=dt*.0021;yaw=sy;dirty=true}
 if(!panP.size&&!calm&&Math.abs(vy)+Math.abs(vp)>1){sy+=vy*dt/1000;sp=Math.min(70,Math.max(-70,sp+vp*dt/1000));const q=Math.exp(-dt/380);vy*=q;vp*=q}
 if(Math.abs(sy-yaw)+Math.abs(sp-pitch)>.004){const q=1-Math.exp(-dt/45);yaw+=(sy-yaw)*q;pitch+=(sp-pitch)*q;dirty=true}
 if(!dirty||!tex[0])return;dirty=false;const w=cv.clientWidth,h=cv.clientHeight,q=Math.min(2,devicePixelRatio||1),W=w*q|0,H=h*q|0;if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}gl.viewport(0,0,W,H);
 const f=Math.tan((w>h?fov*.8:fov)*Math.PI/360),R=Math.PI/180;gl.uniform1f(U.n,nightOk?night:0);gl.uniform1f(U.y,yaw*R);gl.uniform1f(U.x,pitch*R);gl.uniform1f(U.f,f);gl.uniform1f(U.r,w/h);gl.drawArrays(gl.TRIANGLES,0,3);const d=((yaw%360)+360)%360;$('deg').textContent=Math.round(d)%360+'°';$('cone').setAttribute('transform',`rotate(${d})`)}
let rtok=0;
async function room(i){const set=UN[unit].rooms,r=set[ri=(i+set.length)%set.length],t=++rtok;$('rname').textContent=r.nom;$('rtext').textContent=r.txt;$('rfloor').textContent=`${S0.nombre}, ${UN[unit].nombre}`;$('prev').hidden=$('next').hidden=set.length<2;yaw=r.yaw;pitch=-4;seat();auto=true;if(!$('room').open)$('room').showModal();cv.style.opacity=.25;
 if(!gl){$('rtext').textContent='Este navegador no puede mostrar vistas de 360°.';return}
 try{const im=await ready(`img/pano_${unit}_${r.id}0.webp`);if(t!==rtok)return;nightOk=false;upload(0,im);upload(1,im);cv.style.opacity=1;ready(`img/pano_${unit}_${r.id}1.webp`).then(n=>{if(t===rtok){upload(1,n);nightOk=true}}).catch(()=>{});if(!raf)paint()}catch{if(t===rtok)$('rtext').textContent='No se pudo cargar esta vista. Intentalo de nuevo.'}}
const panP=new Map;{const Q=panP;let pd=0,mp=[];cv.addEventListener('pointerdown',e=>{Q.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);auto=false;sy=yaw;sp=pitch;vy=vp=0;mp=[];if(Q.size===2){const[a,b]=[...Q.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1])}});
cv.addEventListener('pointermove',e=>{const o=Q.get(e.pointerId);if(!o)return;const k=fov/cv.clientHeight,dx=e.clientX-o[0],dy=e.clientY-o[1];Q.set(e.pointerId,[e.clientX,e.clientY]);if(Q.size===2){const[a,b]=[...Q.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);fov=Math.min(90,Math.max(38,fov*pd/d));pd=d}else{sy-=dx*k;sp=Math.min(70,Math.max(-70,sp+dy*k));mp.push([e.timeStamp,-dx*k,dy*k]);if(mp.length>12)mp.shift()}dirty=true});for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{Q.delete(e.pointerId);if(Q.size)return;const m=mp.filter(q=>e.timeStamp-q[0]<90);if(m.length>1){const T=1000/Math.max(24,e.timeStamp-m[0][0]),z=v=>Math.max(-240,Math.min(240,v));vy=z(m.reduce((a,q)=>a+q[1],0)*T);vp=z(m.reduce((a,q)=>a+q[2],0)*T)}});cv.addEventListener('wheel',e=>{e.preventDefault();fov=Math.min(90,Math.max(38,fov*Math.exp(e.deltaY*.001)));dirty=true},{passive:false})}
$('close').onclick=()=>$('room').close();$('prev').onclick=()=>room(ri-1);$('next').onclick=()=>room(ri+1);
/* ---------- plano con medidas ---------- */
if(S0.planos){const D=$('plano'),F=$('pfig'),I=$('pimg'),Z=$('pzoom');const zoom=(on,e)=>{const r=I.getBoundingClientRect(),u=e?(e.clientX-r.left)/r.width:.5,v=e?(e.clientY-r.top)/r.height:.5;F.classList.toggle('on',on);Z.textContent=on?'Ver completo':'Ampliar';if(on){F.scrollLeft=u*F.scrollWidth-F.clientWidth/2;F.scrollTop=v*F.scrollHeight-F.clientHeight/2}};
 document.addEventListener('click',e=>{if(!e.target.closest('[data-plano]'))return;const u=UN[unit];$('pname').textContent=`Plano, ${u.nombre}`;I.alt=`Plano con medidas, ${u.nombre}: ${u.dorm.toLowerCase()}`;I.src=`img/plano_${unit}.svg`;zoom(false);D.showModal()});
 I.onclick=e=>zoom(!F.classList.contains('on'),e);Z.onclick=()=>zoom(!F.classList.contains('on'));$('pclose').onclick=()=>D.close()}
/* ---------- visita: abre WhatsApp con el mensaje escrito ---------- */
const TODAS={...UN,...S0.sinplano||{}};$('f-piso').innerHTML='<option value="">Todavía no sé</option>'+Object.entries(TODAS).map(([k,u])=>`<option value="${k}">${u.nombre}, ${u.dorm.toLowerCase()}</option>`).join('');
{const d=new Date;d.setDate(d.getDate()+3);const s=x=>String(x).padStart(2,'0');$('f-dia').value=`${d.getFullYear()}-${s(d.getMonth()+1)}-${s(d.getDate())}`}
function form(k){$('f-piso').value=k||(view==='depto'?unit:'');$('form').showModal()}
$('fclose').onclick=()=>$('form').close();
$('form').querySelector('form').addEventListener('submit',e=>{e.preventDefault();const[y,m,d]=$('f-dia').value.split('-').map(Number),u=TODAS[$('f-piso').value];
 open(wa(`Hola Sergio, soy ${$('f-nombre').value.trim()}. Vi la página de ${S0.nombre} y quiero coordinar una visita el ${new Date(y,m-1,d).toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long'})} a las ${$('f-hora').value}.${u?` Me interesa el departamento ${u.nombre} (${u.dorm.toLowerCase()}).`:''}`),'_blank','noopener');$('form').close()});
document.querySelectorAll('[data-wa]').forEach(a=>a.href=wa(saludo+'Quiero más información.'));
/* ---------- arranque ---------- */
$('hour').addEventListener('input',hour);let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(async()=>{if(wide()===MOV&&!document.querySelector('dialog[open]'))return location.reload();pickUnit(null);await show();fit();dirty=true},120)});
function route(first){const h=location.hash.slice(1);let v='torre',n=null;if(h.startsWith('depto-')&&UN[h.slice(6)]){v='depto';n=h.slice(6)}else if(h==='proyecto')v=h;if(first){view=v;if(n)unit=n}else if(v!==view||n&&n!==unit)go(v,n)}
addEventListener('hashchange',function f(){busy?setTimeout(f,200):route(false)});
route(true);ui();hour();show().then(()=>{$('load').classList.add('off');setTimeout(()=>{loadSpin(0);loadSpin(2)},250)}).catch(()=>$('load').textContent='No se pudieron cargar las imágenes. Recargá la página.');
}

'use strict';
{
const $=i=>document.getElementById(i), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- datos: vienen de config.js ---------- */
const S0=window.SITIO,VI=S0.vistas,SALA={};for(const v in VI)for(const r of VI[v].salas)SALA[r.id]=r;SALA.frente=S0.frente;const ORDEN=S0.orden;
/* ---------- cámaras: mismas cifras que blender/casa.py ---------- */
const wide=()=>innerWidth/innerHeight>.95;
const HC=S0.hero,MOV=!wide(),VV=MOV?'p':'l',DES=0,LEN=HC.lens[VV],ASP=MOV?.5:1.6;
const HERO=a=>{const r=(a+HC.a0-90)*Math.PI/180;return{loc:[HC.c[0]+HC.dist*Math.cos(r),HC.c[1]+HC.dist*Math.sin(r),HC.h],to:HC.c,lens:LEN}};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
function proj(c,p,asp){const f=nrm(sub(c.to,c.loc)),r=nrm(cross(f,[0,0,1])),u=cross(r,f),d=sub(p,c.loc),k=c.lens/36/dot(d,f);return[.5+dot(d,r)*k*(asp>1?1:1/asp),.5-dot(d,u)*k*(asp>1?asp:1)]}
/* ---------- estado ---------- */
let view='casa',ang=0,asp=1.6,night=0,busy=false;
const cam={x:0,y:0,s:1}, world=$('world'), stage=$('stage');
const src=(n,k)=>`img/${n}${k}.webp`,has={spin:0};
const nombre=()=>{const o=wide()?'l':'p';return[view==='casa'?'hero_'+VV+'_':'plan_'+view+'_'+o,view==='casa'?ASP:o==='l'?1.6:.5]};
const ready=(s,n=2)=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>n?setTimeout(()=>ready(s,n-1).then(ok,no),900):no();i.src=s});
let shown='',token=0;
async function show(){const [n,a]=nombre();if(n===shown)return;const t=++token;await ready(src(n,0));if(t!==token)return;shown=n;asp=a;$('day').src=src(n,0);$('night').removeAttribute('src');ready(src(n,1)).then(()=>{if(shown===n)$('night').src=src(n,1)}).catch(()=>{});fit()}
/* parte de cada imagen que siempre tiene que verse entera: [arriba, abajo, izquierda, derecha] */
const foco=()=>(view==='casa'?S0.foco:VI[view].foco)[asp>1?'l':'p'];
const SW=()=>stage.clientWidth,SH=()=>stage.clientHeight,enS=(x,y)=>{const r=stage.getBoundingClientRect();return[x-r.left,y-r.top]};
function limit(){const W=SW(),H=SH(),b=box(),sw=b.w*cam.s,sh=b.h*cam.s;cam.x=sw<W?(W-sw)/2:Math.min(0,Math.max(W-sw,cam.x));cam.y=sh<H?(H-sh)/2:Math.min(0,Math.max(H-sh,cam.y))}
function box(){const W=SW(),H=SH(),f=foco(),w=Math.min(Math.max(W,H*asp),W/(f[3]-f[2]),H/(f[1]-f[0])*asp);return{w,h:w/asp}}
function place(){limit();world.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;$('pins').style.setProperty('--k',1/cam.s)}
function fit(){const b=box(),f=foco();world.style.width=b.w+'px';world.style.height=b.h+'px';cam.s=1;cam.x=SW()/2-(f[2]+f[3])/2*b.w;cam.y=SH()/2-(f[0]+f[1])/2*b.h;world.classList.toggle('fino',b.w<SW()-1);world.classList.toggle('bajo',b.h<SH()-1);place();draw()}
/* ---------- giro de la casa ---------- */
/* 120 fotos por vuelta. Entre una y la siguiente, cada punto se desliza hasta su lugar según la profundidad real del modelo (mapas mov_), así el giro es continuo. */
const K=120,STEP=360/K,REST=STEP,mod=(a,b)=>((a%b)+b)%b,capa=()=>({im:{},tx:{},q:{},mal:{},n:0}),SP=[capa(),capa(),capa()];
const url=(k,j)=>`img/${k===2?'mov_'+VV:'spin_'+VV+k}_${String(mod(j+DES,K)).padStart(3,'0')}.webp`;
const sc=$('spin');sc.width=MOV?720:1280;sc.height=MOV?1440:800;let sg=null,su={},s2=null;
const VS='attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;varying vec2 v;uniform float t,n;uniform vec2 R;uniform sampler2D A,B,C,D,M;
vec2 f(vec3 m){return(m.xy*2.-1.)*R;}
void main(){if(t==0.){gl_FragColor=vec4(mix(texture2D(A,v),texture2D(C,v),n).rgb,1.);return;}
vec3 m=texture2D(M,v).rgb;m=texture2D(M,v-(t-.5)*f(m)).rgb;m=texture2D(M,v-(t-.5)*f(m)).rgb;vec2 d=f(m),a=v-t*d,b=v+(1.-t)*d;
float x=(1.-t)*clamp(m.b*2.,.02,1.),y=t*clamp(2.-m.b*2.,.02,1.);y/=x+y;
vec3 c=mix(texture2D(A,a),texture2D(B,b),y).rgb;if(n>0.)c=mix(c,mix(texture2D(C,a),texture2D(D,b),y).rgb,n);gl_FragColor=vec4(c,1.);}`;
function initSpin(){sg=sc.getContext('webgl',{alpha:false,antialias:false});if(!sg){s2=sc.getContext('2d');return}const g=sg,sh=(t,c)=>{const o=g.createShader(t);g.shaderSource(o,c);g.compileShader(o);return o},p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(p);g.useProgram(p);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const l=g.getAttribLocation(p,'p');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0);for(const k of'tnABCDMR')su[k]=g.getUniformLocation(p,k);g.uniform2f(su.R,...S0.rango[VV]);[...'ABCDM'].forEach((k,i)=>g.uniform1i(su[k],i));g.viewport(0,0,sc.width,sc.height);for(const s of SP){s.tx={};s.q={}}}
sc.addEventListener('webglcontextlost',e=>e.preventDefault());sc.addEventListener('webglcontextrestored',()=>{initSpin();if(ang)kick()});
const lejos=j=>{const x=mod(j-ang/STEP,K);return Math.min(x,K-x)};
/* se bajan siempre primero las vistas más cercanas al ángulo actual: el giro avanza sin saltear ninguna */
function loadSpin(k){const S=SP[k];if(S.on)return;S.on=1;const left=[...Array(K).keys()],tries={};
 const next=()=>{if(!left.length)return;let m=0;for(let i=1;i<left.length;i++)if(lejos(left[i])<lejos(left[m]))m=i;const j=left.splice(m,1)[0],im=new Image;
  im.onload=()=>{S.im[j]=im;if(++S.n>=30&&SP[0].n>=30&&!has.spin){has.spin=1;ui()}if(view==='casa'){if(ang)kick();else if(sg)want(k,1)}next()};im.onerror=()=>{if((tries[j]=(tries[j]||0)+1)<3)left.push(j);else S.mal[j]=1;setTimeout(next,400)};im.src=url(k,j)};for(let i=0;i<5;i++)next()}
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
let sola=false,viaje=0,goal=0,vel=0,mraf=0,mt=0,still=true;
function kick(){if(!mraf){mt=0;mraf=requestAnimationFrame(tick)}}
function tick(now){mraf=0;if(view!=='casa'||busy)return;const dt=mt?Math.min(50,now-mt):16;mt=now;const held=P.size>0;
 if(sola&&!held){goal+=dt*.011;vel=0}else if(!held){if(Math.abs(vel)>4&&!calm){const q=Math.exp(-dt/420);goal+=vel*.42*(1-q);vel*=q}else{vel=0;goal+=(Math.round(goal/REST)*REST-goal)*(1-Math.exp(-dt/160))}}
 const keep=turnA;turnA+=(goal-turnA)*(1-Math.exp(-dt/55));const rest=!sola&&!held&&!vel&&Math.abs(Math.round(turnA/REST)*REST-turnA)<.03;if(rest){turnA=goal=Math.round(turnA/REST)*REST}
 ang=turnA;const listo=spin();if(listo)marcas();if(!listo){ang=turnA=keep;const f=goal-keep;if(Math.abs(f)>45&&!held)goal=keep+Math.sign(f)*45}if(rest&&listo){turnA=goal=ang;still=true;return}
 mraf=requestAnimationFrame(tick)}
let turnA=0;function turn(d){viaje=0;if(still){still=false;turnA=goal=ang;}loadSpin(0);loadSpin(2);goal+=d;kick()}
function stopSpin(){cancelAnimationFrame(mraf);mraf=0;vel=goal=turnA=ang=0;still=true;;sc.classList.remove('on')}
initSpin();
/* va hasta una cara de la casa por el camino más corto */
function mirar(a){girarSola(false);if(view!=='casa')return go('casa').then(()=>mirar(a));let d=mod(a-ang,360);if(d>180)d-=360;if(calm){turn(d);return}loadSpin(0);loadSpin(2);if(still){still=false;turnA=goal=ang}viaje=goal+d;const paso=()=>{if(!viaje||P.size||view!=='casa'){viaje=0;return}const f=viaje-goal,v=Math.sign(f)*Math.min(Math.abs(f),Math.max(.12,Math.min(1.15,Math.abs(f)*.035)));if(Math.abs(goal-turnA)<14)goal+=v;if(Math.abs(viaje-goal)<.05){goal=viaje;viaje=0;kick();return}vel=0;kick();requestAnimationFrame(paso)};paso()}
function girarSola(on){sola=on;const b=$('sola');if(b){b.setAttribute('aria-pressed',on);b.textContent=on?'Pausar':'Girar sola'}if(on){viaje=0;loadSpin(0);loadSpin(2);if(still){still=false;turnA=goal=ang}}kick()}
/* ---------- puntos para tocar ---------- */
const flecha='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6"/></svg>';
let PU=[];
function draw(){const pins=$('pins');
 if(view==='casa'){pins.innerHTML=S0.puntos.map((p,i)=>`<button class="pin pill" type="button" data-r="${p.r}" aria-label="Entrar a ${SALA[p.r].nom} en 360 grados"><b>${p.t}</b></button>`).join('');PU=[...pins.children];marcas()}
 else{PU=[];const c=VI[view].cams[wide()?'l':'p'];pins.innerHTML=VI[view].salas.map(r=>{const q=proj(c,r.pin,asp);return`<button class="pin" type="button" data-r="${r.id}" style="left:${q[0]*100}%;top:${q[1]*100}%" aria-label="Entrar a ${r.nom} en 360 grados"><i>360°</i><span>${r.nom}</span></button>`}).join('')}place()}
/* los puntos acompañan a la casa mientras gira y se esconden cuando quedan detrás */
function marcas(){if(!PU.length)return;const c=HERO(ang),d=nrm([c.loc[0]-c.to[0],c.loc[1]-c.to[1],0]),b=box();S0.puntos.forEach((p,i)=>{const q=proj(c,p.p,ASP),sx=q[0]*b.w-(b.w-$('stage').clientWidth)/2,m=(PU[i]._w||(PU[i]._w=PU[i].offsetWidth))/2-6,on=p.n[0]*d[0]+p.n[1]*d[1]>p.u&&sx>m&&sx<$('stage').clientWidth-m;PU[i].style.transform=`translate(${(q[0]*b.w).toFixed(1)}px,${(q[1]*b.h).toFixed(1)}px) scale(var(--k,1))`;if(PU[i]._on!==on){PU[i]._on=on;PU[i].classList.toggle('off',!on);PU[i].tabIndex=on?0:-1}})}
/* ---------- panel ---------- */
const filas=(v)=>VI[v].salas.map(r=>`<button type="button" data-r="${r.id}"><span>${r.corto||r.nom}</span><em>${r.med||''}</em></button>`).join('');
function ui(){document.body.dataset.v=view;document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.go===view));const c=$('card');$('panel').scrollTop=0;
 if(view==='casa')c.innerHTML=`<div class="tit"><h1>${S0.titulo}</h1><p>${S0.ayuda}</p></div><div class="tabs"><button type="button" data-a="0">Frente</button><button type="button" data-a="${S0.atras}">Patio</button><button type="button" id="sola" aria-pressed="${sola}">${sola?'Pausar':'Girar sola'}</button></div><dl>${S0.datos.map(d=>`<div><dt>${d[0]}</dt><dd>${d[1]}</dd></div>`).join('')}</dl><div class="dos"><button class="cta" type="button" data-r="frente">Entrar y caminar</button><button class="sec" type="button" data-plano="pb">Ver planos</button></div>`;
 else c.innerHTML=`<div class="tit"><h1>${VI[view].nombre}</h1><p>${VI[view].texto}</p></div><div class="salas">${filas(view)}</div><div class="dos"><button class="sec" type="button" data-plano="${VI[view].plano}">Ver plano con medidas</button></div>`}
/* ---------- navegación ---------- */
const wait=t=>new Promise(r=>setTimeout(r,calm?0:t));let pend=null;
async function go(v){if(busy){pend=v;return}if(v===view)return;busy=true;girarSola(false);const h0=location.hash;
 const o=[SW()/2,SH()/2];if(!calm){world.classList.add('go');world.style.transform=`translate(${o[0]-(o[0]-cam.x)*1.3}px,${o[1]-(o[1]-cam.y)*1.3}px) scale(${cam.s*1.3})`;world.style.opacity=0}
 const ant=view;view=v;ui();const pre=ready(src(nombre()[0],0)).catch(()=>{});await wait(420);await pre;stopSpin();try{await show()}catch{view=v=ant;ui()}world.classList.remove('go');fit();
 if(!calm){world.style.transform=`translate(${o[0]-(o[0]-cam.x)*1.1}px,${o[1]-(o[1]-cam.y)*1.1}px) scale(1.1)`;world.getBoundingClientRect();world.classList.add('in')}world.style.opacity=1;place();await wait(650);world.classList.remove('in');
 busy=false;if(location.hash===h0&&h0.slice(1)!==v)history.replaceState(null,'','#'+v);if(pend){const q=pend;pend=null;go(q)}}
function setNight(x){night=x;document.querySelectorAll('.hora').forEach(e=>{if(+e.value!==x*100)e.value=x*100});$('night').style.opacity=night;if(view==='casa'&&ang)kick();if($('room').open&&gl)cerca();dirty=true}
document.querySelectorAll('.hora').forEach(e=>e.addEventListener('input',()=>setNight(e.value/100)));
/* ---------- gestos ---------- */
const P=new Map;let moved=0,pinch=0,mv=[];
stage.addEventListener('pointerdown',e=>{if(busy)return;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1)moved=0;vel=0;viaje=0;mv=[];if(P.size===2){const[a,b]=[...P.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}stage.classList.add('drag')});
addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;
 const o=P.get(e.pointerId),dx=e.clientX-o[0],dy=e.clientY-o[1];P.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);if(moved<7&&P.size<2)return;if(sola)girarSola(false);
 if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoom(d/pinch,...enS((a[0]+b[0])/2,(a[1]+b[1])/2));pinch=d;return}
 if(view==='casa'&&cam.s<1.05){mv.push([e.timeStamp,dx]);if(mv.length>12)mv.shift();turn(-dx*DEG())}else{cam.x+=dx;cam.y+=dy;place()}});
const DEG=()=>Math.min(.32,150/innerWidth);
const up=e=>{if(!P.delete(e.pointerId))return;if(!P.size){stage.classList.remove('drag');if(moved>=7&&view==='casa'){const r=mv.filter(m=>e.timeStamp-m[0]<90);vel=r.length>1?Math.max(-200,Math.min(200,-r.reduce((a,m)=>a+m[1],0)*DEG()*1000/Math.max(24,e.timeStamp-r[0][0]))):0;if(Math.abs(vel)>4){const v=vel;vel=(Math.round((goal+v*.42)/REST)*REST-goal)/.42;if(vel*v<0)vel=0}kick()}}};
addEventListener('pointerup',up);addEventListener('pointercancel',up);
function zoom(k,x,y){const s=Math.min(3.2,Math.max(1,cam.s*k));k=s/cam.s;cam.x=x-(x-cam.x)*k;cam.y=y-(y-cam.y)*k;cam.s=s;place()}
stage.addEventListener('wheel',e=>{e.preventDefault();if(!busy)zoom(Math.exp(-e.deltaY*.0016),...enS(e.clientX,e.clientY))},{passive:false});
document.addEventListener('click',e=>{const q=s=>e.target.closest(s);let t;if(q('#stage')&&e.detail&&moved>=7)return;if(t=q('[data-ir]'))ir(t.dataset.ir);else if(t=q('[data-r]'))room(t.dataset.r);else if(t=q('[data-a]'))mirar(+t.dataset.a);else if(q('#sola'))girarSola(!sola);else if(t=q('[data-plano]'))plano(t.dataset.plano);else if(t=q('[data-go]'))go(t.dataset.go);else if(q('#home'))go('casa')});
/* al señalar un ambiente en la lista, se enciende en la imagen */
$('panel').addEventListener('pointerover',e=>{const t=e.target.closest('.salas [data-r]');document.querySelectorAll('#pins .pin').forEach(p=>p.classList.toggle('luz',!!t&&p.dataset.r===t.dataset.r))});$('panel').addEventListener('pointerleave',()=>document.querySelectorAll('.luz').forEach(p=>p.classList.remove('luz')));
addEventListener('keydown',e=>{if($('room').open||$('plano').open||/INPUT|SELECT/.test(e.target.tagName))return;if(e.key==='Escape')go('casa');if(view==='casa'&&/^Arrow(Left|Right)$/.test(e.key)){girarSola(false);turn(e.key==='ArrowLeft'?-15:15)}});
/* ---------- recorrido caminando ---------- */
const cv=$('pano'),gl=cv.getContext('webgl',{alpha:false,antialias:false}),RD=Math.PI/180;let yaw=0,pitch=-4,fov=72,dirty=false,auto=true,raf=0,pt=0,vy=0,vp=0,sy=0,sp=0;const seat=()=>{sy=yaw;sp=pitch;vy=vp=0};
const NO=S0.nodos,VE=S0.vecinos,CH=MOV?6:9,GX=512,GY=256,G={};let cur='frente',ed=null,ruta=[],paso_=0,vel3=0,tope=2.2,hold=0,luego=0;
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},prog=(v,f,us)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'q');gl.linkProgram(p);const o={p};for(const u of us)o[u]=gl.getUniformLocation(p,u);return o};
const UV='vec2 uv(vec3 d){return vec2(atan(d.x,d.y)/6.2831853+.5,.5-asin(clamp(d.z,-1.,1.))/3.14159265);}',PL='attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
if(gl){
 /* quieto: la foto 360 exacta */
 G.a=prog(PL,`precision highp float;varying vec2 v;uniform sampler2D a,b;uniform float n,y,x,f,r;${UV}void main(){vec3 d=normalize(vec3(v.x*f*r,1.,v.y*f));float c=cos(x),s=sin(x),k=cos(y),j=sin(y);d=vec3(d.x,d.y*c-d.z*s,d.y*s+d.z*c);d=vec3(d.x*k+d.y*j,d.y*k-d.x*j,d.z);vec2 u=uv(d);gl_FragColor=vec4(mix(texture2D(a,u),texture2D(b,u),n).rgb,1.);}`,['a','b','n','y','x','f','r']);
 /* caminando: cada foto se proyecta sobre la forma real del lugar y se mira desde el punto intermedio */
 G.m=prog(`attribute vec2 p,q;uniform vec3 o;uniform float y,x,f,r;varying vec3 d;varying float k;void main(){float t=(p.x-.5)*6.2831853,e=(.5-p.y)*3.14159265;d=vec3(sin(t)*cos(e),cos(t)*cos(e),sin(e))*(.3/max(q.x*q.x,.0012));k=q.y;vec3 w=d+o;float c=cos(y),s=sin(y);w=vec3(w.x*c-w.y*s,w.x*s+w.y*c,w.z);c=cos(x);s=sin(x);w=vec3(w.x,w.y*c+w.z*s,w.z*c-w.y*s);gl_Position=vec4(w.x/(f*r),w.z/f,w.y-.06,w.y);}`,`precision highp float;varying vec3 d;varying float k;uniform sampler2D a,b;uniform float n;${UV}void main(){vec2 u=uv(normalize(d));gl_FragColor=vec4(mix(texture2D(a,u),texture2D(b,u),n).rgb,k);}`,['o','a','b','n','y','x','f','r']);
 G.c=prog(PL,'precision highp float;varying vec2 v;uniform sampler2D a,b;uniform float t;void main(){vec2 u=v*.5+.5;vec4 A=texture2D(a,u),B=texture2D(b,u);float x=max(.04,1.-t)*(A.a*A.a+.004),y=max(.04,t)*(B.a*B.a+.004);gl_FragColor=vec4((A.rgb*x+B.rgb*y)/(x+y),1.);}',['a','b','t']);
 G.tri=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.tri);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.getExtension('OES_element_index_uint');const W=GX+1,P2=new Float32Array(W*GY*2),I2=new Uint32Array(GX*(GY-1)*6);let k=0;for(let j=0;j<GY;j++)for(let i=0;i<=GX;i++){P2[k++]=(i+.5)/GX;P2[k++]=j===0?0:j===GY-1?1:(j+.5)/GY}k=0;for(let j=0;j<GY-1;j++)for(let i=0;i<GX;i++){const a=j*W+i;I2[k++]=a;I2[k++]=a+1;I2[k++]=a+W;I2[k++]=a+1;I2[k++]=a+W+1;I2[k++]=a+W}
 G.g=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.g);gl.bufferData(gl.ARRAY_BUFFER,P2,gl.STATIC_DRAW);G.i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,G.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I2,gl.STATIC_DRAW);G.f=[];gl.enableVertexAttribArray(0);cv.addEventListener('webglcontextlost',()=>location.reload())}
function lienzo(w,h){if(G.w===w&&G.h===h)return;G.w=w;G.h=h;for(const o of G.f){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.b);gl.deleteRenderbuffer(o.r)}G.f=[0,1].map(()=>{const o={t:textura(null,w,h),b:gl.createFramebuffer(),r:gl.createRenderbuffer()};gl.bindFramebuffer(gl.FRAMEBUFFER,o.b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,o.t,0);gl.bindRenderbuffer(gl.RENDERBUFFER,o.r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,o.r);return o});gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
function textura(im,w,h){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);im?gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im):gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t}
/* ---------- fotos y formas de cada punto: se cargan solas las cercanas ---------- */
const ND={},bmp=u=>ready(u).then(im=>self.createImageBitmap?createImageBitmap(im).catch(()=>im):im);
function cargar(id){const N=ND[id]||(ND[id]={});N.u=performance.now();
 if(!N.pd)N.pd=bmp(`img/pano_${id}0.webp`).then(im=>{if(ND[id]!==N)return;N.d=textura(im);im.close&&im.close();dirty=true}).catch(e=>{setTimeout(()=>{delete N.pd},2500);throw e});
 if(!N.pq)N.pq=ready(`img/prof_${id}.webp`).then(im=>{const c=document.createElement('canvas');c.width=GX;c.height=GY;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const d=x.getImageData(0,0,GX,GY).data,W=GX+1,o=new Uint16Array(W*GY*2);for(let j=0,k=0;j<GY;j++)for(let i=0;i<W;i++){const p=(j*GX+i%GX)*4;o[k++]=(d[p]*16+(d[p+1]>>4))*16;o[k++]=d[p+2]*257}N.q=o;N.g=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,N.g);gl.bufferData(gl.ARRAY_BUFFER,o,gl.STATIC_DRAW);dirty=true}).catch(()=>{setTimeout(()=>{delete N.pq},2500)});
 if(night>0&&!N.pn)N.pn=bmp(`img/pano_${id}1.webp`).then(im=>{if(ND[id]!==N)return;N.n=textura(im);im.close&&im.close();dirty=true}).catch(()=>{N.nf=1;setTimeout(()=>{delete N.pn},5e3)});
 return N.pd}
const listo=id=>{const N=ND[id];return N&&N.d&&N.g&&(!(night>0)||N.n||N.nf)};
function cerca(){const q=new Set([cur,...ruta.slice(0,3)]);if(ed){q.add(ed.a);q.add(ed.b)}const base=ed?ed.b:cur;for(const k of VE[base])q.add(k);[...q].slice(0,CH).forEach(k=>cargar(k).catch(()=>{}));const ks=Object.keys(ND);if(ks.length>CH)ks.filter(k=>!q.has(k)).sort((a,b)=>ND[a].u-ND[b].u).slice(0,ks.length-CH).forEach(k=>{const N=ND[k];if(!N.d)return;gl.deleteTexture(N.d);N.n&&gl.deleteTexture(N.n);N.g&&gl.deleteBuffer(N.g);delete ND[k]})}
/* ---------- caminar ---------- */
const PO=id=>NO[id].p,lar=(a,b)=>Math.hypot(PO(a)[0]-PO(b)[0],PO(a)[1]-PO(b)[1],PO(a)[2]-PO(b)[2]),rumbo=(a,b)=>Math.atan2(PO(b)[0]-PO(a)[0],PO(b)[1]-PO(a)[1])/RD,dif=(a,b)=>mod(a-b+180,360)-180;
const aqui=()=>{if(!ed)return PO(cur);const a=PO(ed.a),b=PO(ed.b),t=ed.s/ed.l;return a.map((v,i)=>v+(b[i]-v)*t)};
function camino(a,b){const D={[a]:0},V={},S=new Set;for(;;){let u=null;for(const k in D)if(!S.has(k)&&(u===null||D[k]<D[u]))u=k;if(u===null)return null;if(u===b)break;S.add(u);for(const w of VE[u]){const d=D[u]+lar(u,w);if(!(w in D)||d<D[w]){D[w]=d;V[w]=u}}}const r=[];for(let k=b;k!==a;k=V[k])r.unshift(k);return{r,l:D[b]}}
const frente_=(id,y)=>{let m=null,q=68;for(const k of VE[id]){const d=Math.abs(dif(rumbo(id,k),y));if(d<q){q=d;m=k}}return m};
function arista(b){ed={a:cur,b,s:0,l:lar(cur,b)};cerca()}
function pasoAPaso(dt){ /* avanza por el camino, sin frenar en cada punto */
 if(hold&&!ruta.length&&!ed){const k=frente_(cur,yaw+(hold<0?180:0));if(k)arista(k)}
 if(!ed&&ruta.length)arista(ruta.shift());
 if(!ed){vel3=0;return false}
 if(hold&&!ruta.length&&!ed.fijo){const d=Math.abs(dif(rumbo(ed.a,ed.b),yaw+(hold<0?180:0)));if(d>112)ed={a:ed.b,b:ed.a,s:ed.l-ed.s,l:ed.l},cur=ed.a}
 const listos=listo(ed.a)&&listo(ed.b),resto=ed.l-ed.s+ruta.reduce((s,k,i)=>s+lar(i?ruta[i-1]:ed.b,k),0),sigue=hold&&!ruta.length&&frente_(ed.b,yaw+(hold<0?180:0)),v=!listos?0:sigue?tope:Math.min(tope,.35+resto*2.1);vel3+=(v-vel3)*(1-Math.exp(-dt/(v<vel3?110:200)));ed.s+=vel3*dt/1000;$('visor').classList.toggle('espera',!listos);if(!listos&&(ed.w=(ed.w||0)+dt)>1200){ed.w=0;cerca()}
 if(!panP.size&&!(hold<0)){const o=ruta.length&&ed.l-ed.s<.9?rumbo(ed.b,ruta[0]):Math.hypot(PO(ed.a)[0]-PO(ed.b)[0],PO(ed.a)[1]-PO(ed.b)[1])>.3?rumbo(ed.a,ed.b):sy;sy+=dif(o,sy)*(1-Math.exp(-dt/(luego?420:900)));if(luego)sp+=(-4-sp)*(1-Math.exp(-dt/600))}
 if(ed.s>=ed.l){const e=ed;cur=e.b;ed=null;if(ruta.length||hold){const k=ruta.length?ruta.shift():frente_(cur,yaw+(hold<0?180:0));if(k){arista(k);ed.s=Math.min(e.s-e.l,.1)}}if(!ed){vel3=0;luego=0;llegue()}else lugar()}
 return true}
let andaba=false;
function paint(now){if(!$('room').open){raf=pt=0;hold=0;ruta=[];return}raf=requestAnimationFrame(paint);const dt=pt&&now?Math.min(50,now-pt):16;pt=now||0;if(auto&&!calm){sy+=dt*.0021;yaw=sy;dirty=true}
 if(!panP.size&&!calm&&Math.abs(vy)+Math.abs(vp)>1){sy+=vy*dt/1000;sp=Math.min(70,Math.max(-70,sp+vp*dt/1000));const q=Math.exp(-dt/380);vy*=q;vp*=q}
 const anda=pasoAPaso(dt);if(anda!==andaba){andaba=anda;$('visor').classList.toggle('anda',anda);dirty=true}if(anda)dirty=true;
 if(Math.abs(sy-yaw)+Math.abs(sp-pitch)>.004){const q=1-Math.exp(-dt/45);yaw+=(sy-yaw)*q;pitch+=(sp-pitch)*q;dirty=true}
 const C=ND[ed?ed.a:cur];if(!dirty||!C||!C.d)return;dirty=false;const w=cv.clientWidth,h=cv.clientHeight,q=Math.min(ed?1.5:2,devicePixelRatio||1),W=w*q|0,H=h*q|0;if(!ed&&(cv.width!==W||cv.height!==H)){cv.width=W;cv.height=H}
 const f=Math.tan((w>h?fov*.8:fov)*Math.PI/360),r=w/h,vista=o=>{gl.uniform1f(o.y,yaw*RD);gl.uniform1f(o.x,pitch*RD);gl.uniform1f(o.f,f);gl.uniform1f(o.r,r);gl.uniform1i(o.a,0);gl.uniform1i(o.b,1)},liga=(u,t)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t)};
 const plano3=()=>{gl.bindBuffer(gl.ARRAY_BUFFER,G.tri);gl.disableVertexAttribArray(1);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disable(gl.DEPTH_TEST)};
 if(ed&&listo(ed.a)&&listo(ed.b)){const X=aqui(),fw=Math.min(cv.width,MOV?1080:1920)|0,fh=Math.round(fw*cv.height/cv.width);lienzo(fw,fh);gl.useProgram(G.m.p);vista(G.m);gl.viewport(0,0,fw,fh);gl.enable(gl.DEPTH_TEST);gl.enableVertexAttribArray(1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,G.i);
  [ed.a,ed.b].forEach((k,i)=>{const N=ND[k],p=PO(k);gl.bindFramebuffer(gl.FRAMEBUFFER,G.f[i].b);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);liga(0,N.d);liga(1,N.n||N.d);gl.uniform1f(G.m.n,N.n?night:0);gl.uniform3f(G.m.o,p[0]-X[0],p[1]-X[1],p[2]-X[2]);gl.bindBuffer(gl.ARRAY_BUFFER,G.g);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,N.g);gl.vertexAttribPointer(1,2,gl.UNSIGNED_SHORT,true,0,0);gl.drawElements(gl.TRIANGLES,GX*(GY-1)*6,gl.UNSIGNED_INT,0)});
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(G.c.p);plano3();liga(0,G.f[0].t);liga(1,G.f[1].t);gl.uniform1i(G.c.a,0);gl.uniform1i(G.c.b,1);const t=Math.min(1,Math.max(0,(ed.s/ed.l-.12)/.76));gl.uniform1f(G.c.t,t*t*(3-2*t));gl.drawArrays(gl.TRIANGLES,0,3)}
 else{gl.viewport(0,0,cv.width,cv.height);gl.useProgram(G.a.p);vista(G.a);plano3();liga(0,C.d);liga(1,C.n||C.d);gl.uniform1f(G.a.n,C.n?night:0);gl.drawArrays(gl.TRIANGLES,0,3)}
 marcar()}
/* ---------- lugares: nombres, marcas en el piso y mini mapa ---------- */
let rtok=0,rid='frente',AROS=[],listoAros='';
function marcar(){const w=cv.clientWidth,h=cv.clientHeight,f=Math.tan((w>h?fov*.8:fov)*Math.PI/360),r=w/h,X=aqui(),cy=Math.cos(yaw*RD),sn=Math.sin(yaw*RD),c=Math.cos(pitch*RD),s=Math.sin(pitch*RD);
 for(const p of AROS){const d=[p.p[0]-X[0],p.p[1]-X[1],p.p[2]-X[2]],x=d[0]*cy-d[1]*sn,y0=d[0]*sn+d[1]*cy,y=y0*c+d[2]*s,z=d[2]*c-y0*s,x1=x/y/(f*r),y1=z/y/f,on=!ed&&y>.1&&Math.abs(x1)<.98&&Math.abs(y1)<.96;p.el.classList.toggle('off',!on);if(on)p.el.style.transform=`translate(${((x1*.5+.5)*w).toFixed(1)}px,${((.5-y1*.5)*h).toFixed(1)}px)`}
 const m=S0.mapas[mk],K=$('cono');if(m){K.style.left=(X[0]-m[0])/(m[2]-m[0])*100+'%';K.style.top=(m[3]-X[1])/(m[3]-m[1])*100+'%';K.style.transform=`rotate(${yaw}deg)`}}
let mk='';function mapa(k){if(mk===k)return;mk=k;const B=S0.mapas[k],m=$('mini');$('mimg').src=`img/mapa_${k}.svg`;m.style.aspectRatio=(B[2]-B[0])+'/'+(B[3]-B[1]);m.querySelectorAll('button').forEach(b=>b.remove());for(const q of Object.values(SALA)){if(q.mapa!==k)continue;const b=document.createElement('button');b.type='button';b.dataset.ir=q.id;b.setAttribute('aria-label','Ir a '+q.nom);b.title=q.nom;b.style.left=(q.cam[0]-B[0])/(B[2]-B[0])*100+'%';b.style.top=(B[3]-q.cam[1])/(B[3]-B[1])*100+'%';m.append(b)}}
function lugar(){const r=SALA[cur];mapa(r?r.mapa:NO[cur].m);if(r){rid=cur;$('ir').value=cur}$('rname').textContent=r?r.nom:NO[cur].z;$('rtext').textContent=r?r.txt:''}
function llegue(){lugar();$('pasos').innerHTML='';AROS=VE[cur].map(k=>{const b=document.createElement('button'),p=PO(k),r=SALA[k],n=S0.carteles[cur+'>'+k]??(r?r.corto||r.nom:NO[k].z!==NO[cur].z&&NO[k].z!==(SALA[cur]||{}).zona?NO[k].z:'');b.type='button';b.className='aro off';b.dataset.ir=k;b.setAttribute('aria-label','Caminar a '+(n||'este punto'));b.innerHTML='<i></i>'+(n?`<span>${n}</span>`:'');$('pasos').append(b);return{el:b,p:[p[0],p[1],p[2]-1.5]}});cerca();dirty=true}
/* ir: caminando si está cerca; si está lejos, corte suave */
function ir(id){auto=false;const c=camino(ed?ed.b:cur,id);if(!c||calm||c.l>24)return salto(id);if(!c.r.length&&!ed)return;ruta=c.r;hold=0;luego=1;tope=Math.max(2.2,Math.min(4.6,c.l/4.5));cerca()}
async function salto(id){const t=++rtok;ruta=[];hold=0;cv.style.opacity=0;$('pasos').innerHTML='';AROS=[];try{await Promise.all([cargar(id),wait(240)])}catch{if(t===rtok){cv.style.opacity=1;$('rtext').textContent='No se pudo cargar esta vista. Intentalo de nuevo.'}return}if(t!==rtok)return;ed=null;cur=id;const r=SALA[id];if(r){yaw=r.yaw;pitch=-4;seat()}auto=!!r&&!calm;llegue();cv.style.opacity=1;if(!raf)paint()}
function room(id){if(!SALA[id])return;girarSola(false);if(!$('room').open)$('room').showModal();if(!gl){$('rtext').textContent='Este navegador no puede mostrar vistas de 360°.';return}cur=id;ed=null;mk='';lugar();salto(id)}
function tocar(x,y){const b=cv.getBoundingClientRect(),h=b.height,w=b.width,f=Math.tan((w>h?fov*.8:fov)*Math.PI/360);let d=nrm([((x-b.left)/w*2-1)*f*w/h,1,(1-(y-b.top)/h*2)*f]);const c=Math.cos(pitch*RD),s=Math.sin(pitch*RD),k=Math.cos(yaw*RD),j=Math.sin(yaw*RD);d=[d[0],d[1]*c-d[2]*s,d[1]*s+d[2]*c];d=[d[0]*k+d[1]*j,d[1]*k-d[0]*j,d[2]];
 const N=ND[cur];if(ed||!N||!N.q)return;const u=Math.floor((Math.atan2(d[0],d[1])/6.2831853+.5)*GX)%GX,v=Math.min(GY-1,Math.floor((.5-Math.asin(d[2])/Math.PI)*GY)),R=.3/Math.max(.0012,(N.q[(v*(GX+1)+u)*2]/65535)**2),p=PO(cur),X=d.map((q,i)=>p[i]+q*Math.min(R,14));let m=null,q=2.6;for(const n in NO){if(n===cur)continue;const o=PO(n),e=Math.hypot(o[0]-X[0],o[1]-X[1])+Math.abs(o[2]-1.5-Math.min(X[2],o[2]-1.2))*.8;if(e<q){const z=camino(cur,n);if(z&&z.l<Math.max(5,R*1.9)){q=e;m=n}}}
 m=m||frente_(cur,Math.atan2(d[0],d[1])/RD);if(m)ir(m)}
const panP=new Map;{const Q=panP;let pd=0,mp=[],mo=0;cv.addEventListener('pointerdown',e=>{Q.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);auto=false;sy=yaw;sp=pitch;vy=vp=0;mp=[];if(Q.size===1)mo=0;if(Q.size===2){const[a,b]=[...Q.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1]);mo=99}});
cv.addEventListener('pointermove',e=>{const o=Q.get(e.pointerId);if(!o)return;const k=fov/cv.clientHeight,dx=e.clientX-o[0],dy=e.clientY-o[1];mo+=Math.abs(dx)+Math.abs(dy);Q.set(e.pointerId,[e.clientX,e.clientY]);if(Q.size===2){const[a,b]=[...Q.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);fov=Math.min(90,Math.max(38,fov*pd/d));pd=d}else{sy-=dx*k;sp=Math.min(70,Math.max(-70,sp+dy*k));mp.push([e.timeStamp,-dx*k,dy*k]);if(mp.length>12)mp.shift()}dirty=true});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(!Q.delete(e.pointerId)||Q.size)return;if(mo<7&&n==='pointerup'){tocar(e.clientX,e.clientY);return}const m=mp.filter(q=>e.timeStamp-q[0]<90);if(m.length>1){const T=1000/Math.max(24,e.timeStamp-m[0][0]),z=v=>Math.max(-240,Math.min(240,v));vy=z(m.reduce((a,q)=>a+q[1],0)*T);vp=z(m.reduce((a,q)=>a+q[2],0)*T)}});cv.addEventListener('wheel',e=>{e.preventDefault();fov=Math.min(90,Math.max(38,fov*Math.exp(e.deltaY*.001)));dirty=true},{passive:false})}
/* botón y teclas para caminar: apretado avanza, al soltar llega al punto más cercano */
function andar(d){if(!$('room').open)return;if(d){auto=false;if(calm){const k=frente_(cur,yaw+(d<0?180:0));if(k)salto(k);return}if(!hold||hold!==d){ruta=[];luego=0;tope=2.3}}hold=d}
{const b=$('andar');b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);$('visor').classList.add('sabe');andar(1)});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>andar(0));b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('keydown',e=>{if(/^( |Enter)$/.test(e.key)){e.preventDefault();andar(1)}});b.addEventListener('keyup',()=>andar(0));
const T={ArrowUp:1,w:1,W:1,ArrowDown:-1,s:-1,S:-1},L={ArrowLeft:-1,a:-1,A:-1,ArrowRight:1,d:1,D:1},no=e=>!$('room').open||/INPUT|SELECT/.test(e.target.tagName);addEventListener('keydown',e=>{if(no(e))return;if(T[e.key]){e.preventDefault();andar(T[e.key])}else if(L[e.key]){e.preventDefault();auto=false;sy+=L[e.key]*9}});addEventListener('keyup',e=>{if(T[e.key])andar(0)});addEventListener('blur',()=>andar(0))}
$('ir').innerHTML=S0.grupos.map(g=>`<optgroup label="${g[0]}">${g[1].map(k=>`<option value="${k}">${SALA[k].nom}</option>`).join('')}</optgroup>`).join('');$('ir').onchange=e=>ir(e.target.value);
const otro=d=>ir(ORDEN[(ORDEN.indexOf(rid)+d+ORDEN.length)%ORDEN.length]);
$('close').onclick=()=>$('room').close();$('prev').onclick=()=>otro(-1);$('next').onclick=()=>otro(1);
/* ---------- planos con medidas ---------- */
const D=$('plano'),F=$('pfig'),I=$('pimg'),Z=$('pzoom'),lupa=(on,e)=>{const r=I.getBoundingClientRect(),u=e?(e.clientX-r.left)/r.width:.5,v=e?(e.clientY-r.top)/r.height:.5;F.classList.toggle('on',on);Z.textContent=on?'Ver completo':'Ampliar';if(on){F.scrollLeft=u*F.scrollWidth-F.clientWidth/2;F.scrollTop=v*F.scrollHeight-F.clientHeight/2}};
function plano(k){const N={pb:'Planta baja',pa:'Planta alta',lote:'Lote completo'};I.src=`img/plano_${k}.svg`;I.alt='Plano con medidas: '+N[k];D.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.plano===k));lupa(false);if(!D.open)D.showModal()}
I.onclick=e=>lupa(!F.classList.contains('on'),e);Z.onclick=()=>lupa(!F.classList.contains('on'));$('pclose').onclick=()=>D.close();
/* ---------- arranque ---------- */
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(async()=>{if(wide()===MOV&&!document.querySelector('dialog[open]'))return location.reload();try{await show()}catch{}fit();dirty=true},120)});
const vistaH=()=>{const h=location.hash.slice(1);return VI[h]?h:'casa'};addEventListener('hashchange',()=>go(vistaH()));
view=vistaH();ui();setNight(0);show().then(()=>{$('load').classList.add('off');setTimeout(()=>{loadSpin(0);loadSpin(2)},250)}).catch(()=>$('load').textContent='No se pudieron cargar las imágenes. Recargá la página.');
}

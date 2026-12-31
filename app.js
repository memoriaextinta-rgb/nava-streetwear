import * as THREE from 'three';
import {LineSegments2} from 'three/addons/lines/LineSegments2.js';
import {LineSegmentsGeometry} from 'three/addons/lines/LineSegmentsGeometry.js';
import {LineMaterial} from 'three/addons/lines/LineMaterial.js';

// Para usarla con un vendedor: poner acá el WhatsApp (solo números, con 549) y el estado de cada lote en datos.json
const CONFIG={whatsapp:''};
const $=s=>document.querySelector(s), body=document.body, calma=matchMedia('(prefers-reduced-motion:reduce)').matches;
const rad=Math.PI/180, lim=(v,a,b)=>Math.min(b,Math.max(a,v)), mezcla=(a,b,t)=>a+(b-a)*t;
const EST={disponible:['Disponible','Disponibles','#5cc441',.42],reservado:['Reservado','Reservados','#f58a2a',.55],vendido:['Vendido','Vendidos','#171310',.62],confirmar:['A confirmar','A confirmar','#e9e4d6',.35],fuera:['No está en venta','','#ffffff',0]};
const num=(v,d=2)=>v.toLocaleString('es-AR',{maximumFractionDigits:d});

// ---------- carga con progreso
const pesos={};let total=0;
function avance(){const v=Object.values(pesos),k=v.reduce((a,b)=>a+b,0)/total;$('#barra').style.width=Math.round(k*100)+'%'}
const tl=new THREE.TextureLoader();
async function tex(url,o={}){total++;pesos[url]=0;const t=await tl.loadAsync(url);pesos[url]=1;avance();t.colorSpace=o.dato?THREE.NoColorSpace:THREE.SRGBColorSpace;t.anisotropy=o.aniso??1;t.wrapS=t.wrapT=o.wrap??THREE.ClampToEdgeWrapping;if(o.plano){t.generateMipmaps=false;t.minFilter=THREE.LinearFilter}return t}
const D=await fetch('datos.json').then(r=>r.json());

const lienzo=$('#c'), R=new THREE.WebGLRenderer({canvas:lienzo,antialias:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,2));
const escena=new THREE.Scene(), cam=new THREE.PerspectiveCamera(40,1,1,40000), maxA=R.capabilities.getMaxAnisotropy();
const angosta=()=>innerWidth/innerHeight<.85, IA={ancha:2,alta:.8};
const [suelo,sat,det,arb,cielo,fAncha]=await Promise.all([tex('suelo.webp',{aniso:maxA}),tex('satelite.webp',{aniso:maxA,wrap:THREE.MirroredRepeatWrapping}),tex('detalle.jpg',{dato:1,wrap:THREE.RepeatWrapping,aniso:4}),tex('arboles.webp'),tex('cielo0.webp',{wrap:THREE.RepeatWrapping,plano:1}),tex(angosta()?'alta.webp':'ancha.webp',{plano:1})]);
const fijas={[angosta()?'alta':'ancha']:fAncha};

// ---------- sombreadores
const BRUMA=`uniform vec3 uBruma;vec3 bruma(vec3 c,vec3 p){float d=distance(p,cameraPosition),h=max(cameraPosition.y,1.);float k=1.-exp(-d*1.05e-4*(1.-exp(-h/700.))/(h/700.));return mix(c,uBruma,clamp(k,0.,.86));}`;
const U={uBruma:{value:new THREE.Color('#e2bf98')}};
const FIN=`\n#include <colorspace_fragment>\n`;
const mSuelo=new THREE.ShaderMaterial({uniforms:{...U,uS:{value:suelo},uT:{value:sat},uD:{value:det}},
 vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
 fragmentShader:`varying vec3 w;uniform sampler2D uS,uT,uD;${BRUMA}
 void main(){vec2 p=vec2(w.x,-w.z);vec3 t=texture2D(uT,vec2((p.x+6437.)/20480.,(p.y+8110.)/20480.)).rgb;float d=distance(w,cameraPosition);
 float n=texture2D(uD,p/90.).r*.6+texture2D(uD,p.yx/37.+.3).r*.4;t*=mix(1.,.55+n*2.9*.99,exp(-d/3500.));
 vec2 q=(p-vec2(-260.,-140.))/640.;vec2 e=abs(q-.5);float m=1.-smoothstep(.455,.497,max(e.x,e.y));vec3 s=texture2D(uS,q).rgb;
 float cerca=1.-smoothstep(70.,300.,d);vec3 dt=mix(texture2D(uD,p/7.6).rgb,texture2D(uD,p.yx/12.7+.37).rgb,.45)/.156;float pasto=smoothstep(-.02,.05,s.g-s.r+.02);s*=mix(vec3(1.),mix(vec3(1.),dt,.35+.65*pasto),cerca);
 gl_FragColor=vec4(bruma(mix(t,s,m),w),1.);${FIN}}`});
const piso=new THREE.Mesh(new THREE.PlaneGeometry(60000,60000),mSuelo);piso.rotation.x=-Math.PI/2;escena.add(piso);
const cupula=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:{...U,t:{value:cielo}},
 vertexShader:`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
 fragmentShader:`varying vec3 d;uniform sampler2D t;uniform vec3 uBruma;void main(){vec3 n=normalize(d);float el=asin(clamp(n.y,-1.,1.))*57.2958;float u=.5+atan(n.x,-n.z)/6.283185;float e=max(el,3.5);vec3 c=textureLod(t,vec2(u,clamp((e-2.1)/87.9,0.,1.)),0.).rgb;c=mix(uBruma,c,smoothstep(-.5,9.,el));gl_FragColor=vec4(c,1.);${FIN}}`}));cupula.renderOrder=-5;cupula.frustumCulled=false;escena.add(cupula);

// árboles: cartel que mira a cámara con cuatro alturas de vista
{const L=[...D.arboles.map(a=>[a[0],a[1],a[2],a[3]]),...D.lejos.map(a=>[a[0],a[1],0,a[2]])],n=L.length,P=new Float32Array(n*4),Q=new Float32Array(n*4);
 L.forEach(([x,y,k,h],i)=>{const m=k===1,e=m?h*1.5:h;P.set([x,m?h*.25:h*.42,-y,e],i*4);Q.set([(i*7%5)%3,k===2?.62:1.2,Math.random(),i%2?1:-1],i*4);if(k===2)P[i*4+3]=h*1.15});
 const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('a',new THREE.InstancedBufferAttribute(P,4));g.setAttribute('b',new THREE.InstancedBufferAttribute(Q,4));g.instanceCount=n;
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...U,t:{value:arb}},alphaToCoverage:true,side:THREE.DoubleSide,
 vertexShader:`attribute vec4 a,b;varying vec2 u0,u1;varying float k,s,f;varying vec3 w;void main(){vec3 c=a.xyz,v=normalize(cameraPosition-c);vec3 r=normalize(cross(vec3(0,1,0),v)+vec3(1e-5,0,0)),q=cross(v,r);float e=degrees(asin(clamp(v.y,0.,1.)));
 float i=e<30.?(e-4.)/26.:e<58.?1.+(e-30.)/28.:2.+(e-58.)/31.;i=clamp(i,0.,2.999);float j=floor(i);k=smoothstep(.3,.7,i-j);float z=a.w*1.36;w=c+(r*position.x*b.y*b.w+q*position.y)*z;vec2 p=position.xy+.5;p=p*.98+.01;u0=vec2((b.x+p.x)/3.,1.-(j+1.-p.y)/4.);u1=u0-vec2(0.,.25);s=.55+.4*b.z;f=1.-smoothstep(76.,86.,e);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
 fragmentShader:`varying vec2 u0,u1;varying float k,s,f;varying vec3 w;uniform sampler2D t;${BRUMA}void main(){vec4 c=mix(texture2D(t,u0),texture2D(t,u1),k);float a=c.a*1.5*f;if(a<.35)discard;gl_FragColor=vec4(bruma(c.rgb*s*vec3(.94,1.,.9),w),clamp(a,0.,1.));${FIN}}`}));m.frustumCulled=false;escena.add(m)}

// casas, postes, estacas
{const sol=new THREE.Vector3(-.95,.27,-.13).normalize();
 const mk=(geo,cols,mats)=>{const M=new THREE.InstancedMesh(geo,new THREE.ShaderMaterial({uniforms:{...U,s:{value:sol}},vertexShader:`varying vec3 n,w,c;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));c=instanceColor;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:`varying vec3 n,w,c;uniform vec3 s;${BRUMA}void main(){float l=max(dot(n,s),0.);vec3 q=c*(vec3(.36,.38,.44)+vec3(1.,.78,.52)*l*1.1+vec3(.16)*max(n.y,0.));gl_FragColor=vec4(bruma(q,w),1.);${FIN}}`,side:THREE.DoubleSide}),mats.length);mats.forEach((m,i)=>{M.setMatrixAt(i,m);M.setColorAt(i,new THREE.Color(cols[i]))});M.frustumCulled=false;escena.add(M)};
 const caja=new THREE.BoxGeometry(1,1,1);caja.translate(0,.5,0);const techo=new THREE.BufferGeometry();{const a=[-.5,0,.5],b=[.5,0,.5],c=[.5,0,-.5],d=[-.5,0,-.5],e=[0,1,.5],f=[0,1,-.5],T=[a,e,f,a,f,d,b,c,f,b,f,e,a,b,e,c,d,f];techo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(T.flat()),3));techo.computeVertexNormals()}
 const o=new THREE.Object3D(),mat=(x,y,z,a,b,c,r=0)=>{o.position.set(x,z,-y);o.rotation.set(0,r,0);o.scale.set(a,b,c);o.updateMatrix();return o.matrix.clone()};
 const C={blanco:'#b9bdbe',beige:'#b7a890',verde:'#66735f',teja:'#8a4b35'},m1=[],c1=[],m2=[],c2=[];
 for(const c of D.casas){const w=c.w-1,d=c.d-1;m1.push(mat(c.x,c.y,0,w,c.h,d));c1.push('#cdc5b6');const g=w>d;m2.push(mat(c.x,c.y,c.h,(g?d:w)+1,.12*Math.min(w,d),(g?w:d)+1,g?Math.PI/2:0));c2.push(C[c.r])}
 D.casasl.forEach(([x,y,w,d],i)=>{m1.push(mat(x,y,0,w*.85,3,d*.85));c1.push(['#cfc6b4','#b9ab93','#d8d3c8','#b08a6c'][i%4]);m2.push(mat(x,y,3,w*.95,1.2,d*.95,i%2?Math.PI/2:0));c2.push(['#b9bdbe','#b7a890','#8a4b35'][i%3])});
 for(const [x,y,l] of [[-23,55,17],[-33,41,11]]){m1.push(mat(x,y,.5,2.4,1,l));c1.push('#8e2a22')}
 for(const [x,y,h] of D.postes){m1.push(mat(x,y,0,.14,h,.14));c1.push('#6a5644')}
 for(const [x,y] of D.luz){m1.push(mat(x,y,0,.24,8.5,.24));c1.push('#a8a49b');m1.push(mat(x,y,7.8,1.3,.12,.1));c1.push('#a8a49b')}
 for(const [x,y] of D.estacas){m1.push(mat(x,y,0,.09,.75,.09));c1.push('#efece2')}
 mk(caja,c1,m1);mk(techo,c2,m2)}

// ---------- foto aérea fija que aparece cuando la cámara llega
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{...U,t:{value:fAncha},z:{value:new THREE.Vector2(1,1)},o:{value:0},ip:{value:new THREE.Matrix4()},cw:{value:new THREE.Matrix4()}},
 vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
 fragmentShader:`varying vec2 p;uniform sampler2D t;uniform vec2 z;uniform float o;uniform mat4 ip,cw;${BRUMA}void main(){vec3 c=texture2D(t,p*z*.5+.5).rgb;vec4 v=ip*vec4(p,1.,1.);vec3 d=normalize((cw*vec4(normalize(v.xyz),0.)).xyz);float el=d.y;vec3 g=cameraPosition+d*min(cameraPosition.y/max(-el,1e-4),30000.);vec3 b=bruma(c,g);c=el<0.?mix(c,b,.8):mix(mix(c,uBruma,.55),c,smoothstep(0.,.09,el));gl_FragColor=vec4(c,o);${FIN}}`}));quad.renderOrder=5;quad.frustumCulled=false;escena.add(quad);

// ---------- lotes
const porN={};D.lotes.forEach(l=>porN[l.n]=l);const visible={disponible:1,reservado:1,vendido:1,confirmar:1,fuera:1};
const gLot=new THREE.Group();escena.add(gLot);const mLin=new LineMaterial({color:0xffffff,linewidth:1.7,transparent:true,opacity:0,depthTest:false});
{const p=[];for(const l of D.lotes){if(l.n===69)continue;const s=new THREE.Shape(l.p.map(q=>new THREE.Vector2(q[0],q[1]))),g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);l.m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:EST[l.e][2],transparent:true,opacity:0,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));l.m.renderOrder=6;l.m.userData=l;l.op=0;gLot.add(l.m);l.p.forEach((a,i)=>{const b=l.p[(i+1)%l.p.length];p.push(a[0],.1,-a[1],b[0],.1,-b[1])})}
 const g=new LineSegmentsGeometry();g.setPositions(p);const m=new LineSegments2(g,mLin);m.renderOrder=7;m.frustumCulled=false;gLot.add(m)}
const mSel=new LineMaterial({color:0xffffff,linewidth:4,depthTest:false,transparent:true});let selL=null;
const nums=$('#nums');for(const l of D.lotes){if(l.n===69)continue;l.el=document.createElement('span');l.el.textContent=l.n;l.el.hidden=true;nums.append(l.el);const q=l.p.map(a=>a);l.an=Math.min(l.frente,l.fondo)}
const medA=document.createElement('span'),medB=document.createElement('span');for(const m of[medA,medB]){m.className='med';m.hidden=true;nums.append(m)}

// ---------- cámara
const heroe=()=>{const k=angosta()?'alta':'ancha',h=D.camaras[k],a=innerWidth/innerHeight;let f=h.fov;if(a>IA[k])f=2*Math.atan(Math.tan(f*rad/2)*IA[k]/a)/rad;return{x:h.t[0],y:h.t[1],d:h.d,p:h.pitch,az:h.az,f,fija:1}};
let V={x:60,y:200,d:11500,p:89.5,az:24,f:40},vuelo=null,quieto=false,op=0,vista='intro',sel=null,pano=null,sucio=true,colores=0;
function volar(b,ms=2200,fin){quieto=false;if(calma)ms=1;const a={...V};let g=((b.az-a.az)%360+540)%360-180;vuelo={a,b:{...b,az:a.az+g},t0:performance.now(),ms,fin};sucio=true}
const suave=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function paso(t){if(!vuelo)return;const k=lim((t-vuelo.t0)/vuelo.ms,0,1),e=suave(k),{a,b}=vuelo,r=a.d/b.d;V.d=Math.exp(mezcla(Math.log(a.d),Math.log(b.d),e));let m=e;if(Math.abs(Math.log(r))>1.2)m=(a.d-V.d)/(a.d-b.d);V.x=mezcla(a.x,b.x,m);V.y=mezcla(a.y,b.y,m);const ep=b.intro?suave(lim((k-.5)/.5,0,1)):e;V.p=mezcla(a.p,b.p,ep);V.az=mezcla(a.az,b.az,b.intro?suave(lim((k-.15)/.85,0,1)):e);V.f=mezcla(a.f,b.f,ep);if(k===1){const f=vuelo;vuelo=null;quieto=!!b.fija;f.fin?.()}sucio=true}
function ubicar(){const p=lim(V.p,3,89.6)*rad,a=V.az*rad;cam.position.set(V.x-Math.sin(a)*Math.cos(p)*V.d,Math.sin(p)*V.d,-(V.y-Math.cos(a)*Math.cos(p)*V.d));cam.up.set(0,1,0);cam.lookAt(V.x,0,-V.y);cam.fov=V.f;cam.near=Math.max(.5,V.d*.02);cam.far=60000;cam.updateProjectionMatrix();cam.updateMatrixWorld()}
const tmp=new THREE.Vector3();function enPantalla(x,y,z=0){tmp.set(x,z,-y).project(cam);return[(tmp.x+1)/2*innerWidth,(1-tmp.y)/2*innerHeight,tmp.z<1]}

// ---------- vistas de 360 grados
const VISTAS=[{f:'pA0',t:'Vista al monte',s:'Desde la zona del lote 59',x:60,y:322,az:8},{f:'pA1',t:'Atardecer',s:'Desde la zona del lote 59',x:60,y:322,az:-92},{f:'pB0',t:'Calle del loteo',s:'Desde la calle de entrada, frente al lote 33',x:8.5,y:236,az:-3},{f:'pB1',t:'Atardecer en la calle',s:'Desde la calle de entrada, frente al lote 33',x:8.5,y:236,az:-86}];
const escP=new THREE.Scene(),mP=new THREE.ShaderMaterial({depthTest:false,uniforms:{t:{value:null},ip:{value:new THREE.Matrix4()},cw:{value:new THREE.Matrix4()}},vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,fragmentShader:`varying vec2 p;uniform sampler2D t;uniform mat4 ip,cw;void main(){vec4 v=ip*vec4(p,1.,1.);vec3 d=normalize((cw*vec4(normalize(v.xyz),0.)).xyz);gl_FragColor=vec4(textureLod(t,vec2(.5+atan(d.x,-d.z)/6.283185,.5+asin(clamp(d.y,-1.,1.))/3.141593),0.).rgb,1.);${FIN}}`});escP.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),mP));escP.children[0].frustumCulled=false;
const camP=new THREE.PerspectiveCamera(62,1,.1,10),cacheP={};let G={az:0,el:0,f:62},iv=0;
async function verVista(i,desde){iv=(i+VISTAS.length)%VISTAS.length;const v=VISTAS[iv];$('#pievista').replaceChildren(v.t+' ',Object.assign(document.createElement('span'),{textContent:`${v.s}. ${iv+1} de ${VISTAS.length}`}));
 const pedido=iv;const t=cacheP[v.f]??=tl.loadAsync(v.f+'.webp').then(t=>{t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;return t}).catch(e=>{delete cacheP[v.f];throw e});
 try{const x=await t;if(pedido!==iv||vista!=='vistas')return;mP.uniforms.t.value=x;G={az:v.az,el:1,f:angosta()?74:58};pano=v;mini();sucio=true;const k=VISTAS[(iv+1)%VISTAS.length];cacheP[k.f]??=tl.loadAsync(k.f+'.webp').then(t=>{t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;return t})}catch{$('#pievista').textContent='No se pudo cargar la vista. Probá de nuevo.'}}
function mini(){const v=VISTAS[iv],c=[55,268],w=270,h=w/1.3;const pts=[[60,322,0],[8.5,236,2]];$('#mini').innerHTML=`<svg viewBox="${c[0]-w/2} ${-c[1]-h/2} ${w} ${h}" aria-label="Plano con los puntos de vista">${D.lotes.map(l=>`<polygon points="${l.p.map(p=>p[0]+','+-p[1]).join(' ')}" fill="${l.n===69?'#3e4a26':l===sel?'#fff':EST[l.e][2]}" fill-opacity="${l.n===69?1:l===sel?.9:.5}" stroke="#fff" stroke-width=".9"/>`).join('')}<path id="cono" d="M0 0L-26 -50A56 56 0 0 1 26 -50Z" fill="#fff" fill-opacity=".55"/>${pts.map(([x,y,i])=>`<g role="button" tabindex="0" data-i="${i}" aria-label="Ver desde ${i?'la calle':'los lotes del fondo'}"><circle cx="${x}" cy="${-y}" r="24" fill="#0000"/><circle cx="${x}" cy="${-y}" r="8" fill="${v.x===x?'#16190f':'#fff'}" stroke="${v.x===x?'#fff':'#16190f'}" stroke-width="3"/></g>`).join('')}</svg>`;$('#mini').querySelectorAll('g').forEach(g=>{const f=()=>verVista(+g.dataset.i);g.onclick=f;g.onkeydown=e=>e.key==='Enter'&&f()})}

// ---------- pantallas
function ir(v,extra){vista=v;body.dataset.v=v;pano=v==='vistas'?pano:null;quieto=false;$('#tag').hidden=true;
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.go===v||(v==='lote'&&b.dataset.go==='loteo')));
 $('#volver').hidden=v==='loteo';for(const [s,k] of[['#flechas',['vistas']],['#pievista',['vistas']],['#mini',['vistas']],['#pines',['ubicacion']],['#pie',['loteo','ubicacion']],['#filtros',['loteo']],['#tip',['loteo']],['#mov',['loteo','lote','ubicacion']]])$(s).hidden=!k.includes(v);
 $('#ficha').hidden=v!=='lote';body.toggleAttribute('data-ficha',v==='lote');nums.hidden=v==='vistas'||v==='ubicacion';
 if(v==='loteo'){elegir(null);volar(heroe(),extra?.ms??2000)}
 if(v==='ubicacion'){elegir(null);volar({x:angosta()?1900:1500,y:900,d:angosta()?14500:7200,p:62,az:0,f:40},2600)}
 if(v==='vistas')verVista(extra?.i??0);sucio=true}
function elegir(l){sel=l;if(selL){escena.remove(selL);selL.geometry.dispose();selL=null}medA.hidden=medB.hidden=true;if(!l)return;
 const p=[];l.p.forEach((a,i)=>{const b=l.p[(i+1)%l.p.length];p.push(a[0],.12,-a[1],b[0],.12,-b[1])});const g=new LineSegmentsGeometry();g.setPositions(p);selL=new LineSegments2(g,mSel);selL.renderOrder=8;selL.frustumCulled=false;escena.add(selL);medA.textContent=num(l.frente)+' m';medB.textContent=num(l.fondo)+' m'}
function abrir(n){const l=porN[n];if(!l)return;ir('lote');elegir(l);ficha(l);
 const X=l.p.map(p=>p[0]),Y=l.p.map(p=>p[1]),w=Math.max(...X)-Math.min(...X),h=Math.max(...Y)-Math.min(...Y),a=innerWidth/innerHeight,f=36,t=Math.tan(f*rad/2)*2,ch=angosta();const d=ch?Math.max(h/(t*.36),w/(t*a*.6)):Math.max(h/(t*.66),w/(t*a*.42));const cx=(Math.max(...X)+Math.min(...X))/2,cy=(Math.max(...Y)+Math.min(...Y))/2;
 volar({x:cx-(ch?0:d*t*a*.12),y:cy-(ch?d*t*.17:0),d,p:89,az:2.25,f},1900)}
function ficha(l){const F=$('#ficha'),e=EST[l.e],venta=['disponible','reservado','confirmar'].includes(l.e);
 F.innerHTML=`<h2>${l.id}</h2><div class="est"><i class="pt" style="--k:${e[2]}"></i>${e[0]}</div><label for="otro">Elegir otro lote</label><select id="otro">${['disponible','confirmar','reservado','vendido'].map(k=>`<optgroup label="${EST[k][1]}">${D.lotes.filter(q=>q.e===k).map(q=>`<option value="${q.n}"${q===l?' selected':''}>Lote ${q.n}, ${num(q.m2)} m²</option>`).join('')}</optgroup>`).join('')}${l.e==='fuera'?`<option selected>${l.id}</option>`:''}</select><dl><div><dt>Frente</dt><dd>${num(l.frente)} m</dd></div><div><dt>Fondo</dt><dd>${num(l.fondo)} m</dd></div><div><dt>Superficie</dt><dd>${num(l.m2)} m² aprox.</dd></div><div><dt>Da a</dt><dd>${l.calle}</dd></div>${venta?'<div><dt>Precio</dt><dd>Consultar</dd></div>':''}</dl>${l.nota?`<p>${l.nota}</p>`:''}<div class="fila2">${venta?'<button class="pill negro" type="button" id="fcon">Consultar</button>':''}<button class="pill" type="button" id="fver">Ver a pie</button></div>`;
 $('#otro').onchange=e=>abrir(+e.target.value);$('#fver').onclick=()=>{ultimo=l.n;ir('vistas',{i:l.n>=48||l.n>=35&&l.n<48?0:2})};if(venta)$('#fcon').onclick=()=>consulta(l)}
let ultimo=null;
$('#volver').onclick=()=>{if(vista==='vistas'&&ultimo){const n=ultimo;ultimo=null;abrir(n)}else ir('loteo')};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{ultimo=null;b.dataset.go==='fotos'?fotos():ir(b.dataset.go)});
$('#ant').onclick=()=>verVista(iv-1);$('#sig').onclick=()=>verVista(iv+1);
function consulta(l){$('#msj').value=l?`Hola, vi el ${l.id} (${num(l.frente)} x ${num(l.fondo)} m) del loteo sobre la Ruta 126. ¿Me pasás el precio y la forma de pago?`:'Hola, vi el loteo sobre la Ruta 126. ¿Qué lotes hay disponibles y qué precio tienen?';$('#copiar').textContent=CONFIG.whatsapp?'Abrir WhatsApp':'Copiar mensaje';$('#dcp').textContent=CONFIG.whatsapp?'Se abre WhatsApp con este mensaje.':'Demostración: acá se conecta el WhatsApp de quien vende. Por ahora podés copiar el mensaje.';$('#dcons').showModal()}
$('#wa').onclick=()=>consulta(sel);$('#copiar').onclick=async()=>{const t=$('#msj').value;if(CONFIG.whatsapp){const a=document.createElement('a');a.href=`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(t)}`;a.target='_blank';a.rel='noopener';a.click();return}try{await navigator.clipboard.writeText(t);$('#copiar').textContent='Copiado'}catch{$('#msj').select()}};
document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const FOTOS=[['foto1.jpg','El campo visto desde la calle'],['foto2.jpg','La calle de entrada recién abierta'],['foto3.jpg','Calle de entrada y postes'],['foto4.jpg','El terreno'],['foto5.jpg','El terreno a la tardecita'],['foto6.jpg','Atardecer']];
$('#tira').innerHTML=FOTOS.map(f=>`<figure><div><img loading="lazy" src="${f[0]}" alt="${f[1]}"><figcaption>${f[1]}</figcaption></div></figure>`).join('');function fotos(){$('#dfotos').showModal()}
const corre=k=>$('#tira').scrollBy({left:k*innerWidth,behavior:calma?'auto':'smooth'});$('#fant').onclick=()=>corre(-1);$('#fsig').onclick=()=>corre(1);$('#dfotos').addEventListener('keydown',e=>{if(e.key==='ArrowLeft')corre(-1);if(e.key==='ArrowRight')corre(1)});
$('#filtros').innerHTML=['disponible','reservado','vendido'].map(k=>`<button type="button" data-k="${k}" aria-pressed="true"><i class="pt" style="--k:${EST[k][2]}"></i>${D.lotes.filter(l=>l.e===k).length} ${EST[k][1].toLowerCase()}</button>`).join('');
$('#filtros').querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k;visible[k]=!visible[k];b.setAttribute('aria-pressed',!!visible[k]);sucio=true});
let puestos=[];const PINES=[[25,190,'El loteo','Ruta Provincial 126'],[398,-14,'Rotonda','a unos 400 m'],[3654,2220,'Centro de Curuzú Cuatiá','a 4,2 km en línea recta']];
$('#pines').innerHTML=PINES.map(p=>`<div${p[2]==='Rotonda'?' class="der"':''}><b>${p[2]}</b>${p[3]}</div>`).join('');

// ---------- dedos, mouse y teclado
const dedos=new Map();let mov=0,dist0=0,ang0=0;const rayo=new THREE.Raycaster(),pm=new THREE.Vector2();
function lotEn(x,y){pm.set(x/innerWidth*2-1,1-y/innerHeight*2);rayo.setFromCamera(pm,cam);return rayo.intersectObjects(D.lotes.filter(l=>l.m).map(l=>l.m))[0]?.object.userData}
function suelta(){if(vuelo&&vista!=='intro')vuelo=null;quieto=false}
lienzo.addEventListener('pointerdown',e=>{lienzo.setPointerCapture(e.pointerId);dedos.set(e.pointerId,[e.clientX,e.clientY]);mov=0;if(dedos.size===2){const[a,b]=[...dedos.values()];dist0=Math.hypot(a[0]-b[0],a[1]-b[1]);ang0=Math.atan2(a[1]-b[1],a[0]-b[0]);mov=99}});
lienzo.addEventListener('pointermove',e=>{const p=dedos.get(e.pointerId);if(!p){if(e.pointerType==='mouse'&&(vista==='loteo'||vista==='lote'))apunta(e);return}
 const dx=e.clientX-p[0],dy=e.clientY-p[1];mov+=Math.abs(dx)+Math.abs(dy);dedos.set(e.pointerId,[e.clientX,e.clientY]);if(vista==='intro'||mov<6)return;
 if(vista==='vistas'){const k=G.f/innerHeight;if(dedos.size===2){pellizco();return}G.az-=dx*k;G.el=lim(G.el+dy*k,-70,80);sucio=true;return}
 suelta();const s=2*V.d*Math.tan(V.f*rad/2)/innerHeight,a=V.az*rad;
 if(dedos.size===2){pellizco();const m=.5;mueve(dx*s*m,dy*s*m,a)}else if(e.buttons===2||e.shiftKey){V.az+=dx*.25;V.p=lim(V.p+dy*.2,12,89.5)}else mueve(dx*s,dy*s/Math.max(.35,Math.sin(V.p*rad)),a);sucio=true});
function mueve(dx,dy,a){V.x=lim(V.x-dx*Math.cos(a)+dy*Math.sin(a),-3000,6000);V.y=lim(V.y+dx*Math.sin(a)+dy*Math.cos(a),-3000,5000)}
function pellizco(){const[a,b]=[...dedos.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),g=Math.atan2(a[1]-b[1],a[0]-b[0]);if(vista==='vistas')G.f=lim(G.f*dist0/d,30,85);else{V.d=lim(V.d*dist0/d,45,12000);let q=(g-ang0)/rad;if(Math.abs(q)<60)V.az-=q}dist0=d;ang0=g;sucio=true}
const fin=e=>{const t=dedos.delete(e.pointerId);if(t&&mov<8&&e.type==='pointerup'&&(vista==='loteo'||vista==='lote')){const l=lotEn(e.clientX,e.clientY);if(l)abrir(l.n)}};lienzo.addEventListener('pointerup',fin);lienzo.addEventListener('pointercancel',fin);lienzo.addEventListener('contextmenu',e=>e.preventDefault());
let sobre=null;function apunta(e){const l=lotEn(e.clientX,e.clientY);sobre=l??null;lienzo.style.cursor=l?'pointer':'grab';const T=$('#tag');T.hidden=!l||l===sel;if(l){T.innerHTML=`<b>${l.id}</b><span><i class="pt" style="--k:${EST[l.e][2]}"></i>${EST[l.e][0]}, ${num(l.m2)} m²</span>`;T.style.transform=`translate(${Math.min(e.clientX+16,innerWidth-210)}px,${Math.max(e.clientY-70,8)}px)`}sucio=true}
lienzo.addEventListener('pointerleave',()=>{sobre=null;$('#tag').hidden=true;sucio=true});
function zoom(k){if(vista==='vistas')G.f=lim(G.f*k,30,85);else if(vista!=='intro')volar({...V,fija:0,d:lim((vuelo?vuelo.b.d:V.d)*k,45,12000)},320);sucio=true}
lienzo.addEventListener('wheel',e=>{e.preventDefault();if(vista==='intro')return;if(vista==='vistas'){zoom(e.deltaY>0?1.07:.935);return}suelta();V.d=lim(V.d*Math.exp(e.deltaY*.0011),45,12000);sucio=true},{passive:false});
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>b.dataset.m==='giro'?volar({...V,fija:0,az:V.az+45,p:Math.min(V.p,45)},900):zoom(b.dataset.m==='mas'?.6:1.65));
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||/SELECT|TEXTAREA/.test(e.target.tagName))return;const k={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(e.key==='Escape'&&vista!=='intro'&&vista!=='loteo')$('#volver').click();if(k&&vista!=='intro'){if(vista==='vistas'){G.az-=k[0]*8;G.el=lim(G.el+k[1]*5,-70,80)}else{suelta();mueve(k[0]*V.d*.06,k[1]*V.d*.06,V.az*rad)}sucio=true;e.preventDefault()}if(e.key==='+')zoom(.7);if(e.key==='-')zoom(1.4)});

// ---------- dibujo
function medir(){R.setSize(innerWidth,innerHeight,false);cam.aspect=camP.aspect=innerWidth/innerHeight;const k=angosta()?'alta':'ancha';mLin.resolution.set(innerWidth,innerHeight);mSel.resolution.set(innerWidth,innerHeight);const pon=t=>{quad.material.uniforms.t.value=t;sucio=true};if(fijas[k])pon(fijas[k]);else tl.loadAsync(k+'.webp').then(t=>{t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;fijas[k]=t;if((angosta()?'alta':'ancha')===k)pon(t)});const a=cam.aspect,i=IA[k];quad.material.uniforms.z.value.set(a>i?1:a/i,a>i?i/a:1);if(vista==='loteo'&&(quieto||vuelo?.b.fija)){V=heroe();quieto=true;vuelo=null}sucio=true}
addEventListener('resize',medir);
let t0=0;function cuadro(t){const dt=Math.min(.1,(t-t0)/1000);t0=t;paso(t);
 const oq=quieto&&vista==='loteo'?1:0;if(op!==oq){op=calma?oq:lim(op+(oq?dt*1.5:-dt*4),0,1);sucio=true}
 const hc=vista==='intro'?0:1;if(colores!==hc){colores=lim(colores+dt*1.1,0,1);sucio=true}
 for(const l of D.lotes){if(!l.m)continue;const b=vista==='ubicacion'?EST[l.e][3]:sel?(l===sel?0:EST[l.e][3]*.3):EST[l.e][3];const o=(visible[l.e]?b:0)*colores+(l===sobre&&l!==sel?.22:0);if(Math.abs(o-l.op)>.003){l.op+=(o-l.op)*Math.min(1,dt*9);sucio=true}l.m.material.opacity=l.op}
 if(!sucio)return;sucio=!!vuelo;
 if(vista==='vistas'&&pano){camP.fov=G.f;const e=G.el*rad,a=G.az*rad;camP.position.set(0,0,0);camP.lookAt(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));camP.updateProjectionMatrix();camP.updateMatrixWorld();mP.uniforms.ip.value.copy(camP.projectionMatrixInverse);mP.uniforms.cw.value.copy(camP.matrixWorld);R.render(escP,camP);const c=$('#cono');if(c)c.setAttribute('transform',`translate(${pano.x} ${-pano.y}) rotate(${G.az})`);return}
 ubicar();mLin.opacity=lim((3200-V.d)/1800,0,1)*.9;const u=quad.material.uniforms;u.o.value=suave(op);quad.visible=op>0;u.ip.value.copy(cam.projectionMatrixInverse);u.cw.value.copy(cam.matrixWorld);R.render(escena,cam);
 if(!nums.hidden&&vista!=='intro'){puestos=[];for(const l of D.lotes){if(!l.el)continue;const[x,y,z]=enPantalla(...(l.n===2?[-42,64]:l.c)),px=l.an*innerHeight/(2*cam.position.distanceTo(tmp.set(l.c[0],0,-l.c[1]))*Math.tan(V.f*rad/2)),s=z&&px>(l.n===18?30:15)&&l!==sel&&visible[l.e]&&!puestos.some(q=>Math.abs(q[0]-x)<24&&Math.abs(q[1]-y)<17);if(s)puestos.push([x,y]);l.el.hidden=!s;if(s){l.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;l.el.style.fontSize=lim(px*.5,13,22)+'px'}}
  if(sel){const p=sel.p,q=sel.n<=3||sel.n===16||sel.n===17||sel.n>=48?[0,1]:null;const h=sel.calle==='Calle de entrada';let a,b;if(sel.n===2){a=[p[0],p[1]];b=[p[7],p[0]]}else if(h){const izq=sel.c[0]<0;a=izq?[p[1],p[2]]:[p[0],p[p.length-1]];b=[p[0],p[1]]}else if(q){a=[p[0],p[1]];b=[p[1],p[2]]}else{a=[p[2],p[3]];b=[p[1],p[2]]}[[medA,a],[medB,b]].forEach(([m,[i,j]])=>{const[x,y,z]=enPantalla((i[0]+j[0])/2,(i[1]+j[1])/2);m.hidden=!z;m.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`})}}
 if(vista==='ubicacion')[...$('#pines').children].forEach((d,i)=>{let[x,y]=enPantalla(PINES[i][0],PINES[i][1]);d.style.transform=`translate(${x}px,${y-22}px) translate(${i===0?(angosta()?'-30%':'-90%'):i===1?'-10%':angosta()?'-75%':'-50%'},${i===1?'60px':'-100%'})`})}
medir();ubicar();R.compile(escena,cam);R.render(escena,cam);R.setAnimationLoop(cuadro);
function llegar(){if(vista!=='intro')return;ir('loteo',{ms:1});V=heroe();vuelo=null;quieto=true;sucio=true}
$('#saltar').onclick=llegar;lienzo.addEventListener('webglcontextlost',e=>{e.preventDefault();location.reload()});
$('#carga').style.opacity=0;setTimeout(()=>$('#carga').remove(),950);
globalThis.loteo={abrir,ir,estado:()=>({vista,V,quieto,op})};
if(calma)llegar();else setTimeout(()=>{if(vista==='intro'){const h=heroe();volar({...h,intro:1},7600,llegar)}},700);

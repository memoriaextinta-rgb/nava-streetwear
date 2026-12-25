'use strict';
{
const $=i=>document.getElementById(i), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- datos (de muestra) ---------- */
const NAMES={3:'El Cedro',4:'La Duna',5:'El Dátil',6:'La Arcilla',7:'El Oasis',8:'La Brasa',9:'El Farol',10:'La Vela',11:'El Mirador',13:'La Marea',14:'El Alba',15:'La Brisa',16:'El Halcón',17:'La Perla',18:'La Aurora',19:'El Cénit',20:'La Corona'};
const SOLD=[4,7,10,15,18], HOLD=[6,14];
const ST=n=>SOLD.includes(n)?['Vendida','#e2725b']:HOLD.includes(n)?['Reservada','#e8bd55']:['Disponible','#7fc48d'];
const z=n=>9.4+(n-3)*3.8, zone=n=>n>=18?'pent':'res';
const label=n=>n>=18?'PH '+n:n+'B';
const FLOORS=Object.keys(NAMES).map(Number);
const ROOMS={
 res:[['sala','Sala','Sofá circular con fogón y piano de cola',[16.35,4.1,.7],100],['dormitorio','Dormitorio principal','Cabecero de ónice retroiluminado',[9.65,4.3,.9],34],['cocina','Cocina','Isla de mármol verde y comedor',[4.6,15,1],-45],['segundo','Segundo dormitorio','Vista al parque y baño propio',[2.2,3.2,.7],-58],['bano','Baño principal','Bañera exenta y doble lavabo',[11.6,9,.6],26]],
 pent:[['salon','Gran salón','Lámpara de cristal sobre el sofá circular',[14.4,4.1,.7],112],['spa','Spa','Jacuzzi con vista a la ciudad',[16.7,14.9,.8],38],['comedor','Comedor','Mesa para ocho junto al ventanal',[3.6,3.6,.9],-66],['dormitorio','Dormitorio','Nogal, ónice y chimenea de luz',[9.2,16,.9],45],['bar','Bar','Barra de ónice y vinoteca',[2.9,8.3,1.1],-24]]};
const ARR=[['fuente','La fuente','Plaza circular de bienvenida',[10,-27,2],15],['acceso','El acceso','Vestíbulo de doble altura',[10,-6,3],0],['cochera','La cochera','Entrada privada en auto',[31,2,3],0]];
/* ---------- cámaras: mismas cifras que blender/cams.py ---------- */
const wide=()=>innerWidth/innerHeight>.95;
const HERO=a=>{const r=(a-90)*Math.PI/180;return{loc:[2.5+142*Math.cos(r),9+142*Math.sin(r),35],to:[2.5,9,35],lens:28.5}};
const PLAN={l:{loc:[8.5,-12.5,29.5],to:[8.5,7.9,0],lens:41},p:{loc:[8.6,-10,52],to:[8.6,8,0],lens:36.5}};
const ARC={l:{loc:[27,-66,3.4],to:[6,0,17],lens:23},p:{loc:[27,-66,3.4],to:[6,0,24],lens:26}};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
function proj(c,p,asp){const f=nrm(sub(c.to,c.loc)),r=nrm(cross(f,[0,0,1])),u=cross(r,f),d=sub(p,c.loc),k=c.lens/36/dot(d,f),w=Math.max(1,asp)/asp,h=Math.max(1,asp);return[.5+dot(d,r)*k*(asp>1?1:1/asp),.5-dot(d,u)*k*(asp>1?asp:1)]}
/* ---------- estado ---------- */
let view='torre',floor=11,ang=0,sel=null,asp=1.6,night=0,busy=false;
const cam={x:0,y:0,s:1}, world=$('world'), stage=$('stage');
const src=(n,k)=>`img/${n}${k}.webp`;
const has={spin:0,panos:{}};
function names(){const o=wide()?'l':'p';return view==='torre'?['hero_',1.6]:view==='llegada'?['arr_'+o,o==='l'?1.6:.5]:['plan_'+(view==='penthouse'||floor>=18?'pent':'res')+'_'+o,o==='l'?1.6:.5]}
const ready=s=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=s});
let shown='',token=0;
/* prolonga el cielo por encima de la imagen: refleja solo la franja superior, sin la torre */
function sky(g,im,w,h,q=.028){g.save();g.translate(0,h);g.scale(1,-1);g.drawImage(im,0,0,im.width,im.height*q,0,0,w,h);g.restore()}
function strip(c,im){sky(c.getContext('2d'),im,c.width,c.height)}
async function show(){const [n,a]=names();if(n===shown)return;const t=++token;const im0=await ready(src(n,0));if(t!==token)return;shown=n;asp=a;$('day').src=src(n,0);$('mday').hidden=n!=='hero_';$('mnight').hidden=true;if(n==='hero_')strip($('mday'),im0);$('night').removeAttribute('src');ready(src(n,1)).then(im=>{if(shown===n){$('night').src=src(n,1);if(n==='hero_'){strip($('mnight'),im);$('mnight').hidden=false}}}).catch(()=>{});fit()}
const off=()=>view==='torre'&&shown==='hero_'?Math.min(box().h*.125,wide()?54:86):0;
function limit(){const W=innerWidth,H=innerHeight,b=box();const sw=b.w*cam.s,sh=b.h*cam.s;cam.x=Math.min(0,Math.max(W-sw,cam.x));cam.y=Math.min(off()*cam.s,Math.max(H-sh,cam.y))}
function box(){const W=innerWidth,H=innerHeight,w=Math.max(W,H*asp);return{w,h:w/asp}}
function place(){limit();world.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;$('pins').style.setProperty('--k',1/cam.s)}
function fit(){const b=box();world.style.width=b.w+'px';world.style.height=b.h+'px';cam.s=1;cam.x=(innerWidth-b.w)/2;cam.y=off()||(innerHeight-b.h)/2;place();draw()}
/* ---------- giro de la torre ---------- */
/* 96 fotos reales alrededor de la torre. Entre foto y foto, cada píxel se proyecta sobre el volumen del edificio y se mezcla
   con su vecina: el ángulo es continuo y, al detenerse, queda exactamente una foto. */
const K=96,STEP=360/K,MID=true,REST=MID?STEP:STEP*2,mod=(a,b)=>((a%b)+b)%b,SP=[{im:{},tx:{},q:{}},{im:{},tx:{},q:{}}];
const url=(k,j)=>`img/${j%2?'spinm':'spin'}${k}_${String(j>>1).padStart(2,'0')}.webp`;
const sc=$('spin');let sg=null,su={},s2=null;
const VS='attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;varying vec2 v;uniform float t,a,b,w,n;uniform sampler2D A,B,C,D;
const float K=.7916667,H=35.;
vec3 eye(float g){return vec3(2.5+142.*sin(g),9.-142.*cos(g),H);}
vec3 fw(float g){return vec3(-sin(g),cos(g),0.);}
vec3 rt(float g){return vec3(cos(g),sin(g),0.);}
float bx(vec3 o,vec3 d,vec2 c,vec2 h,float top){vec3 m=1./d,q=(o-vec3(c,top*.5-1.))*m,k=abs(m)*vec3(h,top*.5+1.),e=-q-k,f=-q+k;float x=max(max(e.x,e.y),e.z),y=min(min(f.x,f.y),f.z);return x>y||y<0.?1e9:x;}
float cy(vec3 o,vec3 d,vec2 c,float r,float top){vec2 e=o.xy-c;float q=dot(d.xy,d.xy),l=dot(e,d.xy),s=l*l-q*(dot(e,e)-r*r);if(s<0.)return 1e9;s=sqrt(s);float x=(-l-s)/q,y=(-l+s)/q,z=(top-o.z)/d.z;if(d.z<0.)x=max(x,z);else y=min(y,z);return x>y||y<0.?1e9:x;}
float rb(vec3 o,vec3 d,vec2 c,vec2 h,float r,float top){if(bx(o,d,c,h,top)>1e8)return 1e9;vec2 e=h-r;float m=min(bx(o,d,c,vec2(e.x,h.y),top),bx(o,d,c,vec2(h.x,e.y),top));
 m=min(m,min(cy(o,d,c+e,r,top),cy(o,d,c-e,r,top)));return min(m,min(cy(o,d,c+vec2(e.x,-e.y),r,top),cy(o,d,c+vec2(-e.x,e.y),r,top)));}
float solid(vec3 o,vec3 d,float g){if(d.x==0.)d.x=1e-5;if(d.y==0.)d.y=1e-5;if(abs(d.z)<1e-5)d.z=-1e-5;
 float m=min(rb(o,d,vec2(10.,9.),vec2(11.5,10.5)+g,4.7+g,81.5+g),rb(o,d,vec2(-10.2,9.),vec2(6.5,9.3)+g,4.3+g,70.2+g*2.));
 m=min(m,bx(o,d,vec2(-2.5,9.),vec2(2.7,6.3)+g,80.8+g));m=min(m,bx(o,d,vec2(-10.2,10.5),vec2(3.25,3.5)+g,73.7+g));
 m=min(m,rb(o,d,vec2(-39.5,12.),vec2(22.6,9.6),4.6,8.95));m=min(m,rb(o,d,vec2(55.5,12.),vec2(14.6,9.6),4.6,8.95));
 return min(m,rb(o,d,vec2(31.,11.),vec2(10.2,8.5),3.,8.95));}
vec3 hit(vec3 o,vec3 d){float s=solid(o,d,0.),e=d.z/length(d.xy),R=mix(2800.,90000.,smoothstep(.15,.24,e));
 float q=dot(d.xy,d.xy),l=dot(o.xy,d.xy),f=(-l+sqrt(l*l-q*(dot(o.xy,o.xy)-R*R)))/q;
 if(d.z<-1e-4){float g=(.3-H)/d.z;vec2 c=abs(o.xy+d.xy*g-vec2(3.,-15.))-vec2(79.,40.);g=(mix(.3,4.,smoothstep(0.,14.,max(c.x,c.y)))-H)/d.z;f=min(f,g);}
 return o+d*min(s,f);}
vec2 pr(vec3 p,float g){vec3 d=p-eye(g);float z=max(dot(d,fw(g)),1.);return vec2(.5+dot(d,rt(g))*K/z,.5-d.z*K*1.6/z);}
float see(vec3 p,float g){vec3 o=eye(g),d=p-o;float s=solid(o,d,.45);return smoothstep(-4.,-2.,(s-1.)*length(d));}
float ins(vec2 q){vec2 e=min(q,1.-q);return smoothstep(-.002,.02,min(e.x,e.y+.004));}
void main(){vec2 q=vec2(v.x,(v.y*790.-90.)/700.);if(q.y<0.)q.y*=-.1089;
 if(w==0.){gl_FragColor=vec4(mix(texture2D(A,q),texture2D(C,q),n).rgb,1.);return;}
 vec3 d=fw(t)+rt(t)*(q.x-.5)/K+vec3(0.,0.,(.5-q.y)/(K*1.6)),p=hit(eye(t),d);
 vec2 x=pr(p,a),y=pr(p,b);float ia=(1.-w)*ins(x)+1e-5,ib=w*ins(y)+1e-5,va=ia*(see(p,a)+1e-3),vb=ib*(see(p,b)+1e-3),k=vb/(va+vb);
 gl_FragColor=vec4(mix(mix(texture2D(A,x),texture2D(B,y),k),mix(texture2D(C,x),texture2D(D,y),k),n).rgb,1.);}`;
function initSpin(){sg=sc.getContext('webgl',{alpha:false,antialias:false});if(!sg){s2=sc.getContext('2d');return}const g=sg,sh=(t,c)=>{const o=g.createShader(t);g.shaderSource(o,c);g.compileShader(o);return o},p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(p);g.useProgram(p);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const l=g.getAttribLocation(p,'p');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0);for(const k of'tabwnABCD')su[k]=g.getUniformLocation(p,k);['A','B','C','D'].forEach((k,i)=>g.uniform1i(su[k],i));g.viewport(0,0,sc.width,sc.height);for(const s of SP){s.tx={};s.q={}}}
sc.addEventListener('webglcontextlost',e=>e.preventDefault());sc.addEventListener('webglcontextrestored',()=>{initSpin();if(ang)kick()});
/* primero 24 vistas repartidas, luego se completan los huecos; siempre antes las más cercanas al ángulo actual */
function loadSpin(k){const S=SP[k];if(S.on)return;S.on=1;const left=[...Array(K).keys()].filter(j=>MID||j%2===0),lv=j=>j%4===0?0:j%2===0?1:2;let ok=0;
 const next=()=>{if(!left.length)return;const c=ang/STEP,d=j=>{const x=mod(j-c,K);return Math.min(x,K-x)};left.sort((a,b)=>lv(b)-lv(a)||d(b)-d(a));const j=left.pop(),im=new Image;
  im.onload=()=>{S.im[j]=im;if(++ok===24&&!k){has.spin=1;ui()}if(view==='torre'){if(ang)kick();else if(sg&&!k)want(0,0)}next()};im.onerror=next;im.src=url(k,j)};for(let i=0;i<4;i++)next()}
/* solo las vistas cercanas viven en la memoria gráfica */
function want(k,dir){const S=SP[k],c=Math.floor(ang/STEP),L=[0,1,dir<0?-1:2,dir<0?-2:3,dir<0?-3:4,dir<0?2:-1];for(const o of L){let j=mod(c+o,K),s=o>0?1:-1;for(let i=0;i<4&&!S.im[j];i++)j=mod(j+s,K);if(S.im[j]&&!S.tx[j]&&!S.q[j]&&Object.keys(S.q).length<2){S.q[j]=1;const put=b=>{if(!sg||!S.q[j])return;const g=sg,t=g.createTexture();g.activeTexture(g.TEXTURE4);g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,b);for(const[a,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,a,v);S.tx[j]=t;delete S.q[j];if(!ang&&!S.w){S.w=1;g.uniform1f(su.w,.5);g.drawArrays(g.TRIANGLES,0,3)}if(b.close)b.close();
   const c=ang/STEP,d=i=>{const x=mod(i-c,K);return Math.min(x,K-x)},ks=Object.keys(S.tx).map(Number);if(ks.length>14){const f=ks.sort((a,b)=>d(b)-d(a))[0];g.deleteTexture(S.tx[f]);delete S.tx[f]}kick()};
   self.createImageBitmap?createImageBitmap(S.im[j]).then(put,()=>put(S.im[j])):put(S.im[j])}}}
function pair(S){const c=ang/STEP,ks=Object.keys(S.tx).map(Number);if(!ks.length)return null;let a=ks[0],b=a,da=1e9,db=1e9;for(const j of ks){const x=mod(c-j+1e-6,K),y=mod(j-c-1e-6,K);if(x<da){da=x;a=j}if(y<db){db=y;b=j}}return{a,b,da,db}}
/* pinta el ángulo actual; false si aún no hay ninguna vista cargada */
function spin(){ang=mod(ang,360);if(ang<.02||ang>359.98){ang=0;sc.classList.remove('on');return true}
 if(s2){const f=SP[0].im[Math.round(ang/STEP)%K];if(!f)return false;s2.globalAlpha=1;s2.drawImage(f,0,90,1120,700);sky(s2,f,1120,90,.014);sc.classList.add('on');return true}
 if(night>0)loadSpin(1);want(0,vel);if(night>0)want(1,vel);const p=pair(SP[0]);if(!p||Math.min(p.da,p.db)>8)return false;
 const g=sg,q=pair(SP[1]),R=Math.PI/180*STEP,bind=(i,t)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t)};
 let{a,b,da,db}=p,nn=0;if(night>0&&q&&SP[1].tx[a]&&SP[1].tx[b])nn=night;else if(night>0&&q){const A=Object.keys(SP[1].tx).map(Number).filter(j=>SP[0].tx[j]);if(A.length){const c=ang/STEP;a=A.reduce((m,j)=>mod(c-j+1e-6,K)<mod(c-m+1e-6,K)?j:m);b=A.reduce((m,j)=>mod(j-c-1e-6,K)<mod(m-c-1e-6,K)?j:m);da=mod(c-a+1e-6,K);db=mod(b-c-1e-6,K);if(Math.min(da,db)<8)nn=night;else({a,b,da,db}=p)}}
 if(da>K/2)a=b,da=-db;if(db>K/2)b=a,db=-da;const T=ang*R/STEP,sum=da+db;let w=sum>1e-4?da/sum:0;w=w<.002?0:w>.998?1:w;if(w===1){a=b;da=-db;w=0}w=w*w*(3-2*w);
 bind(0,SP[0].tx[a]);bind(1,SP[0].tx[b]);bind(2,SP[nn?1:0].tx[a]);bind(3,SP[nn?1:0].tx[b]);g.uniform1f(su.t,T);g.uniform1f(su.a,T-da*R);g.uniform1f(su.b,T+db*R);g.uniform1f(su.w,w);g.uniform1f(su.n,nn);g.drawArrays(g.TRIANGLES,0,3);sc.classList.add('on');return true}
/* movimiento: el ángulo persigue al dedo, conserva la inercia y termina suavemente en la foto más cercana */
let goal=0,vel=0,mraf=0,mt=0,still=true;
function kick(){if(!mraf){mt=0;mraf=requestAnimationFrame(tick)}}
function tick(now){mraf=0;if(view!=='torre'||busy)return;const dt=mt?Math.min(50,now-mt):16;mt=now;const held=P.size>0;
 if(!held){if(Math.abs(vel)>4&&!calm){const q=Math.exp(-dt/420);goal+=vel*.42*(1-q);vel*=q}else{vel=0;goal+=(Math.round(goal/REST)*REST-goal)*(1-Math.exp(-dt/160))}}
 const gap=goal-turnA;turnA+=gap*(1-Math.exp(-dt/55));const rest=!held&&!vel&&Math.abs(Math.round(turnA/REST)*REST-turnA)<.03;if(rest){turnA=goal=mod(Math.round(turnA/REST)*REST,360)}
 const keep=ang;ang=turnA;if(!spin())ang=keep;if(rest){if(!still){still=true;draw();$('floors').style.visibility=''}return}
 mraf=requestAnimationFrame(tick)}
let turnA=0;function turn(d){pickUnit(null);if(still){still=false;turnA=goal=ang;$('floors').style.visibility='hidden'}loadSpin(0);goal+=d;kick()}
function stopSpin(){cancelAnimationFrame(mraf);mraf=0;vel=goal=turnA=ang=0;still=true;$('floors').style.visibility='';sc.classList.remove('on')}
initSpin();
/* ---------- selección de piso ---------- */
function rr(cx,cy,w,d,r){const p=[];[[1,-1,-90],[1,1,0],[-1,1,90],[-1,-1,180]].forEach(([sx,sy,a0])=>{for(let i=0;i<=5;i++){const a=(a0+18*i)*Math.PI/180;p.push([cx+sx*(w/2-r)+r*Math.cos(a),cy+sy*(d/2-r)+r*Math.sin(a)])}});return p}
const LB=rr(10,9,22.8,20.8,4.6),LA=rr(-10.2,9,12.8,18.4,4.3);
const UNITS=[];for(let n=3;n<=20;n++)UNITS.push({id:'B'+n,n,o:LB,c:[10,9],garden:n===12});for(let n=3;n<=18;n++)UNITS.push({id:'A'+n,n,o:LA,c:[-10.2,9],a:1,garden:n===8});
function hull(p){p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const c=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),h=q=>{const r=[];for(const v of q){while(r.length>1&&c(r[r.length-2],r[r.length-1],v)<=0)r.pop();r.push(v)}r.pop();return r};return h(p).concat(h([...p].reverse()))}
function draw(){const sv=$('floors'),pins=$('pins');sv.style.display=view==='torre'?'':'none';
 if(view==='torre'){pins.innerHTML='';const c=HERO(ang),dist=u=>Math.hypot(u.c[0]-c.loc[0],u.c[1]-c.loc[1]);
  sv.innerHTML=[...UNITS].sort((a,b)=>dist(b)-dist(a)).map(u=>{const pts=[];for(const p of u.o)for(const h of[-.35,3.1])pts.push(proj(c,[...p,z(u.n)+h],1.6));return`<path data-u="${u.id}" class="${sel===u.id?'on':''}" d="M${hull(pts).map(q=>(q[0]*1600).toFixed(1)+' '+(q[1]*1000).toFixed(1)).join('L')}Z"/>`}).join('')}
 else{const o=wide()?'l':'p',L=view==='llegada'?ARR:ROOMS[view==='penthouse'||floor>=18?'pent':'res'],c=(view==='llegada'?ARC:PLAN)[o];
  pins.innerHTML=L.map((r,i)=>{const q=proj(c,r[3],asp);return`<button class="pin" type="button" data-r="${i}" style="left:${q[0]*100}%;top:${q[1]*100}%" aria-label="${r[1]}"><i>${i+1}</i><span>${r[1]}</span></button>`}).join('')}}
function pickUnit(id){if(sel===id)return;sel=id;document.querySelectorAll('#floors path').forEach(p=>p.classList.toggle('on',p.dataset.u===id));const c=$('card');if(!id){c.classList.remove('on');return}
 const u=UNITS.find(q=>q.id===id),h=Math.round(z(u.n));
 if(u.garden)c.innerHTML=`<h2>Jardín suspendido</h2><p>Terraza abierta de uso común<br>${h} m de altura</p>`;
 else if(u.a)c.innerHTML=`<h2><b>${u.n}A</b></h2><p>Residencia compacta · 160 m²<br>${h} m de altura · vista oeste<br>El recorrido interior está en las residencias B.</p>`;
 else{const s=ST(u.n);c.innerHTML=`<h2><b>${label(u.n)}</b>${NAMES[u.n]}</h2><p>${u.n>=18?'Penthouse':'Residencia'} · 350 m² + balcón<br>${h} m de altura · parque y ciudad</p><p class="st" style="--c:${s[1]}">${s[0]}</p><button class="cta" type="button" data-enter="${u.n}">Entrar al piso</button>`}
 const p=document.querySelector(`#floors path[data-u="${id}"]`).getBoundingClientRect(),W=innerWidth;c.style.left=(p.right+300<W?p.right+30:Math.max(16,p.left-300))+'px';c.style.top=Math.min(innerHeight-330,Math.max(90,p.top-60))+'px';c.classList.add('on')}
/* ---------- navegación ---------- */
const wait=t=>new Promise(r=>setTimeout(r,calm?0:t));
let pend=null;async function go(v,n,px){if(busy){pend=[v,n,px];return}busy=true;const h0=location.hash;pickUnit(null);list(false);const b=box(),o=px||[innerWidth/2,innerHeight*.45];
 if(!calm){world.classList.add('go');const k=px?2.6:1.35;world.style.transform=`translate(${o[0]-(o[0]-cam.x)*k}px,${o[1]-(o[1]-cam.y)*k}px) scale(${cam.s*k})`;world.style.filter='blur(16px) brightness(.55)'}
 view=v;if(n)floor=n;ui();const nm=names()[0];const pre=ready(src(nm,0)).catch(()=>{});await wait(720);await pre;stopSpin();await show();world.classList.remove('go');fit();
 if(!calm){const W=innerWidth/2,H=innerHeight/2;world.style.transform=`translate(${W-(W-cam.x)*1.22}px,${H-(H-cam.y)*1.22}px) scale(1.22)`;world.getBoundingClientRect();world.classList.add('in');world.style.filter='';place();await wait(850);world.classList.remove('in')}
 busy=false;const h=v==='torre'?'torre':v==='llegada'?'llegada':'piso-'+floor;if(location.hash===h0&&h0.slice(1)!==h)history.replaceState(null,'','#'+h);if(pend){const q=pend;pend=null;go(...q)}}
function ui(){document.body.classList.toggle('arr',view==='llegada');document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.go===(view==='piso'?(floor>=18?'penthouse':'torre'):view)));
 const pl=view==='piso'||view==='penthouse';$('sub').textContent=view==='torre'?'20 pisos frente al parque':view==='llegada'?'Plaza de llegada':`${label(floor)}, ${NAMES[floor]}`;
 $('picker').hidden=view==='torre';$('pickv').textContent=view==='llegada'?'Llegada':label(floor);$('cards').hidden=view!=='llegada';
 $('hint').textContent=view==='torre'?(has.spin?'Arrastra para girar la torre. ':'')+'Toca un piso para conocerlo.':pl?(floor>=18?'Planta del penthouse. ':'Planta tipo de las residencias B. ')+'Toca un número para entrar.':'';
 $('list').innerHTML=[...FLOORS].reverse().map(n=>`<button type="button" data-enter="${n}" ${pl&&n===floor?'aria-current="true"':''}><b>${label(n)}</b><span>${NAMES[n]}</span><i style="--c:${ST(n)[1]}"></i></button>`).join('')+`<button type="button" data-go="llegada"><b>PB</b><span>Llegada</span></button>`}
function list(o){$('list').hidden=!o;$('pick').setAttribute('aria-expanded',o)}
function hour(){night=$('hour').value/100;$('night').style.opacity=$('mnight').style.opacity=night;const m=17*60+40+night*230;$('clock').textContent=`${Math.floor(m/60)}:${String(Math.floor(m%60)).padStart(2,'0')}`;if(view==='torre'&&ang)kick();dirty=true}
/* ---------- gestos ---------- */
const P=new Map;let moved=0,pinch=0,mv=[];
stage.addEventListener('pointerdown',e=>{if(busy)return;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1)moved=0;vel=0;mv=[];if(P.size===2){const[a,b]=[...P.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}stage.classList.add('drag')});
addEventListener('pointermove',e=>{if(!P.has(e.pointerId)){if(e.pointerType==='mouse'&&view==='torre'&&!busy&&e.target.closest){const p=e.target.closest('#floors path');if(p)pickUnit(p.dataset.u)}return}
 const o=P.get(e.pointerId),dx=e.clientX-o[0],dy=e.clientY-o[1];P.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);if(moved<7&&P.size<2)return;
 if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoom(d/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch=d;return}
 if(view==='torre'&&cam.s<1.05){mv.push([e.timeStamp,dx]);if(mv.length>12)mv.shift();turn(-dx*DEG())}else{cam.x+=dx;cam.y+=dy;place()}});
const DEG=()=>Math.min(.32,150/innerWidth);
const up=e=>{if(!P.delete(e.pointerId))return;if(!P.size){stage.classList.remove('drag');if(moved<7&&e.type==='pointerup'){const t=document.elementFromPoint(e.clientX,e.clientY),p=t&&t.closest('#floors path');if(p){if(sel===p.dataset.u&&e.pointerType==='mouse')enter(+p.dataset.u.slice(1),p.dataset.u);else pickUnit(p.dataset.u)}else if(view==='torre'&&t&&!t.closest('#card'))pickUnit(null)}else if(view==='torre'){const r=mv.filter(m=>e.timeStamp-m[0]<90);vel=r.length>1?Math.max(-260,Math.min(260,-r.reduce((a,m)=>a+m[1],0)*DEG()*1000/Math.max(24,e.timeStamp-r[0][0]))):0;if(Math.abs(vel)>4){const v=vel;vel=(Math.round((goal+v*.42)/REST)*REST-goal)/.42;if(vel*v<0)vel=0}kick()}}};
addEventListener('pointerup',up);addEventListener('pointercancel',up);
function zoom(k,x,y){const s=Math.min(3.2,Math.max(1,cam.s*k));k=s/cam.s;cam.x=x-(x-cam.x)*k;cam.y=y-(y-cam.y)*k;cam.s=s;place()}
stage.addEventListener('wheel',e=>{e.preventDefault();if(!busy)zoom(Math.exp(-e.deltaY*.0016),e.clientX,e.clientY)},{passive:false});
function enter(n,id){const u=UNITS.find(q=>q.id===(id||'B'+n));if(!u||u.a||u.garden)return;const p=view==='torre'&&document.querySelector(`#floors path[data-u="B${n}"]`);const r=p&&p.getBoundingClientRect();go(n>=18?'penthouse':'piso',n,r&&[r.x+r.width/2,r.y+r.height/2])}
document.addEventListener('click',e=>{const q=s=>e.target.closest(s);let t;if(t=q('[data-enter]')){list(false);enter(+t.dataset.enter)}else if(t=q('[data-go]')){const v=t.dataset.go;if(v==='penthouse')go(v,20);else go(v)}else if(q('#home'))go('torre');else if(q('#pick'))list($('list').hidden);else if(t=q('[data-r]'))room(+t.dataset.r);else if(q('#book,[data-book]'))form();else if(!q('#picker'))list(false)});
addEventListener('keydown',e=>{if($('room').open){const d={ArrowLeft:-6,ArrowRight:6}[e.key];if(d&&e.target===$('pano')){if(auto)seat();sy+=d*2;auto=false}return}if($('form').open||/INPUT|SELECT/.test(e.target.tagName))return;if(e.key==='Escape'&&view!=='torre')go('torre');if(view==='torre'){if(e.key==='ArrowLeft')turn(-15);if(e.key==='ArrowRight')turn(15);const i=FLOORS.indexOf(sel?+sel.slice(1):10);if(e.key==='ArrowUp')pickUnit('B'+FLOORS[Math.min(FLOORS.length-1,i+1)]);if(e.key==='ArrowDown')pickUnit('B'+FLOORS[Math.max(0,i-1)]);if(e.key==='Enter'&&sel&&e.target===document.body)enter(+sel.slice(1),sel)}});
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
async function room(i){const set=view==='llegada'?ARR:ROOMS[floor>=18?'pent':'res'],key=view==='llegada'?'ext':floor>=18?'pent':'res',r=set[ri=(i+set.length)%set.length],t=++rtok;$('rname').textContent=r[1];$('rtext').textContent=r[2];$('rfloor').textContent=view==='llegada'?'Planta baja':`${label(floor)}, ${NAMES[floor]}`;yaw=r[4];pitch=-4;seat();auto=true;if(!$('room').open)$('room').showModal();cv.style.opacity=.25;
 if(!gl){$('rtext').textContent='Este navegador no puede mostrar vistas de 360°.';return}
 try{const im=await ready(`img/pano_${key}_${r[0]}0.webp`);if(t!==rtok)return;nightOk=false;upload(0,im);upload(1,im);cv.style.opacity=1;ready(`img/pano_${key}_${r[0]}1.webp`).then(n=>{if(t===rtok){upload(1,n);nightOk=true}}).catch(()=>{});if(!raf)paint()}catch{if(t===rtok)$('rtext').textContent='No se pudo cargar esta vista. Inténtalo de nuevo.'}}
const panP=new Map;{const Q=panP;let pd=0,mp=[];cv.addEventListener('pointerdown',e=>{Q.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);auto=false;sy=yaw;sp=pitch;vy=vp=0;mp=[];if(Q.size===2){const[a,b]=[...Q.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1])}});
cv.addEventListener('pointermove',e=>{const o=Q.get(e.pointerId);if(!o)return;const k=fov/cv.clientHeight,dx=e.clientX-o[0],dy=e.clientY-o[1];Q.set(e.pointerId,[e.clientX,e.clientY]);if(Q.size===2){const[a,b]=[...Q.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);fov=Math.min(90,Math.max(38,fov*pd/d));pd=d}else{sy-=dx*k;sp=Math.min(70,Math.max(-70,sp+dy*k));mp.push([e.timeStamp,-dx*k,dy*k]);if(mp.length>12)mp.shift()}dirty=true});for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{Q.delete(e.pointerId);if(Q.size)return;const m=mp.filter(q=>e.timeStamp-q[0]<90);if(m.length>1){const T=1000/Math.max(24,e.timeStamp-m[0][0]),z=v=>Math.max(-240,Math.min(240,v));vy=z(m.reduce((a,q)=>a+q[1],0)*T);vp=z(m.reduce((a,q)=>a+q[2],0)*T)}});cv.addEventListener('wheel',e=>{e.preventDefault();fov=Math.min(90,Math.max(38,fov*Math.exp(e.deltaY*.001)));dirty=true},{passive:false})}
$('close').onclick=()=>$('room').close();$('prev').onclick=()=>room(ri-1);$('next').onclick=()=>room(ri+1);
/* ---------- visita ---------- */
$('f-piso').innerHTML=FLOORS.filter(n=>ST(n)[0]!=='Vendida').map(n=>`<option value="${n}">${label(n)}, ${NAMES[n]}</option>`).join('');
{const d=new Date;d.setDate(d.getDate()+3);const s=x=>String(x).padStart(2,'0');$('f-dia').value=`${d.getFullYear()}-${s(d.getMonth()+1)}-${s(d.getDate())}`}
function form(){if([...$('f-piso').options].some(o=>+o.value===floor)&&view!=='torre')$('f-piso').value=floor;$('msg').textContent='';$('form').showModal()}
$('fclose').onclick=()=>$('form').close();
$('form').querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const[y,m,d]=$('f-dia').value.split('-').map(Number),n=+$('f-piso').value,t=`Hola, soy ${$('f-nombre').value.trim()}. Quiero visitar la residencia ${label(n)}, ${NAMES[n]}, de Torre Ámbar el ${new Date(y,m-1,d).toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long'})} a las ${$('f-hora').value}.`;try{await navigator.clipboard.writeText(t);$('msg').textContent='Mensaje copiado:\n'+t}catch{$('msg').textContent='Copia este mensaje:\n'+t}});
/* ---------- arranque ---------- */
$('cards').innerHTML=ARR.map((r,i)=>`<button type="button" data-r="${i}"><img src="img/thumb_${r[0]}.webp" alt=""><span><b>${r[1]}</b><span>${r[2]}</span></span></button>`).join('');
$('hour').addEventListener('input',hour);let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(async()=>{pickUnit(null);await show();fit();dirty=true},120)});
function route(first){const h=location.hash.slice(1),m=/^piso-(\d+)$/.exec(h);let v='torre',n=0;if(m&&NAMES[m[1]]){n=+m[1];v=n>=18?'penthouse':'piso'}else if(h==='llegada')v=h;if(first){view=v;if(n)floor=n}else if(v!==view||n&&n!==floor)go(v,n)}
addEventListener('hashchange',function f(){busy?setTimeout(f,200):route(false)});
route(true);ui();hour();show().then(()=>{$('load').classList.add('off');setTimeout(()=>{loadSpin(0)},1200)}).catch(()=>$('load').textContent='No se pudieron cargar las imágenes. Recarga la página.');
}

// ScanLivre: carro 3D do dash. Desenho proprio, feito por conta, sem modelo de montadora.
// Eixos: x para a frente, y para cima, z para o lado. Medidas em metros.
import * as T from './three.module.min.js';

const FORMAS={
 hatch:{frente:1.98,tras:-1.93,base:.2,rodas:[1.24,-1.24],r:.325,teto:[.42,-1.42],cola:[1.06,-1.86],vidro:[.9,-1.38],porta:[.72,-.2,-1.0],plastico:0,
  cintura:[[-1.93,.97],[-1.2,.97],[0,.93],[1,.89],[1.6,.835],[1.98,.75]],
  topo:[[-1.93,.99],[-1.86,1.06],[-1.45,1.4],[-.9,1.47],[-.15,1.49],[.38,1.41],[1.05,.935],[1.6,.865],[1.98,.77]],
  largo:[[-1.93,.77],[-1.6,.86],[-1,.89],[1,.89],[1.5,.86],[1.98,.75]]},
 suv:{frente:2.08,tras:-2.03,base:.27,rodas:[1.3,-1.3],r:.37,teto:[.45,-1.6],cola:[1.1,-1.97],vidro:[.94,-1.58],porta:[.74,-.2,-1.04],plastico:1,
  cintura:[[-2.03,1.08],[-1.2,1.07],[0,1.04],[1,1.01],[1.7,.975],[2.08,.89]],
  topo:[[-2.03,1.1],[-1.97,1.18],[-1.62,1.53],[-1,1.63],[-.1,1.65],[.42,1.56],[1.1,1.05],[1.7,.995],[2.08,.91]],
  largo:[[-2.03,.81],[-1.7,.89],[-1,.92],[1,.92],[1.6,.9],[2.08,.8]]},
 seda:{frente:2.15,tras:-2.2,base:.19,rodas:[1.34,-1.3],r:.33,teto:[.45,-.85],cola:[1.1,-1.62],vidro:[.94,-1.28],porta:[.74,-.2,-1.0],plastico:0,
  cintura:[[-2.2,.96],[-1.2,.95],[0,.92],[1,.88],[1.75,.81],[2.15,.73]],
  topo:[[-2.2,.98],[-1.62,1.03],[-.9,1.38],[-.3,1.46],[.1,1.46],[.45,1.37],[1.1,.92],[1.75,.835],[2.15,.75]],
  largo:[[-2.2,.77],[-1.8,.86],[-1,.9],[1,.9],[1.6,.87],[2.15,.75]]}};

// curva suave que passa pelos pontos sem ondular
function curva(p){const n=p.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((p[i+1][1]-p[i][1])/(p[i+1][0]-p[i][0]));
 m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);
 return x=>{if(x<=p[0][0])return p[0][1];if(x>=p[n-1][0])return p[n-1][1];let i=0;while(x>p[i+1][0])i++;const h=p[i+1][0]-p[i][0],t=(x-p[i][0])/h,a=t*t,b=a*t;
  return(2*b-3*a+1)*p[i][1]+(b-2*a+t)*h*m[i]+(3*a-2*b)*p[i+1][1]+(b-a)*h*m[i+1]}}
const mix=(a,b,t)=>a+(b-a)*t,suave=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};

function carroceria(F){
 const cin=curva(F.cintura),top=curva(F.topo),lar=curva(F.largo),NT=66,NX=150,pos=[],tt=[],idx=[],aneis=[];
 const secao=x=>{const w=lar(x),yb=F.base+.1*suave(F.frente-.5,F.frente,x)+.12*suave(F.tras+.5,F.tras,x),yd=cin(x),yr=Math.max(top(x),yd+.012),H=yr-yd,g=suave(.03,.32,H);
  const c=[[0,yb],[.75*w,yb],[.965*w,yb+.02],[.985*w,yb+.2],[w+.012,mix(yb,yd,.62)],[w+.004,yd-.1],[.962*w,yd-.012],[mix(.86,.89,g)*w,yd+.14*H],[mix(.76,.82,g)*w,yd+.56*H],[mix(.6,.7,g)*w,yd+.95*H],[.36*w,yd+1.0*H],[0,yr+.018]];
  const P=i=>i<0?[-c[-i][0],c[-i][1]]:i>11?[-c[22-i][0],c[22-i][1]]:c[i],r=[];
  for(let k=0;k<=NT;k++){const t=k/NT*11,i=Math.min(10,Math.floor(t)),u=t-i,b=[(1-u)**3/6,(3*u**3-6*u*u+4)/6,(-3*u**3+3*u*u+3*u+1)/6,u**3/6];let z=0,y=0;for(let j=0;j<4;j++){const q=P(i-1+j);z+=b[j]*q[0];y+=b[j]*q[1]}r.push([z,y,t])}
  return r};
 const poe=(s,x0,esc,cy,arq)=>{const a=[];const l=[...s,...s.slice(1,-1).reverse().map(([z,y,t])=>[-z,y,t])];for(const[z,y,t]of l){a.push(pos.length/3);const zz=z*esc;pos.push(x0-arq*(zz/.9)**2,cy+(y-cy)*esc,zz);tt.push(t)}aneis.push(a)};
 // tampa de tras, corpo, tampa da frente
 const tampa=[[0,.085],[.3,.082],[.6,.072],[.8,.056],[.91,.036],[.97,.016]];
 const st=secao(F.tras),sf=secao(F.frente),cyT=mix(F.base,F.cintura[0][1],.55),cyF=.52+F.base*.2;
 for(const[e,d]of tampa)poe(st,F.tras-d,e,cyT,-.1);
 for(let i=0;i<=NX;i++){const x=mix(F.tras,F.frente,i/NX),k=suave(F.frente-.9,F.frente,x),q=suave(F.tras+.7,F.tras,x);poe(secao(x),x,1,0,.2*k-.1*q)}
 for(const[e,d]of tampa.slice().reverse())poe(sf,F.frente+d,e,cyF,.2);
 const n=aneis[0].length;for(let i=0;i<aneis.length-1;i++)for(let j=0;j<n;j++){const a=aneis[i][j],b=aneis[i+1][j],c=aneis[i+1][(j+1)%n],d=aneis[i][(j+1)%n];idx.push(a,b,c,a,c,d)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('aT',new T.Float32BufferAttribute(tt,1));g.setIndex(idx);g.computeVertexNormals();return g}

// a pintura separa vidro, plastico, luzes e frestas pela posicao na carroceria
function pintura(F,cor){
 const m=new T.MeshPhysicalMaterial({color:cor,metalness:.45,roughness:.34,clearcoat:1,clearcoatRoughness:.06,side:T.DoubleSide,envMapIntensity:1.15}),f=v=>`(${Number(v).toFixed(4)})`;
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aT;varying vec3 vP;varying vec3 vO;varying float vT;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vO=normal;vT=aT;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vP;varying vec3 vO;varying float vT;
float cx(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float ma(float d){float w=max(fwidth(d),.0008);return 1.-smoothstep(-w,w,d);}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
float az=abs(vP.z),x=vP.x,y=vP.y;
float rd=min(length(vec2(x-${f(F.rodas[0])},y-${f(F.r)})),length(vec2(x-${f(F.rodas[1])},y-${f(F.r)})));
if(rd<${f(F.r+.045)}&&az>.45&&vT<6.5)discard;
float lado=smoothstep(.5,.6,az);
// vidros
float vid=0.;
{float a=cx(vec2(x,vT*.24),vec2(${f((F.vidro[0]+F.vidro[1])/2)},${f(7.86*.24)}),vec2(${f((F.vidro[0]-F.vidro[1])/2)},${f(.92*.24)}),.09);vid=ma(a);
 float p=ma(abs(x-(${f(F.porta[1])}))-.035);vid*=1.-.0*p;}
float par=ma(cx(vec2(x,vT*.24),vec2(${f((F.teto[0]+F.cola[0])/2)},${f(11.*.24)}),vec2(${f((F.cola[0]-F.teto[0])/2)},${f(1.72*.24)}),.05));
float vig=ma(cx(vec2(x,vT*.24),vec2(${f((F.teto[1]+F.cola[1])/2)},${f(11.*.24)}),vec2(${f((F.teto[1]-F.cola[1])/2-.02)},${f(1.65*.24)}),.07));
float gl=max(vid,max(par,vig));
// frestas das portas, capo e macaneta
float corpo=(1.-gl)*step(vT,7.)*step(2.6,vT);
float fr=0.;
fr=max(fr,ma(abs(x-(${f(F.porta[0])}))-.0045));fr=max(fr,ma(abs(x-(${f(F.porta[1])}))-.0045));fr=max(fr,ma(abs(x-(${f(F.porta[2])})+.25*smoothstep(.75,.45,y))-.0045));
fr*=corpo*lado;
float cp=ma(abs(vT-8.1)-.03)*step(${f(F.cola[0])},x)*step(x,${f(F.frente-.03)});fr=max(fr,cp*.8);
float mc=0.;mc=max(ma(cx(vec2(x,y),vec2(${f(F.porta[1]+.13)},${f(F.cintura[2][1]-.13)}),vec2(.085,.014),.013)),ma(cx(vec2(x,y),vec2(${f(F.porta[2]+.15)},${f(F.cintura[2][1]-.12)}),vec2(.085,.014),.013)))*lado;
// plastico preto de baixo e das caixas de roda
float pl=ma(y-${f(F.base+(F.plastico?.13:.055))});${F.plastico?`pl=max(pl,ma(rd-${f(F.r+.105)})*lado*step(vT,6.));`:''}
// frente
float fre=smoothstep(${f(F.frente-.42)},${f(F.frente-.3)},x),tra=1.-smoothstep(${f(F.tras+.3)},${f(F.tras+.42)},x);
float yf=${f(F.cintura.at(-1)[1])},yt=${f(F.cintura[0][1])};
float farol=fre*ma(cx(vec2(az,y-.05*az),vec2(.64,yf-.105),vec2(.21,.052),.03));
float drl=fre*ma(cx(vec2(az,y-.05*az),vec2(.64,yf-.062),vec2(.2,.008),.007));
float barra=fre*ma(cx(vec2(az,y),vec2(0.,yf-.064),vec2(.45,.005),.004));
float len=fre*max(ma(length(vec2(az-.7,y-.05*az-yf+.112))-.026),ma(length(vec2(az-.58,y-.05*az-yf+.112))-.026));
float gra=fre*ma(cx(vec2(az,y),vec2(0.,yf-.3),vec2(.62-.25*(yf-.3-y),.085),.04));
float gral=gra*smoothstep(.35,.65,abs(fract((y)*26.)-.5)*2.);
// traseira
float lt=tra*ma(cx(vec2(az,y+.03*az),vec2(.6,yt-.12),vec2(.3,.058),.035));
float ltb=tra*ma(cx(vec2(az,y),vec2(0.,yt-.115),vec2(.36,.02),.012));
float lta=tra*max(ma(abs(cx(vec2(az,y+.03*az),vec2(.6,yt-.12),vec2(.27,.036),.028))-.007),ma(cx(vec2(az,y),vec2(0.,yt-.115),vec2(.36,.006),.005)));
float pla=tra*ma(cx(vec2(az,y),vec2(0.,yt-.29),vec2(.24,.062),.012));
float dif=tra*ma(cx(vec2(az,y),vec2(0.,${f(F.base+.14)}),vec2(.62,.1),.05));
float esc=max(pl,max(gra,dif));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.013,.016),max(esc,max(farol,fr)));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.008,.011),gl);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.004,.008),max(lt,ltb));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55),pla);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45,mc);
if(!gl_FrontFacing)diffuseColor.rgb=vec3(.004);`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.72,esc);roughnessFactor=mix(roughnessFactor,.04,max(gl,max(farol,lt)));')
  .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-max(max(gl,esc),max(farol,max(lt,pla)));')
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,1.05,1.15)*(drl*2.6+barra*1.6+len*1.5)+vec3(1.9,.03,.05)*lta+vec3(.22,.002,.006)*max(lt,ltb);')
  .replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>')
  .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-.92*esc;if(!gl_FrontFacing)material.clearcoat=0.;')};
 return m}

function roda(r){const g=new T.Group(),pneu=new T.MeshStandardMaterial({color:0x0b0c0e,roughness:.85}),aro=new T.MeshStandardMaterial({color:0xaeb4bd,metalness:.95,roughness:.26}),esc=new T.MeshStandardMaterial({color:0x101216,metalness:.6,roughness:.5});
 const L=.105,p=new T.LatheGeometry([[.7,-L],[.93,-L],[.985,-L*.75],[1,-L*.35],[1,L*.35],[.985,L*.75],[.93,L],[.7,L]].map(([a,b])=>new T.Vector2(a*r,b)),48);g.add(new T.Mesh(p,pneu));
 g.add(new T.Mesh(new T.LatheGeometry([[.6,-L*.9],[.66,-L*.6],[.66,L*.8],[.715,L*1.02],[.735,L*.98],[.7,L*.7]].map(([a,b])=>new T.Vector2(a*r,b)),48),aro));
 const f=new T.Mesh(new T.CircleGeometry(r*.68,40),esc);f.rotation.x=-Math.PI/2;f.position.y=L*.15;g.add(f);
 const dis=new T.Mesh(new T.CylinderGeometry(r*.46,r*.46,.012,36),new T.MeshStandardMaterial({color:0x6d727a,metalness:.9,roughness:.4}));dis.position.y=L*.25;g.add(dis);
 const s=new T.Shape();s.moveTo(-.022,.05);s.lineTo(-.036,r*.7);s.lineTo(-.012,r*.7);s.lineTo(0,.1);s.lineTo(.012,r*.7);s.lineTo(.036,r*.7);s.lineTo(.022,.05);
 const raio=new T.ExtrudeGeometry(s,{depth:.022,bevelEnabled:true,bevelSize:.004,bevelThickness:.005,bevelSegments:1,curveSegments:1});
 for(let i=0;i<5;i++){const m=new T.Mesh(raio,aro);m.rotation.set(-Math.PI/2,0,i*Math.PI*2/5);m.position.y=L*.62;g.add(m)}
 const c=new T.Mesh(new T.CylinderGeometry(.055,.062,.05,24),aro);c.position.y=L*.7;g.add(c);return g}

// kart de aluguel com piloto. Desenho proprio, em metros, e depois aumentado para ocupar o lugar do carro
const KART={frente:1.78,tras:-1.78,r:.27,plastico:0,rodas:[1,-1],largo:1.3};
function kart(cor,g,rodas){const M=(c,o)=>new T.MeshPhysicalMaterial({color:c,roughness:.4,metalness:.1,...o}),pint=M(cor,{metalness:.35,roughness:.3,clearcoat:1,clearcoatRoughness:.08}),preto=M(0x0c0e11,{roughness:.8}),metal=M(0xb9c0c8,{metalness:.95,roughness:.25}),branco=M(0xf3f5f7,{clearcoat:1}),roupa=M(0x1d4fd0,{roughness:.75}),luva=M(0x15181c,{roughness:.8}),capa=M(0xffffff,{clearcoat:1,roughness:.18}),vis=M(0x05080c,{roughness:.05,metalness:.6,clearcoat:1}),motor=M(0x5a616a,{metalness:.8,roughness:.45});
 const poe=(ge,m,x=0,y=0,z=0,rx=0,ry=0,rz=0,pai=g)=>{const o=new T.Mesh(ge,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);pai.add(o);return o},cx=(w,h,d,b=.02)=>{const s=new T.Shape(),a=w/2-b,c=h/2-b;s.moveTo(-a,-c);s.lineTo(a,-c);s.lineTo(a,c);s.lineTo(-a,c);const e=new T.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*b),bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:4});e.translate(0,0,-Math.max(.001,d-2*b)/2);return e},tubo=(p,r,m,pai=g)=>poe(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q=>new T.Vector3(...q))),32,r,10),m,0,0,0,0,0,0,pai),osso=(a,b,r,m,pai=g)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),o=poe(new T.CapsuleGeometry(r,d.length(),6,14),m,0,0,0,0,0,0,pai);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o};
 // chassi, assoalho e para-choques
 poe(cx(1.02,.02,.56,.008),preto,.12,.065,0);for(const l of[1,-1]){tubo([[.62,.09,l*.2],[.3,.08,l*.3],[-.2,.08,l*.3],[-.66,.1,l*.3]],.016,metal);poe(cx(.62,.15,.17,.05),pint,-.02,.14,l*.52);poe(cx(.36,.07,.012,.005),branco,-.02,.155,l*.609)}
 tubo([[.66,.12,-.5],[.86,.12,-.36],[.92,.12,0],[.86,.12,.36],[.66,.12,.5]],.032,preto);tubo([[-.68,.17,-.66],[-.8,.17,-.6],[-.82,.17,0],[-.8,.17,.6],[-.68,.17,.66]],.04,preto);
 // bico e painel do numero
 {const b=poe(new T.SphereGeometry(1,36,20),pint,.68,.135,0);b.scale.set(.25,.075,.4)}
 const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,128,128);c.fillStyle='#111';c.font='bold 104px sans-serif';c.textAlign='center';c.fillText('7',64,101);const num=new T.MeshStandardMaterial({map:new T.CanvasTexture(cv),roughness:.5});num.map.colorSpace=T.SRGBColorSpace;
 poe(cx(.035,.3,.27,.015),pint,.5,.34,0,0,0,.42);poe(new T.PlaneGeometry(.19,.19),num,.527,.345,0,0,Math.PI/2,0).rotation.set(0,Math.PI/2,0);poe(cx(.012,.17,.24,.005),preto,-.845,.235,0);poe(new T.PlaneGeometry(.15,.15),num,-.854,.235,0,0,-Math.PI/2,0);
 // motor do lado direito e escapamento
 poe(cx(.24,.17,.2,.02),motor,-.36,.2,.4);for(let i=0;i<5;i++)poe(cx(.2,.012,.18,.004),metal,-.36,.3+i*.024,.4);poe(new T.CylinderGeometry(.055,.055,.03,20),M(0xd42a1e),-.36,.43,.4);tubo([[-.47,.22,.42],[-.6,.24,.42],[-.68,.27,.3],[-.7,.27,.08]],.035,metal);
 poe(new T.CylinderGeometry(.021,.021,1.12,16),metal,-.52,.14,0,Math.PI/2);poe(new T.CylinderGeometry(.09,.09,.012,30),metal,-.52,.14,.2,Math.PI/2);
 // banco e tanque
 {const b=poe(new T.CapsuleGeometry(.2,.24,8,20),preto,-.31,.34,0,0,0,.32);b.scale.set(.55,1,1.02)}poe(cx(.18,.12,.17,.04),branco,.22,.14,0);
 // piloto: um grupo separado, para inclinar na curva
 const p=new T.Group();p.position.set(-.2,.17,0);g.add(p);const q=(...a)=>poe(...a,p);{const t=poe(new T.CapsuleGeometry(.155,.25,8,22),roupa,-.04,.25,0,0,0,.24,p);t.scale.set(.78,1,1.06);const f=poe(new T.CapsuleGeometry(.157,.25,8,22),branco,-.04,.25,0,0,0,.24,p);f.scale.set(.79,1,.3)}
 for(const l of[1,-1]){osso([.02,.07,l*.09],[.36,.2,l*.17],.062,roupa,p);osso([.36,.2,l*.17],[.68,.02,l*.13],.05,roupa,p);osso([.68,.0,l*.13],[.73,.06,l*.13],.04,luva,p);osso([-.07,.4,l*.18],[.14,.25,l*.24],.048,roupa,p);osso([.14,.25,l*.24],[.35,.31,l*.13],.04,roupa,p);poe(new T.SphereGeometry(.046,16,12),luva,.37,.32,l*.125,0,0,0,p)}
 const cab=new T.Group();cab.position.set(-.09,.6,0);p.add(cab);const h=poe(new T.SphereGeometry(.142,36,26),capa,0,0,0,0,0,0,cab);h.scale.set(1.08,1,.94);const v=poe(new T.SphereGeometry(.146,36,16,-.95+Math.PI,1.9,1.12,.62),vis,0,0,0,0,0,0,cab);v.scale.set(1.08,1,.95);v.rotation.y=0;const fx=poe(new T.SphereGeometry(.1445,36,12,0,6.2832,.0,.62),pint,0,0,0,0,0,0,cab);fx.scale.set(1.08,1,.94);poe(cx(.09,.06,.15,.025),pint,.115,-.085,0,0,0,0,cab);
 // volante
 const vo=new T.Group();vo.position.set(.2,.48,0);vo.rotation.z=.75;g.add(vo);poe(new T.TorusGeometry(.125,.014,10,34),preto,0,0,0,Math.PI/2,0,0,vo);poe(new T.CylinderGeometry(.03,.03,.02,16),metal,0,0,0,0,0,0,vo);poe(cx(.22,.012,.03,.005),metal,0,0,0,0,Math.PI/2,0,vo);osso([.2,.47,0],[.46,.16,0],.013,metal);
 // rodas pequenas e largas
 const pn=M(0x0a0b0d,{roughness:.9}),aro=M(0xffc93a,{metalness:.7,roughness:.3}),dir=[];for(const[x,r,L,z]of[[.55,.128,.065,.53],[-.52,.14,.1,.6]])for(const l of[1,-1]){const e=new T.Group(),s=new T.Group();e.position.set(x,r,l*z);g.add(e);e.add(s);const w=new T.Group();w.rotation.x=l*Math.PI/2;s.add(w);w.add(new T.Mesh(new T.LatheGeometry([[.56,-L],[.88,-L],[.98,-L*.72],[1,-L*.3],[1,L*.3],[.98,L*.72],[.88,L],[.56,L*.9]].map(([a,b])=>new T.Vector2(a*r,b)),36),pn));w.add(new T.Mesh(new T.LatheGeometry([[.0,L*.3],[.2,L*.42],[.42,L*.3],[.58,L*.92],[.6,-L]].map(([a,b])=>new T.Vector2(a*r,b)),28),aro));for(let i=0;i<3;i++){const b=new T.Mesh(new T.CylinderGeometry(.011,.011,.02,8),metal);b.position.set(Math.cos(i*2.094)*r*.3,L*.42,Math.sin(i*2.094)*r*.3);w.add(b)}rodas.push(s);if(x>0)dir.push(e)}
 g.scale.setScalar(1.93);return{p,cab,vo,dir}}

function ambiente(rend){const s=new T.Scene();s.background=new T.Color(0x07090c);const luz=(w,h,x,y,z,i,c=0xffffff)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
 luz(9,2.2,0,7,0,9);luz(12,.7,0,4.2,6.5,7);luz(12,.7,0,4.2,-6.5,7);luz(3,3,-9,3,0,3.2,0xbcd4ff);luz(3,3,9,3,1,3,0xdfe8ff);luz(14,1.2,0,.4,9,.8,0x8fb4ff);luz(14,1.2,0,.4,-9,.8,0x8fb4ff);
 const ch=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshBasicMaterial({color:0x0b0d11}));ch.rotation.x=-Math.PI/2;ch.position.y=-1.5;s.add(ch);
 const p=new T.PMREMGenerator(rend),t=p.fromScene(s,.02).texture;p.dispose();return t}

export function cria(canvas,op={}){
 const rend=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});rend.toneMapping=T.ACESFilmicToneMapping;rend.toneMappingExposure=1.05;
 const cena=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,80);cena.environment=ambiente(rend);const sol=new T.DirectionalLight(0xffffff,1.1);sol.position.set(-3,6,4);cena.add(sol);
 const piso=new T.Mesh(new T.PlaneGeometry(70,24),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{d:{value:0},v:{value:0},c:{value:new T.Color(0x3aa0ff)},t:{value:new T.Vector2(2,.9)}},
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 p;uniform float d,v;uniform vec3 c;uniform vec2 t;
float l(float a,float w){float f=fwidth(a);return 1.-smoothstep(w-f,w+f,abs(a));}
void main(){float r=length(p*vec2(.055,.16)),fade=pow(max(0.,1.-r),1.6);
 float k=fract((p.x+d)/6.),tr=smoothstep(0.,.02,k)*(1.-smoothstep(.5,.52,k));
 float faixa=max(l(abs(p.y)-1.95,.055)*tr,l(abs(p.y)-5.4,.06));
 vec2 q=max(abs(p)-t+.35,0.);float s=length(q),som=1.-smoothstep(-.1,.75,s);
 float halo=exp(-s*1.5)*.32;
 vec3 cor=mix(c*halo,vec3(.86,.92,1.),faixa*.85);float a=max(faixa*.75*fade,halo*fade);
 a=max(a,som*.88);cor=mix(cor,vec3(0.),som);
 gl_FragColor=vec4(cor,a);}`}));piso.rotation.x=-Math.PI/2;cena.add(piso);
 let grupo=null,rodas=[],F,ang=0,mat,kt=null,curvaG=0;
 const forma=(t,cor)=>{if(grupo){cena.remove(grupo);grupo.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()})}
  kt=null;if(t=='kart'){F=KART;grupo=new T.Group();rodas=[];kt=kart(cor,grupo,rodas);piso.material.uniforms.t.value.set(F.frente,F.largo);cena.add(grupo);return}
  F=FORMAS[t]||FORMAS.hatch;grupo=new T.Group();rodas=[];mat=pintura(F,cor);grupo.add(new T.Mesh(carroceria(F),mat));
  const pre=new T.MeshStandardMaterial({color:0x050607,roughness:.95}),wm=.89+(F.plastico?.03:0);
  const fundo=new T.Mesh(new T.BoxGeometry(F.frente-F.tras-.8,.2,1.0),pre);fundo.position.set((F.frente+F.tras)/2,F.base+.2,0);grupo.add(fundo);
  for(const x of F.rodas){const cx=new T.Mesh(new T.CylinderGeometry(F.r+.05,F.r+.05,1.62,40,1,true),new T.MeshStandardMaterial({color:0x040506,roughness:1,side:T.BackSide}));cx.rotation.x=Math.PI/2;cx.position.set(x,F.r,0);grupo.add(cx);
   for(const l of[1,-1]){const r=roda(F.r),e=new T.Group();r.rotation.x=l*Math.PI/2;e.add(r);e.position.set(x,F.r,l*(wm-.115));grupo.add(e);rodas.push(e)}}
  const esp=new T.MeshPhysicalMaterial({color:cor,metalness:.45,roughness:.34,clearcoat:1,clearcoatRoughness:.06}),yc=curva(F.cintura)(F.vidro[0]);
  for(const l of[1,-1]){const e=new T.Mesh(new T.SphereGeometry(1,28,18),esp);e.scale.set(.075,.07,.115);e.position.set(F.vidro[0]-.13,yc+.085,l*(wm+.075));grupo.add(e);const h=new T.Mesh(new T.BoxGeometry(.05,.025,.14),pre);h.position.set(F.vidro[0]-.12,yc+.03,l*(wm-.01));grupo.add(h)}
  // aerofolio curto no fim do teto
  if(t!='seda'){const y=curva(F.topo)(F.teto[1]+.02),a=new T.Mesh(new T.BoxGeometry(.2,.02,1.0),new T.MeshPhysicalMaterial({color:0x07080a,roughness:.25,clearcoat:1}));a.position.set(F.teto[1]-.1,y+.012,0);a.rotation.z=.12;grupo.add(a)}
  piso.material.uniforms.t.value.set((F.frente-F.tras)/2,wm);cena.add(grupo)};
 forma(op.forma,op.cor||'#c8ccd2');
 let vel=0,az=2.6,azA=2.6,solto=0,W=0,H=0,modo=op.modo||'auto';
 const api={
  muda(o){if(o.modo)modo=o.modo;if(o.forma||o.cor){api.f=o.forma||api.f;api.c=o.cor||api.c;forma(api.f,api.c)}if(o.luz)piso.material.uniforms.c.value.set(o.luz)},f:op.forma,c:op.cor||'#c8ccd2',
  gira(dx){azA-=dx*.01;az=azA;solto=4},
  tam(w,h){if(!w||!h||w==W&&h==H)return;W=w;H=h;rend.setPixelRatio(Math.min(2,globalThis.devicePixelRatio||1));rend.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()},
  // az: 0 = de frente, pi = por tras
  quadro(dt,kmh,parado,lat=0){curvaG+=((parado?0:Math.max(-1.6,Math.min(1.6,lat)))-curvaG)*Math.min(1,dt*5);dt=Math.min(.1,dt);vel+=(kmh/3.6-vel)*Math.min(1,dt*3);ang+=vel*dt/F.r;for(const r of rodas)r.rotation.z=-ang;const u=piso.material.uniforms;u.d.value=(u.d.value+vel*dt)%6;
   const anda=modo=='tras'||modo=='auto'&&vel>1.2;solto-=dt;if(solto<0&&!parado){if(modo=='frente')azA=Math.PI*.2;else if(anda){const alvo=Math.PI*.93;azA+=(Math.round((azA-alvo)/6.2832)*6.2832+alvo-azA)*Math.min(1,dt*1.6)}else azA+=dt*.28}
   az+=(azA-az)*Math.min(1,dt*5);const asp=cam.aspect,D=Math.max(7.6,7.6*1.42/Math.max(.5,asp))*(F.plastico?1.06:1)*(op.perto||1),hh=anda?.33:.24;
   cam.position.set(Math.cos(az)*D*Math.cos(hh),D*Math.sin(hh)+.5,Math.sin(az)*D*Math.cos(hh));cam.lookAt(anda?.35:0,.62,0);
   if(kt){const c=curvaG;grupo.rotation.y=-c*.16;grupo.rotation.x=-c*.035;kt.p.rotation.x=-c*.1;kt.cab.rotation.x=c*.16;kt.cab.rotation.y=-c*.28;for(const d of kt.dir)d.rotation.y=-c*.24;kt.vo.children[2].rotation.y=Math.PI/2-c*.7}
   if(grupo)grupo.position.y=vel>1?Math.sin(performance.now()/90)*.0016*Math.min(1,vel/20):0;rend.render(cena,cam)},
  poe(a){az=azA=a;solto=99},
  solta(){cena.environment?.dispose();rend.dispose();rend.forceContextLoss()}};
 return api}

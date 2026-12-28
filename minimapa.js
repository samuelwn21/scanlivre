// ScanLivre: mapinha redondo do dash, com as ruas claras no fundo escuro. Sem rota.
// As ruas vem como desenho (Mapbox Vector Tile, esquema OpenMapTiles). Sem chave.
// Para trocar de servico, mude so esta linha: precisa ser um TileJSON com o esquema OpenMapTiles.
const SERVICO='https://tiles.openfreemap.org/planet';
export const Z=14;const VOLTA=40075016,GRUPO={motorway:3,trunk:3,primary:2,secondary:2,raceway:2,tertiary:1,minor:0,busway:0,track:0},LARG=[.028,.045,.066,.095],TOM=['#8f9498','#a9adb1','#c3c6c9','#dcdee0'];
const lisa=(a,b)=>((b-a+540)%360+360)%360-180;

// leitor minimo do formato: so ruas, nomes de rua e agua, o resto e pulado
function le(buf){const b=new Uint8Array(buf),txt=new TextDecoder();let i=0;
 const num=()=>{let r=0,m=1,x;do{x=b[i++];r+=(x&127)*m;m*=128}while(x&128);return r},cada=(fim,f)=>{while(i<fim){const k=num(),t=k&7;if(t==2){const n=num(),e=i+n;f(k>>>3,e);i=e}else if(t==0)f(k>>>3,-1,num());else i+=t==1?8:4}};
 const ruas=[0,1,2,3].map(()=>new Path2D()),agua=new Path2D(),nomes=[];let ext=4096;
 cada(b.length,(c,fim)=>{if(c!=3)return;const ini=i;let nome='';cada(fim,(c,e)=>{if(c==1)nome=txt.decode(b.subarray(i,e))});const rot=nome=='transportation_name';if(!rot&&nome!='transportation'&&nome!='water')return;
  const ch=[],va=[],fe=[];i=ini;cada(fim,(c,e,v)=>{if(c==2)fe.push([i,e]);else if(c==3)ch.push(txt.decode(b.subarray(i,e)));else if(c==4){let s='';cada(e,(c,x)=>{if(c==1)s=txt.decode(b.subarray(i,x))});va.push(s)}else if(c==5)ext=v});
  const kc=ch.indexOf('class'),kn=ch.indexOf('name');
  for(const[a,z]of fe){i=a;let cl='',nm='',tipo=0,g0=0,g1=0;cada(z,(c,e,v)=>{if(c==2){while(i<e){const k=num(),v=num();if(k==kc)cl=va[v];else if(k==kn)nm=va[v]}}else if(c==3)tipo=v;else if(c==4){g0=i;g1=e}});
   let p;if(rot){if(tipo!=2||!nm||!(cl in GRUPO))continue}else if(nome=='water'){if(tipo!=3||cl=='swimming_pool')continue;p=agua}else{if(tipo!=2||!(cl in GRUPO))continue;p=ruas[GRUPO[cl]]}
   i=g0;let x=0,y=0;const zz=()=>{const n=num();return n%2?-(n+1)/2:n/2};
   if(rot){let l=[];const fecha=()=>{if(l.length>1)nomes.push(rotulo(nm,GRUPO[cl],l));l=[]};while(i<g1){const h=num(),op=h&7;if(op==7)continue;for(let n=h>>>3;n>0;n--){x+=zz();y+=zz();if(op==1)fecha();l.push([x,y])}}fecha();continue}while(i<g1){const h=num(),op=h&7;if(op==7){p.closePath();continue}for(let n=h>>>3;n>0;n--){x+=zz();y+=zz();op==1?p.moveTo(x,y):p.lineTo(x,y)}}}});
 return{ruas,agua,ext,nomes}}
// ponto do meio da rua, direcao dela ali e comprimento
function rotulo(n,g,l){let t=0;const c=l.slice(1).map((p,i)=>{const d=Math.hypot(p[0]-l[i][0],p[1]-l[i][1]);t+=d;return d});let k=0,m=t/2;while(k<c.length-1&&m>c[k])m-=c[k++];const a=l[k],b=l[k+1],f=c[k]?m/c[k]:0;return{n:n.slice(0,60),g,x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,a:Math.atan2(b[1]-a[1],b[0]-a[0]),t}}

// ---------- mapa completo: mata, rio, lavoura, casa, estrada de chao e trilha. Lido so quando a tela do roteiro pede ----------
const TERRA={wood:'mata',grass:'mato',farmland:'lavoura',wetland:'brejo',sand:'areia',rock:'rocha',residential:'urbano',commercial:'urbano',industrial:'urbano',retail:'urbano',suburb:'urbano',neighbourhood:'urbano',quarry:'rocha',pitch:'mato',park:'mato'};
export const CHAO=['urbano','lavoura','mato','areia','rocha','brejo','mata'];
export function rico(d){if(d.R)return d.R;const b=new Uint8Array(d.b||0),txt=new TextDecoder();let i=0;const num=()=>{let r=0,m=1,x;do{x=b[i++];r+=(x&127)*m;m*=128}while(x&128);return r},cada=(fim,f)=>{while(i<fim){const k=num(),t=k&7;if(t==2){const n=num(),e=i+n;f(k>>>3,e);i=e}else if(t==0)f(k>>>3,-1,num());else i+=t==1?8:4}};
 const N=()=>new Path2D(),R={chao:Object.fromEntries(CHAO.map(k=>[k,N()])),agua:N(),rio:N(),corrego:N(),casa:N(),ruas:[N(),N(),N(),N()],terra:N(),chaoB:N(),trilha:N(),nomes:[]};
 try{cada(b.length,(c,fim)=>{if(c!=3)return;const ini=i;let nome='';cada(fim,(c,e)=>{if(c==1)nome=txt.decode(b.subarray(i,e))});if(!['landcover','landuse','water','waterway','transportation','building','place','mountain_peak'].includes(nome))return;
  const ch=[],va=[],fe=[];i=ini;cada(fim,(c,e)=>{if(c==2)fe.push([i,e]);else if(c==3)ch.push(txt.decode(b.subarray(i,e)));else if(c==4){let s='';cada(e,(c,x)=>{if(c==1)s=txt.decode(b.subarray(i,x))});va.push(s)}});
  for(const[a,z]of fe){i=a;const at={};let tipo=0,g0=0,g1=0;cada(z,(c,e,v)=>{if(c==2){while(i<e){const k=ch[num()],q=num();if(k=='class'||k=='name'||k=='surface'||k=='intermittent')at[k]=va[q]}}else if(c==3)tipo=v;else if(c==4){g0=i;g1=e}});const cl=at.class;let p=null;
   if(nome=='place'||nome=='mountain_peak'){if(tipo!=1||!at.name)continue}
   else if(nome=='landcover'||nome=='landuse'){if(tipo!=3||!(cl in TERRA))continue;p=R.chao[TERRA[cl]]}
   else if(nome=='water'){if(tipo!=3||cl=='swimming_pool')continue;p=R.agua}
   else if(nome=='waterway'){if(tipo!=2)continue;p=cl=='river'||cl=='canal'?R.rio:R.corrego}
   else if(nome=='building'){if(tipo!=3)continue;p=R.casa}
   else{if(tipo!=2)continue;p=cl=='path'?R.trilha:cl=='track'?R.chaoB:cl=='service'||cl in GRUPO?(at.surface=='unpaved'?R.terra:R.ruas[GRUPO[cl]||0]):null;if(!p)continue}
   i=g0;let x=0,y=0;const zz=()=>{const n=num();return n%2?-(n+1)/2:n/2};
   if(!p){num();x=zz();y=zz();R.nomes.push({n:at.name.slice(0,40),x,y,c:nome=='place'?cl:'pico'});continue}
   while(i<g1){const h=num(),op=h&7;if(op==7){p.closePath();continue}for(let n=h>>>3;n>0;n--){x+=zz();y+=zz();op==1?p.moveTo(x,y):p.lineTo(x,y)}}}})}catch(e){}
 return d.R=R}

// ---------- mapa guardado no aparelho, para usar sem sinal ----------
// So entra aqui o que a pessoa mandou guardar. Regras do OpenFreeMap para uso sem internet: ate 4 pedidos juntos, 3.000 pedacos e 50 MB por vez
const CX='scanlivre-mapa',CH='https://mapa.scanlivre.invalid/',caixa=async()=>{try{return globalThis.caches?await caches.open(CX):null}catch(e){return null}};
const modelo=()=>molde??=fetch(SERVICO,{referrerPolicy:'origin'}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>j.tiles[0]).catch(e=>{molde=null;throw e});
async function daRede(x,y,z){const u=(await modelo()).replace('{z}',z).replace('{x}',x).replace('{y}',y),r=await fetch(u,{referrerPolicy:'origin'});if(r.status==404||r.status==204)return new ArrayBuffer(0);if(!r.ok)throw 0;return r.arrayBuffer()}
// quais pedacos cobrem o caminho. l: pontos {la,lo}. De perto (14) e de longe (12)
export function pedacos(l){const o=new Map();for(const{la,lo}of l){const a=la*Math.PI/180;for(const[z,m]of[[14,1300],[12,5000]]){const n=2**z,t=VOLTA*Math.cos(a)/n,X=(lo+180)/360*n,Y=(1-Math.asinh(Math.tan(a))/Math.PI)/2*n,q=m/t;for(let y=Math.floor(Y-q);y<=Math.floor(Y+q);y++)for(let x=Math.floor(X-q);x<=Math.floor(X+q);x++)if(y>=0&&y<n)o.set(z+'/'+x+'/'+y,[x,y,z])}}return[...o.values()]}
export async function faltam(l){const c=await caixa();if(!c)return null;const t=new Set((await c.keys()).map(r=>r.url));return l.filter(([x,y,z])=>!t.has(CH+z+'/'+x+'/'+y))}
export async function guarda(l,anda=()=>{},parou=()=>false){const c=await caixa();if(!c)throw Error('sem lugar');await modelo();const f=(await faltam(l)).slice(0,3000),tot=f.length;let i=0,ok=0,by=0,mal=0;
 await Promise.all([0,1,2,3].map(async()=>{while(i<f.length&&by<48e6&&mal<6&&!parou()){const[x,y,z]=f[i++];try{const b=await daRede(x,y,z);await c.put(CH+z+'/'+x+'/'+y,new Response(b));by+=b.byteLength;ok++;mal=0}catch(e){mal++}anda(ok,tot)}}));return{ok,falta:(await faltam(l)).length}}
export async function esquece(){try{await caches.delete(CX)}catch(e){}}

const tijolos=new Map();let molde=null,erro=false;
async function busca(k,x,y,z){const t={q:performance.now()};tijolos.set(k,t);
 try{const c=await caixa(),g=c&&await c.match(CH+z+'/'+x+'/'+y),b=g?await g.arrayBuffer():await daRede(x,y,z);if(!b.byteLength){t.d=null;if(!g)erro=false;return}Object.assign(t,{d:Object.assign(le(b),{b})});if(!g)erro=false}
 catch(e){erro=true;setTimeout(()=>tijolos.delete(k),8000)}
 while(tijolos.size>48)tijolos.delete(tijolos.keys().next().value)}

// pedacos do mapa em volta de (cx,cy), em unidades de tijolo. Pede os que faltam
export function perto(cx,cy,rx,ry,z=Z){const v=[];for(let y=Math.floor(cy-ry);y<=Math.floor(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.floor(cx+rx);x++){if(y<0||y>=2**z)continue;const k=(z==Z?'':z+':')+x+'/'+y,t=tijolos.get(k);if(!t)busca(k,x,y,z);else{tijolos.delete(k);tijolos.set(k,t);if(t.d)v.push([x,y,t.d])}}return v}
export const semRede=()=>erro;
// ruas e agua. O desenho ja deve estar centrado e girado; T e o tamanho do tijolo em pixels
export function ruas(g,vis,cx,cy,T,larg,cor){g.lineJoin=g.lineCap='round';const com=fn=>{for(const[x,y,d]of vis){const e=T/d.ext;g.save();g.translate((x-cx)*T,(y-cy)*T);g.scale(e,e);g.beginPath();g.rect(0,0,d.ext,d.ext);g.clip();fn(d,e);g.restore()}};
 com(d=>{g.fillStyle=cor.agua;g.fill(d.agua,'evenodd')});for(let i=0;i<4;i++)com((d,e)=>{g.strokeStyle=cor.borda;g.lineWidth=(larg[i]+2)/e;g.stroke(d.ruas[i])});for(let i=0;i<4;i++)com((d,e)=>{g.strokeStyle=cor.tom[i];g.lineWidth=larg[i]/e;g.stroke(d.ruas[i])})}

export function cria(){let c=null,ang=0,rumo=null,raio=260,ant='';
 return{desenha(tela,cv,dt,p,falha,op){const W=cv.clientWidth,H=cv.clientHeight,R=Math.min(W,H)/2-2;if(R<12)return;let px=0,py=0,tm=1;
  if(p){const la=p.la*Math.PI/180,n=2**Z;tm=VOLTA*Math.cos(la)/n;const b=[(p.lo+180)/360*n,(1-Math.asinh(Math.tan(la))/Math.PI)/2*n],anda=p.v>1.5&&p.h!=null;
   if(anda){rumo=p.h;const m=p.v*Math.min(2,(performance.now()-p.q)/1000)/tm,r=p.h*Math.PI/180;b[0]+=m*Math.sin(r);b[1]-=m*Math.cos(r)}
   if(!c||Math.hypot(b[0]-c[0],b[1]-c[1])*tm>800){c=b;ang=rumo??0}else{const f=Math.min(1,dt*3);c[0]+=(b[0]-c[0])*f;c[1]+=(b[1]-c[1])*f}
   ang=(ang+lisa(ang,rumo??0)*Math.min(1,dt*3)+360)%360;const alvo={perto:200,medio:450,longe:1100}[op.z]||Math.min(900,240+(p.v||0)*18);raio+=(alvo-raio)*Math.min(1,dt*1.2)}
  const Ri=R*.87,s=Ri/raio,vis=[];let prontos='';
  if(p){const rt=raio/tm;for(const v of perto(c[0],c[1],rt,rt)){vis.push(v);prontos+=v[0]+'/'+v[1]+' '}}
  const aviso=falha?'Sem GPS':!p?'Procurando o GPS':!vis.length?erro?'Sem internet':'Carregando':'';
  const k=[W,H,op.cor,aviso,prontos,p?[(c[0]*tm*s).toFixed(1),(c[1]*tm*s).toFixed(1),ang.toFixed(1),raio.toFixed(0)]:''].join();if(k==ant)return;ant=k;
  const[g]=tela(cv),X=W/2,Y=H/2,a=ang*Math.PI/180;g.save();g.beginPath();g.arc(X,Y,Ri+1,0,7);g.clip();
  const f=g.createRadialGradient(X,Y,0,X,Y,Ri);f.addColorStop(0,'#1b2022ee');f.addColorStop(1,'#111517ee');g.fillStyle=f;g.fillRect(0,0,W,H);
  if(vis.length){g.translate(X,Y);g.rotate(-a);const aj=Math.max(.45,Math.min(1.15,300/raio));ruas(g,vis,c[0],c[1],tm*s,LARG.map(l=>Math.max(1.1,R*l*aj)),{agua:'#1d5566',borda:'#0a0d0f',tom:TOM})}
  g.restore();
  // aro
  g.lineWidth=R-Ri;g.strokeStyle='#aeb4b973';g.beginPath();g.arc(X,Y,(R+Ri)/2,0,7);g.stroke();g.lineWidth=1.2;g.strokeStyle='#e8ebee66';for(const q of[R-.6,Ri]){g.beginPath();g.arc(X,Y,q,0,7);g.stroke()}
  // norte no aro
  if(p){g.save();g.translate(X,Y);g.rotate(-a);g.translate(0,-(R+Ri)/2);const m=(R-Ri)*.62;g.beginPath();g.moveTo(0,-m*.95);g.lineTo(m,m*.7);g.lineTo(-m,m*.7);g.closePath();g.fillStyle='#ff8a2b';g.strokeStyle='#3a1c04';g.lineWidth=1.5;g.lineJoin='round';g.fill();g.stroke();g.restore();
   const u=Math.max(7,R*.105);g.save();g.translate(X,Y);g.fillStyle='#fff';g.beginPath();g.arc(0,0,u*1.15,0,7);g.fill();g.fillStyle=op.cor;g.beginPath();g.arc(0,0,u*.98,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(0,-u*.68);g.lineTo(u*.52,u*.5);g.lineTo(0,u*.22);g.lineTo(-u*.52,u*.5);g.closePath();g.fill();g.restore()}
  if(aviso){g.fillStyle='#fff';g.textAlign='center';g.font=`500 ${Math.max(10,Math.min(15,R*.17))}px Geist,system-ui,sans-serif`;g.fillText(aviso,X,Y+(p?R*.36:4))}}}}

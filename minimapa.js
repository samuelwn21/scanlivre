// ScanLivre: mapinha redondo do dash, com as ruas claras no fundo escuro. Sem rota.
// As ruas vem como desenho (Mapbox Vector Tile, esquema OpenMapTiles). Sem chave.
// Para trocar de servico, mude so esta linha: precisa ser um TileJSON com o esquema OpenMapTiles.
const SERVICO='https://tiles.openfreemap.org/planet';
const Z=14,VOLTA=40075016,GRUPO={motorway:3,trunk:3,primary:2,secondary:2,raceway:2,tertiary:1,minor:0,busway:0,track:0},LARG=[.028,.045,.066,.095],TOM=['#8f9498','#a9adb1','#c3c6c9','#dcdee0'];
const lisa=(a,b)=>((b-a+540)%360+360)%360-180;

// leitor minimo do formato: so ruas e agua, o resto e pulado
function le(buf){const b=new Uint8Array(buf),txt=new TextDecoder();let i=0;
 const num=()=>{let r=0,m=1,x;do{x=b[i++];r+=(x&127)*m;m*=128}while(x&128);return r},cada=(fim,f)=>{while(i<fim){const k=num(),t=k&7;if(t==2){const n=num(),e=i+n;f(k>>>3,e);i=e}else if(t==0)f(k>>>3,-1,num());else i+=t==1?8:4}};
 const ruas=[0,1,2,3].map(()=>new Path2D()),agua=new Path2D();let ext=4096;
 cada(b.length,(c,fim)=>{if(c!=3)return;const ini=i;let nome='';cada(fim,(c,e)=>{if(c==1)nome=txt.decode(b.subarray(i,e))});if(nome!='transportation'&&nome!='water')return;
  const ch=[],va=[],fe=[];i=ini;cada(fim,(c,e,v)=>{if(c==2)fe.push([i,e]);else if(c==3)ch.push(txt.decode(b.subarray(i,e)));else if(c==4){let s='';cada(e,(c,x)=>{if(c==1)s=txt.decode(b.subarray(i,x))});va.push(s)}else if(c==5)ext=v});
  const kc=ch.indexOf('class');
  for(const[a,z]of fe){i=a;let cl='',tipo=0,g0=0,g1=0;cada(z,(c,e,v)=>{if(c==2){while(i<e){const k=num(),v=num();if(k==kc)cl=va[v]}}else if(c==3)tipo=v;else if(c==4){g0=i;g1=e}});
   let p;if(nome=='water'){if(tipo!=3||cl=='swimming_pool')continue;p=agua}else{if(tipo!=2||!(cl in GRUPO))continue;p=ruas[GRUPO[cl]]}
   i=g0;let x=0,y=0;const zz=()=>{const n=num();return n%2?-(n+1)/2:n/2};while(i<g1){const h=num(),op=h&7;if(op==7){p.closePath();continue}for(let n=h>>>3;n>0;n--){x+=zz();y+=zz();op==1?p.moveTo(x,y):p.lineTo(x,y)}}}});
 return{ruas,agua,ext}}

const tijolos=new Map();let molde=null,erro=false;
async function busca(k,x,y){const t={q:performance.now()};tijolos.set(k,t);
 try{molde??=fetch(SERVICO).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>j.tiles[0]);const u=(await molde).replace('{z}',Z).replace('{x}',x).replace('{y}',y),r=await fetch(u);if(r.status==404||r.status==204){t.d=null;return}if(!r.ok)throw 0;Object.assign(t,{d:le(await r.arrayBuffer())});erro=false}
 catch(e){molde=null;erro=true;setTimeout(()=>tijolos.delete(k),8000)}
 while(tijolos.size>16)tijolos.delete(tijolos.keys().next().value)}

export function cria(){let c=null,ang=0,rumo=null,raio=260,ant='';
 return{desenha(tela,cv,dt,p,falha,op){const W=cv.clientWidth,H=cv.clientHeight,R=Math.min(W,H)/2-2;if(R<12)return;let px=0,py=0,tm=1;
  if(p){const la=p.la*Math.PI/180,n=2**Z;tm=VOLTA*Math.cos(la)/n;const b=[(p.lo+180)/360*n,(1-Math.asinh(Math.tan(la))/Math.PI)/2*n],anda=p.v>1.5&&p.h!=null;
   if(anda){rumo=p.h;const m=p.v*Math.min(2,(performance.now()-p.q)/1000)/tm,r=p.h*Math.PI/180;b[0]+=m*Math.sin(r);b[1]-=m*Math.cos(r)}
   if(!c||Math.hypot(b[0]-c[0],b[1]-c[1])*tm>800){c=b;ang=rumo??0}else{const f=Math.min(1,dt*3);c[0]+=(b[0]-c[0])*f;c[1]+=(b[1]-c[1])*f}
   ang=(ang+lisa(ang,rumo??0)*Math.min(1,dt*3)+360)%360;const alvo={perto:200,medio:450,longe:1100}[op.z]||Math.min(900,240+(p.v||0)*18);raio+=(alvo-raio)*Math.min(1,dt*1.2)}
  const Ri=R*.87,s=Ri/raio,vis=[];let prontos='';
  if(p){const rt=raio/tm;for(let y=Math.floor(c[1]-rt);y<=Math.floor(c[1]+rt);y++)for(let x=Math.floor(c[0]-rt);x<=Math.floor(c[0]+rt);x++){const k=x+'/'+y,t=tijolos.get(k);if(!t)busca(k,x,y);else{tijolos.delete(k);tijolos.set(k,t);if(t.d){vis.push([x,y,t.d]);prontos+=k}}}}
  const aviso=falha?'Sem GPS':!p?'Procurando o GPS':!vis.length?erro?'Sem internet':'Carregando':'';
  const k=[W,H,op.cor,aviso,prontos,p?[(c[0]*tm*s).toFixed(1),(c[1]*tm*s).toFixed(1),ang.toFixed(1),raio.toFixed(0)]:''].join();if(k==ant)return;ant=k;
  const[g]=tela(cv),X=W/2,Y=H/2,a=ang*Math.PI/180;g.save();g.beginPath();g.arc(X,Y,Ri+1,0,7);g.clip();
  const f=g.createRadialGradient(X,Y,0,X,Y,Ri);f.addColorStop(0,'#1b2022ee');f.addColorStop(1,'#111517ee');g.fillStyle=f;g.fillRect(0,0,W,H);
  if(vis.length){g.translate(X,Y);g.rotate(-a);g.lineJoin=g.lineCap='round';const com=(fn)=>{for(const[x,y,d]of vis){const e=tm*s/d.ext;g.save();g.translate((x-c[0])*tm*s,(y-c[1])*tm*s);g.scale(e,e);g.beginPath();g.rect(0,0,d.ext,d.ext);g.clip();fn(d,e);g.restore()}};
   com(d=>{g.fillStyle='#1d5566';g.fill(d.agua,'evenodd')});const aj=Math.max(.45,Math.min(1.15,300/raio));
   for(let i=0;i<4;i++){const w=Math.max(1.1,R*LARG[i]*aj);com((d,e)=>{g.strokeStyle='#0a0d0f';g.lineWidth=(w+2)/e;g.stroke(d.ruas[i])});com((d,e)=>{g.strokeStyle=TOM[i];g.lineWidth=w/e;g.stroke(d.ruas[i])})}}
  g.restore();
  // aro
  g.lineWidth=R-Ri;g.strokeStyle='#aeb4b973';g.beginPath();g.arc(X,Y,(R+Ri)/2,0,7);g.stroke();g.lineWidth=1.2;g.strokeStyle='#e8ebee66';for(const q of[R-.6,Ri]){g.beginPath();g.arc(X,Y,q,0,7);g.stroke()}
  // norte no aro
  if(p){g.save();g.translate(X,Y);g.rotate(-a);g.translate(0,-(R+Ri)/2);const m=(R-Ri)*.62;g.beginPath();g.moveTo(0,-m*.95);g.lineTo(m,m*.7);g.lineTo(-m,m*.7);g.closePath();g.fillStyle='#ff8a2b';g.strokeStyle='#3a1c04';g.lineWidth=1.5;g.lineJoin='round';g.fill();g.stroke();g.restore();
   const u=Math.max(7,R*.105);g.save();g.translate(X,Y);g.fillStyle='#fff';g.beginPath();g.arc(0,0,u*1.15,0,7);g.fill();g.fillStyle=op.cor;g.beginPath();g.arc(0,0,u*.98,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(0,-u*.68);g.lineTo(u*.52,u*.5);g.lineTo(0,u*.22);g.lineTo(-u*.52,u*.5);g.closePath();g.fill();g.restore()}
  if(aviso){g.fillStyle='#fff';g.textAlign='center';g.font=`500 ${Math.max(10,Math.min(15,R*.17))}px Geist,system-ui,sans-serif`;g.fillText(aviso,X,Y+(p?R*.36:4))}}}}

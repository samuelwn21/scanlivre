// ScanLivre: mapa inclinado do Roteiro. A linha gravada e a guia; o mapa embaixo e so o fundo e pode faltar.
// O chao e um desenho com o norte em cima, inclinado e girado pelo proprio navegador. A linha, os simbolos e a seta ficam numa segunda folha, com a mesma perspectiva calculada aqui.
import{perto,rico,semRede,CHAO}from'./minimapa.js';
const VOLTA=40075016,RAD=Math.PI/180,ANG=45*RAD,CO=Math.cos(ANG),SE=Math.sin(ANG),lisa=(a,b)=>((b-a+540)%360+360)%360-180;
const COR={claro:{fundo:'#f4f0e3',ceu:'#dfe9ee',urbano:'#e6dfd6',lavoura:'#efe8c6',mato:'#dbeab9',areia:'#f3e2ab',rocha:'#d2ccc3',brejo:'#c3dfcf',mata:'#aed492',agua:'#7cbde6',rio:'#5aa9db',casa:'#bfa994',borda:'#8f8371',tom:['#ffffff','#fff1b0','#ffd67a','#ffab58'],terra:'#ecc995',chao:'#8d4d1c',letra:'#1d2329',halo:'#ffffffe6',ida:'#0b5cff',feito:'#7c8792',beira:'#ffffff',seta:'#ffffff'},
 escuro:{fundo:'#171c1b',ceu:'#0b0d0f',urbano:'#22262a',lavoura:'#23251c',mato:'#20301f',areia:'#3a3526',rocha:'#2c2e30',brejo:'#1c312c',mata:'#173a20',agua:'#17506e',rio:'#2475a0',casa:'#4a4038',borda:'#060809',tom:['#69727a','#8b8a70','#b0924f','#c98444'],terra:'#8a6a42',chao:'#c98a4f',letra:'#f1f4f6',halo:'#0b0d0fe0',ida:'#2ff0d0',feito:'#7d8894',beira:'#04211d',seta:'#04211d'}};

// o que cobre um lugar do mapa. es: metros por pixel. mx, my: metade da largura e da altura, em metros
export function pedacosDe(la,lo,es,mx,my){const a=la*RAD;let z=es<5?14:es<40?12:es<170?10:es<700?8:6,T,cx,cy,rx,ry;for(;;z-=2){const n=2**z;T=VOLTA*Math.cos(a)/n;cx=(lo+180)/360*n;cy=(1-Math.asinh(Math.tan(a))/Math.PI)/2*n;rx=mx/T;ry=my/T;if((2*rx+1)*(2*ry+1)<=40||z<=2)break}
 const vis=perto(cx,cy,rx,ry,z),tot=(Math.floor(cx+rx)-Math.floor(cx-rx)+1)*(Math.floor(cy+ry)-Math.floor(cy-ry)+1);return{vis,falta:tot-vis.length,T,cx,cy}}
export function nomesDe(vis,cx,cy,T,X0,Y0){const o=[];for(const[tx,ty,d]of vis)for(const w of rico(d).nomes){if(w.x<0||w.y<0||w.x>=d.ext||w.y>=d.ext)continue;o.push({n:w.n,c:w.c,x:X0+(tx+w.x/d.ext-cx)*T,y:Y0-(ty+w.y/d.ext-cy)*T})}return o}
export const CORES=COR,CREDITO='<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
export{semRede};
// matas, rios, ruas e casas, com o norte em cima. k: pixels do desenho por pixel da tela
export function pintaChao(g,w,h,k,es,C,vis,cx,cy,T){g.setTransform(1,0,0,1,0,0);g.fillStyle=C.fundo;g.fillRect(0,0,w,h);
 const px=T/es*k,com=fn=>{for(const[tx,ty,d]of vis){const e=px/d.ext;g.setTransform(e,0,0,e,w/2+(tx-cx)*px,h/2+(ty-cy)*px);g.save();g.beginPath();g.rect(0,0,d.ext,d.ext);g.clip();fn(rico(d),e/k);g.restore()}},gr=Math.max(.55,Math.min(2.6,1.5/Math.sqrt(es))),L=[5,6.5,8.5,10];g.lineJoin=g.lineCap='round';
 com(R=>{for(const c of CHAO){g.fillStyle=C[c];g.fill(R.chao[c],'evenodd')}g.fillStyle=C.agua;g.fill(R.agua,'evenodd')});
 com((R,e)=>{g.strokeStyle=C.rio;g.lineWidth=2.2*gr/e;g.stroke(R.corrego);g.lineWidth=5*gr/e;g.stroke(R.rio)});if(es<4)com(R=>{g.fillStyle=C.casa;g.fill(R.casa,'evenodd')});
 com((R,e)=>{g.strokeStyle=C.borda;if(es<9){g.lineWidth=(5*gr+2)/e;g.stroke(R.terra)}R.ruas.forEach((r,i)=>{if(es>9&&!i)return;g.lineWidth=(L[i]*gr+2)/e;g.stroke(r)})});
 com((R,e)=>{if(es<9){g.strokeStyle=C.terra;g.lineWidth=5*gr/e;g.stroke(R.terra)}R.ruas.forEach((r,i)=>{if(es>9&&!i)return;g.strokeStyle=C.tom[i];g.lineWidth=L[i]*gr/e;g.stroke(r)});
  if(es<9){g.strokeStyle=C.chao;g.lineCap='butt';g.setLineDash([9*gr/e,4*gr/e]);g.lineWidth=2.6*gr/e;g.stroke(R.chaoB);if(es<5){g.setLineDash([4*gr/e,3.5*gr/e]);g.lineWidth=1.8*gr/e;g.stroke(R.trilha)}g.setLineDash([]);g.lineCap='round'}})}

export function cria(el,o){
 el.innerHTML='<div class="gc"><canvas></canvas></div><canvas class="gl"></canvas><p class="ga" role="status"></p><p class="gk"></p>';
 const[cx,folha,aviso,cred]=el.children,chao=cx.firstChild;let vivo=true,ant=0,pin=0,ang=null,pos=null,fator=o.fator||1,esc=null,solto=null,cen=null,desenho=null,chave='',refaz=0,ultimo=0;const imgs=new Map();
 const imagem=s=>{let i=imgs.get(s);if(!i){i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(o.simbolo(s).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '));i.onload=()=>{chave=''};imgs.set(s,i)}return i};
 // geometria da tela: a pessoa fica embaixo, no meio
 const tela=()=>{const W=el.clientWidth,H=el.clientHeight;return{W,H,ax:W/2,ay:H*.76,d:H*1.4}};
 // chao (pixels, ja girado) para a tela e o contrario
 const vai=(t,X,Y)=>{const s=t.d/(t.d-Y*SE);return[t.ax+X*s,t.ay+Y*CO*s,s]},vem=(t,x,y)=>{const v=y-t.ay,Y=v*t.d/(CO*t.d+v*SE),s=t.d/(t.d-Y*SE);return[(x-t.ax)/s,Y]};
 // metros do roteiro para o chao girado, em volta do centro
 const gira=(x,y)=>{const a=ang*RAD,c=Math.cos(a),s=Math.sin(a),X=(x-cen.x)/esc,Y=-(y-cen.y)/esc;return[X*c+Y*s,-X*s+Y*c]},desgira=(X,Y)=>{const a=ang*RAD,c=Math.cos(a),s=Math.sin(a);return[(X*c-Y*s)*esc,-(X*s+Y*c)*esc]};
 const aoLugar=(t,x,y)=>{const[X,Y]=vem(t,x,y),[mx,my]=desgira(X,Y);return{x:cen.x+mx,y:cen.y+my}};

 // desenha o fundo: um quadrado que cobre o que aparece, com folga, para so refazer de vez em quando
 function fundo(t,q,cor){const cantos=[[0,0],[t.W,0],[0,t.H],[t.W,t.H]].map(([x,y])=>aoLugar(t,x,y)),D=desenho,cobre=D&&D.cor==cor&&D.v==o.mapaOn()&&D.esc/esc<1.5&&D.esc/esc>.62&&cantos.every(p=>Math.abs(p.x-D.x)<D.m&&Math.abs(p.y-D.y)<D.m);
  if(cobre&&!(D.falta&&q-D.q>500))return;if(D&&q-D.q<120)return;
  const x=cantos.reduce((s,p)=>s+p.x,0)/4,y=cantos.reduce((s,p)=>s+p.y,0)/4,r=Math.max(...cantos.map(p=>Math.hypot(p.x-x,p.y-y))),m=(cobre?D.m:r*1.18),X0=cobre?D.x:x,Y0=cobre?D.y:y,es=cobre?D.esc:esc,N=2*m/es,k=Math.min(devicePixelRatio||1,2048/N),n=Math.max(2,Math.round(N*k));
  const C=COR[cor],g=chao.getContext('2d');let falta=0,vis=[];let T=0,cxx=0,cyy=0;
  if(o.mapaOn()){const P=pedacosDe(...o.la(X0,Y0),es,m,m);vis=P.vis;falta=P.falta;T=P.T;cxx=P.cx;cyy=P.cy;const id=vis.map(v=>v[0]+'/'+v[1]).join();if(cobre&&id==D.id){D.q=q;return}vis.id=id}
  if(chao.width!=n){chao.width=chao.height=n}pintaChao(g,n,n,k,es,C,vis,cxx,cyy,T);const nomes=nomesDe(vis,cxx,cyy,T,X0,Y0);
  chao.style.width=chao.style.height=N+'px';desenho={x:X0,y:Y0,m,esc:es,N,cor,v:o.mapaOn(),falta,q,id:vis.id,nomes,tem:vis.length};refaz++}

 function pinta(t,e,cor){const C=COR[cor],r=devicePixelRatio||1,W=t.W,H=t.H;if(folha.width!=Math.round(W*r)||folha.height!=Math.round(H*r)){folha.width=Math.round(W*r);folha.height=Math.round(H*r)}const g=folha.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,W,H);g.lineJoin=g.lineCap='round';
  // o fundo gira e inclina sem ser redesenhado
  if(desenho){const D=desenho,[X,Y]=[(D.x-cen.x)/esc,-(D.y-cen.y)/esc],k=D.esc/esc;cx.style.perspective=t.d+'px';cx.style.perspectiveOrigin=t.ax+'px '+t.ay+'px';chao.style.left=t.ax-D.N/2+'px';chao.style.top=t.ay-D.N/2+'px';chao.style.transform=`rotateX(45deg) rotateZ(${-ang}deg) translate(${X}px,${Y}px) scale(${k})`}
  el.style.background=C.fundo;
  // linha: corta em pedacos para afinar com a distancia. Nada atras da pessoa alem da beira da tela
  const L=o.linha(),YM=vem(t,0,H+60)[1],YL=vem(t,0,-30)[1],XL=vem(t,W+60,0)[0]*1.3,d0=e.d??0,seg=[],larg=Math.max(7,Math.min(13,9/Math.sqrt(esc)));let ax,ay,ad,mao=0;
  const tira=(x0,y0,x1,y1,d,df)=>{if(Math.max(y0,y1)<YL||Math.min(y0,y1)>YM||Math.min(x0,x1)>XL||Math.max(x0,x1)<-XL)return;if(y0>YM){const f=(YM-y0)/(y1-y0);x0+=(x1-x0)*f;y0=YM}if(y1>YM){const f=(YM-y1)/(y0-y1);x1+=(x0-x1)*f;y1=YM}const n=Math.min(60,Math.ceil(Math.hypot(x1-x0,y1-y0)/70));for(let i=0;i<n;i++){const a=vai(t,x0+(x1-x0)*i/n,y0+(y1-y0)*i/n),b=vai(t,x0+(x1-x0)*(i+1)/n,y0+(y1-y0)*(i+1)/n);seg.push([a,b,d+(df-d)*(i+.5)/n<d0-.5,mao])}};
  for(let i=0;i<L.length;i++){const p=L[i],[X,Y]=gira(p.x,p.y);mao=p.m;if(i){const u=ad<d0&&p.d>d0&&e.d!=null?(d0-ad)/(p.d-ad):0;if(u){const X1=ax+(X-ax)*u,Y1=ay+(Y-ay)*u;tira(ax,ay,X1,Y1,ad,d0-1);tira(X1,Y1,X,Y,d0,p.d)}else tira(ax,ay,X,Y,ad,p.d)}ax=X;ay=Y;ad=p.d}
  const risca=(q,c,w)=>{g.strokeStyle=c;for(const[a,b,f]of seg){if(f!=q)continue;g.lineWidth=(larg+w)*Math.max(.3,(a[2]+b[2])/2);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}};
  risca(true,C.beira,5);risca(true,C.feito,0);risca(false,C.beira,6);risca(false,C.ida,0);
  // pedaco desenhado na mao: tracejado laranja
  g.setLineDash([12,12]);g.strokeStyle='#ff8a1f';for(const[a,b,f,m]of seg){if(f||!m)continue;g.lineWidth=larg*Math.max(.3,(a[2]+b[2])/2);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}g.setLineDash([]);
  // setinhas do sentido, so no que falta
  {const passo=Math.max(25,95*esc),em=o.em;let n=0;g.strokeStyle=C.seta;for(let d=Math.ceil((d0+passo*.4)/passo)*passo;d<L.at(-1).d&&n<400;d+=passo,n++){const p=em(d),[X,Y]=gira(p.x,p.y);if(Y<YL||Y>YM||Math.abs(X)>XL)continue;const a=(p.h-ang)*RAD,q=larg*.42,pt=(u,v)=>{const x=X+u*Math.cos(a)-v*Math.sin(a),y=Y+u*Math.sin(a)+v*Math.cos(a);return vai(t,x,y)},A=pt(-q,q*.6),B=pt(0,-q*.6),D=pt(q,q*.6);g.lineWidth=Math.max(.8,2.2*B[2]);g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.lineTo(D[0],D[1]);g.stroke()}}
  // fora do caminho: tracejado ate o ponto mais perto
  if(e.fora&&e.ate){const[a,b]=gira(e.x,e.y),[c,d]=gira(e.ate.x,e.ate.y),q=Math.min(1,b>YM?0:1),P=vai(t,a,Math.min(YM,b)),Q=vai(t,c,Math.max(YL*1.5,Math.min(YM,d)));if(q){g.setLineDash([10,9]);g.lineWidth=5;g.strokeStyle='#ff3b30';g.beginPath();g.moveTo(P[0],P[1]);g.lineTo(Q[0],Q[1]);g.stroke();g.setLineDash([])}}
  // distancia: some no horizonte
  {const s=g.createLinearGradient(0,0,0,H*.2);s.addColorStop(0,C.ceu);s.addColorStop(1,C.ceu+'00');g.fillStyle=s;g.fillRect(0,0,W,H*.2)}
  // nomes de lugar
  const cheio=[];if(desenho&&esc<20)for(const w of desenho.nomes){const[X,Y]=gira(w.x,w.y);if(Y>YM||Y<YL)continue;const[x,y]=vai(t,X,Y);if(x<30||x>W-30||y<H*.12||y>H-12)continue;if(cheio.some(q=>Math.abs(q[0]-x)<110&&Math.abs(q[1]-y)<22))continue;cheio.push([x,y]);g.font=`600 ${w.c=='pico'?13:15}px Geist,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle=C.halo;const tx=(w.c=='pico'?'▲ ':'')+w.n;g.strokeText(tx,x,y);g.fillStyle=C.letra;g.fillText(tx,x,y)}
  // referencias em pe, das mais longe para as mais perto
  const M=[];for(const p of o.refs()){if(e.d!=null&&p.d<d0-12)continue;const l=o.em(p.d),[X,Y]=gira(l.x,l.y);if(Y>YM||Y<YL*.9||Math.abs(X)>XL)continue;M.push([Y,vai(t,X,Y),p])}M.sort((a,b)=>a[0]-b[0]);
  for(const[,[x,y,s],p]of M){const q=Math.max(24,Math.min(50,(p==e.alvo?50:40)*s)),h=q*.42;g.fillStyle='#0f1822';g.strokeStyle=p==e.alvo?'#ffd02e':'#fff';g.lineWidth=2.5;g.beginPath();g.moveTo(x,y);g.lineTo(x-6,y-h);g.lineTo(x+6,y-h);g.closePath();g.fill();g.stroke();g.beginPath();g.roundRect(x-q/2,y-h-q,q,q,q*.24);g.fill();g.stroke();const i=imagem(p.s);if(i.complete&&i.naturalWidth)g.drawImage(i,x-q*.4,y-h-q*.9,q*.8,q*.8)}
  // a melhor tentativa, no Desafio
  if(e.outro){const[X,Y]=gira(e.outro.x,e.outro.y);if(Y<YM&&Y>YL){const[x,y,s]=vai(t,X,Y),k=Math.max(.6,Math.min(1.15,s));g.save();g.translate(x,y);g.scale(k,k*.8);g.fillStyle='#fff';g.beginPath();g.arc(0,0,17,0,7);g.fill();g.fillStyle='#5b6672';g.beginPath();g.arc(0,0,13,0,7);g.fill();g.restore()}}
  // a pessoa
  if(e.x!=null){const[X,Y]=gira(e.x,e.y);if(Y<YM){const[x,y,s]=vai(t,X,Y),k=Math.max(.6,Math.min(1.15,s));g.save();g.translate(x,y);g.scale(k,k*.8);g.fillStyle='#0005';g.beginPath();g.arc(0,5,26,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(0,0,25,0,7);g.fill();g.rotate((e.h==null?0:lisa(ang,e.h))*RAD);g.fillStyle=e.mudo?'#7c8792':'#ff4f00';g.beginPath();g.moveTo(0,-20);g.lineTo(15,15);g.lineTo(0,7);g.lineTo(-15,15);g.closePath();g.fill();g.restore()}}}

 function quadro(q){if(!vivo)return;pin=requestAnimationFrame(quadro);if(document.hidden||!el.clientWidth||q-ant<33)return;const dt=Math.min(.3,(q-ant)/1000);ant=q;const e=o.estado();if(!e)return;const t=tela();if(t.H<60)return;
  // aproxima devagar quando a velocidade muda. fator e o que a pessoa escolheu
  const auto=.42+Math.max(0,Math.min(1,((e.v||0)-2)/26))*1.5,alvo=Math.max(.12,Math.min(60,auto*fator));esc=esc==null?alvo:esc*Math.pow(alvo/esc,Math.min(1,dt*4));
  if(e.x!=null){if(!pos||Math.hypot(e.x-pos.x,e.y-pos.y)>400)pos={x:e.x,y:e.y};else{const f=Math.min(1,dt*5);pos.x+=(e.x-pos.x)*f;pos.y+=(e.y-pos.y)*f}}else pos??={x:o.linha()[0].x,y:o.linha()[0].y};
  if(solto&&q-ultimo>20000){solto=null;o.solto?.(false)}
  const rumo=e.rumo??e.h;if(!solto&&rumo!=null){ang??=rumo;ang=(ang+lisa(ang,rumo)*Math.min(1,dt*2.6)+360)%360}ang??=0;cen=solto||pos;
  const cor=o.cor();fundo(t,q,cor);const k=[t.W,t.H,cor,refaz,ang.toFixed(1),(cen.x/esc).toFixed(0),(cen.y/esc).toFixed(0),(pos.x/esc).toFixed(0),(pos.y/esc).toFixed(0),esc.toPrecision(3),e.d?.toFixed(0),e.h?.toFixed(0),e.fora,e.mudo,e.alvo?.d,e.outro&&(e.outro.x/esc).toFixed(0)+'/'+(e.outro.y/esc).toFixed(0)].join();if(k!=chave){chave=k;pinta(t,{...e,x:e.x==null?null:pos.x,y:pos.y},cor)}
  const a=o.mapaOn()&&desenho&&!desenho.tem?semRede()?'Sem internet e sem mapa guardado. Siga pela linha.':'Carregando o mapa':'';if(aviso.textContent!=a)aviso.textContent=a;
  const c=o.mapaOn()?CREDITO:'';if(cred.dataset.c!=c){cred.dataset.c=c;cred.innerHTML=c}cred.className='gk '+cor;aviso.className='ga '+cor}
 const zoom=k=>{fator=Math.max(.3,Math.min(40,fator*k));ultimo=performance.now();o.guardaFator?.(fator)},larga=()=>{if(!solto){solto={x:cen.x,y:cen.y};o.solto?.(true)}ultimo=performance.now()};
 // dedos: um arrasta, dois aproximam
 const D=new Map();let mov=0;folha.onpointerdown=e=>{folha.setPointerCapture?.(e.pointerId);if(!D.size)mov=0;D.set(e.pointerId,[e.offsetX,e.offsetY])};
 folha.onpointermove=e=>{const a=D.get(e.pointerId);if(!a||!cen)return;const n=[e.offsetX,e.offsetY],t=tela();if(D.size==1){mov+=Math.hypot(n[0]-a[0],n[1]-a[1]);if(mov>9){larga();const lim=y=>Math.max(t.H*.12,y),p=aoLugar(t,a[0],lim(a[1])),q=aoLugar(t,n[0],lim(n[1]));solto.x+=p.x-q.x;solto.y+=p.y-q.y}}else{mov=99;const b=[...D].find(q=>q[0]!=e.pointerId)[1],h=Math.hypot;zoom(Math.max(.5,Math.min(2,h(a[0]-b[0],a[1]-b[1])/Math.max(10,h(n[0]-b[0],n[1]-b[1])))))}D.set(e.pointerId,n)};
 folha.onpointerup=folha.onpointercancel=e=>D.delete(e.pointerId);folha.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.2:.83)};
 pin=requestAnimationFrame(quadro);
 return{zoom,volta(){solto=null;fator=1;o.guardaFator?.(1);o.solto?.(false)},fecha(){vivo=false;cancelAnimationFrame(pin);el.innerHTML='';imgs.clear()},teste:{get e(){return{esc,ang,cen,pos,solto,fator,desenho,refaz}},vai:(x,y)=>vai(tela(),...gira(x,y)),vem:(x,y)=>aoLugar(tela(),x,y)}}}

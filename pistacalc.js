// ScanLivre: contas da tela Pista. Sem tela e sem sensor, para poder testar separado.
// GPS g: {t,x,y,v,h,a}. t em ms no relogio do GPS, x para leste e y para norte em metros, v em m/s, h em graus, a = hora da chegada no celular.
// Movimento m: {t,e,r,f}. t no relogio do celular, e = etapa de calibracao, r e f = aceleracao no plano do chao, em m/s2, ainda sem saber onde e a frente do carro.
const PistaCalc=(()=>{
const RAD=Math.PI/180,G=9.80665,VOLTA=40075016;
const local=(la0,lo0)=>{const k=VOLTA/360,c=Math.cos(la0*RAD);return{x:(la,lo)=>[(lo-lo0)*k*c,(la-la0)*k],la:(x,y)=>[la0+y/k,lo0+x/(k*c)]}};
const dif=(a,b)=>((b-a+540)%360+360)%360-180;
const antes=(a,t)=>{let l=0,h=a.length;while(l<h){const m=l+h>>1;a[m].t<=t?l=m+1:h=m}return l-1};
const FURO=3500; // sem GPS por mais que isso, o trecho nao vale

// ---------- posicao entre dois pontos do GPS: curva suave que respeita velocidade e direcao ----------
function entre(a,b,u){const T=(b.t-a.t)/1000,v=a.v+(b.v-a.v)*u;let x,y;
 if(T<=FURO/1000&&a.h!=null&&b.h!=null&&a.v>2&&b.v>2){const u2=u*u,u3=u2*u,h1=u3-2*u2+u,h2=-2*u3+3*u2,h3=u3-u2,q=p=>[Math.sin(p.h*RAD)*p.v*T,Math.cos(p.h*RAD)*p.v*T],[ax,ay]=q(a),[bx,by]=q(b);x=a.x+(b.x-a.x)*h2+ax*h1+bx*h3;y=a.y+(b.y-a.y)*h2+ay*h1+by*h3}
 else{x=a.x+(b.x-a.x)*u;y=a.y+(b.y-a.y)*u}
 return{t:a.t+(b.t-a.t)*u,x,y,v}}
function denso(g,t0,t1,passo=100){const o=[];let i=Math.max(0,antes(g,t0)),d=0;for(let t=t0;;t=Math.min(t1,t+passo)){while(i<g.length-2&&g[i+1].t<=t)i++;const a=g[i],b=g[i+1];if(!b)break;const p=entre(a,b,Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t))));p.t=t;const u=o.at(-1);if(u)d+=Math.hypot(p.x-u.x,p.y-u.y);p.d=d;o.push(p);if(t>=t1)break}return o}

// ---------- linha de chegada e voltas ----------
// linha: {x,y,h}. So conta passando no mesmo sentido, ate 15 m para cada lado
function cruza(a,b,L){const s=Math.sin(L.h*RAD),c=Math.cos(L.h*RAD),fr=p=>(p.x-L.x)*s+(p.y-L.y)*c,la=p=>(p.x-L.x)*c-(p.y-L.y)*s,A=fr(a),B=fr(b);if(!(A<0&&B>=0)||b.t-a.t>FURO)return null;
 const dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy);if(n<.5||(dx*s+dy*c)/n<.5)return null;
 let l=0,h=1;for(let k=0;k<18;k++){const m=(l+h)/2;fr(entre(a,b,m))<0?l=m:h=m}const p=entre(a,b,h);return Math.abs(la(p))<=15?p.t:null}
function voltas(g,L){if(!L)return{l:[],t0:null};const c=[];let d=1e9;for(let i=1;i<g.length;i++){d+=Math.hypot(g[i].x-g[i-1].x,g[i].y-g[i-1].y);const t=cruza(g[i-1],g[i],L);if(t!=null&&(!c.length||t-c.at(-1)>10000&&d>100)){c.push(t);d=0}}
 const l=[];for(let i=1;i<c.length;i++){let ok=true;for(let k=Math.max(1,antes(g,c[i-1]));k<g.length&&g[k-1].t<c[i];k++)if(g[k].t-g[k-1].t>FURO)ok=false;l.push({n:i,a:c[i-1],b:c[i],ms:c[i]-c[i-1],ok})}
 // volta com parada ou bem mais lenta que as outras nao entra na comparacao de curvas
 const m=l.filter(x=>x.ok).map(x=>x.ms).sort((a,b)=>a-b)[0];for(const x of l)x.lenta=x.ms>m*1.35;return{l,t0:c.length?c.at(-1):null}}
const melhor=l=>l.filter(x=>x.ok).reduce((a,b)=>!a||b.ms<a.ms?b:a,null);

// ---------- comparar duas voltas pelo lugar da pista, e nao pela distancia rodada ----------
function perto(p,D,j,alc){let mi=1e9,mt=null,mj=j;for(let k=j;k<D.length-1&&D[k].d-D[j].d<=alc;k++){const a=D[k],b=D[k+1],dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy||1e-9,u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/n)),e=Math.hypot(p.x-a.x-dx*u,p.y-a.y-dy*u);if(e<mi){mi=e;mt={t:a.t+(b.t-a.t)*u,d:a.d+(b.d-a.d)*u,v:a.v+(b.v-a.v)*u};mj=k}}return mt&&{...mt,e:mi,j:mj}}
// para cada estacao da referencia, a hora em que a outra volta passou ali
function alinha(R,D){const o=[],k=D.at(-1).d/R.at(-1).d;let j=0,ut=0;for(let i=0;i<R.length;i++){if(!i){o.push({t:0,v:D[0].v,d:0});continue}if(i==R.length-1){o.push({t:D.at(-1).t-D[0].t,v:D.at(-1).v,d:D.at(-1).d});continue}
 while(j<D.length-2&&D[j].d<R[i].d*k-25)j++;const q=perto(R[i],D,j,50);if(!q||q.e>30)return null;ut=Math.max(ut,q.t-D[0].t);o.push({t:ut,v:q.v,d:q.d})}return o}

// ---------- curvas: onde a velocidade cai na volta de referencia ----------
function curvas(R){const v=R.map((p,i)=>{let s=0,n=0;for(let k=Math.max(0,i-6);k<=Math.min(R.length-1,i+6);k++){s+=R[k].v;n++}return s/n}),o=[];
 // sobe e desce: um minimo so vale se a velocidade cai antes e sobe depois pelo menos 7%
 let ma=v[0],mi=v[0],im=0,desce=false;for(let i=1;i<v.length;i++){if(desce){if(v[i]<mi){mi=v[i];im=i}else if(v[i]>mi*1.07+.3){o.push(im);desce=false;ma=v[i]}}else{if(v[i]>ma)ma=v[i];else if(v[i]<ma*.93-.3){desce=true;mi=v[i];im=i}}}
 const c=o.filter(i=>i>5&&i<v.length-5);return c.map((i,k)=>{const ini=k?corte(v,c[k-1],i):0,fim=k<c.length-1?corte(v,i,c[k+1]):v.length-1;return{n:k+1,i,ini,fim}})}
const corte=(v,a,b)=>{let m=a;for(let i=a;i<=b;i++)if(v[i]>v[m])m=i;return m};

// ---------- forca G ----------
// GPS sozinho: frente pela mudanca de velocidade, lado pela mudanca de direcao
function gGps(g){const o=[];for(let i=1;i<g.length;i++){const a=g[i-1],b=g[i],T=(b.t-a.t)/1000;if(T<=0||T>FURO/1000)continue;const v=(a.v+b.v)/2;o.push({t:(a.t+b.t)/2,a:a.t,b:b.t,f:(b.v-a.v)/T,r:v>2.5&&a.h!=null&&b.h!=null?v*dif(a.h,b.h)*RAD/T:0})}return o}
// diferenca entre os relogios do celular e do GPS: a menor demora vista
const relogio=g=>g.reduce((s,p)=>Math.min(s,p.a-p.t),1/0);
// descobre para que lado o celular esta virado: gira a aceleracao dele ate bater com a do GPS. Testa atrasos, porque o GPS demora a responder
function aprende(g,m){const R=gGps(g),rel=relogio(g),ep={};if(R.length<6||m.length<40)return ep;
 const S=[[0,0]];for(const p of m)S.push([S.at(-1)[0]+p.r,S.at(-1)[1]+p.f]);
 for(const e of new Set(m.map(p=>p.e))){let me=null;for(let at=-1000;at<=3500;at+=100){let re=0,im=0,A=0,B=0,n=0;for(const q of R){const i=antes(m,q.a+rel-at)+1,j=antes(m,q.b+rel-at)+1;if(j-i<3||m[i].e!=e||m[j-1].e!=e)continue;const r=(S[j][0]-S[i][0])/(j-i),f=(S[j][1]-S[i][1])/(j-i);A+=r*r+f*f;B+=q.r*q.r+q.f*q.f;re+=r*q.r+f*q.f;im+=f*q.r-r*q.f;if(Math.hypot(q.r,q.f)>.7)n++}
   const c=Math.hypot(re,im)/(Math.sqrt(A*B)||1);if(!me||c>me.c)me={c,n,ang:Math.atan2(im,re),at}}
  if(me&&(!ep.dg||me.n>ep.dg.n))Object.defineProperty(ep,'dg',{value:{c:me.c,n:me.n,at:me.at},configurable:true});if(me&&me.n>=8&&me.c>.6)ep[e]=me}return ep}
const vira=(p,ang)=>{const c=Math.cos(ang),s=Math.sin(ang);return[(p.r*c+p.f*s)/G,(p.f*c-p.r*s)/G]};
// serie final em g: r positivo na curva para a direita, f positivo acelerando. No relogio do GPS
function serieG(g,m){const ep=aprende(g,m),rel=relogio(g);let o=[],bom=0;const at=Object.values(ep)[0]?.at||0;for(const p of m){const e=ep[p.e];if(!e)continue;const[r,f]=vira(p,e.ang);o.push({t:p.t-rel+at,r,f});bom++}
 const fonte=m.length&&bom>m.length*.6?'celular':'gps';if(fonte=='gps'){const z=gGps(g).filter(p=>p.b-p.a>400),m3=(k,i)=>[z[i-1],z[i],z[i+1]].map(p=>(p||z[i])[k]).sort((a,b)=>a-b)[1];o=z.map((p,i)=>({t:p.t,r:m3('r',i)/G,f:m3('f',i)/G}))}else o=media(o,3);return{o,fonte,dg:m.length?{n:m.length,pos:new Set(m.map(p=>p.e)).size,...(ep.dg||{})}:null}}
function media(o,k){return o.map((p,i)=>{let r=0,f=0,w=0,n=0;for(let j=Math.max(0,i-k);j<=Math.min(o.length-1,i+k);j++)if(Math.abs(o[j].t-p.t)<500){r+=o[j].r;f+=o[j].f;w+=o[j].w||0;n++}return{t:p.t,r:r/n,f:f/n,w:w/n}})}
function gEm(o,t){const i=antes(o,t),a=o[i],b=o[i+1];if(!a||!b)return a||b||{r:0,f:0};if(b.t-a.t>FURO)return{r:0,f:0};const u=(t-a.t)/(b.t-a.t);return{r:a.r+(b.r-a.r)*u,f:a.f+(b.f-a.f)*u}}
function maximos(o,a=-1/0,b=1/0){const m={ac:0,fr:0,di:0,es:0};for(const p of o){if(p.t<a||p.t>b)continue;m.ac=Math.max(m.ac,p.f);m.fr=Math.max(m.fr,-p.f);m.di=Math.max(m.di,p.r);m.es=Math.max(m.es,-p.r)}return m}

// onde comecou a frear antes da curva
function freada(D,C,o){const lim=-.12;let k=C.i;while(k>C.ini&&gEm(o,D(k).t).f>lim)k--;if(k<=C.ini)return null;while(k>C.ini&&gEm(o,D(k).t).f<=lim)k--;return D(k).d}

// ---------- analise de uma sessao de voltas ----------
function analisaVoltas(g,L,o,fonte,V0){const V=V0||voltas(g,L),l=V.l,b=melhor(l);if(!b)return{l,b:null,C:[],S:[]};
 // sem GPS as voltas ja vem alinhadas ponto a ponto com a pista aprendida
 const lado=x=>V0.pista.map((q,i)=>({t:x.a+x.mapa[i],x:q.x,y:q.y,v:V0.v(x.a+x.mapa[i]),d:q.d})),R=V0?lado(b):denso(g,b.a,b.b),C=curvas(R);
 for(const x of l){x.D=x==b?R:V0?lado(x):denso(g,x.a,x.b);x.al=x==b||V0&&x.ok&&!x.lenta?x.D.map(p=>({t:p.t-x.a,v:p.v,d:p.d})):x.ok&&!x.lenta&&!V0?alinha(R,x.D):null;x.vm=x.D.reduce((s,p)=>Math.max(s,p.v),0);
  if(x.al)x.tr=C.map(c=>{let v=1e9;for(let i=c.ini;i<=c.fim;i++)v=Math.min(v,x.al[i].v);return{ms:x.al[c.fim].t-x.al[c.ini].t,v,fr:freada(i=>({t:x.al[i].t+x.a,d:R[i].d}),c,o)}})}
 // volta ideal: a soma dos melhores trechos
 const ideal=C.length?C.reduce((s,c,k)=>s+Math.min(...l.filter(x=>x.tr).map(x=>x.tr[k].ms)),0):null;const A={l,b,R,C,ideal,fonte};A.S=setores(A);if(A.S.length)A.ideal=A.S.reduce((s,q)=>s+q.b,0);return A}
// tres setores automaticos: a divisa cai no ponto mais rapido entre duas curvas, perto de cada terco da volta. Com menos de 3 curvas, cada curva e um setor
function setores(A){const{C,R,l}=A,n=Math.min(3,C.length);if(n<2)return[];const dv=C.slice(0,-1).map(c=>c.fim),fins=[];for(let k=1;k<n;k++){const alvo=R.at(-1).d*k/n,liv=dv.filter((i,j)=>i>(fins.at(-1)??0)&&dv.length-j>=n-k);fins.push(liv.reduce((a,b)=>Math.abs(R[b].d-alvo)<Math.abs(R[a].d-alvo)?b:a))}fins.push(R.length-1);
 const S=fins.map((f,k)=>({n:k+1,ini:k?fins[k-1]:0,fim:f}));for(const x of l)if(x.al)x.st=S.map(q=>x.al[q.fim].t-x.al[q.ini].t);for(const[k,q]of S.entries())q.b=Math.min(...l.filter(x=>x.st).map(x=>x.st[k]));return S}
// bateria de kart: quem manda e a parada no grid. O tempo combinado e so uma referencia, porque a classificacao pode durar 4 ou 7 minutos.
// g: [{t,v}]. mi: quanto tempo parado conta como parada. Devolve a fase de agora e os horarios
function fases(g,t0,q,c,mi=8000){const r={fase:'quali',ini:t0,fimQ:null,lar:null,fimC:null,certo:true};if(t0==null||!g.length)return r;const P=[],u=g.at(-1).t;let p=null;for(let i=Math.max(0,antes(g,t0));i<g.length;i++){const x=g[i];if(x.v<.8)p??=x.t;else if(x.v>2&&p!=null){if(x.t-p>=mi)P.push({a:p,b:x.t});p=null}}if(p!=null&&u-p>=mi)P.push({a:p,b:null});
 // rodada ou batida tambem para o kart: parada curta so vale perto do fim, e a do grid costuma ser longa
 let k=P.findIndex(x=>{const d=(x.b??u)-x.a,e=x.a-t0;return e>=q*.75&&d>=mi||e>=q*.4&&d>=25000});
 if(k<0){if(u>t0+q*2.2){r.fase='corrida';r.fimQ=r.lar=t0+q;r.certo=false}else return r}else{r.fimQ=P[k].a;
  // andar um pouco e parar de novo e arrumar o grid: a largada e a ultima saida
  while(P[k].b!=null&&P[k+1]&&P[k+1].a-P[k].b<60000)k++;if(P[k].b==null){r.fase='grid';return r}r.lar=P[k].b;r.fase='corrida'}
 const f=P.find(x=>x.a>=r.lar+c*.6&&(x.b??u)-x.a>=20000);if(f){r.fase='fim';r.fimC=f.a}return r}
// frases de cada curva. Com volta melhor: contra ela. Na propria melhor: contra o melhor trecho das outras
function frases(A,x){if(!x.tr)return[];return A.C.map((c,k)=>{let y=A.b;if(x==y)y=A.l.filter(z=>z.tr&&z!=x).reduce((a,b)=>!a||b.tr[k].ms<a.tr[k].ms?b:a,null);if(!y)return null;const p=x.tr[k],q=y.tr[k],dv=(p.v-q.v)*3.6,min=A.fonte=='celular'?5:20,df=p.fr!=null&&q.fr!=null?p.fr-q.fr:0;
  return{c,ms:p.ms-q.ms,contra:y.n,dv:Math.abs(dv)>=1.5?dv:0,df:Math.abs(df)>=min&&Math.abs(df)<80?df:0}}).filter(Boolean)}

// cor de cada setor: roxo = melhor da sessao, verde = melhorou da volta anterior, amarelo = piorou
const corSetor=(ms,b,ant)=>b==null||ms<=b+.5?'roxo':ant!=null&&ms<ant?'verde':'amarelo';

// ---------- sem GPS: a pista e reconhecida pela sequencia de curvas ----------
// O giroscopio da a velocidade de giro. A cada volta a mesma sequencia se repete: primeiro acha de quanto em quanto tempo ela volta,
// guarda uma volta como molde e depois acompanha em que ponto do molde o kart esta (Viterbi, com o molde fechado em circulo).
const PM=50,PS=100; // molde a 20 por segundo, sinal a 10 por segundo
const suaviza=(x,k)=>{const n=x.length,s=new Float64Array(n+1);for(let i=0;i<n;i++)s[i+1]=s[i]+x[i];return Float32Array.from(x,(_,i)=>{const a=Math.max(0,i-k),b=Math.min(n,i+k+1);return(s[b]-s[a])/(b-a)})};
function periodo(w,todo){const n=w.length;if(n<240)return null;const x=suaviza(w,7),ac=new Float64Array(n+1);for(let i=0;i<n;i++)ac[i+1]=ac[i]+w[i]*PS/1000;const c=[];
 for(let L=120;L<=Math.min(2400,n>>1);L++){const de=todo?L:Math.max(L,n-(L*2.5|0)),pa=Math.max(2,Math.floor((n-de)/900));let xy=0,xx=0,yy=0,k=0;for(let i=de;i<n;i+=pa){const a=x[i],b=x[i-L];xy+=a*b;xx+=a*a;yy+=b*b;k++}
  // numa volta inteira o kart da 360 graus certos, comecando de qualquer lugar. Isso separa a volta de meia pista parecida
  const re=[];for(let j=0;j<9;j++){const i=Math.round(de+(n-de)*j/8),g=Math.abs(ac[i]-ac[i-L])/RAD;re.push(Math.abs(g-360*Math.round(g/360)))}re.sort((a,b)=>a-b);c.push(xx/k>.004&&re[4]<24&&re[6]<50?xy/(Math.sqrt(xx*yy)||1):0)}
 let m=0;for(const q of c)m=Math.max(m,q);if(m<(todo?.5:.7))return null;for(let i=1;i<c.length-1;i++)if(c[i]>m*.9&&c[i]>=c[i-1]&&c[i]>=c[i+1]){let k=i;for(let j=i;j<Math.min(c.length,i*1.06+8);j++)if(c[j]>c[k])k=j;return{L:k+120,c:c[k]}}return null}
function giro(){const w=[],T=[];let mo=null,cu=null,ou=null,vo=[],pu=[],se=0,sn=0,st=0,t0=null,F=0,sg=1;
 const passo=x=>{const N=mo.length,n=new Float32Array(N),v=new Uint8Array(N);let g=1/0,gi=0;for(let i=0;i<N;i++)if(cu[i]<g){g=cu[i];gi=i}
  for(let i=0;i<N;i++){let m=g+14,k=9;for(let j=0;j<5;j++){const q=cu[i-j<0?i-j+N:i-j]+PE[j];if(q<m){m=q;k=j}}const d=(x-mo[i])/sg;n[i]=m-g+Math.min(9,d*d);v[i]=k}cu=n;vo.push(v);pu.push(gi)},PE=[.9,.22,0,.22,.9];
 const usa=m=>{mo=m;const n=m.length;let s=0;for(const q of m)s+=q*q;sg=Math.max(.06,Math.sqrt(s/n)*.3);cu=new Float32Array(n);vo=[];pu=[];for(const x of w)passo(x)};
 // caminho do comeco ate agora: posicao no molde sem voltar a zero, e onde se perdeu
 const caminho=()=>{const n=w.length,N=mo.length,P=new Float64Array(n),salto=new Uint8Array(n);let i=0;for(let k=1;k<N;k++)if(cu[k]<cu[i])i=k;const d=new Int32Array(n);let f=i;for(let t=n-1;t>=0;t--){const k=vo[t][i];if(k==9){salto[t]=1;const a=pu[t];let q=i-a;while(q<-N/2)q+=N;while(q>N/2)q-=N;d[t]=q;i=a}else{d[t]=k;i=(i-k+N)%N}}let p=i;for(let t=0;t<n;t++){p+=d[t];P[t]=p}return{P,salto,f}};
 return{w,T,get molde(){return mo},usa,caminho,get base(){return t0},
  poe(t,x){t0??=t;if(sn&&t-st>=PS){const k=Math.min(50,Math.floor((t-st)/PS));for(let j=0;j<k;j++){w.push(se/sn);T.push(st+=PS);if(mo)passo(se/sn)}se=sn=0}if(!sn&&!w.length)st=t;se+=x;sn++},
  aprende(q,s){q??=periodo(w);if(!q)return!!mo;if(mo&&s==null&&Math.abs(mo.length/2-q.L)<q.L*.12)return true;const n=w.length;s??=Math.max(0,n-q.L-(q.L>>2));const x=suaviza(w,2),N=q.L*2,m=new Float32Array(N);for(let i=0;i<N;i++){const u=s+i/2,k=Math.floor(u),f=u-k;m[i]=x[Math.min(n-1,k)]*(1-f)+x[Math.min(n-1,k+1)]*f}
   // fecha o molde: o fim encontra o comeco sem degrau
   usa(m);return true}}}
// voltas a partir do caminho. fase = lugar da chegada no molde
function voltasGiro(G,fase){if(!G.molde)return null;const N=G.molde.length,{P,salto}=G.caminho(),n=P.length,s=suaviza(P,6),T=G.T;for(let i=1;i<n;i++)if(s[i]<s[i-1])s[i]=s[i-1];
 const quandoP=(p,de=0)=>{let l=de,h=n-1;while(l<h){const m=l+h>>1;s[m]<p?l=m+1:h=m}if(!l)return T[0];const a=s[l-1],b=s[l];return T[l-1]+(b>a?Math.max(0,Math.min(1,(p-a)/(b-a))):0)*(T[l]-T[l-1])},l=[];
 // a ultima posicao ainda pode mudar com o que vem depois: espera 1,2 s
 const lim=s[Math.max(0,n-13)],M=Math.round(N/2);let k=Math.ceil((s[0]-fase)/N),ini=null;for(;fase+k*N<=lim;k++){const t=quandoP(fase+k*N);if(ini!=null){const a=Math.max(0,Math.round((ini-T[0])/PS)),b=Math.min(n-1,Math.round((t-T[0])/PS));let ok=true;for(let i=a;i<=b;i++)if(salto[i])ok=false;let e=0,q=0;for(let i=a;i<=b;i++){const z=((Math.round(P[i])%N)+N)%N;e+=(G.w[i]-G.molde[z])**2;q+=G.molde[z]**2}if(e>q*.45)ok=false;
   const mapa=new Float64Array(M+1);for(let i=0;i<=M;i++)mapa[i]=quandoP(fase+(k-1+i/M)*N)-ini;l.push({n:l.length+1,a:ini,b:t,ms:t-ini,ok,mapa})}ini=t}
 const m=l.filter(x=>x.ok).map(x=>x.ms).sort((a,b)=>a-b)[0];for(const x of l)x.lenta=x.ms>m*1.35;return{l,t0:ini,agora:s[n-1]??0,P:s,T,N,M,fase,k}}
const faseEm=(G,t)=>{const{P}=G.caminho(),i=Math.max(0,Math.min(P.length-1,Math.round((t-G.T[0])/PS))),N=G.molde.length;return((P[i]%N)+N)%N};
// lado do celular sem GPS: na curva, a forca para o lado acompanha o giro
function ladoGiro(m){const ep={};for(const p of m){const q=ep[p.e]??={r:0,f:0,a:0,w:0};q.r+=p.r*p.w;q.f+=p.f*p.w;q.a+=p.r*p.r+p.f*p.f;q.w+=p.w*p.w}const o={};for(const e in ep){const q=ep[e],c=Math.hypot(q.r,q.f)/(Math.sqrt(q.a*q.w)||1);if(c>.35&&q.w>2)o[e]={ang:Math.atan2(q.f,q.r),c}}return o}
// velocidade estimada: na curva, forca lateral dividida pelo giro; entre as curvas, soma a aceleracao
function velGiro(){let v=0,va=30;return(f,r,w,dt,som)=>{v=Math.max(0,v+f*G*dt);va+=dt*3.5;if(Math.abs(w)>.3){const z=r*G/w,s=(1.6/Math.abs(w))**2;if(z>0&&z<60){const k=va/(va+s);v+=(z-v)*k;va*=1-k}}if(som!=null){const e=som-v,s=1.4;if(e*e<va*9+30){const k=va/(va+s);v+=e*k;va*=1-k}}else if(Math.abs(w)<.02&&Math.abs(f)<.03&&Math.abs(r)<.03)v*=1-dt*.15;return v}}
// kart nao tem marcha: a velocidade e a nota do motor vezes um numero. Descobre esse numero sozinho, e so usa se os dois andarem juntos
function ligaSom(so,v1,som){if(!som||som.length<200)return null;const a=[],b=[];for(const p of som){if(p.c<12)continue;const i=antes(so,p.t);if(i<0||Math.abs(so[i].t-p.t)>300||v1[i]<5)continue;a.push(v1[i]);b.push(p.f)}if(a.length<150)return null;const n=a.length,me=x=>x.reduce((s,v)=>s+v,0)/n,ma=me(a),mb=me(b);let xy=0,xx=0,yy=0;for(let i=0;i<n;i++){xy+=(a[i]-ma)*(b[i]-mb);xx+=(a[i]-ma)**2;yy+=(b[i]-mb)**2}const c=xy/(Math.sqrt(xx*yy)||1),k=a.map((v,i)=>v/b[i]).sort((x,y)=>x-y);const q=x=>k[Math.floor(x*(n-1))];return c>.55&&q(.75)/q(.25)<1.35?{k:q(.5),c}:null}
function analisaGiro(m,marca,fase0,som){const G0=giro();for(const p of m)G0.poe(p.t,p.w);const ep=ladoGiro(m),o=[];for(const p of m){const e=ep[p.e];if(e){const[r,f]=vira(p,e.ang);o.push({t:p.t,r,f,w:p.w})}}
 // celular parado o tempo todo: nao da para saber qual lado e a frente, mas a gravacao (e o som) precisa abrir
 if(!o.length)for(const p of m)o.push({t:p.t,r:0,f:0,w:p.w});
 const so=media(o,3),s2=media(o,7),v1=[];{const a=velGiro();let u=null;for(let i=0;i<so.length;i++){v1.push(a(s2[i].f,s2[i].r,s2[i].w,u?Math.min(.2,(so[i].t-u)/1000):.05));u=so[i].t}}
 const li=ligaSom(so,v1,som);if(li){const a=velGiro();let u=null,j=0;for(let i=0;i<so.length;i++){while(j<som.length-1&&som[j+1].t<=so[i].t)j++;const p=som[j],z=Math.abs(p.t-so[i].t)<200&&p.c>12?p.f*li.k:null;v1[i]=a(s2[i].f,s2[i].r,s2[i].w,u?Math.min(.2,(so[i].t-u)/1000):.05,z);u=so[i].t}}
 // aprende com a sessao inteira: usa como molde a volta que mais se parece com a vizinha
 const w=G0.w,q=periodo(w,true);if(!q)return{o:so,l:[],g:pontos(m,so,v1,null)};
 {const x=suaviza(w,7),L=q.L;let me=0,mi=-1;for(let i=L;i+L<w.length;i+=40){let xy=0,xx=0,yy=0;for(let j=0;j<L;j+=2){const a=x[i+j],b=x[i+j-L];xy+=a*b;xx+=a*a;yy+=b*b}const c=xy/(Math.sqrt(xx*yy)||1);if(c>mi){mi=c;me=i}}G0.aprende(q,Math.min(me,w.length-L-1))}
 // segunda passada com a media de todas as voltas
 for(let r=0;r<2;r++){const{P,salto}=G0.caminho(),N=G0.molde.length,s=new Float64Array(N),n=new Float64Array(N);for(let i=1;i<P.length;i++){if(salto[i]||P[i]-P[i-1]<1)continue;for(let z=Math.floor(P[i-1])+1;z<=P[i];z++){const q=((z%N)+N)%N;s[q]+=w[i];n[q]++}}G0.usa(Float32Array.from(s,(x,i)=>n[i]?x/n[i]:G0.molde[i]))}
 const fase=fase0??(marca!=null&&marca>=G0.T[0]?faseEm(G0,marca):0),V=voltasGiro(G0,fase);if(marca!=null)V.l=V.l.filter(x=>x.a>marca-3000);V.l.forEach((x,i)=>x.n=i+1);const bons=V.l.filter(x=>x.ok&&!x.lenta),vT=t=>{const i=Math.max(0,antes(so,t));return v1[i]||0};
 // desenho da pista: velocidade media e direcao em cada ponto, fechando o circuito
 const M=V.M,vm=new Float64Array(M+1),dt=new Float64Array(M+1);for(let i=0;i<=M;i++){for(const x of bons){vm[i]+=vT(x.a+x.mapa[i]);dt[i]+=i?(x.mapa[i]-x.mapa[i-1])/1000:0}vm[i]=Math.max(1.5,vm[i]/(bons.length||1));dt[i]/=bons.length||1}
 const h=[0];for(let i=1;i<=M;i++)h.push(h[i-1]+G0.molde[Math.floor((fase+i/M*V.N)%V.N)]*dt[i]);const alvo=Math.round(h[M]/(2*Math.PI))*2*Math.PI,er=h[M]-alvo,pt=[{x:0,y:0,d:0}];for(let i=1;i<=M;i++){const a=h[i]-er*i/M,q=pt[i-1],z=vm[i]*dt[i];pt.push({x:q.x+Math.sin(a)*z,y:q.y+Math.cos(a)*z,d:q.d+z})}const ex=pt[M].x,ey=pt[M].y,D=pt[M].d;for(const q of pt){q.x-=ex*q.d/D;q.y-=ey*q.d/D}
 V.som=li;V.pista=pt;V.v=vT;V.erro=Math.hypot(ex,ey)/D;V.comp=D;V.o=so;V.g=pontos(m,so,v1,V);return V}
// pontos no lugar dos do GPS, para o mapa e o arquivo
function pontos(m,so,v1,V){const o=[];if(!so.length)return o;const t0=so[0].t,t1=so.at(-1).t;let x=0,y=0,h=0,j=0;for(let t=t0;t<=t1;t+=200){while(j<so.length-1&&so[j].t<t){j++}const v=v1[j]||0;if(V){const i=Math.max(0,Math.min(V.P.length-1,Math.round((t-V.T[0])/PS))),u=(((V.P[i]-V.fase)%V.N)+V.N)%V.N/V.N,q=V.pista[Math.round(u*V.M)];o.push({t,x:q.x,y:q.y,v,h:null,a:t,u})}else{h+=(so[j].w||0)*.2;x+=Math.sin(h)*v*.2;y+=Math.cos(h)*v*.2;o.push({t,x,y,v,h:null,a:t})}}return o}

// ---------- GPS e movimento juntos ----------
// O GPS diz onde o carro esta uma vez por segundo; o giroscopio e o acelerometro dizem o que aconteceu no meio.
// Filtro de Kalman para a frente e suavizador para tras (RTS). Estado: x, y, direcao, velocidade e o erro fixo dos dois sensores.
function junta(g,m,ep0){const i0=g.findIndex(p=>p.h!=null&&p.v>3);let ep=aprende(g,m);if(!Object.keys(ep).length&&ep0)ep=ep0;if(i0<0||!Object.keys(ep).length||g.at(-1).t-g[0].t>45*6e4)return null;const rel=relogio(g),o=[];for(const p of m){const e=ep[p.e];if(e){const[,f]=vira(p,e.ang);o.push({t:p.t-rel+e.at,f:f*G,w:p.w})}}if(o.length<200)return null;
 const mul=(A,B)=>{const C=new Float64Array(36);for(let i=0;i<6;i++)for(let k=0;k<6;k++){const a=A[i*6+k];if(a)for(let j=0;j<6;j++)C[i*6+j]+=a*B[k*6+j]}return C},tr=A=>{const C=new Float64Array(36);for(let i=0;i<6;i++)for(let j=0;j<6;j++)C[j*6+i]=A[i*6+j];return C},
 inv=A=>{const M=[];for(let i=0;i<6;i++)M.push([...A.slice(i*6,i*6+6),...Array.from({length:6},(_,j)=>i==j?1:0)]);for(let c=0;c<6;c++){let p=c;for(let r=c+1;r<6;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];const d=M[c][c]||1e-12;for(let j=0;j<12;j++)M[c][j]/=d;for(let r=0;r<6;r++)if(r!=c){const f=M[r][c];if(f)for(let j=0;j<12;j++)M[r][j]-=f*M[c][j]}}const C=new Float64Array(36);for(let i=0;i<6;i++)for(let j=0;j<6;j++)C[i*6+j]=M[i][j+6];return C},wr=a=>Math.atan2(Math.sin(a),Math.cos(a)),SP=2.6;
 const p0=g[i0],st=[];let x=[p0.x,p0.y,p0.h*RAD,p0.v,0,0],P=new Float64Array(36);[4,4,.05,1,.0004,.04].forEach((v,i)=>P[i*7]=v);let k=i0+1,j=Math.max(0,antes(o,p0.t)),t=p0.t;st.push({t,x:[...x],P:P.slice(),xp:x,Pp:P,F:null});
 while(k<g.length){const t2=Math.min(t+100,g[k].t),dt=(t2-t)/1000;let f=0,w=0,n=0;while(j<o.length&&o[j].t<=t2){if(o[j].t>t-60){f+=o[j].f;w+=o[j].w;n++}j++}if(n){f/=n;w/=n}else if(o[j-1]&&t2-o[j-1].t<250){f=o[j-1].f;w=o[j-1].w;n=1}
  const a=(n?f:0)-x[5],q=(n?w:0)-x[4],h=x[2]+q*dt/2,v=Math.max(0,x[3]+a*dt),vm=(x[3]+v)/2,F=new Float64Array(36);for(let i=0;i<6;i++)F[i*7]=1;F[2]=Math.cos(h)*vm*dt;F[3]=Math.sin(h)*dt;F[8]=-Math.sin(h)*vm*dt;F[9]=Math.cos(h)*dt;F[16]=-dt;F[23]=-dt;
  x=[x[0]+Math.sin(h)*vm*dt,x[1]+Math.cos(h)*vm*dt,x[2]+q*dt,v,x[4],x[5]];P=mul(mul(F,P),tr(F));[.02,.02,n?.0008:.3,n?.5:9,1e-7,2e-4].forEach((v,i)=>P[i*7]+=v*dt);t=t2;const xp=[...x],Pp=P.slice();
  if(t>=g[k].t){const z=g[k++];for(const[i,val,r]of[[0,z.x,SP],[1,z.y,SP],[3,z.v,.06],...(z.h!=null&&z.v>3?[[2,z.h*RAD,.0012]]:[])]){const e=i==2?wr(val-x[2]):val-x[i],S=P[i*7]+r;if(e*e>S*25)continue;const c=[0,1,2,3,4,5].map(n=>P[n*6+i]/S),Q=P.slice();for(let n=0;n<6;n++){x[n]+=c[n]*e;for(let b=0;b<6;b++)Q[n*6+b]-=c[n]*P[i*6+b]}P=Q}}
  st.push({t,x:[...x],P:P.slice(),xp,Pp,F})}
 for(let i=st.length-2;i>=0;i--){const a=st[i],b=st[i+1],C=mul(mul(a.P,tr(b.F)),inv(b.Pp));for(let n=0;n<6;n++){let s=0;for(let q=0;q<6;q++)s+=C[n*6+q]*(b.x[q]-b.xp[q]);a.x[n]+=s}b.P=b.Pp=b.F=null}
 // sem GPS por mais de 8 s nem o movimento segura: deixa o buraco aparecer
 let u=i0;const r=g.slice(0,i0);for(const s of st){while(u<g.length-2&&g[u+1].t<=s.t)u++;if(g[u+1].t-g[u].t>8000&&s.t>g[u].t)continue;const v=Math.max(0,s.x[3]);r.push({t:s.t,x:s.x[0],y:s.x[1],v:v<.35?0:v,h:v<1?null:((s.x[2]/RAD)%360+360)%360,a:s.t+rel})}
 return r.every(p=>Number.isFinite(p.x+p.y+p.v))?r:null}

// trajeto comprido: faz em pedacos de 15 min, com folga dos dois lados. Onde o movimento nao ajuda, fica so o GPS
async function juntaLonga(g,m,respira){const j=await emPedacos(g,m,respira);if(!j)return null;
 // trava de seguranca: onde a conta se afasta mais de 8 m do GPS (celular mexido, por exemplo), vale o GPS puro
 const mau=new Uint8Array(g.length);let i=0,n=0;for(let k=0;k<g.length;k++){while(i<j.length-1&&j[i+1].t<=g[k].t)i++;const a=j[i],b=j[i+1]||a,u=b.t>a.t?Math.max(0,Math.min(1,(g[k].t-a.t)/(b.t-a.t))):0;if(Math.hypot(a.x+(b.x-a.x)*u-g[k].x,a.y+(b.y-a.y)*u-g[k].y)>8){n++;for(let q=Math.max(0,k-3);q<=Math.min(g.length-1,k+3);q++)mau[q]=1}}
 if(!n)return j;if(n>g.length*.4)return null;const o=[];i=0;for(let k=0;k<g.length;k++){const fim=k+1<g.length?g[k+1].t:1/0;while(i<j.length&&j[i].t<g[k].t)i++;if(mau[k])o.push(g[k]);else while(i<j.length&&j[i].t<fim)o.push(j[i++])}return o}
async function emPedacos(g,m,respira){if(g.length<10||m.length<200)return null;const T=g.at(-1).t;if(T-g[0].t<=2e6)return junta(g,m);const ep=aprende(g,m),rel=relogio(g),J=9e5,F=2e4,o=[];if(!Object.keys(ep).length)return null;let ok=0;
 for(let t=g[0].t;t<=T;t+=J){const c=(l,a,b)=>l.slice(Math.max(0,antes(l,a)),antes(l,b)+1),q=c(g,t-F,t+J+F),r=q.length>10?junta(q,c(m,t-F+rel-2e3,t+J+F+rel+2e3),ep):null;if(r)ok++;for(const p of r||q)if(p.t>=t&&p.t<t+J)o.push(p);await respira?.()}
 return ok?o:null}

// ---------- altitude, subida e inclinacao ----------
const vaiVolta=(l,tau)=>{for(const s of[1,-1]){let y=null,u=0;for(let i=s>0?0:l.length-1;i>=0&&i<l.length;i+=s){const p=l[i];y=y==null?p.v:y+(p.v-y)*(1-Math.exp(-Math.abs(p.t-u)/tau));u=p.t;p.v=y}}return l},meio=l=>[...l].sort((a,b)=>a-b)[l.length>>1];
// g com al (altitude do GPS, m) e b (pressao do ar, hPa, so em celular com barometro). O GPS erra varios metros na altura, entao so conta subida que passa do erro
function alturas(g){const com=g.filter(p=>p.al!=null),B=g.filter(p=>p.b>300&&p.b<1100),baro=B.length>30&&B.length>g.length*.8;if(!baro&&(com.length<20||com.length<g.length*.5))return null;let l;
 if(baro){const h=p=>44330*(1-(p.b/1013.25)**.1903),q=com.filter(p=>p.b>300).map(p=>p.al-h(p)),d=q.length?meio(q):0;l=B.map(p=>({t:p.t,v:h(p)+d,s:p.v}))}
 else l=com.map((p,i)=>({t:p.t,v:meio(com.slice(Math.max(0,i-2),i+3).map(x=>x.al)),s:p.v}));
 // parado a altura nao muda: usa a media da parada
 for(let i=0;i<l.length;i++)if(l[i].s<.5){let k=i,s=0;while(k<l.length&&l[k].s<.5)s+=l[k++].v;for(let j=i;j<k;j++)l[j].v=s/(k-i);i=k}
 vaiVolta(l,baro?1500:5000);const lim=baro?1.5:5;let d=0,hi=l[0].v,lo=hi,piv=hi,ext=hi,sobe=0,desce=0;
 for(const{v}of l){if(!d){hi=Math.max(hi,v);lo=Math.min(lo,v);if(v-lo>=lim){d=1;piv=lo;ext=v}else if(hi-v>=lim){d=-1;piv=hi;ext=v}}else if((v-ext)*d>0)ext=v;else if((ext-v)*d>=lim){d>0?sobe+=ext-piv:desce+=piv-ext;piv=ext;ext=v;d=-d}}
 if(d>0)sobe+=ext-piv;else if(d<0)desce+=piv-ext;return{l,sobe,desce,max:l.reduce((m,p)=>Math.max(m,p.v),-1/0),min:l.reduce((m,p)=>Math.min(m,p.v),1/0),baro}}
// numa subida o acelerometro sente um pedaco do peso e parece que o carro esta acelerando. O GPS diz quanto disso e verdade
function tiraRampa(o,g){if(o.length<50)return o;const S=[0];for(const p of o)S.push(S.at(-1)+p.f);const e=[];for(const q of gGps(g)){const i=antes(o,q.a)+1,j=antes(o,q.b)+1;if(j-i>2)e.push({t:q.t,v:(S[j]-S[i])/(j-i)-q.f/G})}if(e.length<10)return o;vaiVolta(e,1e4);let k=0;return o.map(p=>{while(k<e.length-1&&e[k+1].t<=p.t)k++;return{...p,f:p.f-e[k].v}})}
// moto: na curva ela deita, e o acelerometro deitado junto nao sente a forca de lado. Calcula pela velocidade e pelo giro. r em g, inc em graus, direita positiva
function inclina(g,m){const rel=relogio(g),deG=()=>gGps(g).map(p=>({t:p.t,r:p.r/G,inc:Math.atan(p.r/G)/RAD}));if(m.length<200||!m.some(p=>p.w))return deG();const par=m.filter(p=>{const i=antes(g,p.t-rel);return i>=0&&g[i].v<.3}).map(p=>p.w),b=par.length>100?meio(par):0,l=[];let k=0;
 for(const p of m){const t=p.t-rel;while(k<g.length-1&&g[k+1].t<=t)k++;const a=g[k],c=g[k+1];if(t<g[0].t||!c||c.t-a.t>FURO)continue;const v=a.v+(c.v-a.v)*Math.max(0,Math.min(1,(t-a.t)/(c.t-a.t)));l.push({t,v:v<4?0:Math.max(-.9,Math.min(.9,v*(p.w-b)/G))})}
 return vaiVolta(l,250).map(p=>{const s=Math.asin(p.v);return{t:p.t,r:Math.tan(s),inc:s/RAD}})}

// ---------- trajeto ----------
function resumo(g,o){let d=0,par=0,furo=0,vm=0;for(let i=1;i<g.length;i++){const a=g[i-1],b=g[i],T=b.t-a.t,n=Math.hypot(b.x-a.x,b.y-a.y);vm=Math.max(vm,b.v);if(T>FURO){furo+=T;d+=n;continue}const v=(a.v+b.v)/2;if(v<.8)par+=T;else d+=v*T/1000}
 const ms=g.length?g.at(-1).t-g[0].t:0;return{ms,d,par,furo,vm,mg:ms?d/ms*1000:0,ma:ms-par>1000?d/(ms-par)*1000:0,mx:maximos(o)}}
const FORTE=[['freada','Freada forte',p=>-p.f,.32],['arrancada','Arrancada forte',p=>p.f,.27],['curva','Curva forte',p=>Math.abs(p.r),.38]];
function eventos(o){const l=[];for(const[k,n,f,lim]of FORTE){let i=null,mx=0,tm=0;for(let j=0;j<=o.length;j++){const p=o[j],v=p?f(p):0;if(v>=lim){i??=p.t;if(v>mx){mx=v;tm=p.t}}else if(i!=null){if((o[j-1].t-i>=300||o.length>1&&o[1].t-o[0].t>300)&&!l.some(e=>e.k==k&&tm-e.t<2500))l.push({k,n,t:tm,g:mx});i=null;mx=0}}}return l.sort((a,b)=>a.t-b.t)}

// ---------- celular: separa a gravidade e devolve so o que esta no plano do chao ----------
function nivel(){let sw=0,up=null,uso=null,e=0,n=0,sx=0,sy=0,q0=0,qu=0;const nor=a=>{const k=Math.hypot(...a);return a.map(x=>x/k)},pt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];let e1,e2;
 const base=()=>{uso=nor(up);const z=Math.abs(uso[0])<.8?[1,0,0]:[0,1,0];e1=nor(cr(z,uso));e2=cr(uso,e1)};
 return{get pronto(){return!!uso},get e(){return e},
  // parado: aprende rapido onde e para baixo. Andando: quase nao mexe, senao a curva vira inclinacao
  le(t,a,parado,rot){const dt=qu?Math.min(.2,(t-qu)/1000):.02;qu=t;if(!up){up=[...a];q0=t}const k=Math.min(1,dt/(parado?1.2:t-q0<2500?1.2:90));up=up.map((x,i)=>x+(a[i]-x)*k);
   if(!uso){if(t-q0<1500)return null;base()}else if(parado){const c=pt(uso,nor(up));if(c<Math.cos(12*RAD)){e++;base()}else if(c<Math.cos(.6*RAD)){const f=e1;uso=nor(up);e1=nor(f.map((x,i)=>x-uso[i]*pt(f,uso)));e2=cr(uso,e1)}}
   sx+=pt(a,e1);sy+=pt(a,e2);if(rot)sw-=pt(rot,uso);n++;if(this.u&&t-this.u<48)return null;const p={t,e,r:sx/n,f:sy/n,w:sw/n*RAD};this.u=t;n=sx=sy=sw=0;return p},u:0}}
return{RAD,G,local,dif,antes,denso,voltas,melhor,perto,alinha,curvas,aprende,vira,serieG,gGps,gEm,maximos,analisaVoltas,frases,fases,corSetor,giro,periodo,voltasGiro,faseEm,ladoGiro,velGiro,analisaGiro,ligaSom,junta,juntaLonga,alturas,tiraRampa,inclina,PS,resumo,eventos,nivel,relogio,FURO}})();
if(typeof module!='undefined')module.exports=PistaCalc;

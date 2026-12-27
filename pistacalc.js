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
 for(const e of new Set(m.map(p=>p.e))){let me=null;for(let at=-200;at<=1400;at+=100){let re=0,im=0,A=0,B=0,n=0;for(const q of R){const i=antes(m,q.a+rel-at)+1,j=antes(m,q.b+rel-at)+1;if(j-i<3||m[i].e!=e||m[j-1].e!=e)continue;const r=(S[j][0]-S[i][0])/(j-i),f=(S[j][1]-S[i][1])/(j-i);A+=r*r+f*f;B+=q.r*q.r+q.f*q.f;re+=r*q.r+f*q.f;im+=f*q.r-r*q.f;if(Math.hypot(q.r,q.f)>.7)n++}
   const c=Math.hypot(re,im)/(Math.sqrt(A*B)||1);if(!me||c>me.c)me={c,n,ang:Math.atan2(im,re),at}}
  if(me&&me.n>=8&&me.c>.6)ep[e]=me}return ep}
const vira=(p,ang)=>{const c=Math.cos(ang),s=Math.sin(ang);return[(p.r*c+p.f*s)/G,(p.f*c-p.r*s)/G]};
// serie final em g: r positivo na curva para a direita, f positivo acelerando. No relogio do GPS
function serieG(g,m){const ep=aprende(g,m),rel=relogio(g);let o=[],bom=0;const at=Object.values(ep)[0]?.at||0;for(const p of m){const e=ep[p.e];if(!e)continue;const[r,f]=vira(p,e.ang);o.push({t:p.t-rel+at,r,f});bom++}
 const fonte=m.length&&bom>m.length*.6?'celular':'gps';if(fonte=='gps')o=gGps(g).map(p=>({t:p.t,r:p.r/G,f:p.f/G}));else o=media(o,3);return{o,fonte}}
function media(o,k){return o.map((p,i)=>{let r=0,f=0,n=0;for(let j=Math.max(0,i-k);j<=Math.min(o.length-1,i+k);j++)if(Math.abs(o[j].t-p.t)<400){r+=o[j].r;f+=o[j].f;n++}return{t:p.t,r:r/n,f:f/n}})}
function gEm(o,t){const i=antes(o,t),a=o[i],b=o[i+1];if(!a||!b)return a||b||{r:0,f:0};if(b.t-a.t>FURO)return{r:0,f:0};const u=(t-a.t)/(b.t-a.t);return{r:a.r+(b.r-a.r)*u,f:a.f+(b.f-a.f)*u}}
function maximos(o,a=-1/0,b=1/0){const m={ac:0,fr:0,di:0,es:0};for(const p of o){if(p.t<a||p.t>b)continue;m.ac=Math.max(m.ac,p.f);m.fr=Math.max(m.fr,-p.f);m.di=Math.max(m.di,p.r);m.es=Math.max(m.es,-p.r)}return m}

// onde comecou a frear antes da curva
function freada(D,C,o){const lim=-.12;let k=C.i;while(k>C.ini&&gEm(o,D(k).t).f>lim)k--;if(k<=C.ini)return null;while(k>C.ini&&gEm(o,D(k).t).f<=lim)k--;return D(k).d}

// ---------- analise de uma sessao de voltas ----------
function analisaVoltas(g,L,o,fonte){const V=voltas(g,L),l=V.l,b=melhor(l);if(!b)return{l,b:null,C:[],S:[]};const R=denso(g,b.a,b.b),C=curvas(R);
 for(const x of l){x.D=x==b?R:denso(g,x.a,x.b);x.al=x==b?R.map(p=>({t:p.t-R[0].t,v:p.v,d:p.d})):x.ok&&!x.lenta?alinha(R,x.D):null;x.vm=x.D.reduce((s,p)=>Math.max(s,p.v),0);
  if(x.al)x.tr=C.map(c=>{let v=1e9;for(let i=c.ini;i<=c.fim;i++)v=Math.min(v,x.al[i].v);return{ms:x.al[c.fim].t-x.al[c.ini].t,v,fr:freada(i=>({t:x.al[i].t+x.a,d:R[i].d}),c,o)}})}
 // volta ideal: a soma dos melhores trechos
 const ideal=C.length?C.reduce((s,c,k)=>s+Math.min(...l.filter(x=>x.tr).map(x=>x.tr[k].ms)),0):null;const A={l,b,R,C,ideal,fonte};A.S=setores(A);return A}
// tres setores automaticos: a divisa cai no ponto mais rapido entre duas curvas, perto de cada terco da volta. Com menos de 3 curvas, cada curva e um setor
function setores(A){const{C,R,l}=A,n=Math.min(3,C.length);if(n<2)return[];const dv=C.slice(0,-1).map(c=>c.fim),fins=[];for(let k=1;k<n;k++){const alvo=R.at(-1).d*k/n,liv=dv.filter((i,j)=>i>(fins.at(-1)??0)&&dv.length-j>=n-k);fins.push(liv.reduce((a,b)=>Math.abs(R[b].d-alvo)<Math.abs(R[a].d-alvo)?b:a))}fins.push(R.length-1);
 const S=fins.map((f,k)=>({n:k+1,ini:k?fins[k-1]:0,fim:f}));for(const x of l)if(x.al)x.st=S.map(q=>x.al[q.fim].t-x.al[q.ini].t);for(const[k,q]of S.entries())q.b=Math.min(...l.filter(x=>x.st).map(x=>x.st[k]));return S}
// bateria de kart: a corrida comeca quando o kart sai da parada do grid, depois da classificacao. Sem parada, vale o tempo combinado
function largada(g,t0,ms){if(t0==null)return null;let p=null;for(let i=Math.max(0,antes(g,t0+ms*.6));i<g.length;i++){const q=g[i];if(q.v<.8)p??=q.t;else if(q.v>2){if(p!=null&&q.t-p>=8000)return q.t;p=null}}const u=g.at(-1).t;return p==null&&u>t0+ms*1.6?t0+ms:null}
// frases de cada curva. Com volta melhor: contra ela. Na propria melhor: contra o melhor trecho das outras
function frases(A,x){if(!x.tr)return[];return A.C.map((c,k)=>{let y=A.b;if(x==y)y=A.l.filter(z=>z.tr&&z!=x).reduce((a,b)=>!a||b.tr[k].ms<a.tr[k].ms?b:a,null);if(!y)return null;const p=x.tr[k],q=y.tr[k],dv=(p.v-q.v)*3.6,min=A.fonte=='celular'?5:20,df=p.fr!=null&&q.fr!=null?p.fr-q.fr:0;
  return{c,ms:p.ms-q.ms,contra:y.n,dv:Math.abs(dv)>=1.5?dv:0,df:Math.abs(df)>=min&&Math.abs(df)<80?df:0}}).filter(Boolean)}

// ---------- trajeto ----------
function resumo(g,o){let d=0,par=0,furo=0,vm=0;for(let i=1;i<g.length;i++){const a=g[i-1],b=g[i],T=b.t-a.t,n=Math.hypot(b.x-a.x,b.y-a.y);vm=Math.max(vm,b.v);if(T>FURO){furo+=T;d+=n;continue}const v=(a.v+b.v)/2;if(v<.8)par+=T;else d+=v*T/1000}
 const ms=g.length?g.at(-1).t-g[0].t:0;return{ms,d,par,furo,vm,mg:ms?d/ms*1000:0,ma:ms-par>1000?d/(ms-par)*1000:0,mx:maximos(o)}}
const FORTE=[['freada','Freada forte',p=>-p.f,.32],['arrancada','Arrancada forte',p=>p.f,.27],['curva','Curva forte',p=>Math.abs(p.r),.38]];
function eventos(o){const l=[];for(const[k,n,f,lim]of FORTE){let i=null,mx=0,tm=0;for(let j=0;j<=o.length;j++){const p=o[j],v=p?f(p):0;if(v>=lim){i??=p.t;if(v>mx){mx=v;tm=p.t}}else if(i!=null){if((o[j-1].t-i>=300||o.length>1&&o[1].t-o[0].t>300)&&!l.some(e=>e.k==k&&tm-e.t<2500))l.push({k,n,t:tm,g:mx});i=null;mx=0}}}return l.sort((a,b)=>a.t-b.t)}

// ---------- celular: separa a gravidade e devolve so o que esta no plano do chao ----------
function nivel(){let up=null,uso=null,e=0,n=0,sx=0,sy=0,q0=0,qu=0;const nor=a=>{const k=Math.hypot(...a);return a.map(x=>x/k)},pt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];let e1,e2;
 const base=()=>{uso=nor(up);const z=Math.abs(uso[0])<.8?[1,0,0]:[0,1,0];e1=nor(cr(z,uso));e2=cr(uso,e1)};
 return{get pronto(){return!!uso},get e(){return e},
  // parado: aprende rapido onde e para baixo. Andando: quase nao mexe, senao a curva vira inclinacao
  le(t,a,parado){const dt=qu?Math.min(.2,(t-qu)/1000):.02;qu=t;if(!up){up=[...a];q0=t}const k=Math.min(1,dt/(parado?1.2:t-q0<2500?1.2:90));up=up.map((x,i)=>x+(a[i]-x)*k);
   if(!uso){if(t-q0<1500)return null;base()}else if(parado){const c=pt(uso,nor(up));if(c<Math.cos(12*RAD)){e++;base()}else if(c<Math.cos(.6*RAD)){const f=e1;uso=nor(up);e1=nor(f.map((x,i)=>x-uso[i]*pt(f,uso)));e2=cr(uso,e1)}}
   sx+=pt(a,e1);sy+=pt(a,e2);n++;if(this.u&&t-this.u<48)return null;const p={t,e,r:sx/n,f:sy/n};this.u=t;n=sx=sy=0;return p},u:0}}
return{RAD,G,local,dif,antes,denso,voltas,melhor,perto,alinha,curvas,aprende,vira,serieG,gGps,gEm,maximos,analisaVoltas,frases,largada,resumo,eventos,nivel,relogio,FURO}})();
if(typeof module!='undefined')module.exports=PistaCalc;

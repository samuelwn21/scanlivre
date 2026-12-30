// ScanLivre: contas do modo Desafio. Um trecho gravado vira a pista; cada passagem por ele vira uma tentativa.
// Conta pura, sem tela, para poder testar separado. Distancias em metros, tempos em milissegundos, contados da largada.
const DesafioCalc=(()=>{
const R=typeof RoteiroCalc!='undefined'?RoteiroCalc:require('./roteirocalc.js'),RAD=Math.PI/180,hip=Math.hypot,LARGO=20,FURO=6000,MIN=150;
// erro do tempo: o atraso do GPS muda de uma ponta para a outra, e o lugar erra uns metros. Estimativa, ainda sem conferir com fotocelula
const ATRASO=.4,LUGAR=2;
const erro=(v0,v1,furo=0)=>Math.round(1000*Math.min(9,hip(ATRASO,LUGAR/Math.max(1.5,v0),LUGAR/Math.max(1.5,v1),furo*.3)));
// caminho limpo de uma gravacao. No maximo 4000 pontos, para caber num arquivo
function caminho(g){let L=R.linha(g);if(L.length<2)return L;L=R.mede(L);const p=L.at(-1).d/3800;if(p>4){let u=-1e9;L=R.mede(L.filter((q,i)=>i==L.length-1||q.d-u>=p&&(u=q.d,true)))}return L.map(q=>({x:Math.round(q.x*10)/10,y:Math.round(q.y*10)/10,d:q.d}))}
// a largada fica um pouco depois do comeco, para dar para passar por ela; a chegada, um pouco antes do fim
function pontas(L,g){const T=L.at(-1).d,v=g?.length?g.slice(-3).reduce((s,p)=>s+(p.v||0),0)/Math.min(3,g.length):0,f=Math.min(T*.1,20);return{a:Math.round(f),b:Math.round(T-Math.min(T*.1,Math.max(20,v>3?v*1.3:0)))}}
// pontos de controle: escolhidos no mapa (cp, medido no caminho) ou repartidos por igual
const pontos=D=>Array.isArray(D.cp)?D.cp.map(d=>d-D.a).filter(d=>d>5&&d<D.b-D.a-5).sort((a,b)=>a-b):Array.from({length:D.n||0},(_,k)=>(D.b-D.a)*(k+1)/(D.n+1)),fim=D=>D.b-D.a;
// linha atravessada no caminho, virada para o lado em que se anda
function linhaEm(L,d){const p=R.em(L,d),a=R.em(L,Math.max(0,d-8)),b=R.em(L,Math.min(L.at(-1).d,d+8)),h=Math.atan2(b.x-a.x,b.y-a.y);return{x:p.x,y:p.y,s:Math.sin(h),c:Math.cos(h)}}
function cruza(a,b,l){const fr=p=>(p.x-l.x)*l.s+(p.y-l.y)*l.c,la=p=>(p.x-l.x)*l.c-(p.y-l.y)*l.s,A=fr(a),B=fr(b),n=hip(b.x-a.x,b.y-a.y);if(!(A<0&&B>=0)||b.t-a.t>FURO||n<.3||(B-A)/n<.5)return null;
 // entre dois pontos a velocidade muda: a distancia segue a velocidade, e nao uma regua
 const q=-A/(B-A),va=a.v||0,vb=b.v||0,m=(va+vb)/2;let u=q;if(m>.5&&Math.abs(vb-va)>.2){const k=(vb-va)/2/m,j=va/m;u=(-j+Math.sqrt(Math.max(0,j*j+4*k*q)))/(2*k);if(!(u>=0&&u<=1))u=q}
 if(Math.abs(la(a)+(la(b)-la(a))*q)>LARGO)return null;return{t:a.t+(b.t-a.t)*u,v:va+(vb-va)*u}}
const entre=(T,x,i,o)=>{if(!T?.length)return null;if(x<=T[0][i])return T[0][o];let a=0,b=T.length-1;if(x>=T[b][i])return T[b][o];while(b-a>1){const m=a+b>>1;T[m][i]<=x?a=m:b=m}const p=T[a],q=T[b];return p[o]+(q[o]-p[o])*(x-p[i])/((q[i]-p[i])||1)};
const tempoEm=(T,d)=>entre(T,d,0,1),lugarEm=(T,t)=>entre(T,t,1,0);
// regularidade: em quanto tempo devia chegar ali. Pela media pedida, ou igual a primeira passagem
const alvoEm=(D,d)=>D.media>0?d/(D.media/3.6)*1000:D.base?.T?tempoEm(D.base.T,d):null;
// acompanha uma passagem. le(p) devolve o que aconteceu: larga, ponto, chega, recomeca, cortou, saiu
function motor(D,L=R.mede(D.l)){const F=fim(D),P=pontos(D),ini=linhaEm(L,D.a),ch=linhaEm(L,D.b),s={est:'longe',t0:null,d:null,T:[],pas:[],vm:0,v:0,falta:null,le};let u=null,seg=null,v0=0,furo=0,and=0,ok=0,fora=null;
 function larga(t,v){Object.assign(s,{est:'corre',t0:t,d:0,T:[[0,0]],pas:[],vm:v});v0=v;furo=0;and=0;ok=0;fora=null;seg=R.segue(L);seg.aferir(D.a,t)}
 function anda(d,t){const w=s.T.at(-1);if(d<=w[0])return[];const e=[];while(s.pas.length<P.length&&P[s.pas.length]<=d){const k=s.pas.length,x=w[1]+(t-w[1])*(P[k]-w[0])/(d-w[0]);s.pas.push(Math.round(x));e.push({e:'ponto',k,d:P[k],ms:Math.round(x)})}s.T.push([d,t]);return e}
 function le(p){if(p.ac>35)return[];if(u&&p.t<=u.t)return[];const a=u,o=[];u=p;s.v=p.v||0;const na=a&&hip(p.x-a.x,p.y-a.y);
  if(s.est=='corre'){s.vm=Math.max(s.vm,s.v);and+=na;if(p.t-a.t>1600)furo=Math.max(furo,(p.t-a.t)/1000);seg.le({...p,ac:p.ac||8});
   const q=a&&cruza(a,p,ch),perto=(seg.d??0)-D.a>F-Math.max(60,F*.08);
   if(q&&perto&&seg.est!='fora'){const t=q.t-s.t0;o.push(...anda(F-.01,t));s.T.push([F,t]);return chegou(o,t,q.v)}
   if(seg.est=='ok'){const d=seg.d-D.a;if(fora!=null||d-s.T.at(-1)[0]>120){if(d-s.T.at(-1)[0]>(and-ok)*1.5+60){s.est='longe';return[...o,{e:'cortou'}]}fora=null}
    if(d>F+25){const w=s.T.at(-1),t=w[1]+(p.t-s.t0-w[1])*(F-w[0])/((d-w[0])||1);o.push(...anda(F-.01,t));s.T.push([F,t]);furo=Math.max(furo,1.5);return chegou(o,t,s.v)}
    if(d>s.T.at(-1)[0]){o.push(...anda(Math.min(d,F-.01),p.t-s.t0));ok=and}s.d=Math.max(0,d)}
   else if(seg.est=='fora'){fora??=p.t;if(p.t-fora>90000||seg.e>600){s.est='longe';return[...o,{e:'saiu'}]}}
   s.fora=seg.est=='fora'}
  // passou de novo na largada: comeca outra
  const z=a&&cruza(a,p,ini);if(z&&(s.est!='corre'||z.t-s.t0>4000&&s.d<F*.9)){const era=s.est=='corre';larga(z.t,z.v);seg.le({...p,ac:p.ac||8});if(seg.est=='ok'&&seg.d>D.a)anda(Math.min(seg.d-D.a,F-.01),p.t-z.t);s.d=Math.max(0,(seg.d??D.a)-D.a);s.fora=false;o.push({e:era?'recomeca':'larga'})}
  if(s.est!='corre'){const e=hip(p.x-ini.x,p.y-ini.y);s.falta=e;s.est=e<60?'pronto':'longe'}return o}
 function chegou(o,t,v1){const r={t0:s.t0,ms:Math.round(t),er:erro(v0,v1,furo),vm:Math.round(s.vm*10)/10,pas:s.pas.slice(),T:enxuga(s.T)};s.est='longe';s.falta=0;s.fim=r;
  o.push({e:'chega',r});const z=cruza2();if(z)o.push(z);return o}
 // circuito fechado: a chegada de uma e a largada da outra
 function cruza2(){if(hip(ini.x-ch.x,ini.y-ch.y)>8||ini.s*ch.s+ini.c*ch.c<.7)return null;const r=s.fim,t=s.t0+r.ms;larga(t,s.v);return{e:'larga'}}
 return s}
function enxuga(T){const p=Math.max(1,(T.length-1)/390),o=[];for(let i=0;i<T.length-1;i+=p)o.push(T[Math.floor(i)]);o.push(T.at(-1));return o.map(([d,t])=>[Math.round(d*10)/10,Math.round(t)])}
// a passagem que criou o trecho passa pela mesma conta das outras
// instrucoes de um roteiro que servem aqui. Escolha do caminho vira so a seta de por onde seguir
function instrucoes(p){const o=[];for(const q of p||[]){if(['zera','fim'].includes(q.s))continue;const g=q.s=='opcoes'?q.o?.g:null;o.push({d:q.d,s:q.s=='opcoes'?({e:'esq',d:'dir'})[g]||'reto':q.s,x:R.limpa(g?q.o[g]:q.x,40)})}return o}
function refaz(D,g){const m=motor(D);for(const p of g)for(const e of m.le(p))if(e.e=='chega')return e.r;return null}
// ---------- sensores do carro na passagem ----------
// o GPS e o leitor atrasam diferente. Acha quanto, comparando a velocidade do carro com a do GPS. Sem combinar bem, nao mexe
function acerta(L,G){const g=G.filter(p=>Number.isFinite(p.v));if(!L||L.length<15||g.length<15)return 0;let me=null;const mg=g.reduce((s,p)=>s+p.v,0)/g.length,vg=g.reduce((s,p)=>s+(p.v-mg)**2,0);if(vg/g.length<1)return 0;
 for(let s=-3000;s<=3000;s+=100){let n=0,sx=0,sy=0,xx=0,yy=0,xy=0;for(const p of g){const t=p.t+s;if(t<L[0][0]||t>L.at(-1)[0])continue;const y=entre(L,t,0,1)/3.6;n++;sx+=p.v;sy+=y;xx+=p.v*p.v;yy+=y*y;xy+=p.v*y}if(n<g.length*.6||n<12)continue;const q=(n*xy-sx*sy)/Math.sqrt(Math.max(1e-9,(n*xx-sx*sx)*(n*yy-sy*sy)));if(!me||q>me.q)me={q,s}}return me&&me.q>.93?me.s:0}
// S: [{p,n,u,d,l:[[t,v]]}] no relogio do GPS. Fica so o que e desta passagem, contado da largada
function recorta(S,t0,ms,s=0){return S.map(x=>{let l=x.l.filter(q=>q[0]-s>=t0-1500&&q[0]-s<=t0+ms+1500).map(q=>[Math.round(q[0]-s-t0),+(+q[1]).toFixed(2)]);const k=Math.ceil(l.length/900);if(k>1)l=l.filter((_,i)=>i%k==0);return{p:x.p,n:x.n,u:x.u||'',d:x.d||0,l}}).filter(x=>x.l.length>2)}
function telemetria(S,G,t0,ms){if(!S?.length)return[];const g=G.filter(p=>p.t>=t0-3000&&p.t<=t0+ms+3000);return recorta(S,t0,ms,acerta(S.find(x=>x.p=='0D')?.l,g))}
// valor de um sensor numa distancia. Buraco de mais de 4 s fica vazio
function noLugar(r,x,d){const t=tempoEm(r.T,d),l=x.l;if(!l.length||t<l[0][0]-1500||t>l.at(-1)[0]+1500)return null;let a=0,b=l.length-1;while(b-a>1){const m=a+b>>1;l[m][0]<=t?a=m:b=m}if(b>a&&l[b][0]-l[a][0]>4000)return null;return entre(l,t,0,1)}
// nota de regularidade: a soma dos erros nos pontos e na chegada
function regular(D,r){const P=[...pontos(D),fim(D)],l=P.map(d=>{const a=alvoEm(D,d);return a==null?null:Math.round(tempoEm(r.T,d)-a)});return l.some(x=>x==null)?null:{l,soma:l.reduce((s,x)=>s+Math.abs(x),0)}}
const nota=(D,r)=>D.tipo=='regular'?regular(D,r)?.soma??null:r.ms;
const melhor=(D,l=D.t)=>l.filter(r=>nota(D,r)!=null).reduce((a,b)=>!a||nota(D,b)<nota(D,a)?b:a,null);
// diferenca entre duas, com a margem das duas juntas. Dentro da margem e empate
function compara(D,a,b){const dif=nota(D,a)-nota(D,b),m=Math.round(hip(a.er,b.er));return{dif,m,empate:Math.abs(dif)<=m}}
// por pedaco: onde ganhou e onde perdeu contra a outra
function pedacos(D,a,b){let q=0;return[...pontos(D),fim(D)].map(d=>{const x=tempoEm(a.T,d)-tempoEm(b.T,d),r={d,ms:Math.round(tempoEm(a.T,d)),dif:Math.round(x),aqui:Math.round(x-q)};q=x;return r})}
// o que chega de outro aparelho: so entra o que faz sentido
function confere(j){const n=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b,ruim=Error('defeito'),tx=(v,m)=>String(v??'').slice(0,m);if(!j||!n(j.id,1,9e15)||!Array.isArray(j.o)||!n(j.o[0],-90,90)||!n(j.o[1],-180,180)||!Array.isArray(j.l)||j.l.length<2||j.l.length>4500)throw ruim;
 const l=j.l.map(p=>{if(!Array.isArray(p)||!n(p[0],-4e5,4e5)||!n(p[1],-4e5,4e5))throw ruim;return{x:p[0],y:p[1]}}),T=R.mede(l).at(-1).d;if(!n(j.a,0,T)||!n(j.b,j.a+50,T+1))throw ruim;
 const D={id:j.id,nome:tx(j.nome,40)||'Desafio',o:[j.o[0],j.o[1]],l,a:j.a,b:Math.min(j.b,T),n:n(j.n,0,12)?Math.round(j.n):3,tipo:j.tipo=='tempo'?'tempo':'regular',media:n(j.media,0,300)?j.media:0},F=fim(D),P=D.n;
 const r=q=>{if(!q||!n(q.ms,500,864e5)||!Array.isArray(q.T)||q.T.length<2||q.T.length>1000)return null;let a=-1,b=-1;for(const p of q.T){if(!Array.isArray(p)||!n(p[0],a,F+1)||!n(p[1],b,864e5))return null;a=p[0];b=p[1]}if(q.T.at(-1)[0]<F-2)return null;return{q:n(q.q,1,9e15)?q.q:0,ms:q.ms,er:n(q.er,0,1e5)?q.er:1000,vm:n(q.vm,0,150)?q.vm:0,pas:[...pontos(D)].map(d=>Math.round(tempoEm(q.T,d))),T:q.T.map(p=>[p[0],p[1]]),quem:tx(q.quem,24),car:tx(q.car,40),s:(Array.isArray(q.s)?q.s:[]).slice(0,12).map(x=>({p:tx(x?.p,20),n:R.limpa(x?.n,50)||'Sensor',u:R.limpa(x?.u,12),d:n(x?.d,0,4)?Math.round(x.d):0,l:(Array.isArray(x?.l)?x.l:[]).slice(0,1000).filter(v=>Array.isArray(v)&&n(v[0],-1e4,864e5)&&n(v[1],-1e7,1e7)).map(v=>[v[0],v[1]])})).filter(x=>x.l.length>2)}};
 if(Array.isArray(j.cp))D.cp=j.cp.filter(d=>n(d,0,T)).slice(0,12);D.p=(Array.isArray(j.p)?j.p:[]).slice(0,200).filter(p=>p&&n(p.d,0,T)&&typeof p.s=='string'&&Object.hasOwn(R.TIPOS,p.s)).map(p=>({d:p.d,s:p.s,x:R.limpa(p.x,40)})).sort((a,b)=>a.d-b.d);
 D.base=r(j.base);D.t=(Array.isArray(j.t)?j.t:[]).slice(0,300).map(r).filter(q=>q?.q);return D}
const solta=D=>({id:D.id,nome:D.nome,o:D.o,l:D.l.map(p=>[p.x,p.y]),a:D.a,b:D.b,n:D.n,tipo:D.tipo,media:D.media,cp:D.cp,p:D.p||[],base:D.base,t:D.t});
// resumo para uma IA: sem lugar no mapa, so metros desde a largada. Todas as tentativas em resumo; a melhor e a escolhida, passo a passo
function resumo(D,sel){const F=fim(D),P=pontos(D),r1=(v,k=1)=>v==null||!Number.isFinite(v)?null:Math.round(v*10**k)/10**k,me=melhor(D),v=(r,d)=>{const a=Math.max(0,d-12),b=Math.min(F,d+12),t=tempoEm(r.T,b)-tempoEm(r.T,a);return t>0?r1((b-a)/t*3600,0):null},dia=q=>q?new Date(q).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):null,
 um=(r,i)=>{const g=D.tipo=='regular'?regular(D,r):null;return{n:i+1,quem:r.quem||null,veiculo:r.car||null,quando:dia(r.q),tempo_s:r1(r.ms/1000,1),margem_s:r1(r.er/1000,1),velocidade_media_kmh:r1(F/r.ms*3600,1),velocidade_maxima_kmh:r1(r.vm*3.6,0),passou_nos_pontos_s:P.map(d=>r1(tempoEm(r.T,d)/1000,1)),...(g?{erro_em_cada_ponto_e_na_chegada_s:g.l.map(x=>r1(x/1000,1)),soma_dos_erros_s:r1(g.soma/1000,1)}:{}),...(r==me?{melhor:true}:{})}},
 todas=D.t.map(um),N=Math.max(10,Math.min(60,Math.round(F/25))),passo=r=>{const S=(r.s||[]).filter(x=>x.l?.length>2);return{n:D.t.indexOf(r)+1,colunas:['metros','tempo_s','velocidade_gps_kmh',...S.map(x=>x.n+(x.u?', '+x.u:''))],linhas:Array.from({length:N+1},(_,i)=>{const d=F*i/N;return[r1(d,0),r1(tempoEm(r.T,d)/1000,1),v(r,d),...S.map(x=>r1(noLugar(r,x,d),2))]})}};
 const boas=[...todas].sort((a,b)=>nota(D,D.t[a.n-1])-nota(D,D.t[b.n-1])).slice(0,25),novas=todas.slice(-15),q=[...new Set([...boas,...novas])].sort((a,b)=>a.n-b.n);
 return{desafio:D.nome,tipo:D.tipo=='regular'?'regularidade: vale passar em cada ponto no tempo certo':'menor tempo, em lugar fechado',comprimento_m:r1(F,0),...(D.tipo=='regular'?{media_pedida_kmh:D.media>0?D.media:'igual ao ritmo da primeira passagem',tempo_certo_nos_pontos_e_na_chegada_s:[...P,F].map(d=>{const a=alvoEm(D,d);return a==null?null:r1(a/1000,1)})}:{}),pontos_de_controle_m:P.map(d=>r1(d,0)),instrucoes:(D.p||[]).filter(p=>p.d>=D.a&&p.d<=D.b).map(p=>({metros:r1(p.d-D.a,0),o_que:p.x||R.TIPOS[p.s]?.n||(Array.isArray(R.TIPOS[p.s])?R.TIPOS[p.s][0]:p.s)})),tentativas_no_total:D.t.length,tentativas:q,ao_longo_do_trecho:[...new Set([me,sel].filter(Boolean))].map(passo)}}
return{resumo,MIN,caminho,pontas,pontos,fim,linhaEm,tempoEm,lugarEm,alvoEm,motor,refaz,regular,nota,melhor,compara,pedacos,acerta,telemetria,noLugar,instrucoes,confere,solta,erro}})();
if(typeof module!='undefined')module.exports=DesafioCalc;

// ScanLivre: contas do Roteiro (planilha de trilha pelo GPS). Sem tela, para dar para testar separado.
// O caminho e a propria linha gravada: nao precisa existir estrada no mapa. Tudo em metros, a partir do primeiro ponto.
const RoteiroCalc=(()=>{const RAD=Math.PI/180,K=typeof PistaCalc!='undefined'?PistaCalc:require('./pistacalc.js');
const hip=Math.hypot,dec=v=>Math.round(v*10)/10,dif=(a,b)=>Math.abs(((b-a+540)%360+360)%360-180);
const TIPOS={reto:'Siga reto',esq:'Vire à esquerda',dir:'Vire à direita',bife:'Bifurcação, fique à esquerda',bifd:'Bifurcação, fique à direita',opcoes:'Escolha do caminho',retorno:'Retorne',ponte:'Ponte',agua:'Travessia de água',atoleiro:'Atoleiro',subida:'Subida forte',descida:'Descida forte',pedra:'Pedra solta',buraco:'Buraco ou vala',perigo:'Atenção, perigo',porteira:'Porteira',mata:'Mata-burro',casa:'Casa',arvore:'Árvore',parada:'Parada',zera:'Zeramento',ponto:'Referência'};

// ---------- da gravacao para a linha ----------
// poe a distancia em cada ponto. d e o que vale em todo o resto
function mede(l){let d=0;return l.map((p,i)=>{if(i)d+=hip(p.x-l[i-1].x,p.y-l[i-1].y);return{...p,d}})}
// tira os pontos que nao mudam o desenho mais que tol metros (Douglas-Peucker, sem recursao)
function enxuga(l,tol){if(l.length<3)return l;const fica=new Uint8Array(l.length),pi=[[0,l.length-1]];fica[0]=fica[l.length-1]=1;
 while(pi.length){const[a,b]=pi.pop(),A=l[a],B=l[b],dx=B.x-A.x,dy=B.y-A.y,n=dx*dx+dy*dy||1e-9;let m=0,k=-1;for(let i=a+1;i<b;i++){const p=l[i],u=Math.max(0,Math.min(1,((p.x-A.x)*dx+(p.y-A.y)*dy)/n)),e=hip(p.x-A.x-dx*u,p.y-A.y-dy*u);if(e>m){m=e;k=i}}if(m>tol){fica[k]=1;pi.push([a,k],[k,b])}}
 return l.filter((_,i)=>fica[i])}
// parado, o GPS passeia alguns metros: so conta quando andou de verdade
// s: segundos andando desde o ponto anterior; w: segundos parado. So existe quando a gravacao tem velocidade
function linha(g){let o=[],an=0,pa=0,ult=null;const tem=g.length>1&&g.every(p=>Number.isFinite(p.v)&&Number.isFinite(p.t));for(const p of g){if(tem&&ult){const dt=Math.max(0,(p.t-ult.t)/1000);(p.v+ult.v)/2>.5||hip(p.x-ult.x,p.y-ult.y)>Math.max(12,dt*.5)?an+=dt:pa+=dt}ult=p;const u=o.at(-1);if(!u||hip(p.x-u.x,p.y-u.y)>=4)o.push({x:p.x,y:p.y,t:p.t,an,pa})}
 if(o.length<2)return[];const s=o.map((p,i)=>i&&i<o.length-1?{...p,x:(o[i-1].x+2*p.x+o[i+1].x)/4,y:(o[i-1].y+2*p.y+o[i+1].y)/4}:p);
 return mede(enxuga(s,1).map((p,i,l)=>({t:p.t,x:dec(p.x),y:dec(p.y),...(tem&&i?{s:dec(p.an-l[i-1].an),w:dec(p.pa-l[i-1].pa)}:{})})))}
// tempo do roteiro ate cada distancia. Onde nao ha tempo gravado, usa a velocidade media. med: quanto do caminho tem tempo de verdade
function relogio(r){const L=r.l,vm=r.vm>.5?r.vm:0;let com=0,sc=0;for(let i=1;i<L.length;i++)if(L[i].s!=null){com+=L[i].d-L[i-1].d;sc+=L[i].s}const v=vm||(sc>0?com/sc:0);if(!v||!(L.at(-1).d>0))return null;const A=[0],W=[0];for(let i=1;i<L.length;i++){A.push(A[i-1]+(L[i].s??(L[i].d-L[i-1].d)/v));W.push(W[i-1]+(L[i].w||0))}
 return{med:com/L.at(-1).d,total:A.at(-1),parado:W.at(-1),em(d){d=Math.max(0,Math.min(L.at(-1).d,d));const j=noTrecho(L,d),u=(d-L[j].d)/((L[j+1].d-L[j].d)||1);return A[j]+(A[j+1]-A[j])*u}}}
// onde na linha a pessoa estava na hora t. Serve para o toque de quem mapeia, mesmo onde a trilha cruza ela mesma
function naHora(L,t){let a=0,b=L.length-1;if(t<=L[0].t)return 0;if(t>=L[b].t)return L[b].d;while(b-a>1){const m=a+b>>1;L[m].t<=t?a=m:b=m}const p=L[a],q=L[b];return p.d+(q.d-p.d)*(t-p.t)/((q.t-p.t)||1)}
function noTrecho(L,d){let a=0,b=L.length-1;while(b-a>1){const m=a+b>>1;L[m].d<=d?a=m:b=m}return a}
function em(L,d){d=Math.max(0,Math.min(L.at(-1).d,d));const j=noTrecho(L,d),p=L[j],q=L[j+1],u=(d-p.d)/((q.d-p.d)||1);return{x:p.x+(q.x-p.x)*u,y:p.y+(q.y-p.y)*u,h:(Math.atan2(q.x-p.x,q.y-p.y)/RAD+360)%360}}
const rumo=(L,a,b)=>{const p=em(L,a),q=em(L,b);return Math.atan2(q.x-p.x,q.y-p.y)/RAD};
// sugestao de simbolo: para que lado o caminho vira neste lugar
function vira(L,d){const T=L.at(-1).d;if(d<15||d>T-15)return'ponto';const g=((rumo(L,d+6,Math.min(T,d+32))-rumo(L,Math.max(0,d-32),d-6)+540)%360+360)%360-180;return g>28?'dir':g<-28?'esq':'reto'}

// ---------- achar o lugar na linha ----------
const proj=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy||1e-9,u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/n));return{e:hip(p.x-a.x-dx*u,p.y-a.y-dy*u),d:a.d+(b.d-a.d)*u}},dirT=(a,b)=>(Math.atan2(b.x-a.x,b.y-a.y)/RAD+360)%360;
// todas as passagens da linha a menos de lim metros. h: so as que vao no mesmo sentido
function passagens(L,p,lim,h){const o=[];let c=null;for(let i=0;i<L.length-1;i++){const q=proj(p,L[i],L[i+1]);if(q.e<=lim&&(h==null||dif(h,dirT(L[i],L[i+1]))<=75)){if(c&&q.d-c.f<30){if(q.e<c.e){c.e=q.e;c.d=q.d}c.f=L[i+1].d}else{c={e:q.e,d:q.d,f:L[i+1].d};o.push(c)}}}return o}
function distancia(L,p){let m=1/0;for(let i=0;i<L.length-1;i++)m=Math.min(m,proj(p,L[i],L[i+1]).e);return m}

// ---------- trechos, cortes e becos ----------
// um roteiro e uma fila de trechos: tr=[{n:nome,a:inicio,b:fim}], em metros na linha pronta. Entre dois trechos pode haver um vao, ligado em reta
const trechos=r=>r.tr?.length?r.tr:[{n:'Trecho 1',a:0,b:r.l.at(-1).d}],vao=(p,q)=>hip(p.x-q.x,p.y-q.y),clona=p=>({...p,...(p.o?{o:{...p.o}}:{})});
function fatia(r,a,b){const L=r.l,m=[{...em(L,a),d:a},...L.filter(p=>p.d>a+.05&&p.d<b-.05),{...em(L,b),d:b}].map((p,i,l)=>{const q={x:dec(p.x),y:dec(p.y)};if(i&&L[noTrecho(L,(l[i-1].d+p.d)/2)+1].m)q.m=1;if(i){const e=l[i-1].d,j=noTrecho(L,(e+p.d)/2),z=L[j+1];if(z.s!=null){const u=Math.min(1,(p.d-e)/((z.d-L[j].d)||1));q.s=z.s*u;q.w=(z.w||0)*u}}return q});return{l:mede(m),p:r.p.filter(p=>p.d>=a-.05&&p.d<=b+.05).map(p=>({...clona(p),d:Math.max(0,p.d-a)}))}}
// emenda os pedacos, na ordem. Cada um vira um trecho, a nao ser que junto diga que continua o anterior
function emenda(l){let L=[],p=[],tr=[];for(const q of l){const u=L.at(-1),g=u?vao(u,q.l[0]):0,o=u?u.d+g:0;tr.push({n:q.n,a:o,b:o+q.l.at(-1).d,...(q.k!=null?{k:q.k}:{})});p.push(...q.p.map(x=>({...clona(x),d:o+x.d})));L=mede([...L,...(u&&g<.05?q.l.slice(1):q.l)])}return{l:L,p:ordena(p),tr}}
// a referencia que fica bem na emenda vai so com o trecho que comeca nela
function pedacos(r){const l=trechos(r);return l.map((t,i)=>{const q=fatia(r,t.a,t.b),u=l[i+1];if(u&&u.a-t.b<.1)q.p=q.p.filter(p=>p.d<t.b-t.a-.05);return{n:t.n,k:i,...q}})}
// divide nos pontos de zeramento: cada um vira o comeco de um trecho
function separa(r){const o=[];for(const t of trechos(r)){let a=t.a;for(const p of r.p)if(p.s=='zera'&&p.d>a+20&&p.d<t.b-20){o.push({n:t.n,a,b:p.d});a=p.d}o.push({n:t.n,a,b:t.b})}const v=new Set;return o.map((t,i)=>{const pad=/^Trecho \d+$/.test(t.n)||v.has(t.n);v.add(t.n);return{...t,n:pad?'Trecho '+(i+1):t.n}})}
// o fim de um trecho e o comeco do outro sao a mesma referencia, mas o GPS de cada dia erra um pouco: tira a sobra
function apara(A,B){const f=A.l.at(-1),c=passagens(B.l,f,30).find(q=>q.d<60);if(!c||c.d<1||c.d>B.l.at(-1).d-20)return B;const q=fatia(B,c.d,B.l.at(-1).d);return{...B,l:q.l,p:[...B.p.filter(p=>p.d<c.d).map(p=>({...p,d:0})),...q.p.filter(p=>p.d>0)]}}
function monta(l){const o=[];for(const q of l)o.push(o.length?apara(o.at(-1),q):q);return emenda(o)}
// trecho novo: entra onde deixa menos vao. Assim da para gravar fora de ordem
function junta(r,n,nome){const k=K.local(...r.o),de=K.local(...n.o),v={n:nome,l:mede(n.l.map(p=>{const[x,y]=k.x(...de.la(p.x,p.y));return{x:dec(x),y:dec(y),...(p.s!=null?{s:p.s,w:p.w||0}:{}),...(p.m?{m:1}:{})}})),p:n.p.map(clona)},l=pedacos(r);let m=null;
 for(let i=l.length;i>=0;i--){const a=l[i-1]?.l.at(-1),b=l[i]?.l[0],c=(a?vao(a,v.l[0]):0)+(b?vao(v.l.at(-1),b):0)-(a&&b?vao(a,b):0);if(!m||c<m.c-1)m={c,i}}
 // comeco de trecho e ponto de zeramento
 l.splice(m.i,0,v);l.forEach((q,i)=>{if(i&&!q.p.some(p=>p.s=='zera'&&p.d<40))q.p.unshift({d:0,s:'zera',x:''})});return monta(l)}
function ordemTr(r,i,j){const l=pedacos(r);l.splice(j,0,...l.splice(i,1));return monta(l)}
const semTr=(r,i)=>monta(pedacos(r).filter((_,k)=>k!=i));
function vaos(r){const t=trechos(r);return t.slice(1).map((q,i)=>({i:i+1,m:q.a-t[i].b})).filter(q=>q.m>40)}
// caminho desenhado na mao: pontos ligados em reta. m:1 marca que o pedaco ate este ponto foi desenhado, e nao andado
const aMao=l=>mede(l.map((p,i)=>({x:dec(p.x),y:dec(p.y),...(i?{m:1}:{})})));
// liga o vao antes do trecho i pelos pontos desenhados. O desenho passa a fazer parte do trecho de antes
function liga(r,i,pts){const t=trechos(r),a=t[i-1].b,b=t[i].a,A=r.l.filter(p=>p.d<=a+.05),B=r.l.filter(p=>p.d>=b-.05),L=mede([...A,...pts.map(p=>({x:dec(p.x),y:dec(p.y),m:1})),{x:B[0].x,y:B[0].y,m:1},...B.slice(1)]),k=L[A.length+pts.length].d-b,q=d=>d>=b-.05?d+k:Math.min(d,a);
 return{l:L,p:ordena(r.p.map(p=>({...clona(p),d:q(p.d)}))),tr:t.map((z,j)=>({...z,a:j<i?z.a:z.a+k,b:j<i-1?z.b:j==i-1?b+k:z.b+k}))}}
// este lugar foi desenhado na mao?
const naMao=(L,d)=>!!L[noTrecho(L,Math.max(0,Math.min(L.at(-1).d-.01,d)))+1]?.m;
// o mesmo caminho no sentido contrario. O que depende do lado ou do sentido vira junto
const OPOSTO={esq:'dir',dir:'esq',subida:'descida',descida:'subida',bife:'reto',bifd:'reto'},LADO={esquerda:'direita',direita:'esquerda',esquerdo:'direito',direito:'esquerdo'};
const viraTexto=t=>String(t||'').replace(/esquerd[ao]|direit[ao]/gi,m=>{const n=LADO[m.toLowerCase()];return m==m.toUpperCase()?n.toUpperCase():m[0]!=m[0].toLowerCase()?n[0].toUpperCase()+n.slice(1):n});
// cruzamento: chega pela saida que era a do roteiro e sai por onde a ida vinha
function viraSaidas(o,lado){const g=['e','r','d'].includes(o?.g)?o.g:lado,V='Por onde o roteiro segue',q=g=='e'?{e:o?.r,r:o?.d,d:V,g:'d'}:g=='d'?{e:V,r:o?.e,d:o?.r,g:'e'}:{e:o?.d,r:V,d:o?.e,g:'r'};return saidas(q)}
function contrario(r){const L=r.l,D=L.at(-1).d,l=mede(L.map((_,i)=>{const p=L[L.length-1-i],z=L[L.length-i];return{x:p.x,y:p.y,...(i&&z.s!=null?{s:z.s,w:z.w||0}:{}),...(i&&z.m?{m:1}:{})}})),T=l.at(-1).d,f=d=>Math.max(0,Math.min(T,D-d));
 return{l,p:ordena(r.p.map(p=>({...clona(p),d:f(p.d),s:OPOSTO[p.s]||p.s,x:viraTexto(p.x),...(p.s=='opcoes'?{o:viraSaidas(p.o,{esq:'e',dir:'d'}[vira(L,p.d)]||'r')}:{})}))),tr:r.tr?.length>1?r.tr.map(t=>({n:t.n,a:f(t.b),b:f(t.a)})).reverse():null}}
// tira o pedaco entre a e b e emenda as pontas
function corta(r,a,b){const D=r.l.at(-1).d,l=[];if(a>.5)l.push(fatia(r,0,a));if(b<D-.5)l.push(fatia(r,b,D));const e=emenda(l),g=l.length>1?e.tr[1].a-e.tr[0].b:0,f=(d,fim)=>a<=.5?Math.max(0,d-b):d<=a?d:d>=b?d-b+a+g:fim?a:a+g;
 // nada marcado dentro do pedaco cortado sobra
 return{l:e.l,p:ordena(r.p.filter(p=>p.d<=a||p.d>=b).map(p=>({...clona(p),d:Math.min(e.l.at(-1).d,f(p.d))}))),tr:trechos(r).map(t=>({...t,a:f(t.a),b:Math.min(e.l.at(-1).d,f(t.b,1))})).filter(t=>t.b-t.a>5)}}
// beco: a pessoa avisou em d que nao passa e voltou. Acha de onde ela saiu do caminho, seguindo a volta ate ela largar a ida
function beco(L,d){const D=L.at(-1).d;let m=d,ult=d,a=d,longe=0,x=d;for(;x<=D;x+=4){const p=em(L,x);let c=null;for(let k=Math.max(0,m-30);k<=Math.min(d,m+12);k+=3){const e=vao(p,em(L,k));if(!c||e<c.e||e<c.e+1&&k<c.k)c={e,k}}
  if(c.e<=20){longe=0;m=Math.min(m,c.k);a=m;ult=x}else{longe+=4;if(longe>=(m>d-25?80:28))return{a,b:ult,saiu:true}}}return{a,b:D,saiu:false}}

// ---------- seguir ----------
// Anda junto com a pessoa pela distancia na linha, e nao pelo ponto mais perto. Assim nao pula de trecho onde a trilha cruza ou volta do lado.
// estado: 'longe' ainda nao chegou no caminho, 'ok', 'fora' saiu do caminho, 'contra' esta voltando
function segue(L,ini=null){const T=L.at(-1).d,s={est:'longe',d:null,e:null,v:0,ut:null,le,soma,aferir};let base=null,firme=0,ruim=0,desde=null,contra=0;
 const melhor=(l,f)=>l.reduce((a,b)=>!a||f(b)<f(a)?b:a,null);
 function poe(d,t){s.d=base=Math.max(0,Math.min(T,d));s.ut=t;s.est='ok';ruim=0;desde=null}
 function le(p){if(p.ac>35)return false;const dt=s.ut==null?0:Math.max(0,(p.t-s.ut)/1000),v=p.v||0,h=v>2&&p.h!=null?p.h:null,lim=Math.max(22,Math.min(45,(p.ac||8)*1.6));
  if(s.est=='longe'||firme<3){// comeco: entre passagens parecidas, vale a mais perto de onde parou ou do inicio
   let l=passagens(L,p,lim,h);const c=melhor(l,q=>q.e+Math.min(30,Math.abs(q.d-(ini??0))/(ini==null?100:20)));if(!c){if(s.est=='longe'){s.e=distancia(L,p);s.v=v;return true}}else{poe(c.d,p.t);s.e=c.e;s.v=v;if(h!=null)firme++;ini=ini==null?null:c.d;return true}}
  if(s.est=='fora'){const c=melhor(passagens(L,p,Math.min(lim,25),h),q=>q.e+Math.min(60,Math.abs(q.d-base)/40)+(q.d<base-60?25:0));if(!c){s.e=distancia(L,p);s.v=v;volta=0;return true}if(++volta<2)return true;volta=0;poe(c.d,p.t);s.e=c.e;s.v=v;return true}
  const vm=Math.max(v,s.v),a=base-30-(dt>4?v*2:0),b=base+Math.max(45,vm*dt*1.6+lim,dt>4?Math.max(vm,8)*dt*1.5+40:0),espera=base+(v+s.v)/2*dt;let m=null;
  for(let i=noTrecho(L,Math.max(0,a));i<L.length-1&&L[i].d<=b;i++){const q=proj(p,L[i],L[i+1]);if(q.d<a||q.d>b||q.e>lim)continue;q.g=h==null?0:dif(h,dirT(L[i],L[i+1]));q.c=q.e+Math.abs(q.d-espera)*.15+(q.g>90?25:q.g>60?8:0);if(!m||q.c<m.c)m=q}
  s.v=v;if(!m){ruim++;desde??=p.t;if(ruim>=4&&p.t-desde>=3500){s.est='fora';volta=0;s.e=distancia(L,p)}return true}
  contra=h==null?contra:m.g>110?contra+1:0;const e=m.e;poe(m.d,p.t);s.e=e;
  // voltando: ou a pessoa retornou, ou ja esta numa passagem mais adiante que vai nesse sentido
  if(contra>=6){const c=melhor(passagens(L,p,Math.min(lim,25),h),q=>q.e+Math.min(40,Math.abs(q.d-base)/100));if(c){contra=0;poe(c.d,p.t);s.e=c.e}else s.est='contra'}return true}
 let volta=0;
 // sem GPS: soma o que andou, pela velocidade do carro ou pela ultima conhecida
 function soma(m){if(s.d!=null&&s.est!='longe')s.d=Math.min(T,s.d+m)}
 // a pessoa disse que esta neste ponto
 function aferir(d,t){firme=3;contra=0;poe(d,t)}
 return s}
// proximo ponto: some da tela 8 m depois de passar
const proximos=(P,d)=>P.filter(p=>p.d>=d-8);

// ---------- arquivo ----------
// escolha do caminho: o que ha em cada saida, e por qual delas este roteiro segue. Vazio, a saida nao existe
const saidas=o=>{const q={};for(const k of['e','r','d']){const t=limpa(o?.[k],28);if(t)q[k]=t}if(['e','r','d'].includes(o?.g))q.g=o.g;return q};
const limpa=(t,n)=>String(t??'').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g,' ').trim().slice(0,n);
const para=r=>JSON.stringify({scanlivre:'roteiro',v:1,nome:r.nome,o:r.o,vm:r.vm||0,tr:r.tr?.length>1?r.tr.map(t=>({n:t.n,a:dec(t.a),b:dec(t.b)})):undefined,l:r.l.flatMap(p=>[Math.round(p.x*10),Math.round(p.y*10)]),...(r.l.some(p=>p.s!=null)?{t:r.l.map(p=>p.s==null?-1:dec(p.s)),w:r.l.map(p=>dec(p.w||0))}:{}),...(r.l.some(p=>p.m)?{m:r.l.flatMap((p,i)=>p.m?[i]:[])}:{}),p:r.p.map(p=>({d:dec(p.d),s:p.s,x:p.x,...(p.s=='opcoes'?{o:saidas(p.o)}:{})}))});
// o arquivo vem de outra pessoa: confere tudo e aproveita so o que e esperado
function de(txt){const j=JSON.parse(txt),n=Number.isFinite;if(j?.scanlivre!='roteiro')throw Error('Este arquivo não é um roteiro do ScanLivre.');if(!(j.v<=1))throw Error('Este roteiro foi feito numa versão mais nova. Atualize o ScanLivre.');
 if(!Array.isArray(j.o)||!n(j.o[0])||!n(j.o[1])||Math.abs(j.o[0])>85||Math.abs(j.o[1])>180||!Array.isArray(j.l)||j.l.length<4||j.l.length%2||j.l.length>4e5||!j.l.every(q=>n(q)&&Math.abs(q)<2e7))throw Error('O arquivo do roteiro está com defeito.');
 const l=[];const N=j.l.length/2,bom=a=>Array.isArray(a)&&a.length==N&&a.every(q=>n(q)&&q>=-1&&q<=172800),tt=bom(j.t),tw=tt&&bom(j.w),mm=new Set(Array.isArray(j.m)?j.m.slice(0,N):[]);for(let i=0;i<j.l.length;i+=2){const k=i/2;l.push({x:j.l[i]/10,y:j.l[i+1]/10,...(tt&&k&&j.t[k]>=0?{s:j.t[k],w:tw?Math.max(0,j.w[k]):0}:{}),...(k&&mm.has(k)?{m:1}:{})})}const L=mede(l),T=L.at(-1).d;if(T<20)throw Error('O arquivo do roteiro está com defeito.');
 return{nome:limpa(j.nome,40)||'Roteiro',o:[j.o[0],j.o[1]],vm:n(j.vm)&&j.vm>0&&j.vm<70?j.vm:0,l:L,tr:trDe(j.tr,T),p:ordena((Array.isArray(j.p)?j.p:[]).slice(0,2000).filter(p=>n(p?.d)&&p.d>=0&&p.d<=T+1).map(p=>({d:Math.min(T,p.d),s:Object.hasOwn(TIPOS,p.s)?p.s:'ponto',x:limpa(p.x,40),...(p.s=='opcoes'?{o:saidas(p.o)}:{})})))}}
function trDe(t,D){if(!Array.isArray(t)||t.length<2||t.length>200)return null;let u=0;const o=[];for(const q of t){if(!Number.isFinite(q?.a)||!Number.isFinite(q?.b)||q.a<u-1||q.b<=q.a||q.b>D+2)return null;u=q.b;o.push({n:limpa(q.n,30)||'Trecho',a:Math.min(D,q.a),b:Math.min(D,q.b)})}return o}
const ordena=p=>p.sort((a,b)=>a.d-b.d);
// pontos soltos em latitude e longitude (GPX): vira linha, com as marcas no lugar mais perto
// ts: hora de cada ponto, em ms, quando o arquivo traz. Salto grande no relogio e gravacao parada e retomada, as vezes dias depois: nao conta como tempo de caminho
function dePontos(nome,pts,marcas,ts){const o=pts[0],k=K.local(...o),P=pts.map((q,i)=>{const[x,y]=k.x(...q);return{x,y,t:i}});
 if(ts?.length==pts.length&&ts.every(Number.isFinite)){let t=0,d=0,an=0;const v=[0],T=[0];for(let i=1;i<P.length;i++){let dt=ts[i]-ts[i-1];if(dt<0||dt>12e5)dt=0;const m=hip(P[i].x-P[i-1].x,P[i].y-P[i-1].y);t+=dt;T.push(t);v.push(dt?m/dt*1000:v[i-1]);if(dt&&m/dt*1000>.5){d+=m;an+=dt}}const me=an?d/an*1000:0;if(me>.4&&me<60&&an>6e4)P.forEach((p,i)=>{p.t=T[i];p.v=Math.min(80,v[i])})}
 const L=linha(P),vm=(()=>{let s=0,m=0;for(let i=1;i<L.length;i++)if(L[i].s!=null){s+=L[i].s;m+=L[i].d-L[i-1].d}return s>0?m/s:0})();if(L.length<2||L.at(-1).d<20)throw Error('O arquivo não tem um caminho para seguir.');
 const p=[];for(const m of marcas.slice(0,2000)){const[x,y]=k.x(m.la,m.lo),c=passagens(L,{x,y},60).sort((a,b)=>a.e-b.e)[0];if(c)p.push({d:c.d,s:'ponto',x:limpa(m.x,40)})}return{nome:limpa(nome,40)||'Roteiro',o,vm,l:L,p:ordena(p)}}

// ---------- exemplo: trilha inventada, que cruza ela mesma e volta por um trecho ao lado ----------
function exemplo(){const P=[[0,0],[60,140],[40,300],[150,420],[330,430],[470,330],[640,340],[720,480],[650,640],[470,700],[300,620],[250,450],[300,250],[430,140],[620,120],[800,200],[900,360],[1080,420],[1200,340],[1210,180],[1120,80],[960,60],[840,-40],[660,-60],[440,-30],[200,-60]],c=[],em=i=>P[Math.max(0,Math.min(P.length-1,i))];
 for(let i=0;i<P.length-1;i++){const[a,b,q,e]=[em(i-1),em(i),em(i+1),em(i+2)];for(let u=0;u<1;u+=.05){const f=k=>.5*(2*b[k]+(q[k]-a[k])*u+(2*a[k]-5*b[k]+4*q[k]-e[k])*u*u+(3*b[k]-a[k]-3*q[k]+e[k])*u*u*u);c.push({x:f(0),y:f(1),t:c.length})}}
 const L=linha(c),T=L.at(-1).d,l=[[.04,'porteira','Porteira azul, feche ao passar'],[.115,'dir','Depois do bambu'],[.2,'ponte','Ponte de madeira'],[.29,'esq','Casa abandonada na esquina'],[.36,'buraco','Vala do lado direito'],[.435,'bife',''],[.5,'opcoes',''],[.575,'agua','Riacho raso'],[.65,'parada','Lanche no galpão'],[.69,'zera','Placa do sítio'],[.735,'dir','Pinheiro grande'],[.8,'atoleiro','Passe pela esquerda'],[.875,'descida','Vá em primeira marcha'],[.94,'casa','Casa azul à esquerda']];
 return{nome:'Trilha de exemplo',o:[-25.5,-49.1],vm:7,l:L,p:l.map(([f,s,x])=>({d:dec(T*f),s,x,...(s=='opcoes'?{o:{e:'Estrada para a cidade',r:'Trilha tranquila',d:'Trilha pesada',g:'r'}}:{})}))}}
return{aMao,liga,naMao,TIPOS,relogio,contrario,trechos,separa,vaos,junta,ordemTr,semTr,corta,beco,mede,linha,naHora,em,vira,passagens,distancia,segue,proximos,para,de,dePontos,ordena,exemplo,limpa,saidas}})();
if(typeof module!='undefined')module.exports=RoteiroCalc;

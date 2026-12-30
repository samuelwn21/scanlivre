// ScanLivre: contas da Arrancada (0 a 100, 201 e 402 metros, retomada). Sem tela, para dar para testar separado.
// O acelerometro diz a hora exata da saida e o que acontece entre um ponto e outro do GPS. O GPS corrige a deriva.
// Tempos em ms na entrada e na saida; velocidade em m/s; aceleracao em m/s2.
const ArrancadaCalc=(()=>{
const hip=Math.hypot,esc3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mult=(a,k)=>a.map(x=>x*k),som=(a,b)=>a.map((x,i)=>x+b[i]),tam=a=>hip(...a),PARADO=1500;
// parado: media e balanco das ultimas leituras. Serve para saber onde e o chao e se o celular esta firme
function repouso(m,t1,jan=PARADO){const l=m.filter(x=>x.t>t1-jan&&x.t<=t1);if(l.length<jan/60)return null;const g=mult(l.reduce((s,x)=>som(s,x.a),[0,0,0]),1/l.length);let e=0;for(const x of l)e+=tam(som(x.a,mult(g,-1)))**2;return{g,dp:Math.sqrt(e/l.length),n:l.length}}
// tira o balanco do motor: media de 5 leituras em volta
function alisa(m,k=2){return m.map((x,i)=>{let s=[0,0,0],n=0;for(let j=Math.max(0,i-k);j<=Math.min(m.length-1,i+k);j++){s=som(s,m[j].a);n++}return{t:x.t,a:mult(s,1/n)}})}
// parte da aceleracao que esta no chao, em dois eixos
function chao(g){const u=mult(g,1/tam(g)),r=Math.abs(u[0])<.8?[1,0,0]:[0,1,0],p=som(r,mult(u,-esc3(r,u))),e1=mult(p,1/tam(p)),e2=[u[1]*e1[2]-u[2]*e1[1],u[2]*e1[0]-u[0]*e1[2],u[0]*e1[1]-u[1]*e1[0]];return a=>{const d=som(a,mult(g,-1));return[esc3(d,e1),esc3(d,e2)]}}

// m:[{t,a:[x,y,z]}] com a gravidade junto; g:[{t,v,ac}] do GPS; t0: hora em que ficou pronto, ainda parado
// o: tau fixo (atraso do GPS ja conhecido, ms), ou antes:{t,d}, o atraso que se espera deste celular e a duvida dele. Numa prova curta o
// GPS manda uns 8 pontos, e so com eles a conta do atraso escorrega ate 1 segundo (Fox, 28/12/2026)
function analisa(m,g,t0,o={}){
 g=g.filter(p=>Number.isFinite(p.v)&&p.v>=0&&(p.ac==null||p.ac<=30)).sort((a,b)=>a.t-b.t);const rp=repouso(m,t0);if(!rp)return so(g,t0);
 const N=chao(rp.g),h=alisa(m.filter(x=>x.t>=t0-PARADO)).map(x=>({t:x.t,h:N(x.a)}));if(h.length<20)return so(g,t0);
 // saida: a aceleracao no chao passa do balanco e continua. Depois volta ate onde ela comecou
 const lim=Math.max(.45,rp.dp*1.2);let i0=-1;for(let i=0;i<h.length&&i0<0;i++){if(h[i].t<t0||hip(...h[i].h)<lim)continue;let n=0,b=0,s=[0,0];for(let j=i;j<h.length&&h[j].t<h[i].t+400;j++){n++;s[0]+=h[j].h[0];s[1]+=h[j].h[1];if(hip(...h[j].h)>=lim)b++}if(b>=n*.75&&hip(...s)/n>lim)i0=i}
 if(i0<0)return null;const pico=hip(...h[i0].h);while(i0>0&&hip(...h[i0-1].h)>Math.max(.12,pico*.25)&&h[i0].t>t0-300)i0--;const ts=h[i0].t;
 // integra os dois eixos do chao desde a saida
 const I=[];{let a=0,b=0,p=null;for(const x of h){if(x.t>=ts&&p){const dt=Math.min(.2,(x.t-p.t)/1000);a+=(x.h[0]+p.h[0])/2*dt;b+=(x.h[1]+p.h[1])/2*dt}I.push([a,b]);p=x}}
 const na=t=>{let l=0,r=h.length-1;if(t<=h[0].t)return[0,0];if(t>=h[r].t)return null;while(r-l>1){const k=l+r>>1;h[k].t<=t?l=k:r=k}const u=(t-h[l].t)/((h[r].t-h[l].t)||1);return[I[l][0]+(I[r][0]-I[l][0])*u,I[l][1]+(I[r][1]-I[l][1])*u]};
 // para que lado e a frente do carro, e quanto o GPS chega atrasado: o par que melhor casa com as velocidades do GPS
 const usa=g.filter(p=>p.t>ts+200&&p.t<h.at(-1).t);let melhor=null;if(usa.length>=3)for(let tau=o.tau??-1000;tau<=(o.tau??3500);tau+=50){const M=[[0,0,0],[0,0,0],[0,0,8]],V=[0,0,0],L=[];let vv=0,sw=0;for(const p of usa){const q=na(p.t-tau),d=Math.max(0,p.t-tau-ts)/1000;if(!q)continue;const l=[q[0],q[1],d],w=1/(1+d/12);L.push(1);vv+=p.v*p.v*w;sw+=w;for(let i=0;i<3;i++){for(let j=0;j<3;j++)M[i][j]+=l[i]*l[j]*w;V[i]+=l[i]*p.v*w}}if(L.length<3)continue;// a frente e uma direcao, entao so o angulo e livre. Com o tamanho livre, a conta trocava aceleracao por subida e desconfiava de medida boa
  const cu=q=>{const x=Math.cos(q),y=Math.sin(q),b=(V[2]-M[0][2]*x-M[1][2]*y)/M[2][2];return[vv-2*(x*V[0]+y*V[1])+x*x*M[0][0]+2*x*y*M[0][1]+y*y*M[1][1]-b*b*M[2][2],x,y]};let q0=0,e0=1/0;for(let i=0;i<48;i++){const q=i*Math.PI/24,[e]=cu(q);if(e<e0){e0=e;q0=q}}for(let s=Math.PI/48;s>.002;s/=2)for(const q of[q0-s,q0+s]){const[e]=cu(q);if(e<e0){e0=e;q0=q}}
  const nota=e0/sw+(o.antes?.3*((tau-o.antes.t)/o.antes.d)**2:0);if(!melhor||nota<melhor.nota)melhor={nota,e:e0,tau,c:[Math.cos(q0),Math.sin(q0)],rm:Math.sqrt(Math.max(0,e0)/sw),vm:Math.sqrt(vv/sw)}}
 let f=null,tau=350,seguro=true;if(melhor&&melhor.rm<Math.max(.9,melhor.vm*.16)){f=melhor.c;tau=melhor.tau}
 else{let s=[0,0];for(let i=i0;i<h.length&&h[i].t<ts+1200;i++){s[0]+=h[i].h[0];s[1]+=h[i].h[1]}const k=hip(...s);if(!k)return so(g,t0);f=[s[0]/k,s[1]/k];seguro=false}
 // junta os dois: velocidade e erro lento do acelerometro (celular inclinando, subida). Vai e volta no tempo
 const X=h.slice(Math.max(0,i0-5)),n=X.length,F=[],P1=[],P2=[],gp=usa.map(p=>({t:p.t-tau,v:p.v,s:o.sig||(p.v<1.5?1:.35)}));let x=[0,0],C=[1e-5,0,0,.01],k=0;
 for(let i=0;i<n;i++){const dt=i?Math.min(.2,(X[i].t-X[i-1].t)/1000):0,a=i?(X[i].h[0]*f[0]+X[i].h[1]*f[1]+X[i-1].h[0]*f[0]+X[i-1].h[1]*f[1])/2:0;
  const xp=[x[0]+(X[i].t<=ts?0:(a-x[1])*dt),x[1]],[a0,b0,c0,d0]=C,Cp=[a0-dt*(b0+c0)+dt*dt*d0+(X[i].t<=ts?0:.09*dt),b0-dt*d0,c0-dt*d0,d0+.02*dt];F.push({dt:X[i].t<=ts?0:dt,xp,Cp});x=xp;C=Cp;
  while(k<gp.length&&gp[k].t<=X[i].t){const z=gp[k++],S=C[0]+z.s*z.s,K0=C[0]/S,K1=C[2]/S,y=z.v-x[0];if(Math.abs(y)>4*Math.sqrt(S)+1.5)continue;x=[x[0]+K0*y,x[1]+K1*y];C=[C[0]-K0*C[0],C[1]-K0*C[1],C[2]-K1*C[0],C[3]-K1*C[1]]}P1.push(x);P2.push(C)}
 const V=Array(n),W=Array(n);V[n-1]=P1[n-1];W[n-1]=P2[n-1];for(let i=n-2;i>=0;i--){const{dt,xp,Cp}=F[i+1],[a,b,c,d]=P2[i],T=[a-b*dt,b,c-d*dt,d],D=Cp[0]*Cp[3]-Cp[1]*Cp[2];if(Math.abs(D)<1e-14){V[i]=P1[i];W[i]=P2[i];continue}const v=[Cp[3]/D,-Cp[1]/D,-Cp[2]/D,Cp[0]/D],G=[T[0]*v[0]+T[1]*v[2],T[0]*v[1]+T[1]*v[3],T[2]*v[0]+T[3]*v[2],T[2]*v[1]+T[3]*v[3]],e0=V[i+1][0]-xp[0],e1=V[i+1][1]-xp[1];V[i]=[P1[i][0]+G[0]*e0+G[1]*e1,P1[i][1]+G[2]*e0+G[3]*e1];const q=[W[i+1][0]-Cp[0],W[i+1][1]-Cp[1],W[i+1][2]-Cp[2],W[i+1][3]-Cp[3]],r=[G[0]*q[0]+G[1]*q[2],G[0]*q[1]+G[1]*q[3]];W[i]=[P2[i][0]+r[0]*G[0]+r[1]*G[1],0,0,P2[i][3]]}
 let d=0;const c=X.map((p,i)=>{const v=p.t<=ts?0:Math.max(0,V[i][0]);if(i)d+=(v+Math.max(0,X[i-1].t<=ts?0:V[i-1][0]))/2*Math.min(.2,(p.t-X[i-1].t)/1000);return{t:p.t-ts,v,d,s:Math.sqrt(Math.max(1e-6,W[i][0]))}}).filter(p=>p.t>=0);
 // celular solto: no fim, a gravidade aponta para outro lado
 const vm=c.reduce((q,p)=>Math.max(q,p.v),0);return{ts,c,vm,tau,acel:true,seguro,gps:usa.length,dp:rp.dp,rm:melhor?.rm??null}}
// velocidade do carro na hora t. l: [{t,v em m/s}] em ordem
function noCarro(l,t){let a=0,b=l.length-1;if(b<1||t<l[0].t||t>l[b].t)return null;while(b-a>1){const k=a+b>>1;l[k].t<=t?a=k:b=k}return l[b].t-l[a].t>1500?null:l[a].v+(l[b].v-l[a].v)*(t-l[a].t)/((l[b].t-l[a].t)||1)}
const LEITOR=100;// a velocidade chega pelo leitor uns 100 ms depois
// quanto a curva se afasta das rodas. Fica de fora a saida, onde a roda patina
// A escala da velocidade do carro fica livre entre 0 e 5% a mais
function contraCarro(r,l){let s=0,n=0,passa=0;const A=[];for(const p of r.c){if(p.t<1500)continue;const q=noCarro(l,p.t+r.ts+LEITOR);if(q==null||q<8)continue;A.push([p.v,q]);n++;if(p.v>q*1.03+1.2)passa++}if(n<40)return null;const k=Math.max(1,Math.min(1.05,A.reduce((z,[a,b])=>z+a*b,0)/(A.reduce((z,[a])=>z+a*a,0)||1)));for(const[a,b]of A)s+=(a*k-b)**2;return {rm:Math.sqrt(s/n),passa:passa/n}}
// conta final. carro: velocidade pelo leitor; visto: atrasos do GPS medidos antes neste celular
// com leituras do carro que bastem, a curva segue as rodas; senao, o carro so acerta o atraso do GPS
// as vezes o carro rola devagar antes de arrancar: soltou o freio ou a embreagem um instante antes. O tempo conta da arrancada de verdade.
// Acha onde a aceleracao comeca a crescer, seguindo a subida dela para tras. Menos de 200 ms, ou mais de meio metro andado, nao mexe
function rolou(r){const c=r?.c;if(!r?.acel||c.length<20)return 0;const A=[];for(const p of c){if(p.t>2600)break;let a=c.findLast(q=>q.t<=p.t-60)||c[0],b=c.find(q=>q.t>=p.t+60);if(!b)break;A.push([p.t,(b.v-a.v)/((b.t-a.t)/1000||1)])}
 const no=(x,de=0)=>{for(let i=1;i<A.length;i++)if(A[i][0]>=de&&A[i-1][1]<x&&A[i][1]>=x)return A[i-1][0]+(A[i][0]-A[i-1][0])*(x-A[i-1][1])/(A[i][1]-A[i-1][1]);return null},a=no(.8),b=a==null?null:no(1.6,a);if(b==null)return 0;
 const z=Math.round(a-(b-a)),p=c.findLast(q=>q.t<=z);return z>=200&&z<=4000&&p&&p.d<.5&&p.v<1.2?z:0}
function desconta(r,z){const d0=c=>c.findLast(q=>q.t<=z)?.d||0,x=d0(r.c);r.c=[{...r.c.findLast(q=>q.t<=z),t:0,d:0},...r.c.filter(q=>q.t>z).map(q=>({...q,t:q.t-z,d:q.d-x}))];r.ts+=z;return r}
function fecha(m,g,t0,o={}){const r=fechaJa(m,g,t0,o),z=rolou(r);if(!z)return r;desconta(r,z);r.rolou=z;for(const x of r.lados||[])desconta(x,z);return r}
function fechaJa(m,g,t0,{carro=[],visto=[]}={}){const antes=esperado(visto),l=carro.filter(p=>Number.isFinite(p.v)).sort((a,b)=>a.t-b.t);let r=analisa(m,g,t0,{antes});if(!r?.acel)return r;let d=antes.d,de=visto.length?'celular':'padrao';
 if(l.length>10&&contraCarro(r,l)){let q=null;for(let tau=0;tau<=2500;tau+=50){const x=analisa(m,g,t0,{tau});if(!x?.acel)continue;const k=contraCarro(x,l);if(!k)continue;const n=k.rm**2+(x.rm??9)**2+.05*((tau-antes.t)/antes.d)**2;if(!q||n<q.n)q={n,x,k}}if(q&&q.k.rm<2.5){r=q.x;d=150;de='carro';r.rodas=q.k}}
 // com o leitor, a curva segue as rodas. O atraso do GPS do celular muda no meio da arrancada (Clio, 29/12/2026: de 0,5 a 2 s), e nenhum
 // atraso fixo conserta. A saida fica de fora, porque a roda pode patinar. A escala do velocimetro entra na margem: 2,5% para cada lado
 const w=k=>l.filter(p=>p.t>r.ts+1200&&p.v>=2.5).map(p=>({t:p.t,v:(p.v+.08)*k,ac:1})),W=w(1);if(W.length>=8&&W.every((p,i)=>!i||p.t-W[i-1].t<1500)){const x=analisa(m,W,t0,{tau:LEITOR,sig:.45});if(x?.acel&&x.seguro&&x.rm<.9){const dif=contraCarro(r,l)?.rm??0;x.tau=r.tau;x.de='rodas';x.difGps=dif;x.lados=[.975,1.025].map(k=>analisa(m,w(k),t0,{tau:LEITOR,sig:.45})).filter(q=>q?.acel);return x}}
 r.de=de;r.lados=[-d,d].map(k=>analisa(m,g,t0,{tau:Math.round((r.tau+k)/50)*50})).filter(x=>x?.acel);return r}
function esperado(visto){const l=visto.filter(x=>x>=0&&x<=2500).slice(-9).sort((a,b)=>a-b);return l.length?{t:l[l.length>>1],d:l.length>2?200:300}:{t:1000,d:400}}
// a duvida do atraso entra na margem: a mesma prova com o atraso um pouco para cada lado
function margemTotal(r,p,id){const l=(r.lados||[]).map(x=>prova(x,id)?.ms).filter(x=>x!=null);return Math.min(3000,Math.round(hip(p.er,...(l.length?[Math.max(...l.map(x=>Math.abs(x-p.ms)))]:[]))))}
// sem acelerometro: so o GPS, em linha reta entre os pontos. Erra mais
function so(g,t0){const l=g.filter(p=>p.t>=t0-1500);let i=l.findIndex((p,k)=>p.v>1.2&&l[k+1]?.v>p.v);if(i<1)return null;const a=l[i-1],b=l[i],c1=l[i+1],ac=Math.max(.5,(c1.v-b.v)/((c1.t-b.t)/1000)),ts=Math.max(a.t,b.t-b.v/ac*1000);let d=0;const c=[{t:0,v:0,d:0,s:.5}];for(const p of l.slice(i)){const u=c.at(-1);d+=(u.v+p.v)/2*(p.t-ts-u.t)/1000;c.push({t:p.t-ts,v:p.v,d,s:.5})}return{ts,c,vm:Math.max(...c.map(p=>p.v)),tau:0,acel:false,seguro:true,gps:l.length-i,dp:0}}

// retomada: o carro ja vem andando. carro: velocidade pelo leitor, em numero inteiro, por isso a media de tres; g: GPS
function andando(carro,g){const B=carro.filter(p=>Number.isFinite(p.v)).sort((a,b)=>a.t-b.t),bom=B.length>=8,l=bom?B.map((p,i)=>{const q=B.slice(Math.max(0,i-1),i+2);return i&&i<B.length-1&&q[2].t-q[0].t<1500?{t:p.t,v:(q[0].v+2*q[1].v+q[2].v)/4}:p}):g.filter(p=>Number.isFinite(p.v)&&p.v>=0&&(p.ac==null||p.ac<=30)).sort((a,b)=>a.t-b.t);if(l.length<3)return null;let d=0;const c=l.map((p,i)=>{if(i)d+=(p.v+l[i-1].v)/2*Math.min(3,(p.t-l[i-1].t)/1000);return{t:p.t-l[0].t,v:p.v,d,s:.3}});return{ts:l[0].t,c,vm:Math.max(...c.map(p=>p.v)),tau:0,acel:false,seguro:true,gps:g.length,dp:0,de:bom?'retleitor':'retgps'}}
// primeira vez que chega nesse valor. de: a partir de que tempo procurar
function chega(c,k,x,de=0){for(let i=1;i<c.length;i++){if(c[i].t<de||c[i-1][k]>=x||c[i][k]<x)continue;const a=c[i-1],b=c[i],u=(x-a[k])/((b[k]-a[k])||1);return{t:a.t+(b.t-a.t)*u,v:a.v+(b.v-a.v)*u,d:a.d+(b.d-a.d)*u,s:b.s,i}}return null}
// margem de erro do tempo: quanto a velocidade pode estar errada, dividido por quanto ela sobe ali
function margem(r,p){if(!p)return null;const c=r.c;if(!r.acel)return r.de=='retleitor'?200:500;let a=p.i,b=p.i;while(a>0&&c[p.i].t-c[a].t<250)a--;while(b<c.length-1&&c[b].t-c[p.i].t<250)b++;const ac=Math.max(.4,(c[b].v-c[a].v)/((c[b].t-c[a].t)/1000||1));return Math.round(Math.min(1500,hip(50,p.s/ac*1000)))}
// 100 metros, ou a distancia que a pessoa digitar: dm seguido dos metros
const def=id=>{if(Object.hasOwn(PROVAS,id))return PROVAS[id];const m=/^dm([1-9]\d{1,3})$/.exec(id||''),n=m&&+m[1];return n>=20&&n<=2000?[n+' metros',n]:null};
// a mesma prova medida por outra fonte de velocidade (GPS ou velocimetro), contando da mesma saida. l: [[ms desde a saida, m/s]]
function porOutra(l,id){let d=0;const c=[{t:0,v:0,d:0,s:.5}];for(const[t,v]of l){const u=c.at(-1);if(t<=u.t||t-u.t>4000)if(t<=u.t)continue;else return null;d+=(u.v+v)/2*(t-u.t)/1000;c.push({t,v,d,s:.5})}return c.length>3?prova({c,acel:false},id):null}
const PROVAS={v60:['0 a 60 km/h',0,60],v80:['0 a 80 km/h',0,80],v100:['0 a 100 km/h',0,100],v120:['0 a 120 km/h',0,120],v200:['0 a 200 km/h',0,200],d201:['201 metros',201.168],d402:['402 metros',402.336],r60:['60 a 100 km/h',60,100],r80:['80 a 120 km/h',80,120]};
// resultado de uma prova numa curva
function prova(r,id){const P=def(id);if(!r||!P)return null;if(id[0]=='d'){const p=chega(r.c,'d',P[1]);return p&&{ms:p.t,v:p.v,er:margem(r,p)}}
 const fim=chega(r.c,'v',P[2]/3.6);if(id[0]=='v')return fim&&{ms:fim.t,d:fim.d,er:margem(r,fim)};
 // retomada: a ultima passagem por baixo antes de chegar em cima
 let de=0,melhor=null;for(;;){const f=chega(r.c,'v',P[2]/3.6,de);if(!f)break;let a=null,q=de;for(;;){const x=chega(r.c,'v',P[1]/3.6,q);if(!x||x.t>=f.t)break;a=x;q=r.c[x.i].t+1}if(a){const ms=f.t-a.t;if(!melhor||ms<melhor.ms)melhor={ms,ini:a.t,d:f.d-a.d,er:Math.round(hip(margem(r,a),margem(r,f)))}}de=r.c[f.i].t+1}return melhor}
function parciais(r){const o=[];for(const k of[40,60,80,100,120,140,160,180,200]){const p=chega(r.c,'v',k/3.6);if(p)o.push({n:'0 a '+k+' km/h',ms:p.t,d:p.d})}for(const[n,m]of[['18 metros',18.288],['100 metros',100],['201 metros',201.168],['402 metros',402.336]]){const p=chega(r.c,'d',m);if(p)o.push({n,ms:p.t,v:p.v})}return o}
// curva curta para guardar
const enxuga=(c,n=120)=>{const T=c.at(-1).t,o=[];let i=0;for(let k=0;k<=n;k++){const t=T*k/n;while(i<c.length-2&&c[i+1].t<=t)i++;const a=c[i],b=c[i+1]||a,u=(t-a.t)/((b.t-a.t)||1);o.push([Math.round(t),+(a.v+(b.v-a.v)*u).toFixed(2),+(a.d+(b.d-a.d)*u).toFixed(1)])}return o};
return{PROVAS,andando,def,fecha,esperado,margemTotal,porOutra,repouso,analisa,prova,parciais,enxuga,chega}})();
if(typeof module!='undefined')module.exports=ArrancadaCalc;

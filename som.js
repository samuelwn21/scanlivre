// ScanLivre: rotacao pelo som do motor. Conta pura, sem microfone, para poder testar separado.
// Cada explosao faz um barulho, e a repeticao delas e a nota do motor. Todo som vira uma tabela de "quanto cada nota esta forte";
// depois um caminho continuo passa por ela, porque a rotacao de um motor nao pula de uma hora para outra.
// O audio nao precisa ser guardado: so a tabela, que nao da para ouvir de volta.
const Som=(()=>{
const FA=4000,JAN=1024,NF=4096,PASSO=100,DE=12,RAZ=1.018,NB=205; // 205 notas, de 12 a 460 Hz
const nota=i=>DE*RAZ**i,cos=new Float64Array(NF/2),sen=new Float64Array(NF/2),hann=Float64Array.from({length:JAN},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(JAN-1)));for(let i=0;i<NF/2;i++){cos[i]=Math.cos(2*Math.PI*i/NF);sen[i]=-Math.sin(2*Math.PI*i/NF)}
function fft(re,im){for(let i=1,j=0;i<NF;i++){let b=NF>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const a=re[i];re[i]=re[j];re[j]=a}}for(let n=2;n<=NF;n<<=1){const h=n>>1,s=NF/n;for(let i=0;i<NF;i+=n)for(let j=0;j<h;j++){const c=cos[j*s],d=sen[j*s],a=i+j,b=a+h,x=re[b]*c-im[b]*d,y=re[b]*d+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
// forca de cada nota num pedaco de som: soma os harmonicos dela e desconta o que fica no meio
function tabela(x){const re=new Float64Array(NF),im=new Float64Array(NF);let m=0;for(const v of x)m+=v;m/=x.length;for(let i=0;i<JAN;i++)re[i]=(x[i]-m)*hann[i];fft(re,im);const H=NF/2,a=new Float64Array(H),s=new Float64Array(H+1);for(let i=0;i<H;i++){a[i]=Math.sqrt(Math.hypot(re[i],im[i]));s[i+1]=s[i]+a[i]}
 // tira o fundo: vento e forte no grave, mas espalhado; motor e fino
 for(let i=0;i<H;i++){const l=Math.max(0,i-60),h=Math.min(H,i+61);a[i]=Math.min(3,a[i]/((s[h]-s[l])/(h-l)+1e-9))}
 const df=FA/NF,em=f=>{const p=f/df,i=Math.floor(p);return i>=H-2?1:Math.max(a[i],a[i+1])},o=new Uint8Array(NB);for(let i=0;i<NB;i++){const f=nota(i);let q=0,w=0;for(let h=1;h<=10&&h*f<1500;h++){const g=1/h**.35;q+=g*(em(h*f)-.75*em((h-.5)*f));w+=g}o[i]=Math.max(0,Math.min(255,Math.round(q/w*95+30)))}return o}
// entra som a 4000 por segundo, sai uma tabela a cada 100 ms
// Som baixo demais nao e motor: sai uma tabela vazia, e a rotacao some, no painel e na gravacao. Sem isso, ventilador e geladeira viravam rotacao num quarto quieto.
// volume em dB aproximados: pela regra do Android, 90 dB entregam -22 dB. Cada celular varia uns 3 a 6
const SILENCIO=52;
function ouvido(sai){let b=new Float32Array(JAN),n=0,falta=0,baixo=99;return(t,x)=>{for(let i=0;i<x.length;i++){b.copyWithin(0,1);b[JAN-1]=x[i];n++;if(n>=JAN&&--falta<=0){falta=FA*PASSO/1000;let m=0,e=0;for(const v of b)m+=v;m/=JAN;for(const v of b)e+=(v-m)**2;const vol=10*Math.log10(e/JAN+1e-12)+112;baixo=vol<SILENCIO?baixo+1:0;sai(t-(x.length-1-i)*1000/FA-JAN*500/FA,baixo>4?new Uint8Array(NB):tabela(b),vol)}}}}
// caminho continuo. A nota muda no maximo uns 7% a cada passo
function rastro(faixa=[0,NB-1]){let c=new Float32Array(NB),v=[],n=0;const[A,B]=faixa;return{poe(o){const d=new Float32Array(NB).fill(1e9),k=new Uint8Array(NB);let mi=1e9;let me=0;for(let i=A;i<=B;i++)me+=o[i];me/=B-A+1;for(let i=A;i<=B;i++){let m=1e9,q=0;for(let j=-4;j<=4;j++){const a=i-j;if(a<A||a>B)continue;const z=c[a]+.035*j*j;if(z<m){m=z;q=j+4}}d[i]=m-(o[i]-me)/40;k[i]=q;if(d[i]<mi)mi=d[i]}for(let i=A;i<=B;i++)d[i]-=mi;c=d;v.push(k);n++},
 agora(){let b=A;for(let i=A;i<=B;i++)if(c[i]<c[b])b=i;return b},caminho(){const p=new Uint8Array(n);let i=this.agora();for(let t=n-1;t>=0;t--){p[t]=i;i-=v[t][i]-4}return p}}}
// motor: {t: 2 ou 4 tempos, c: cilindros, mt: moto}. A faixa procurada e a mesma no painel e na gravacao; so o giro maximo muda entre moto e kart. Quantas explosoes por volta do virabrequim
const porVolta=m=>m.c*(m.t==2?1:.5),rpm=(f,m)=>f*60/porVolta(m),faixa=m=>{const i=r=>Math.max(0,Math.min(NB-1,Math.round(Math.log(r/60*porVolta(m)/DE)/Math.log(RAZ))));return[i(m.c>2?650:1100),i(m.mt?(m.t==2?12500:m.c==1?10500:14500):m.t==2?17000:m.c==1?7500:9000)]};
// quadros: [{t,o}]. Devolve a nota em Hz e o quanto ela sobressai
function serie(q,m){const f=faixa(m),r=rastro(f);for(const x of q)r.poe(x.o);const p=r.caminho();return q.map((x,i)=>{let me=0;for(let k=f[0];k<=f[1];k++)me+=x.o[k];me/=f[1]-f[0]+1;const s=(k)=>p[k]===undefined?p[i]:p[k],z=(s(i-2)+2*s(i-1)+3*p[i]+2*s(i+1)+s(i+2))/9;return{t:x.t,f:nota(z),c:x.o[p[i]]-me}})}
// o quanto a nota sobressai, suavizado. Vento e chiado ficam perto de 27; abaixo de CERTO, melhor nao mostrar numero
const CERTO=30,firme=(c,o,k,m)=>{const[a,b]=faixa(m);let me=0;for(let i=a;i<=b;i++)me+=o[i];me=o[k]-me/(b-a+1);return c==null?me*.5:c+(me-c)*.1};
// depois da gravacao: tira os pedacos em que a nota nao sobressai (silencio, vento, chiado) e o que sobra curto demais para ser motor
function certas(l){const n=l.length,s=[0];for(const p of l)s.push(s.at(-1)+p.c);const ok=l.map((p,i)=>{const a=Math.max(0,i-10),b=Math.min(n,i+11);return(s[b]-s[a])/(b-a)>=CERTO+3}),o=[];for(let i=0;i<n;){let j=i;while(j<n&&ok[j]==ok[i])j++;if(ok[i]&&j-i>=10)for(let k=i;k<j;k++)o.push(l[k]);i=j}return o}
return{CERTO,SILENCIO,certas,firme,FA,JAN,NB,PASSO,nota,tabela,ouvido,rastro,serie,rpm,faixa,porVolta}})();
if(typeof module!='undefined')module.exports=Som;

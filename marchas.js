// ScanLivre: em que marcha o carro esta. Nenhum carro comum conta isso no OBD2, mas com a marcha engatada a rotacao dividida pela
// velocidade da sempre o mesmo numero. Compara com a tabela do carro ou com o que aprendeu andando. Sem tela, para testar separado.
const Marchas=(()=>{
// rpm para cada km/h, da primeira para cima: relacao da marcha x diferencial, com a escala acertada pelos logs de 27 e 28/12/2026
const TAB={clio:[4.09,2.24,1.39,1.03,.79].map(x=>x*41.6),fox:[3.455,1.954,1.281,.927,.74,.611].map(x=>x*40.2)};
// sem marcha fixa: nao da para saber deste jeito
const SEM=['asx','kart','pajero'];
// de 0D em 0D a velocidade vem sem casas: devagar, 1 km/h pesa mais
const folga=v=>.045+.55/v;
function de(R,rpm,v){if(!R?.length||!(v>=4)||!(rpm>950))return 0;/* abaixo disso e o motor em marcha lenta com o carro embalado */const q=rpm/v;let m=0,e=1;R.forEach((r,i)=>{if(!r)return;const x=Math.abs(Math.log(q/r));if(x<e){e=x;m=i+1}});return e<=folga(v)?m:0}
// aprende num carro sem tabela: junta o tempo em cada relacao que ficou firme e procura os montes
const PASSO=Math.log(1.02),casa=q=>Math.round(Math.log(q)/PASSO);
function montes(H){const s=k=>(H[k-1]||0)+(H[k]||0)+(H[k+1]||0),K=Object.keys(H).map(Number).sort((a,b)=>b-a),o=[];for(const k of K){if(s(k)<6)continue;if([1,2,3,4].some(d=>s(k+d)>s(k)||s(k-d)>s(k)))continue;const r=Math.exp(PASSO*((k-1)*(H[k-1]||0)+k*(H[k]||0)+(k+1)*(H[k+1]||0))/s(k));if(o.length&&o.at(-1)/r<1.1)continue;o.push(r)}
 // numera: a primeira de carro de passeio da mais de 108 rpm por km/h; se a maior que apareceu e menor, a primeira ainda nao foi vista
 if(o.length<2)return[];const R=[];if(o[0]<=108)R.push(0);if(o[0]<=66)return[];o.forEach((r,i)=>{if(i&&o[i-1]/r>(R.length==1?2.3:1.75))R.push(0);R.push(r)});return R.length<=8?R:[]}
function aprendiz(H={}){let ini=null,q0=0,ult=0;const h={};for(const[k,v]of Object.entries(H||{}))if(/^\d{1,4}$/.test(k)&&v>0&&v<1e6)h[k]=+v;let sujo=0;return{h,get novo(){return sujo},limpo(){sujo=0},poe(rpm,v,t){const q=v>=12&&rpm>1000?rpm/v:0;if(!q||q<12||q>260||t-ult>1500||ini!=null&&Math.abs(Math.log(q/q0))>.03){ini=q?t:null;q0=q;ult=t;return}const dt=Math.min(.6,(t-ult)/1000);ult=t;if(t-ini>1200){const k=casa(q);h[k]=(h[k]||0)+dt;sujo+=dt}}}}
// ao vivo: so troca depois de duas contas iguais. 0 e ponto morto ou embreagem
function vivo(){let m=null,c=null,n=0;return{poe(x){if(x==c)n++;else{c=x;n=1}if(n>=2)m=c;return m},get m(){return m}}}
const antes=(l,t)=>{let a=0,b=l.length;while(a<b){const i=a+b>>1;l[i][0]<=t?a=i+1:b=i}return a-1};
const no=(l,t)=>{const i=antes(l,t),a=l[i],b=l[i+1];if(!a||!b||b[0]-a[0]>4000)return null;return a[1]+(b[1]-a[1])*(t-a[0])/((b[0]-a[0])||1)};
// gravacao pronta. rp e ve: [[ms,valor]]. Devolve [[ms,marcha]], uma por leitura de velocidade
function serie(R,rp,ve){if(!R?.length||rp.length<3||ve.length<3)return[];const o=[];for(const[t,v]of ve){const r=no(rp,t);if(r!=null)o.push([t,de(R,r,v)])}return o.map(([t,m],i)=>{const a=o[i-1]?.[1],b=o[i+1]?.[1];return[t,m!=a&&m!=b?(a==b&&a!=null?a:0):m]})}
// a troca comeca quando a rotacao chega no pico e termina quando a marcha seguinte casa
function troca(rp,b,a,dt){let t=b,q=0;for(const[x,r]of rp)if(x>=b-450&&x<=a&&r>q){q=r;t=x}return Math.max(0,Math.round(a-t-dt/2))}
// cada marcha usada: quando entrou, ate que velocidade e rotacao foi
function resumo(R,rp,ve){const s=serie(R,rp,ve),o=[],iv=ve.slice(1).map((p,i)=>p[0]-ve[i][0]).sort((x,y)=>x-y),dt=iv[iv.length>>1]||0;let u=null;for(const[t,m]of s){if(!m)continue;if(!u||u.m!=m)o.push(u={m,a:t,b:t});u.b=t}
 return o.filter(x=>x.b-x.a>=250).map((x,i,l)=>{const ini=i?l[i-1].b:x.a,fim=l[i+1]?.a??x.b,mx=(z,a,b)=>z.filter(p=>p[0]>=a&&p[0]<=b).reduce((q,p)=>Math.max(q,p[1]),0);return{m:x.m,a:x.a,b:x.b,tr:l[i+1]?troca(rp,x.b,l[i+1].a,dt):null,v:mx(ve,x.a,Math.min(fim,x.b+300)),r:mx(rp,x.a-300,x.b+300)}})}
const nome=m=>m?m+'ª':'N';
return{TAB,SEM,de,montes,aprendiz,vivo,serie,resumo,nome}})();
if(typeof module!='undefined')module.exports=Marchas;

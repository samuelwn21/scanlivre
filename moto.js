// ScanLivre: inclinacao da moto pelo celular. Conta pura, sem tela, para poder testar separado.
// Parada ou devagar, a gravidade mostra o quanto ela deitou. Na curva a gravidade engana, porque a forca da curva a empurra para o chao da moto:
// ali vale o giro. Pela velocidade e pelo giro sai a inclinacao que segura a curva, e o giro em volta do eixo da moto da a resposta rapida.
const MotoCalc=(()=>{
const G=9.81,RAD=Math.PI/180,pt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nor=a=>{const k=Math.hypot(...a)||1;return a.map(x=>x/k)},tira=(a,u)=>{const k=pt(a,u);return a.map((x,i)=>x-k*u[i])},lim=(x,a,b)=>Math.max(a,Math.min(b,x));
// para onde fica o alto e o lado direito da tela, nos eixos do celular, conforme ele esta em pe ou deitado
const TELA={0:[[0,1,0],[1,0,0]],90:[[1,0,0],[0,-1,0]],180:[[0,-1,0],[-1,0,0]],270:[[-1,0,0],[0,1,0]]};
// zero: para que lado e "para cima" com a moto em pe, nos eixos do celular. Sem ele, supoe o suporte reto de lado
function cria(zero=null){let U=null,F=null,D=null,g=null,ang=-1,fi=0,ant=null,lo=0,v=0,vq=-1e9,quieto=0,gq=null,qt=0;const s={inc:0,f:0,r:0,imx:[0,0],le,vel,zera,limpa(){s.imx=[0,0]},get zero(){return zero}};
 function eixos(){const[T,H]=TELA[ang]||TELA[0];U=nor(zero||tira(g,H));let k=tira([T[0],T[1],T[2]-1],U);if(Math.hypot(...k)<.2)k=tira(T,U);F=nor(k);D=cr(F,U)}
 function vel(x,t){if(Number.isFinite(x)){v=x;vq=t}}
 // t em ms; a com a gravidade junto, apontando para cima; w em graus por segundo; tela: 0, 90, 180 ou 270
 function le(t,a,w,tela=0){if(!a?.every(Number.isFinite))return s;const dt=ant==null?.02:lim((t-ant)/1000,.001,.2);ant=t;if(!g)g=a.slice();else{const k=Math.min(1,dt/.25);g=g.map((x,i)=>x+(a[i]-x)*k)}
  if(tela!=ang){ang=tela;eixos()}else if(!zero&&!U)eixos();
  // o suporte ou o celular mudou de lugar: o zero antigo nao vale mais
  if(zero&&v<2&&Math.acos(lim(pt(nor(g),U),-1,1))>70*RAD){qt+=dt;if(qt>3){zero=null;qt=0;eixos()}}else qt=0;
  // sem zero, acompanha o suporte so com tudo quieto por um segundo e meio: arrancando, a aceleracao inclina a medida
  if(!gq||Math.acos(lim(pt(nor(g),nor(gq)),-1,1))>3*RAD){gq=g.slice();quieto=0}else quieto+=dt;
  if(!zero&&v<2&&quieto>1.5){const[,H]=TELA[ang]||TELA[0],n=nor(tira(g,H));if(pt(n,U)<.996)eixos()}
  const par=Math.atan2(-pt(g,D),pt(g,U)),anda=t-vq<3500?v:0,m=lim((anda-2.5)/2.5,0,1);let alvo=par,tau=.12;
  if(w?.every(Number.isFinite)){const curva=Math.asin(lim(-anda*pt(w,U)*RAD/G,-.92,.92));fi+=pt(w,F)*RAD*dt;alvo=par*(1-m)+curva*m;tau=.25+m*.65}else if(m>0)alvo=par*(1-m);
  fi+=(alvo-fi)*Math.min(1,dt/tau);fi=lim(fi,-1.4,1.4);s.inc=fi/RAD;s.r=m*Math.tan(fi);
  const fr=pt(a,F)-0;lo+=(fr-lo)*Math.min(1,dt/6);s.f+=((fr-lo)/G-s.f)*Math.min(1,dt/.2);const i=s.inc;if(i<-s.imx[0])s.imx[0]=-i;if(i>s.imx[1])s.imx[1]=i;return s}
 function zera(){if(!g)return null;zero=nor(g);fi=0;s.imx=[0,0];eixos();return zero}
 return s}
return{cria}})();
if(typeof module!='undefined')module.exports=MotoCalc;

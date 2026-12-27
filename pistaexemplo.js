// ScanLivre: carro de mentira para a tela Pista. Gera o GPS e o acelerometro de um kart numa pista inventada, ou de um trajeto na cidade.
// Tudo passa pelas mesmas contas do uso de verdade, com ruido e com o celular torto.
const PistaExemplo=(()=>{const RAD=Math.PI/180,G=9.80665;
const sorte=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const PISTA=[[0,0],[70,2],[140,0],[176,14],[182,46],[160,68],[118,66],[92,80],[98,112],[136,122],[178,116],[206,136],[200,172],[160,188],[96,184],[52,170],[40,136],[54,104],[44,74],[8,70],[-34,82],[-66,68],[-72,34],[-48,6]];
const RUA=[[0,0],[0,180],[8,320],[60,352],[240,356],[420,360],[452,392],[456,560],[460,760],[500,800],[700,806],[980,800],[1200,830],[1236,880],[1240,1080],[1244,1300],[1290,1340],[1480,1344],[1640,1350]];
function trilho(P,fecha){const n=P.length,o=[],em=i=>fecha?P[(i+n)%n]:P[Math.max(0,Math.min(n-1,i))];for(let i=0;i<(fecha?n:n-1);i++){const[a,b,c,d]=[em(i-1),em(i),em(i+1),em(i+2)];for(let u=0;u<1;u+=.02){const f=k=>.5*(2*b[k]+(c[k]-a[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(3*b[k]-a[k]-3*c[k]+d[k])*u*u*u);o.push([f(0),f(1)])}}
 // refaz com passo de 1 m e calcula a curvatura
 const q=[o[0]];let r=0;const m=fecha?[...o,o[0]]:o;for(let i=1;i<m.length;i++){let[x,y]=m[i-1];const L=Math.hypot(m[i][0]-x,m[i][1]-y);let s=1-r;while(s<=L){q.push([x+(m[i][0]-x)*s/L,y+(m[i][1]-y)*s/L]);s++}r=(L-(s-1))}
 const N=q.length,e=i=>fecha?q[(i+N)%N]:q[Math.max(0,Math.min(N-1,i))],h=i=>{const a=e(i-2),b=e(i+2);return Math.atan2(b[0]-a[0],b[1]-a[1])/RAD},H=q.map((_,i)=>h(i)),dh=(a,b)=>((b-a+540)%360+360)%360-180;return q.map((p,i)=>{const a=fecha?(i-4+N)%N:Math.max(0,i-4),b=fecha?(i+4)%N:Math.min(N-1,i+4);return{x:p[0],y:p[1],h:H[i],k:dh(H[a],H[b])*RAD/8}})}
// velocidade possivel: limite na curva, depois aceleracao e freada
function perfil(T,o){const N=T.length,v=T.map((p,i)=>Math.min(o.vm,Math.sqrt(o.lat(i)*G/Math.max(1e-4,Math.abs(p.k)))));if(o.para)for(const i of o.para)for(let k=-1;k<2;k++)if(v[i+k]!==undefined)v[i+k]=.6;const volta=o.fecha?2:1;
 for(let i=N*volta-2;i>=0;i--){const a=i%N,b=(i+1)%N;v[a]=Math.min(v[a],Math.sqrt(v[b]**2+2*o.fr(a)*G))}for(let i=1;i<N*volta;i++){const a=(i-1)%N,b=i%N;v[b]=Math.min(v[b],Math.sqrt(v[a]**2+2*o.ac*G*Math.max(.12,1-(v[a]/o.vm)**2)))}return v}
function gera(tipo,semente=7,treme=0,bat=0){const R=sorte(semente),gs=()=>Math.sqrt(-2*Math.log(R()+1e-9))*Math.cos(2*Math.PI*R()),A=[],kart=tipo=='volta',T=trilho(kart?PISTA:RUA,kart),N=T.length,certo=[];
 let t=0;const poe=(i,v,ax,k)=>A.push({t,x:T[i].x,y:T[i].y,h:T[i].h,v,f:ax,r:v*v*k});
 for(let s=0;s<60;s++){A.push({t,x:T[0].x,y:T[0].y,h:T[0].h,v:0,f:0,r:0});t+=50}
 const anda=(V,v0,parada)=>{for(let i=0;i<N;i++){const a=i?V[i-1]:v0,b=V[i],m=Math.max(.5,(a+b)/2);poe(i,b,(b*b-a*a)/2,T[i].k);t+=1000/m;if(parada?.[i])for(let s=0;s<parada[i]*20;s++){A.push({t,x:T[i].x,y:T[i].y,h:T[i].h,v:0,f:0,r:0});t+=50}}return V.at(-1)};
 if(kart){let v=.5;const nv=bat?14:8,gr={[bat]:bat?{[N-60]:90,[N-20]:35}:0,[2]:bat?{[300]:11}:0};for(let k=0;k<nv;k++){const pg=gr[k]||null,ruim=[.0,.10,.07,.05,.03,.0,.045,.02][k%8],on=Array.from({length:9},()=>R()),z=i=>on[Math.floor(i/N*9)],V=perfil(T,{fecha:1,vm:22.5,ac:.42,lat:i=>1.25*(1-ruim*2.4*z(i)),fr:i=>.72*(1-ruim*3*z(i)),para:pg?Object.keys(pg).map(Number):null});if(!k){for(let i=0;i<N;i++){const m=Math.sqrt(v*v+2*.4*G*i);if(m>=V[i])break;V[i]=Math.max(.5,m)}}certo.push(t);v=anda(V,v,pg)}certo.push(t);const V=perfil(T,{fecha:1,vm:12,ac:.3,lat:()=>.6,fr:()=>.3});for(let i=0;i<120;i++){poe(i,Math.max(3,v-=.06),-.6,T[i].k);t+=1000/v}}
 else{const pa=[0,330,1010,1900,N-3],es={330:14,1010:31,1900:22,[N-3]:4};anda(perfil(T,{vm:15.3,ac:.24,lat:()=>.36,fr:i=>i>900&&i<1015?.42:.21,para:pa}),.5,es)}
 // GPS uma vez por segundo, com erro que muda devagar. Acelerometro a 50 por segundo, com o celular virado e inclinado
 const g=[],m=[],at=i=>{let l=0,h=A.length-1;while(l<h){const q=l+h+1>>1;A[q].t<=i?l=q:h=q-1}return A[l]};let ex=0,ey=0;for(let q=0;q<t;q+=1000){ex=ex*.96+gs()*.3;ey=ey*.96+gs()*.3;const p=at(q),v=Math.max(0,p.v+gs()*.12);g.push({t:q,x:p.x+ex,y:p.y+ey,v:p.v<.3?0:v,h:p.v<1?null:(p.h+gs()*1.2+360)%360,a:q+140+R()*90})}
 const y=37*RAD,i=52*RAD;let fr=0,la=0,gi=0;const tre=treme||0;for(let q=0;q<t;q+=20){const p=at(q);fr+=(p.f-fr)*.12;la+=(p.r-la)*.12;gi+=((p.v>.5?p.r/p.v:0)-gi)*.25;const tr=p.v>1?.5+tre*3:.03,F=fr+gs()*tr,L=la+gs()*tr,U=G+gs()*tr*1.5,x1=L*Math.cos(y)-F*Math.sin(y),y1=L*Math.sin(y)+F*Math.cos(y);m.push({t:q,a:[x1,y1*Math.cos(i)+U*Math.sin(i),-y1*Math.sin(i)+U*Math.cos(i)],w:(z=>[gs()*tre*6,Math.sin(i)*z+gs()*tre*6,Math.cos(i)*z])(-(gi+.004+gs()*(.02+tre*.15))/RAD)})}
 return{g,m,certo,A,dur:t,linha:{x:T[0].x,y:T[0].y,h:T[0].h}}}
return{gera}})();
if(typeof module!='undefined')module.exports=PistaExemplo;

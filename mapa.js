// ScanLivre: mapa do dash. So mostra onde o carro esta, nao faz rota.
// Para trocar de servico de mapa, mude so este bloco. Nunca coloque chave aqui.
const SERVICO={url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',max:19,credito:'© OpenStreetMap',link:'https://www.openstreetmap.org/copyright'};
// Regras do servidor gratuito: credito sempre visivel, nada de baixar regiao antes. Por isso so pede o que cabe na tela.
const ESCURO='invert(1) hue-rotate(180deg) saturate(.55) brightness(1.15) contrast(.9)',VOLTA=40075016;
const norma=(la,lo)=>[(lo+180)/360,(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2],lisa=(a,b)=>((b-a+540)%360+360)%360-180;

export function cria(el,op){
 el.innerHTML='<div class="mt"></div><svg class="mc" viewBox="-20 -20 40 40" aria-hidden="true"><circle r="17" fill="#2f9bff33"/><path d="M0-13 9 10 0 5-9 10Z" fill="#2f9bff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg><p class="ma"></p><a class="mk" target="_blank" rel="noopener"></a>';
 const[tl,seta,aviso,cred]=el.children;cred.href=SERVICO.link;cred.textContent=SERVICO.credito;
 let cam=[],c=null,ang=0,rumo=null,pan=[0,0],solto=0,zAuto=17,zq=0,erros=0,o={...op};
 const zoom=v=>{const f={perto:18,medio:16,longe:14}[o.z];if(f)return f;const k=(v||0)*3.6,q=performance.now(),alvo=k<(zAuto<17?35:50)?17:k<(zAuto<16?80:95)?16:15;if(alvo!=zAuto&&q-zq>8000){zAuto=alvo;zq=q}return zAuto};
 const nova=z=>{const n=256*2**z,d=document.createElement('div');d.className='ml';tl.append(d);const l={z,n,d,ox:Math.floor(c[0]*n),oy:Math.floor(c[1]*n),t:new Map(),k:'',q:performance.now()};cam.push(l);return l};
 function tijolo(l,x,y){const m=2**l.z,k=x+'/'+y;if(y<0||y>=m||l.t.has(k))return;const cv=document.createElement('canvas');cv.width=cv.height=256;cv.style.left=x*256-l.ox+'px';cv.style.top=y*256-l.oy+'px';l.d.append(cv);l.t.set(k,cv);
  const im=new Image();im.decoding='async';im.onload=()=>{erros=0;const g=cv.getContext('2d');if(o.e!='claro'){if('filter'in g)g.filter=ESCURO;else cv.style.filter=ESCURO}g.drawImage(im,0,0,256,256);cv.style.opacity=1};
  im.onerror=()=>{erros++;setTimeout(()=>{if(l.t.get(k)==cv){l.t.delete(k);l.k='';cv.remove()}},8000)};
  im.src=SERVICO.url.replace('{z}',l.z).replace('{x}',(x%m+m)%m).replace('{y}',y)}
 const limpa=()=>{for(const l of cam)l.d.remove();cam=[]};
 return{muda(n){const e=n.e!=o.e;o={...n};if(e)limpa()},
  arrasta(dx,dy){const a=ang*Math.PI/180;pan[0]-=dx*Math.cos(a)-dy*Math.sin(a);pan[1]-=dx*Math.sin(a)+dy*Math.cos(a);solto=8},
  quadro(dt,p,W,H,erro){
   aviso.textContent=erro||(!p?'Procurando o GPS.':erros>3?'Sem internet para o mapa.':p.ac>150?'Posição aproximada':'');aviso.classList.toggle('meio',!p);seta.style.display=p?'':'none';if(!p||!W||!H)return;
   const idade=Math.min(2,(performance.now()-p.q)/1000),b=norma(p.la,p.lo),anda=p.v>1.5&&p.h!=null;if(anda)rumo=p.h;
   if(anda){const m=p.v*idade/(VOLTA*Math.cos(p.la*Math.PI/180)),r=p.h*Math.PI/180;b[0]+=m*Math.sin(r);b[1]-=m*Math.cos(r)}
   const z=Math.min(SERVICO.max,zoom(p.v)),n=256*2**z;if(!c||Math.hypot(b[0]-c[0],b[1]-c[1])*n>700)c=b;else{const f=Math.min(1,dt*3);c[0]+=(b[0]-c[0])*f;c[1]+=(b[1]-c[1])*f}
   const al=o.o=='carro'&&rumo!=null?rumo:0;ang+=lisa(ang,al)*Math.min(1,dt*2.5);if((solto-=dt)<0){const f=Math.max(0,1-dt*4);pan[0]*=f;pan[1]*=f}
   const cx=c[0]*n+pan[0],cy=c[1]*n+pan[1];let l=cam.at(-1);
   if(!l||l.z!=z||Math.abs(cx-l.ox)+Math.abs(cy-l.oy)>2e5)l=nova(z);
   while(cam.length>1&&(performance.now()-l.q>2500||cam.length>2))cam.shift().d.remove();
   const gira=o.o=='carro',rx=gira?Math.hypot(W,H)/2:W/2,ry=gira?rx:H/2,x0=Math.floor((cx-rx)/256),x1=Math.floor((cx+rx)/256),y0=Math.floor((cy-ry)/256),y1=Math.floor((cy+ry)/256),k=[x0,x1,y0,y1].join();
   if(k!=l.k){l.k=k;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)tijolo(l,x,y);for(const[q,cv]of l.t){const[x,y]=q.split('/').map(Number);if(x<x0-1||x>x1+1||y<y0-1||y>y1+1){cv.remove();l.t.delete(q)}}}
   for(const q of cam){const s=2**(z-q.z);q.d.style.transform=`translate(${W/2}px,${H/2}px) rotate(${-ang}deg) scale(${s}) translate(${q.ox-cx/s}px,${q.oy-cy/s}px)`}
   const a=-ang*Math.PI/180;seta.style.transform=`translate(${W/2-(pan[0]*Math.cos(a)-pan[1]*Math.sin(a))-22}px,${H/2-(pan[0]*Math.sin(a)+pan[1]*Math.cos(a))-22}px) rotate(${(rumo??0)-ang}deg)`},
  solta(){limpa();el.innerHTML=''}}}

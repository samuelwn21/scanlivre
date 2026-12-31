// ScanLivre no Android: faz as pecas do celular parecerem com as do Chrome.
// Assim o resto do codigo e o mesmo do site, e uma correcao vale para os dois.
import{Capacitor,registerPlugin,SystemBars,SystemBarsStyle}from'@capacitor/core';
import{App}from'@capacitor/app';
import{BleClient}from'@capacitor-community/bluetooth-le';
import{KeepAwake}from'@capacitor-community/keep-awake';
import{TextToSpeech}from'@capacitor-community/text-to-speech';
import{Filesystem,Directory}from'@capacitor/filesystem';
import{Share}from'@capacitor/share';

const poe=(o,k,value)=>Object.defineProperty(o,k,{value,configurable:true,writable:true});

// ---------- Bluetooth de baixa energia, com a mesma cara do Web Bluetooth ----------
class Aparelho extends EventTarget{constructor(d){super();this.id=d.deviceId;this.name=d.name;const eu=this;
 this.gatt={connected:false,
  async connect(){await BleClient.connect(eu.id,()=>{eu.gatt.connected=false;eu.dispatchEvent(new Event('gattserverdisconnected'))});eu.gatt.connected=true;
   return{getPrimaryService:async s=>({getCharacteristic:async c=>new Canal(eu.id,s,c)}),getPrimaryServices:async()=>(await BleClient.getServices(eu.id)).map(s=>({uuid:s.uuid.toLowerCase(),getCharacteristics:async()=>s.characteristics.map(c=>new Canal(eu.id,s.uuid,c.uuid,c.properties))}))}},
  disconnect(){eu.gatt.connected=false;BleClient.disconnect(eu.id).catch(()=>{})}}}}
class Canal extends EventTarget{constructor(d,s,c,p){super();Object.assign(this,{d,s,c,uuid:c,properties:p||{},value:null})}
 async startNotifications(){await BleClient.startNotifications(this.d,this.s,this.c,v=>{this.value=v;this.dispatchEvent(new Event('characteristicvaluechanged'))});return this}
 async writeValueWithResponse(b){const u=ArrayBuffer.isView(b)?b:new Uint8Array(b);await BleClient.write(this.d,this.s,this.c,new DataView(u.buffer,u.byteOffset,u.byteLength))}
 async writeValueWithoutResponse(u){await BleClient.writeWithoutResponse(this.d,this.s,this.c,new DataView(u.buffer,u.byteOffset,u.byteLength))}}
let pronto=null;
async function requestDevice(op){try{await(pronto??=BleClient.initialize({androidNeverForLocation:true}))}catch(e){pronto=null;throw Error('Sem permissão de Bluetooth. Libere nas configurações do celular, em Aplicativos, ScanLivre, Permissões.')}
 if(!await BleClient.isEnabled())try{await BleClient.requestEnable()}catch(e){throw Error('Ligue o Bluetooth do celular e tente de novo.')}
 await BleClient.setDisplayStrings({scanning:'Procurando o leitor',cancel:'Cancelar',availableDevices:'Leitores por perto',noDeviceFound:'Nenhum leitor encontrado'});
 const s=op?.filters?.find(f=>f.services)?.services;try{return new Aparelho(await BleClient.requestDevice(op?.todos?{optionalServices:op.optionalServices,displayMode:'list'}:{services:s,optionalServices:op?.optionalServices}))}catch(e){throw new DOMException('Nenhum aparelho escolhido.','NotFoundError')}}

// ---------- Bluetooth comum, dos leitores ELM327 mais baratos (SerialBt.java) ----------
const Bt=registerPlugin('SerialBt');let ouve=[];
const serial={async lista(){return(await Bt.lista()).aparelhos},async abre(endereco,dados,caiu){for(const o of ouve)await o.remove();ouve=[await Bt.addListener('dados',e=>dados(e.t)),await Bt.addListener('caiu',()=>caiu())];await Bt.abre({endereco})},async envia(t){await Bt.envia({t})},fecha(){cv++;Bt.fecha().catch(()=>{})},
 // leitura continua feita pelo Android (Ciclo.java): segue com o Waze na frente ou a tela apagada. A pagina busca os lotes quando acorda
 ciclo:{async comeca(lista,cb){const eu=++cv,re=relogio();let recebi=0,indo=null;for(const o of cOuve)await o.remove();
   const busca=()=>indo??=(async()=>{try{for(let v=0;v<50;v++){const a=performance.now(),l=await Bt.pegaCiclo({recebi}),b=performance.now();if(eu!=cv)return;re.poe(a,l.agora,b);const dif=re.dif;if(!l.tem)break;cb(l.texto.split('\n').filter(Boolean).map(x=>{const[t,c,...r]=x.split(';');return[+t+dif,c,r.join(';').replace(/\|/g,'\r')]}));recebi=l.n}}catch(e){}})().finally(()=>indo=null);
   cOuve=[await Bt.addListener('ciclo',()=>busca())];serial.ciclo.busca=busca;if(eu!=cv)return;await Bt.cicla({lista:lista.join(',')})},
  async para(){const eu=cv,q=serial.ciclo.busca;await Bt.paraCiclo();if(eu!=cv)return;await q?.();await q?.();cv++;serial.ciclo.busca=null}}};let cv=0,cOuve=[];
document.addEventListener('visibilitychange',()=>{if(!document.hidden)serial.ciclo.busca?.()});

// ---------- gravar com a tela apagada (GravaService.java) ----------
// O servico junta os dados e avisa; aqui busca os lotes. O relogio dele e acertado com o da pagina, que nao conta igual quando o celular dorme.
const Fu=registerPlugin('Fundo');let fo=[],vez=0;
const deB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),wav=n=>{const b=new DataView(new ArrayBuffer(44)),t=(p,s)=>[...s].forEach((c,i)=>b.setUint8(p+i,c.charCodeAt(0)));t(0,'RIFF');b.setUint32(4,36+n,true);t(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,16000,true);b.setUint32(28,32000,true);b.setUint16(32,2,true);b.setUint16(34,16,true);t(36,'data');b.setUint32(40,n,true);return b.buffer};
// diferenca entre o relogio do Android e o da pagina. Vale a ida e volta mais rapida que ja houve: com o leitor ligado a ponte atrasa, e uma medida ruim nao pode estragar a boa.
// Depois de acertado so muda se um dos dois pulou de verdade, como quando o celular dorme
const relogio=()=>({dif:null,erro:1/0,saltos:0,n:0,poe(a,h,b){const d=(a+b)/2-h,e=(b-a)/2;this.n++;if(this.dif==null||e<this.erro&&this.n<=14){this.dif=d;this.erro=e}else if(Math.abs(d-this.dif)>e+this.erro+120){this.dif=d;this.erro=e;this.saltos++}}});
const fundo={async comeca(op,cb){const eu=++vez;if(fo.length)await Fu.para().catch(()=>{});await fundo.larga();let recebi=0,indo=false,wa=false;const re=relogio(),acerta=async()=>{const a=performance.now(),{agora}=await Fu.hora();re.poe(a,agora,performance.now())};fundo.relogio=re;
  const busca=async()=>{if(indo||eu!=vez)return;indo=true;try{for(let v=0;v<200;v++){const l=await Fu.pega({recebi});if(!l.tem||eu!=vez)break;if(re.dif==null)await acerta();const dif=re.dif;
     for(const x of l.gps.split(';')){if(!x)continue;const q=x.split(',');cb.gps({ts:+q[0],a:+q[1]+dif,la:+q[2],lo:+q[3],v:q[4]===''?null:+q[4],h:q[5]===''?null:+q[5],ac:+q[6],al:q[7]?+q[7]:null,b:q[8]?+q[8]:null})}
     for(const x of l.mov.split(';')){if(!x)continue;const q=x.split(',').map(Number);cb.mov(q[0]+dif,[q[1],q[2],q[3]],q.length>4?[q[4],q[5],q[6]]:null)}
     if(l.som){const b=deB64(l.som),i=new Int16Array(b.buffer,0,b.length>>1);cb.som(l.somT+dif,Float32Array.from(i,v=>v/32768*(l.somG||1)))}
     if(l.audio){const b=deB64(l.audio);cb.audio(new Blob(wa?[b]:[wav(0xffffffff-36),b],{type:'audio/wav'}));wa=true}
     recebi=l.n;cb.lote()}}catch(e){}indo=false};
  let vivo,grave;const comecou=new Promise((ok,no)=>{vivo=ok;grave=no});comecou.catch(()=>{});
  fo=[await Fu.addListener('lote',()=>{vivo();busca()}),await Fu.addListener('parar',async()=>{await busca();cb.parar()}),await Fu.addListener('mudo',e=>cb.mudo?.(e.m)),await Fu.addListener('falha',e=>{if(e.grave){grave(Error(e.m));return}const m=document.querySelector('#msg');if(m){m.textContent=e.m;m.style.display='block';setTimeout(()=>m.style.display='none',7000)}})];
  let r;try{r=await Fu.comeca(op);const to=setTimeout(()=>grave(Error('O serviço não respondeu.')),5000);try{await comecou}finally{clearTimeout(to)}}catch(e){fundo.para();throw e}for(let i=0;i<6||re.erro>30&&i<14;i++)await acerta();const tm=setInterval(()=>{if(eu!=vez)clearInterval(tm);else{acerta();busca()}},15000);fundo.busca=busca;return r},
 // so ouve o motor, sem gravar. Devolve se o microfone foi liberado
 async ouve(cb){await fundo.cala();const l=fundo.ov=[await Fu.addListener('aovivo',e=>{const b=deB64(e.d),i=new Int16Array(b.buffer,0,b.length>>1);cb.som(Float32Array.from(i,v=>v/32768*(e.g||1)))}),await Fu.addListener('mudo',e=>cb.mudo(e.m)),await Fu.addListener('semsom',()=>cb.parou())];try{const r=await Fu.ouve();if(!r.som){for(const o of l)o.remove();if(fundo.ov==l)fundo.ov=null}return r.som}catch(e){for(const o of l)o.remove();if(fundo.ov==l)fundo.ov=null;throw e}},
 async cala(){const l=fundo.ov;fundo.ov=null;if(!l)return;for(const o of l)await o.remove();await Fu.cala().catch(()=>{})},
 async larga(){for(const o of fo)await o.remove();fo=[]},para(){if(!fo.length)return;vez++;Fu.para().catch(()=>{});fundo.larga()}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)fundo.busca?.()});

// ---------- voz ----------
class Fala{constructor(t){this.text=t;this.lang='pt-BR'}}
const voz={cancel(){TextToSpeech.stop().catch(()=>{})},speak(f){TextToSpeech.speak({text:f.text,lang:f.lang||'pt-BR',rate:1}).catch(()=>{})}};

// ---------- tela acesa ----------
const tela={async request(){await KeepAwake.keepAwake();const t=new EventTarget();t.release=async()=>{await KeepAwake.allowSleep();t.dispatchEvent(new Event('release'))};return t}};

// ---------- arquivos: baixar e compartilhar abrem a janela de enviar do Android ----------
const base64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=()=>no(r.error);r.readAsDataURL(b)});
async function envia(b,nome){return enviaVarios([[b,nome]])}
async function enviaVarios(l){const files=[];for(const[b,nome]of l)files.push((await Filesystem.writeFile({path:nome,data:await base64(b),directory:Directory.Cache})).uri);try{await Share.share({title:l.length>1?l.length+' arquivos do ScanLivre':l[0][1],files})}catch(e){if(!/cancel/i.test(e?.message||''))throw e;throw new DOMException('','AbortError')}}
const clica=HTMLAnchorElement.prototype.click;

export function instala(){
 document.documentElement.dataset.app='android';
 poe(navigator,'bluetooth',{requestDevice});poe(navigator,'wakeLock',tela);poe(window,'ScanSerial',serial);poe(window,'ScanFundo',fundo);
 poe(window,'SpeechSynthesisUtterance',Fala);poe(window,'speechSynthesis',voz);
 poe(navigator,'canShare',d=>!!d?.files?.length);poe(navigator,'share',async d=>{if(!d.files?.length){try{await Share.share({text:d.text})}catch(e){if(/cancel/i.test(e?.message||''))throw new DOMException('','AbortError');throw e}return}await enviaVarios([...d.files].map(f=>[f,f.name]))});
 HTMLAnchorElement.prototype.click=function(){if(this.download&&this.href.startsWith('blob:')){const n=this.download;fetch(this.href).then(r=>r.blob()).then(b=>envia(b,n)).catch(()=>{});return}clica.call(this)};
 SystemBars.setStyle({style:SystemBarsStyle.Dark}).catch(()=>{});
 // botao voltar: fecha janela, sai da tela da corrida, volta ao inicio e so entao sai do aplicativo
 App.addListener('backButton',()=>{const d=document.querySelector('dialog[open]'),q=s=>{const e=document.querySelector(s);return e&&e.offsetParent!==null&&!e.hidden?e:null};if(d){d.dispatchEvent(new Event('cancel'));d.close();return}
  if(window.ScanRoteiro?.recua())return;if(document.querySelector('#ptx.on')){document.querySelector('#ptvo').click();return}if(document.body.classList.contains('cheio')){document.querySelector('#dsai').click();return}
  const v=q('#ptb')||q('#lgb');if(v){v.click();return}if(document.body.dataset.tela!='inicio')document.querySelector('[data-t=inicio]').click();else App.minimizeApp()})}
// ---------- arquivo aberto ou compartilhado de outro aplicativo, como o WhatsApp (Recebe.java) ----------
const Rec=registerPlugin('Recebe');
async function recebe(){for(let i=0;i<100&&!window.ScanArquivo;i++)await new Promise(r=>setTimeout(r,100));if(!window.ScanArquivo)return;try{const a=await Rec.pega();if(a.tem)await window.ScanArquivo.recebe(new File([deB64(a.b64)],a.nome||'Arquivo'))}catch(e){window.ScanArquivo.recebe(null,e.message)}}
if(Capacitor.isNativePlatform()){instala();Rec.addListener('chegou',recebe);recebe()}

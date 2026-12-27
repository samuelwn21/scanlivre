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
const serial={async lista(){return(await Bt.lista()).aparelhos},async abre(endereco,dados,caiu){for(const o of ouve)await o.remove();ouve=[await Bt.addListener('dados',e=>dados(e.t)),await Bt.addListener('caiu',()=>caiu())];await Bt.abre({endereco})},async envia(t){await Bt.envia({t})},fecha(){Bt.fecha().catch(()=>{})}};

// ---------- voz ----------
class Fala{constructor(t){this.text=t;this.lang='pt-BR'}}
const voz={cancel(){TextToSpeech.stop().catch(()=>{})},speak(f){TextToSpeech.speak({text:f.text,lang:f.lang||'pt-BR',rate:1}).catch(()=>{})}};

// ---------- tela acesa ----------
const tela={async request(){await KeepAwake.keepAwake();const t=new EventTarget();t.release=async()=>{await KeepAwake.allowSleep();t.dispatchEvent(new Event('release'))};return t}};

// ---------- arquivos: baixar e compartilhar abrem a janela de enviar do Android ----------
const base64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=()=>no(r.error);r.readAsDataURL(b)});
async function envia(b,nome){const{uri}=await Filesystem.writeFile({path:nome,data:await base64(b),directory:Directory.Cache});try{await Share.share({title:nome,files:[uri]})}catch(e){if(!/cancel/i.test(e?.message||''))throw e;throw new DOMException('','AbortError')}}
const clica=HTMLAnchorElement.prototype.click;

export function instala(){
 document.documentElement.dataset.app='android';
 poe(navigator,'bluetooth',{requestDevice});poe(navigator,'wakeLock',tela);poe(window,'ScanSerial',serial);
 poe(window,'SpeechSynthesisUtterance',Fala);poe(window,'speechSynthesis',voz);
 poe(navigator,'canShare',d=>!!d?.files?.length);poe(navigator,'share',async d=>{const f=d.files[0];await envia(f,f.name)});
 HTMLAnchorElement.prototype.click=function(){if(this.download&&this.href.startsWith('blob:')){const n=this.download;fetch(this.href).then(r=>r.blob()).then(b=>envia(b,n)).catch(()=>{});return}clica.call(this)};
 SystemBars.setStyle({style:SystemBarsStyle.Dark}).catch(()=>{});
 // botao voltar: fecha janela, sai da tela da corrida, volta ao inicio e so entao sai do aplicativo
 App.addListener('backButton',()=>{const d=document.querySelector('dialog[open]'),q=s=>{const e=document.querySelector(s);return e&&e.offsetParent!==null&&!e.hidden?e:null};if(d){d.dispatchEvent(new Event('cancel'));d.close();return}
  if(document.querySelector('#ptx.on')){document.querySelector('#ptvo').click();return}if(document.body.classList.contains('cheio')){document.querySelector('#dsai').click();return}
  const v=q('#ptb')||q('#lgb');if(v){v.click();return}if(document.body.dataset.tela!='inicio')document.querySelector('[data-t=inicio]').click();else App.minimizeApp()})}
if(Capacitor.isNativePlatform())instala();

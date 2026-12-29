// ScanLivre: levar gravacoes de um aparelho para outro. Um botao so abre tudo: o tipo e reconhecido pelo conteudo, nao pelo nome.
// Pista e arrancada: JSON compactado, .scanlivre. Log: o CSV de leituras exatas. Roteiro: o arquivo dele, GPX, KML ou KMZ.
const ArquivoCalc=(()=>{const TIPOS={Float64Array,Float32Array,Uint32Array,Uint8Array};
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const guarda=a=>({t:a.constructor.name,d:b64(new Uint8Array(a.buffer,a.byteOffset,a.byteLength))});
function solta(q){if(!q||!Object.hasOwn(TIPOS,q.t)||typeof q.d!='string')throw Error('defeito');const T=TIPOS[q.t],s=atob(q.d),n=s.length;if(n%T.BYTES_PER_ELEMENT)throw Error('defeito');const u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=s.charCodeAt(i);return new T(u.buffer)}
// o arquivo vem de fora: so passa numero finito, texto curto e nome de campo simples
function limpa(v,f=0){if(v===null||typeof v=='boolean')return v;if(typeof v=='number')return Number.isFinite(v)?v:null;if(typeof v=='string')return v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]+/g,' ').slice(0,1500);if(f>7||typeof v!='object')return null;if(Array.isArray(v))return v.slice(0,5000).map(x=>limpa(x,f+1));const o={};for(const k of Object.keys(v).slice(0,120))if(/^[A-Za-z]\w{0,29}$/.test(k)&&!['constructor','prototype'].includes(k))o[k]=limpa(v[k],f+1);return o}
async function junta(st,teto){const r=st.getReader(),l=[];let n=0;for(;;){const{done,value}=await r.read();if(done)break;if((n+=value.length)>teto){r.cancel();throw Error('grande')}l.push(value)}return new Blob(l)}
async function faz(j,nome){const t=new Blob([JSON.stringify(j)]),b=await junta(t.stream().pipeThrough(new CompressionStream('gzip')),2e8);return new File([b],('ScanLivre '+nome).normalize('NFD').replace(/[^\w .-]+/g,'').replace(/\s+/g,' ').trim().slice(0,80)+'.scanlivre',{type:'application/octet-stream'})}
async function abre(f){const h=new Uint8Array(await f.slice(0,2).arrayBuffer());return(h[0]==0x1f&&h[1]==0x8b?await junta(f.stream().pipeThrough(new DecompressionStream('gzip')),3e8):f).text()}
return{guarda,solta,limpa,faz,abre}})();
function criaArquivo(X){
const{msg,vai}=X,i=document.createElement('input');i.type='file';i.multiple=true;i.hidden=true;i.id='arqi';document.body.append(i);
async function um(f){
 if(f.size>8e7)throw Error('Arquivo grande demais.');const h=new Uint8Array(await f.slice(0,2).arrayBuffer());if(h[0]==80&&h[1]==75)return X.roteiro(f);
 let t;try{t=(await ArquivoCalc.abre(f)).replace(/^\ufeff/,'')}catch(e){throw Error(e.message=='grande'?'Arquivo grande demais.':'O arquivo chegou com defeito. Mande de novo.')}const c=t.slice(0,3000);
 if(/^#ScanLivre pista;/.test(c))throw Error('Esta é a planilha, que não volta para o ScanLivre. No outro aparelho, abra a gravação e toque em Enviar para outro aparelho.');
 if(/^#ScanLivre;/.test(c))return X.log(t,f.name);if(/^ScanLivre /.test(c))throw Error('Este é um relatório em texto, que não abre no ScanLivre. No outro aparelho, abra a gravação e toque em Enviar para outro aparelho.');
 if(/<(gpx|kml)[\s>]/i.test(c))return X.roteiro(f);let j;try{j=JSON.parse(t)}catch(e){throw Error('Não reconheci este arquivo. Abro logs, gravações da Pista, arrancadas e roteiros do ScanLivre, e também GPX, KML e KMZ.')}
 if(j?.scanlivre=='roteiro')return X.roteiro(f);if(!['pista','arrancada'].includes(j?.scanlivre))throw Error('Este arquivo não é do ScanLivre.');if(!(j.v<=1))throw Error('Este arquivo foi feito numa versão mais nova. Atualize o ScanLivre.');
 try{return await X[j.scanlivre](j)}catch(e){throw Error(e.message=='defeito'?'O arquivo está com defeito.':e.message)}}
async function abre(l){l=[...l].slice(0,40);if(!l.length)return;if(X.ocupado()){msg('Há uma gravação em andamento. Termine e abra o arquivo de novo.');return}let ok=0,ja=0,ult=null,erro='';if(l.length>1)msg('Abrindo os arquivos.');
 for(const f of l)try{const r=await um(f);if(r?.ja)ja++;else ok++;ult=r||ult}catch(e){erro=(l.length>1?f.name+': ':'')+e.message}
 if(ult?.abre)await ult.abre();const n=l.length-ok-ja;if(l.length==1){if(erro)msg(erro);else if(ult?.t)msg(ult.t)}else msg([ok?`Abri ${ok} ${ok==1?'arquivo':'arquivos'}.`:'',ja?`${ja} já ${ja==1?'estava':'estavam'} aqui.`:'',n?`${n} não ${n==1?'abriu':'abriram'}. ${erro}`:''].filter(Boolean).join(' '))}
i.onchange=()=>{const l=[...i.files];i.value='';abre(l)};
// no computador, da para arrastar o arquivo para dentro da janela
addEventListener('dragover',e=>{if([...e.dataTransfer?.types||[]].includes('Files'))e.preventDefault()});addEventListener('drop',e=>{if(e.dataTransfer?.files.length){e.preventDefault();abre(e.dataTransfer.files)}});
return{escolhe:()=>i.click(),abre,recebe(f,erro){if(erro||!f){msg(erro||'Não consegui ler o arquivo.');return}return abre([f])}}}
if(typeof module!='undefined')module.exports=ArquivoCalc;

// ScanLivre: leitores OBD2 comuns, com chip ELM327 ou copia dele.
// Recebe os mesmos pedidos da placa ScanLivre (@C, @L, @F...) e devolve as mesmas respostas. O resto do aplicativo nem percebe.
// As travas sao as mesmas da placa: so leitura, e apagar falha so com o motor parado. Nao faz o modo Mitsubishi antigo.
function criaElm(manda,sai,anota=()=>{},nat=null){
 let buf='',esp=null,fila=Promise.resolve(),ordem=Promise.resolve(),vez=0,pr='',sup=new Set(),fim=false,um=true,cab=false,est=false;
 const hex=n=>n.toString(16).toUpperCase().padStart(2,'0'),dorme=ms=>new Promise(r=>setTimeout(r,ms));
 // um comando por vez: o ELM avisa que terminou com o sinal >
 const cmd=(s,ms=2500)=>{const p=fila.then(async()=>{if(fim)throw Error('fechado');buf='';const ouve=ms=>new Promise((ok,no)=>{const to=setTimeout(()=>{esp=null;no(Error('tempo'))},ms);esp=t=>{clearTimeout(to);esp=null;ok(t)}});const r=ouve(ms);r.catch(()=>{});await manda(s+'\r');
   try{return await r}catch(e){/* atrasou: interrompe e espera ele ficar livre, senao a resposta velha entra no lugar da nova */const q=ouve(1200);q.catch(()=>{});try{await manda('\r');await q}catch(e){}throw e}});fila=p.catch(()=>{});return p};
 function chegou(t){buf+=t.replace(/\0/g,'');if(buf.length>16384)buf=buf.slice(-1024);const i=buf.indexOf('>');if(i>=0){const x=buf.slice(0,i);buf=buf.slice(i+1);esp?.(x)}}
 // separa as mensagens. No CAN, resposta longa vem em pedacos numerados: "014", "0:4902...", "1:..."
 function msgs(t){const o=[];let lon=null,tam=0;const fecha=()=>{if(lon){o.push(tam?lon.slice(0,tam):lon);lon=null;tam=0}};for(let l of t.toUpperCase().split(/[\r\n]+/)){l=l.replace(/BUS INIT:?[ .]*(OK)?|SEARCHING[ .]*/g,'').replace(/ /g,'');if(!l)continue;if(/^[0-9A-F]{3}$/.test(l)){fecha();tam=parseInt(l,16);continue}const m=l.match(/^([0-9A-F]):([0-9A-F]+)$/);if(m){if(m[1]=='0'&&lon?.length)fecha();lon??=[];for(const b of m[2].match(/../g)||[])lon.push(parseInt(b,16));continue}if(/^([0-9A-F]{2})+$/.test(l)){fecha();o.push(l.match(/../g).map(b=>parseInt(b,16)))}}fecha();return o}
 const obd=async(q,ms)=>{const t=await cmd(q,ms);return{t,m:msgs(t).filter(a=>a[0]!=0x7F),nao:msgs(t).find(a=>a[0]==0x7F)}};
 const can=()=>'6789'.includes(pr);
 // o numero do protocolo no ELM e o que o aplicativo usa
 const PRO={1:9,2:8,3:6,4:7,5:5,6:1,7:2,8:3,9:4};
 async function padrao(){if(cab){cab=false;for(const c of['ATFCSM0','ATST32','ATAT1',...(est?['ATCEA']:[]),'ATCRA','ATAR',...('79'.includes(pr)?['ATCP18','ATSHDB33F1']:['ATSH7DF'])])await cmd(c).catch(()=>{});est=false}}
 // aponta para uma central. Leitor barato nao entende todos os ajustes, entao ha tres jeitos; o que funcionar fica valendo para aquela central
 const jeito={},falhou={};let modelo='';
 async function central(tx,rx,j){if(cab==tx+rx+j)return;cab='indo';const c=async q=>{let r='';try{r=(await cmd(q)).replace(/[\r\n]+/g,' ').trim()}catch(e){r='sem resposta'}anota(q+' -> '+r);return r};
  if(j==2)await c('ATSP'+pr);
  // 29 bits (Fiat, Honda, Jeep): o comeco do endereco vai a parte. BMW, Mini e Toyota: a central vai no primeiro byte da mensagem
  const longo=tx.startsWith('DA'),ex=tx[3]==':'?tx.slice(4):'';let ps=tx,pr0=rx;if(longo){await c('ATCP18');pr0='18'+rx}else if(ex)ps=tx.slice(0,3);if(ex||est){if(!/OK/i.test(await c('ATCEA'+ex))&&ex)anota('este leitor nao entende o endereco estendido');est=!!ex}await c('ATSH'+ps);
  // 0: filtro e fluxo ajustados; 1: so o filtro; 2: tudo no automatico e com mais espera
  if(j<2)await c('ATCRA'+pr0);else{await c('ATCRA');await c('ATAR')}
  if(j==0){if(/OK/i.test(await c('ATFCSH'+(longo?'18'+tx:ps)))&&/OK/i.test(await c('ATFCSD'+ex+'300000')))await c('ATFCSM1')}else await c('ATFCSM0');
  // sem o tempo automatico: ele aprende com as respostas rapidas do motor e desiste cedo demais das outras centrais
  await c('ATAT0');await c(j==2?'ATSTFF':'ATST64');cab=tx+rx+j}
 async function conecta(arg){sup=new Set();um=true;cab=false;let v='';try{v=await cmd('ATZ',4000)}catch(e){try{v=await cmd('ATI',2500)}catch(e){sai('@E o leitor nao respondeu');return}}
  for(const c of['ATE0','ATL0','ATS0','ATH0','ATAT1'])try{await cmd(c)}catch(e){}
  try{await cmd(arg=='8'?'ATSP2':'ATSP0');const r=await obd('0100',arg=='8'?8000:25000);if(!r.m.some(a=>a[0]==0x41&&a[1]==0)){sai('@E nenhum protocolo OBD2 respondeu');return}
   pr=(await cmd('ATDPN')).replace(/[^0-9A-C]/gi,'').slice(-1).toUpperCase()||'0';let ms=r.m;for(let b=0;b<=0x40;b+=32){if(b){if(!sup.has(hex(b)))break;ms=(await obd('01'+hex(b),5000)).m}for(const a of ms)if(a[0]==0x41&&a[1]==b)for(let i=0;i<32;i++)if((a[2+(i>>3)]||0)>>(7-i%8)&1)sup.add(hex(b+i+1))}
   sai(`@C ${PRO[pr]||0} ${[...sup].filter(p=>parseInt(p,16)<=0x60).sort().join(',')}`)}catch(e){sai('@E nenhum protocolo OBD2 respondeu')}}
 // leitura continua pelo proprio Android, quando existe: nao depende de a pagina estar acordada
 let acorda=null;
 async function vivoNat(L,eu){const T=L.filter(p=>sup.has(p));if(!T.length){sai('@E sensores sem resposta');return}
  if(um)try{if(/\?/.test((await obd('01'+T[0]+'1',1500)).t))um=false}catch(e){}
  let seg=0,leu=false,acabou='';const p=fila.then(async()=>{if(eu!=vez||fim)return;const pronto=new Promise(r=>acorda=r);
   try{await nat.comeca(T.map(p=>'01'+p+(um?'1':'')),l=>{for(const[t,c,x]of l){const n=parseInt(c.slice(2,4),16),a=msgs(x).find(a=>a[0]==0x41&&a[1]==n&&a.length>2);if(a){seg=0;leu=true;sai(`@V ${Math.round(t)} ${hex(n)} ${a.slice(2,8).map(hex).join('')}`)}else seg++}if(seg>12){acabou=leu?'perdeu a conexao':'sensores sem resposta';acorda?.()}});if(eu==vez&&!fim)await pronto}
   catch(e){acabou='perdeu a conexao'}finally{acorda=null;await nat.para().catch(()=>{})}});fila=p.catch(()=>{});await p.catch(()=>{});if(acabou&&eu==vez&&!fim)sai('@E '+acabou)}
 async function vivo(L){const eu=++vez,mudo={},volta={};let seg=0,leu=false;await padrao();if(nat){if(eu==vez)await vivoNat(L,eu);return}while(eu==vez&&!fim){let n=0,fez=0;for(const p of L){if(eu!=vez)return;if(!sup.has(p))continue;n++;if(mudo[p]>=5&&performance.now()<volta[p])continue;/* sensor mudo descansa e tenta de novo, em vez de sumir ate o fim */fez++;let a=null;try{const r=await obd('01'+p+(um?'1':''),1500);if(um&&/\?/.test(r.t)){um=false;continue}a=r.m.find(a=>a[0]==0x41&&a[1]==parseInt(p,16)&&a.length>2)}catch(e){if(fim)return}if(eu!=vez)return;
    if(a){seg=0;mudo[p]=0;leu=true;sai(`@V ${Math.round(performance.now())} ${p} ${a.slice(2,8).map(hex).join('')}`)}else{mudo[p]=(mudo[p]||0)+1;volta[p]=performance.now()+8000;if(++seg>12){sai('@E perdeu a conexao');return}}}
   if(!n){sai('@E sensores sem resposta');return}if(!fez){if(++seg>12){sai('@E '+(leu?'perdeu a conexao':'sensores sem resposta'));return}await dorme(500)}}}
 async function falhas(){await padrao();if(sup.has('01'))try{for(const a of(await obd('0101')).m)if(a[0]==0x41&&a[1]==1&&a.length>=6)sai('@P '+a.slice(2,6).map(hex).join(''))}catch(e){}
  for(const m of['03','07','0A']){let r;try{r=await obd(m,6000)}catch(e){r={m:[],t:''}}const l=r.m.filter(a=>a[0]==parseInt(m,16)+0x40),c=[];for(const a of l)for(let i=can()?2:1;i+1<a.length;i+=2)if(a[i]||a[i+1])c.push('PCBU'[a[i]>>6]+(a[i]>>4&3)+(a[i]&15).toString(16).toUpperCase()+hex(a[i+1]));
   // sem falha, algumas centrais antigas respondem so "NO DATA": a central esta viva, entao vale como nenhuma falha
   let ok=l.length>0;if(!ok&&m=='03'&&/NO ?DATA/i.test(r.t))try{ok=(await obd('0100')).m.length>0}catch(e){}sai(`@F ${m} ${ok?'ok':'mudo'}${c.map(x=>' '+x).join('')}`)}}
 async function apaga(arg){if(!arg.includes('APAGAR')){sai('@E falta confirmar');return}await padrao();let l=[];try{l=(await obd('010C')).m.filter(a=>a[0]==0x41&&a[1]==0x0C)}catch(e){}if(!l.length||l.some(a=>a.length<4)){sai('@E nao li a rotacao, nao vou apagar');return}if(l.some(a=>a[2]||a[3])){sai('@E desligue o motor e deixe so a chave ligada');return}
  let r;try{r=await obd('04',8000)}catch(e){}sai(r&&r.m.some(a=>a[0]==0x44)&&!r.nao?'@A ok':'@E a central recusou apagar')}
 async function chassi(){let s='';try{await padrao();for(const a of(await obd('0902',6000)).m){if(a[0]!=0x49||a[1]!=2)continue;for(const b of a.slice(3)){const c=String.fromCharCode(b);if(/[0-9A-Z]/i.test(c)&&s.length<17)s+=c}if(can())break}}catch(e){}sai('@I '+s)}
 // leitura propria da montadora: so os servicos 21 e 22, uma central por vez
 async function extra(arg){const m=arg.match(/^([0-9A-F]{3}(?::[0-9A-F]{2})?|DA[0-9A-F]{2}F1) ([0-9A-F]{3}|DAF1[0-9A-F]{2}) ((?:21[0-9A-F]{2})|(?:22[0-9A-F]{4}))$/i);const lg=/^DA/i.test(arg);if(!pr||!(lg?'79':'68').includes(pr)){sai('@E '+(lg?'este carro nao esta em 29 bits':'extras so em CAN de 11 bits'));return}if(!m||lg!=/^DA/i.test(m[2])||!lg&&(parseInt(m[1],16)<0x600||parseInt(m[2],16)<0x500||/7DF/i.test(m[1])||m[1].slice(0,3)==m[2])){sai('@E so leitura 21 ou 22');return}
  if(!modelo){try{modelo=(await cmd('ATI')).replace(/[\r\n]+/g,' ').trim()||'?'}catch(e){modelo='?'}anota('leitor: '+modelo+', protocolo '+pr)}
  const[tx,rx,q]=m.slice(1).map(x=>x.toUpperCase()),n=q.length/2,h=tx+rx;let nao=null;
  // enquanto a central nao tiver respondido nenhuma vez, tenta os outros jeitos nos dois primeiros pedidos
  for(const j of h in jeito?[jeito[h]]:(falhou[h]||0)<2?[0,1,2]:[0]){let r;try{await central(tx,rx,j);r=await obd(q,3000)}catch(e){anota(q+' -> sem resposta');cab='indo';continue}
   anota(tx+' '+q+' -> '+r.t.replace(/[\r\n]+/g,' ').trim());const a=r.m.find(a=>a[0]==parseInt(q.slice(0,2),16)+0x40&&a.slice(1,n).map(hex).join('')==q.slice(2));
   if(a){jeito[h]=j;sai('@X ok '+a.slice(n).map(hex).join(''));return}if(r.nao){jeito[h]=j;nao=r.nao;break}}
  if(!(h in jeito)){falhou[h]=(falhou[h]||0)+1;
   // pergunta padrao na mesma central: mostra se o problema e o endereco ou o pedido da montadora
   if(falhou[h]==1)try{const r=await cmd('0100',3000);anota(tx+' 0100 (controle) -> '+r.replace(/[\r\n]+/g,' ').trim())}catch(e){cab='indo';anota(tx+' 0100 (controle) -> sem resposta')}}sai(nao?'@X nao '+hex(nao[2]||0):'@X mudo')}
 async function faz(t){const c=t[1],a=t.slice(2).trim();if(t[0]!='@'){sai('Este leitor comum não faz o modo Mitsubishi. Use a placa ScanLivre.');sai('@E este leitor nao faz o modo Mitsubishi');return}
  if(!'CQS'.includes(c)&&!sup.size){sai('@E conecte primeiro');return}
  if(c=='C')await conecta(a);else if(c=='L')vivo(a.split(',').map(x=>x.trim().toUpperCase()));else if(c=='F')await falhas();else if(c=='A')await apaga(a);else if(c=='I')await chassi();else if(c=='X')await extra(a);else if(c=='S')sai('@S');else if(c=='Q'){try{await cmd('ATPC',1500)}catch(e){}sai('@Q')}else sai('@E este leitor nao faz o modo Mitsubishi')}
 return{chegou,envia(t){t=t.trim();if(!t)return;vez++;acorda?.();ordem=ordem.then(()=>faz(t)).catch(()=>{})},fecha(){fim=true;vez++;acorda?.();esp=null}}}
// escolhe os canais de um leitor de baixa energia: cada marca usa um servico
const ELM_SERVICOS=['0000fff0-0000-1000-8000-00805f9b34fb','0000ffe0-0000-1000-8000-00805f9b34fb','000018f0-0000-1000-8000-00805f9b34fb','e7810a71-73ae-499d-8c15-faa9aef0c3f2','49535343-fe7d-4ae5-8fa9-9fafd205e455'];
async function canaisElm(srv){let bons=[];for(const s of await srv.getPrimaryServices()){let cs;try{cs=await s.getCharacteristics()}catch(e){continue}const n=cs.filter(c=>c.properties.notify||c.properties.indicate),w=cs.filter(c=>c.properties.write||c.properties.writeWithoutResponse);if(n.length&&w.length)bons.push({p:ELM_SERVICOS.indexOf(s.uuid),n:n[0],w:w.find(c=>c!=n[0])||w[0]})}bons=bons.filter(b=>b.p>=0).sort((a,b)=>a.p-b.p).concat(bons.filter(b=>b.p<0));if(!bons.length)throw Error('Este aparelho não parece um leitor OBD2.');return bons[0]}
if(typeof module!='undefined')module.exports={criaElm,canaisElm,ELM_SERVICOS};

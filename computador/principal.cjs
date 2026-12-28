// ScanLivre para computador. Uma janela com o mesmo ScanLivre do site, mais o cabo USB, o Bluetooth e a ligacao direta com o Claude.
const{app,BrowserWindow,ipcMain,protocol,session,shell,net:rede}=require('electron'),path=require('path'),fs=require('fs'),url=require('url'),ponte=require('./ponte.cjs');
const WWW=path.join(__dirname,'www'),CASA='scanlivre://app/';
protocol.registerSchemesAsPrivileged([{scheme:'scanlivre',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
if(!app.requestSingleInstanceLock())app.quit();
let jan=null,escolhe=null;
const daPagina=e=>jan&&e.sender===jan.webContents&&e.senderFrame===jan.webContents.mainFrame&&e.senderFrame.url.startsWith(CASA);
app.on('second-instance',()=>{if(jan){if(jan.isMinimized())jan.restore();jan.focus()}});
app.on('web-contents-created',(_,w)=>{w.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return{action:'deny'}});w.on('will-navigate',(e,u)=>{if(!u.startsWith(CASA))e.preventDefault()});w.on('will-attach-webview',e=>e.preventDefault())});
app.userAgentFallback=app.userAgentFallback+' ScanLivre (github.com/samuelwn21/scanlivre)';
app.whenReady().then(async()=>{
 // so entrega arquivos da pasta www
 protocol.handle('scanlivre',r=>{const u=new URL(r.url),f=path.normalize(path.join(WWW,decodeURIComponent(u.pathname=='/'?'/index.html':u.pathname)));if(u.host!='app'||!f.startsWith(WWW+path.sep)||!fs.existsSync(f))return new Response('',{status:404});return rede.fetch(url.pathToFileURL(f).toString())});
 const s=session.defaultSession,pode=new Set(['clipboard-sanitized-write','fullscreen','screen-wake-lock','speaker-selection']);
 s.setPermissionRequestHandler((w,p,cb,d)=>cb(d.requestingUrl?.startsWith(CASA)&&(pode.has(p)||p=='media'&&d.mediaTypes?.every(t=>t=='audio'))));
 s.setPermissionCheckHandler((w,p,o)=>(o||'').startsWith('scanlivre://app')&&(pode.has(p)||['media','serial','bluetooth'].includes(p)));
 // aparelhos: quem escolhe e a pessoa, na tela do ScanLivre
 s.on('select-serial-port',(e,l,w,cb)=>{e.preventDefault();pergunta('usb',l.map(p=>({id:p.portId,nome:p.displayName||p.portName||'Porta',detalhe:p.portName||''})),cb)});
 jan=new BrowserWindow({width:1180,height:820,minWidth:380,minHeight:560,backgroundColor:'#0c1016',title:'ScanLivre',icon:path.join(WWW,'icone512.png'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'ponte-janela.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webviewTag:false,spellcheck:false,backgroundThrottling:false}});
 jan.webContents.on('select-bluetooth-device',(e,l,cb)=>{e.preventDefault();pergunta('ble',l.map(d=>({id:d.deviceId,nome:d.deviceName||'Sem nome',detalhe:''})),cb)});
 jan.on('closed',()=>{jan=null});
 // Claude: a pagina responde, e so ha pedidos de leitura
 let n=0;const espera=new Map();ipcMain.on('claude:resposta',(e,id,r)=>{if(daPagina(e)){espera.get(id)?.(r);espera.delete(id)}});
 await ponte.abre(app.getPath('userData'),(f,a)=>new Promise((ok,no)=>{if(!jan){no(Error('A janela do ScanLivre está fechada.'));return}const id=++n,to=setTimeout(()=>{espera.delete(id);no(Error('O ScanLivre não respondeu a tempo.'))},40000);espera.set(id,r=>{clearTimeout(to);r?.erro?no(Error(String(r.erro))):ok(r?.ok)});jan.webContents.send('claude:pedido',id,f,a)}));
 jan.loadURL(CASA+(process.argv.includes('--teste')?'#teste':''))});
app.on('window-all-closed',()=>{ponte.fecha();app.quit()});
function pergunta(tipo,l,cb){if(escolhe&&escolhe.tipo==tipo)escolhe.cb=cb;else{escolhe?.cb('');escolhe={tipo,cb}}jan?.webContents.send('aparelhos',tipo,l)}
ipcMain.on('escolhe',(e,id)=>{if(!daPagina(e)||!escolhe)return;const c=escolhe.cb;escolhe=null;c(typeof id=='string'?id:'')});
// ligar no aplicativo do Claude: so escreve a configuracao quando a pessoa pede, e guarda uma copia da anterior
const lugares=()=>{if(process.platform=='win32'){const o=[],p=path.join(process.env.LOCALAPPDATA||'','Packages');try{for(const d of fs.readdirSync(p))if(/^Claude_/i.test(d))o.push(path.join(p,d,'LocalCache','Roaming','Claude'))}catch(e){}o.push(path.join(process.env.APPDATA||'','Claude'));return o}return[process.platform=='darwin'?path.join(app.getPath('home'),'Library','Application Support','Claude'):path.join(app.getPath('home'),'.config','Claude')]};
const minha=()=>({command:process.execPath,args:[path.join(__dirname,'claude.cjs').replace(/app\.asar([\\/])/,'app.asar.unpacked$1')],env:{ELECTRON_RUN_AS_NODE:'1',SCANLIVRE_PASTA:app.getPath('userData')}});
const le=f=>{let t;try{t=fs.readFileSync(f,'utf8')}catch(e){return{}}const j=JSON.parse(t.replace(/^\ufeff/,''));if(!j||typeof j!='object'||Array.isArray(j))throw Error('formato');return j};
ipcMain.handle('claude:estado',e=>{if(!daPagina(e))return null;const l=lugares().filter(d=>fs.existsSync(d));return{achou:l.length>0,ligado:l.some(d=>{try{return!!le(path.join(d,'claude_desktop_config.json')).mcpServers?.scanlivre}catch(e){return false}}),manual:JSON.stringify({mcpServers:{scanlivre:minha()}},null,1)}});
ipcMain.handle('claude:liga',(e,liga)=>{if(!daPagina(e))return null;const l=lugares().filter(d=>fs.existsSync(d));if(!l.length)return{erro:'Não achei o aplicativo do Claude neste computador.'};for(const d of l){const f=path.join(d,'claude_desktop_config.json');let j;try{j=le(f)}catch(e){return{erro:'O arquivo de configuração do Claude está com defeito. Não mexi nele.'}}if(!liga&&!j.mcpServers?.scanlivre)continue;if(fs.existsSync(f))fs.copyFileSync(f,f+'.antes-do-scanlivre');j.mcpServers=j.mcpServers&&typeof j.mcpServers=='object'?j.mcpServers:{};if(liga)j.mcpServers.scanlivre=minha();else delete j.mcpServers.scanlivre;fs.writeFileSync(f+'.novo',JSON.stringify(j,null,2));fs.renameSync(f+'.novo',f)}return{ok:true}});

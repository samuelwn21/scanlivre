// O unico caminho entre a pagina e o computador. So estas funcoes, mais nada.
const{contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('ScanPC',{
 aparelhos:f=>{ipcRenderer.on('aparelhos',(_,t,l)=>f(t,l))},escolhe:id=>ipcRenderer.send('escolhe',String(id||'')),
 claudeEstado:()=>ipcRenderer.invoke('claude:estado'),claudeLiga:v=>ipcRenderer.invoke('claude:liga',!!v),
 claudeAtende:f=>{ipcRenderer.on('claude:pedido',async(_,id,n,a)=>{let r;try{r={ok:await f(n,a)}}catch(e){r={erro:e.message||'Falhou'}}ipcRenderer.send('claude:resposta',id,r)})}});

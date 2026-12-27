// Abre o ScanLivre ja montado, em demonstracao, e fala com ele do mesmo jeito que o Claude fala. Uso: node confere.cjs CAMINHO_DO_PROGRAMA
const{spawn}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const exe=path.resolve(process.argv[2]),pasta=fs.mkdtempSync(path.join(os.tmpdir(),'scanlivre-')),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const extra=process.platform=='linux'?['--no-sandbox','--disable-gpu']:[],app=spawn(exe,['--teste','--user-data-dir='+pasta,...extra],{env,stdio:'ignore'});
const fim=(ok,t)=>{console.log(t);try{app.kill()}catch(e){}setTimeout(()=>process.exit(ok?0:1),500)};app.on('error',e=>fim(false,'Não abriu: '+e.message));setTimeout(()=>fim(false,'Demorou demais.'),90000).unref?.();
(async()=>{const arq=path.join(pasta,'ponte-claude.json');for(let i=0;i<80&&!fs.existsSync(arq);i++)await new Promise(r=>setTimeout(r,500));if(!fs.existsSync(arq))throw Error('A ponte não abriu.');await new Promise(r=>setTimeout(r,6000));
 const p=spawn(exe,[path.join(path.dirname(exe),'resources','app.asar.unpacked','claude.cjs')],{env:{...env,ELECTRON_RUN_AS_NODE:'1',SCANLIVRE_PASTA:pasta}}),w={};let b='',n=0;p.stdout.on('data',d=>{b+=d;let i;while((i=b.indexOf('\n'))>=0){const j=JSON.parse(b.slice(0,i));b=b.slice(i+1);w[j.id]?.(j)}});
 const q=(method,params)=>new Promise(r=>{w[++n]=r;p.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params})+'\n')});
 const nome=(await q('initialize',{protocolVersion:'2025-06-18'})).result.serverInfo.name,t=(await q('tools/list')).result.tools.length,r=(await q('tools/call',{name:'sensores',arguments:{}})).result,s=JSON.parse(r.content[0].text);p.kill();
 if(nome!='scanlivre'||t!=5||r.isError||!s.demonstracao||!Object.keys(s.sensores).length)throw Error('Resposta errada: '+r.content[0].text.slice(0,200));fim(true,'Certo: abriu, '+t+' ferramentas, '+Object.keys(s.sensores).length+' sensores da demonstração.')})().catch(e=>fim(false,'Falhou: '+e.message));

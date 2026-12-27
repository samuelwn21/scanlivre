// Copia o ScanLivre (a pasta de cima) para dentro do aplicativo de computador.
import{cp,mkdir,rm,readFile,writeFile,readdir}from'node:fs/promises';
const W='www/';await rm(W,{recursive:true,force:true});await mkdir(W);
const h=await readFile('../index.html','utf8');for(const f of await readdir('..'))if(/\.(js|json|png)$/.test(f)&&f!='sw.js'||f=='LICENSE')await cp('../'+f,W+f);
await writeFile(W+'index.html',h.replace('<link rel="manifest" href="manifest.webmanifest">\n',''));console.log('Pronto em www.');

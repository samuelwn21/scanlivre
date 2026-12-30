// Copia o ScanLivre (a pasta de cima) para dentro do aplicativo e junta a ponte com o Android.
import{build}from'esbuild';import{cp,mkdir,rm,readFile,writeFile}from'node:fs/promises';
const W='www/',F=['codigos.json','falhas_pt.json','extras.json','biblioteca.json','carros.json','carro3d.js','mapa.js','minimapa.js','app.js','som.js','ranking.js','logs.js','elm.js','pista.js','pistacalc.js','pistaexemplo.js','roteirocalc.js','roteiro.js','guia.js','guiado.js','arquivo.js','marchas.js','arrancadacalc.js','arrancada.js','desafiocalc.js','moto.js','privacidade.html','desafio.js','three.module.min.js','icone192.png','icone512.png','LICENSE'];
await rm(W,{recursive:true,force:true});await mkdir(W);for(const f of F)await cp('../'+f,W+f);
let h=await readFile('../index.html','utf8');const a='<script src="logs.js"></script>';if(!h.includes(a))throw Error('index.html mudou: nao achei onde ligar a ponte');
h=h.replace('<link rel="manifest" href="manifest.webmanifest">\n','').replace(a,'<script src="nativo.js"></script>\n'+a);await writeFile(W+'index.html',h);
await build({entryPoints:['nativo.js'],bundle:true,format:'iife',target:'chrome100',minify:true,outfile:W+'nativo.js',legalComments:'inline'});console.log('Pronto em www.');

const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),model=path.join(root,'assets/przyjaciel-swistak-3d');
for(const [name,format] of [['przyjaciel_swistak.iife.js','iife']])execFileSync(process.env.SWISTAK_ESBUILD||path.join(__dirname,'esbuild.exe'),[path.join(model,'src/przyjaciel_swistak.js'),'--bundle','--minify','--format='+format,'--outfile='+path.join(model,'dist',name),'--metafile='+path.join(root,'data/companion-build.json'),'--legal-comments=inline']);
const version=crypto.createHash('sha256').update(fs.readFileSync(path.join(model,'dist/przyjaciel_swistak.iife.js'))).update(fs.readFileSync(path.join(root,'przyjaciel_świstak.js'))).update(fs.readFileSync(path.join(root,'style.css'))).digest('hex').slice(0,12);
for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.html'))){const file=path.join(root,name);fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace(/(assets\/przyjaciel-swistak-3d\/dist\/przyjaciel_swistak.iife.js|przyjaciel_świstak.js)(?:\?v=[^"\s]+)?/g,'$1?v='+version));}
console.log('Świstak:',version);

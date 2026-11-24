const {start}=require('../server/server.cjs');
const {spawn}=require('node:child_process');
const net=require('node:net');
const port=Number(process.env.PORT||8765),url=`http://127.0.0.1:${port}/`;
function openBrowser(){if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true}).unref();}
(async()=>{
 if(Number(process.versions.node.split('.')[0])<24)throw Error('Wymagany Node.js 24 lub nowszy.');
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Nieprawidłowy port.');
 let running=false;
 try{const response=await fetch(url+'api/health',{signal:AbortSignal.timeout(2000)});running=response.ok&&(await response.json()).application==='swistak-bank';}catch{}
 // Reuse a bank instance started before the health endpoint was added.
 if(!running)try{
  const response=await fetch(url+'api/security',{signal:AbortSignal.timeout(2000)});
  const data=await response.json();
  if(response.ok&&/^[a-f0-9]{64}$/.test(data.csrfToken||'')){
   const home=await fetch(url,{signal:AbortSignal.timeout(2000)});
   running=home.ok&&(await home.text()).includes('przyjaciel_świstak.js');
  }
 }catch{}
 if(running){console.log('Bank jest już uruchomiony: '+url);openBrowser();return;}
 const free=await new Promise(resolve=>{const probe=net.createServer();probe.once('error',()=>resolve(false));probe.listen(port,'127.0.0.1',()=>probe.close(()=>resolve(true)));});
 if(!free)throw Error(`Port ${port} jest zajęty przez inny serwer. Zamknij go lub ustaw inny PORT.`);
 const app=start({port});app.server.once('listening',openBrowser);
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>app.server.close(()=>process.exit(0)));
})().catch(error=>{console.error('Nie można uruchomić banku: '+error.message);process.exitCode=1;});

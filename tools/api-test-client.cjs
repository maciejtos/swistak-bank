const {WaferRound}=require('../captcha-game.js');
function createClient(base){
 let clientCookie='',csrf='',lastBase='';
 const origin=()=>typeof base==='function'?base():base;
 async function bootstrap(){const url=origin();if(csrf&&lastBase===url)return;const response=await fetch(url+'/api/security',{headers:{cookie:clientCookie}});const data=await response.json();if(!response.ok)throw Error(data.error);for(const value of response.headers.getSetCookie())if(value.startsWith('swistak_client='))clientCookie=value.split(';')[0];csrf=data.csrfToken;lastBase=url;}
 async function challenge(purpose){await bootstrap();const response=await fetch(origin()+'/api/captcha?purpose='+purpose,{headers:{cookie:clientCookie,'X-CSRF-Token':csrf}});return response.json();}
 function solve(value){const round=new WaferRound(value);round.moveTo(value.game.target);round.commit();return round.proof();}
 async function rpc(method,args=[],sessionCookie=''){
  await bootstrap();
  if(method==='Auth.zaloguj'&&args.length===2){const task=await challenge('login');await new Promise(r=>setTimeout(r,task.game.duration));args=[...args,solve(task)];}
  if(method==='Auth.zarejestruj'&&args.length===3){const task=await challenge('register');await new Promise(r=>setTimeout(r,task.game.duration));args=[...args,solve(task)];}
  const response=await fetch(origin()+'/api/rpc',{method:'POST',headers:{'Content-Type':'application/json',cookie:[clientCookie,sessionCookie].filter(Boolean).join('; '),'X-CSRF-Token':csrf},body:JSON.stringify({method,args})});
  return {...await response.json(),cookie:response.headers.getSetCookie().find(value=>value.startsWith('swistak_session='))?.split(';')[0],status:response.status};
 }
 return {bootstrap,challenge,solve,rpc,get csrf(){return csrf},get cookie(){return clientCookie}};
}
module.exports={createClient};

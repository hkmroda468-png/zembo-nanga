const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const BASE='https://genmagic.co/api/v1',MUSIC='google/lyria-4',IMAGE='google/gemini-nano-banana-2.1';
const EXT={'audio/mpeg':'mp3','audio/mp3':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','audio/mp4':'m4a','image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
function sniff(b){return b[0]===0x89?'image/png':b[0]===0xff&&b[1]===0xd8?'image/jpeg':b.subarray(8,12).toString()==='WEBP'?'image/webp':null}
function createStudio({db,key,spendOnSuccess,fetchFn=fetch,dir='media',cost={music:2,image:1}}){
 fs.mkdirSync(dir,{recursive:true});
 db.exec(`CREATE TABLE IF NOT EXISTS generations(id TEXT PRIMARY KEY,user_id INTEGER,type TEXT,prompt TEXT,credits INTEGER,status TEXT,file TEXT,mime TEXT,cents REAL,created INTEGER)`);
 // Après un arrêt brutal, rembourser ce qui était en cours.
 for(const g of db.prepare("SELECT * FROM generations WHERE status='PENDING'").all()){db.prepare('UPDATE users SET credits=credits+? WHERE id=?').run(g.credits,g.user_id);db.prepare("UPDATE generations SET status='FAILED' WHERE id=?").run(g.id)}
 const busy=new Set();
 async function call(route,body,id){
  const r=await fetchFn(BASE+route,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify(body),signal:AbortSignal.timeout(280000)});
  if(!r.ok){const e=Error('GenMagic '+r.status);const j=await r.json().catch(()=>null);e.detail=j?.error?.code||j?.error?.message;e.status=r.status;throw e}
  return r}
 async function run(type,user,prompt){
  const id=crypto.randomUUID(),credits=cost[type],customer='u'+user.id;
  return spendOnSuccess(user.id,credits,async()=>{
   db.prepare("INSERT INTO generations VALUES(?,?,?,?,?,'PENDING',NULL,NULL,NULL,?)").run(id,user.id,type,prompt,credits,Date.now());
   try{
    let buf,mime,r;
    if(type==='music'){r=await call('/audio/music',{model:MUSIC,prompt,customer,max_cost_cents:40},id);mime=String(r.headers.get('content-type')).split(';')[0];buf=Buffer.from(await r.arrayBuffer())}
    else{r=await call('/images/generations',{model:IMAGE,prompt,size:'1024x1024',response_format:'b64_json',customer,max_cost_cents:15},id);buf=Buffer.from((await r.json()).data?.[0]?.b64_json||'','base64');mime=sniff(buf)}
    if(!EXT[mime]||buf.length<100||!mime.startsWith(type==='music'?'audio/':'image/'))throw Error('réponse inattendue');
    const file=id+'.'+EXT[mime];fs.writeFileSync(path.join(dir,file),buf);
    db.prepare("UPDATE generations SET status='DONE',file=?,mime=?,cents=? WHERE id=?").run(file,mime,Number(r.headers.get('x-cost-cents'))||null,id);
    return{id,type,mime}
   }catch(e){db.prepare("UPDATE generations SET status='FAILED' WHERE id=?").run(id);throw e}})}
 async function handle(url,req,res,me,body,send){
  if(url==='/api/history'){send(200,db.prepare('SELECT id,type,prompt,status,mime,credits,created FROM generations WHERE user_id=? ORDER BY created DESC LIMIT 50').all(me.id));return true}
  const m=/^\/api\/media\/([\w-]{36})$/.exec(url);
  if(m){const g=db.prepare("SELECT * FROM generations WHERE id=? AND user_id=? AND status='DONE'").get(m[1],me.id);
   if(!g){send(404,{error:'introuvable'});return true}
   res.writeHead(200,{'Content-Type':g.mime,'X-Content-Type-Options':'nosniff','Content-Disposition':`inline; filename="zembo-${g.id.slice(0,8)}.${g.file.split('.').pop()}"`});res.end(fs.readFileSync(path.join(dir,g.file)));return true}
  const g=/^\/api\/generate\/(music|image)$/.exec(url);if(!g||req.method!=='POST')return false;
  const type=g[1],desc=String(body.description||'').trim(),lyrics=String(body.lyrics||'').trim();
  if(desc.length<3||desc.length>500||lyrics.length>5000){send(400,{error:'Description : 3 à 500 caractères. Paroles : 5000 au maximum.'});return true}
  if(!key){send(503,{error:'GENMAGIC_API_KEY absente du serveur'});return true}
  if(busy.has(me.id)){send(429,{error:'Une génération est déjà en cours.'});return true}
  busy.add(me.id);
  const prompt=type==='music'&&lyrics?`${desc}\nSing these lyrics exactly, with lead vocals:\n${lyrics}`:desc;
  try{send(200,await run(type,me,prompt))}
  catch(e){console.error(e.message,e.detail||'');
   if(e.message==='crédits insuffisants')send(402,{error:'Crédits insuffisants.'});
   else send(502,{error:e.detail==='content_policy_violation'?'Demande refusée par les règles de contenu. Modifiez le texte. Aucun crédit débité.':'La génération a échoué. Aucun crédit débité.'})}
  finally{busy.delete(me.id)}
  return true}
 return{handle}}
module.exports={createStudio,MUSIC,IMAGE,BASE};

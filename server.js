const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {createStudio}=require('./genmagic');
const PACKS={decouverte:{credits:2,cdf:3770},favori:{credits:12,cdf:14701},legende:{credits:34,cdf:37319}};
const PROVIDERS=['VODACOM_MPESA_COD','AIRTEL_COD','ORANGE_COD'];
function createApp({db:file='zembo.db',pawapayUrl,pawapayToken,adminToken,secure=true,fetchFn=fetch,genmagicKey,genmagicFetch,mediaDir='media',imageCredits=1}){
 const db=new DatabaseSync(file);
 db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,hash TEXT,salt TEXT,credits INTEGER NOT NULL DEFAULT 0 CHECK(credits>=0));
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY,user_id INTEGER,pack TEXT,amount INTEGER,credits INTEGER,status TEXT,created INTEGER)`);
 const q=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
 const pp=(p,o={})=>fetchFn(pawapayUrl+p,{...o,headers:{Authorization:'Bearer '+pawapayToken,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000)}).then(async r=>{if(!r.ok)throw Error('prestataire '+r.status);return r.json()});
 // Seule la réponse du prestataire, demandée par le serveur, peut créditer.
 async function verify(id){
  const p=q('SELECT * FROM payments WHERE id=?',id);if(!p||p.status!=='PENDING')return p;
  const r=await pp('/v2/deposits/'+encodeURIComponent(id)),d=r.data;
  if(r.status!=='FOUND'||!d||d.depositId!==id)return p;
  if(d.status==='COMPLETED'){
   if(Number(d.amount)!==p.amount||d.currency!=='CDF'){run("UPDATE payments SET status='REVIEW' WHERE id=? AND status='PENDING'",id)}
   else{db.exec('BEGIN IMMEDIATE');try{
     if(run("UPDATE payments SET status='COMPLETED' WHERE id=? AND status='PENDING'",id).changes)run('UPDATE users SET credits=credits+? WHERE id=?',p.credits,p.user_id);
     db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
  }else if(d.status==='FAILED')run("UPDATE payments SET status='FAILED' WHERE id=? AND status='PENDING'",id);
  return q('SELECT * FROM payments WHERE id=?',id)}
 // Pour le futur moteur musical : réserve les crédits, rembourse si la génération échoue.
 async function spendOnSuccess(userId,cost,job){
  if(!run('UPDATE users SET credits=credits-? WHERE id=? AND credits>=?',cost,userId,cost).changes)throw Error('crédits insuffisants');
  try{return await job()}catch(e){run('UPDATE users SET credits=credits+? WHERE id=?',cost,userId);throw e}}
 const studio=createStudio({db,key:genmagicKey,spendOnSuccess,fetchFn:genmagicFetch,dir:mediaDir,cost:{music:2,image:imageCredits}});
 const hits=new Map();setInterval(()=>hits.clear(),60000).unref();
 const server=http.createServer(async(req,res)=>{
  const send=(code,body,h={})=>{res.writeHead(code,{'Content-Type':'application/json','X-Content-Type-Options':'nosniff',...h});res.end(JSON.stringify(body))};
  try{
   const url=new URL(req.url,'http://x').pathname;
   if(req.method==='GET'&&(url==='/'||url==='/index.html')){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'public/index.html'),'utf8').replace('</body>','<a href="/studio" style="position:fixed;right:12px;bottom:110px;z-index:2;padding:12px 16px;border-radius:30px;background:#7c3aed;color:#fff;text-decoration:none">Studio IA</a></body>'))}
   if(req.method==='GET'&&url==='/studio'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'public/studio.html')))}
   const ip=req.socket.remoteAddress,n=(hits.get(ip)||0)+1;hits.set(ip,n);if(n>120)return send(429,{error:'trop de requêtes'});
   let body={};
   if(req.method==='POST'){
    if(!String(req.headers['content-type']).startsWith('application/json'))return send(415,{error:'JSON requis'});
    let raw='';for await(const c of req){raw+=c;if(raw.length>20000)return send(413,{error:'trop grand'})}
    try{body=JSON.parse(raw||'{}')||{}}catch{return send(400,{error:'JSON invalide'})}}
   if(url==='/api/webhooks/pawapay'&&req.method==='POST'){await verify(String(body.depositId));return send(200,{ok:true})}
   if((url==='/api/register'||url==='/api/login')&&req.method==='POST'){
    const email=String(body.email||'').trim().toLowerCase(),pw=String(body.password||'');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||pw.length<10)return send(400,{error:'e-mail ou mot de passe (10 caractères minimum) invalide'});
    let u=q('SELECT * FROM users WHERE email=?',email);
    if(url==='/api/register'){if(u)return send(409,{error:'compte existant'});const salt=crypto.randomBytes(16).toString('hex');run('INSERT INTO users(email,hash,salt) VALUES(?,?,?)',email,crypto.scryptSync(pw,salt,64).toString('hex'),salt);u=q('SELECT * FROM users WHERE email=?',email)}
    else if(!u||!crypto.timingSafeEqual(Buffer.from(u.hash,'hex'),crypto.scryptSync(pw,u.salt,64)))return send(401,{error:'identifiants incorrects'});
    const t=crypto.randomBytes(32).toString('hex');run('INSERT INTO sessions VALUES(?,?,?)',t,u.id,Date.now()+7*864e5);
    return send(200,{email:u.email},{'Set-Cookie':`sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure?'; Secure':''}`})}
   if(url==='/api/admin/stats'){
    if(!adminToken||req.headers.authorization!=='Bearer '+adminToken)return send(403,{error:'interdit'});
    return send(200,{clients:q('SELECT COUNT(*) n FROM users').n,paiements:db.prepare('SELECT status,COUNT(*) n,SUM(amount) cdf,SUM(credits) credits FROM payments GROUP BY status').all()})}
   if(url==='/api/admin/credit'&&req.method==='POST'){
    if(!adminToken||req.headers.authorization!=='Bearer '+adminToken)return send(403,{error:'interdit'});
    const n=Number(body.credits);if(!Number.isInteger(n)||n<1||n>100)return send(400,{error:'1 à 100 crédits'});
    return run('UPDATE users SET credits=credits+? WHERE email=?',n,String(body.email).toLowerCase()).changes?send(200,{ok:true}):send(404,{error:'compte introuvable'})}
   const sid=/(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie||'')?.[1];
   const me=sid&&q('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?',sid,Date.now());
   if(!me)return send(401,{error:'connexion requise'});
   if(url==='/api/me')return send(200,{email:me.email,credits:me.credits});
   if(await studio.handle(url,req,res,me,body,send))return;
   if(url==='/api/payments'&&req.method==='POST'){
    const pack=PACKS[Object.hasOwn(PACKS,body.pack)?body.pack:''],phone=String(body.phone||'');
    if(!pack||!PROVIDERS.includes(body.provider)||!/^243\d{9}$/.test(phone))return send(400,{error:'formule, réseau ou numéro invalide'});
    if(!pawapayToken)return send(503,{error:'paiement non configuré'});
    const id=crypto.randomUUID();run("INSERT INTO payments VALUES(?,?,?,?,?,'PENDING',?)",id,me.id,body.pack,pack.cdf,pack.credits,Date.now());
    const r=await pp('/v2/deposits',{method:'POST',body:JSON.stringify({depositId:id,amount:String(pack.cdf),currency:'CDF',payer:{type:'MMO',accountDetails:{phoneNumber:phone,provider:body.provider}}})});
    if(r.status==='REJECTED')run("UPDATE payments SET status='FAILED' WHERE id=?",id);
    return send(200,{id,status:r.status})}
   const m=/^\/api\/payments\/([\w-]{36})$/.exec(url);
   if(m){if(!q('SELECT 1 x FROM payments WHERE id=? AND user_id=?',m[1],me.id))return send(404,{error:'introuvable'});return send(200,{status:(await verify(m[1])).status})}
   send(404,{error:'introuvable'})
  }catch(e){console.error(e.message);send(502,{error:'erreur, réessayez'})}});
 return{server,db,verify,spendOnSuccess}}
module.exports={createApp};
if(require.main===module){const e=process.env;createApp({db:e.DB_FILE||'zembo.db',pawapayUrl:e.PAWAPAY_URL||'https://api.sandbox.pawapay.io',pawapayToken:e.PAWAPAY_TOKEN,adminToken:e.ADMIN_TOKEN,secure:e.COOKIE_SECURE!=='false',genmagicKey:e.GENMAGIC_API_KEY,mediaDir:e.MEDIA_DIR||'media',imageCredits:Number(e.IMAGE_CREDITS)||1}).server.listen(e.PORT||3000,()=>console.log('ZEMBO démarré'))}

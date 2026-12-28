// Test RÉEL (payant, environ 0,21 USD) : node --env-file=.env test-reel.js
const fs=require('node:fs'),{BASE,MUSIC,IMAGE}=require('./genmagic');
const key=process.env.GENMAGIC_API_KEY;if(!key){console.error('GENMAGIC_API_KEY manquante');process.exit(1)}
const post=(p,b)=>fetch(BASE+p,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(b)});
(async()=>{
 for(const id of [MUSIC,IMAGE]){const r=await fetch(BASE+'/models/'+id);console.log('Modèle',id,r.ok?'disponible':'INTROUVABLE ('+r.status+')')}
 let r=await post('/audio/music',{model:MUSIC,prompt:'Rumba congolaise douce, voix de femme.\nSing these lyrics exactly:\nNa lingi yo, mama na ngai'});
 if(r.ok){const t=r.headers.get('content-type');const f='test-chanson.'+(t.includes('mpeg')?'mp3':'wav');fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()));console.log('Musique OK',t,f,'coût (cents)',r.headers.get('x-cost-cents'))}else console.log('Musique ÉCHEC',r.status,await r.text());
 r=await post('/images/generations',{model:IMAGE,prompt:'Un tambour africain, éclairage de studio',response_format:'b64_json'});
 if(r.ok){fs.writeFileSync('test-image.png',Buffer.from((await r.json()).data[0].b64_json,'base64'));console.log('Image OK test-image.png, coût (cents)',r.headers.get('x-cost-cents'))}else console.log('Image ÉCHEC',r.status,await r.text());
})().catch(e=>console.error('Erreur réseau',e.message));

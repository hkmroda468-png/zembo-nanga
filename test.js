const test=require('node:test'),assert=require('node:assert'),{createApp}=require('./server');
test('compte, paiement, crédits, admin',async t=>{
 let dep,state='PROCESSING',amount;
 const fetchFn=async(u,o)=>{if(o.method==='POST'){dep=JSON.parse(o.body);return{ok:true,json:async()=>({status:'ACCEPTED'})}}return{ok:true,json:async()=>({status:'FOUND',data:{depositId:dep.depositId,status:state,amount:amount??dep.amount,currency:'CDF'}})}};
 const app=createApp({db:':memory:',pawapayUrl:'http://faux',pawapayToken:'test',adminToken:'adm',secure:false,fetchFn});
 await new Promise(r=>app.server.listen(0,r));t.after(()=>app.server.close());
 const base='http://127.0.0.1:'+app.server.address().port;let cookie='';
 const call=async(p,body,h={})=>{const r=await fetch(base+p,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',cookie,...h},body:body&&JSON.stringify(body)});const c=r.headers.get('set-cookie');if(c)cookie=c.split(';')[0];return[r.status,await r.json()]};
 assert.equal((await call('/api/me'))[0],401);
 assert.equal((await call('/api/register',{email:'a@b.cd',password:'motdepasse123'}))[0],200);
 const order={pack:'decouverte',provider:'AIRTEL_COD',phone:'243990000000',amount:1};
 const [,p]=await call('/api/payments',order);assert.equal(dep.amount,'3770');
 await call('/api/webhooks/pawapay',{depositId:p.id,status:'COMPLETED'});assert.equal((await call('/api/me'))[1].credits,0,'un faux webhook ne crédite pas');
 state='COMPLETED';await Promise.all([1,2,3].map(()=>call('/api/webhooks/pawapay',{depositId:p.id})));assert.equal((await call('/api/me'))[1].credits,2,'pas de double crédit');
 await assert.rejects(app.spendOnSuccess(1,2,async()=>{throw Error('échec')}));assert.equal((await call('/api/me'))[1].credits,2);
 await app.spendOnSuccess(1,2,async()=>1);await assert.rejects(app.spendOnSuccess(1,2,async()=>1));
 amount='10';const [,p2]=await call('/api/payments',order);assert.equal((await call('/api/payments/'+p2.id))[1].status,'REVIEW');
 assert.equal((await call('/api/admin/stats'))[0],403);assert.equal((await call('/api/admin/stats',null,{authorization:'Bearer adm'}))[1].clients,1);
});

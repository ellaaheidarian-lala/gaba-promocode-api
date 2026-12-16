require('reflect-metadata');
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {NestFactory}=require('@nestjs/core');
const request=require('supertest');
const {AppModule,configure}=require('../dist/app');
const {PrismaService}=require('../dist/prisma.service');
let app,db,api; const codes=[];
before(async()=>{app=await NestFactory.create(AppModule,{logger:false});configure(app);await app.listen(0,'127.0.0.1');db=app.get(PrismaService);api=request(app.getHttpServer());});
after(async()=>{try{if(db){await db.activation.deleteMany({where:{promoCode:{code:{in:codes}}}});await db.promoCode.deleteMany({where:{code:{in:codes}}});}}finally{if(app)await app.close();}});
async function create(limit=2){const code='TEST-'+randomUUID().toUpperCase();codes.push(code);const r=await api.post('/promo-codes').send({code,discount:20,activationLimit:limit,expiresAt:new Date(Date.now()+3600000).toISOString()});assert.equal(r.status,201,JSON.stringify(r.body));return code;}
const activate=(code,email)=>api.post('/promo-codes/'+code+'/activate').send({email});
test('create, read, list, duplicate code and validation',async()=>{const code=await create();assert.equal((await api.get('/promo-codes/'+code.toLowerCase())).status,200);assert.equal((await api.get('/promo-codes?page=1&limit=5')).body.limit,5);assert.equal((await api.get('/promo-codes?limit=0')).status,400);assert.equal((await api.post('/promo-codes').send({code,discount:20,activationLimit:2,expiresAt:new Date(Date.now()+3600000).toISOString()})).status,409);assert.equal((await activate(code,'invalid')).status,400);assert.equal((await activate('MISSING-'+randomUUID(),'x@example.com')).status,404);});
test('same normalized email can activate only once, including concurrently',async()=>{const code=await create(10);const results=await Promise.all([activate(code,'Alice@example.com'),activate(code,' alice@EXAMPLE.com ')]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);assert.equal(results.find(r=>r.status===409).body.code,'ALREADY_ACTIVATED');assert.equal((await db.promoCode.findUnique({where:{code}})).activationCount,1);});
test('concurrent distinct emails cannot exceed capacity',async()=>{const code=await create(3);const results=await Promise.all(Array.from({length:20},(_,i)=>activate(code,'user'+i+'@example.com')));assert.equal(results.filter(r=>r.status===201).length,3);assert.equal(results.filter(r=>r.status===409&&r.body.code==='LIMIT_REACHED').length,17);const promo=await db.promoCode.findUnique({where:{code}});assert.equal(promo.activationCount,3);assert.equal(await db.activation.count({where:{promoCodeId:promo.id}}),3);});
test('expired code does not consume capacity',async()=>{const code=await create();await db.promoCode.update({where:{code},data:{expiresAt:new Date(Date.now()-1000)}});const r=await activate(code,'expired@example.com');assert.equal(r.status,409);assert.equal(r.body.code,'PROMO_EXPIRED');assert.equal((await db.promoCode.findUnique({where:{code}})).activationCount,0);});
test('same email can activate different codes',async()=>{const a=await create(),b=await create();assert.equal((await activate(a,'same@example.com')).status,201);assert.equal((await activate(b,'same@example.com')).status,201);});

const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd();
const server=http.createServer((req,res)=>{
  const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!p.startsWith(root+path.sep)&&p!==root){res.writeHead(403).end();return}
  const f=p===root?path.join(root,'index.html'):p;
  if(!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return}
  res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':'application/octet-stream');
  fs.createReadStream(f).pipe(res);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:852,height:393},deviceScaleFactor:1,hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const origin='http://127.0.0.1:'+server.address().port;
    await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof frameNo!=='undefined'&&frameNo>12,{},{timeout:30000});
    assert.match(await page.title(),/v0\.5\.56/);
    await page.locator('#quality').selectOption('low');
    await page.locator('#start').click();
    assert(await page.locator('#panel').isHidden());
    // Test actual driving, braking, model rendering, and restoration of walking in the demo map.
    const rides53=await page.evaluate(()=>{
      const old={...player};const result={};let target=null;
      for(let x of [0,60,-60])for(let z of [18,25,-18,-25]){
        if(!target&&rideClear53(x,z,0,'car')&&rideClear53(x,z-12,0,'car'))target=[x,z];
      }
      if(!target)return {error:'No suitable demo road'};
      try{
        for(let kind of ['bike','car']){
          Object.assign(player,{x:target[0],z:target[1],yaw:0,ride:'walk',rideSpeed:0,bridgeId:null,jump:0,vy:0});
          const entered=setRide53(kind);keys.add('KeyW');
          for(let i=0;i<90;i++)update(1/60);
          keys.delete('KeyW');
          const distance=Math.hypot(player.x-target[0],player.z-target[1]),speed=player.rideSpeed,vertices=rideMesh53();
          keys.add('Space');for(let i=0;i<120;i++)update(1/60);keys.delete('Space');
          result[kind]={entered,distance,speed,vertices,stopped:player.rideSpeed===0};
        }
        setRide53('walk');result.walk=player.ride==='walk'&&!document.getElementById('jump').disabled;
        return result;
      }finally{keys.delete('KeyW');keys.delete('Space');Object.assign(player,old);syncRide53();syncActions()}
    });
    console.log(JSON.stringify({rides53}));
    assert(rides53.bike?.entered&&rides53.car?.entered&&rides53.bike.distance>1&&rides53.car.distance>1&&rides53.bike.vertices>0&&rides53.car.vertices>0&&rides53.bike.stopped&&rides53.car.stopped&&rides53.walk,JSON.stringify(rides53));

    const miniMode=page.locator('#miniMode31');
    assert.equal(await miniMode.getAttribute('aria-pressed'),'false');
    await miniMode.tap();
    assert.equal(await miniMode.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#miniModeLabel31').textContent(),'進行方向が上');
    const miniCheck=await page.evaluate(()=>{
      const yaw=Math.PI/2;
      const eastUp=miniProjection31(yaw,true)([100,0]),north=miniProjection31(yaw,false)([100,0]);
      const off=miniGoalMarker31(eastUp),near=miniGoalMarker31([88,90]);
      return {eastUp,north,off,near};
    });
    assert.deepEqual(miniCheck.eastUp,[80,10]);
    assert.deepEqual(miniCheck.north,[150,80]);
    assert(miniCheck.off.out&&miniCheck.off.x===80&&miniCheck.off.y===25);
    assert.deepEqual(miniCheck.near,{x:88,y:90,out:false});
    await miniMode.tap();
    assert.equal(await miniMode.getAttribute('aria-pressed'),'false');
    await page.locator('#run').click();
    assert.equal(await page.locator('#run').getAttribute('aria-pressed'),'true');
    await page.locator('#crouch').click();
    assert.equal(await page.locator('#run').getAttribute('aria-pressed'),'false');
    await page.locator('#view').click();
    await page.locator('#mapButton').click();
    assert(await page.locator('#mapPanel').isVisible());
    await page.locator('#closeMap').click();
    await page.screenshot({path:'browser-smoke-demo.png'});
    await page.locator('#menu').click();
    await page.locator('#real').click();
    await page.waitForFunction(()=>typeof busy!=='undefined'&&!busy&&mode==='real'&&precisionBuildings.length>8000,{},{timeout:180000});
    await page.waitForFunction(()=>!renderFailed&&frameNo>30,{},{timeout:30000});
    const state=await page.evaluate(()=>({mode,roads:roads.length,buildings:buildings.length,shops:shopList.length,facilities:facilityList.length,precision:precisionBuildings.length,dem:dem?.step,webgl:gl.getParameter(gl.VERSION),renderFailed}));
    console.log(JSON.stringify(state));
    assert(state.roads>1500&&state.shops>=44&&state.facilities>50&&state.dem===5&&state.precision>8000);
    assert(!state.renderFailed);
    await miniMode.tap();
    const mapHeading=await page.evaluate(()=>{
      const c=document.getElementById('mini'),ctx=c.getContext('2d'),prior={goal,yaw:player.yaw};
      let pixels;
      try{
        player.yaw=Math.PI/2;
        goal={x:player.x+500,z:player.z,name:'東側のテスト地点'};
        minimap();
        pixels=Array.from(ctx.getImageData(80,25,1,1).data);
      }finally{goal=prior.goal;player.yaw=prior.yaw;minimap()}
      return pixels;
    });
    assert(mapHeading[0]>200&&mapHeading[1]>100&&mapHeading[2]<100&&mapHeading[3]===255,mapHeading);
    await miniMode.tap();
    await page.locator('#mapButton').click();
    assert(await page.locator('#mapPanel').isVisible());
    assert((await page.locator('#mapSummary').textContent()).includes('実地図'));
    await page.locator('#nearBuilding').click();
    const record=await page.evaluate(()=>{const b=buildings.find(b=>b.kind==='house');showHomeRecord(b);return document.getElementById('buildingRecord').textContent});
    assert(record.includes('ID ')&&record.includes('個別実景未照合'));
    assert(await page.locator('#buildingAerial').isVisible());
    await page.locator('#contours').check();
    assert((await page.locator('#terrainRecord').textContent()).includes('332929'));
    const profile=await page.evaluate(()=>({lines:terrainOverview().lines.length,stats:collectTerrainStats().samples}));
    assert(profile.lines>0&&profile.stats===332929);
    await page.locator('#contours').uncheck();
    assert(await page.locator('#utilityScenery').isChecked());
    assert(await page.evaluate(()=>precisionDistricts.every(d=>(utilityAudit.districts[d.name]||0)>0)));
    await page.locator('#utilityScenery').check();
    assert((await page.locator('#utilityInfo').textContent()).includes('表示中'));
    const utility=await page.evaluate(()=>({on:utilitySceneryOn,audit:utilityAudit}));
    assert(utility.on&&utility.audit.illustrativePoles>0);
    console.log(JSON.stringify({utility}));
    await page.locator('#utilityScenery').uncheck();
    await page.locator('#utilityScenery').check();
    await page.locator('#closeMap').click();
    await page.waitForFunction(()=>streetChunks.some(c=>c.utilityChunk&&c.buffer&&c.count>0&&c.items.some(p=>p.kind==='utilitySceneryPole')&&Math.hypot(c.x-player.x,c.z-player.z)<118),{},{timeout:30000});
    console.log(JSON.stringify(await page.evaluate(()=>({nearPoles:utilityPoles.filter(p=>Math.hypot(p.x-player.x,p.z-player.z)<100).length,drawnUtilityChunks:streetChunks.filter(c=>c.utilityChunk&&c.buffer&&c.count>0&&c.items.some(p=>p.kind==='utilitySceneryPole')).length,districts:utilityAudit.districts}))));
    await page.screenshot({path:'browser-smoke-real.png'});
    assert(await page.locator('#parkingCarsToggle').isChecked());
    const carState=await page.evaluate(()=>({on:parkingCarsOn,audit:parkingCarAudit}));
    assert(carState.on&&carState.audit.cars>0);
    await page.evaluate(()=>{let v=parkedCars.slice().sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];for(let a=0;a<Math.PI*2;a+=Math.PI/8){let x=v.x+Math.cos(a)*6,z=v.z+Math.sin(a)*6;if(!blocked(x,z)){player.x=x;player.z=z;player.yaw=Math.atan2(v.x-x,-(v.z-z));player.third=false;player.pitch=-.12;break}}});
    await page.waitForFunction(()=>parkedCarChunks.some(c=>c.buffer&&c.count>0&&Math.hypot(c.x-player.x,c.z-player.z)<100),{},{timeout:30000});
    console.log(JSON.stringify({parking:carState,drawnCarChunks:await page.evaluate(()=>parkedCarChunks.filter(c=>c.buffer&&c.count>0).length)}));
    await page.screenshot({path:'browser-smoke-parking.png'});
    await page.locator('#mapButton').click();
    const shopState20=await page.evaluate(()=>{const q=shopList.find(q=>q.id==='way:1010812935');document.getElementById('shopFilter').value='all';document.getElementById('shopQuery').value='';refreshShopList();document.getElementById('shopSelect').value=String(filteredShops().indexOf(q));showShopDetail();return {audit:shopSurveyAudit(),text:document.getElementById('shopEvidenceSummary').textContent,photo:document.getElementById('shopPhotoLink').href}});
    assert(shopState20.audit.total>=44&&shopState20.text.includes('公式確認日')&&shopState20.photo.includes('ciao-net.jp'));
    await page.locator('#closeMap').click();
    await page.evaluate(()=>{let q=shopList.find(q=>q.id==='way:1010812935'),f=q.face;let x=q.frontX+f.nx*8,z=q.frontZ+f.nz*8;player.x=x;player.z=z;player.yaw=Math.atan2(q.frontX-x,-(q.frontZ-z));player.third=false;player.pitch=0});
    await page.waitForFunction(()=>{let q=shopList.find(q=>q.id==='way:1010812935');return q.mesh&&q.mesh.count>0},{},{timeout:30000});
    console.log(JSON.stringify({shopState20,renderedShop20:await page.evaluate(()=>shopList.find(q=>q.id==='way:1010812935').mesh.count)}));
    await page.screenshot({path:'browser-smoke-shops.png'});
    await page.evaluate(()=>{let q=shopList.find(q=>q.id==='node:8984666991'),f=q.face;let x=q.frontX+f.nx*10,z=q.frontZ+f.nz*10;player.x=x;player.z=z;player.yaw=Math.atan2(q.frontX-x,-(q.frontZ-z));player.third=false;player.pitch=0});
    await page.waitForFunction(()=>{let q=shopList.find(q=>q.id==='node:8984666991');return q.mesh&&q.mesh.count>0},{},{timeout:30000});
    console.log(JSON.stringify({keikyu21:await page.evaluate(()=>{let q=shopList.find(q=>q.id==='node:8984666991');return {style:shopStyle21(q),vertices:q.mesh.count,evidence:q.survey.photoUrl}})}));
    await page.screenshot({path:'browser-smoke-keikyu.png'});
    await page.evaluate(()=>{let q=shopList.find(q=>q.id==='node:8172770195'),f=q.face;let x=q.frontX+f.nx*9,z=q.frontZ+f.nz*9;player.x=x;player.z=z;player.yaw=Math.atan2(q.frontX-x,-(q.frontZ-z));player.third=false;player.pitch=0});
    await page.waitForFunction(()=>{let q=shopList.find(q=>q.id==='node:8172770195');return q.mesh&&q.mesh.count>0},{},{timeout:30000});
    console.log(JSON.stringify({family22:await page.evaluate(()=>{let q=shopList.find(q=>q.id==='node:8172770195');return {style:shopStyle21(q),vertices:q.mesh.count,terrain:shopTerrain22(q)}})}));
    await page.screenshot({path:'browser-smoke-familymart.png'});
    await page.evaluate(()=>{let q=shopList.find(q=>q.id==='node:8984666990'),f=q.face;let x=q.frontX+f.nx*8,z=q.frontZ+f.nz*8;player.x=x;player.z=z;player.yaw=Math.atan2(q.frontX-x,-(q.frontZ-z));player.third=false;player.pitch=0});
    await page.waitForFunction(()=>{let q=shopList.find(q=>q.id==='node:8984666990');return q.mesh&&q.mesh.count>0},{},{timeout:30000});
    console.log(JSON.stringify({seven23:await page.evaluate(()=>{let q=shopList.find(q=>q.id==='node:8984666990');return {style:shopStyle21(q),vertices:q.mesh.count,delta:q.survey.locationDelta}})}));
    await page.screenshot({path:'browser-smoke-seven.png'});
    const sevenFix24=await page.evaluate(()=>{let q=shopList.find(q=>q.id==='node:8984666990');return {sourceId:q.building.record.sourceId,kind:q.building.kind,height:q.building.h,levels:q.building.levels,duplicate:buildings.some(b=>b.source==='OSM'&&Number(b.osmId)===1007844052),mesh:q.mesh.count}});
    assert.equal(sevenFix24.sourceId,'bldg_815b7b28-3a23-40be-9bd9-b09801a7af91');assert.equal(sevenFix24.kind,'commercial');assert.equal(sevenFix24.levels,1);assert(Math.abs(sevenFix24.height-3.8)<.01);assert(!sevenFix24.duplicate&&sevenFix24.mesh>0);
    console.log(JSON.stringify({sevenFix24}));
    await page.evaluate(()=>{let p=toXZ(35.26872,139.64137),q=shopList.find(q=>q.id==='node:8984666990');player.x=p[0];player.z=p[1];player.yaw=Math.atan2(q.frontX-player.x,-(q.frontZ-player.z));player.third=true;player.pitch=0});
    await page.waitForTimeout(1200);
    await page.screenshot({path:'browser-smoke-seven-user-view.png'});
    const dedup25=await page.evaluate(()=>({input:buildingDedupAudit.input,kept:buildingDedupAudit.kept,removed:buildingDedupAudit.removed,review:buildingDedupAudit.review,actual:buildings.length}));
    assert(dedup25.input-dedup25.removed===dedup25.kept&&dedup25.kept===dedup25.actual&&dedup25.removed>0);
    console.log(JSON.stringify({dedup25}));
    const checked26=await page.evaluate(()=>({removed:buildingDedupAudit.removedRecords.filter(r=>r.reviewed26),groups:buildingDedupAudit.reviewGroups26,review:buildingDedupAudit.review,source:baseBuildings.map(b=>b.record.id)}));
    assert.equal(checked26.removed.length,2);
    assert.deepEqual(checked26.removed.map(r=>r.other).sort(),["OSM-way:1010364116:c86f305a","OSM-way:1019048369:c0a66b18"]);
    assert(checked26.removed.every(r=>r.centerDistance<=2&&r.overlapSmall>=.82&&r.overlapLarge>=.80&&checked26.source.includes(r.other)));
    assert.equal(Object.values(checked26.groups).reduce((a,b)=>a+b,0),checked26.review);
    console.log(JSON.stringify({reviewed26:checked26.removed.length,groups:checked26.groups}));
    await page.locator('#mapButton').click();assert((await page.locator('#precisionInfo').textContent()).includes('建物重複検査'));assert(await page.locator('#buildingOverlapExport').isVisible());await page.locator('#closeMap').click();
    const contact21=await page.evaluate(()=>{let a=runContactAudit21(),b=buildings[0],p=foundationProfile21(b.poly),e=edgeSamples21([-7,-6],[8,9],5,0),csv=contactCsv21(a);return {summary:a.summary,issues:a.issues.length,buildingCount:buildings.length,roadCount:roads.length,delta:p.delta,finite:Number.isFinite(p.high),edgeCount:e.length,csv:csv.slice(0,150),source:a.source};});
    assert.equal(contact21.summary.buildings,contact21.buildingCount);assert.equal(contact21.summary.roads,contact21.roadCount);assert(contact21.finite&&contact21.delta>=-1e-6&&contact21.edgeCount>=4&&contact21.csv.includes('緯度'));
    console.log(JSON.stringify({contact21}));
    await page.locator('#mapButton').click();await page.evaluate(()=>{document.getElementById('contactOverlay21').checked=true;refreshContact21();fillMap()});await page.screenshot({path:'browser-smoke-contact21.png'});await page.locator('#closeMap').click();
    const boundary22=await page.evaluate(()=>{let a=collectBoundary22(),old=geom;geom=[];let kinds=['chain_link','mesh','horizontal','vertical','privacy','wood'];let meshes=kinds.map(fenceType=>{geom=[];boundaryMesh22({kind:'fence',fenceType,points:[[0,0],[4,0]],height:1.2},true);return geom.length});geom=old;return {count:a.items.length,ids:a.items.map(p=>p.id),expected:new Set(props.filter(p=>['wall','fence','retaining_wall','gate','guardrail','guardpipe'].includes(p.kind)).map(boundaryKey22)).size,kinds:a.items.map(p=>p.kind),meshes,locked:boundaryGateDenied22({locked:'yes'}),open:boundaryGateOpen22({foot:'yes'}),unknown:boundaryGateOpen22({}),dedup:boundaryDedup22([{kind:'wall',points:[[0,0],[1,1]]},{kind:'wall',points:[[1,1],[0,0]]}]).length}});
    console.log(JSON.stringify({boundary22}));assert.equal(boundary22.count,boundary22.expected);assert(boundary22.count>=2&&boundary22.kinds.includes('retaining_wall')&&boundary22.meshes.every(n=>n>0));assert(boundary22.locked&&boundary22.open&&!boundary22.unknown&&boundary22.dedup===1);
    console.log(JSON.stringify({boundary22}));
    await page.locator('#mapButton').click();await page.evaluate(()=>{refreshBoundary22();document.getElementById('boundaryOverlay22').checked=true;fillMap()});await page.screenshot({path:'browser-smoke-boundary22.png'});await page.locator('#closeMap').click();
    const rails22=await page.evaluate(()=>({audit:residentialRailAudit22,items:residentialRails22.length,allEstimated:residentialRails22.every(p=>p.source.includes('実在未確認')),allOutside:residentialRails22.every(p=>p.points.every(v=>!roadContact(...v,false,true))),nonBlocking:residentialRails22.every(p=>!roadDividerPieces.includes(p)),toggle:document.getElementById('residentialRailToggle22').checked}));console.log(JSON.stringify({rails22}));assert.equal(rails22.audit.generated,rails22.items);assert(rails22.items>240&&rails22.items<=720&&rails22.audit.expanded>0&&rails22.audit.pipe>0&&rails22.allEstimated&&rails22.allOutside&&rails22.nonBlocking&&rails22.toggle);
    const pavement23=await page.evaluate(()=>{let records=roadChunks.flatMap(c=>c.segments.flatMap(s=>(s.apron23||[]).map(p=>({s,p}))));let a=records[0];let point=a?apronPoint23(a.s,(a.p.t0+a.p.t1)/2,a.p.sign,a.p.edge+a.p.w/2):null;let finite=point?Number.isFinite(apronGround23(...point)):false;let greenery=props.find(p=>['forest','park'].includes(p.kind)&&p.points?.length>3);let explicit=sideWidth({w:6,tags:{leftWidth:'2.1'}},1);return {audit:urbanPavementAudit23,count:records.length,finite,explicit,valid:records.every(({p})=>p.w>=.25&&p.w<=2.1),greenProtected:records.every(({s,p})=>urbanCoverKind23(...apronPoint23(s,(p.t0+p.t1)/2,p.sign,p.edge+p.w))!=='green'),greenery:!!greenery}});
    console.log(JSON.stringify({pavement23}));assert.equal(pavement23.count,pavement23.audit.segments);assert(pavement23.count>0&&pavement23.finite&&pavement23.valid&&pavement23.greenProtected&&pavement23.explicit===2.1);
    const street24=await page.evaluate(()=>{
      const rails=surveyRails24;
      const railTest=rails.every(p=>{
        const x=(p.a[0]+p.b[0])/2,z=(p.a[1]+p.b[1])/2;
        return dividerObstructed(x,z,.2)&&!roadContact(x,z,true)&&p.source==='survey24';
      });
      const saved=geom;
      const meshes=rails.every(p=>{
        geom=[];drawRoadDivider(p,true);
        return geom.length>0&&geom.every(Number.isFinite);
      });
      geom=saved;
      const lights=signals24.filter(p=>p.scramble);
      const clear=crossings24.every(c=>{
        for(let i=0;i<=60;i++){
          const x=c.a[0]+c.ux*c.L*i/60,z=c.a[1]+c.uz*c.L*i/60;
          if(blocked(x,z)||!Number.isFinite(walkGround(x,z)))return false;
        }
        return true;
      });
      const phases=Array.from({length:48},(_,t)=>lights.map(p=>signalState24(p,t*1000)));
      return {clear,railTest,meshes,count:crossings24.length,diagonals:crossings24.filter(c=>c.diagonal).length,
        separate:phases.every(a=>!a.some(v=>v.walk)||a.every(v=>v.lamp===2))&&phases.some(a=>a.some(v=>v.walk)),
        masts:lights.length,offRoad:signals24.every(p=>!roadContact(p.x,p.z,true)),
        styles:new Set(rails.map(p=>p.style)).size,unique:new Set(rails.map(p=>JSON.stringify(p.points))).size===rails.length,
        routes:document.getElementById('route24').options.length};
    });
    console.log(JSON.stringify({street24}));
    assert(street24.clear&&street24.count===11&&street24.diagonals===2&&street24.separate);
    assert(street24.railTest&&street24.meshes&&street24.masts===4&&street24.offRoad&&street24.styles===4&&street24.unique&&street24.routes===12);
    await page.locator('#menu').click();
    await page.locator('#roadScenes24 summary').click();
    await page.locator('#route24').selectOption('0');
    await page.locator('#visit24').click();
    await page.waitForFunction(()=>player.z< -630&&signals24.filter(p=>p.scramble&&p.ready24).length===4,{},{timeout:30000});
    assert(await page.evaluate(()=>!renderFailed&&!blocked(player.x,player.z)));
    // v0.5.27: exercise actual terrain geometry, not only mocked height functions.
    const signal29=await page.evaluate(()=>{
      const heads=signals24.filter(p=>p.scramble&&p.ready24);
      const p=heads[0];if(!p)return null;
      const geometry=geom, lampAt=[p.axis?21:1,p.axis?36:16,p.axis?39:19],lenses=[];
      try{
        for(let i=0;i<3;i++){
          geom=[];lightMesh24({...p,walks:[]},true,lampAt[i]*1000);
          const colors=new Set();
          for(let j=0;j<geom.length;j+=6)colors.add(geom.slice(j+3,j+6).map(x=>Math.round(x*255)).join(','));
          lenses.push({mode:signalState24(p,lampAt[i]*1000).lamp,vertices:geom.length/6,finite:geom.every(Number.isFinite),colors:[...colors]});
        }
      }finally{geom=geometry;}
      return {count:heads.length,lenses};
    });
    assert.equal(signal29?.count,4);
    for(let i=0;i<3;i++){
      assert.equal(signal29.lenses[i].mode,i);
      assert(signal29.lenses[i].finite&&signal29.lenses[i].vertices===96);
      assert(signal29.lenses[i].colors.includes(['132,255,200','255,227,144','255,137,132'][i]));
    }
    await page.evaluate(()=>setClock(22));
    await page.waitForFunction(()=>night&&streetLightCache28.count>0&&streetLightCache28.key.split(':')[4]==='1');
    await page.screenshot({path:'browser-smoke-ikegami-signals29.png'});
    await page.evaluate(()=>setClock(12));
    const edges29=await page.evaluate(()=>{
      const sample=roadChunks.flatMap(c=>c.segments).filter(s=>!s.r.bridge&&!roadFoot(s.r)&&[1,-1].some(sign=>hasSide(s.r,sign))&&s.l>2).slice(0,24);
      const west=roadChunks.flatMap(c=>c.segments).find(s=>s.r.id===WEST24&&s.l>2&&[1,-1].some(sign=>hasSide(s.r,sign)));
      if(west&&!sample.includes(west))sample.push(west);
      const old=geom;let count=0,finite=true,ordered=true,maxStep=0,contact=true;
      try {
        for(const s of sample){
          const sign=hasSide(s.r,1)?1:-1,d=sign*s.r.w/2;
          const a=roadPoint(s,0,d),b=roadPoint(s,1,d),cuts=edgeCuts29([a[0],a[2]],[b[0],b[2]],-WORLD,groundStep(),.5);
          ordered=ordered&&cuts[0]===0&&cuts.at(-1)===1&&cuts.every((t,i)=>!i||t>cuts[i-1]);
          for(let i=1;i<cuts.length;i++)maxStep=Math.max(maxStep,(cuts[i]-cuts[i-1])*s.l);
          geom=[];pavementFace29(s,0,1,d,()=>0,p=>sidewalkHeight(s,p[0],p[2],d)+.008,rgb('94978f'),.5);
          finite=finite&&geom.every(Number.isFinite)&&geom.length%18===0;count+=geom.length/6;
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z]=geom.slice(i,i+3),base=roadHeight(s.r,x,z,d),top=base+sidewalkHeight(s,x,z,d)+.008;
            if(Math.min(Math.abs(y-base),Math.abs(y-top))>1e-6)contact=false;
          }
        }
      }finally{geom=old}
      return {roads:sample.length,count,finite,ordered,maxStep,contact};
    });
    console.log(JSON.stringify({edges29}));assert(edges29.roads>0&&edges29.count>0&&edges29.finite&&edges29.ordered&&edges29.contact&&edges29.maxStep<=.500001);
    await page.screenshot({path:'browser-smoke-road-surface27.png'});
    const roads25=await page.evaluate(()=>{let a=reviewRoads25();return {summary:a.summary,actual:roads.length,valid:a.items.every(p=>Number.isFinite(p.min)&&p.min>0&&p.max>=p.min),changes:roadWidthChanges25.length,protected:roadWidthChanges25.every(p=>!profiles24.has(p.id)&&p.after<p.before&&p.before-p.after<=.81),unique:new Set(a.items.map(p=>p.id)).size}});console.log(JSON.stringify({roads25}));assert.equal(roads25.summary.roads,roads25.actual);assert(roads25.valid&&roads25.protected&&roads25.summary.photoRoads>0&&roads25.summary.apronLength>0);await page.locator('#mapButton').click();
    await page.locator('summary').filter({hasText:'道路・歩道の個別台帳'}).click();
    await page.locator('#roadRun25').click();await page.locator('#roadOverlay25').check();
    await page.locator('#roadSelect25').selectOption('328323092');
    await page.locator('#roadEdge251').selectOption('23');
    await page.locator('#roadOverlay25').uncheck();await page.locator('#roadOverlay25').check();
    assert.equal(await page.locator('#roadSelect25').inputValue(),'328323092');assert.equal(await page.locator('#roadEdge251').inputValue(),'23');
    assert.match(await page.locator('#roadEdgeNote251').textContent(),/2025年8月撮影・2026年12月18日参照/);
    assert.match(await page.locator('#roadPano25').getAttribute('href'),/viewpoint=35\.264/);
    const beforeGoal=await page.evaluate(()=>[player.x,player.z]);
    await page.locator('#roadEdgeGoal262').click();
    assert.match(await page.locator('#roadEdgeGoalStatus262').textContent(),/設定しました/);
    const newGoal=await page.evaluate(()=>({goal,player:[player.x,player.z],road:roadContact(goal.x,goal.z,true,true)?.road.id}));
    assert.equal(newGoal.road,328323092);assert.deepEqual(newGoal.player,beforeGoal);

    const ik4=await page.evaluate(()=>roadEdges251().filter(e=>e.district==='池上4丁目').map(e=>[String(e.id),String(e.edge),e.evidence]));
    assert.equal(ik4.length,4);
    for(const [id,edge,evidence] of ik4){
      assert.match(evidence,/2025年8月撮影・2026年12月18日参照.*幅・現況は未確認.*画像で見えた範囲/);
      await page.locator('#roadSelect25').selectOption(id);
      await page.locator('#roadEdge251').selectOption(edge);
      const note=await page.locator('#roadEdgeNote251').textContent();
      assert(note.includes(evidence));
      assert.match(note,/モデル幅/);
    }
    assert.deepEqual(await page.evaluate(()=>goal),newGoal.goal);
    await page.screenshot({path:'browser-smoke-road-review25.png'});await page.locator('#closeMap').click();
    await page.locator('#menu').click();
    if(!await page.locator('#route24').isVisible())await page.locator('#roadScenes24 summary').click();
    await page.locator('#route24').selectOption('6');
    await page.locator('#visit24').click();
    await page.waitForFunction(()=>Math.hypot(player.x+215,player.z+605.7)<8&&!renderFailed);
    const rail28=await page.evaluate(()=>{
      const p=surveyRails24.find(p=>p.style==='aqua');if(!p)return null;
      const old=geom,drawn=[];
      try{
        for(let detail of [0,1,2]){geom=[];railMesh24(p,detail);drawn.push([geom.length/6,geom.every(Number.isFinite)]);}
      }finally{geom=old;}
      return {drawn,near:surveyRails24.filter(p=>p.style==='aqua'&&Math.hypot(player.x-(p.a[0]+p.b[0])/2,player.z-(p.a[1]+p.b[1])/2)<55).length};
    });
    assert(rail28&&rail28.near>0&&rail28.drawn.every(x=>x[1]));
    assert(rail28.drawn[0][0]<rail28.drawn[1][0]&&rail28.drawn[1][0]<rail28.drawn[2][0]&&rail28.drawn[2][0]<900);
    await page.screenshot({path:'browser-smoke-west-mesh28.png'});
    await page.locator('#menu').click();
    if(!await page.locator('#route24').isVisible())await page.locator('#roadScenes24 summary').click();
    await page.locator('#route24').selectOption('1');
    await page.locator('#visit24').click();
    await page.waitForFunction(()=>Math.hypot(player.x-89,player.z+43)<8&&!renderFailed);
    const school30=await page.evaluate(()=>{
      const school=(paths24.get(SCHOOL24)||[]).filter(s=>s.offset<369&&s.offset+s.l>325);
      const old=geom;
      const counts=[0,0], colors=[new Set(),new Set()];
      try{
        for(let q of [0,1])for(let seg of school){
          geom=[];roadInk24(seg,q);
          for(let i=0;i<geom.length;i+=6){
            const v=geom.slice(i,i+6);
            if(v.every(Number.isFinite)){counts[q]++;colors[q].add(v.slice(3).map(n=>Math.round(n*255)).join(','))}
          }
        }
      }finally{geom=old}
      return {roads:school.length,counts,low:colors[0].has('163,92,84'),edges:['144,80,75','166,93,85','152,84,76'].every(c=>colors[1].has(c)),clear:!blocked(player.x,player.z)};
    });
    assert(school30.roads>0&&school30.counts[0]>0&&school30.counts[1]>school30.counts[0]&&school30.low&&school30.edges&&school30.clear);
    await page.screenshot({path:'browser-smoke-school-road30.png'});
    await page.locator('#menu').click();
    if(!await page.locator('#route24').isVisible())await page.locator('#roadScenes24 summary').click();
    await page.locator('#route24').selectOption('2');
    await page.locator('#visit24').click();
    await page.waitForFunction(()=>Math.hypot(player.x-39,player.z-59)<8&&!renderFailed);
    const rail32=await page.evaluate(()=>{
      const rails=surveyRails24.filter(p=>schoolCurveRail32(p)&&Math.hypot(player.x-(p.a[0]+p.b[0])/2,player.z-(p.a[1]+p.b[1])/2)<50);
      if(!rails.length)return null;
      const old=geom;
      try{
        const parts=rails.map(p=>{
          const pieces=[];
          for(let [detail,rail] of [[0,p],[1,p],[1,{...p,schoolCurve32:false}]]){
            geom=[];railMesh24(rail,detail);
            const colors=new Set();
            for(let j=0;j<geom.length;j+=6)colors.add(geom.slice(j+3,j+6).map(n=>Math.round(n*255)).join(','));
            pieces.push({len:geom.length,finite:geom.every(Number.isFinite),lips:['156,165,163','238,241,233','192,200,196'].every(c=>colors.has(c))});
          }
          return [pieces[0].finite&&pieces[1].finite,!pieces[0].lips&&pieces[1].lips&&!pieces[2].lips,pieces[1].len===pieces[2].len+18*6];
        });
        return {sides:[...new Set(surveyRails24.filter(schoolCurveRail32).map(r=>r.sign))],parts,clear:!blocked(player.x,player.z),before:[player.x,player.z]};
      }finally{geom=old;}
    });
    assert(rail32&&rail32.sides.length===2&&rail32.clear&&rail32.parts.every(row=>row.every(Boolean)),rail32);
    await page.screenshot({path:'browser-smoke-school-curve32.png'});
    await page.keyboard.down('KeyW');
    await page.waitForFunction(([x,z])=>Math.hypot(player.x-x,player.z-z)>.2,rail32.before);
    await page.keyboard.up('KeyW');


    await page.locator('#mapButton').click();
    await page.locator('#shopQuery').fill('一鳥');
    await page.locator('#shopFilter').selectOption('all');
    assert.equal(await page.locator('#shopSelect option').count(),1);
    assert.match(await page.locator('#shopSelect option').textContent(),/^やきとり一鳥/);
    await page.locator('#shopSelect').selectOption('0');
    await page.locator('#shopGoal').click();
    const shop33=await page.evaluate(()=>{
      const q=selectedShop(),p=availablePOI().find(p=>p.shop?.id===ICHITORI33),pin=shopPoiPoint33(p), [lat,lon]=toLL(q.entrance.x,q.entrance.z);
      const b=q.building;
      let rejected=0, accepted=0;
      for(let i=0;i<b.poly.length;i++){
        const a=b.poly[i],c=b.poly[(i+1)%b.poly.length],manual={x:(a[0]+c[0])/2,z:(a[1]+c[1])/2};
        if(i===q.entrance.face)accepted+=chooseShopEntrance(q,b,[],manual).source==='手動地図補正';
        else rejected+=chooseShopEntrance(q,b,[],manual).photoReviewed;
      }
      return {id:q.id,b:b.record.sourceId,lat,lon,nx:q.face.nx,pin:[pin.x,pin.z],front:[q.entrance.x,q.entrance.z],goal,along:(goal.x-q.entrance.x)*q.face.nx+(goal.z-q.entrance.z)*q.face.nz,clear:!blocked(goal.x,goal.z,.4),rejected,accepted,source:q.entrance.source};
    });
    assert.equal(shop33.id,'way:1010812896');
    assert.equal(shop33.b,'bldg_5bf3a0bb-47ba-43fd-bab7-398e9bfeacf1');
    assert(shop33.nx<-.85&&shop33.lon<139.646065&&shop33.lon>139.646000&&shop33.lat>35.26654&&shop33.lat<35.26663,JSON.stringify(shop33));
    assert.equal(shop33.source,'西側の道路面（ストリートビュー照合）');
    assert.deepEqual(shop33.pin,shop33.front);
    assert(shop33.clear&&shop33.along>.5&&shop33.goal.shopId===shop33.id&&shop33.rejected>=3&&shop33.accepted===1,JSON.stringify(shop33));
    await page.locator('#closeMap').click();
    await page.evaluate(()=>{
      const q=shopById.get(ICHITORI33);
      player.x=goal.x;player.z=goal.z;player.yaw=Math.atan2(q.entrance.x-player.x,-(q.entrance.z-player.z));player.third=false;player.pitch=0;
    });
    await page.waitForFunction(()=>{let q=shopById.get(ICHITORI33);return q.mesh?.count>0&&!renderFailed});
    await page.screenshot({path:'browser-smoke-ichitori33.png'});
    await page.evaluate(()=>{history.replaceState(null,'','#ikegami7');startRoute24()});
    await page.waitForFunction(()=>Math.hypot(player.x+348.16,player.z+887.38)<8&&!renderFailed);
    const west734=await page.evaluate(()=>({x:player.x,z:player.z,road:roadContact(player.x,player.z,true,true)?.road.id,clear:!blocked(player.x,player.z,.35),p:facilityList.some(f=>f.id==='way:1007844056'),extent:WORLD}));
    assert(west734.clear&&west734.road===207693467&&west734.p&&west734.extent===1440);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(([x,z])=>Math.hypot(player.x-x,player.z-z)>.35,[west734.x,west734.z]);
    await page.keyboard.up('KeyW');
    await page.screenshot({path:'browser-smoke-ikegami7-west34.png'});
    await page.locator('#menu').click();
    if(!await page.locator('#route24').isVisible())await page.locator('#roadScenes24 summary').click();
    await page.locator('#route24').selectOption('8');
    assert.match(await page.locator('#sceneNote24').textContent(),/直行する案内ではありません/);
    await page.locator('#visit24').click();
    await page.waitForFunction(()=>Math.hypot(player.x+208.72,player.z+876.99)<8&&!renderFailed);
    const east734=await page.evaluate(()=>({road:roadContact(player.x,player.z,true,true)?.road.id,clear:!blocked(player.x,player.z,.35)}));
    assert(east734.clear&&east734.road===72240549);
    await page.screenshot({path:'browser-smoke-ikegami7-east34.png'});
    await page.locator('#mapButton').click();
    await page.locator('#facilityFilter').selectOption('park');
    await page.locator('#facilityQuery').fill('池上７丁目第２公園');
    assert.equal(await page.locator('#facilitySelect option').count(),1);
    await page.locator('#facilitySelect').selectOption('0');
    const prior35=await page.evaluate(()=>[player.x,player.z]);
    await page.locator('#facilityGoal').click();
    const p35=await page.evaluate(()=>{
      const q=facilityList.find(f=>f.id===IKEGAMI_PARK2_35);
      return {goal,expected:park2Approach35(q),inside:parkIn(q,goal.x,goal.z),clear:!blocked(goal.x,goal.z,.35),
        boundary:parkEdgeDistance(q,...goal.gate),player:[player.x,player.z],
        firstFallback:facilityGoalPoint(facilityList.find(f=>f.id==='way:402087095'))?.approachWay??null,
        thirdFallback:facilityGoalPoint(facilityList.find(f=>f.id==='way:1007844056'))?.approachWay??null};
    });
    assert.deepEqual(p35.player,prior35);
    assert(p35.expected&&p35.goal.approachWay===993172316&&p35.clear&&!p35.inside&&p35.boundary<.01);
    assert.equal(p35.firstFallback,null);assert.equal(p35.thirdFallback,null);
    await page.locator('#closeMap').click();
    await page.evaluate(()=>{history.replaceState(null,'','#ikegami7-park2');startRoute24()});
    await page.waitForFunction(()=>Math.hypot(player.x-goal.x,player.z-goal.z)<.15&&!renderFailed);
    await page.screenshot({path:'browser-smoke-ikegami7-park2-35.png'});
    await page.keyboard.down('KeyW');
    try{await page.waitForFunction(()=>parkIn(facilityList.find(q=>q.id===IKEGAMI_PARK2_35),player.x,player.z),{},{timeout:10000})}
    finally{await page.keyboard.up('KeyW')}
    await page.evaluate(()=>{history.replaceState(null,'','#ikegami7-east');startRoute24()});
    await page.waitForFunction(()=>Math.hypot(player.x+208.72,player.z+876.99)<8&&!renderFailed);
    const spans46=await page.evaluate(()=>{
      const segs=roadChunks.flatMap(c=>c.segments),stairs=[];
      for(const id of [1012604094,1012604095,1012604096]){
        const pad=pads47.find(p=>p.id===id),original=roads.find(r=>r.id===id);
        const r={...original,points:[original.points[0],...pad.route]};
        if(pad.posts.length!==(id===1012604094?4:3)||!pad.posts.every(p=>blocked(...p,.33)))throw Error('landing posts '+id);
        for(let u of [-1,0,1])for(let v=pad.front;v<pad.end;v+=.13)
          if(Math.abs(walkGround(...pad.P(u,v))-pad.y)>.001)throw Error('landing surface '+id);
        if(stairSurface(...original.points[0])!==null)throw Error('steps in carriageway '+id);
        let prev=null,max=0,hits=0,steps=0;
        for(let i=1;i<r.points.length;i++){
          const s=roadSeg(r,r.points[i-1],r.points[i],0);
          for(let m=0;m<s.l;m+=.08){
            const x=s.a[0]+m*s.ux,z=s.a[1]+m*s.uz,y=walkGround(x,z);
            max=Math.max(max,Math.abs(y-(prev??y)));prev=y;
            hits+=Number(blocked(x,z,.33));steps+=Number(stairSurface(x,z)!==null);
          }
        }
        stairs.push({id,hits,max,steps});
      }
      return {stairs,portals:new Set(segs.filter(s=>s.portal7).map(s=>s.r.id)).size,roads:segs.filter(s=>s.r.span46).length};
    });
    console.log(JSON.stringify({spans46}));
    assert(spans46.portals===2&&spans46.roads>=9&&spans46.stairs.every(s=>s.hits===0&&s.steps>200&&s.max<.24));
    const gates45=await page.evaluate(()=>{
      const f=facilityList.find(q=>q.id==='way:1007844056').photoFull,old=geom;
      try{return f.gates.map(g=>{
        freeShopLabels({photoFull:f});
        if(!f.entrances.every(e=>e.signRender?.face&&!e.signRender.label&&!e.signRender.signBuffer))throw Error("gate label lifecycle");
        const hit=(u,v)=>blocked(...gatePoint45(g,u,v),.35);
        const mesh=d=>{geom=[];drawGate45(g,d);return geom.every(Number.isFinite)?geom.length:0};
        return {id:g.wayId,posts:g.tees.filter(([u,v])=>hit(u,v)).length,arc:hit(...g.arc[10]),
          clear:Array.from({length:41},(_,i)=>!hit(-.55+Math.max(0,Math.min(1.1,(i-19)*.37)),i*.1-1.5)).every(Boolean),
          low:mesh(false),high:mesh(true)};
      })}finally{geom=old}
    });
    assert.deepEqual(gates45.map(g=>g.id),[328814556,1015848931]);
    assert(gates45.every(g=>g.posts===3&&g.arc&&g.clear&&g.low>0&&g.high>g.low),JSON.stringify(gates45));
    const scenery36=await page.evaluate(()=>{
      const p=roads.find(r=>+r.id===PARK_EAST_PATH36),seg=roadChunks.flatMap(c=>c.segments).find(s=>{if(+s.r.id!==PARK_EAST_PATH36)return false;const P=roadPoint(s,.5,0);return +roadContact(P[0],P[2])?.road.id===PARK_EAST_PATH36});
      const rail=roadDividerPieces.filter(p=>p.source==='ikegami7-photo-wbeam');
      if(!p||!seg||!rail.length)return null;
      const old=geom,mid=roadPoint(seg,.5,0),snap=JSON.stringify([p.points,p.w,rail.map(r=>r.points)]),contact=roadContact(mid[0],mid[2])?.road.id;
      function render(fn){geom=[];fn();const colors=new Set();for(let i=0;i<geom.length;i+=6)colors.add(geom.slice(i+3,i+6).map(x=>Math.round(x*255)).join(','));return {n:geom.length,finite:geom.every(Number.isFinite),edge:colors.has('146,145,138')&&colors.has('94,96,91'),brown:colors.has('69,53,44')&&colors.has('130,104,89'),fold:colors.has('71,57,50')};}
      try{
        const path0=render(()=>roadDetail(seg,0)),path1=render(()=>roadDetail(seg,1)),rail0=render(()=>drawRoadDivider(rail[0],0)),rail1=render(()=>drawRoadDivider(rail[0],1));
        return {path0,path1,rail0,rail1,railCount:rail.length,contact,still:roadContact(mid[0],mid[2])?.road.id,positions:snap===JSON.stringify([p.points,p.w,rail.map(r=>r.points)])};
      }finally{geom=old}
    });
    assert(scenery36&&scenery36.positions&&scenery36.contact===1015848931&&scenery36.still===1015848931);
    assert(scenery36.path0.finite&&scenery36.path1.finite&&!scenery36.path0.edge&&scenery36.path1.edge);
    assert(scenery36.rail0.finite&&scenery36.rail0.brown&&!scenery36.rail0.fold&&scenery36.rail1.fold&&scenery36.rail1.n>scenery36.rail0.n);
    await page.screenshot({path:'browser-smoke-ikegami7-east-paving36.png'});
    const railView36=await page.evaluate(()=>{
      const list=roadDividerPieces.filter(v=>v.source==='ikegami7-photo-wbeam'),p=list[Math.floor(list.length/2)];
      const x=(p.a[0]+p.b[0])/2,z=(p.a[1]+p.b[1])/2,r=closestRoad({x,z});
      if(!r||blocked(r.x,r.z,.35))return false;
      Object.assign(player,{x:r.x,z:r.z,yaw:Math.atan2(x-r.x,-(z-r.z)),pitch:-.14,third:false,jump:0,vy:0,bridgeId:null});
      cameraGround21=null;return true;
    });
    assert(railView36);
    await page.waitForFunction(()=>streetChunks.some(c=>c.count>0&&Math.hypot(c.x-player.x,c.z-player.z)<55&&c.items.some(p=>p.source==='ikegami7-photo-wbeam'))&&!renderFailed);
    await page.screenshot({path:'browser-smoke-ikegami7-west-rail36.png'});

    await page.evaluate(()=>{history.replaceState(null,'','#ikegami7');startRoute24()});
    await page.waitForFunction(()=>Math.hypot(player.x+348.16,player.z+887.38)<8&&!renderFailed);
    const west37=await page.evaluate(()=>{
      const sections=roadChunks.flatMap(c=>c.segments).filter(s=>+s.r.id===PARK_WEST_PATH37),
        near=sections.find(s=>Math.hypot(s.a[0]-PARK_WEST_ENTRY37[0],s.a[1]-PARK_WEST_ENTRY37[1])<.20),
        far=sections.find(s=>s!==near);
      if(!near||!far)return null;
      const old=geom;try{
        const stats=(s,d)=>{geom=[];parkWestPaving37(s,d);let valid=true,colors=new Set();for(let i=0;i<geom.length;i+=6){
          const dx=geom[i]-s.a[0],dz=geom[i+2]-s.a[1],along=dx*s.ux+dz*s.uz,side=dx*s.nx+dz*s.nz;
          if(along<-.01||along>Math.min(5.6,s.l)+.01||Math.abs(side)>s.r.w/2+.01)valid=false;
          colors.add(geom.slice(i+3,i+6).map(x=>Math.round(x*255)).join(','));
        }return {n:geom.length,valid:valid&&geom.every(Number.isFinite),joints:colors.has('155,143,121'),cap:colors.has('192,181,160'),tiles:colors.has('185,173,150')};};
        const center=roadPoint(near,Math.min(3/near.l,.42),0),
          up=roadPoint(near,Math.min(1.1/near.l,.24),0);
        return {low:stats(near,0),high:stats(near,1),far:stats(far,1),route:roadContact(center[0],center[2])?.road.id,xx:up[0],zz:up[2],yaw:Math.atan2(near.ux,-near.uz),clear:!blocked(up[0],up[2],.35)};
      }finally{geom=old}
    });
    assert(west37&&west37.low.valid&&west37.high.valid&&west37.clear&&west37.route===328814556);
    assert(west37.far.n===0&&west37.low.cap&&!west37.low.tiles&&west37.high.joints&&west37.high.tiles&&west37.high.n>west37.low.n&&west37.high.n<16000);
    await page.evaluate(({xx,zz,yaw})=>{Object.assign(player,{x:xx,z:zz,yaw,pitch:-.42,third:false,jump:0,vy:0});cameraGround21=null;},west37);
    await page.keyboard.down('KeyW');
    try{await page.waitForFunction(([x,z])=>Math.hypot(player.x-x,player.z-z)>.55,[west37.xx,west37.zz],{timeout:10000})}
    finally{await page.keyboard.up('KeyW')}
    await page.screenshot({path:'browser-smoke-ikegami7-west-paving37.png'});
    await page.evaluate(()=>{history.replaceState(null,'','#seven-front');startRoute24()});
    await page.waitForFunction(()=>Math.hypot(player.x-SEVEN_FRONT_ANCHOR38[0],player.z-SEVEN_FRONT_ANCHOR38[1])<8&&!renderFailed);
    const seven38=await page.evaluate(()=>{
      const R=roads.find(r=>+r.id===SEVEN_FRONT_ROAD38),l=roadChunks.flatMap(c=>c.segments).filter(s=>+s.r.id===SEVEN_FRONT_ROAD38),
        segment=l.slice().sort((a,b)=>segmentDist(...SEVEN_FRONT_ANCHOR38,a.a,a.b)-segmentDist(...SEVEN_FRONT_ANCHOR38,b.a,b.b))[0],
        far=l.find(s=>segmentDist(...SEVEN_FRONT_ANCHOR38,s.a,s.b)>80), saved=geom;
      if(!R||!segment||!far)return null;
      const pos=JSON.stringify([R.points,R.w,R.tags]),cross=roadContact(player.x,player.z,true,true)?.road.id;
      function inspect(seg,detail){
        geom=[];sevenFrontFinish38(seg,detail);let valid=true,colors=new Set();
        for(let i=0;i<geom.length;i+=6){
          let dx=geom[i]-seg.a[0],dz=geom[i+2]-seg.a[1];
          if(Math.abs(dx*seg.nx+dz*seg.nz)>seg.r.w/2+.02)valid=false;
          colors.add(geom.slice(i+3,i+6).map(v=>Math.round(v*255)).join(','));
        }
        return {n:geom.length,finite:valid&&geom.every(Number.isFinite),mark:colors.has('222,222,214')&&colors.has('199,201,192'),shoulder:colors.has('133,132,124')};
      }
      try{return {cross,oneway:roadLaneLayout(R).oneway,clear:!blocked(player.x,player.z,.35),pos,lo:inspect(segment,0),hi:inspect(segment,1),far:inspect(far,1),same:pos===JSON.stringify([R.points,R.w,R.tags]),xy:[player.x,player.z]}}
      finally{geom=saved;}
    });
    assert(seven38&&seven38.cross===324180785&&seven38.oneway&&seven38.clear&&seven38.same);
    assert(seven38.lo.finite&&!seven38.lo.mark&&!seven38.hi.mark&&seven38.hi.shoulder&&seven38.far.n===0);
    await page.keyboard.down('KeyW');
    try{await page.waitForFunction(([x,z])=>Math.hypot(player.x-x,player.z-z)>.55,seven38.xy,{timeout:10000})}
    finally{await page.keyboard.up('KeyW')}
    await page.screenshot({path:'browser-smoke-seven-front-road38.png'});
    const median40=await page.evaluate(()=>{
      const old=geom,ab=roadChunks.flatMap(c=>c.segments),sel=id=>ab.filter(s=>+s.r.id===id&&segmentDist(...SEVEN_FRONT_ANCHOR38,s.a,s.b)<60),store=sel(SEVEN_FRONT_ROAD38),other=sel(SEVEN_OPPOSITE39);
      function render(list,q,inside){
       const colors=new Set();let safe=true,count=0,paved=0,depth=0;
       for(const s of list){
        geom=[];sevenDetails40(s,q);count+=geom.length;
        for(let i=0;i<geom.length;i+=6){
         const p=geom.slice(i,i+6),d=(p[0]-s.a[0])*s.nx+(p[2]-s.a[1])*s.nz,color=p.slice(3).map(n=>Math.round(n*255)).join(',');
         if(!p.every(Number.isFinite)||(inside&&Math.abs(d)>s.r.w/2+.015))safe=false;
         if(!inside&&d< -s.r.w/2-.9&&p[4]>p[5]&&Math.abs(p[3]-p[4])<.03){paved++;depth=Math.max(depth,-d-s.r.w/2);}
         colors.add(color);
        }
       }
       return {safe,count,paved,depth,curb:colors.has('155,152,140'),grass:colors.has('153,147,101'),pair:colors.has('217,217,208'),hatch:colors.has('224,224,214'),shoulder:colors.has('133,132,124'),edge:colors.has('222,222,214')};
      }
      try{return {low:render(store,0,false),high:render(store,1,false),opposite:render(other,1,true)}}
      finally{geom=old}
    });
    assert(median40.low.safe&&median40.high.safe&&median40.opposite.safe,JSON.stringify(median40));
    assert(median40.low.curb&&median40.low.paved>20&&median40.high.depth>2&&!median40.high.grass&&!median40.high.pair&&!median40.high.hatch&&!median40.opposite.pair&&median40.opposite.shoulder&&!median40.opposite.edge,JSON.stringify(median40));
    await page.screenshot({path:'browser-smoke-seven-front-paved40.png'});
    await page.evaluate(()=>{history.replaceState(null,'','#seven-front-opposite');startRoute24()});
    await page.waitForFunction(()=>+roadContact(player.x,player.z,true,true)?.road.id===675827190&&!renderFailed);
    const opp40=await page.evaluate(()=>[player.x,player.z]);
    await page.keyboard.down('KeyW');
    try{await page.waitForFunction(([x,z])=>Math.hypot(player.x-x,player.z-z)>.55,opp40,{timeout:10000})}
    finally{await page.keyboard.up('KeyW')}
    await page.screenshot({path:'browser-smoke-seven-opposite40.png'});
    const walk41=await page.evaluate(()=>{
      const segs=roadChunks.flatMap(c=>c.segments).filter(s=>s.r.sevenWalk41),old=geom;
      const roadBase=roads.find(r=>+r.id===324180785);
      let picked;
      for(const s of segs){
        const side=s.r.w/2+sideWidth(s.r,1)*.56;
        for(const t of [.25,.42,.58,.71]){
         let clear=true;for(let i=0;i<=6;i++){
          const p=roadPoint(s,t+i*.25/s.l,side);const r=roadContact(p[0],p[2],false,true);
          if(r?.surface!=='sidewalk'||r.road.id!==s.r.id||blocked(p[0],p[2],.32)){clear=false;break}
         }
         if(clear){picked={s,t,side};break}
        }
        if(picked)break;
      }
      if(!picked)return null;
      const {s,t,side}=picked,p=roadPoint(s,t,side),v=roadPoint(s,t,0);
      function stats(detail){geom=[];sevenWalkFinish41(s,0,1,detail);const cols=new Set();for(let i=0;i<geom.length;i+=6)cols.add(geom.slice(i+3,i+6).map(n=>Math.round(n*255)).join(','));return {n:geom.length,curb:cols.has('168,165,152'),joints:cols.has('141,136,122'),finite:geom.every(Number.isFinite)}}
      try{return {count:segs.length,lo:stats(0),hi:stats(1),vehicle:roadContact(v[0],v[2],true,true)?.road.id,sideRoad:roadContact(p[0],p[2])?.surface,insideCar:!!roadContact(p[0],p[2],true,true),sameWidth:segs.every(v=>v.r.w===roadBase.w),pos:[p[0],p[2]],yaw:Math.atan2(s.ux,-s.uz)}}
      finally{geom=old}
    });
    assert(walk41&&walk41.sameWidth&&walk41.vehicle===324180785&&walk41.sideRoad==='sidewalk'&&!walk41.insideCar,JSON.stringify(walk41));
    assert(walk41.lo.finite&&walk41.hi.finite&&walk41.lo.curb&&!walk41.lo.joints&&walk41.hi.joints,JSON.stringify(walk41));
    await page.evaluate(({pos,yaw})=>{Object.assign(player,{x:pos[0],z:pos[1],yaw,pitch:-.24,third:false,jump:0,vy:0,bridgeId:null});cameraGround21=null},walk41);
    await page.keyboard.down('KeyW');
    try{await page.waitForFunction(([x,z])=>Math.hypot(player.x-x,player.z-z)>.60&&roadContact(player.x,player.z)?.surface==='sidewalk',walk41.pos,{timeout:10000})}
    finally{await page.keyboard.up('KeyW')}
    await page.screenshot({path:'browser-smoke-seven-sidewalk41.png'});
    const walk47=await page.evaluate(()=>{
      const found=roadChunks.flatMap(c=>c.segments).filter(s=>s.walkEdge47),s=found[0];
      if(found.length!==1)return {count:found.length};
      const edge=s.r.w/2,base=sideWidth(s.r,1),profile=s.walkEdge47,old=geom;
      const samples=profile.slice(1,-1).map(([t,w],i)=>{
        const pt=d=>{const [x,,z]=roadPoint(s,t,d);return [x,z]};
        const inner=pt(edge+w-.15),outer=pt(edge+w+.20),car=pt(edge-.30),ll=SEVEN_WALK47_REF[i];
        return {geometry:Math.hypot(...pt(edge+w).map((v,j)=>v-ll[j]))<.02,
          inside:roadContact(...inner,false,true)?.surface==='sidewalk'&&!roadContact(...inner,true,true),
          outside:roadContact(...outer,false,true)?.road!==s.r,
          center:roadContact(...car,true,true)?.road===s.r,clear:!blocked(...inner,.28),
          y:Math.abs(walkGround(...inner)-roadContact(...inner,false,true)?.y)<.001};
      });
      try{
        let paved=0;
        for(const detail of [0,1]){
          geom=[];sevenWalkFinish41(s,0,1,detail);
          const near=profile.slice(1,-1).every(([t,w])=>{
            const [x,,z]=roadPoint(s,t,edge+w);
            for(let i=0;i<geom.length;i+=6)if(Math.hypot(geom[i]-x,geom[i+2]-z)<.015)return true;
            return false;
          });
          if(near&&geom.every(Number.isFinite))paved++;
        }
        return {count:found.length,samples,paved,baseStable:attachedWalkWidth47(s,0,1)===base&&attachedWalkWidth47(s,1,1)===base};
      }finally{geom=old}
    });
    assert(walk47.count===1&&walk47.samples?.length===4&&walk47.samples.every(p=>Object.values(p).every(Boolean))&&walk47.paved===2&&walk47.baseStable,JSON.stringify(walk47));
    const south41=await page.evaluate(()=>{
      const old=geom,roads=roadChunks.flatMap(c=>c.segments);
      try{
        return [SEVEN_FRONT_ROAD38,SEVEN_OPPOSITE39].map(id=>{
          const segments=roads.filter(s=>+s.r.id===id&&Math.max(s.a[1],s.b[1])>SEVEN_FRONT_ANCHOR38[1]+60);
          let count=0,paint=false,finite=true;
          for(const s of segments){geom=[];sevenSouthRoad41(s,1);count+=geom.length;
            for(let i=0;i<geom.length;i+=6){const p=geom.slice(i,i+6);if(p.slice(3).map(n=>Math.round(n*255)).join(',')==='216,216,207')paint=true;if(!p.every(Number.isFinite))finite=false}
          }
          return {id,count,paint,finite};
        });
      }finally{geom=old}
    });
    assert(south41.every(v=>v.count>0&&!v.paint&&v.finite),JSON.stringify(south41));
    const north42=await page.evaluate(()=>{
      const old=geom, segs=roadChunks.flatMap(c=>c.segments);
      const points=SEVEN_NORTH42_NODES, gap=Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1]);
      const joints=points.map(p=>junctionIndex.get(junctionKey(p)));
      const links=joints.map(j=>j?.approaches.map(a=>+a.r.id));
      const connector=segs.find(s=>+s.r.id===72240549&&Math.hypot(s.a[0]-points[1][0],s.a[1]-points[1][1])<.03);
      let clear=false,shot=null;
      if(connector){
        clear=Array.from({length:11},(_,i)=>roadPoint(connector,i/10,0))
          .every(([x,,z])=>!!roadContact(x,z,true,true)&&!blocked(x,z,.28)&&Number.isFinite(walkGround(x,z)));
      }
      try{
        const stats=[SEVEN_FRONT_ROAD38,SEVEN_OPPOSITE39,72240549].map(id=>{
          let n=0,ok=true,wide=0,finish=0;
          const parts=segs.filter(s=>+s.r.id===id&&points.some(p=>segmentDist(...p,s.a,s.b)<33));
          for(const s of parts){
            ok&&=s.r.w===roads.find(r=>+r.id===id).w;
            const count=Math.ceil(s.l/1.4);
            for(let i=0;i<count;i++){
              geom=[];
              const a=i/count,b=(i+1)/count,p=roadPoint(s,(a+b)/2,0);
              const added=sevenNorthEdge42(s,a,b);
              const near=sevenNorthDistance42(p[0],p[2]),base=roadColor(s.r);
              if(near<=7&&sevenNorthTone42(p[0],p[2],base).some((c,k)=>Math.abs(c-base[k])>.02))finish++;
              if(!added)continue;
              n++;
              if(!shot&&!blocked(p[0],p[2],.28)){
                const near=points.slice().sort((u,v)=>Math.hypot(u[0]-p[0],u[1]-p[2])-Math.hypot(v[0]-p[0],v[1]-p[2]))[0];
                shot={x:p[0],z:p[2],yaw:Math.atan2(near[0]-p[0],p[2]-near[1])};
              }
              for(let j=0;j<geom.length;j+=6){
                const [x,y,z]=geom.slice(j,j+3),offset=(x-s.a[0])*s.nx+(z-s.a[1])*s.nz;
                if(!Number.isFinite(y)||offset>s.r.w/2+.01||offset<s.r.w/2-.40)wide++;
              }
            }
          }
          return {id,n,ok,wide,finish};
        });
        const signals=points.map(([x,z])=>streetItems.filter(p=>p.kind==='signal'&&Math.hypot(p.x-x,p.z-z)<.08).length);
        return {gap,links,clear,stats,signals,shot};
      }finally{geom=old}
    });
    assert(north42.gap>10&&north42.gap<13&&north42.clear&&north42.shot,JSON.stringify(north42));
    assert(north42.links[0]?.includes(324180785)&&north42.links[1]?.includes(675827190)&&north42.links.every(ids=>ids.includes(72240549)),JSON.stringify(north42));
    assert.deepEqual(north42.signals,[1,1]);
    assert(north42.stats.every(s=>s.ok&&s.wide===0&&s.finish>0)&&north42.stats[0].n>0&&north42.stats[1].n>0&&north42.stats[2].n===0,JSON.stringify(north42));
    console.log(JSON.stringify({north42}));
    await page.evaluate(pos=>{Object.assign(player,pos,{third:false,pitch:-.11,jump:0,vy:0,bridgeId:null});cameraGround21=null},north42.shot);
    await page.waitForFunction(()=>roadChunks.some(c=>Math.hypot(c.x-player.x,c.z-player.z)<96&&c.mesh?.count>0)&&!renderFailed,{},{timeout:20000});
    await page.screenshot({path:'browser-smoke-seven-north42.png'});
    const retrofit43=await page.evaluate(()=>{
      const old=geom;
      try{
        const stats=Array.from(SEVEN_ZEBRA43.ways,id=>{
          let n=0,bounds=true,space=true;
          for(const s of roadChunks.flatMap(c=>c.segments).filter(s=>+s.r.id===id)){
            const shapes=sevenZebra43(s,false);
            n+=shapes.length;
            for(const p of shapes.flat()){
              const dx=p[0]-s.a[0],dz=p[1]-s.a[1],o=dx*s.nx+dz*s.nz;
              if(!p.every(Number.isFinite)||Math.abs(o)>s.r.w/2+.001)bounds=false;
            }
            if(shapes.length){
              geom=[];sevenZebra43(s,true);
              if(!geom.length||!geom.every(Number.isFinite))space=false;
            }
          }
          return {id,n,bounds,space};
        });
        const rails=roadDividerPieces.filter(p=>p.source==='ikegami7-photo-wbeam'),terminal=rails.filter(p=>p.terminal43).length;
        geom=[];for(const p of rails)sevenRail43(p,true);
        const hi={n:geom.length,finite:geom.every(Number.isFinite)};
        geom=[];for(const p of rails)sevenRail43(p,false);
        const lo={n:geom.length,finite:geom.every(Number.isFinite)};
        const paths=sevenAccess43.map(q=>{
          const sample=[.2,.4,.65,.83].map(t=>{const x=q.a[0]+(q.b[0]-q.a[0])*t,z=q.a[1]+(q.b[1]-q.a[1])*t;
            const y=sevenAccessGround43(x,z);return {x,z,y,on:y!==null&&Math.abs(y-walkGround(x,z))<.001,clear:!blocked(x,z,.28)};
          });
          return {kind:q.kind,start:q.a,end:q.b,len:q.len,sample,curb:sevenAccessCurb43(...q.a,q.seg.r),railGap:!rails.some(p=>segmentDist(...q.a,p.a,p.b)<q.half+.43),
            before:sevenAccessSurvey44(q,0,0),mid:sevenAccessSurvey44(q,8,0),after:sevenAccessSurvey44(q,q.len-1.8,0)};
        });
        return {stats,railParts:rails.length,terminal,hi,lo,paths};
      }finally{geom=old}
    });
    assert(retrofit43.stats.every(s=>s.n>=3&&s.bounds&&s.space),JSON.stringify(retrofit43));
    assert(retrofit43.railParts>=17&&retrofit43.railParts<27&&retrofit43.terminal>0&&retrofit43.hi.finite&&retrofit43.lo.finite&&retrofit43.hi.n>retrofit43.lo.n&&retrofit43.lo.n>0,JSON.stringify(retrofit43));
    assert.deepEqual(retrofit43.paths.map(p=>p.kind),['entry','exit']);
    assert(retrofit43.paths.every(p=>p.railGap&&p.curb<.05&&p.sample.every(v=>Number.isFinite(v.y)&&v.on&&v.clear)),JSON.stringify(retrofit43));
    assert(Math.hypot(...retrofit43.paths[0].start.map((v,i)=>v-retrofit43.paths[1].start[i]))>25);
    const [north44,south44]=retrofit43.paths;
    assert(north44.mid<north44.before-.09&&north44.after>north44.mid+.08,JSON.stringify(north44));
    assert(south44.len>16&&south44.len<20&&south44.after-south44.before>1&&south44.sample[3].y-south44.sample[0].y>.70,JSON.stringify(south44));
    console.log(JSON.stringify({retrofit43}));
    const northSeam66=await page.evaluate(()=>{
      const q=sevenAccess43.find(q=>q.kind==='entry'),exit=sevenAccess43.find(q=>q.kind==='exit');
      if(!q||!exit)return null;
      const at=(r,u,v)=>[r.a[0]+r.ux*u-r.uz*v,r.a[1]+r.uz*u+r.ux*v];
      let n=0,step=0,lookOK=true;
      for(const v of [-1.2,-.6,0,.6,1.2]){
        const a=at(q,q.len-.025,v),b=at(q,q.len+.025,v);
        const y=sevenAccessGround43(...a),z=sevenEntryParking66(...b);
        if(y===null||z===null||!inside(...a,q.parkingPoly)||Math.abs(z-walkGround(...b))>.001||
          Math.abs(y-walkGround(...a))>.001||blocked(...a,.18)||blocked(...b,.18))continue;
        n++;step=Math.max(step,Math.abs(y-z));
      }
      const p=at(q,q.len+2,0),far=at(q,q.len+3.2,0),wide=at(q,q.len+2,q.half+.20),
        exitPoint=at(exit,exit.len+.025,0);
      const spot=(x,z,y)=>Math.abs(terrain(x,z)-y)<.001;
      lookOK=spot(-415,-940,49.505)&&spot(-415,-935,49.16)&&spot(-410,-935,49.47);
      return {n,step,lookOK,parking:sevenEntryParking66(...p)!==null,
        scope:[far,wide,exitPoint].every(p=>sevenEntryParking66(...p)===null)};
    });
    assert(northSeam66?.n>=4&&northSeam66.step<.02&&northSeam66.lookOK&&northSeam66.parking&&northSeam66.scope,JSON.stringify(northSeam66));
    console.log(JSON.stringify({northSeam66}));
    const entryDrain67=await page.evaluate(()=>{
      const saved=geom,q=sevenAccess43.find(q=>q.kind==='entry'),exit=sevenAccess43.find(q=>q.kind==='exit');
      if(!q||!exit)return null;
      const pieces=sevenEntryDrain67(q);
      let bad=0,paint=0,span=0;
      try{
        const all=pieces.flat(),range=all.map(p=>sevenAccessLocal43(q,...p)[1]);
        span=Math.max(...range)-Math.min(...range);
        geom=[];drawSevenAccess43(q);
        for(let i=0;i<geom.length;i+=6){
          const [x,y,z,r,g,b]=geom.slice(i,i+6);
          if([r,g,b].map(c=>Math.round(c*255)).join(',')!=='94,96,93')continue;
          paint++;const y0=sevenAccessGround43(x,z);
          if(y0===null||Math.abs(y-y0-.019)>.001||roadContact(x,z,true,true)||
            Math.abs(walkGround(x,z)-y0)>.001||blocked(x,z,.12))bad++;
        }
        return {n:pieces.length,paint,bad,span,onlyEntry:sevenEntryDrain67(exit).length===0};
      }finally{geom=saved;}
    });
    assert(entryDrain67?.n>=2&&entryDrain67.paint>20&&entryDrain67.bad===0&&entryDrain67.onlyEntry&&
      entryDrain67.span>3.5&&entryDrain67.span<6.3,JSON.stringify(entryDrain67));
    console.log(JSON.stringify({entryDrain67}));
    const northApron68=await page.evaluate(()=>{
      const saved=geom,entry=sevenAccess43.find(q=>q.kind==='entry'),exit=sevenAccess43.find(q=>q.kind==='exit'),a=entry?.apron68;
      if(!a||!exit)return null;
      const c=centroid(a.poly);
      let verified=0,outside=true,dz=0,n=0,bad=0;
      for(const p of a.poly){
        const i=p.map((v,j)=>v+(c[j]-v)*.22),o=p.map((v,j)=>v+(v-c[j])*.32),h=sevenNorthApron68(...i);
        if(h!==null&&Math.abs(walkGround(...i)-h)<.001&&!blocked(...i,.12)&&
         !roadContact(...i,false,true)&&sevenAccessGround43(...i)===null)verified++;
        outside&&=sevenNorthApron68(...o)===null;
      }
      for(let i=0;i<a.poly.length;i++)dz=Math.max(dz,Math.abs(sevenApronHeight68(...a.poly[i])-SEVEN_NORTH_APRON68[i][2]));
      try{
        geom=[];drawSevenNorthApron68(entry);
        for(let i=0;i<geom.length;i+=6){
          const [x,y,z]=geom.slice(i,i+3);
          n++;if(Math.abs(y-sevenApronHeight68(x,z))>.001)bad++;
        }
        geom=[];drawSevenNorthApron68(exit);
        return {verified,outside,dz,n,bad,onlyEntry:geom.length===0,area:Math.abs(area(a.poly))};
      }finally{geom=saved;}
    });
    assert(northApron68?.verified===4&&northApron68.outside&&northApron68.dz<.10&&northApron68.n>=6&&
      northApron68.bad===0&&northApron68.onlyEntry&&northApron68.area>.8&&northApron68.area<1.3,JSON.stringify(northApron68));
    console.log(JSON.stringify({northApron68}));
    const mouthGrade68=await page.evaluate(()=>{
      const q=sevenAccess43.find(q=>q.kind==='entry');
      if(!q?.apron68)return null;
      const point=(u,v)=>[q.a[0]+q.ux*u-q.uz*v,q.a[1]+q.uz*u+q.ux*v];
      let oldError=0,newError=0,n=0,worse=0,clear=true;
      for(let i=0;i<SEVEN_MOUTH_GRADE68.length;i++)for(const off of [2.7,3.149]){
        const k=off<3?1:2,p=point(4+i*.6,off),target=SEVEN_MOUTH_GRADE68[i][k],
         old=sevenAccessBase43(q,...p,true),now=sevenAccessHeight43(q,...p);
        oldError+=Math.abs(old-target);newError+=Math.abs(now-target);n++;
        if(Math.abs(now-target)>Math.abs(old-target)+.04)worse++;
        clear&&=now>=terrain(...p)+.008;
      }
      const unaffected=[[3,2.8],[8,2.8],[5.8,0],[5.8,-3]].every(([u,v])=>{
        const p=point(u,v);
        return Math.abs(sevenAccessHeight43(q,...p)-sevenAccessBase43(q,...p,true))<.001;
      });
      return {old:oldError/n,now:newError/n,n,worse,clear,unaffected};
    });
    assert(mouthGrade68?.n===12&&mouthGrade68.now<mouthGrade68.old*.80&&mouthGrade68.worse<=3&&
      mouthGrade68.clear&&mouthGrade68.unaffected,JSON.stringify(mouthGrade68));
    console.log(JSON.stringify({mouthGrade68}));
    const entryPlayer66=await page.evaluate(()=>{
      const old={...player},q=sevenAccess43.find(v=>v.kind==='entry'),u=q.len-.42;
      Object.assign(player,{x:q.a[0]+q.ux*u,z:q.a[1]+q.uz*u,yaw:Math.atan2(q.ux,-q.uz),
        pitch:-.21,third:false,jump:0,vy:0,bridgeId:null,run:false,crouch:false});
      cameraGround21=null;
      return old;
    });
    try{
      await page.keyboard.down('KeyW');
      try{await page.waitForFunction(()=>sevenEntryParking66(player.x,player.z)!==null,{},{timeout:10000});}
      finally{await page.keyboard.up('KeyW');}
      await page.screenshot({path:'browser-smoke-seven-north-entry-seam.png'});
    }finally{
      await page.evaluate(old=>{Object.assign(player,old);cameraGround21=null;},entryPlayer66);
    }

    const hatch45=await page.evaluate(()=>{
      const old=geom,points=SEVEN_OBSERVED_HATCH45,parts=roadChunks.flatMap(c=>c.segments).filter(s=>+s.r.id===SEVEN_FRONT_ROAD38);
      let sampled=0,valid=true,draw={lo:0,hi:0},near=0,far=0;const ids=new Set(),byLod=[new Set(),new Set()];
      try{
        for(const s of parts){
          if(!points.some(p=>segmentDist(...p.a,s.a,s.b)<14))continue;
          for(const detail of [0,1]){
            geom=[];sevenDetails40(s,detail);
            for(let i=0;i<geom.length;i+=6){
             const [x,y,z,r,g,b]=geom.slice(i,i+6);
             if([r,g,b].map(v=>Math.round(v*255)).join(',')!=='225,224,214')continue;
             if(![x,y,z].every(Number.isFinite)||roadContact(x,z,true,true))valid=false;
             if(y<terrain(x,z)+.15||y>terrain(x,z)+.22)valid=false;
             if(detail)draw.hi++;else draw.lo++;
             if(i%18===0&&i+17<geom.length){
               const mx=(x+geom[i+6]+geom[i+12])/3,mz=(z+geom[i+8]+geom[i+14])/3;
               for(const p of points)if(inside(mx,mz,p.poly))byLod[detail].add(p.id);
             }
            }
          }
          const n=Math.ceil(s.l/1.35);
          for(let i=0;i<n;i++)for(const h of sevenObservedHatchCuts45(s,i/n,(i+1)/n,sevenMedianGap39(s,i/n),sevenMedianGap39(s,(i+1)/n))){
            ids.add(h.id);sampled++;
          }
        }
        for(const s of parts.filter(s=>segmentDist(...points[0].a,s.a,s.b)>75)){
          far+=sevenObservedHatchCuts45(s,0,1,sevenMedianGap39(s,0),sevenMedianGap39(s,1)).length;
        }
        const gaps=points.slice(1).map((p,i)=>Math.hypot(p.a[0]-points[i].a[0],p.a[1]-points[i].a[1]));
        return {sampled,valid,draw,far,byLod:byLod.map(v=>[...v].sort((a,b)=>a-b)),ids:[...ids].sort((a,b)=>a-b),regularized:Math.max(...gaps)-Math.min(...gaps)<.25};
      }finally{geom=old;}
    });
    const knownHatches=[1,2,3,4,5,6,7,8,9,10,11];
    assert.deepEqual(hatch45.ids,knownHatches);
    for(const ids of hatch45.byLod)assert.deepEqual(ids,knownHatches);
    assert(hatch45.sampled>=7&&hatch45.valid&&hatch45.draw.hi>30&&hatch45.draw.lo>30&&hatch45.far===0&&!hatch45.regularized,JSON.stringify(hatch45));
    console.log(JSON.stringify({hatch45}));
    const outside46=await page.evaluate(()=>{
      const old=geom;let drawn=0,bad=0,ground=0,oldRoad=0,newEdge=0,forbidden=0;
      try{
        for(const q of sevenOuter46.filter(v=>v.key<=7)){
          geom=[];drawSevenOuter46(q);
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6);
            if(![x,y,z,r,g,b].every(Number.isFinite))bad++;
            if([r,g,b].map(c=>Math.round(255*c)).join(',')==='230,229,220'){
              drawn++;
              if(Math.abs(y-terrain(x,z)-.181)>.001)bad++;
            }
          }
          for(const t of [.2,.45,.7,.9]){
            const mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*t),road=mix(q.a.road,q.b.road),white=mix(q.a.p,q.b.p),edge=mix(q.a.out,q.b.out);
            const near=roadContact(...road,true,true);
            if(near?.road.id===675827190&&near.road.w===7)oldRoad++;
            const h=sevenOuterGround46(...white);
            if(h!==null)ground++;
            if(!roadContact(...white,true,true)&&h!==null&&Math.abs(walkGround(...white)-h)<.001)newEdge++;
            const outside=white.map((v,i)=>v+4*(edge[i]-v));
            if(sevenOuterGround46(...outside)!==null)forbidden++;
          }
        }
        return {pieces:sevenOuter46.filter(v=>v.key<=7).length,drawn,bad,ground,oldRoad,newEdge,forbidden};
      }finally{geom=old;}
    });
    assert(outside46.pieces===7&&outside46.drawn>80&&outside46.bad===0&&outside46.oldRoad>=25&&outside46.ground===28&&outside46.newEdge>=20&&outside46.forbidden===0,JSON.stringify(outside46));
    console.log(JSON.stringify({outside46}));


    const parking48=await page.evaluate(()=>{
      const lot=props.find(p=>p.kind==='parking'&&+p.osmId===SEVEN_PARKING43),old=geom;
      if(!lot)return null;
      const marks=sevenLotMarkings48(lot),other=sevenLotMarkings48({...lot,osmId:1});
      const touches=marks.flat().some(q=>!inside(...q,lot.points)||sevenAccessGround43(...q)!==null||roadContact(...q,false,true));
      const both=[0,1].map(detail=>{
        geom=[];mappedParkingModel(lot,detail);
        let count=0,bad=0;
        for(let i=0;i<geom.length;i+=6){
          const [x,y,z,r,g,b]=geom.slice(i,i+6);
          if([r,g,b].map(c=>Math.round(c*255)).join(',')!=='227,226,215')continue;
          count++;
          if(!Number.isFinite(y)||Math.abs(y-(sevenRetainingGround51(x,z)??terrain(x,z)+.043)-.014)>.001)bad++;
        }
        return {count,bad};
      });
      geom=old;
      return {lines:marks.length,other:other.length,touches,both,lengths:marks.map((q)=>Math.hypot(q[0][0]-q[1][0],q[0][1]-q[1][1]))};
    });
    assert(parking48?.lines===3&&parking48.lengths.filter(l=>l>9&&l<10).length===1&&parking48.other===0&&!parking48.touches&&parking48.both.every(o=>o.count>0&&o.bad===0),JSON.stringify(parking48));
    console.log(JSON.stringify({parking48}));

    const lotFrame69=await page.evaluate(()=>{
      const lot=props.find(p=>p.kind==='parking'&&+p.osmId===SEVEN_PARKING43),saved=geom;
      if(!lot)return null;
      const b=sevenLotFrame69(lot),center=centroid(SEVEN_LOT_FRAME69);
      const noFill=b.every(p=>!inside(...center,p));
      const lengths=SEVEN_LOT_FRAME69.map((q,i)=>Math.hypot(q[0]-SEVEN_LOT_FRAME69[(i+1)%4][0],q[1]-SEVEN_LOT_FRAME69[(i+1)%4][1]));
      try{
        const visibility=[0,1].map(detail=>{
          geom=[];mappedParkingModel(lot,detail);
          let n=0,bad=0;
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6);
            if([r,g,b].map(c=>Math.round(c*255)).join(',')!=='226,224,212')continue;
            n++;
            if(!inside(x,z,lot.points)||sevenAccessGround43(x,z)!==null||roadContact(x,z,false,true)||
               Math.abs(y-(sevenRetainingGround51(x,z)??terrain(x,z)+.043)-.014)>.001)bad++;
          }
          return {n,bad};
        });
        return {faces:b.length,noFill,lengths,visibility,other:sevenLotFrame69({...lot,osmId:123}).length};
      }finally{geom=saved;}
    });
    assert(lotFrame69?.faces===4&&lotFrame69.noFill&&lotFrame69.other===0&&
      lotFrame69.lengths.filter(l=>l>15&&l<17).length===2&&lotFrame69.lengths.filter(l=>l>3.7&&l<4.2).length===2&&
      lotFrame69.visibility.every(x=>x.n>70&&x.bad===0),JSON.stringify(lotFrame69));
    console.log(JSON.stringify({lotFrame69}));
    const exit49=await page.evaluate(()=>{
      const q=sevenAccess43.find(r=>r.kind==='exit'),entry=sevenAccess43.find(r=>r.kind==='entry'),old=geom;
      if(!q?.side49||!entry)return null;
      const at=(u,v)=>[q.a[0]+q.ux*u-q.uz*v,q.a[1]+q.uz*u+q.ux*v];
      const checks=[3.6,4.5,6,8].map(u=>{
        const [w]=sevenExitSide49(q,u),inside=at(u,(q.half+w)/2),outside=at(u,w+.16);
        const y=sevenAccessGround43(...inside);
        return {width:w>q.half,clear:!blocked(...inside,.22),match:y!==null&&Math.abs(walkGround(...inside)-y)<.001,
          outside:sevenAccessGround43(...outside)===null,
          seam:Math.abs(sevenAccessHeight43(q,...at(u,q.half+.001))-sevenAccessHeight43(q,...at(u,q.half-.001)))<.01};
      });
      try{
        geom=[];drawSevenAccess43(q);
        let expanded=0;
        for(let i=0;i<geom.length;i+=6){const [u,v]=sevenAccessLocal43(q,geom[i],geom[i+2]);if(u>3&&u<8&&v>q.half+.09)expanded++;}
        return {checks,expanded,entryStable:sevenExitSide49(entry,4)[0]===entry.half,
          startEndStable:sevenExitSide49(q,0)[0]===q.half&&sevenExitSide49(q,q.len)[0]===q.half};
      }finally{geom=old}
    });
    assert(exit49?.expanded>0&&exit49.entryStable&&exit49.startEndStable&&exit49.checks.every(o=>Object.values(o).every(Boolean)),JSON.stringify(exit49));
    console.log(JSON.stringify({exit49}));
    const stop50=await page.evaluate(()=>{
      const q=sevenAccess43.find(r=>r.kind==='exit'),entry=sevenAccess43.find(r=>r.kind==='entry'),old=geom;
      try{
        const lengths=[entry,q].map(access=>{
          geom=[];drawSevenAccess43(access);
          let paint=0,bad=0;
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6);
            if([r,g,b].map(c=>Math.round(c*255)).join(',')!=='231,229,219')continue;
            paint++;
            const h=sevenAccessGround43(x,z);
            if(h===null||roadContact(x,z,true,true)||Math.abs(y-h-.020)>.001)bad++;
          }
          return {paint,bad};
        });
        const p=sevenSouthStopPoly50(q);
        return {sizes:lengths,span:p?Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]):0};
      }finally{geom=old}
    });
    assert(stop50.sizes[0].paint===0&&stop50.sizes[1].paint>15&&stop50.sizes[1].bad===0&&stop50.span>5.3&&stop50.span<5.9,JSON.stringify(stop50));
    console.log(JSON.stringify({stop50}));
    const retaining51=await page.evaluate(()=>{
      const old=geom, lot=props.find(p=>p.kind==='parking'&&+p.osmId===SEVEN_PARKING43);
      if(!lot)return null;
      const tests=sevenRetaining51.map(q=>{
        const mid=q.mid,nx=(q.a.nx+q.b.nx)/2,nz=(q.a.nz+q.b.nz)/2,
          near=[mid[0]+nx*.6,mid[1]+nz*.6],away=[mid[0]-nx*.9,mid[1]-nz*.9];
        const h=sevenRetainingGround51(...near);
        geom=[];drawSevenRetaining51(q);
        return {walk:!sevenRetainingHit51(...away,.33)&&sevenRetainingGround51(...away)===null,
          blocked:blocked(...mid,.22),height:h!==null&&Math.abs(walkGround(...near)-h)<.001,
          lot:inside(...mid,lot.points)&&sevenAccessGround43(...mid)===null,
          mesh:geom.length>72&&geom.every(Number.isFinite)};
      });
      geom=old;
      return {tests,entries:sevenAccess43.every(q=>!sevenRetainingHit51(...q.a,.3))};
    });
    assert(retaining51?.tests.length>=3&&retaining51.entries&&retaining51.tests.every(t=>Object.values(t).every(Boolean)),JSON.stringify(retaining51));

    const retainingGrade63=await page.evaluate(()=>{
      const old=geom;
      let n=0,maxError=0,coupled=true,ends=true,draw=0,accurate=true,peak=0;
      const lot=props.find(p=>p.kind==='parking'&&+p.osmId===SEVEN_PARKING43);
      try{
        for(const q of sevenRetaining51){
          const at=(t,d)=>q.a.off(d).map((v,j)=>v+(q.b.off(d)[j]-v)*t);
          for(const t of [.36,.50,.64]){
            const p=at(t,1.5),h=sevenRetainingGround51(...p),want=q.a.grade[1]+(q.b.grade[1]-q.a.grade[1])*t;
            if(h!==null){
              n++;maxError=Math.max(maxError,Math.abs(h-want));
              coupled&&=inside(...p,lot.points)&&Math.abs(walkGround(...p)-h)<.001&&
                Math.abs(carGround({lot:{id:'OSM-way:'+SEVEN_PARKING43}},...p)-h)<.001;
            }
            const left=at(t,-.15),end=at(t,2.4),outside=at(t,2.42);
            ends&&=sevenRetainingGround51(...left)===null&&Math.abs(sevenRetainingHeight51(q,...end)-terrain(...end)-.046)<.015&&
              sevenRetainingGround51(...outside)===null;
            for(let d=.6;d<=2.3;d+=.1){
              const a=at(t,d),b=at(t,d+.1);
              peak=Math.max(peak,Math.abs(sevenRetainingHeight51(q,...a)-sevenRetainingHeight51(q,...b))/.1);
            }
          }
          geom=[];drawSevenRetaining51(q,false);
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6);
            if([r,g,b].map(c=>Math.round(c*255)).join(',')!=='115,115,110')continue;
            draw++;accurate&&=Math.abs(y-sevenRetainingHeight51(q,x,z)-.006)<.001;
          }
        }
        return {n,maxError,coupled,ends,draw,accurate,peak};
      }finally{geom=old;}
    });
    assert(retainingGrade63.n===12&&retainingGrade63.maxError<.11&&retainingGrade63.coupled&&retainingGrade63.ends&&
      retainingGrade63.draw>150&&retainingGrade63.accurate&&retainingGrade63.peak<.75,JSON.stringify(retainingGrade63));
    console.log(JSON.stringify({retainingGrade63}));

    const exitWall71=await page.evaluate(()=>{
      const saved=geom,q=sevenAccess43.find(v=>v.kind==='exit');
      if(!q)return null;
      let len=0,draw=0,bad=0,solid=0,safe=true,above=0;
      try{
        for(const s of sevenExitWall71){
          len+=Math.hypot(s.b.p[0]-s.a.p[0],s.b.p[1]-s.a.p[1]);
          geom=[];drawSevenExitWall71(s);
          for(let i=0;i<geom.length;i+=6){
            const p=geom.slice(i,i+6);
            draw++;if(!p.every(Number.isFinite)||sevenAccessGround43(p[0],p[2])!==null||
              roadContact(p[0],p[2],false,true))bad++;
            if(p[1]>terrain(p[0],p[2])+.17)above++;
          }
          for(const t of [.15,.5,.85]){
            const p=s.at(t,s.w/2),[u]=sevenAccessLocal43(q,...p);
            if(sevenExitWallHit71(...p,.08)&&blocked(...p,.18))solid++;
            for(const v of [0,2.4]){
              const lane=[q.a[0]+q.ux*u-q.uz*v,q.a[1]+q.uz*u+q.ux*v];
              safe&&=sevenAccessGround43(...lane)!==null&&!sevenExitWallHit71(...lane,.32)&&!blocked(...lane,.22);
            }
          }
        }
        return {n:sevenExitWall71.length,len,draw,bad,solid,safe,above};
      }finally{geom=saved;}
    });
    assert(exitWall71?.n===5&&exitWall71.len>5.1&&exitWall71.len<5.45&&exitWall71.draw>90&&exitWall71.bad===0&&
      exitWall71.solid===15&&exitWall71.safe&&exitWall71.above>12,JSON.stringify(exitWall71));
    console.log(JSON.stringify({exitWall71}));

    const exitGrade73=await page.evaluate(()=>{
      const a=sevenExitFloor73,saved=geom;
      if(!a)return null;
      const q=a.q;
      let yBefore=0,yNow=0,m=0,edgeGap=0,safe=true,n=0,cut=true,paint=0,base=0,bad=0;
      for(const [u,v,want] of [[8.6,4.1,47.030],[8.6,4.5,46.980],[9.5,3.7,47.125],[9.5,4.1,47.110],
        [9.5,4.5,47.060],[10.4,3.7,47.200],[10.4,4.1,47.170],[10.4,4.5,47.140]]){
        const p=exitPos73(q,u,v),h=sevenExitFloorGround73(...p);
        if(h===null)continue;
        m++;yBefore+=Math.abs(terrain(...p)-want);yNow+=Math.abs(h-want);
        safe&&=!blocked(...p,.16)&&Math.abs(walkGround(...p)-h)<.001;
      }
      for(const c of a.cells){
        const u=(c.u+c.v)/2,e=sevenExitSide49(q,u)[0],p=exitPos73(q,u,e-.002),r=exitPos73(q,u,e+.002),
          stop=exitWallToe73(a,u).v,d=exitPos73(q,u,stop+.32);
        cut&&=terrainChunks.some(t=>t.footCuts57?.includes(c))&&sevenExitFloorGround73(...d)===null&&
          sevenAccessGround43(...d)===null&&!roadContact(...d,false,true);
        edgeGap=Math.max(edgeGap,Math.abs(walkGround(...r)-walkGround(...p)));
        safe&&=!blocked(...p,.18)&&!blocked(...r,.18);
      }
      try{
        geom=[];drawSevenExitFloor73(a);
        for(let i=0;i<geom.length;i+=6){
          const [x,y,z,r,g,b]=geom.slice(i,i+6),[u,v]=sevenAccessLocal43(q,x,z),
           w=exitWallToe73(a,u),col=[r,g,b].map(k=>Math.round(k*255)).join(',');
          n++;if(!w||v>w.v+.002||Math.abs(y-exitFloorSkin73(a,u,v,x,z))>.001)bad++;
          if(col==='106,106,98')paint++;
          if(col==='119,116,107')base++;
        }
        return {m,old:yBefore/m,now:yNow/m,edgeGap,safe,cut,n,paint,base,bad};
      }finally{geom=saved}
    });
    assert(exitGrade73?.m===8&&exitGrade73.old>.4&&exitGrade73.now<.08&&exitGrade73.edgeGap<.04&&
      exitGrade73.safe&&exitGrade73.cut&&exitGrade73.n>120&&exitGrade73.paint>30&&exitGrade73.base>30&&exitGrade73.bad===0,
      JSON.stringify(exitGrade73));
    console.log(JSON.stringify({exitGrade73}));
    const beforeExitWalk73=await page.evaluate(()=>{
      const old={...player},q=sevenExitFloor73.q;
      const [x,z]=exitPos73(q,9.6,3.10);
      Object.assign(player,{x,z,yaw:Math.atan2(-q.uz,-q.ux),pitch:-.23,third:false,jump:0,vy:0,
        bridgeId:null,run:false,crouch:false});
      cameraGround21=null;
      return old;
    });
    try{
      await page.keyboard.down('KeyW');
      try{await page.waitForFunction(()=>{
        const a=sevenExitFloor73,q=a.q,[u,v]=sevenAccessLocal43(q,player.x,player.z);
        return u>9.3&&u<9.9&&v>3.75&&sevenExitFloorGround73(player.x,player.z)!==null&&!renderFailed;
      },{},{timeout:10000});}
      finally{await page.keyboard.up('KeyW');}
      await page.screenshot({path:'browser-smoke-seven-south-exit-floor.png'});
    }finally{await page.evaluate(old=>{Object.assign(player,old);cameraGround21=null;},beforeExitWalk73);}


    const storeEdge52=await page.evaluate(()=>{
      const old=geom,refs=sevenStoreEdge52;
      try{
        let n=0,bad=0,length=0,joined=0;
        for(const q of refs){
          geom=[];drawSevenStoreEdge52(q);length+=Math.hypot(q.a[0]-q.b[0],q.a[1]-q.b[1]);
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6),p=[x,z],road=storeEdgeRoad52(p),join=storeEdgeJoin59(p);
            if(![x,y,z,r,g,b].every(Number.isFinite)||(!road&&join===null)||
                Math.abs(y-storeEdgePaintHeight59(p))>.001||nearJunction(x,z))bad++;
            if(!road&&join!==null&&y>join+.008)joined++;
            n++;
          }
        }
        const missed=SEVEN_STORE_EDGE52.slice(1).reduce((c,r,i)=>{
          const l=SEVEN_STORE_EDGE52[i].p;
          for(let j=1;j<12;j++){
            const p=l.map((v,k)=>v+(r.p[k]-v)*j/12);
            const drawn=refs.some(x=>inside(...p,x.poly));
            if(!drawn)c++;
            else if(!storeEdgeRoad52(p)&&storeEdgeJoin59(p)!==null&&storeEdgePaintHeight59(p)>storeEdgeJoin59(p)+.008)joined++;
          }
          return c;
        },0);
        return {pieces:refs.length,length,n,bad,joined,missed};
      }finally{geom=old;}
    });
    assert(storeEdge52.pieces>=16&&storeEdge52.length>28&&storeEdge52.length<34&&
      storeEdge52.n>45&&storeEdge52.bad===0&&storeEdge52.joined>0&&storeEdge52.missed===0,JSON.stringify(storeEdge52));
    console.log(JSON.stringify({storeEdge52}));
    const entryInk53=await page.evaluate(()=>{
      const en=sevenAccess43.find(r=>r.kind==='entry'),ex=sevenAccess43.find(r=>r.kind==='exit'),
       cuts=sevenNorthEntryInk53(en),old=geom;
      const a=SEVEN_NORTH_ENTRY53[0].at(-1),b=SEVEN_NORTH_ENTRY53[1][0],mid=a.map((v,k)=>(v+b[k])/2);
      let paint=0,bad=0;
      try{
        geom=[];drawSevenAccess43(en);
        for(let i=0;i<geom.length;i+=6){
          const [x,y,z,r,g,b]=geom.slice(i,i+6);
          if([r,g,b].map(c=>Math.round(c*255)).join(',')!=='225,223,211')continue;
          paint++;
          if(!Number.isFinite(y)||roadContact(x,z,true,true))bad++;
        }
        return {pieces:cuts.length,runs:[...new Set(cuts.map(c=>c.run))],gap:cuts.every(c=>!inside(...mid,c.poly)),
          exit:sevenNorthEntryInk53(ex).length,paint,bad};
      }finally{geom=old;}
    });
    assert(entryInk53.pieces===4&&entryInk53.runs.length===2&&entryInk53.gap&&entryInk53.exit===0&&entryInk53.paint>15&&entryInk53.bad===0,JSON.stringify(entryInk53));
    console.log(JSON.stringify({entryInk53}));
    const storeDashes54=await page.evaluate(()=>{
      const old=geom,d=sevenStoreDashes54;
      let paint=0,bad=0,gaps=0;
      try{
        d.forEach((q,i)=>{
          geom=[];drawSevenStoreDash54(q);
          for(let j=0;j<geom.length;j+=6){
            const [x,y,z,r,g,b]=geom.slice(j,j+6),road=storeEdgeRoad52([x,z]);
            paint++;
            if(!road||Math.abs(y-road.y-.021)>.001||![x,y,z,r,g,b].every(Number.isFinite)||
                sevenStoreEdge52.some(p=>segmentDist(x,z,p.a,p.b)<.50))bad++;
          }
          if(i&&d.every(p=>!inside(...q.a.map((v,k)=>(v+d[i-1].b[k])/2),p.poly)))gaps++;
        });
        return {ids:d.map(x=>x.id),paint,bad,gaps};
      }finally{geom=old;}
    });
    assert(storeDashes54.ids.length===13&&storeDashes54.paint>70&&storeDashes54.bad===0&&storeDashes54.gaps===storeDashes54.ids.length-1,JSON.stringify(storeDashes54));
    console.log(JSON.stringify({storeDashes54}));
    const fence55=await page.evaluate(()=>{
      const old=geom,runs=sevenRetaining51;
      try{
        const mode=detail=>runs.map(q=>{
          geom=[];sevenLotFence55(q,detail);let bad=0,hi=-Infinity;
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6);hi=Math.max(hi,y);
            if(![x,y,z,r,g,b].every(Number.isFinite)||roadContact(x,z,true,true)||
             sevenAccessGround43(x,z)!==null||segmentDist(x,z,...q.inner)>.19)bad++;
          }
          return {n:geom.length,bad,hi:hi-Math.max(q.a.h,q.b.h)};
        });
        return {lod0:mode(0),lod1:mode(1)};
      }finally{geom=old}
    });
    assert(fence55.lod0.length===4&&fence55.lod1.every((p,i)=>p.n>fence55.lod0[i].n&&p.hi>1.22&&p.hi<1.44&&!p.bad&&!fence55.lod0[i].bad),JSON.stringify(fence55));
    console.log(JSON.stringify({fence55}));
    const inner56=await page.evaluate(()=>{
      const old=geom,q=sevenInnerPaint56;
      try{
        let count=0,bad=0;
        for(const s of q){
          geom=[];drawSevenInner56(s);
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6),contact=storeEdgeRoad52([x,z]);
            if(!contact||Math.abs(contact.y+.021-y)>.001||![x,y,z,r,g,b].every(Number.isFinite)||
              sevenStoreDashes54.some(p=>segmentDist(x,z,p.a,p.b)<.87))bad++;
            count++;
          }
        }
        return {ids:q.map(s=>s.id),count,bad};
      }finally{geom=old}
    });
    assert(inner56.ids.join(",")==="0,2,3"&&inner56.count>12&&inner56.bad===0,JSON.stringify(inner56));
    console.log(JSON.stringify({inner56}));
    const foot57=await page.evaluate(()=>{
      const old=geom,q=sevenFoot57.filter(s=>s.i>=4),rows=[];
      try{
        for(const s of q){
          const walk=[.15,.4,.7,.88].map(t=>{
            const p=foot57Point(s,t,.5),h=sevenFootGround57(...p);
            return h!==null&&!blocked(...p,.24)&&!roadContact(...p,true,true)&&
              sevenAccessGround43(...p)===null&&Math.abs(h-walkGround(...p))<.001;
          });
          const p=foot57Point(s,.5,.5),h=sevenFootGround57(...p);
          const c=terrainChunks.some(t=>t.footCuts57?.includes(s));
          const [x0,x1,z0,z1]=s.bounds,ground=[[x0-.3,z0-.3],[x1+.3,z0-.3],[x1+.3,z1+.3],[x0-.3,z1+.3]];
          const open=waterSubtract(ground,s.poly).every(g=>!inside(...p,g));geom=[];drawSevenFoot57(s);
          const nominal=terrain(...p)-h;
          rows.push({ok:walk.every(Boolean)&&c&&open&&geom.length>100&&geom.every(Number.isFinite),h,nominal});
        }
        return {rows,atEntries:sevenAccess43.some(s=>sevenFootGround57(...s.a)!==null)};
      }finally{geom=old}
    });
    assert(foot57.rows.length===3&&foot57.rows.every(r=>r.ok)&&foot57.rows[2].h<foot57.rows[0].h-.13&&foot57.rows.some(r=>r.nominal>.10)&&!foot57.atEntries,JSON.stringify(foot57));
    console.log(JSON.stringify({foot57}));
    const foot58=await page.evaluate(()=>{
      const q=sevenFoot57;
      if(q.length!==6)return {count:q.length};
      const cap=q[0],join=q[2],old=q[3];
      const n=q.slice(0,3),path=n.every(s=>[.2,.5,.8].every(t=>{
        const p=foot57Point(s,t,.5),g=sevenFootGround57(...p);
        return g!==null&&!blocked(...p,.30)&&!roadContact(...p,true,true)&&
           Math.abs(walkGround(...p)-g)<.001;
      }));
      const p=foot57Point(join,.38,.5),last=foot57Point(old,.53,.5),
       a=foot57Point(join,1,.5),b=foot57Point(old,0,.5),
       yaw=Math.atan2(last[0]-p[0],-(last[1]-p[1]));
      return {count:q.length,path,gap:Math.hypot(a[0]-b[0],a[1]-b[1]),
        heightGap:Math.abs(foot57Height(join,...a)-foot57Height(old,...b)),
        p,last,yaw,boundaryZ:a[1],clipped:terrainChunks.some(c=>c.footCuts57?.includes(cap))};
    });
    assert(foot58.count===6&&foot58.path&&foot58.clipped&&foot58.gap<.02&&foot58.heightGap<.015,JSON.stringify(foot58));
    await page.evaluate(({p,yaw})=>{
      Object.assign(player,{x:p[0],z:p[1],yaw,pitch:-.27,third:false,jump:0,vy:0,bridgeId:null,run:false,crouch:false});
      cameraGround21=null;
    },foot58);
    await page.keyboard.down('KeyW');
    try{await page.waitForFunction(({boundaryZ})=>player.z>boundaryZ+.16&&sevenFootGround57(player.x,player.z)!==null,foot58,{timeout:10000})}
    finally{await page.keyboard.up('KeyW')}
    await page.screenshot({path:'browser-smoke-seven-footway-connection.png'});
    console.log(JSON.stringify({foot58}));
    const junction60=await page.evaluate(()=>{
      const points=[[35.269192369,139.640680684],[35.269185621,139.640688944],[35.269178847,139.640680716]].map(p=>toXZ(...p)),
       saved=geom,p=northAsphalt60;
      if(!p)return null;
      const covered=points.every(([x,z])=>{
        const g=northAsphaltGround60(x,z);
        return g!==null&&Math.abs(walkGround(x,z)-g)<.001&&!roadContact(x,z,true,true)&&
           roadJointGround(x,z)===null&&!blocked(x,z,.24);
      });
      const [x,z]=toXZ(35.269207,139.640635);
      try{
        geom=[];drawNorthAsphalt60();
        return {covered,outside:northAsphaltGround60(x,z)===null,area:Math.abs(area(p.poly)),
          n:geom.length,finite:geom.every(Number.isFinite),paintOnKnownVertices:geom[1]>terrain(geom[0],geom[2])+.15};
      }finally{geom=saved;}
    });
    assert(junction60?.covered&&junction60.outside&&junction60.area>10&&junction60.area<25&&junction60.n>30&&junction60.finite&&junction60.paintOnKnownVertices,JSON.stringify(junction60));
    console.log(JSON.stringify({junction60}));
    const ground61=await page.evaluate(()=>{
      const old=geom,extension=sevenOuter46.filter(q=>q.key>7&&q.key<=15),p=northEastAsphalt61;
      try{
        let n=0,gap=0,bad=0,paint=0,m=0;
        for(const q of extension){
          m+=Math.hypot(q.a.p[0]-q.b.p[0],q.a.p[1]-q.b.p[1]);
          geom=[];drawSevenOuter46(q);
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6);
            if([r,g,b].map(c=>Math.round(255*c)).join(',')==='230,229,220'){
              paint++;if(!Number.isFinite(y)||Math.abs(y-terrain(x,z)-.181)>.001)bad++;
            }
          }
          for(const t of [.20,.40,.60,.80]){
            const at=(a,b)=>a.map((v,j)=>v+(b[j]-v)*t),p=at(q.a.p,q.b.p),edge=at(q.a.out,q.b.out);
            const outside=p.map((v,j)=>v+(edge[j]-v)*3);
            n++;if(sevenOuterGround46(...p)===null||sevenOuterGround46(...outside)!==null)gap++;
          }
        }
        const east=p?.mid,existing=east&&!!(roadContact(...east,false,true)||roadJointGround(...east)!==null),
          low=east&&northAsphaltGround60(...east);
        geom=[];if(p)drawNorthAsphalt60(p);
        const patch=!!(p&&!existing&&low!==null&&!blocked(...east,.28)&&Math.abs(walkGround(...east)-low)<.001&&geom.length>20&&
          northAsphaltGround60(...toXZ(35.269217,139.640886))===null);
        return {pieces:extension.length,m,n,gap,bad,paint,patch,area:p?Math.abs(area(p.poly)):0};
      }finally{geom=old;}
    });
    assert(ground61.pieces>=7&&ground61.m>13.5&&ground61.m<17&&ground61.n>=28&&ground61.gap===0&&ground61.bad===0&&ground61.paint>60&&
      ground61.patch&&ground61.area>1.5&&ground61.area<4,JSON.stringify(ground61));
    console.log(JSON.stringify({ground61}));
    const edge63=await page.evaluate(()=>{
      const saved=geom,extension=sevenOuter46.filter(q=>q.key>15);
      let length=0,bad=0,samples=0,ink=0,checks=0,seam=0;
      try{
        const last=sevenOuter46.find(q=>q.key===15);
        if(last&&extension.length)seam=Math.hypot(last.b.p[0]-extension[0].a.p[0],last.b.p[1]-extension[0].a.p[1]);
        for(const q of extension){
          length+=Math.hypot(q.a.p[0]-q.b.p[0],q.a.p[1]-q.b.p[1]);
          for(const t of [.10,.35,.65,.90]){
            const at=(p,r)=>p.map((v,j)=>v+(r[j]-v)*t);
            const center=at(q.a.p,q.b.p),outer=at(q.a.out,q.b.out);
            const outside=center.map((v,j)=>v+4*(outer[j]-v));
            const road=roadContact(...center,true,true),y=sevenOuterGround46(...center);
            samples++;
            if(y===null||sevenOuterGround46(...outside)!==null||blocked(...center,.18)
              ||Math.abs(walkGround(...center)-(road?.y??y))>.015)bad++;
          }
          geom=[];drawSevenOuter46(q);
          for(let i=0;i<geom.length;i+=6){
            const [x,y,z,r,g,b]=geom.slice(i,i+6);
            if([r,g,b].map(c=>Math.round(255*c)).join(',')!=='230,229,220')continue;
            ink++;if(Math.abs(y-terrain(x,z)-.181)<.001)checks++;
          }
        }
        return {n:extension.length,length,bad,samples,ink,checks,seam};
      }finally{geom=saved;}
    });
    assert(edge63.n===10&&edge63.length>16&&edge63.length<18&&edge63.bad===0&&edge63.samples===40&&
      edge63.ink>65&&edge63.checks===edge63.ink&&edge63.seam<.001,JSON.stringify(edge63));
    console.log(JSON.stringify({edge63}));
    const streetGrade64=await page.evaluate(()=>{
      const half=TOTAL=>Math.round((TOTAL+WORLD)/dem.step);
      const before=(x,z)=>{
        const i=Math.floor((x+WORLD)/5), j=Math.floor((z+WORLD)/5),
          u=(x+WORLD)/5-i,v=(z+WORLD)/5-j,y=(p,q)=>dem.data[q*dem.n+p];
        const a=y(i,j),b=y(i+1,j),c=y(i+1,j+1),d=y(i,j+1);
        return u>=v?a+(b-a)*u+(c-b)*v:a+(c-d)*u+(d-a)*v;
      };
      const node=[46.395,46.110,45.665,45.150,44.760,44.390];
      const mapping=node.every((h,k)=>Math.abs(terrain(-405,-890+k*5)-h)<.001&&
        dem.data[half(-890+k*5)*dem.n+half(-405)]>h+.08);
      let road=0,walk=0,changed=0,outside=true,jump=0;
      for(let z=-896;z<=-860;z+=.5){
        for(const x of [-411,-410,-400,-399])outside&&=Math.abs(terrain(x,z)-before(x,z))<1e-7;
        for(let x=-410;x<=-400;x+=.25){
          const y=terrain(x,z),r=roadContact(x,z,false,true),d=y-before(x,z);
          if(d<-.03){
            changed++;
            if(r?.road.id===324180785&&Math.abs(walkGround(x,z)-r.y)<.001){
              if(r.surface==='sidewalk')walk++;else road++;
            }
          }
          jump=Math.max(jump,Math.abs(y-before(x,z)-terrain(x+.25,z)+before(x+.25,z)));
        }
      }
      const measured=[
        [35.268351767,139.641379254,45.09],[35.268351802,139.641401237,45.12],
        [35.268351837,139.641423220,45.24],[35.268351854,139.641434211,45.37],
        [35.268351872,139.641445202,45.40],[35.268387824,139.641379169,45.39],
        [35.268387859,139.641401152,45.41],[35.268387894,139.641423135,45.64],
        [35.268387911,139.641434126,45.67],[35.268387929,139.641445117,45.77],
        [35.268423881,139.641379084,45.64],[35.268423916,139.641401067,45.70],
        [35.268423951,139.641423050,45.97]
      ];
      let oldError=0,newError=0;
      for(const [lat,lon,want] of measured){
        const [x,z]=toXZ(lat,lon),newY=walkGround(x,z),oldY=newY+before(x,z)-terrain(x,z);
        oldError+=Math.abs(oldY-want)/measured.length;newError+=Math.abs(newY-want)/measured.length;
      }
      return {mapping,outside,road,walk,changed,jump,oldError,newError,sampleFallback:sevenTerrainNode64(207,110,39)===39};
    });
    assert(streetGrade64.mapping&&streetGrade64.outside&&streetGrade64.sampleFallback&&streetGrade64.road>10&&
      streetGrade64.walk>10&&streetGrade64.changed>200&&streetGrade64.jump<.025&&streetGrade64.newError<streetGrade64.oldError*.80,JSON.stringify(streetGrade64));
    console.log(JSON.stringify({streetGrade64}));

    const apron61=await page.evaluate(()=>{
      const values=[
        [35.268599747,139.641433627,47.170],[35.268599799,139.641466601,47.265],[35.268599834,139.641488584,47.450],
        [35.268586226,139.641433658,47.025],[35.268586278,139.641466633,47.290],[35.268586313,139.641488615,47.440],
        [35.268577211,139.641433680,47.030],[35.268577264,139.641466653,47.230],[35.268577299,139.641488636,47.390]
      ];
      let matched=0,err=0;
      for(const [lat,lon,h] of values){
        const p=toXZ(lat,lon),g=sevenAccessGround43(...p);
        if(g!==null&&Math.abs(walkGround(...p)-g)<.001&&!blocked(...p,.22)){matched++;err=Math.max(err,Math.abs(h-g));}
      }
      return {matched,err};
    });
    assert(apron61.matched===9&&apron61.err<.075,JSON.stringify(apron61));
    console.log(JSON.stringify({apron61}));
    const marks62=await page.evaluate(()=>{
      const old=geom,ink=sevenNbMarks62,curb=sevenCurb62;
      let points=0,bad=0,length=0;
      try{
        for(const q of ink){
          geom=[];drawNorthboundMark62(q);length+=Math.hypot(q.a[0]-q.b[0],q.a[1]-q.b[1]);
          for(let i=0;i<geom.length;i+=6){
           const [x,y,z]=geom.slice(i,i+3),hit=roadContact(x,z,true,true);
           if(+hit?.road.id!==675827190||Math.abs(y-hit?.y-.020)>.001)bad++;
           points++;
          }
        }
        let rim=0,rimOk=true;
        for(const q of curb){
          geom=[];drawSevenCurb62(q);
          const mid=q.a.p.map((v,j)=>(v+q.b.p[j])/2),g=sevenCurbStep62(...mid);
          rim+=Math.hypot(q.a.p[0]-q.b.p[0],q.a.p[1]-q.b.p[1]);
          if(g===null||Math.abs(walkGround(...mid)-g)>.001||geom.length<36||!geom.every(Number.isFinite))rimOk=false;
        }
        return {lines:ink.length,length,points,bad,curbs:curb.length,rim,rimOk};
      }finally{geom=old}
    });
    assert(marks62.lines===2&&marks62.length>7.4&&marks62.length<8.5&&marks62.points>18&&marks62.bad===0&&
      marks62.curbs===3&&marks62.rim>6.8&&marks62.rim<7.6&&marks62.rimOk,JSON.stringify(marks62));
    console.log(JSON.stringify({marks62}));

    const upper48=await page.evaluate(()=>{
      const target=roadChunks.flatMap(c=>c.segments).filter(upperRoad48),old=geom;
      let vertices=0,finite=true,scopes=UPPER_ROADS48.map(a=>target.filter(s=>a.ids.includes(+s.r.id)).length);
      try{for(const s of target){geom=[];roadDetail(s,1);finite=finite&&geom.length>0&&geom.every(Number.isFinite)&&geom.length%18===0;vertices+=geom.length/6}}
      finally{geom=old}
      return {scopes,segments:target.length,vertices,finite,pads:pads47.length};
    });
    console.log(JSON.stringify({upper48}));
    assert(upper48.scopes.every(n=>n>0)&&upper48.vertices>0&&upper48.finite&&upper48.pads===3);
    const upper50=await page.evaluate(()=>{
      const p=pads47.find(q=>q.id===1012604096),mid=([a,b])=>a.map((v,i)=>(v+b[i])/2);
      const passage=Array.from({length:35},(_,i)=>p.P(.4,i/10));
      const old=geom;let finite=true;
      try{
        geom=[];
        for(const c of covers50)cover50(c,0,roads.find(r=>r.id===207693514),2);
        edge50(d=>p.P(2,d),d=>p.P(4,d),2.4,1,2,true);
        finite=geom.length>0&&geom.every(Number.isFinite)&&geom.length%18===0;
      }finally{geom=old}
      return {finite,rails:rails50.length,covers:covers50.length,
        unique:new Set(rails50.map(s=>JSON.stringify(mid(s)))).size,
        protected:rails50.every(s=>blocked(...mid(s))),
        clear:passage.every(v=>!blocked(...v)&&Number.isFinite(walkGround(...v)))};
    });
    console.log(JSON.stringify({upper50}));
    assert(upper50.finite&&upper50.rails>0&&upper50.unique===upper50.rails&&upper50.covers===3&&upper50.protected&&upper50.clear,JSON.stringify(upper50));
    const extension51=await page.evaluate(()=>{
      const {east,north,next}=fork51;
      let samples=0,hits=0,crossfall=0,overlap=0;
      for(const s of [east,north,next]){
        const at=(m,d)=>[s.a[0]+m*s.ux+d*s.nx,s.a[1]+m*s.uz+d*s.nz];
        for(let m=0;m<s.l;m+=.5){
          if(s===east&&m>=7&&m<s.l-7)crossfall=Math.max(crossfall,Math.abs(terrain(...at(m,2.2))-terrain(...at(m,-2.2))));
          for(const d of [-1,0,1]){
            samples++;
            const v=at(m,d);
            if(blocked(...v)||!Number.isFinite(walkGround(...v)))hits++;
          }
        }
      }
      for(const {a,b} of residentialRails22){
        const m=a.map((x,i)=>(x+b[i])/2);
        if(rails50.some(([p,q])=>segmentDist(...m,p,q)<.8))overlap++;
      }
      const arms=roadChunks.flatMap(c=>c.segments).filter(s=>s.forkArm51);
      const reach=arms.reduce((l,s)=>l+s.l,0);
      const guard=rails50.filter(([a])=>a[0]>east.a[0]+4).reduce((l,[a,b])=>l+Math.hypot(a[0]-b[0],a[1]-b[1]),0);
      return {samples,hits,crossfall,overlap,reach,guard,arms:arms.length};
    });
    console.log(JSON.stringify({extension51}));
    assert(extension51.hits===0&&extension51.overlap===0&&extension51.crossfall<.13&&extension51.reach>142&&extension51.reach<144&&extension51.guard>68,JSON.stringify(extension51));
    const outer52=await page.evaluate(()=>{
      const parts=roadChunks.flatMap(c=>c.segments).filter(s=>s.outer52).sort((a,b)=>a.offset-b.offset);
      let length=0,hits=0,gap=0,checks=0,maxTilt=0;
      for(const s of parts){
        gap=Math.max(gap,Math.abs(s.offset-length));
        length+=s.l;
        for(let m=0;m<s.l;m+=.5){
          const at=d=>[s.a[0]+m*s.ux+d*s.nx,s.a[1]+m*s.uz+d*s.nz];
          checks++;
          if(blocked(...at(0))||!Number.isFinite(walkGround(...at(0))))hits++;
          maxTilt=Math.max(maxTilt,Math.abs(terrain(...at(2.2))-terrain(...at(-2.2))));
        }
      }
      return {length,hits,checks,gap,maxTilt,edges:new Set(parts.map(s=>s.outer52)).size,
        valid:parts.every(s=>s.r.id===207693274&&s.outer52<=31&&!s.forkArm51&&upperRoad48(s))};
    });
    console.log(JSON.stringify({outer52}));
    assert(outer52.valid&&outer52.edges===31&&outer52.length>849&&outer52.length<853&&outer52.hits===0&&outer52.gap<1e-5&&outer52.maxTilt<.26,JSON.stringify(outer52));
    const links53=await page.evaluate(()=>{
      const west=roads.find(r=>r.id===207693645);
      if(!cutCell34(...west.points[0]))throw Error("West approach missing from terrain grid");
      const segs=roadChunks.flatMap(c=>c.segments).filter(s=>s.link53);
      let samples=0,hits=0,length=0,finite=true;
      const ids=new Set(),old=geom;
      try{for(const s of segs){
        ids.add(s.r.id);length+=s.l;
        if(s.outer52||s.forkArm51||s.r.bridge||!upperRoad48(s))throw Error('link scope '+s.r.id);
        geom=[];roadDetail(s,1);
        finite=finite&&geom.length>0&&geom.every(Number.isFinite)&&geom.length%18===0;
        for(let m=0;m<s.l;m+=.5){
          const x=s.a[0]+s.ux*m,z=s.a[1]+s.uz*m;
          samples++;if(blocked(x,z)||!Number.isFinite(walkGround(x,z)))hits++;
        }
      }}finally{geom=old}
      return {ids:[...ids].sort((a,b)=>a-b),length,samples,hits,finite};
    });
    console.log(JSON.stringify({links53}));
    assert.deepEqual(links53.ids,[207693274,207693370,207693430,207693604,207693645,1008985823]);
    assert(links53.finite&&links53.length>1600&&links53.length<1750&&links53.hits===0,JSON.stringify(links53));
    const bends55=await page.evaluate(()=>{
      const bends=[...junctionIndex.values()].filter(j=>outerBend55(j)&&j.pieces?.length);
      let error=0,finite=true,old=geom;
      try{for(const j of bends){
        for(const detail of [0,1]){
          geom=[];jointMesh(j,detail);
          finite=finite&&geom.length>0&&geom.every(Number.isFinite);
          for(let i=0;i<geom.length;i+=6){
            const x=geom[i],z=geom[i+2],d=Math.hypot(x-j.p[0],z-j.p[1]);
            error=Math.max(error,Math.abs(geom[i+1]-roadHeight(j.r,x,z,d)));
          }
        }
      }}finally{geom=old}
      return {count:bends.length,error,finite};
    });
    console.log(JSON.stringify({bends55}));
    assert(bends55.count>0&&bends55.finite&&bends55.error<1e-5);
    const joins56=await page.evaluate(()=>{
      const joins=[...junctionIndex.values()].filter(j=>j.mix56);
      let error=0,arms=0,finite=true;
      for(const j of joins){
        const expect=outerAsphalt55(...j.p,0,j.mix56);
        const parts=roadChunks.flatMap(c=>c.segments.filter(s=>s.junctions56?.includes(j)));
        if(parts.length<3)throw Error('missing junction arms');
        for(const s of parts){
          arms++;
          const col=upperSurface48(s,j.p,roadColor(s.r),[0,0,0]);
          error=Math.max(error,...col.map((v,i)=>Math.abs(v-expect[i])));
          finite=finite&&col.every(Number.isFinite);
        }
      }
      return {count:joins.length,arms,error,finite};
    });
    console.log(JSON.stringify({joins56}));
    assert(joins56.count>0&&joins56.error<1e-6&&joins56.finite);
    const seam49=await page.evaluate(()=>{
      const old=geom;let count=0,finite=true,ground=true;
      try{for(const w of landingSeams49){
        geom=[];roadDrape(w.poly,rgb('606362'),v=>landingSeamHeight49(w,...v));count+=geom.length/6;finite=finite&&geom.every(Number.isFinite);
        const p=w.poly.reduce((p,v)=>[p[0]+v[0]/3,p[1]+v[1]/3],[0,0]);ground=ground&&Math.abs(walkGround(...p)-landingSeamHeight49(w,...p))<.05;
      }}finally{geom=old}
      return {seams:landingSeams49.length,count,finite,ground};
    });
    console.log(JSON.stringify({seam49}));
    assert(seam49.seams===1&&seam49.count>0&&seam49.finite&&seam49.ground,JSON.stringify(seam49));
    assert.deepEqual(errors,[]);
    console.log('Chromium smoke passed; software-rendered WebGL, not physical iPhone FPS.');
  } finally {if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

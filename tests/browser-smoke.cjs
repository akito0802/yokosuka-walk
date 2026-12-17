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
    browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:852,height:393},deviceScaleFactor:1,hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const origin='http://127.0.0.1:'+server.address().port;
    await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof frameNo!=='undefined'&&frameNo>12,{},{timeout:30000});
    assert.match(await page.title(),/v0\.5\.18/);
    await page.locator('#quality').selectOption('low');
    await page.locator('#start').click();
    assert(await page.locator('#panel').isHidden());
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
    await page.locator('#utilityScenery').check();
    assert((await page.locator('#utilityInfo').textContent()).includes('表示中'));
    const utility=await page.evaluate(()=>({on:utilitySceneryOn,audit:utilityAudit}));
    assert(utility.on&&utility.audit.illustrativePoles>0);
    console.log(JSON.stringify({utility}));
    await page.locator('#utilityScenery').uncheck();
    await page.locator('#closeMap').click();
    await page.screenshot({path:'browser-smoke-real.png'});
    assert.deepEqual(errors,[]);
    console.log('Chromium smoke passed; software-rendered WebGL, not physical iPhone FPS.');
  } finally {if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

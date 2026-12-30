import {test,expect} from '@playwright/test';
test('compare two exported render reports locally',async({page})=>{
 await page.route('**/*',route=>new URL(route.request().url()).origin==='http://127.0.0.1:4173'?route.continue():route.abort());
 await page.goto('/tools/3d-benchmark/compare.html');
 const file=(fps,count=64)=>({name:'report.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'yokosuka-render-benchmark',version:1,count,mode:'individual',resolution:[640,320],results:[{engine:'Three.js',status:'ok',frames:90,fps,meanMs:1000/fps,p95Ms:50},{engine:'Babylon.js',status:'unavailable'}]}))});
 await page.locator('#before').setInputFiles(file(20));await page.locator('#after').setInputFiles(file(30));await page.locator('#compare').click();
 await expect(page.locator('#result')).toContainText('50.0%');await expect(page.locator('#result')).toContainText('Babylon.js: 比較不可');
 await page.locator('#after').setInputFiles(file(30,144));await page.locator('#compare').click();await expect(page.locator('#result')).toContainText('建物数が異なる');
});

test('comparison export is available only after a valid comparison',async({page})=>{await page.goto('/tools/3d-benchmark/compare.html');const f=fps=>({name:'report.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'yokosuka-render-benchmark',version:1,count:64,mode:'individual',resolution:[640,320],results:[{engine:'Three.js',status:'ok',frames:90,fps,meanMs:1000/fps,p95Ms:50},{engine:'Babylon.js',status:'unavailable'}]}))});await expect(page.locator('#exportComparison')).toBeDisabled();await page.locator('#before').setInputFiles(f(20));await page.locator('#after').setInputFiles(f(30));await page.locator('#compare').click();await expect(page.locator('#exportComparison')).toBeEnabled();const pending=page.waitForEvent('download');await page.locator('#exportComparison').click();const d=await pending;expect(d.suggestedFilename()).toBe('yokosuka-render-comparison.json');await page.locator('#after').setInputFiles([]);await expect(page.locator('#exportComparison')).toBeDisabled();});

const engines=['Three.js','Babylon.js'];
export function validateReport(report){
 if(!report||report.format!=='yokosuka-render-benchmark'||report.version!==1||![64,144,256].includes(report.count)||!['individual','instanced'].includes(report.mode)||!Array.isArray(report.resolution)||report.resolution.length!==2||report.resolution[0]!==640||report.resolution[1]!==320||!Array.isArray(report.results)||report.results.length!==2)throw Error('対応する計測レポートではありません');
 const seen=new Set();
 for(const r of report.results){if(!r||!engines.includes(r.engine)||seen.has(r.engine)||!['ok','unavailable'].includes(r.status))throw Error('計測項目が不正');seen.add(r.engine);if(r.status==='ok'&&(!Number.isInteger(r.frames)||r.frames<1||r.frames>90||![r.meanMs,r.fps,r.p95Ms].every(x=>Number.isFinite(x)&&x>0)))throw Error('計測値が不正');}
 return report;
}
export function compareReports(a,b){validateReport(a);validateReport(b);if(a.count!==b.count)throw Error('建物数が異なるため比較できません');return engines.map(engine=>{const x=a.results.find(r=>r.engine===engine),y=b.results.find(r=>r.engine===engine);return x.status==='ok'&&y.status==='ok'?{engine,before:x.fps,after:y.fps,fpsChange:(y.fps/x.fps-1)*100,p95Before:x.p95Ms,p95After:y.p95Ms}:{engine,unavailable:true};});}

export function comparisonReport(a,b){const results=compareReports(a,b);return {format:'yokosuka-render-comparison',version:1,count:a.count,resolution:[...a.resolution],beforeMode:a.mode,afterMode:b.mode,results:results.map(r=>{if(r.unavailable)return {engine:r.engine,status:'unavailable'};const x=a.results.find(v=>v.engine===r.engine),y=b.results.find(v=>v.engine===r.engine);const p95Change=(y.p95Ms/x.p95Ms-1)*100;if(!Number.isFinite(r.fpsChange)||!Number.isFinite(p95Change))throw Error('比較値が範囲外');return {...r,status:'ok',framesBefore:x.frames,framesAfter:y.frames,p95Change};}),note:'測定端末・温度・ブラウザの同一性は未確認。実地図の性能保証ではない。'};}

export function comparisonContext(report,context={}){const sameDevice=context.sameDevice===true,sameBrowser=context.sameBrowser===true,sameConditions=context.sameConditions===true;return {...report,context:{sameDevice,sameBrowser,sameConditions,assessment:sameDevice&&sameBrowser&&sameConditions?'self-reported-match':'unverified'},note:'測定条件は利用者の自己申告。端末性能・実地図性能の保証ではない。'};}

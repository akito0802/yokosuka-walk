// Run from the repository root: node tests/road-survey-24-regression.cjs
const fs=require('node:fs'), assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const script=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'));
new Function(script); // syntax only; no WebGL
function extract(name,next){const a=html.indexOf('function '+name+'('),b=html.indexOf('function '+next+'(',a+1);assert(a>=0&&b>a);return html.slice(a,b)}
function testRail(fn,missing){
 let surveyRails24=[],roadDividerAudit={},props=[],streetItems=[],extraEntrances=[],rails24=[[7,1,'white',[[0,9]]]],crossings24=[],roadIndex=new Map(),roadDividerIndex=new Map();
 let r={id:7};let along24=(id,m)=>m>=3&&m<=9&&(!missing||m!==4.5)?{x:m,z:0,s:{r}}:null;
 let hasSide=()=>true,flat24=q=>[q.x,q.z],roadContact=()=>false,blocked=()=>false,nearJunction=()=>false,sideAccessHeight=()=>null,yardBoundaryBlocked=()=>false,roadKey=()=>'',segmentDist=()=>100,urbanInsert23=()=>{},waterBounds=()=>[];
 eval(fn+'\nrailRuns24()');
 return {count:surveyRails24.length,first:surveyRails24[0]?.start,last:surveyRails24.at(-1)?.end,length:roadDividerAudit.survey24.length,valid:surveyRails24.every(p=>p.r===r)}
}
let fn=extract('railRuns24','railMesh24');
assert.deepEqual(testRail(fn,false),{count:2,first:true,last:true,length:6,valid:true});
assert.deepEqual(testRail(fn,true),{count:1,first:true,last:true,length:3,valid:true});
let crossing=new Function("let crossings24=[],ramps24=[],paint=0;let addRoadWork24=()=>paint++;"+extract('surveyCross24','linkCurb24')+";surveyCross24([1,1],[1,1]);surveyCross24([0,0],[NaN,1]);surveyCross24([0,0],[2,0],0);surveyCross24([0,0],[2,0],3);return {crossings:crossings24.length,ramps:ramps24.length,paint,finite:Number.isFinite(crossings24[0]?.ux)}")();
assert.deepEqual(crossing,{crossings:1,ramps:2,paint:1,finite:true});
console.log('PASS: syntax, partial rail, gap, invalid and valid crossing');

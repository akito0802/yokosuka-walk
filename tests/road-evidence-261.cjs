'use strict';
const vm=require('node:vm');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync('index.html','utf8');
for(const [,script] of src.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script);
const context=vm.createContext({});
vm.runInContext(src.slice(src.indexOf('const ikegamiViews261'),src.indexOf('function roadEdges251'))+
  src.slice(src.indexOf('function strokeRoadEdges261'),src.indexOf('function drawRoadReview25')),context);
assert.equal(vm.runInContext('ikegamiViews261.size',context),12);
for(const [id,edge,lat,lon] of vm.runInContext('[...ikegamiViews261].map(([k,v])=>[...k.split(":"),...v])',context)){
  assert.match(context.edgeEvidence261(id,edge,lat,lon),/幅・現況は未確認/);
  assert.match(context.edgeEvidence261(id,edge,lat+.0001,lon),/Street View未確認/);
  assert.match(context.edgeEvidence261(id+'0',edge,lat,lon),/Street View未確認/);
}
const ik4=[
 ['1335980729',1,35.2636210,139.6436384,'敷地側のフェンス'],
 ['328246896',7,35.2613388,139.6427013,'塀沿いの側溝'],
 ['328303611',0,35.2615241,139.6445897,'両側の側溝'],
 ['328323092',2,35.2641452,139.6434796,'傾斜のある舗装路']
];
for(const [id,edge,lat,lon,note] of ik4){
 assert(context.edgeEvidence261(id,edge,lat,lon).includes(note));
 assert(!context.edgeEvidence261(id,edge+1,lat,lon).includes(note));
}
assert(!context.edgeEvidence261('328323092',23,35.2647618,139.6457974).includes('画像で見えた範囲'));
const e1={id:1,edge:2,a:[1,4],b:[3,7]},e2={id:2,edge:0,a:[8,9],b:[12,14]};
const strokes=[],ctx={save(){},restore(){},beginPath(){},moveTo(...a){this.a=a},lineTo(...b){this.b=b},stroke(){strokes.push([this.a,this.b,this.strokeStyle,this.lineWidth])}};
context.strokeRoadEdges261(ctx,(x,z)=>[x*2,z*2],[e1,e2],'2','0');
assert.deepEqual(strokes,[[[2,8],[6,14],'#237d9b',2],[[16,18],[24,28],'#fff',5],[[16,18],[24,28],'#164777',3]]);
strokes.length=0;
context.strokeRoadEdges261(ctx,(x,z)=>[x,z],[e1],'1','');
assert.deepEqual(strokes,[[[1,4],[3,7],'#237d9b',2]]);
console.log('PASS: syntax, 12 dated records, shifted/mismatched IDs, exact edge endpoints, and selection styling');
const road={value:'alpha'};
const select={dataset:{},options:[],value:'',replaceChildren(o){this.options=[o];this.value=o.value},add(o){this.options.push(o)}};
context.$=id=>id==='roadEdge251'?select:road;
context.Option=function(text,value){this.text=text;this.value=value};
context.roadEdges251=()=>[{id:'alpha',edge:23,before:4.8,after:4},{id:'beta',edge:23,before:3,after:2.5}];
context.showRoadEdge251=()=>{};
vm.runInContext(src.slice(src.indexOf('function refreshRoadEdges251'),src.indexOf('function showRoadEdge251')),context);
context.refreshRoadEdges251();
select.value='23';
context.refreshRoadEdges251();
assert.equal(select.value,'23');
road.value='beta';
context.refreshRoadEdges251();
assert.equal(select.value,'');
console.log('PASS: keep selection on same road; reset on a different road even when segment IDs match');

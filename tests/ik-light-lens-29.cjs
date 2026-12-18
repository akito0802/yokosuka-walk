'use strict';
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=readFileSync('index.html','utf8'),c=vm.createContext({});
const emitted=[];
c.disc24=(P,...a)=>emitted.push(a);
vm.runInContext(s.slice(s.indexOf('function ikLightLens29('),s.indexOf('function lightMesh24(')),c);
const off=[],on=[];
for(let lamp=0;lamp<3;lamp++){
 for(const detail of [false,true])for(const lit of [false,true]){
  emitted.length=0;c.ikLightLens29(null,2,3,lamp,detail,lit);
  assert.equal(emitted.length,lit?(detail?2:1):(detail?3:2));
  assert(emitted.every((a,i)=>a[0]===2&&Math.abs(a[1]-3)<.05&&Number.isFinite(a[2])&&a[3]<(i?emitted[i-1][3]:.16)));
  if(detail)(lit?on:off).push(emitted[1][4]);
 }
}
assert.equal(new Set(on).size,3);assert.equal(new Set(off).size,3);assert(on.every((c,i)=>c!==off[i]));
console.log('PASS: lit/unlit colors, 3 lenses, and detail/low-detail geometry');

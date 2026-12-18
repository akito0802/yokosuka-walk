'use strict';
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=readFileSync('index.html','utf8'),c=vm.createContext({});
vm.runInContext(s.slice(s.indexOf('function aquaRailWires28('),s.indexOf('function railMesh24(')),c);
for(const l of [.05,.1,.46,2.55,5]){
 const count=[];
 for(let detail=0;detail<=2;detail++){
  const wires=[];c.aquaRailWires28(l,detail,(...a)=>wires.push(a));
  count.push(wires.length);
  for(const [a,h,b,i,w] of wires){assert(a>=0&&a<b&&b<=1&&w>0);assert(Math.min(h,i)-w/2>=.24&&Math.max(h,i)+w/2<=.8)}
  if(detail)assert(wires.some(e=>e[3]>e[1])&&wires.some(e=>e[3]<e[1]));
 }
 assert.equal(count[0],0);assert(count[1]>0&&count[2]>=count[1]&&count[2]<150);
}
console.log('PASS: rail mesh LOD, two directions and clipping within each panel');

'use strict';
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=readFileSync('index.html','utf8'),c=vm.createContext({});
vm.runInContext(s.slice(s.indexOf('function schoolRedSurface30('),s.indexOf('function roadInk24(')),c);
for(const [from,to,left,right] of [[325,343,.1,2.99],[351,369,-2.99,-.1]]){
 for(const detail of [0,1,2]){
  const emitted=[];c.schoolRedSurface30((...a)=>emitted.push(a),from,to,left,right,detail);
  assert.equal(emitted.length,detail?3:1);
  assert.equal(emitted[0][2],left);assert.equal(emitted.at(-1)[3],right);
  for(const [i,[a,b,l,r]] of emitted.entries()){assert.equal(a,from);assert.equal(b,to);assert(l<r);if(i)assert.equal(l,emitted[i-1][3]);}
  assert.equal(new Set(emitted.map(r=>r[4])).size,detail?3:1);
 }
}
console.log('PASS: road paint stays within both original spans; colors and quality tiers');

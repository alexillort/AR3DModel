const THREE = require('three');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
(async () => {
const {matches,positionModel} = await import('../placement.js');
const eye={x:1,y:1.6,z:3};
const group = new THREE.Group();
const mesh = new THREE.Mesh(new THREE.BoxGeometry(2,4,6));
mesh.position.set(4,-2,1);
group.add(mesh);
const bounds = new THREE.Box3().setFromObject(mesh);
let checked=0;
for(const [mode,normal,y] of [['floor',[0,1,0],0],['wall',[1,0,0],1],['ceiling',[0,-1,0],3]]) {
  const matrix = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...normal))).setPosition(1,y,0).elements;
  for (const m of ['floor','wall','ceiling']) assert.equal(matches(m,matrix,eye.y),mode===m);
  for(const height of [-1,0,1.23]) for(const scale of [0.25,1,2]) {
    positionModel(group,bounds,mode,matrix,eye,height,scale);
    const b = new THREE.Box3().setFromObject(group);
    const actual = mode==='wall'? (b.min.y+b.max.y)/2 : mode==='floor'? b.min.y : b.max.y;
    assert.ok(Math.abs(actual-y-height)<1e-6);
    if(mode==='wall') assert.ok(Math.abs(b.min.x-1)<1e-6);
    checked++;
  }
}
console.log(checked,'placement checks passed');
const buttons = ['floor','wall','ceiling'].map(surface => ({
  dataset:{surface}, setAttribute(key,value){this[key]=value;}
}));
const context = {TextEncoder,TextDecoder,Uint8Array,DataView,Map,Blob,URL,document:{querySelectorAll:()=>buttons,getElementById:()=>({addEventListener(){}, classList:{toggle(){}}})},navigator:{userAgent:''},location:{hash:''}};
vm.runInNewContext(fs.readFileSync(require.resolve('../app.js'),'utf8'),context);
for (const button of buttons) {
  button.onclick();
  assert.equal(vm.runInNewContext('surface',context),button.dataset.surface);
  assert.deepEqual(buttons.filter(b=>b['aria-pressed']),[button]);
}
console.log('Surface selector passed');
const animations = [{name:'Test',channels:[{sampler:0,target:{node:0,path:'translation'}}],samplers:[{input:0,output:1}]}];
const data=new Float32Array([0,1,0,0,0,0,2,0]);
const glb=context.packGLB({asset:{version:'2.0'},nodes:[{}],animations,buffers:[{uri:'test.bin'}],bufferViews:[{buffer:0,byteLength:8},{buffer:0,byteOffset:8,byteLength:24}],accessors:[{bufferView:0,type:'SCALAR',componentType:5126,count:2},{bufferView:1,type:'VEC3',componentType:5126,count:2}]},new Map([['test.bin',new Uint8Array(data.buffer)]]));
const bytes=await context.normalizeGlb(glb);
const len=new DataView(bytes.buffer).getUint32(12,true);
assert.deepEqual(JSON.parse(new TextDecoder().decode(bytes.slice(20,20+len))).animations,animations);
const frames=new Float32Array(bytes.buffer,28+len);
const mixer=new THREE.AnimationMixer(mesh);
mixer.clipAction(new THREE.AnimationClip('Test',1,[new THREE.VectorKeyframeTrack('.position',frames.slice(0,2),frames.slice(2))])).play();
mixer.update(.5);
assert.equal(mesh.position.y,1);
console.log('GLB animation data and playback passed');
})();

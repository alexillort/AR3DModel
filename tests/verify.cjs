const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const elements = {};
let model;
function element() {
  return {
    classList: {toggle(){}, add(){}, remove(){}},
    addEventListener(name, handler){this[name] = handler;},
    setAttribute(name, value){this[name] = value;},
    replaceChildren(...children){this.children = children;},
    append(){}, play(){this.paused = false;}, pause(){this.paused = true;},
    isConnected: true
  };
}
const context = {
  navigator:{userAgent:''}, location:{hash:''},
  Option: function(name){this.name = name;},
  document:{
    getElementById(id){return elements[id] ??= element();},
    createElement(){return model = element();}
  }
};
vm.runInNewContext(fs.readFileSync(require.resolve('../app.js'),'utf8'),context);
context.showModel('test.glb');
assert.equal(model['ar-placement'],'floor');
model.availableAnimations = ['Walk','Run'];
model.load();
assert.equal(model.paused,false);
elements.play.onclick();
assert.equal(model.paused,true);
elements.clip.selectedIndex = 1;
elements.clip.onchange();
assert.equal(model.animationName,'Run');
assert.equal(model.paused,false);
context.clean();
assert.equal(elements.play.onclick,null);
console.log('Floor placement and animation controls passed');

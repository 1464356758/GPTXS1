// Exercise the compiled UI state without a network or DOM dependency.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(process.argv[2]||'out/demo/index.html','utf8');
const items={},listeners={},store={};
const document={
 getElementById(k){return items[k]??={innerHTML:'',dataset:{},value:'',checked:false}},
 addEventListener(k,f){listeners[k]=f},
 querySelector(s){return s==='.strip'?{querySelector(){return {offsetLeft:0}},clientWidth:390}:null}
};
const ctx=vm.createContext({document,console,clearInterval,localStorage:{setItem(k,v){store[k]=v},getItem(k){return store[k]}}});
const ui=html.split('<script>')[1].split('</script>')[0];
vm.runInContext(ui,ctx);
const run=s=>vm.runInContext(s,ctx);
const click=(act)=>listeners.click({target:{closest:()=>({dataset:{act}})}});
assert(items.app.innerHTML.includes("S001"));
for(let i=0;i<6;i++){click('page'+i);assert(items.app.innerHTML.length>200)}
click('page2');click('role12');assert(items.app.innerHTML.includes('只改一件事'));
click('page0');click('filterderive');assert.equal(run('Q[idx].id'),'S084');
click('scene9');click('next');assert.equal(run('Q[idx].id'),'S074');
run("$('note').value='改手势';$('flag').checked=true");
listeners.input({target:{id:'flag'}});click('page4');assert(items.app.innerHTML.includes('改手势'));
click('S074');run('seek(591)');assert.equal(run('Q[idx].id'),'S108');
run("draw();seek(600)");assert.equal(run('Q[idx].id'),'S001');
run("for(let n=0;n<Q.length;n++){go(n); if(!$('app').innerHTML.includes(Q[n].id)) throw Error(n)}");
console.log('OK: pages, roles, notes, seek and 108 shots.');

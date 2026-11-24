const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'site-ui.js'),'utf8');
const profile=source.slice(0,source.indexOf('\n})();')+6);
for(const item of [
 {cores:8,memory:8,lite:false}, {cores:4,memory:8,lite:true}, {cores:8,memory:2,lite:true},
 {cores:8,memory:8,save:true,lite:true}, {cores:8,memory:8,reduced:true,lite:true},
 {cores:8,memory:8,coarse:true,lite:true}, {lite:true},
 {cores:8,memory:8,preference:'light',lite:true}, {cores:2,memory:2,preference:'full',lite:false}
]){
 const context={navigator:{hardwareConcurrency:item.cores,deviceMemory:item.memory,connection:{saveData:!!item.save}},localStorage:{getItem:()=>item.preference},matchMedia:q=>({matches:q.includes('coarse')?!!item.coarse:!!item.reduced}),document:{documentElement:{dataset:{}}},window:{}};
 vm.runInNewContext(profile,context);assert.equal(context.window.SwistakPerformance.lite,item.lite);
}
assert(fs.readFileSync(path.join(root,'style.css'),'utf8').includes('onest.woff2'));
assert(fs.statSync(path.join(root,'assets/fonts/onest.woff2')).size<100000);
console.log('PASS: 9 profili urządzeń i mały font WOFF2.');

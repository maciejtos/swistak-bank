const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),data=JSON.parse(fs.readFileSync(path.join(root,'assets/offers.json'),'utf8'));
assert(data.products.length>0&&data.products.length<=24);assert(data.special.length<=12);
const source=fs.readFileSync(path.join(root,'app.js'),'utf8'),renderer=source.slice(source.indexOf('async function renderOffers'),source.indexOf('function arrangeWorkspace'));
for(const product of data.products){
 assert(['deposits','savings','loan','card','credit','market','currency'].includes(product.kind));
 for(const key of ['label','title','description','href','cta','image'])assert.equal(typeof product[key],'string');
 assert(/^[a-z0-9-]+\.html(?:[?#][^\s<>]*)?$/.test(product.href));
 assert(/^assets\/products\/[a-z0-9-]+\.svg$/.test(product.image));
 assert(fs.existsSync(path.join(root,product.href.split(/[?#]/)[0])));assert(fs.existsSync(path.join(root,product.image)));
 assert(!renderer.includes(product.title),'Treść oferty powinna być w JSON');
}
for(const special of data.special)for(const key of ['title','description','value','note','rejection'])assert.equal(typeof special[key],'string');
console.log('PASS: katalog ofert poza HTML, kompletne dane i poprawne odnośniki.');

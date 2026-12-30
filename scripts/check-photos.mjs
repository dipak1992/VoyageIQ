import {readdirSync,readFileSync,existsSync} from "node:fs";
import assert from "node:assert/strict";
const art=readdirSync("public/art");
assert.ok(art.length);
for(const file of art){
  assert.match(file,/^[a-z-]+\.svg$/);
  const svg=readFileSync("public/art/"+file,"utf8");
  assert.match(svg,/^<svg /);
  assert.doesNotMatch(svg,/<(?:script|image|foreignObject)|href\s*=|\son\w+=/i);
}
for(const path of readdirSync("src",{recursive:true})){
  if(path.startsWith("generated/")||!path.match(/\.(tsx?|js|css|json)$/))continue;
  const source=readFileSync("src/"+path,"utf8");
  assert.doesNotMatch(source,/images\.unsplash\.com|api\.unsplash\.com|founders.*?\.jpg/i,path);
  for(const [url] of source.matchAll(/\/art\/[a-z-]+\.svg/g))assert.ok(existsSync("public"+url),path);
}
console.log("Verified",art.length,"original illustrations and local references");

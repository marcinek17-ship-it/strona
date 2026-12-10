// Build only the public static portal for Cloudflare Pages.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = __dirname;
const out = path.join(root, "dist");
const pages = ["index.html", "kontakt.html", "o-stronie.html", "polityka-prywatnosci.html", "regulamin.html"];
const ignored = /^(?:node_modules|README(?:\..*)?|AGENTS\.md|package(?:-lock)?\.json|capacitor\.config\..*|test-levels\.cjs)$/i;
const blocked = /\.(?:bat|cmd|ps1|sh|apk|aab|jks|keystore|zip|pem|key)$/i;
function allowed(name) { return !name.startsWith(".") && !ignored.test(name) && !blocked.test(name); }
for (const page of pages) if (!fs.statSync(path.join(root,page)).isFile()) throw new Error("Missing page: " + page);
for (const name of ["assets","games"]) if (!fs.statSync(path.join(root,name)).isDirectory()) throw new Error("Missing directory: " + name);
for (const game of fs.readdirSync(path.join(root,"games"),{withFileTypes:true})) {
  if (!game.isDirectory() || !allowed(game.name)) continue;
  for (const entry of ["index.html","game/index.html"]) if (!fs.existsSync(path.join(root,"games",game.name,entry))) throw new Error("Missing game entry: "+game.name+"/"+entry);
}
fs.rmSync(out,{recursive:true,force:true});
fs.mkdirSync(out,{recursive:true});
let count = 0;
function copy(src,dst) {
  const stat=fs.lstatSync(src);
  if (stat.isSymbolicLink()) throw new Error("Unexpected symlink: "+src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst,{recursive:true});
    for (const name of fs.readdirSync(src)) if (allowed(name)) copy(path.join(src,name),path.join(dst,name));
  } else if (stat.isFile()) { fs.copyFileSync(src,dst); count++; }
}
for (const name of [...pages,"assets","games"]) copy(path.join(root,name),path.join(out,name));
// Temporary technical preview: do not index until the launch checklist is complete.
fs.writeFileSync(path.join(out,"_headers"),"/*\n  X-Robots-Tag: noindex, nofollow\n");
console.log("Pages build ready: "+count+" files in dist (plus preview headers).");

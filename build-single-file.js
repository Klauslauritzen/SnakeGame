// Bundles the whole game into one file, snake-game.html, which can be shared with others.
// Run: node build-single-file.js
// The file contains the page, the styles and all the code, and it does not need any other files.
const fs = require("fs");
const path = require("path");

const dir = __dirname;
const read = file => fs.readFileSync(path.join(dir, file), "utf8");

let html = read("index.html");

// the stylesheets are inlined into the page
// (?v=... after the file name is only for the browser cache and is removed here)
html = html.replace(/<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">/g, (match, file) => `<style>\n${read(file)}\n</style>`);

// and every script is inlined in the same order the page loads them
let scripts = 0;
html = html.replace(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g, (match, file) => {
  const code = read(file);
  if (code.toLowerCase().includes("</script")) {
    throw new Error(`${file} contains "</script", which would break the bundled file`);
  }
  scripts += 1;
  return `<script>\n${code}\n</script>`;
});

// nothing may still point to other files (links to other websites are fine)
const leftovers = html.match(/(?:src|href)="(?!#|data:|https?:)[^"]*"/g);
if (leftovers) throw new Error("Still pointing to other files: " + leftovers.join(", "));

const output = path.join(dir, "snake-game.html");
fs.writeFileSync(output, html);
console.log(`Done: ${output}`);
console.log(`${scripts} scripts and the stylesheets are bundled. Size: ${(Buffer.byteLength(html) / 1024).toFixed(0)} kB`);

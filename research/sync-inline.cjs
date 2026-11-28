// Development maintenance, not a runtime build. Published HTML is self-contained.
const fs=require('node:fs');
let html=fs.readFileSync('index.html','utf8');
html=html.replace(/<script id="physics-core">[\s\S]*?<\/script>/,
  ()=>'<script id="physics-core">'+fs.readFileSync('research/core.js','utf8')+'</script>');
html=html.replace(/\/\/ BEGIN PHYSICS UI[\s\S]*?\/\/ END PHYSICS UI/,
  ()=>'// BEGIN PHYSICS UI\n'+fs.readFileSync('research/ui.js','utf8')+'\n// END PHYSICS UI');
html=html.replace('Удары вокруг стойки, касания сетки и ветер пока исключены.',
  'В розыгрыше учтён обход стоек. Касания сетки и ветер пока исключены.');
fs.writeFileSync('index.html',html);

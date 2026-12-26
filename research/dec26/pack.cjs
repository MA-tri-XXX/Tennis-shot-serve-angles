const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const html=read('lab.html').replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>\n'+read(src)+'\n</script>');
process.stdout.write(html);

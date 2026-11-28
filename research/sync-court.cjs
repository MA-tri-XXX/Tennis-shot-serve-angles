// Maintenance only: keep normative markings in one place. The served HTML needs no build.
const fs=require('node:fs'),P=require('./core.js');
let h=fs.readFileSync('index.html','utf8');const scale=15,cx=142.275,ny=248.275;
const n=x=>String(Number(x.toFixed(6)));
const markings=P.courtMarkings().map(r=>`<rect data-marking="${r.id}" x="${n(cx+r.x*scale)}" y="${n(ny+r.y*scale)}" width="${n(r.width*scale)}" height="${n(r.height*scale)}" fill="#fff"/>`).join('\n');
const background='<rect x="60" y="70" width="164.55" height="356.55" fill="#1f75b3"/>';
const start=h.indexOf('<rect x="60" y="70"'),end=h.indexOf('<g id="net"',start);
if(start<0||end<0)throw Error('Court block missing');
h=h.slice(0,start)+background+'\n'+markings+'\n'+h.slice(end);
h=h.replace(/<rect x="51" y="240.275"[^>]+\/>\n?/,'').replace(/<rect x="229" y="240.275"[^>]+\/>\n?/,'');
const posts=[[-P.C.netPost,P.C.postRadius],[P.C.netPost,P.C.postRadius],[-P.C.support,P.C.stickRadius],[P.C.support,P.C.stickRadius]];
const shapes=posts.map(([x,r])=>`<rect data-support-x="${n(x)}" x="${n(cx+(x-r)*scale)}" y="${n(ny-1.5)}" width="${n(r*2*scale)}" height="3"/>`).join('');
h=h.replace(/<g id="singlesSticks"[\s\S]*?<\/g>/,'<g id="singlesSticks" fill="#2c2c2a">'+shapes+'</g>');
fs.writeFileSync('index.html',h);

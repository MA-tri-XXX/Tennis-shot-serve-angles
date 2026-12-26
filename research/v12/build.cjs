const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const original=read('../../index.html');
function take(start,end){
  const i=original.indexOf(start),j=original.indexOf(end,i+start.length);
  if(i<0||j<0)throw Error(start);
  return original.slice(i,j);
}
function swap(source,a,b){
  if(!source.includes(a))throw Error('Missing anchor '+a);
  return source.replace(a,()=>b);
}
function build(){
  let court=take('<svg role','</svg>');
  court=swap(court,'id="court"','id="court" tabindex="0"');
  court=swap(court,'<g id="landingDots"','<g id="receivingLayer"><g id="landingDots"');
  court+='</g><g id="tactical"></g></svg>';
  let controller=take('var svg=document.getElementById','// Fit the unchanged');
  controller=swap(controller,"physicalUpdate();};\n  }","if(physicalEnabled())physicalUpdate();};\n  }");
  controller=swap(controller,'function physicalUpdate(){','function physicalUpdate(){showCoords();');
  controller=swap(controller,'function update(){','function update(){\nshowCoords();');
  controller=swap(controller,"player.setAttribute('transform','translate('+plX+','+plY+')');",
    "player.setAttribute('transform','translate('+plX+','+plY+')');showCoords((plX-centerX)/15);");
  controller=swap(controller,'function distance(s){','if(pos&&pos.x!==null)showCoords(pos.x,pos.y);function distance(s){');
  controller+=take('var dragging=false;', "setMode('rally');\n})();");
  controller=swap(controller,'dragging=true;','if(attacking())return;dragging=true;');
  controller=swap(controller,'if(!dragging)return','if(attacking()||!dragging)return');
  const script=s=>'<script>\n'+s+'\n</script>';
  const scripts='<script id="physics-core">'+read('../core.js')+'</script>\n'+
    '<script id="tactics-core">'+[read('../dec26/motion.js'),read('flight.js'),read('strategy.js'),read('pipeline.js')].join('\n')+'</script>\n'+script('(function(){\n'+controller+read('screen.js')+'\n})();');
  let html=read('shell.html');
  for(const [key,value] of Object.entries({COURT:court,LEGEND:take('<div class="legend">','<div class="model-status"'),
      PROFILES:take('<details><summary>','</details>')+'</details>',SCRIPTS:scripts}))
    html=swap(html,'<!--'+key+'-->',value);
  return html;
}
module.exports=build;
if(require.main===module)process.stdout.write(build());

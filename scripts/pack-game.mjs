import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs';
import {extname} from 'node:path';

const types={'.woff':'font/woff','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'};
const data=path=>'data:'+types[extname(path)]+';base64,'+read('dist'+path).toString('base64');
let html=read('dist/index.html','utf8');
html=html.replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/,(_,path)=>{
  const css=read('dist'+path,'utf8').replace(/url\((\/[^)]+)\)/g,(_,file)=>'url('+data(file)+')');
  return '<style>'+css+'</style>';
});
html=html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,(_,path)=>{
 const js=read('dist'+path,'utf8').replace(/\/(staff|walnut|terrazzo)\.webp/g,data).replace(/<\/script/gi,'<\\/script');
 return '<script type="module">'+js+'</script>';
});
const licenses=['three','@fontsource/anton','@fontsource/barlow'].map(pkg=>pkg+'\n'+read('node_modules/'+pkg+'/LICENSE','utf8')).join('\n');
mkdirSync('kongsi',{recursive:true});
writeFileSync('kongsi/Misi-Lindungi-Pekerja.html',html+'\n<!--\n'+licenses+'\n-->\n');

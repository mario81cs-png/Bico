'use strict';
// Accept only the single-scan, 8-bit baseline JPEG pictures produced by the
// diary canvas. Rebuild the JPEG without APP segments or comments (EXIF/XMP/GPS).
const MAX=410*1024;
function bad(){throw Object.assign(new Error('No se pudo leer esa foto. Prueba con otra imagen JPG, PNG o WebP.'),{status:400});}
function jpeg(s){
 if(typeof s!=='string'||s.length>Math.ceil(MAX/3)*4||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))bad();
 const b=Buffer.from(s,'base64');
 if(b.length<18||b.length>MAX||b.readUInt16BE(0)!==0xffd8)bad();
 const chunks=[b.subarray(0,2)];let p=2,sof=false,scan=false;
 while(p<b.length){
  if(b[p++]!==255||p>=b.length)bad();
  while(b[p]===255)p++;
  const code=b[p++];
  if(p+2>b.length)bad();
  const length=b.readUInt16BE(p),end=p+length;
  if(length<2||end>b.length)bad();
  if(code===0xfe||(code>=0xe0&&code<=0xef)){p=end;continue;}
  if(code===0xc0){
   if(sof||length<8||b[p+2]!==8)bad();
   const h=b.readUInt16BE(p+3),w=b.readUInt16BE(p+5),c=b[p+7];
   if(!w||!h||w>1280||h>1280||w*h>1600000||![1,3].includes(c)||length!==8+3*c)bad();
   sof=c;
  }else if(code===0xda){
   const c=b[p+2];
   if(!sof||c!==sof||length!==6+2*c||b[end-3]!==0||b[end-2]!==63||b[end-1]!==0)bad();
   chunks.push(Buffer.from([255,code]),b.subarray(p,end));
   for(let q=end;q+1<b.length;q++){
    if(b[q]!==255)continue;
    const mark=b[++q];
    if(mark===0||(mark>=0xd0&&mark<=0xd7))continue;
    if(mark!==0xd9||q!==b.length-1||q===end+1)bad();
    chunks.push(b.subarray(end));scan=true;break;
   }
   break;
  }else if(![0xc4,0xdb,0xdd].includes(code))bad();
  chunks.push(Buffer.from([255,code]),b.subarray(p,end));p=end;
 }
 if(!scan)bad();
 return Buffer.concat(chunks);
}
module.exports={jpeg,MAX};

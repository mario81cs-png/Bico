'use strict';
// Run with sharp installed to regenerate the app artwork from the original mascot SVG.
const {readFileSync,writeFileSync}=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..','public');
const sharp=require(process.env.SHARP_PATH||'sharp');
const mascot=readFileSync(path.join(dir,'bico.svg'),'utf8');
const defs=mascot.slice(mascot.indexOf('<defs>'),mascot.indexOf('</defs>')+7);
const face=mascot.slice(mascot.indexOf('<path d="M128 137'),mascot.indexOf('<path d="M246 245'));
function art(mask){
 return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
 ${defs}
 <rect width="512" height="512" rx="${mask?0:106}" fill="#e0e9d8"/>
 <circle cx="256" cy="254" r="${mask?174:207}" fill="#f3eadc"/>
 <g stroke="#3f4842" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round" transform="translate(256 257) scale(${mask?1.13:1.55}) translate(-226 -150)">${face}</g>
 </svg>`;
}
async function main(){
 const normal=Buffer.from(art(false)),masked=Buffer.from(art(true));
 writeFileSync(path.join(dir,'bico-icon.svg'),normal);
 for(const size of [16,32,180,192,512])await sharp(normal).resize(size,size).png().toFile(path.join(dir,'bico-icon-'+size+'.png'));
 await sharp(masked).resize(512,512).png().toFile(path.join(dir,'bico-icon-maskable.png'));
 const icons=[16,32].map(s=>[s,readFileSync(path.join(dir,'bico-icon-'+s+'.png'))]);
 const header=Buffer.alloc(6+16*icons.length);header.writeUInt16LE(1,2);header.writeUInt16LE(icons.length,4);let off=header.length;
 icons.forEach(([s,png],i)=>{const a=6+16*i;header[a]=header[a+1]=s;header.writeUInt16LE(1,a+4);header.writeUInt16LE(32,a+6);header.writeUInt32LE(png.length,a+8);header.writeUInt32LE(off,a+12);off+=png.length;});
 writeFileSync(path.join(dir,'favicon.ico'),Buffer.concat([header,...icons.map(it=>it[1])]));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});

'use strict';
const {randomUUID}=require('node:crypto');
const MAX_PHOTOS=10;
const idPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const fail=(msg,status)=>{throw Object.assign(new Error(msg),{status});};
function album(entry,id){
 const photos=Array.isArray(entry?.photos)?entry.photos:entry?.cover?[{id,rev:entry.cover}]:[];
 const coverId=photos.some(p=>p.id===entry?.coverId)?entry.coverId:photos[0]?.id||null;
 return {photos,coverId};
}
function action(db,b,bytes){
 const id=typeof b.id==='string'&&idPattern.test(b.id)?b.id:'';
 const e=db.diario?.entries?.[id];
 if(!e)fail('Ese plan ya no está en el diario.',404);
 const a=album(e,id),photos=[...a.photos];let coverId=a.coverId,change=null;
 if(b.type==='add'){
  if(photos.length>=MAX_PHOTOS)fail('Ya hay diez fotos en este plan.',409);
  const photoId=randomUUID();photos.push({id:photoId,rev:photoId});coverId??=photoId;
  change={id:photoId,data:bytes};
 }else{
  const idx=photos.findIndex(p=>p.id===b.photoId);
  if(idx<0)fail('Esa foto ya no está en el plan.',404);
  if(b.type==='cover')coverId=b.photoId;
  else if(b.type==='remove'){
   photos.splice(idx,1);if(coverId===b.photoId)coverId=photos[0]?.id||null;
   if(b.photoId===id)delete e.cover;
   change={id:b.photoId,data:null};
  }else fail('Acción no válida.',400);
 }
 e.photos=photos;e.coverId=coverId;
 return {value:{id,photos,coverId},change};
}
module.exports={album,action,MAX_PHOTOS,idPattern};

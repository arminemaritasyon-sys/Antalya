"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

function optimizedImageUrl(src: string, width: number, quality: number) {
 const path = src.startsWith("https://www.antalyaescort.cloud")
  ? src.slice("https://www.antalyaescort.cloud".length)
  : src;
 if (!path.startsWith("/api/media/")) return src;
 return `/cdn-cgi/image/width=${width},quality=${quality},format=auto,fit=cover${path}`;
}

export default function ListingGallery({images,name,area,initials}:{images:string[];name:string;area:string;initials:string}){
 const [active,setActive]=useState(0);
 const touchStart=useRef<number|null>(null);
 const count=images.length;
 const onTouchEnd=(x:number)=>{if(touchStart.current===null)return;const delta=touchStart.current-x;if(Math.abs(delta)>45){if(delta>0)setActive(v=>(v+1)%count);else setActive(v=>(v-1+count)%count);}touchStart.current=null;};
 if(!count)return <div className="profile-cover"><div className="profile-avatar">{initials}</div></div>;
 const previous=()=>setActive(v=>(v-1+count)%count);
 const next=()=>setActive(v=>(v+1)%count);
 return <section className="listing-gallery" aria-label={name+" fotoğraf galerisi"}>
  <div className="gallery-stage" onTouchStart={e=>{touchStart.current=e.touches[0]?.clientX??null;}} onTouchEnd={e=>onTouchEnd(e.changedTouches[0]?.clientX??0)}>
   <Image src={optimizedImageUrl(images[active], 1200, 78)} alt={name+" Antalya "+area+" profil fotoğrafı "+(active+1)} width={1200} height={1500} sizes="100vw" priority quality={60} style={{width:"100%",height:"100%",objectFit:"cover"}} />
   {count>1&&<><button type="button" className="gallery-arrow gallery-prev" onClick={previous} aria-label="Önceki görsel"><ChevronLeft/></button><button type="button" className="gallery-arrow gallery-next" onClick={next} aria-label="Sonraki görsel"><ChevronRight/></button><span className="gallery-count">{active+1} / {count}</span></>}
  </div>
  {count>1&&<div className="gallery-thumbs">{images.map((src,i)=><button type="button" key={src+i} onClick={()=>setActive(i)} className={i===active?"active":""} aria-label={(i+1)+". görseli göster"} aria-current={i===active?"true":undefined}><Image src={optimizedImageUrl(src, 180, 55)} alt={name+" Antalya "+area+" fotoğrafı "+(i+1)} width={120} height={150} sizes="90px" quality={35} loading="lazy" style={{width:"100%",height:"100%",objectFit:"cover"}}/></button>)}</div>}
 </section>;
}

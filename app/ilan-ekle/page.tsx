"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ImagePlus, X } from "lucide-react";
import { TURKEY_CITIES } from "@/lib/locations";

export default function IlanEklePage(){
 const [files,setFiles]=useState<File[]>([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [done,setDone]=useState<{slug:string}|null>(null);
 function choose(e:React.ChangeEvent<HTMLInputElement>){
  const next=Array.from(e.target.files||[]).filter(f=>f.type.startsWith("image/")).slice(0,8);
  setFiles(next);e.target.value="";
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  const formElement=e.currentTarget;
  setBusy(true);setMessage("");setDone(null);
  try{
   const fields=formElement.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>("input[name],textarea[name],select[name]");
   const values:Record<string,string>={};
   fields.forEach(field=>{if(field.name&&field.type!=="file")values[field.name]=field.value;});
   const uploadForm=new FormData();
   files.forEach(file=>uploadForm.append("files",file));
   const uploadResponse=await fetch("/api/public-image-upload",{method:"POST",body:uploadForm});
   const uploadData=await uploadResponse.json() as {urls?:string[];error?:string};
   if(!uploadResponse.ok||!uploadData.urls)throw new Error(uploadData.error||"Fotoğraflar yüklenemedi.");
   const response=await fetch("/api/public-listings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...values,images:uploadData.urls})});
   const raw=await response.text();
   let data:{error?:string;slug?:string};
   try{data=JSON.parse(raw) as {error?:string;slug?:string};}
   catch{throw new Error("Sunucudan yanıt alınamadı (HTTP "+response.status+").");}
   if(!response.ok)throw new Error(data.error||"İlan kaydedilemedi.");
   if(!data.slug)throw new Error("İlan kaydedildi ancak bağlantısı alınamadı.");
   setDone({slug:data.slug});formElement.reset();setFiles([]);
  }catch(err){console.error("listing publish failed",err);setMessage(err instanceof Error?err.message:"İlan yayınlanamadı. Lütfen tekrar dene.");}
  finally{setBusy(false);}
 }
 const field:React.CSSProperties={width:"100%",minHeight:48,padding:"12px 13px",border:"1px solid #ded8dc",borderRadius:10,fontSize:16,background:"#fff",color:"#241b20"};
 const label:React.CSSProperties={display:"grid",gap:7,fontSize:13,fontWeight:700,color:"#40333a"};
 return <main style={{minHeight:"100vh",background:"#f7f4f5",padding:"18px 14px 40px",fontFamily:"Arial,sans-serif"}}>
  <div style={{maxWidth:620,margin:"0 auto"}}>
   <Link href="/" style={{display:"inline-flex",alignItems:"center",gap:7,color:"#8d1743",fontWeight:700,fontSize:14,marginBottom:18}}><ArrowLeft size={18}/> Ana sayfa</Link>
   <form onSubmit={submit} style={{background:"#fff",border:"1px solid #eee5e9",borderRadius:18,padding:"clamp(18px,4vw,28px)",display:"grid",gap:17,boxShadow:"0 12px 36px #31102010"}}>
    <div style={{paddingBottom:5,borderBottom:"1px solid #f0e8ec"}}><span style={{fontSize:11,fontWeight:800,letterSpacing:1.4,color:"#b27b27"}}>ANTALYA VİTRİN · 18+</span><h1 style={{margin:"6px 0 0",fontSize:28,color:"#8d1743"}}>İlanını oluştur</h1><p style={{margin:"7px 0 14px",fontSize:14,color:"#777",lineHeight:1.5}}>Profil bilgilerini eksiksiz gir, fotoğraflarını ekle ve ilanını yayınla.</p><div style={{display:"flex",gap:7,flexWrap:"wrap"}}>{["Profil bilgileri","Fotoğraflar","Yayın onayı"].map((s,i)=><span key={s} style={{fontSize:11,fontWeight:700,color:"#8d1743",background:"#fbf1f5",borderRadius:20,padding:"7px 10px"}}>{i+1}. {s}</span>)}</div></div>
    <label style={label}>İsim / İlan başlığı<input name="name" required maxLength={80} placeholder="İlan başlığı" style={field}/></label>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
     <label style={label}>Şehir<select name="city" defaultValue="Antalya" required style={field}>{TURKEY_CITIES.map(city=><option key={city} value={city}>{city}</option>)}</select></label>
     <label style={label}>İlçe / Bölge<input name="district" required maxLength={60} placeholder="Örn. Muratpaşa" style={field}/></label>
    </div>
    <label style={label}>Yaş<input name="age" required type="number" min="18" max="99" placeholder="18+" style={field}/></label>
    <label style={label}>Profil açıklaması<textarea name="description" required maxLength={2500} rows={5} placeholder="Kendini, tercih ettiğin iletişim şeklini ve profilinle ilgili doğru bilgileri anlat..." style={{...field,resize:"vertical",minHeight:130,lineHeight:1.5}}/><small style={{fontWeight:400,color:"#888"}}>Özgün ve doğru bilgiler kullan. Açıklama ilan detay sayfanda gösterilir.</small></label>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}><label style={label}>Boy (cm)<input name="height" required type="number" min="130" max="220" placeholder="166" style={field}/></label><label style={label}>Kilo (kg)<input name="weight" required type="number" min="35" max="200" placeholder="54" style={field}/></label></div>
    <label style={label}>Konum tercihi<select name="availability" style={field}><option>Ev · Otel · Rezidans</option><option>Ev</option><option>Otel</option><option>Rezidans</option></select></label>
    <label style={label}>İlan türü<select name="listingType" style={field}><option>Bireysel</option></select></label>
    <label style={label}>Telefon (isteğe bağlı)<input name="phone" type="tel" maxLength={25} placeholder="05..." style={field}/></label>
    <div style={{display:"grid",gap:9}}>
     <span style={{fontSize:13,fontWeight:700,color:"#40333a"}}>Profil fotoğrafları <span style={{color:"#8d1743"}}>(5–8 adet)</span></span>
     <label style={{minHeight:92,border:"1px dashed #c9aab8",borderRadius:12,display:"grid",placeItems:"center",gap:5,color:"#8d1743",cursor:"pointer",padding:12}}>
      <ImagePlus size={25}/><strong style={{fontSize:13}}>Fotoğraf seç</strong><small style={{color:"#888"}}>En az 5 fotoğraf seç · JPG, PNG veya WEBP</small>
      <input type="file" accept="image/*" multiple onChange={choose} style={{display:"none"}}/>
     </label>
     {files.length>0&&<><small style={{color:files.length>=5?"#167342":"#b00030"}}>{files.length}/8 fotoğraf seçildi {files.length<5?"· En az 5 fotoğraf gerekli": "· Tamam"}</small><div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>{files.map((f,i)=><div key={i} style={{position:"relative"}}><img src={URL.createObjectURL(f)} alt="" style={{width:"100%",height:100,objectFit:"cover",borderRadius:8}}/><button type="button" onClick={()=>setFiles(old=>old.filter((_,n)=>n!==i))} aria-label="Fotoğrafı kaldır" style={{position:"absolute",right:4,top:4,border:0,borderRadius:20,background:"#0009",color:"#fff",width:25,height:25}}><X size={15}/></button></div>)}</div></>}
    </div>
    <label style={{display:"flex",alignItems:"flex-start",gap:10,padding:"12px",border:"1px solid #eadde3",borderRadius:10,background:"#fffafb",fontSize:12,lineHeight:1.5,color:"#51444a"}}><input name="consent" type="checkbox" required style={{width:18,height:18,flex:"0 0 18px",accentColor:"#941943",marginTop:1}}/><span>18 yaşından büyük olduğumu; yüklediğim fotoğrafların bana ait olduğunu veya yayınlama iznine sahip olduğumu ve bilgilerimin doğru olduğunu onaylıyorum.</span></label>
    <button disabled={busy||files.length<5} type="submit" style={{minHeight:54,border:0,borderRadius:12,background:"#941943",color:"#fff",fontSize:16,fontWeight:800,opacity:busy||files.length<5 ? 0.55 : 1,boxShadow:"0 6px 16px #94194330"}}>{busy?"İlan yükleniyor...":"İlanı Yayınla"}</button>
    {message&&<p role="alert" style={{margin:0,color:"#b00030",fontSize:13}}>{message}</p>}
    
   </form>
   <p style={{textAlign:"center",fontSize:11,color:"#888",lineHeight:1.5}}>Yalnızca 18 yaş ve üzeri kişilere ait, paylaşım izni bulunan fotoğraflar eklenmelidir.</p>
  </div>
  {done&&<div role="dialog" aria-modal="true" aria-labelledby="publish-success-title" style={{position:"fixed",inset:0,zIndex:1000,background:"#160b11b8",display:"grid",placeItems:"center",padding:20}}><div style={{width:"100%",maxWidth:390,background:"#fff",borderRadius:20,padding:26,textAlign:"center",boxShadow:"0 20px 70px #0005"}}><div style={{width:62,height:62,borderRadius:50,background:"#e8f7ee",color:"#16834a",display:"grid",placeItems:"center",fontSize:32,fontWeight:900,margin:"0 auto 14px"}}>✓</div><h2 id="publish-success-title" style={{margin:"0 0 8px",fontSize:23,color:"#241b20"}}>İlanın yayınlandı!</h2><p style={{margin:"0 0 20px",fontSize:14,color:"#70666b",lineHeight:1.55}}>Profil sayfan hazır. İlanını görüntüleyebilir veya ana sayfaya dönebilirsin.</p><Link href={"/"+done.slug} style={{display:"block",padding:14,borderRadius:11,background:"#941943",color:"#fff",fontWeight:800,textDecoration:"none",marginBottom:9}}>İlan detayını görüntüle</Link><Link href="/" style={{display:"block",padding:13,borderRadius:11,border:"1px solid #e6dce1",color:"#8d1743",fontWeight:800,textDecoration:"none"}}>Ana sayfaya dön</Link></div></div>}
 </main>;
}

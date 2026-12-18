"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ImagePlus, X } from "lucide-react";

export default function IlanEklePage(){
 const [files,setFiles]=useState<File[]>([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [done,setDone]=useState("");
 function choose(e:React.ChangeEvent<HTMLInputElement>){
  const next=Array.from(e.target.files||[]).filter(f=>f.type.startsWith("image/")).slice(0,8);
  setFiles(next);e.target.value="";
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const formElement=e.currentTarget;setBusy(true);setMessage("");setDone("");
  try{
   // Avoid Safari iOS FormData(formElement) pattern-matching failure; serialize fields explicitly.
   const form=new FormData();
   const fields=formElement.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>("input[name],textarea[name],select[name]");
   fields.forEach(field=>{if(field.name&&field.type!=="file")form.append(field.name,field.value);});
   files.forEach(file=>form.append("images",file,file.name||"photo.jpg"));
   const endpoint=window.location.origin+"/api/public-listings";
   let r:Response;
   try{r=await fetch(endpoint,{method:"POST",body:form,cache:"no-store"});}
   catch(fetchError){console.error("listing request failed",fetchError);throw new Error("Sunucuya bağlantı kurulamadı. İnternet bağlantısını kontrol edip tekrar dene.");}
   const raw=await r.text();
   let d:{error?:string;slug?:string};
   try{d=JSON.parse(raw) as {error?:string;slug?:string};}
   catch(parseError){console.error("listing response parse failed",r.status,raw.slice(0,500),parseError);throw new Error("Sunucudan geçerli yanıt alınamadı. Lütfen tekrar dene.");}
   if(!r.ok)throw new Error(d.error||"İlan yayınlanamadı.");
   if(!d.slug)throw new Error("İlan kaydedildi ancak ilan bağlantısı alınamadı.");
   setDone("İlanın yayınlandı.");
   formElement.reset();setFiles([]);
   window.location.href="/"+d.slug;
  }catch(err){setMessage(err instanceof Error?err.message:"Bir hata oluştu.");}
  finally{setBusy(false);}
 }
 const field:React.CSSProperties={width:"100%",minHeight:48,padding:"12px 13px",border:"1px solid #ded8dc",borderRadius:10,fontSize:16,background:"#fff",color:"#241b20"};
 const label:React.CSSProperties={display:"grid",gap:7,fontSize:13,fontWeight:700,color:"#40333a"};
 return <main style={{minHeight:"100vh",background:"#f7f4f5",padding:"18px 14px 40px",fontFamily:"Arial,sans-serif"}}>
  <div style={{maxWidth:560,margin:"0 auto"}}>
   <Link href="/" style={{display:"inline-flex",alignItems:"center",gap:7,color:"#8d1743",fontWeight:700,fontSize:14,marginBottom:18}}><ArrowLeft size={18}/> Ana sayfa</Link>
   <form onSubmit={submit} style={{background:"#fff",border:"1px solid #eee5e9",borderRadius:16,padding:"20px 16px",display:"grid",gap:15,boxShadow:"0 8px 28px #3110200a"}}>
    <div><h1 style={{margin:0,fontSize:25,color:"#8d1743"}}>İlan Ekle</h1><p style={{margin:"6px 0 0",fontSize:13,color:"#777"}}>Bilgilerini ve fotoğraflarını ekle, hemen yayınla.</p></div>
    <label style={label}>İsim / İlan başlığı<input name="name" required maxLength={80} placeholder="İlan başlığı" style={field}/></label>
    <div style={{display:"grid",gridTemplateColumns:"1fr 110px",gap:10}}>
     <label style={label}>Bölge<input name="area" required maxLength={60} placeholder="Örn. Muratpaşa" style={field}/></label>
     <label style={label}>Yaş<input name="age" required type="number" min="18" max="99" placeholder="18+" style={field}/></label>
    </div>
    <label style={label}>Açıklama<textarea name="description" required maxLength={2500} rows={5} placeholder="İlan açıklamanı yaz..." style={{...field,resize:"vertical",minHeight:120}}/></label>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}><label style={label}>Boy (cm)<input name="height" required type="number" min="130" max="220" placeholder="166" style={field}/></label><label style={label}>Kilo (kg)<input name="weight" required type="number" min="35" max="200" placeholder="54" style={field}/></label></div>
    <label style={label}>Konum tercihi<select name="availability" style={field}><option>Ev · Otel · Rezidans</option><option>Ev</option><option>Otel</option><option>Rezidans</option></select></label>
    <label style={label}>İlan türü<select name="listingType" style={field}><option>Bireysel</option></select></label>
    <label style={label}>Telefon (isteğe bağlı)<input name="phone" type="tel" maxLength={25} placeholder="05..." style={field}/></label>
    <div style={{display:"grid",gap:9}}>
     <span style={{fontSize:13,fontWeight:700,color:"#40333a"}}>Fotoğraflar (en az 5, en fazla 8)</span>
     <label style={{minHeight:92,border:"1px dashed #c9aab8",borderRadius:12,display:"grid",placeItems:"center",gap:5,color:"#8d1743",cursor:"pointer",padding:12}}>
      <ImagePlus size={25}/><strong style={{fontSize:13}}>Fotoğraf seç</strong><small style={{color:"#888"}}>En az 5 fotoğraf seç · JPG, PNG veya WEBP</small>
      <input type="file" accept="image/*" multiple onChange={choose} style={{display:"none"}}/>
     </label>
     {files.length>0&&<><small style={{color:files.length>=5?"#167342":"#b00030"}}>{files.length}/8 fotoğraf seçildi {files.length<5?"· En az 5 fotoğraf gerekli": "· Tamam"}</small><div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>{files.map((f,i)=><div key={i} style={{position:"relative"}}><img src={URL.createObjectURL(f)} alt="" style={{width:"100%",height:100,objectFit:"cover",borderRadius:8}}/><button type="button" onClick={()=>setFiles(old=>old.filter((_,n)=>n!==i))} aria-label="Fotoğrafı kaldır" style={{position:"absolute",right:4,top:4,border:0,borderRadius:20,background:"#0009",color:"#fff",width:25,height:25}}><X size={15}/></button></div>)}</div></>}
    </div>
    <button disabled={busy||files.length<5} type="submit" style={{minHeight:50,border:0,borderRadius:10,background:"#941943",color:"#fff",fontSize:16,fontWeight:800,opacity:busy||files.length<5 ? 0.55 : 1}}>{busy?"Yayınlanıyor...":"İlanı Yayınla"}</button>
    {message&&<p role="alert" style={{margin:0,color:"#b00030",fontSize:13}}>{message}</p>}
    {done&&<p style={{margin:0,color:"#167342",fontSize:13}}>{done}</p>}
   </form>
   <p style={{textAlign:"center",fontSize:11,color:"#888",lineHeight:1.5}}>Yalnızca 18 yaş ve üzeri kişilere ait, paylaşım izni bulunan fotoğraflar eklenmelidir.</p>
  </div>
 </main>;
}

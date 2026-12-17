"use client";
import { useEffect, useState, type FormEvent } from "react";
import "./../admin.css";

type AdminListing = { slug:string; name:string; area:string; age:number; description:string; images:string[]; created_at?:string };

export default function AdminPage(){
 const [password,setPassword]=useState("");
 const [logged,setLogged]=useState(false);
 const [name,setName]=useState("");
 const [area,setArea]=useState("Lara");
 const [age,setAge]=useState("18");
 const [description,setDescription]=useState("");
 const [files,setFiles]=useState<FileList|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [listings,setListings]=useState<AdminListing[]>([]);
 const [listLoading,setListLoading]=useState(false);

 async function loadListings(){
  setListLoading(true);
  try{
   const r=await fetch("/api/admin/listings",{cache:"no-store"});
   if(!r.ok) throw new Error("İlan listesi alınamadı.");
   setListings(await r.json());
  }catch(e){setMessage(e instanceof Error?e.message:"İlanlar yüklenemedi.");}
  finally{setListLoading(false);}
 }
 useEffect(()=>{if(logged) void loadListings();},[logged]);

 async function login(e:FormEvent){
  e.preventDefault();setBusy(true);setMessage("");
  try{
   const r=await fetch("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
   if(r.ok)setLogged(true);else setMessage("Şifre yanlış.");
  }catch{setMessage("Giriş sırasında hata oluştu.");}
  finally{setBusy(false);}
 }
 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setMessage("");
  try{
   let images:string[]=[];
   if(files?.length){
    const fd=new FormData();Array.from(files).forEach(f=>fd.append("files",f));
    const up=await fetch("/api/admin/upload",{method:"POST",body:fd});
    const data=await up.json();if(!up.ok)throw new Error(data.error);images=data.urls;
   }
   const r=await fetch("/api/admin/listings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,area,age:Number(age),description,images})});
   const d=await r.json();if(!r.ok)throw new Error(d.error);
   setMessage("İlan kaydedildi.");setName("");setDescription("");setFiles(null);
   (document.getElementById("photos") as HTMLInputElement).value="";
   await loadListings();
  }catch(e){setMessage(e instanceof Error?e.message:"Hata oluştu.");}
  finally{setBusy(false);}
 }
 if(!logged)return <main className="admin-shell"><form className="admin-card" onSubmit={login}><h1>Antalya Yönetim</h1><p>Yönetici girişi</p><label>Admin şifresi<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label><button disabled={busy}>{busy?"Kontrol ediliyor…":"Giriş yap"}</button>{message&&<small>{message}</small>}<a href="/">← Siteye dön</a></form></main>;
 return <main className="admin-shell">
  <div className="admin-layout">
   <form className="admin-card" onSubmit={save}>
    <h1>İlan yönetimi</h1><p>Yeni ilan ekle · Fotoğraf yükle</p>
    <label>İlan adı<input value={name} onChange={e=>setName(e.target.value)} required/></label>
    <label>Bölge<select value={area} onChange={e=>setArea(e.target.value)}>{["Lara","Konyaaltı","Muratpaşa","Kepez","Döşemealtı","Aksu"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Yaş (18+)<input type="number" min="18" max="99" value={age} onChange={e=>setAge(e.target.value)} required/></label>
    <label>Açıklama<textarea value={description} onChange={e=>setDescription(e.target.value)}/></label>
    <label>Fotoğraflar (en fazla 8, her biri 8 MB)<input id="photos" type="file" accept="image/*" multiple onChange={e=>setFiles(e.target.files)}/></label>
    {files&&<small>{files.length} fotoğraf seçildi</small>}
    <button disabled={busy}>{busy?"Kaydediliyor…":"İlanı yayınla"}</button>
    {message&&<small>{message}</small>}
    <button type="button" className="secondary" onClick={async()=>{await fetch("/api/admin/login",{method:"DELETE"});setLogged(false);}}>Çıkış yap</button>
    <a href="/">← Siteyi görüntüle</a>
   </form>
   <section className="admin-card admin-list">
    <h2>Daha önce eklenen ilanlar</h2>
    {listLoading?<p>İlanlar yükleniyor…</p>:listings.length===0?<p>Henüz eklenmiş ilan yok.</p>:<ul>{listings.map(item=><li key={item.slug}><div><strong>{item.name}</strong><span>{item.area} · {item.age} yaş</span></div><a href={"/"+item.slug} target="_blank" rel="noreferrer">Görüntüle ↗</a></li>)}</ul>}
    <button type="button" className="secondary" onClick={()=>void loadListings()} disabled={listLoading}>Listeyi yenile</button>
   </section>
  </div>
 </main>;
}

"use client";
import { useEffect,useState,type FormEvent } from "react";
import "./../admin.css";
import { TURKEY_CITIES } from "@/lib/locations";
type Listing={slug:string;name:string;area:string;city?:string;district?:string;age:number;description:string;cover_image?:string;images:string[];published:boolean;contact_phone:string;seo_title:string;seo_description:string;created_at:string};
const blank={slug:"",name:"",city:"Antalya",district:"Lara",age:"18",description:"",contact_phone:"",seo_title:"",seo_description:"",published:true,coverImage:"",images:[] as string[]};
export default function AdminPage(){
 const [logged,setLogged]=useState(false),[checkingSession,setCheckingSession]=useState(true),[password,setPassword]=useState("");
 const [items,setItems]=useState<Listing[]>([]),[form,setForm]=useState(blank),[coverFile,setCoverFile]=useState<File|null>(null),[files,setFiles]=useState<FileList|null>(null);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[message,setMessage]=useState("");
 async function load(){setLoading(true);try{const r=await fetch("/api/admin/listings",{cache:"no-store"});if(!r.ok)throw new Error("İlanlar alınamadı. Oturumun açık olduğundan emin ol.");setItems(await r.json());}catch(e){setMessage(e instanceof Error?e.message:"Liste yüklenemedi.");}finally{setLoading(false);}}
 useEffect(()=>{let active=true;fetch("/api/admin/login",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(active)setLogged(Boolean(d.authenticated));}).catch(()=>{if(active)setLogged(false);}).finally(()=>{if(active)setCheckingSession(false);});return()=>{active=false;};},[]);
 useEffect(()=>{if(logged)void load();},[logged]);
 async function migrateImages(){
  if(!window.confirm("Eski Vercel fotoğrafları Cloudflare R2 deposuna aktarılacak. Mevcut ilanlar ve fotoğraf kayıtları korunacak. Başlatılsın mı?"))return;
  setBusy(true);setMessage("Eski fotoğraflar güvenli depoya aktarılıyor…");
  let total=0;
  try{
   for(let i=0;i<30;i++){
    const r=await fetch("/api/admin/migrate-images",{method:"POST"});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||"Fotoğraf aktarımı başarısız.");
    total+=Number(d.migrated||0);
    if(Array.isArray(d.failures)&&d.failures.length)throw new Error(d.failures.slice(0,2).join(" | "));
    if(!d.remaining){setMessage(total?total+" fotoğraf Cloudflare'a aktarıldı.":"Aktarılacak eski Vercel fotoğrafı bulunamadı.");await load();return;}
    if(!d.migrated)throw new Error("Bazı eski fotoğraf adresleri aktarılamadı. Kayıtlar korunarak işlem durduruldu.");
    setMessage(total+" fotoğraf aktarıldı; devam ediliyor…");
   }
   setMessage(total+" fotoğraf aktarıldı. Kalan fotoğraflar için işlemi yeniden başlat.");
   await load();
  }catch(e){setMessage(e instanceof Error?e.message:"Fotoğraf aktarımı tamamlanamadı.");}
  finally{setBusy(false);}
 }
 async function login(e:FormEvent){e.preventDefault();setBusy(true);setMessage("");try{const r=await fetch("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});if(r.ok)setLogged(true);else setMessage("Şifre hatalı.");}catch{setMessage("Giriş başarısız.");}finally{setBusy(false);}}
 function edit(item:Listing){setForm({slug:item.slug,name:item.name,city:item.city||"Antalya",district:item.district||item.area,age:String(item.age),description:item.description||"",contact_phone:item.contact_phone||"",seo_title:item.seo_title||"",seo_description:item.seo_description||"",published:item.published,coverImage:item.cover_image||item.images?.[0]||"",images:item.images||[]});setCoverFile(null);setFiles(null);window.scrollTo({top:0,behavior:"smooth"});}
 function reset(){setForm(blank);setCoverFile(null);setFiles(null);const el=document.getElementById("admin-photos") as HTMLInputElement|null;if(el)el.value="";const cover=document.getElementById("admin-cover") as HTMLInputElement|null;if(cover)cover.value="";}
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setMessage("");try{
  if(!coverFile&&!form.coverImage)throw new Error("Ana sayfa için bir kapak görseli seçmelisin.");
  let images=[...form.images];let coverImage=form.coverImage;
  if(coverFile){const fd=new FormData();fd.append("cover",coverFile);const up=await fetch("/api/admin/upload",{method:"POST",body:fd});const d=await up.json();if(!up.ok)throw new Error(d.error||"Kapak görseli yüklenemedi.");coverImage=d.coverUrl;}
  if(files?.length){if(images.length+files.length>15)throw new Error("Detay galerisine en fazla 15 görsel ekleyebilirsin.");const fd=new FormData();Array.from(files).forEach(f=>fd.append("files",f));const up=await fetch("/api/admin/upload",{method:"POST",body:fd});const d=await up.json();if(!up.ok)throw new Error(d.error||"Fotoğraf yüklenemedi.");images=[...images,...d.urls];}
  const payload={...form,coverImage,age:Number(form.age),images};
  const r=await fetch("/api/admin/listings",{method:form.slug?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Kayıt başarısız.");
  setMessage(form.slug?"İlan güncellendi.":"Yeni ilan yayınlandı.");reset();await load();
 }catch(e){setMessage(e instanceof Error?e.message:"Bir hata oluştu.");}finally{setBusy(false);}}
 async function remove(slug:string){if(!window.confirm("Bu ilan kalıcı olarak silinsin mi?"))return;setBusy(true);try{const r=await fetch("/api/admin/listings",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({slug})});if(!r.ok)throw new Error("İlan silinemedi.");setItems(v=>v.filter(x=>x.slug!==slug));if(form.slug===slug)reset();setMessage("İlan silindi.");}catch(e){setMessage(e instanceof Error?e.message:"Silme başarısız.");}finally{setBusy(false);}}
 if(checkingSession)return <main className="admin-login"><div className="login-panel"><h1>Oturum kontrol ediliyor…</h1></div></main>;
 if(!logged)return <main className="admin-login"><form className="login-panel" onSubmit={login}><div className="admin-brand">A<span>•</span></div><h1>Yönetim Paneli</h1><p>Antalya Profil Vitrini · Güvenli yönetici girişi</p><label>Yönetici şifresi<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label><button disabled={busy}>{busy?"Kontrol ediliyor…":"Giriş yap"}</button>{message&&<small>{message}</small>}</form></main>;
 return <main className="admin-dashboard">
  <aside className="admin-sidebar"><div className="admin-brand">A<span>•</span></div><strong>ANTALYA</strong><small>YÖNETİM MERKEZİ</small><nav><a className="selected" href="#dashboard">▦ Genel Bakış</a><a href="#editor">＋ İlan ekle</a><a href="#listing-table">▤ İlanlar</a></nav><div className="sidebar-bottom"><a href="/" target="_blank">Siteyi aç ↗</a><button onClick={async()=>{await fetch("/api/admin/login",{method:"DELETE"});setLogged(false);}}>Güvenli çıkış</button></div></aside>
  <section className="admin-main" id="dashboard"><header className="admin-top"><div><span>YÖNETİM / KONTROL PANELİ</span><h1>Kontrol Paneli</h1></div><button className="refresh-btn" onClick={()=>void load()} disabled={loading}>↻ Yenile</button><button className="refresh-btn" onClick={()=>void migrateImages()} disabled={busy||loading}>Eski fotoğrafları düzelt</button></header>
   <div className="admin-stats"><div><span>TOPLAM İLAN</span><b>{items.length}</b></div><div><span>YAYINDA</span><b>{items.filter(x=>x.published).length}</b></div><div><span>TASLAK</span><b>{items.filter(x=>!x.published).length}</b></div></div>
   <div className="admin-columns">
    <form className="editor-panel" id="editor" onSubmit={save}>
     <div className="panel-heading"><div><span>İÇERİK YÖNETİMİ</span><h2>{form.slug?"İlanı düzenle":"Yeni ilan oluştur"}</h2></div>{form.slug&&<button type="button" className="text-btn" onClick={reset}>Yeni ilan</button>}</div>
     <div className="form-grid"><label>İlan başlığı *<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required placeholder="Profil adı"/></label><label>Şehir *<select value={form.city} onChange={e=>setForm({...form,city:e.target.value})}>{TURKEY_CITIES.map(x=><option key={x} value={x}>{x}</option>)}</select></label><label>İlçe / Bölge *<input value={form.district} onChange={e=>setForm({...form,district:e.target.value})} required placeholder="Örn. Muratpaşa"/></label><label>Yaş (18+) *<input type="number" min="18" max="99" value={form.age} onChange={e=>setForm({...form,age:e.target.value})} required/></label><label>İrtibat telefonu<input type="tel" value={form.contact_phone} onChange={e=>setForm({...form,contact_phone:e.target.value})} placeholder="+90 5xx xxx xx xx"/></label></div>
     <label className="wide-label">İlan açıklaması<textarea rows={5} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="İlan sahibinin onayladığı açıklama"/></label>
     <div className="seo-box"><div className="panel-heading"><div><span>ARAMA MOTORU OPTİMİZASYONU</span><h3>SEO ayarları</h3></div></div><label>SEO başlığı<input maxLength={65} value={form.seo_title} onChange={e=>setForm({...form,seo_title:e.target.value})} placeholder="Arama sonuçlarında görünecek başlık"/></label><label>SEO açıklaması<textarea rows={3} maxLength={170} value={form.seo_description} onChange={e=>setForm({...form,seo_description:e.target.value})} placeholder="Arama sonuçlarında görünecek kısa açıklama"/></label><small>{form.seo_title.length}/65 · {form.seo_description.length}/170 karakter</small></div>
     <div className="gallery-manager"><div className="gallery-manager-head"><div><span>ANA SAYFA GÖRSELİ</span><strong>Kapak görseli</strong><small>Bu görsel yalnızca ana sayfadaki ilan kartında görünür.</small></div>{form.coverImage&&<b>Seçildi</b>}</div><label className="wide-label">Kapak görseli seç <input id="admin-cover" type="file" accept="image/*" onChange={e=>{setCoverFile(e.target.files?.[0]||null);setMessage("");}}/><small>JPG, PNG veya WebP · En fazla 8 MB. Ana sayfada kullanılacak tek görsel.</small></label>{(coverFile||form.coverImage)&&<div className="image-chips">{coverFile?<div className="pending-photo"><span>KAPAK</span><small>{coverFile.name}</small></div>:<div><img src={form.coverImage} alt="Kapak görseli"/><button type="button" aria-label="Kapak görselini kaldır" onClick={()=>{setForm({...form,coverImage:""});setCoverFile(null);}}>×</button></div>}</div>}</div>
     <div className="gallery-manager"><div className="gallery-manager-head"><div><span>İLAN DETAY GALERİSİ</span><strong>Detay sayfası görselleri</strong><small>Bu görseller yalnızca ilan detayındaki kaydırmalı galeride görünür.</small></div><b>{form.images.length + (files?.length||0)} / 15</b></div><label className="wide-label">Detay görselleri ekle <input id="admin-photos" type="file" accept="image/*" multiple onChange={e=>{const selected=e.target.files;if(selected && selected.length+form.images.length>15){setMessage("Detay galerisine en fazla 15 görsel ekleyebilirsin.");e.currentTarget.value="";setFiles(null);return;}setFiles(selected);setMessage("");}}/><small>JPG, PNG veya WebP · Her görsel en fazla 8 MB. Kapak görselinden ayrı, en fazla 15 detay fotoğrafı.</small></label></div>
     {(form.images.length>0||files?.length)&&<div className="image-chips">{form.images.map((src,i)=><div key={src}><img src={src} alt={"Mevcut fotoğraf "+(i+1)}/><button type="button" aria-label="Görseli kaldır" onClick={()=>setForm({...form,images:form.images.filter((_,n)=>n!==i)})}>×</button></div>)}{files&&Array.from(files).map((file,i)=><div key={file.name+i} className="pending-photo"><span>YENİ</span><small>{file.name}</small></div>)}</div>}
     <label className="publish-toggle"><input type="checkbox" checked={form.published} onChange={e=>setForm({...form,published:e.target.checked})}/> İlanı sitede yayınla</label>
     <div className="form-actions"><button disabled={busy}>{busy?"Kaydediliyor…":form.slug?"Değişiklikleri kaydet":"İlanı oluştur"}</button>{form.slug&&<button type="button" className="cancel-btn" onClick={reset}>Vazgeç</button>}</div>{message&&<p className="admin-message">{message}</p>}
    </form>
    <section className="listing-panel" id="listing-table"><div className="panel-heading"><div><span>VERİTABANI</span><h2>İlanlar</h2></div><b>{items.length} kayıt</b></div>{loading?<p>Yükleniyor…</p>:items.length===0?<p className="empty-list">Henüz ilan eklenmemiş.</p>:<div className="admin-listings">{items.map(item=><article key={item.slug}><div className="list-thumb">{(item.cover_image||item.images?.[0])?<img src={item.cover_image||item.images[0]} alt=""/>:<span>{item.name.slice(0,1)}</span>}</div><div className="list-info"><strong>{item.name}</strong><small>{item.district||item.area}, {item.city||"Antalya"} · {item.age} yaş</small><em className={item.published?"status-live":"status-draft"}>{item.published?"YAYINDA":"TASLAK"}</em></div><div className="list-actions"><button onClick={()=>edit(item)}>Düzenle</button><button className="delete-btn" onClick={()=>void remove(item.slug)}>Sil</button></div></article>)}</div>}</section>
   </div>
  </section>
 </main>;
}
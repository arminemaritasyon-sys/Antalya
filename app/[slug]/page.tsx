import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicListing } from "@/lib/listings";
import { ArrowLeft, MapPin, ShieldCheck } from "lucide-react";
import ListingGallery from "./ListingGallery";

export const dynamic = "force-dynamic";

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params;const item=await getPublicListing(slug);
 if(!item)return {title:"Profil bulunamadı | Antalya Vitrin"};
 return {title:item.seoTitle||item.name+" | Antalya Profil Vitrini",description:item.seoDescription||item.description.slice(0,160),robots:{index:true,follow:true},alternates:{canonical:"https://www.antalyaescort.cloud/"+item.slug}};
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await getPublicListing(slug);
  if (!item) notFound();

  return (
    <main className="profile-page">
      <header className="topbar"><Link href="/" className="brand"><span className="brand-mark">A</span><span>antalya<span className="brand-dot">.</span></span></Link><span className="adult-mark">18+</span></header>
      <div className="profile-wrap">
        <Link href="/" className="back-link"><ArrowLeft size={16} /> Tüm profiller</Link>
        <div className="profile-card">
          <div className="profile-cover">
            {item.images?.[0] ? <img src={item.images[0]} alt={item.name + " profil fotoğrafı"} style={{width:"100%",height:"100%",objectFit:"contain",background:"#111"}} /> : <div className="profile-avatar">{item.initials}</div>}
          </div>
          <div className="profile-content">
            <p className="eyebrow muted">ANTALYA · PROFİL</p>
            <h1>{item.name}</h1>
            <p className="profile-meta"><MapPin size={15} /> {item.area} <span>·</span> {item.age} yaş</p>
            <div className="tag-row">{item.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>
            <div className="profile-divider" />
            <h2>Hakkında</h2><p className="profile-description">{item.description}</p>{item.contactPhone && <a className="profile-contact" href={"tel:"+item.contactPhone.replace(/[^+0-9]/g,"")}>İrtibat: {item.contactPhone}</a>}
            <div className="trust-note"><ShieldCheck size={18} /><p>Bu profilde yalnızca 18 yaşını doldurmuş kişinin kendi açık rızasıyla sağladığı ve yayın hakları doğrulanmış içerikler yer almalıdır.</p></div>
          </div>
        </div>
      </div>
      <footer><Link href="/" className="footer-brand">antalya<span>.</span></Link><p>© 2026 Antalya. Tüm hakları saklıdır.</p><span className="footer-age">18+</span></footer>
    </main>
  );
}

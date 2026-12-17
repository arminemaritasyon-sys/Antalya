import Link from "next/link";
import { listings } from "./data";
import { MapPin, ChevronRight, Menu, Search } from "lucide-react";

export default function HomePage() {
  return <main className="portal">
    <header className="site-header"><button className="icon-button" aria-label="Menü"><Menu/></button><Link href="/" className="site-title">Antalya Escort Bayan</Link><button className="icon-button" aria-label="Ara"><Search/></button></header>
    <a className="post-ad" href="/yonetim">İLAN VERMEK İÇİN TIKLAYIN</a>
    <div className="royal-banner"><span>♛</span><strong>ANTALYA VİTRİN</strong><span>♛</span></div>
    <div className="intro-strip"><div><span className="live-dot"/> ANTALYA PROFİL VİTRİNİ</div><span>{listings.length} ilan</span></div>
    <section className="listing-feed" aria-label="Antalya ilanları">
      {listings.map((item,i)=><article className="showcase" key={item.slug}>
        <Link href={"/"+item.slug} className="showcase-link">
          <div className="showcase-photo">
            <div className="single-photo">{item.images?.[0] ? <img src={item.images[0]} alt={item.name+" profil fotoğrafı"} /> : <div className="photo-placeholder"><span>{item.initials}</span><small>FOTOĞRAF ALANI</small></div>}</div>
            <span className="photo-side-label left">ANTALYA VİTRİN</span><span className="photo-side-label right">18+ PROFİL</span>
            <div className="showcase-copy"><span className="showcase-kicker">{item.area.toLocaleUpperCase("tr")} · ANTALYA</span><h2>{item.name}</h2><span className="showcase-sub">{item.tags.join(" · ")}</span></div>
          </div>
          <div className="showcase-footer"><span><MapPin size={14}/>{item.area}</span><strong>PROFİLİ GÖRÜNTÜLE <ChevronRight size={17}/></strong></div>
        </Link>
      </article>)}
    </section>
    <section className="notice"><strong>Yayın ilkeleri</strong><p>Yalnızca 18 yaşını doldurmuş kişilerin, kendi açık rızalarıyla sağladığı ve yayın izni doğrulanan içerikler yayınlanabilir.</p><a href="mailto:iletisim@antalyaescort.cloud">İletişim</a></section>
    <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><span>© 2026 · 18+</span><Link href="/yonetim">Yönetim</Link></footer>
  </main>;
}

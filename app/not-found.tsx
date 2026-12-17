import Link from "next/link";

export default function NotFound() {
  return (
    <main className="admin-wrap">
      <p className="eyebrow muted">404 · SAYFA BULUNAMADI</p>
      <h1>Burada bir şey yok.</h1>
      <p className="section-copy">Aradığın sayfa kaldırılmış veya adresi değişmiş olabilir.</p>
      <Link href="/" className="back-link">← Ana sayfaya dön</Link>
    </main>
  );
}

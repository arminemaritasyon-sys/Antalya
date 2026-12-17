import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Antalya | Profil Rehberi",
  description: "Antalya için sade ve düzenli profil rehberi.",
  robots: { index: true, follow: true },
  openGraph: {
    title: "Antalya | Profil Rehberi",
    description: "Antalya için sade ve düzenli profil rehberi.",
    type: "website"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}

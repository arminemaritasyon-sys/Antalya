import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

const siteUrl = "https://www.antalyaescort.cloud";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [
      { url: "/favicon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico", type: "image/x-icon", sizes: "16x16 32x32 48x48 64x64" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  title: { default: "Antalya Escort Bayan | Antalya Profil ve İlan Vitrini", template: "%s | Antalya" },
  description: "Antalya genelinde yayınlanan yetişkin profil ve ilan bilgilerini, fotoğrafları ve bölge kayıtlarını inceleyin. Bilgilerin güncelliğini doğrudan ilan sahibiyle teyit edin.",
  alternates: { canonical: "/" },
  other: { rating: "adult" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: { siteName: "Antalya Vitrin", title: "Antalya Escort Bayan | Profil Vitrini", description: "Antalya profil ve ilan vitrini.", type: "website", locale: "tr_TR", url: siteUrl },
  twitter: { card: "summary_large_image", title: "Antalya Escort Bayan", description: "Antalya profil ve ilan vitrini." }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com"/>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/>
        <link href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@600;700;800;900&family=Roboto:wght@400;500;700;900&display=swap" rel="stylesheet"/>
        <script
          src="https://analytics.ahrefs.com/analytics.js"
          data-key="5BRfZfrFkk8C1mzPzdf9vg"
          async
        />
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-T969XBZS');`}
        </Script>
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                "@id": `${siteUrl}/#organization`,
                name: "Antalya Vitrin",
                url: siteUrl
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                "@id": `${siteUrl}/#website`,
                name: "Antalya Vitrin",
                url: siteUrl,
                inLanguage: "tr-TR",
                publisher: { "@id": `${siteUrl}/#organization` }
              }
            ]).replace(/</g, "\\u003c")
          }}
        />
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-T969XBZS"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
        {children}
      </body>
    </html>
  );
}

"use client";

import { useEffect, useState } from "react";

export function WhatsAppClickCount({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(initialCount);

  useEffect(() => {
    const update = () => setCount(value => value + 1);
    window.addEventListener("whatsapp-contact-click", update);
    return () => window.removeEventListener("whatsapp-contact-click", update);
  }, []);

  return <span className="profile-contact-count" aria-live="polite">{count.toLocaleString("tr-TR")} WhatsApp tıklaması</span>;
}

type Props = {
  slug: string;
  href: string;
  clickCount: number;
};

export default function WhatsAppContact({ slug, href, clickCount }: Props) {


  function trackClick() {
    window.dispatchEvent(new Event("whatsapp-contact-click"));
    try {
      void fetch("/api/listing-contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, event: "whatsapp_click" }),
        keepalive: true
      }).catch(() => {});
    } catch {
      // Contact navigation must still work if analytics is unavailable.
    }
  }

  return (
    <div className="profile-sticky-contact">
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={trackClick}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M20.2 11.8a8.2 8.2 0 0 1-12.1 7.2L3 20l1.1-4.9A8.2 8.2 0 1 1 20.2 11.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
          <path d="M8.3 7.7c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.8 1.8c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .7.6 1 1.4 1.8 2.5 2.3.2.1.4.1.6-.1l.8-.9c.2-.2.4-.2.7-.1l1.7.8c.3.1.4.3.4.5 0 .4-.2 1.2-.7 1.6-.5.5-1.2.7-2 .6-1.1-.1-2.5-.8-3.9-2-1.6-1.4-2.6-3.1-2.8-4.2-.2-1 .1-1.8.6-2.3Z" fill="currentColor"/>
        </svg>
        WhatsApp'tan Yaz
      </a>
    </div>
  );
}

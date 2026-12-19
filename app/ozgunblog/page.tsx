import type { Metadata } from "next";
import OzgunBlogClient from "./OzgunBlogClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Özgün Blog Üretim Paneli",
  robots: { index: false, follow: false },
};

export default function OzgunBlogPage() {
  return <OzgunBlogClient />;
}

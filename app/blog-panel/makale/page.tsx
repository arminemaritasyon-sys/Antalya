import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogPanelClient from "../BlogPanelClient";
import "./editor.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Makale editörü",
  robots: { index: false, follow: false },
};

export default async function EditorPage({ searchParams }: {
  searchParams: Promise<{ id?: string | string[] }>
}) {
  const { id } = await searchParams;
  if (id !== undefined && (typeof id !== "string" || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) notFound();
  return <BlogPanelClient editorId={id === undefined ? "new" : Number(id)} />;
}

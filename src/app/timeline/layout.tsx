import type { Metadata } from "next/dist/lib/metadata/types/metadata-interface";

export const metadata: Metadata = {
  title: "作品集 · 学习笔记",
  description: "每日学习笔记与作品项目：从产线调试到内容交付的成长记录。",
  alternates: { canonical: "/timeline" },
  openGraph: { url: "/timeline", type: "website" },
};

export default function TimelineLayout({ children }: { children: React.ReactNode }) {
  return children;
}

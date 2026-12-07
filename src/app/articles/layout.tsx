import type { Metadata } from "next/dist/lib/metadata/types/metadata-interface";

export const metadata: Metadata = {
  title: "文章",
  description: "技术、工程与创作的随笔与总结。",
  alternates: { canonical: "/articles" },
  openGraph: { url: "/articles", type: "website" },
};

export default function ArticlesLayout({ children }: { children: React.ReactNode }) {
  return children;
}

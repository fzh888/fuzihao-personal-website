import type { Metadata } from "next/dist/lib/metadata/types/metadata-interface";

export const metadata: Metadata = {
  title: "全部作品项目",
  description: "按发布时间倒序排列的全部作品项目，含图片、视频、文档与网站作品。",
  alternates: { canonical: "/portfolio" },
  openGraph: { url: "/portfolio", type: "website" },
};

export default function PortfolioLayout({ children }: { children: React.ReactNode }) {
  return children;
}

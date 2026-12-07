import type { Metadata } from "next/dist/lib/metadata/types/metadata-interface";

export const metadata: Metadata = {
  title: "全部学习科目",
  description: "按时间倒序排列的全部学习科目，点进任意科目查看每日笔记。",
  alternates: { canonical: "/notes" },
  openGraph: { url: "/notes", type: "website" },
};

export default function NotesLayout({ children }: { children: React.ReactNode }) {
  return children;
}

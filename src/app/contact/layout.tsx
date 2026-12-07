import type { Metadata } from "next/dist/lib/metadata/types/metadata-interface";

export const metadata: Metadata = {
  title: "关于我",
  description: "工业机器人现场交付工程师 / 视觉内容全栈创作者。",
  alternates: { canonical: "/contact" },
  openGraph: { url: "/contact", type: "profile" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}

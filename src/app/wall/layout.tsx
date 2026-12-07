import type { Metadata } from "next/dist/lib/metadata/types/metadata-interface";

export const metadata: Metadata = {
  title: "吐槽墙",
  description: "随手记的碎碎念，图文并茂。",
  alternates: { canonical: "/wall" },
  openGraph: { url: "/wall", type: "website" },
};

export default function WallLayout({ children }: { children: React.ReactNode }) {
  return children;
}

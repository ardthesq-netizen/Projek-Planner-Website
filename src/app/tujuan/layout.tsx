import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Tujuan" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}

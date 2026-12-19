import type { Metadata } from "next";
import type { ReactNode } from "react";
import { site } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: "MeghDrive — Your files, in your own cloud",
  description: site.description,
  openGraph: {
    title: "MeghDrive — Your files, in your own cloud",
    description: site.description,
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link href="/icons/flaticon.css" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}

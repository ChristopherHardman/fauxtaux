import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.fauxtaux.co.uk"),
  title: "FauxTaux | Photography",
  description:
    "A collection of travel, landscape, urban, wildlife and abstract photography, captured in locations around the world.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "FauxTaux | Photography",
    description:
      "A collection of photographs captured around the world.",
    url: "https://www.fauxtaux.co.uk",
    siteName: "FauxTaux",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

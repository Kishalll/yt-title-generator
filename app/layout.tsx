import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Kalam } from "next/font/google";
import "./globals.css";

const sans = Familjen_Grotesk({ variable: "--font-sans", subsets: ["latin"] });
const hand = Kalam({ variable: "--font-hand", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Mixtape title generator",
  description: "YouTube titles for your next song or short film, backed by videos people already watch.",
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#bcd3dc" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${hand.variable}`}>
      <body>{children}</body>
    </html>
  );
}

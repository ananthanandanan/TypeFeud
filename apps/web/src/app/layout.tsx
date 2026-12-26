import type { Metadata } from "next";
import { Dela_Gothic_One, JetBrains_Mono } from "next/font/google";
import "./globals.css";

/** What the player types and reads. docs/design/README.md */
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

/** Names, numbers and shouting. The letters on stage are cut from the same face. */
const delaGothicOne = Dela_Gothic_One({ variable: "--font-dela-gothic-one", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "TypeFeud",
  description: "Two friends have an argument. You type it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jetbrainsMono.variable} ${delaGothicOne.variable} h-full antialiased`}>
      <body className="bg-ground text-text flex min-h-full flex-col">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Foamcut CNC - قطع الفوم بالسلك الساخن",
  description: "تطبيق ويب للتحكم في آلة قطع الفوم رباعية المحاور بالسلك الساخن. تصميم CAD وتوليد G-Code.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🔥</text></svg>",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className="antialiased bg-[#1e1e1e] text-gray-200 overflow-hidden">
        {children}
      </body>
    </html>
  );
}

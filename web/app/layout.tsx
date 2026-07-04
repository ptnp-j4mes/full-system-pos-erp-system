import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Showhuay ERP POS" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="bg-gray-100 min-h-screen">
        <nav className="no-print bg-emerald-700 text-white px-4 py-3 flex gap-6 items-center">
          <span className="font-bold text-lg">🏪 Showhuay POS</span>
          <Link href="/pos/sell" className="hover:underline">ขายหน้าร้าน</Link>
          <Link href="/products" className="hover:underline">สินค้า</Link>
          <Link href="/dashboard" className="hover:underline">Dashboard</Link>
          <Link href="/settings" className="hover:underline ml-auto">⚙️ ตั้งค่า</Link>
        </nav>
        <main className="p-4 max-w-6xl mx-auto">{children}</main>
      </body>
    </html>
  );
}

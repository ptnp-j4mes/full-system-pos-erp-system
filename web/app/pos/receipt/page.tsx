"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, baht } from "@/lib/api";

function Receipt() {
  const id = useSearchParams().get("id");
  const [sale, setSale] = useState<any>(null);
  useEffect(() => { if (id) api(`/sales/${id}`).then(setSale); }, [id]);
  if (!sale) return <p>กำลังโหลด...</p>;

  return (
    <div className="max-w-xs mx-auto">
      <div className="bg-white shadow p-4 font-mono text-sm">
        <p className="text-center font-bold">ร้านโชว์ห่วย</p>
        <p className="text-center">ใบเสร็จรับเงิน (อย่างย่อ)</p>
        <p>เลขที่: {sale.docNo}</p>
        <p>วันที่: {new Date(sale.createdAt).toLocaleString("th-TH")}</p>
        <p>แคชเชียร์: {sale.shift.user.name}</p>
        <hr className="my-2 border-dashed" />
        {sale.lines.map((l: any) => (
          <div key={l.id} className="flex justify-between">
            <span>{l.name} ({l.unitLabel}) x{l.qty}</span>
            <span>{baht(l.lineTotal)}</span>
          </div>
        ))}
        <hr className="my-2 border-dashed" />
        <div className="flex justify-between font-bold text-base"><span>รวม</span><span>{baht(sale.total)}</span></div>
        <div className="flex justify-between text-gray-600"><span>VAT 7% (รวมใน)</span><span>{baht(sale.vatAmount)}</span></div>
        {sale.payments.map((p: any) => (
          <div key={p.id} className="flex justify-between">
            <span>{p.method === "cash" ? "เงินสด" : p.method === "promptpay" ? "PromptPay" : "โอน"}{p.reference ? ` (${p.reference})` : ""}</span>
            <span>{baht(p.amount)}</span>
          </div>
        ))}
        <div className="flex justify-between"><span>เงินทอน</span><span>{baht(sale.change)}</span></div>
        <p className="text-center mt-3">*** ขอบคุณที่อุดหนุน ***</p>
      </div>
      <div className="no-print flex gap-2 mt-4">
        <button onClick={() => window.print()} className="flex-1 bg-gray-700 text-white rounded-lg py-3 font-bold">พิมพ์</button>
        <Link href="/pos/sell" className="flex-1 bg-emerald-600 text-white rounded-lg py-3 font-bold text-center">ขายต่อ</Link>
      </div>
    </div>
  );
}

export default function ReceiptPage() {
  return (
    <Suspense fallback={<p>กำลังโหลด...</p>}>
      <Receipt />
    </Suspense>
  );
}

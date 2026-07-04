"use client";
import { useEffect, useState } from "react";
import { api, baht } from "@/lib/api";

type Report = {
  date: string; billCount: number; total: number; grossProfit: number;
  avgBasket: number; byMethod: Record<string, number>;
  lowStock: { id: number; name: string; stockQty: number; unit: string }[];
};

export default function Dashboard() {
  const [r, setR] = useState<Report | null>(null);
  useEffect(() => { api<Report>("/reports/daily").then(setR); }, []);
  if (!r) return <p>กำลังโหลด...</p>;

  const cards = [
    { label: "ยอดขายวันนี้", value: `${baht(r.total)} ฿`, color: "text-emerald-700" },
    { label: "กำไรขั้นต้น", value: `${baht(r.grossProfit)} ฿`, color: "text-blue-700" },
    { label: "จำนวนบิล", value: String(r.billCount), color: "text-gray-800" },
    { label: "เฉลี่ยต่อบิล", value: `${baht(r.avgBasket)} ฿`, color: "text-gray-800" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">สรุปวันที่ {r.date}</h1>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-xl shadow p-4">
            <p className="text-gray-500 text-sm">{c.label}</p>
            <p className={`text-3xl font-bold ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow p-4">
          <h2 className="font-bold mb-2">ยอดตามช่องทางชำระ</h2>
          {Object.entries(r.byMethod).map(([m, v]) => (
            <div key={m} className="flex justify-between border-b py-1">
              <span>{m === "cash" ? "เงินสด" : m === "promptpay" ? "PromptPay" : "โอน"}</span>
              <span className="font-semibold">{baht(v)} ฿</span>
            </div>
          ))}
          {!Object.keys(r.byMethod).length && <p className="text-gray-400">ยังไม่มียอดขายวันนี้</p>}
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <h2 className="font-bold mb-2">⚠️ สินค้าใกล้หมด (≤ 5)</h2>
          {r.lowStock.map((p) => (
            <div key={p.id} className="flex justify-between border-b py-1">
              <span>{p.name}</span>
              <span className="text-red-600 font-semibold">{p.stockQty} {p.unit}</span>
            </div>
          ))}
          {!r.lowStock.length && <p className="text-gray-400">ไม่มีสินค้าใกล้หมด</p>}
        </div>
      </div>
    </div>
  );
}

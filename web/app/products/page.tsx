"use client";
import { useEffect, useState } from "react";
import { api, baht } from "@/lib/api";

type Product = {
  id: number; sku: string; name: string; price: number; cost: number;
  unit: string; stockQty: number; category?: string;
  barcodes: { barcode: string; unitLabel: string; unitQty: number }[];
};

export default function ProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const load = (query = "") => api<Product[]>(`/products?q=${encodeURIComponent(query)}`).then(setItems);
  useEffect(() => { load(); }, []);

  return (
    <div className="bg-white rounded-xl shadow p-4">
      <div className="flex gap-3 mb-4">
        <input value={q} onChange={(e) => { setQ(e.target.value); load(e.target.value); }}
          className="flex-1 border rounded-lg px-3 py-2" placeholder="ค้นหาชื่อสินค้า / SKU..." />
        <button onClick={() => setAdding(true)} className="bg-emerald-600 text-white rounded-lg px-4 font-bold">+ เพิ่มสินค้า</button>
      </div>
      <table className="w-full">
        <thead className="text-left text-gray-500 text-sm border-b">
          <tr><th className="py-1">SKU</th><th>ชื่อ</th><th>barcode</th><th className="text-right">ราคา</th><th className="text-right">ทุน</th><th className="text-right">สต็อก</th></tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id} className="border-b">
              <td className="py-2 text-gray-500">{p.sku}</td>
              <td>{p.name}</td>
              <td className="text-sm text-gray-500">{p.barcodes.map((b) => `${b.barcode} (${b.unitLabel})`).join(", ")}</td>
              <td className="text-right">{baht(p.price)}</td>
              <td className="text-right text-gray-500">{baht(p.cost)}</td>
              <td className={`text-right font-semibold ${p.stockQty <= 5 ? "text-red-600" : ""}`}>{p.stockQty} {p.unit}</td>
            </tr>
          ))}
          {!items.length && <tr><td colSpan={6} className="py-8 text-center text-gray-400">ไม่พบสินค้า</td></tr>}
        </tbody>
      </table>
      {adding && <AddProduct onDone={() => { setAdding(false); load(q); }} onCancel={() => setAdding(false)} />}
    </div>
  );
}

function AddProduct({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState({ sku: "", name: "", price: "", cost: "", stockQty: "", barcode: "", unit: "ชิ้น" });
  const [err, setErr] = useState("");
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-10" onClick={onCancel}>
      <div className="bg-white rounded-xl p-6 w-96 flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold text-lg">เพิ่มสินค้าใหม่</h2>
        {err && <p className="bg-red-100 text-red-700 rounded p-2">{err}</p>}
        <input className="border rounded-lg px-3 py-2" placeholder="SKU *" value={f.sku} onChange={set("sku")} />
        <input className="border rounded-lg px-3 py-2" placeholder="ชื่อสินค้า *" value={f.name} onChange={set("name")} />
        <input className="border rounded-lg px-3 py-2" placeholder="Barcode *" value={f.barcode} onChange={set("barcode")} />
        <div className="flex gap-2">
          <input type="number" className="border rounded-lg px-3 py-2 w-1/2" placeholder="ราคาขาย *" value={f.price} onChange={set("price")} />
          <input type="number" className="border rounded-lg px-3 py-2 w-1/2" placeholder="ต้นทุน" value={f.cost} onChange={set("cost")} />
        </div>
        <div className="flex gap-2">
          <input type="number" className="border rounded-lg px-3 py-2 w-1/2" placeholder="สต็อกเริ่มต้น" value={f.stockQty} onChange={set("stockQty")} />
          <input className="border rounded-lg px-3 py-2 w-1/2" placeholder="หน่วย" value={f.unit} onChange={set("unit")} />
        </div>
        <button
          onClick={() =>
            api("/products", {
              method: "POST",
              body: JSON.stringify({
                sku: f.sku, name: f.name, price: Number(f.price) || 0, cost: Number(f.cost) || 0,
                stockQty: Number(f.stockQty) || 0, unit: f.unit,
                barcodes: f.barcode ? [{ barcode: f.barcode, unitLabel: f.unit }] : [],
              }),
            }).then(onDone).catch((e) => setErr(e.message))
          }
          className="bg-emerald-600 text-white font-bold rounded-lg py-3">บันทึก</button>
        <button onClick={onCancel} className="text-gray-500">ยกเลิก</button>
      </div>
    </div>
  );
}

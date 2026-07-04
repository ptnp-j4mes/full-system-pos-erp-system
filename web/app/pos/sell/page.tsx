"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, baht } from "@/lib/api";

type CartLine = { barcode: string; name: string; unitLabel: string; price: number; qty: number };
type Shift = { id: number; openingCash: number; user: { name: string } };

export default function SellPage() {
  const router = useRouter();
  const [shift, setShift] = useState<Shift | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paying, setPaying] = useState(false);
  const [method, setMethod] = useState<"cash" | "promptpay" | "transfer">("cash");
  const [received, setReceived] = useState("");
  const [reference, setReference] = useState("");
  const [err, setErr] = useState("");
  const scanRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<Shift | null>("/shifts/current").then(setShift).finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!paying) scanRef.current?.focus();
  }, [paying, cart, shift]);

  const total = cart.reduce((s, l) => s + l.price * l.qty, 0);
  const receivedNum = method === "cash" ? Number(received) || 0 : total;
  const change = receivedNum - total;

  async function scan(code: string) {
    setErr("");
    try {
      const p = await api<CartLine & { unitQty: number }>(`/barcode/${encodeURIComponent(code)}`);
      setCart((c) => {
        const i = c.findIndex((l) => l.barcode === code);
        if (i >= 0) return c.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
        return [...c, { barcode: code, name: p.name, unitLabel: p.unitLabel, price: p.price, qty: 1 }];
      });
    } catch (e: any) {
      setErr(e.message);
    }
  }

  function setQty(barcode: string, qty: number) {
    setCart((c) => (qty <= 0 ? c.filter((l) => l.barcode !== barcode) : c.map((l) => (l.barcode === barcode ? { ...l, qty } : l))));
  }

  async function pay() {
    setErr("");
    try {
      const sale = await api<{ id: number }>("/sales", {
        method: "POST",
        body: JSON.stringify({
          shiftId: shift!.id,
          lines: cart.map((l) => ({ barcode: l.barcode, qty: l.qty })),
          payments: [{ method, amount: receivedNum, ...(reference ? { reference } : {}) }],
        }),
      });
      setCart([]); setPaying(false); setReceived(""); setReference("");
      router.push(`/pos/receipt?id=${sale.id}`);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  if (!loaded) return <p>กำลังโหลด...</p>;
  if (!shift) return <OpenShift onOpen={setShift} />;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 bg-white rounded-xl shadow p-4">
        <div className="flex items-center gap-3 mb-3">
          <input
            ref={scanRef}
            className="flex-1 border-2 border-emerald-500 rounded-lg px-4 py-3 text-xl"
            placeholder="สแกน barcode แล้วกด Enter..."
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.currentTarget.value.trim()) {
                scan(e.currentTarget.value.trim());
                e.currentTarget.value = "";
              }
            }}
          />
          <CloseShift shiftId={shift.id} onClosed={() => setShift(null)} />
        </div>
        <p className="text-sm text-gray-500 mb-2">กะของ: {shift.user.name} · เงินทอนเริ่มต้น {baht(shift.openingCash)} ฿</p>
        {err && <p className="bg-red-100 text-red-700 rounded p-2 mb-2">{err}</p>}
        <table className="w-full text-lg">
          <thead className="text-left text-gray-500 text-sm border-b">
            <tr><th className="py-1">สินค้า</th><th>หน่วย</th><th className="text-center">จำนวน</th><th className="text-right">ราคา</th><th className="text-right">รวม</th></tr>
          </thead>
          <tbody>
            {cart.map((l) => (
              <tr key={l.barcode} className="border-b">
                <td className="py-2">{l.name}</td>
                <td className="text-gray-500">{l.unitLabel}</td>
                <td className="text-center">
                  <button className="px-3 py-1 bg-gray-200 rounded-l" onClick={() => setQty(l.barcode, l.qty - 1)}>−</button>
                  <span className="px-3">{l.qty}</span>
                  <button className="px-3 py-1 bg-gray-200 rounded-r" onClick={() => setQty(l.barcode, l.qty + 1)}>+</button>
                </td>
                <td className="text-right">{baht(l.price)}</td>
                <td className="text-right font-semibold">{baht(l.price * l.qty)}</td>
              </tr>
            ))}
            {!cart.length && <tr><td colSpan={5} className="py-8 text-center text-gray-400">ยังไม่มีสินค้า สแกน barcode เพื่อเริ่มขาย</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl shadow p-4 flex flex-col gap-3">
        <div className="text-center">
          <p className="text-gray-500">ยอดรวม</p>
          <p className="text-5xl font-bold text-emerald-700">{baht(total)} ฿</p>
        </div>
        {!paying ? (
          <button
            disabled={!cart.length}
            onClick={() => setPaying(true)}
            className="bg-emerald-600 disabled:bg-gray-300 text-white text-2xl font-bold rounded-xl py-6"
          >
            ชำระเงิน
          </button>
        ) : (
          <>
            <div className="flex gap-2">
              {(["cash", "promptpay", "transfer"] as const).map((m) => (
                <button key={m} onClick={() => setMethod(m)}
                  className={`flex-1 py-2 rounded-lg border-2 ${method === m ? "border-emerald-600 bg-emerald-50 font-bold" : "border-gray-200"}`}>
                  {m === "cash" ? "เงินสด" : m === "promptpay" ? "PromptPay" : "โอน"}
                </button>
              ))}
            </div>
            {method === "cash" ? (
              <>
                <input type="number" value={received} onChange={(e) => setReceived(e.target.value)}
                  className="border rounded-lg px-3 py-3 text-2xl text-right" placeholder="รับเงิน" />
                <div className="grid grid-cols-3 gap-2">
                  {[20, 50, 100, 500, 1000].map((n) => (
                    <button key={n} onClick={() => setReceived(String(n))} className="bg-gray-100 rounded-lg py-3 text-lg font-semibold">{n}</button>
                  ))}
                  <button onClick={() => setReceived(String(Math.ceil(total)))} className="bg-gray-100 rounded-lg py-3 text-lg font-semibold">พอดี</button>
                </div>
                <p className={`text-center text-2xl font-bold ${change < 0 ? "text-red-600" : "text-blue-700"}`}>
                  เงินทอน {baht(Math.max(change, 0))} ฿{change < 0 && " (ไม่พอ)"}
                </p>
              </>
            ) : (
              <input value={reference} onChange={(e) => setReference(e.target.value)}
                className="border rounded-lg px-3 py-3" placeholder="เลขอ้างอิง/เวลาโอน (ไม่บังคับ)" />
            )}
            <button disabled={method === "cash" && change < 0} onClick={pay}
              className="bg-emerald-600 disabled:bg-gray-300 text-white text-xl font-bold rounded-xl py-4">
              ยืนยันรับเงิน
            </button>
            <button onClick={() => setPaying(false)} className="text-gray-500 py-2">ย้อนกลับ</button>
          </>
        )}
      </div>
    </div>
  );
}

function OpenShift({ onOpen }: { onOpen: (s: Shift) => void }) {
  const [cash, setCash] = useState("");
  const [err, setErr] = useState("");
  return (
    <div className="max-w-sm mx-auto bg-white rounded-xl shadow p-6 mt-10">
      <h1 className="text-xl font-bold mb-4">เปิดกะขาย</h1>
      {err && <p className="bg-red-100 text-red-700 rounded p-2 mb-2">{err}</p>}
      <input type="number" value={cash} onChange={(e) => setCash(e.target.value)}
        className="w-full border rounded-lg px-3 py-3 text-xl mb-4" placeholder="เงินทอนเริ่มต้น (บาท)" autoFocus />
      <button
        onClick={() =>
          api<Shift>("/shifts/open", { method: "POST", body: JSON.stringify({ openingCash: Number(cash) || 0 }) })
            .then(onOpen).catch((e) => setErr(e.message))
        }
        className="w-full bg-emerald-600 text-white text-xl font-bold rounded-xl py-4">
        เปิดกะ
      </button>
    </div>
  );
}

function CloseShift({ shiftId, onClosed }: { shiftId: number; onClosed: () => void }) {
  const [open, setOpen] = useState(false);
  const [cash, setCash] = useState("");
  const [result, setResult] = useState<{ expectedCash: number; closingCash: number } | null>(null);
  if (!open)
    return <button onClick={() => setOpen(true)} className="bg-gray-200 rounded-lg px-4 py-3 whitespace-nowrap">ปิดกะ</button>;
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-10" onClick={() => !result && setOpen(false)}>
      <div className="bg-white rounded-xl p-6 w-80" onClick={(e) => e.stopPropagation()}>
        {!result ? (
          <>
            <h2 className="font-bold text-lg mb-3">ปิดกะ — นับเงินสดในลิ้นชัก</h2>
            <input type="number" value={cash} onChange={(e) => setCash(e.target.value)}
              className="w-full border rounded-lg px-3 py-3 text-xl mb-3" placeholder="เงินสดที่นับได้" autoFocus />
            <button
              onClick={() =>
                api("/shifts/close", { method: "POST", body: JSON.stringify({ closingCash: Number(cash) || 0 }) }).then(setResult)
              }
              className="w-full bg-red-600 text-white font-bold rounded-lg py-3">ยืนยันปิดกะ</button>
          </>
        ) : (
          <>
            <h2 className="font-bold text-lg mb-2">สรุปปิดกะ</h2>
            <p>เงินสดที่ควรมี: <b>{baht(result.expectedCash)} ฿</b></p>
            <p>นับได้จริง: <b>{baht(result.closingCash)} ฿</b></p>
            <p className={result.closingCash - result.expectedCash < 0 ? "text-red-600" : "text-emerald-700"}>
              ส่วนต่าง: <b>{baht(result.closingCash - result.expectedCash)} ฿</b>
            </p>
            <button onClick={onClosed} className="w-full bg-emerald-600 text-white font-bold rounded-lg py-3 mt-3">เสร็จสิ้น</button>
          </>
        )}
      </div>
    </div>
  );
}

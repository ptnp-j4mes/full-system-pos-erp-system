"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");

  async function login() {
    setErr("");
    try {
      const r = await api<{ token: string; user: object }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ pin }),
      });
      localStorage.setItem("token", r.token);
      localStorage.setItem("user", JSON.stringify(r.user));
      router.replace("/pos/sell");
    } catch (e: any) {
      setErr(e.message);
      setPin("");
    }
  }

  const press = (d: string) => {
    if (d === "⌫") setPin((p) => p.slice(0, -1));
    else if (pin.length < 8) setPin((p) => p + d);
  };

  return (
    <div className="max-w-xs mx-auto mt-10 bg-white rounded-xl shadow p-6">
      <h1 className="text-xl font-bold text-center mb-4">เข้าสู่ระบบด้วย PIN</h1>
      {err && <p className="bg-red-100 text-red-700 rounded p-2 mb-2 text-center">{err}</p>}
      <p className="text-center text-4xl tracking-widest h-12 mb-4">{"●".repeat(pin.length) || " "}</p>
      <div className="grid grid-cols-3 gap-2 mb-4">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0"].map((d) => (
          <button key={d} onClick={() => press(d)}
            className={`bg-gray-100 active:bg-gray-300 rounded-xl py-4 text-2xl font-bold ${d === "0" ? "" : ""}`}>
            {d}
          </button>
        ))}
        <button onClick={login} disabled={pin.length < 4}
          className="bg-emerald-600 disabled:bg-gray-300 text-white rounded-xl py-4 text-xl font-bold">✓</button>
      </div>
      <Link href="/settings" className="block text-center text-sm text-gray-400">ตั้งค่าเซิร์ฟเวอร์</Link>
    </div>
  );
}

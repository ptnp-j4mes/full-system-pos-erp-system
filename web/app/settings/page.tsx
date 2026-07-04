"use client";
import { useEffect, useState } from "react";
import { apiBase, getUser, logout } from "@/lib/api";

export default function SettingsPage() {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("");
  const user = getUser();
  useEffect(() => { setUrl(apiBase()); }, []);

  async function save() {
    const clean = url.trim().replace(/\/+$/, "");
    setStatus("กำลังทดสอบ...");
    try {
      const res = await fetch(`${clean}/health`);
      if (!(await res.json()).ok) throw new Error();
      localStorage.setItem("apiUrl", clean);
      setStatus("✓ เชื่อมต่อสำเร็จ บันทึกแล้ว");
    } catch {
      setStatus("✗ เชื่อมต่อไม่ได้ ตรวจสอบ URL");
    }
  }

  return (
    <div className="max-w-md mx-auto bg-white rounded-xl shadow p-6 flex flex-col gap-3">
      <h1 className="text-xl font-bold">ตั้งค่า</h1>
      <label className="text-sm text-gray-500">API Server URL (เครื่องแม่ข่ายในร้าน)</label>
      <input value={url} onChange={(e) => setUrl(e.target.value)}
        className="border rounded-lg px-3 py-3" placeholder="http://192.168.1.10:3002" />
      <button onClick={save} className="bg-emerald-600 text-white font-bold rounded-lg py-3">ทดสอบและบันทึก</button>
      {status && <p className="text-center">{status}</p>}
      <hr className="my-2" />
      <a href="/settings/users" className="text-emerald-700 font-semibold">👥 จัดการพนักงานและสิทธิ์ →</a>
      <hr className="my-2" />
      {user ? (
        <>
          <p className="text-sm text-gray-500">เข้าสู่ระบบเป็น: <b>{user.name}</b> ({user.role})</p>
          <button onClick={logout} className="bg-red-600 text-white font-bold rounded-lg py-3">ออกจากระบบ</button>
        </>
      ) : (
        <p className="text-sm text-gray-400">ยังไม่ได้เข้าสู่ระบบ</p>
      )}
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Role = { id: number; name: string; permissions: string[]; _count?: { users: number } };
type User = { id: number; name: string; pin: string; active: boolean; role: Role };

export default function UsersAdminPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [perms, setPerms] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [newUser, setNewUser] = useState({ name: "", pin: "", roleId: 0 });
  const [newRole, setNewRole] = useState("");

  const load = () =>
    Promise.all([api<User[]>("/users"), api<Role[]>("/roles"), api<Record<string, string>>("/permissions")])
      .then(([u, r, p]) => { setUsers(u); setRoles(r); setPerms(p); })
      .catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const act = (fn: () => Promise<any>) => { setErr(""); fn().then(load).catch((e) => setErr(e.message)); };

  return (
    <div className="flex flex-col gap-6">
      {err && <p className="bg-red-100 text-red-700 rounded p-3">{err}</p>}

      <section className="bg-white rounded-xl shadow p-4">
        <h1 className="text-lg font-bold mb-3">พนักงาน</h1>
        <table className="w-full mb-4">
          <thead className="text-left text-gray-500 text-sm border-b">
            <tr><th className="py-1">ชื่อ</th><th>PIN</th><th>บทบาท</th><th>สถานะ</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b">
                <td className="py-2">{u.name}</td>
                <td className="text-gray-500">{u.pin}</td>
                <td>
                  <select value={u.role.id} className="border rounded px-2 py-1"
                    onChange={(e) => act(() => api(`/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ roleId: Number(e.target.value) }) }))}>
                    {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </td>
                <td>
                  <button
                    onClick={() => act(() => api(`/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ active: !u.active }) }))}
                    className={`px-3 py-1 rounded-full text-sm font-semibold ${u.active ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-500"}`}>
                    {u.active ? "ใช้งาน" : "ปิด"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex gap-2">
          <input className="border rounded-lg px-3 py-2 flex-1" placeholder="ชื่อพนักงานใหม่"
            value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
          <input className="border rounded-lg px-3 py-2 w-28" placeholder="PIN" maxLength={8}
            value={newUser.pin} onChange={(e) => setNewUser({ ...newUser, pin: e.target.value })} />
          <select className="border rounded-lg px-2" value={newUser.roleId}
            onChange={(e) => setNewUser({ ...newUser, roleId: Number(e.target.value) })}>
            <option value={0}>เลือกบทบาท</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button
            disabled={!newUser.name || newUser.pin.length < 4 || !newUser.roleId}
            onClick={() => act(async () => { await api("/users", { method: "POST", body: JSON.stringify(newUser) }); setNewUser({ name: "", pin: "", roleId: 0 }); })}
            className="bg-emerald-600 disabled:bg-gray-300 text-white font-bold rounded-lg px-4">+ เพิ่ม</button>
        </div>
      </section>

      <section className="bg-white rounded-xl shadow p-4">
        <h1 className="text-lg font-bold mb-3">บทบาทและสิทธิ์</h1>
        <div className="flex flex-col gap-4">
          {roles.map((r) => (
            <div key={r.id} className="border rounded-lg p-3">
              <p className="font-bold mb-2">{r.name} <span className="text-sm text-gray-400 font-normal">({r._count?.users ?? 0} คน)</span></p>
              <div className="flex flex-wrap gap-3">
                {Object.entries(perms).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-1.5 text-sm">
                    <input type="checkbox" checked={r.permissions.includes(key)}
                      onChange={(e) => {
                        const permissions = e.target.checked
                          ? [...r.permissions, key]
                          : r.permissions.filter((p) => p !== key);
                        act(() => api(`/roles/${r.id}`, { method: "PATCH", body: JSON.stringify({ permissions }) }));
                      }} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-4">
          <input className="border rounded-lg px-3 py-2 flex-1" placeholder="ชื่อบทบาทใหม่ เช่น พนักงานสต็อก"
            value={newRole} onChange={(e) => setNewRole(e.target.value)} />
          <button disabled={!newRole}
            onClick={() => act(async () => { await api("/roles", { method: "POST", body: JSON.stringify({ name: newRole, permissions: [] }) }); setNewRole(""); })}
            className="bg-emerald-600 disabled:bg-gray-300 text-white font-bold rounded-lg px-4">+ เพิ่มบทบาท</button>
        </div>
      </section>
    </div>
  );
}

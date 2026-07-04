export function apiBase() {
  // runtime override for Android/tablet builds pointing at shop server
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("apiUrl");
    if (saved) return saved;
  }
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002";
}

export function getUser(): { id: number; name: string; role: string } | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(localStorage.getItem("user") ?? "null"); } catch { return null; }
}

export function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "/login";
}

export async function api<T = any>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/auth")) {
    logout();
    throw new Error("กรุณาเข้าสู่ระบบใหม่");
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "เกิดข้อผิดพลาด");
  return data;
}

export const baht = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

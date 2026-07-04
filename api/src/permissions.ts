export const PERMISSIONS: Record<string, string> = {
  pos: "ขายหน้าร้าน เปิด/ปิดกะ ดูสินค้า",
  "products.manage": "เพิ่ม/แก้ไขสินค้า",
  reports: "ดูรายงานยอดขายและกำไร",
  "branches.manage": "จัดการสาขา",
  "users.manage": "จัดการผู้ใช้ บทบาท และสิทธิ์",
};

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS);

export function need(perms: string[], key: string) {
  if (!perms.includes(key)) throw new Error("forbidden");
}

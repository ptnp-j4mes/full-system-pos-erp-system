import { db } from "../src/db";

const products = [
  { sku: "P001", name: "น้ำดื่มคริสตัล 600ml", price: 7, cost: 5, stockQty: 120, category: "เครื่องดื่ม",
    barcodes: [
      { barcode: "8850999320007", unitLabel: "ขวด", unitQty: 1 },
      { barcode: "8850999320014", unitLabel: "แพ็ก 12", unitQty: 12, price: 75 },
    ] },
  { sku: "P002", name: "มาม่าหมูสับ", price: 8, cost: 6, stockQty: 200, category: "อาหารแห้ง",
    barcodes: [{ barcode: "8850987101014", unitLabel: "ซอง", unitQty: 1 }] },
  { sku: "P003", name: "โค้ก 325ml กระป๋อง", price: 15, cost: 12, stockQty: 48, category: "เครื่องดื่ม",
    barcodes: [
      { barcode: "8851959132015", unitLabel: "กระป๋อง", unitQty: 1 },
      { barcode: "8851959132022", unitLabel: "แพ็ก 6", unitQty: 6, price: 85 },
    ] },
  { sku: "P004", name: "ข้าวหอมมะลิ (กก.)", price: 45, cost: 38, stockQty: 50, unit: "กก.", category: "ของสด",
    barcodes: [{ barcode: "1000001", unitLabel: "กก.", unitQty: 1 }] },
  { sku: "P005", name: "ทิชชู่ซิลค์ 6 ม้วน", price: 59, cost: 46, stockQty: 24, category: "ของใช้",
    barcodes: [{ barcode: "8850111222333", unitLabel: "แพ็ก", unitQty: 1 }] },
];

await db.branch.upsert({
  where: { code: "HQ" },
  update: {},
  create: { code: "HQ", name: "สำนักงานใหญ่" },
});

const roleDefs: [string, string[]][] = [
  ["owner", ["pos", "products.manage", "reports", "branches.manage", "users.manage"]],
  ["manager", ["pos", "products.manage", "reports", "branches.manage"]],
  ["cashier", ["pos"]],
];
const roles: Record<string, number> = {};
for (const [name, permissions] of roleDefs) {
  const r = await db.role.upsert({ where: { name }, update: { permissions }, create: { name, permissions } });
  roles[name] = r.id;
}

await db.user.upsert({
  where: { pin: "1234" },
  update: { roleId: roles.owner },
  create: { name: "เจ้าของร้าน", pin: "1234", roleId: roles.owner },
});
await db.user.upsert({
  where: { pin: "1111" },
  update: { roleId: roles.cashier },
  create: { name: "แคชเชียร์ 1", pin: "1111", roleId: roles.cashier },
});
for (const p of products) {
  const { barcodes, ...data } = p;
  await db.product.upsert({
    where: { sku: p.sku },
    update: {},
    create: { ...data, barcodes: { create: barcodes } },
  });
}
console.log("Seeded: 3 roles, 2 users (PIN 1234 owner, 1111 cashier), 5 products, HQ branch");
await db.$disconnect();

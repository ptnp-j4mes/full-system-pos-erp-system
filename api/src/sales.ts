import { db } from "./db";

export type SaleInput = {
  shiftId: number;
  lines: { barcode: string; qty: number }[];
  payments: { method: "cash" | "promptpay" | "transfer"; amount: number; reference?: string }[];
};

const VAT_RATE = 0.07;

export async function createSale(input: SaleInput) {
  if (!input.lines.length) throw new Error("บิลว่าง: ไม่มีรายการสินค้า");
  if (!input.payments.length) throw new Error("ไม่มีรายการชำระเงิน");
  for (const l of input.lines) if (!(l.qty > 0)) throw new Error(`จำนวนไม่ถูกต้อง: ${l.barcode}`);
  for (const p of input.payments) if (!(p.amount > 0)) throw new Error("ยอดชำระต้องมากกว่า 0");

  return db.$transaction(async (tx) => {
    const shift = await tx.cashierShift.findUnique({ where: { id: input.shiftId } });
    if (!shift || shift.closedAt) throw new Error("ไม่มีกะที่เปิดอยู่");

    let subtotal = 0;
    const lineData = [];
    for (const l of input.lines) {
      const bc = await tx.productBarcode.findUnique({
        where: { barcode: l.barcode },
        include: { product: true },
      });
      if (!bc) throw new Error(`ไม่พบ barcode: ${l.barcode}`);
      const unitPrice = bc.price ?? bc.product.price * bc.unitQty;
      const baseQty = l.qty * bc.unitQty;
      const lineTotal = unitPrice * l.qty;
      subtotal += lineTotal;
      lineData.push({
        productId: bc.productId,
        name: bc.product.name,
        unitLabel: bc.unitLabel,
        qty: l.qty,
        baseQty,
        unitPrice,
        lineTotal,
        unitCost: bc.product.cost * bc.unitQty,
        vatable: bc.product.vatable,
      });
    }

    const total = Math.round(subtotal * 100) / 100;
    const paid = input.payments.reduce((s, p) => s + p.amount, 0);
    if (paid < total - 0.001) throw new Error(`ยอดชำระไม่พอ: ต้องการ ${total} ได้รับ ${paid}`);
    const change = Math.round((paid - total) * 100) / 100;
    // prices are VAT-inclusive (Thai retail norm) → extract 7/107 on vatable lines
    const vatableTotal = lineData.filter((l) => l.vatable).reduce((s, l) => s + l.lineTotal, 0);
    const vatAmount = Math.round(((vatableTotal * VAT_RATE) / (1 + VAT_RATE)) * 100) / 100;

    // ponytail: per-day counter, safe for single terminal; RunningNumber table when multi-terminal
    const today = new Date();
    const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const seq = (await tx.sale.count({ where: { createdAt: { gte: dayStart } } })) + 1;
    const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
    const docNo = `POS-${ymd}-${String(seq).padStart(4, "0")}`;

    const sale = await tx.sale.create({
      data: {
        docNo,
        shiftId: input.shiftId,
        subtotal: total,
        vatAmount,
        total,
        received: paid,
        change,
        lines: { create: lineData.map(({ vatable, ...l }) => l) },
        payments: { create: input.payments },
      },
      include: { lines: true, payments: true },
    });

    // deduct stock immediately + audit movement (acceptance criteria #3, #5)
    for (const l of lineData) {
      await tx.product.update({
        where: { id: l.productId },
        data: { stockQty: { decrement: l.baseQty } },
      });
      await tx.inventoryMovement.create({
        data: { productId: l.productId, type: "sale", qtyChange: -l.baseQty, refType: "sale", refId: sale.id },
      });
    }

    return sale;
  });
}

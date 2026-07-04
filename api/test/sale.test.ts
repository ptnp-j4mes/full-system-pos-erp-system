// money path check: sale creates doc, deducts stock in base units, writes audit movement
import { test, expect } from "bun:test";
import { db } from "../src/db";
import { createSale } from "../src/sales";

test("pack barcode sale deducts base units + audit movement", async () => {
  const role = await db.role.upsert({
    where: { name: "test" },
    update: {},
    create: { name: "test", permissions: ["pos"] },
  });
  const user = await db.user.upsert({
    where: { pin: "9999" },
    update: {},
    create: { name: "test", pin: "9999", roleId: role.id },
  });
  await db.cashierShift.updateMany({ where: { closedAt: null }, data: { closedAt: new Date() } });
  const shift = await db.cashierShift.create({ data: { userId: user.id, openingCash: 500 } });

  const before = await db.productBarcode.findUniqueOrThrow({
    where: { barcode: "8850999320014" }, // pack of 12, price 75
    include: { product: true },
  });

  const sale = await createSale({
    shiftId: shift.id,
    lines: [{ barcode: "8850999320014", qty: 1 }],
    payments: [{ method: "cash", amount: 100 }],
  });

  expect(sale.total).toBe(75);
  expect(sale.change).toBe(25);
  expect(sale.docNo).toMatch(/^POS-\d{8}-\d{4}$/);
  expect(sale.vatAmount).toBeCloseTo((75 * 0.07) / 1.07, 2);

  const after = await db.product.findUniqueOrThrow({ where: { id: before.productId } });
  expect(after.stockQty).toBe(before.product.stockQty - 12);

  const move = await db.inventoryMovement.findFirst({
    where: { refType: "sale", refId: sale.id },
  });
  expect(move?.qtyChange).toBe(-12);

  // underpayment must fail
  expect(
    createSale({
      shiftId: shift.id,
      lines: [{ barcode: "8850987101014", qty: 2 }],
      payments: [{ method: "cash", amount: 10 }],
    })
  ).rejects.toThrow();

  await db.cashierShift.update({ where: { id: shift.id }, data: { closedAt: new Date() } });
});

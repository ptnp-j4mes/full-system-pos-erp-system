import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import { jwt } from "@elysiajs/jwt";
import { db } from "./db";
import { createSale } from "./sales";
import { PERMISSIONS, ALL_PERMISSIONS, need } from "./permissions";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 16) throw new Error("JWT_SECRET must be set (>=16 chars)");

const jwtPlugin = jwt({ name: "jwt", secret: JWT_SECRET, exp: "12h" });

// ponytail: global login limiter (10 fails/min) — per-IP buckets when exposed beyond shop LAN
let loginFails = 0;
let loginWindow = Date.now();

const publicRoutes = new Elysia()
  .get("/health", () => ({ ok: true }))
  .post(
    "/auth/login",
    async ({ body, jwt }) => {
      if (Date.now() - loginWindow > 60_000) { loginFails = 0; loginWindow = Date.now(); }
      if (loginFails >= 10) throw new Error("พยายามเข้าสู่ระบบบ่อยเกินไป รอ 1 นาที");
      const user = await db.user.findFirst({ where: { pin: body.pin, active: true }, include: { role: true } });
      if (!user) { loginFails++; throw new Error("PIN ไม่ถูกต้อง"); }
      loginFails = 0;
      const token = await jwt.sign({ sub: String(user.id) });
      return {
        token,
        user: { id: user.id, name: user.name, role: user.role.name, permissions: user.role.permissions },
      };
    },
    { body: t.Object({ pin: t.String({ minLength: 4, maxLength: 8 }) }) }
  );

const authed = new Elysia()
  // fetch role per request → permission edits/revokes apply immediately, no stale JWT claims
  .derive({ as: "scoped" }, async ({ jwt, headers }) => {
    const token = headers.authorization?.startsWith("Bearer ") ? headers.authorization.slice(7) : null;
    const payload = token ? await jwt.verify(token) : false;
    if (!payload) throw new Error("unauthorized");
    const user = await db.user.findUnique({ where: { id: Number(payload.sub) }, include: { role: true } });
    if (!user || !user.active) throw new Error("unauthorized");
    return { userId: user.id, perms: user.role.permissions };
  })

  // --- admin: users / roles / permissions ---
  .get("/permissions", ({ perms }) => {
    need(perms, "users.manage");
    return PERMISSIONS;
  })
  .get("/users", async ({ perms }) => {
    need(perms, "users.manage");
    return db.user.findMany({ include: { role: true }, orderBy: { id: "asc" } });
  })
  .post(
    "/users",
    async ({ body, perms }) => {
      need(perms, "users.manage");
      return db.user.create({ data: body, include: { role: true } });
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        pin: t.String({ minLength: 4, maxLength: 8 }),
        roleId: t.Number(),
      }),
    }
  )
  .patch(
    "/users/:id",
    async ({ params, body, perms, userId }) => {
      need(perms, "users.manage");
      const id = Number(params.id);
      if (id === userId && body.active === false) throw new Error("ปิดการใช้งานบัญชีตัวเองไม่ได้");
      return db.user.update({ where: { id }, data: body, include: { role: true } });
    },
    {
      body: t.Object({
        name: t.Optional(t.String({ minLength: 1 })),
        pin: t.Optional(t.String({ minLength: 4, maxLength: 8 })),
        roleId: t.Optional(t.Number()),
        active: t.Optional(t.Boolean()),
      }),
    }
  )
  .get("/roles", async ({ perms }) => {
    need(perms, "users.manage");
    return db.role.findMany({ include: { _count: { select: { users: true } } }, orderBy: { id: "asc" } });
  })
  .post(
    "/roles",
    async ({ body, perms }) => {
      need(perms, "users.manage");
      const bad = body.permissions.filter((p) => !ALL_PERMISSIONS.includes(p));
      if (bad.length) throw new Error(`สิทธิ์ไม่ถูกต้อง: ${bad.join(", ")}`);
      return db.role.create({ data: body });
    },
    { body: t.Object({ name: t.String({ minLength: 1 }), permissions: t.Array(t.String()) }) }
  )
  .patch(
    "/roles/:id",
    async ({ params, body, perms, userId }) => {
      need(perms, "users.manage");
      if (body.permissions) {
        const bad = body.permissions.filter((p) => !ALL_PERMISSIONS.includes(p));
        if (bad.length) throw new Error(`สิทธิ์ไม่ถูกต้อง: ${bad.join(", ")}`);
        // don't let admin saw off the branch they sit on
        const me = await db.user.findUnique({ where: { id: userId } });
        if (me?.roleId === Number(params.id) && !body.permissions.includes("users.manage"))
          throw new Error("ถอดสิทธิ์จัดการผู้ใช้ออกจากบทบาทตัวเองไม่ได้");
      }
      return db.role.update({ where: { id: Number(params.id) }, data: body });
    },
    {
      body: t.Object({
        name: t.Optional(t.String({ minLength: 1 })),
        permissions: t.Optional(t.Array(t.String())),
      }),
    }
  )

  // --- branches ---
  .get("/branches", () =>
    db.branch.findMany({
      where: { active: true },
      include: { parent: { select: { id: true, code: true, name: true } }, children: { select: { id: true, code: true, name: true } } },
      orderBy: { id: "asc" },
    })
  )
  .post(
    "/branches",
    async ({ body, perms }) => {
      need(perms, "branches.manage");
      if (body.parentId != null) {
        const parent = await db.branch.findUnique({ where: { id: body.parentId } });
        if (!parent) throw new Error("ไม่พบสาขาแม่");
      }
      return db.branch.create({ data: body, include: { parent: true } });
    },
    {
      body: t.Object({
        code: t.String({ minLength: 1 }),
        name: t.String({ minLength: 1 }),
        parentId: t.Optional(t.Number()),
      }),
    }
  )
  .patch(
    "/branches/:id",
    async ({ params, body, perms }) => {
      need(perms, "branches.manage");
      const id = Number(params.id);
      if (body.parentId != null) {
        if (body.parentId === id) throw new Error("สาขาเป็นแม่ของตัวเองไม่ได้");
        // walk up from new parent — reject if it loops back to this branch
        let cur: number | null = body.parentId;
        while (cur != null) {
          if (cur === id) throw new Error("ตั้งสาขาลูกเป็นสาขาแม่ไม่ได้ (วนลูป)");
          const p: { parentId: number | null } | null = await db.branch.findUnique({
            where: { id: cur },
            select: { parentId: true },
          });
          if (!p) throw new Error("ไม่พบสาขาแม่");
          cur = p.parentId;
        }
      }
      return db.branch.update({ where: { id }, data: body, include: { parent: true, children: true } });
    },
    {
      body: t.Object({
        code: t.Optional(t.String({ minLength: 1 })),
        name: t.Optional(t.String({ minLength: 1 })),
        parentId: t.Optional(t.Nullable(t.Number())),
        active: t.Optional(t.Boolean()),
      }),
    }
  )

  // --- products ---
  .get("/products", ({ query, perms }) => {
    need(perms, "pos");
    return db.product.findMany({
      where: query.q
        ? { active: true, OR: [{ name: { contains: query.q } }, { sku: { contains: query.q } }] }
        : { active: true },
      include: { barcodes: true },
      orderBy: { name: "asc" },
      take: 100,
    });
  })
  .post(
    "/products",
    ({ body, perms }) => {
      need(perms, "products.manage");
      return db.product.create({
        data: {
          sku: body.sku,
          name: body.name,
          price: body.price,
          cost: body.cost ?? 0,
          unit: body.unit ?? "ชิ้น",
          stockQty: body.stockQty ?? 0,
          category: body.category,
          barcodes: {
            create: (body.barcodes ?? []).map((b) => ({
              barcode: b.barcode,
              unitLabel: b.unitLabel ?? body.unit ?? "ชิ้น",
              unitQty: b.unitQty ?? 1,
              price: b.price,
            })),
          },
        },
        include: { barcodes: true },
      });
    },
    {
      body: t.Object({
        sku: t.String({ minLength: 1 }),
        name: t.String({ minLength: 1 }),
        price: t.Number({ minimum: 0 }),
        cost: t.Optional(t.Number({ minimum: 0 })),
        unit: t.Optional(t.String()),
        stockQty: t.Optional(t.Number()),
        category: t.Optional(t.String()),
        barcodes: t.Optional(
          t.Array(
            t.Object({
              barcode: t.String({ minLength: 1 }),
              unitLabel: t.Optional(t.String()),
              unitQty: t.Optional(t.Number({ exclusiveMinimum: 0 })),
              price: t.Optional(t.Number({ minimum: 0 })),
            })
          )
        ),
      }),
    }
  )
  .get("/barcode/:code", async ({ params, perms }) => {
    need(perms, "pos");
    const bc = await db.productBarcode.findUnique({
      where: { barcode: params.code },
      include: { product: true },
    });
    if (!bc) throw new Error("ไม่พบสินค้า");
    return {
      barcode: bc.barcode,
      productId: bc.productId,
      name: bc.product.name,
      unitLabel: bc.unitLabel,
      unitQty: bc.unitQty,
      price: bc.price ?? bc.product.price * bc.unitQty,
      stockQty: bc.product.stockQty,
    };
  })

  // --- shifts ---
  .get("/shifts/current", ({ perms }) => {
    need(perms, "pos");
    return db.cashierShift.findFirst({ where: { closedAt: null }, include: { user: { select: { id: true, name: true } } } });
  })
  .post(
    "/shifts/open",
    async ({ body, userId, perms }) => {
      need(perms, "pos");
      const open = await db.cashierShift.findFirst({ where: { closedAt: null } });
      if (open) throw new Error("มีกะเปิดค้างอยู่ ต้องปิดกะก่อน");
      return db.cashierShift.create({
        data: { userId, openingCash: body.openingCash },
        include: { user: { select: { id: true, name: true } } },
      });
    },
    { body: t.Object({ openingCash: t.Number({ minimum: 0 }) }) }
  )
  .post(
    "/shifts/close",
    async ({ body, perms }) => {
      need(perms, "pos");
      const shift = await db.cashierShift.findFirst({
        where: { closedAt: null },
        include: { sales: { where: { status: "completed" }, include: { payments: true } } },
      });
      if (!shift) throw new Error("ไม่มีกะที่เปิดอยู่");
      const cashSales = shift.sales
        .flatMap((s) => s.payments)
        .filter((p) => p.method === "cash")
        .reduce((s, p) => s + p.amount, 0);
      const changeGiven = shift.sales.reduce((s, x) => s + x.change, 0);
      const expectedCash = shift.openingCash + cashSales - changeGiven;
      return db.cashierShift.update({
        where: { id: shift.id },
        data: { closedAt: new Date(), closingCash: body.closingCash, expectedCash },
      });
    },
    { body: t.Object({ closingCash: t.Number({ minimum: 0 }) }) }
  )

  // --- sales ---
  .post(
    "/sales",
    ({ body, perms }) => {
      need(perms, "pos");
      return createSale(body as Parameters<typeof createSale>[0]);
    },
    {
      body: t.Object({
        shiftId: t.Number(),
        lines: t.Array(t.Object({ barcode: t.String(), qty: t.Number() }), { minItems: 1 }),
        payments: t.Array(
          t.Object({
            method: t.Union([t.Literal("cash"), t.Literal("promptpay"), t.Literal("transfer")]),
            amount: t.Number(),
            reference: t.Optional(t.String()),
          }),
          { minItems: 1 }
        ),
      }),
    }
  )
  .get("/sales/:id", async ({ params, perms }) => {
    need(perms, "pos");
    const sale = await db.sale.findUnique({
      where: { id: Number(params.id) },
      include: { lines: true, payments: true, shift: { include: { user: { select: { id: true, name: true } } } } },
    });
    if (!sale) throw new Error("ไม่พบบิล");
    return sale;
  })

  // --- reports ---
  .get("/reports/daily", async ({ query, perms }) => {
    need(perms, "reports");
    const d = query.date ? new Date(query.date) : new Date();
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const end = new Date(start.getTime() + 86400000);
    const sales = await db.sale.findMany({
      where: { createdAt: { gte: start, lt: end }, status: "completed" },
      include: { lines: true, payments: true },
    });
    const total = sales.reduce((s, x) => s + x.total, 0);
    const cogs = sales.flatMap((s) => s.lines).reduce((s, l) => s + l.unitCost * l.qty, 0);
    const byMethod: Record<string, number> = {};
    for (const p of sales.flatMap((s) => s.payments)) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
    const lowStock = await db.product.findMany({ where: { active: true, stockQty: { lte: 5 } }, take: 20 });
    return {
      date: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
      billCount: sales.length,
      total,
      grossProfit: total - cogs,
      avgBasket: sales.length ? total / sales.length : 0,
      byMethod,
      lowStock,
    };
  });

const app = new Elysia()
  .use(cors())
  .use(jwtPlugin)
  .onError(({ error, set }) => {
    let msg = error instanceof Error ? error.message : String(error);
    if (msg.includes("Unique constraint")) msg = "ข้อมูลซ้ำ (เช่น PIN หรือรหัสถูกใช้แล้ว)";
    set.status = msg === "unauthorized" ? 401 : msg === "forbidden" ? 403 : 400;
    if (msg === "forbidden") msg = "ไม่มีสิทธิ์ทำรายการนี้";
    return { error: msg };
  })
  .use(publicRoutes)
  .use(authed)
  .listen(Number(process.env.PORT) || 3002); // ponytail: 3002 because 3001 is taken by another local app (FarmHUB)

console.log(`Showhuay API running at http://localhost:${app.server?.port}`);

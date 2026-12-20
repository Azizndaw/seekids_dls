import { Hono } from 'hono';
import { getDB } from '../utils/db';
import type { JWTPayload } from '../utils/jwt';

type Env = {
    Bindings: { DB: D1Database; DB_2026?: D1Database };
    Variables: { user: JWTPayload };
};

const cantine = new Hono<Env>();

const VALID_CATEGORIES = ['ENTREE', 'PLAT', 'ACCOMPAGNEMENT', 'DESSERT', 'BOISSON'] as const;
const VALID_STATUSES = ['CONFIRMED', 'PREPARED', 'SERVED', 'CANCELLED'] as const;
const VALID_PAYMENT_STATUSES = ['NON_PAYE', 'PAYE'] as const;

const initializedDBs = new WeakSet<object>();

async function ensureCantineTables(db: D1Database) {
    if (initializedDBs.has(db as unknown as object)) return;

    await db.prepare(`
        CREATE TABLE IF NOT EXISTS "CantineMenu" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "schoolId" TEXT NOT NULL,
            "date" TEXT NOT NULL,
            "title" TEXT NOT NULL,
            "description" TEXT,
            "cutoffTime" TEXT NOT NULL DEFAULT '09:00',
            "isPublished" INTEGER NOT NULL DEFAULT 1,
            "notes" TEXT,
            "createdBy" TEXT,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `).run();

    await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS "CantineMenu_schoolId_date_key" ON "CantineMenu"("schoolId", "date")`).run();
    await db.prepare(`CREATE INDEX IF NOT EXISTS "CantineMenu_schoolId_date_idx" ON "CantineMenu"("schoolId", "date")`).run();

    await db.prepare(`
        CREATE TABLE IF NOT EXISTS "CantineMenuItem" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "menuId" TEXT NOT NULL,
            "schoolId" TEXT NOT NULL,
            "category" TEXT NOT NULL,
            "name" TEXT NOT NULL,
            "description" TEXT,
            "price" REAL NOT NULL DEFAULT 0,
            "calories" INTEGER,
            "allergens" TEXT NOT NULL DEFAULT '[]',
            "tags" TEXT NOT NULL DEFAULT '[]',
            "imageEmoji" TEXT DEFAULT '🍽️',
            "isAvailable" INTEGER NOT NULL DEFAULT 1,
            "sortOrder" INTEGER NOT NULL DEFAULT 0,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `).run();

    await db.prepare(`CREATE INDEX IF NOT EXISTS "CantineMenuItem_menuId_idx" ON "CantineMenuItem"("menuId")`).run();

    await db.prepare(`
        CREATE TABLE IF NOT EXISTS "CantineOrder" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "schoolId" TEXT NOT NULL,
            "menuId" TEXT NOT NULL,
            "date" TEXT NOT NULL,
            "studentId" TEXT NOT NULL,
            "parentId" TEXT NOT NULL,
            "classeId" TEXT,
            "studentNom" TEXT,
            "studentPrenom" TEXT,
            "classeLabel" TEXT,
            "parentNom" TEXT,
            "parentPrenom" TEXT,
            "parentTelephone" TEXT,
            "entreeId" TEXT,
            "platId" TEXT,
            "accompagnementId" TEXT,
            "dessertId" TEXT,
            "boissonId" TEXT,
            "selectedItemsJson" TEXT NOT NULL DEFAULT '[]',
            "totalPrice" REAL NOT NULL DEFAULT 0,
            "allergies" TEXT,
            "dietaryNote" TEXT,
            "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
            "paymentStatus" TEXT NOT NULL DEFAULT 'NON_PAYE',
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `).run();

    await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS "CantineOrder_schoolId_studentId_date_key" ON "CantineOrder"("schoolId", "studentId", "date")`).run();
    await db.prepare(`CREATE INDEX IF NOT EXISTS "CantineOrder_schoolId_date_idx" ON "CantineOrder"("schoolId", "date")`).run();
    await db.prepare(`CREATE INDEX IF NOT EXISTS "CantineOrder_parentId_idx" ON "CantineOrder"("parentId")`).run();
    await db.prepare(`CREATE INDEX IF NOT EXISTS "CantineOrder_studentId_idx" ON "CantineOrder"("studentId")`).run();

    initializedDBs.add(db as unknown as object);
}

function safeParseArray(value: unknown): any[] {
    if (Array.isArray(value)) return value;
    if (typeof value !== 'string' || !value.trim()) return [];
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function isAdminUser(user?: JWTPayload): boolean {
    if (!user?.role) return false;
    const roles = Array.isArray(user.role) ? user.role : [user.role];
    return roles.some((r) => {
        const upper = String(r).toUpperCase();
        return upper === 'ADMIN' || upper === 'ADMINISTRATION';
    });
}

function formatMenuItem(item: any) {
    return {
        ...item,
        price: Number(item.price || 0),
        calories: item.calories !== null && item.calories !== undefined ? Number(item.calories) : null,
        allergens: safeParseArray(item.allergens),
        tags: safeParseArray(item.tags),
        isAvailable: item.isAvailable === 1 || item.isAvailable === true,
        sortOrder: Number(item.sortOrder || 0),
    };
}

function formatOrder(order: any) {
    return {
        ...order,
        totalPrice: Number(order.totalPrice || 0),
        selectedItems: safeParseArray(order.selectedItemsJson),
        studentName: `${order.studentPrenom || order.liveStudentPrenom || ''} ${order.studentNom || order.liveStudentNom || ''}`.trim() || 'Élève inconnu',
        parentName: `${order.parentPrenom || order.liveParentPrenom || ''} ${order.parentNom || order.liveParentNom || ''}`.trim() || 'Parent inconnu',
        parentPhone: order.parentTelephone || order.liveParentTelephone || '',
        classeLabel: order.classeLabel || [order.liveClasseNiveau, order.liveClasseNom].filter(Boolean).join(' ') || 'Non définie',
    };
}

function formatDateFr(dateStr: string): string {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function isPastCutoff(dateStr: string, cutoffTime = '09:00'): boolean {
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    if (dateStr < todayIso) return true;
    if (dateStr > todayIso) return false;
    const [hh, mm] = (cutoffTime || '09:00').split(':').map((n) => parseInt(n, 10) || 0);
    const cutoffMinutes = hh * 60 + mm;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    return currentMinutes > cutoffMinutes;
}

async function notifySchoolAdmins(
    db: D1Database,
    schoolId: string,
    senderId: string,
    content: string,
    urgent: boolean
) {
    try {
        const { results: admins } = await db.prepare(
            `SELECT DISTINCT u.id
             FROM AppUser u
             INNER JOIN UserRole ur ON u.id = ur.userId
             INNER JOIN Role r ON ur.roleId = r.id
             WHERE u.schoolId = ? AND (UPPER(r.name) = 'ADMIN' OR UPPER(r.name) = 'ADMINISTRATION')`
        ).bind(schoolId).all();

        for (const admin of admins || []) {
            const notifId = crypto.randomUUID();
            await db.prepare(
                `INSERT INTO Notification (id, senderId, receiverId, receiverType, type, urgent, content, schoolId, opened, time)
                 VALUES (?, ?, ?, 'ADMIN', 'cantine', ?, ?, ?, 0, datetime('now'))`
            ).bind(notifId, senderId, (admin as any).id, urgent ? 1 : 0, content, schoolId).run();
        }
    } catch (err) {
        console.error('Failed to notify admins for cantine order:', err);
    }
}

async function getEnrichedMenus(db: D1Database, schoolId: string, menus: any[]) {
    if (!menus || menus.length === 0) return [];
    const menuIds = menus.map((m) => m.id);
    const placeholders = menuIds.map(() => '?').join(',');

    const { results: items } = await db.prepare(
        `SELECT * FROM CantineMenuItem WHERE menuId IN (${placeholders}) ORDER BY sortOrder ASC, createdAt ASC`
    ).bind(...menuIds).all();

    const { results: orderCounts } = await db.prepare(
        `SELECT menuId,
                COUNT(*) as totalOrders,
                SUM(CASE WHEN status != 'CANCELLED' THEN 1 ELSE 0 END) as activeOrders
         FROM CantineOrder
         WHERE schoolId = ? AND menuId IN (${placeholders})
         GROUP BY menuId`
    ).bind(schoolId, ...menuIds).all();

    const itemsByMenu = new Map<string, any[]>();
    for (const item of items || []) {
        const key = (item as any).menuId;
        if (!itemsByMenu.has(key)) itemsByMenu.set(key, []);
        itemsByMenu.get(key)!.push(formatMenuItem(item));
    }

    const countsByMenu = new Map<string, { totalOrders: number; activeOrders: number }>();
    for (const row of orderCounts || []) {
        countsByMenu.set((row as any).menuId, {
            totalOrders: Number((row as any).totalOrders || 0),
            activeOrders: Number((row as any).activeOrders || 0),
        });
    }

    return menus.map((m) => {
        const counts = countsByMenu.get(m.id) || { totalOrders: 0, activeOrders: 0 };
        return {
            ...m,
            isPublished: m.isPublished === 1 || m.isPublished === true,
            items: itemsByMenu.get(m.id) || [],
            orderCount: counts.activeOrders,
            totalOrderCount: counts.totalOrders,
        };
    });
}

// ============================================================================
// MENUS
// ============================================================================

// GET /api/schools/:schoolId/cantine/menus?from=YYYY-MM-DD&to=YYYY-MM-DD&date=YYYY-MM-DD&includeUnpublished=1
cantine.get('/menus', async (c) => {
    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const date = c.req.query('date');
    const from = c.req.query('from');
    const to = c.req.query('to');
    const includeUnpublished = c.req.query('includeUnpublished') === '1' || isAdminUser(c.get('user'));

    let sql = `SELECT * FROM CantineMenu WHERE schoolId = ?`;
    const params: any[] = [schoolId];

    if (!includeUnpublished) {
        sql += ` AND isPublished = 1`;
    }
    if (date) {
        sql += ` AND date = ?`;
        params.push(date);
    } else {
        if (from) {
            sql += ` AND date >= ?`;
            params.push(from);
        }
        if (to) {
            sql += ` AND date <= ?`;
            params.push(to);
        }
    }
    sql += ` ORDER BY date ASC`;

    const { results: menus } = await db.prepare(sql).bind(...params).all();
    const enriched = await getEnrichedMenus(db, schoolId, menus || []);
    return c.json(enriched);
});

// GET /api/schools/:schoolId/cantine/menus/date/:date
cantine.get('/menus/date/:date', async (c) => {
    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const date = c.req.param('date');
    const includeUnpublished = isAdminUser(c.get('user'));

    const menu: any = await db.prepare(
        includeUnpublished
            ? `SELECT * FROM CantineMenu WHERE schoolId = ? AND date = ?`
            : `SELECT * FROM CantineMenu WHERE schoolId = ? AND date = ? AND isPublished = 1`
    ).bind(schoolId, date).first();

    if (!menu) return c.json(null);
    const [enriched] = await getEnrichedMenus(db, schoolId, [menu]);
    return c.json(enriched);
});

// POST /api/schools/:schoolId/cantine/menus (Admin - Create or Upsert menu for a date)
cantine.post('/menus', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const body = await c.req.json();

    const date = String(body.date || '').trim();
    const title = String(body.title || '').trim();
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return c.json({ error: 'Date invalide (format YYYY-MM-DD attendu)' }, 400);
    }
    if (!title) {
        return c.json({ error: 'Le titre du menu est requis' }, 400);
    }

    const items: any[] = Array.isArray(body.items) ? body.items : [];
    const existing: any = await db.prepare(
        `SELECT id FROM CantineMenu WHERE schoolId = ? AND date = ?`
    ).bind(schoolId, date).first();

    const menuId = existing?.id || crypto.randomUUID();
    const isPublished = body.isPublished === false || body.isPublished === 0 ? 0 : 1;
    const cutoffTime = String(body.cutoffTime || '09:00').trim();
    const description = body.description ? String(body.description).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (existing) {
        await db.prepare(
            `UPDATE CantineMenu
             SET title = ?, description = ?, cutoffTime = ?, isPublished = ?, notes = ?, updatedAt = datetime('now')
             WHERE id = ?`
        ).bind(title, description, cutoffTime, isPublished, notes, menuId).run();

        await db.prepare(`DELETE FROM CantineMenuItem WHERE menuId = ?`).bind(menuId).run();
    } else {
        await db.prepare(
            `INSERT INTO CantineMenu (id, schoolId, date, title, description, cutoffTime, isPublished, notes, createdBy, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
        ).bind(menuId, schoolId, date, title, description, cutoffTime, isPublished, notes, user?.userId || null).run();
    }

    for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        const name = String(it?.name || '').trim();
        if (!name) continue;
        const category = VALID_CATEGORIES.includes(it.category) ? it.category : 'PLAT';
        const itemId = it.id && typeof it.id === 'string' && !it.id.startsWith('tmp-') ? it.id : crypto.randomUUID();
        await db.prepare(
            `INSERT INTO CantineMenuItem (id, menuId, schoolId, category, name, description, price, calories, allergens, tags, imageEmoji, isAvailable, sortOrder, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        ).bind(
            itemId,
            menuId,
            schoolId,
            category,
            name,
            it.description ? String(it.description).trim() : null,
            Number(it.price || 0),
            it.calories !== undefined && it.calories !== null && it.calories !== '' ? Number(it.calories) : null,
            JSON.stringify(Array.isArray(it.allergens) ? it.allergens : []),
            JSON.stringify(Array.isArray(it.tags) ? it.tags : []),
            it.imageEmoji ? String(it.imageEmoji) : '🍽️',
            it.isAvailable === false || it.isAvailable === 0 ? 0 : 1,
            it.sortOrder !== undefined ? Number(it.sortOrder) : idx
        ).run();
    }

    const saved: any = await db.prepare(`SELECT * FROM CantineMenu WHERE id = ?`).bind(menuId).first();
    const [enriched] = await getEnrichedMenus(db, schoolId, [saved]);
    return c.json(enriched, existing ? 200 : 201);
});

// PUT /api/schools/:schoolId/cantine/menus/:menuId
cantine.put('/menus/:menuId', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const menuId = c.req.param('menuId');
    const body = await c.req.json();

    const existing: any = await db.prepare(
        `SELECT * FROM CantineMenu WHERE id = ? AND schoolId = ?`
    ).bind(menuId, schoolId).first();
    if (!existing) return c.json({ error: 'Menu introuvable' }, 404);

    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const description = body.description !== undefined ? (body.description ? String(body.description).trim() : null) : existing.description;
    const cutoffTime = body.cutoffTime !== undefined ? String(body.cutoffTime).trim() : existing.cutoffTime;
    const isPublished = body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : existing.isPublished;
    const notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : existing.notes;
    const date = body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : existing.date;

    await db.prepare(
        `UPDATE CantineMenu
         SET date = ?, title = ?, description = ?, cutoffTime = ?, isPublished = ?, notes = ?, updatedAt = datetime('now')
         WHERE id = ? AND schoolId = ?`
    ).bind(date, title, description, cutoffTime, isPublished, notes, menuId, schoolId).run();

    if (Array.isArray(body.items)) {
        await db.prepare(`DELETE FROM CantineMenuItem WHERE menuId = ?`).bind(menuId).run();
        for (let idx = 0; idx < body.items.length; idx++) {
            const it = body.items[idx];
            const name = String(it?.name || '').trim();
            if (!name) continue;
            const category = VALID_CATEGORIES.includes(it.category) ? it.category : 'PLAT';
            const itemId = crypto.randomUUID();
            await db.prepare(
                `INSERT INTO CantineMenuItem (id, menuId, schoolId, category, name, description, price, calories, allergens, tags, imageEmoji, isAvailable, sortOrder, createdAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
            ).bind(
                itemId,
                menuId,
                schoolId,
                category,
                name,
                it.description ? String(it.description).trim() : null,
                Number(it.price || 0),
                it.calories !== undefined && it.calories !== null && it.calories !== '' ? Number(it.calories) : null,
                JSON.stringify(Array.isArray(it.allergens) ? it.allergens : []),
                JSON.stringify(Array.isArray(it.tags) ? it.tags : []),
                it.imageEmoji ? String(it.imageEmoji) : '🍽️',
                it.isAvailable === false || it.isAvailable === 0 ? 0 : 1,
                it.sortOrder !== undefined ? Number(it.sortOrder) : idx
            ).run();
        }
    }

    const updated: any = await db.prepare(`SELECT * FROM CantineMenu WHERE id = ?`).bind(menuId).first();
    const [enriched] = await getEnrichedMenus(db, schoolId, [updated]);
    return c.json(enriched);
});

// POST /api/schools/:schoolId/cantine/menus/:menuId/duplicate
cantine.post('/menus/:menuId/duplicate', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const menuId = c.req.param('menuId');
    const { targetDate } = await c.req.json();

    if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return c.json({ error: 'Date cible invalide' }, 400);
    }

    const source: any = await db.prepare(
        `SELECT * FROM CantineMenu WHERE id = ? AND schoolId = ?`
    ).bind(menuId, schoolId).first();
    if (!source) return c.json({ error: 'Menu source introuvable' }, 404);

    const { results: sourceItems } = await db.prepare(
        `SELECT * FROM CantineMenuItem WHERE menuId = ? ORDER BY sortOrder ASC`
    ).bind(menuId).all();

    const existingTarget: any = await db.prepare(
        `SELECT id FROM CantineMenu WHERE schoolId = ? AND date = ?`
    ).bind(schoolId, targetDate).first();

    const newMenuId = existingTarget?.id || crypto.randomUUID();
    if (existingTarget) {
        await db.prepare(
            `UPDATE CantineMenu
             SET title = ?, description = ?, cutoffTime = ?, isPublished = ?, notes = ?, updatedAt = datetime('now')
             WHERE id = ?`
        ).bind(source.title, source.description, source.cutoffTime, source.isPublished, source.notes, newMenuId).run();
        await db.prepare(`DELETE FROM CantineMenuItem WHERE menuId = ?`).bind(newMenuId).run();
    } else {
        await db.prepare(
            `INSERT INTO CantineMenu (id, schoolId, date, title, description, cutoffTime, isPublished, notes, createdBy, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
        ).bind(newMenuId, schoolId, targetDate, source.title, source.description, source.cutoffTime, source.isPublished, source.notes, user?.userId || null).run();
    }

    for (const it of sourceItems || []) {
        const s = it as any;
        await db.prepare(
            `INSERT INTO CantineMenuItem (id, menuId, schoolId, category, name, description, price, calories, allergens, tags, imageEmoji, isAvailable, sortOrder, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        ).bind(
            crypto.randomUUID(),
            newMenuId,
            schoolId,
            s.category,
            s.name,
            s.description,
            s.price,
            s.calories,
            s.allergens,
            s.tags,
            s.imageEmoji,
            s.isAvailable,
            s.sortOrder
        ).run();
    }

    const saved: any = await db.prepare(`SELECT * FROM CantineMenu WHERE id = ?`).bind(newMenuId).first();
    const [enriched] = await getEnrichedMenus(db, schoolId, [saved]);
    return c.json(enriched, 201);
});

// DELETE /api/schools/:schoolId/cantine/menus/:menuId
cantine.delete('/menus/:menuId', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const menuId = c.req.param('menuId');

    await db.prepare(`DELETE FROM CantineMenuItem WHERE menuId = ? AND schoolId = ?`).bind(menuId, schoolId).run();
    await db.prepare(`DELETE FROM CantineMenu WHERE id = ? AND schoolId = ?`).bind(menuId, schoolId).run();
    return c.json({ message: 'Menu supprimé avec succès' });
});

// ============================================================================
// ORDERS
// ============================================================================

// GET /api/schools/:schoolId/cantine/orders?date=YYYY-MM-DD&from=...&to=...&classeId=...&status=...&search=...
cantine.get('/orders', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const date = c.req.query('date');
    const from = c.req.query('from');
    const to = c.req.query('to');
    const classeId = c.req.query('classeId');
    const status = c.req.query('status');
    const search = (c.req.query('search') || '').trim().toLowerCase();

    let sql = `
        SELECT o.*,
               s.nom as liveStudentNom,
               s.prenom as liveStudentPrenom,
               cl.nom as liveClasseNom,
               cl.niveau as liveClasseNiveau,
               p.nom as liveParentNom,
               p.prenom as liveParentPrenom,
               p.telephone as liveParentTelephone
        FROM CantineOrder o
        LEFT JOIN Student s ON o.studentId = s.id
        LEFT JOIN Classe cl ON COALESCE(o.classeId, s.classeId) = cl.id
        LEFT JOIN AppUser p ON o.parentId = p.id
        WHERE o.schoolId = ?
    `;
    const params: any[] = [schoolId];

    if (date) {
        sql += ` AND o.date = ?`;
        params.push(date);
    } else {
        if (from) {
            sql += ` AND o.date >= ?`;
            params.push(from);
        }
        if (to) {
            sql += ` AND o.date <= ?`;
            params.push(to);
        }
    }
    if (classeId && classeId !== 'ALL') {
        sql += ` AND o.classeId = ?`;
        params.push(classeId);
    }
    if (status && status !== 'ALL') {
        sql += ` AND o.status = ?`;
        params.push(status);
    }

    sql += ` ORDER BY o.createdAt DESC`;

    const { results } = await db.prepare(sql).bind(...params).all();
    let orders = (results || []).map(formatOrder);

    if (search) {
        orders = orders.filter((o) => {
            const haystack = [
                o.studentName,
                o.classeLabel,
                o.parentName,
                o.parentPhone,
                o.allergies,
                o.dietaryNote,
                ...(o.selectedItems || []).map((i: any) => i.name),
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(search);
        });
    }

    // Compute KPIs & Kitchen Breakdown on active (non-cancelled) orders
    const activeOrders = orders.filter((o) => o.status !== 'CANCELLED');
    const summary = {
        totalOrders: orders.length,
        activeOrders: activeOrders.length,
        cancelledOrders: orders.filter((o) => o.status === 'CANCELLED').length,
        confirmedCount: orders.filter((o) => o.status === 'CONFIRMED').length,
        preparedCount: orders.filter((o) => o.status === 'PREPARED').length,
        servedCount: orders.filter((o) => o.status === 'SERVED').length,
        withAllergiesCount: activeOrders.filter((o) => Boolean((o.allergies || '').trim())).length,
        withNotesCount: activeOrders.filter((o) => Boolean((o.dietaryNote || '').trim())).length,
        totalRevenue: activeOrders.reduce((acc, o) => acc + Number(o.totalPrice || 0), 0),
        paidRevenue: activeOrders
            .filter((o) => o.paymentStatus === 'PAYE')
            .reduce((acc, o) => acc + Number(o.totalPrice || 0), 0),
        unpaidCount: activeOrders.filter((o) => o.paymentStatus !== 'PAYE').length,
        paidCount: activeOrders.filter((o) => o.paymentStatus === 'PAYE').length,
    };

    const dishMap = new Map<string, { itemId: string; name: string; category: string; imageEmoji: string; count: number; totalPrice: number; orders: { studentName: string; classeLabel: string; allergies: string | null }[] }>();
    const classMap = new Map<string, { classeId: string; classeLabel: string; total: number; confirmed: number; prepared: number; served: number; allergies: number; revenue: number; dishes: Record<string, number> }>();

    for (const o of activeOrders) {
        const classKey = o.classeId || o.classeLabel || 'autre';
        if (!classMap.has(classKey)) {
            classMap.set(classKey, {
                classeId: o.classeId || '',
                classeLabel: o.classeLabel || 'Non définie',
                total: 0,
                confirmed: 0,
                prepared: 0,
                served: 0,
                allergies: 0,
                revenue: 0,
                dishes: {},
            });
        }
        const classEntry = classMap.get(classKey)!;
        classEntry.total += 1;
        if (o.status === 'CONFIRMED') classEntry.confirmed += 1;
        if (o.status === 'PREPARED') classEntry.prepared += 1;
        if (o.status === 'SERVED') classEntry.served += 1;
        if ((o.allergies || '').trim()) classEntry.allergies += 1;
        classEntry.revenue += Number(o.totalPrice || 0);

        for (const item of o.selectedItems || []) {
            const dishKey = `${item.category}::${item.id || item.name}`;
            if (!dishMap.has(dishKey)) {
                dishMap.set(dishKey, {
                    itemId: item.id || item.name,
                    name: item.name,
                    category: item.category,
                    imageEmoji: item.imageEmoji || '🍽️',
                    count: 0,
                    totalPrice: 0,
                    orders: [],
                });
            }
            const dEntry = dishMap.get(dishKey)!;
            dEntry.count += 1;
            dEntry.totalPrice += Number(item.price || 0);
            dEntry.orders.push({
                studentName: o.studentName,
                classeLabel: o.classeLabel,
                allergies: o.allergies || null,
            });

            classEntry.dishes[item.name] = (classEntry.dishes[item.name] || 0) + 1;
        }
    }

    const kitchenTotals = Array.from(dishMap.values()).sort((a, b) => {
        const catDiff = VALID_CATEGORIES.indexOf(a.category as any) - VALID_CATEGORIES.indexOf(b.category as any);
        if (catDiff !== 0) return catDiff;
        return b.count - a.count;
    });

    const byClass = Array.from(classMap.values()).sort((a, b) => b.total - a.total);

    return c.json({
        orders,
        summary,
        kitchenTotals,
        byClass,
    });
});

// GET /api/schools/:schoolId/cantine/orders/parent/:parentId
cantine.get('/orders/parent/:parentId', async (c) => {
    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const parentId = c.req.param('parentId');
    const date = c.req.query('date');
    const studentId = c.req.query('studentId');
    const from = c.req.query('from');
    const to = c.req.query('to');

    let sql = `
        SELECT o.*,
               s.nom as liveStudentNom,
               s.prenom as liveStudentPrenom,
               cl.nom as liveClasseNom,
               cl.niveau as liveClasseNiveau
        FROM CantineOrder o
        LEFT JOIN Student s ON o.studentId = s.id
        LEFT JOIN Classe cl ON COALESCE(o.classeId, s.classeId) = cl.id
        WHERE o.schoolId = ? AND o.parentId = ?
    `;
    const params: any[] = [schoolId, parentId];

    if (date) {
        sql += ` AND o.date = ?`;
        params.push(date);
    } else {
        if (from) {
            sql += ` AND o.date >= ?`;
            params.push(from);
        }
        if (to) {
            sql += ` AND o.date <= ?`;
            params.push(to);
        }
    }
    if (studentId) {
        sql += ` AND o.studentId = ?`;
        params.push(studentId);
    }
    sql += ` ORDER BY o.date DESC, o.createdAt DESC`;

    const { results } = await db.prepare(sql).bind(...params).all();
    return c.json((results || []).map(formatOrder));
});

// GET /api/schools/:schoolId/cantine/live-feed?date=YYYY-MM-DD
cantine.get('/live-feed', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const today = new Date().toISOString().slice(0, 10);
    const date = c.req.query('date') || today;

    const { results: recentRows } = await db.prepare(
        `SELECT o.*,
                s.nom as liveStudentNom,
                s.prenom as liveStudentPrenom,
                cl.nom as liveClasseNom,
                cl.niveau as liveClasseNiveau,
                p.nom as liveParentNom,
                p.prenom as liveParentPrenom,
                p.telephone as liveParentTelephone
         FROM CantineOrder o
         LEFT JOIN Student s ON o.studentId = s.id
         LEFT JOIN Classe cl ON COALESCE(o.classeId, s.classeId) = cl.id
         LEFT JOIN AppUser p ON o.parentId = p.id
         WHERE o.schoolId = ? AND o.date = ? AND o.status != 'CANCELLED'
         ORDER BY o.updatedAt DESC
         LIMIT 20`
    ).bind(schoolId, date).all();

    const statsRow: any = await db.prepare(
        `SELECT COUNT(*) as totalActive,
                SUM(CASE WHEN allergies IS NOT NULL AND TRIM(allergies) != '' THEN 1 ELSE 0 END) as allergyCount,
                SUM(CASE WHEN status = 'CONFIRMED' THEN 1 ELSE 0 END) as pendingPrep,
                SUM(CASE WHEN status = 'SERVED' THEN 1 ELSE 0 END) as servedCount,
                COALESCE(SUM(totalPrice), 0) as totalRevenue
         FROM CantineOrder
         WHERE schoolId = ? AND date = ? AND status != 'CANCELLED'`
    ).bind(schoolId, date).first();

    return c.json({
        date,
        totalActive: Number(statsRow?.totalActive || 0),
        allergyCount: Number(statsRow?.allergyCount || 0),
        pendingPrep: Number(statsRow?.pendingPrep || 0),
        servedCount: Number(statsRow?.servedCount || 0),
        totalRevenue: Number(statsRow?.totalRevenue || 0),
        recentOrders: (recentRows || []).map(formatOrder),
    });
});

// POST /api/schools/:schoolId/cantine/orders (Parent or Admin - Create or Update order)
cantine.post('/orders', async (c) => {
    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const user = c.get('user');
    const isAdmin = isAdminUser(user);
    const body = await c.req.json();

    const studentId = String(body.studentId || '').trim();
    const date = String(body.date || '').trim();
    const menuId = String(body.menuId || '').trim();

    if (!studentId || !date || !menuId) {
        return c.json({ error: 'Élève, date et menu sont requis' }, 400);
    }

    const menu: any = await db.prepare(
        `SELECT * FROM CantineMenu WHERE id = ? AND schoolId = ?`
    ).bind(menuId, schoolId).first();
    if (!menu) return c.json({ error: 'Menu introuvable' }, 404);

    if (!isAdmin && isPastCutoff(date, menu.cutoffTime)) {
        return c.json({
            error: `La commande est clôturée pour cette date (heure limite : ${menu.cutoffTime || '09:00'}). Contactez l’administration pour toute modification.`,
        }, 400);
    }

    const student: any = await db.prepare(
        `SELECT s.id, s.nom, s.prenom, s.parentId, s.classeId, cl.nom as classeNom, cl.niveau as classeNiveau
         FROM Student s
         LEFT JOIN Classe cl ON s.classeId = cl.id
         WHERE s.id = ? AND s.schoolId = ?`
    ).bind(studentId, schoolId).first();
    if (!student) return c.json({ error: 'Élève introuvable' }, 404);

    const parentId = String(body.parentId || student.parentId || user?.userId || '').trim();
    const parent: any = await db.prepare(
        `SELECT id, nom, prenom, telephone FROM AppUser WHERE id = ?`
    ).bind(parentId).first();

    // Verify ownership if parent
    if (!isAdmin && user?.userId && student.parentId && student.parentId !== user.userId) {
        return c.json({ error: 'Vous ne pouvez commander que pour vos propres enfants' }, 403);
    }

    // Collect selected item IDs from category fields or selectedItemIds array
    const requestedIds = new Set<string>();
    for (const key of ['entreeId', 'platId', 'accompagnementId', 'dessertId', 'boissonId']) {
        if (body[key]) requestedIds.add(String(body[key]));
    }
    if (Array.isArray(body.selectedItemIds)) {
        for (const id of body.selectedItemIds) {
            if (id) requestedIds.add(String(id));
        }
    }

    if (requestedIds.size === 0) {
        return c.json({ error: 'Veuillez sélectionner au moins un plat du menu' }, 400);
    }

    const { results: menuItems } = await db.prepare(
        `SELECT * FROM CantineMenuItem WHERE menuId = ? AND schoolId = ?`
    ).bind(menuId, schoolId).all();

    const selectedItems = (menuItems || [])
        .filter((it: any) => requestedIds.has(it.id) && (it.isAvailable === 1 || it.isAvailable === true))
        .map((it: any) => ({
            id: it.id,
            category: it.category,
            name: it.name,
            price: Number(it.price || 0),
            imageEmoji: it.imageEmoji || '🍽️',
            allergens: safeParseArray(it.allergens),
        }));

    if (selectedItems.length === 0) {
        return c.json({ error: 'Aucun plat valide sélectionné' }, 400);
    }

    const totalPrice = selectedItems.reduce((sum, it) => sum + it.price, 0);

    const pickByCat = (cat: string) => selectedItems.find((i) => i.category === cat)?.id || null;
    const allergies = body.allergies ? String(body.allergies).trim() : null;
    const dietaryNote = body.dietaryNote ? String(body.dietaryNote).trim() : null;
    const classeLabel = [student.classeNiveau, student.classeNom].filter(Boolean).join(' ') || 'Non définie';

    const existing: any = await db.prepare(
        `SELECT id, status, paymentStatus FROM CantineOrder WHERE schoolId = ? AND studentId = ? AND date = ?`
    ).bind(schoolId, studentId, date).first();

    const orderId = existing?.id || crypto.randomUUID();
    const isUpdate = Boolean(existing);

    if (existing) {
        await db.prepare(
            `UPDATE CantineOrder
             SET menuId = ?, parentId = ?, classeId = ?,
                 studentNom = ?, studentPrenom = ?, classeLabel = ?,
                 parentNom = ?, parentPrenom = ?, parentTelephone = ?,
                 entreeId = ?, platId = ?, accompagnementId = ?, dessertId = ?, boissonId = ?,
                 selectedItemsJson = ?, totalPrice = ?,
                 allergies = ?, dietaryNote = ?,
                 status = 'CONFIRMED',
                 updatedAt = datetime('now')
             WHERE id = ?`
        ).bind(
            menuId,
            parentId,
            student.classeId,
            student.nom,
            student.prenom,
            classeLabel,
            parent?.nom || user?.nom || '',
            parent?.prenom || user?.prenom || '',
            parent?.telephone || user?.telephone || '',
            pickByCat('ENTREE'),
            pickByCat('PLAT'),
            pickByCat('ACCOMPAGNEMENT'),
            pickByCat('DESSERT'),
            pickByCat('BOISSON'),
            JSON.stringify(selectedItems),
            totalPrice,
            allergies,
            dietaryNote,
            orderId
        ).run();
    } else {
        await db.prepare(
            `INSERT INTO CantineOrder (
                id, schoolId, menuId, date, studentId, parentId, classeId,
                studentNom, studentPrenom, classeLabel,
                parentNom, parentPrenom, parentTelephone,
                entreeId, platId, accompagnementId, dessertId, boissonId,
                selectedItemsJson, totalPrice, allergies, dietaryNote,
                status, paymentStatus, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', 'NON_PAYE', datetime('now'), datetime('now'))`
        ).bind(
            orderId,
            schoolId,
            menuId,
            date,
            studentId,
            parentId,
            student.classeId,
            student.nom,
            student.prenom,
            classeLabel,
            parent?.nom || user?.nom || '',
            parent?.prenom || user?.prenom || '',
            parent?.telephone || user?.telephone || '',
            pickByCat('ENTREE'),
            pickByCat('PLAT'),
            pickByCat('ACCOMPAGNEMENT'),
            pickByCat('DESSERT'),
            pickByCat('BOISSON'),
            JSON.stringify(selectedItems),
            totalPrice,
            allergies,
            dietaryNote
        ).run();
    }

    // Notify Admins immediately with complete summary!
    const dishNames = selectedItems.map((i) => i.name).join(' • ');
    const actionLabel = isUpdate ? 'Commande cantine modifiée' : 'Nouvelle commande cantine';
    const allergyTag = allergies ? ` ⚠️ ALLERGIE: ${allergies}` : '';
    const noteTag = dietaryNote ? ` | Note: ${dietaryNote}` : '';
    const notifContent = `${actionLabel} — ${student.prenom} ${student.nom} (${classeLabel}) pour le ${formatDateFr(date)} : ${dishNames}${allergyTag}${noteTag}`;
    await notifySchoolAdmins(db, schoolId, parentId || user?.userId || studentId, notifContent, Boolean(allergies));

    const saved: any = await db.prepare(`SELECT * FROM CantineOrder WHERE id = ?`).bind(orderId).first();
    return c.json(formatOrder(saved), isUpdate ? 200 : 201);
});

// PUT /api/schools/:schoolId/cantine/orders/:orderId/status (Admin)
cantine.put('/orders/:orderId/status', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const orderId = c.req.param('orderId');
    const body = await c.req.json();

    const existing: any = await db.prepare(
        `SELECT * FROM CantineOrder WHERE id = ? AND schoolId = ?`
    ).bind(orderId, schoolId).first();
    if (!existing) return c.json({ error: 'Commande introuvable' }, 404);

    const status = body.status && VALID_STATUSES.includes(body.status) ? body.status : existing.status;
    const paymentStatus = body.paymentStatus && VALID_PAYMENT_STATUSES.includes(body.paymentStatus)
        ? body.paymentStatus
        : existing.paymentStatus;

    await db.prepare(
        `UPDATE CantineOrder SET status = ?, paymentStatus = ?, updatedAt = datetime('now') WHERE id = ? AND schoolId = ?`
    ).bind(status, paymentStatus, orderId, schoolId).run();

    const updated: any = await db.prepare(`SELECT * FROM CantineOrder WHERE id = ?`).bind(orderId).first();
    return c.json(formatOrder(updated));
});

// PUT /api/schools/:schoolId/cantine/orders/bulk-status (Admin)
cantine.put('/orders/bulk-status', async (c) => {
    const user = c.get('user');
    if (!isAdminUser(user)) {
        return c.json({ error: 'Accès réservé à l’administration' }, 403);
    }

    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const body = await c.req.json();
    const orderIds: string[] = Array.isArray(body.orderIds) ? body.orderIds : [];

    if (orderIds.length === 0) {
        return c.json({ error: 'Aucune commande sélectionnée' }, 400);
    }

    const updates: string[] = [`updatedAt = datetime('now')`];
    const values: any[] = [];
    if (body.status && VALID_STATUSES.includes(body.status)) {
        updates.push(`status = ?`);
        values.push(body.status);
    }
    if (body.paymentStatus && VALID_PAYMENT_STATUSES.includes(body.paymentStatus)) {
        updates.push(`paymentStatus = ?`);
        values.push(body.paymentStatus);
    }

    if (values.length === 0) {
        return c.json({ error: 'Aucun changement spécifié' }, 400);
    }

    const placeholders = orderIds.map(() => '?').join(',');
    await db.prepare(
        `UPDATE CantineOrder SET ${updates.join(', ')} WHERE schoolId = ? AND id IN (${placeholders})`
    ).bind(...values, schoolId, ...orderIds).run();

    return c.json({ message: `${orderIds.length} commande(s) mise(s) à jour`, count: orderIds.length });
});

// DELETE /api/schools/:schoolId/cantine/orders/:orderId (Cancel order)
cantine.delete('/orders/:orderId', async (c) => {
    const db = getDB(c);
    await ensureCantineTables(db);
    const schoolId = c.req.param('schoolId');
    const orderId = c.req.param('orderId');
    const user = c.get('user');
    const isAdmin = isAdminUser(user);

    const existing: any = await db.prepare(
        `SELECT o.*, m.cutoffTime
         FROM CantineOrder o
         LEFT JOIN CantineMenu m ON o.menuId = m.id
         WHERE o.id = ? AND o.schoolId = ?`
    ).bind(orderId, schoolId).first();
    if (!existing) return c.json({ error: 'Commande introuvable' }, 404);

    if (!isAdmin) {
        if (existing.parentId !== user?.userId) {
            return c.json({ error: 'Non autorisé à annuler cette commande' }, 403);
        }
        if (isPastCutoff(existing.date, existing.cutoffTime || '09:00')) {
            return c.json({
                error: `L’annulation est clôturée après ${existing.cutoffTime || '09:00'}. Contactez l’administration.`,
            }, 400);
        }
    }

    await db.prepare(
        `UPDATE CantineOrder SET status = 'CANCELLED', updatedAt = datetime('now') WHERE id = ? AND schoolId = ?`
    ).bind(orderId, schoolId).run();

    if (!isAdmin) {
        const notifContent = `Annulation commande cantine — ${existing.studentPrenom || ''} ${existing.studentNom || ''} (${existing.classeLabel || ''}) pour le ${formatDateFr(existing.date)}.`;
        await notifySchoolAdmins(db, schoolId, user?.userId || existing.parentId, notifContent, false);
    }

    return c.json({ message: 'Commande annulée avec succès' });
});

export default cantine;

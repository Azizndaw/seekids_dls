import { Context } from 'hono';

export function getDB(c: Context): D1Database {
    const year = c.req.header('X-Academic-Year') || c.req.header('x-academic-year');
    if (year === '2026-2027' && c.env.DB_2026) {
        return c.env.DB_2026;
    }
    return c.env.DB;
}

export function normalizeDateString(value: unknown): any {
    if (value === null || value === undefined || value === '') return value;
    if (typeof value === 'number') {
        const ms = value < 1e12 ? value * 1000 : value;
        const d = new Date(ms);
        return isNaN(d.getTime()) ? String(value) : d.toISOString();
    }
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
        const num = Number(value.trim());
        const ms = num < 1e12 ? num * 1000 : num;
        const d = new Date(ms);
        return isNaN(d.getTime()) ? value : d.toISOString();
    }
    return value;
}

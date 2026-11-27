import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { WASTE_CATEGORIES } from './waste.ts';

const router = Router();

const VALID_STATUSES = ['Pending', 'Scheduled', 'In Progress', 'Completed', 'Cancelled'] as const;

function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '').replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str}"`;
}

router.get('/overview', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const totals = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'user') AS totalUsers,
        (SELECT COUNT(*) FROM waste_classifications) AS totalClassifications,
        (SELECT COUNT(*) FROM collection_requests) AS totalRequests,
        (SELECT COUNT(*) FROM collection_requests WHERE status = 'Pending') AS pendingRequests,
        (SELECT COUNT(*) FROM collection_requests WHERE status IN ('Scheduled', 'In Progress')) AS activeRequests,
        (SELECT COUNT(*) FROM collection_requests WHERE status = 'Completed') AS completedRequests,
        (SELECT COALESCE(SUM(weight_kg), 0) FROM collection_requests WHERE status != 'Cancelled') AS totalRequestedKg,
        (SELECT COALESCE(SUM(weight_kg), 0) FROM collection_requests WHERE status = 'Completed') AS totalCollectedKg,
        (SELECT COUNT(*) FROM contact_messages WHERE status = 'New') AS unreadMessages`
    )
    .get() as Record<string, number>;

  const statusBreakdown = db
    .prepare(
      `SELECT status, COUNT(*) AS count FROM collection_requests GROUP BY status`
    )
    .all() as Array<{ status: string; count: number }>;

  const categoryBreakdownRaw = db
    .prepare(
      `SELECT waste_category AS category, COUNT(*) AS requestCount, COALESCE(SUM(weight_kg), 0) AS totalKg
       FROM collection_requests
       WHERE status != 'Cancelled'
       GROUP BY waste_category`
    )
    .all() as Array<{ category: string; requestCount: number; totalKg: number }>;

  const classBreakdownRaw = db
    .prepare(
      `SELECT category, COUNT(*) AS scanCount
       FROM waste_classifications
       GROUP BY category`
    )
    .all() as Array<{ category: string; scanCount: number }>;

  const categoryMap = new Map<
    string,
    { category: string; requestCount: number; scanCount: number; totalKg: number }
  >();
  for (const cat of WASTE_CATEGORIES) {
    categoryMap.set(cat, { category: cat, requestCount: 0, scanCount: 0, totalKg: 0 });
  }
  for (const row of categoryBreakdownRaw) {
    const entry = categoryMap.get(row.category);
    if (entry) {
      entry.requestCount = row.requestCount;
      entry.totalKg = Number(row.totalKg.toFixed(1));
    }
  }
  for (const row of classBreakdownRaw) {
    const entry = categoryMap.get(row.category);
    if (entry) {
      entry.scanCount = row.scanCount;
    }
  }

  res.json({
    totals,
    statusBreakdown,
    categoryBreakdown: Array.from(categoryMap.values()),
  });
});

router.get('/users', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const users = db
    .prepare(
      `SELECT
        u.id, u.name, u.email, u.role, u.phone, u.address, u.status, u.created_at,
        COUNT(DISTINCT cr.id) AS request_count,
        COUNT(DISTINCT wc.id) AS classification_count,
        COALESCE(SUM(CASE WHEN cr.status != 'Cancelled' THEN cr.weight_kg ELSE 0 END), 0) AS total_weight_kg
       FROM users u
       LEFT JOIN collection_requests cr ON cr.user_id = u.id
       LEFT JOIN waste_classifications wc ON wc.user_id = u.id
       GROUP BY u.id
       ORDER BY datetime(u.created_at) DESC, u.id DESC`
    )
    .all();

  res.json({ users });
});

router.patch('/users/:id/status', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const targetId = Number(req.params.id);
  const nextStatus = req.body?.status === 'suspended' ? 'suspended' : 'active';

  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  if (targetId === req.user!.id) {
    res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    return;
  }

  const target = db.prepare(`SELECT id, role FROM users WHERE id = ?`).get(targetId) as
    | { id: number; role: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  db.prepare(`UPDATE users SET status = ? WHERE id = ?`).run(nextStatus, targetId);
  if (nextStatus === 'suspended') {
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(targetId);
  }

  res.json({ success: true, id: targetId, status: nextStatus });
});

router.get('/requests', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const baseQuery = `
    SELECT
      cr.*,
      u.name AS user_name,
      u.email AS user_email,
      u.phone AS user_phone
    FROM collection_requests cr
    JOIN users u ON u.id = cr.user_id
  `;

  if (statusFilter && VALID_STATUSES.includes(statusFilter as (typeof VALID_STATUSES)[number])) {
    const rows = db
      .prepare(`${baseQuery} WHERE cr.status = ? ORDER BY datetime(cr.created_at) DESC, cr.id DESC`)
      .all(statusFilter);
    res.json({ requests: rows });
    return;
  }

  const rows = db
    .prepare(`${baseQuery} ORDER BY datetime(cr.created_at) DESC, cr.id DESC`)
    .all();
  res.json({ requests: rows });
});

router.patch('/requests/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const status = typeof req.body?.status === 'string' ? req.body.status : '';
  const assignedCollector =
    typeof req.body?.assignedCollector === 'string'
      ? req.body.assignedCollector.trim().slice(0, 120)
      : '';

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid request ID.' });
    return;
  }
  if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    res.status(400).json({ error: 'Invalid collection status.' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM collection_requests WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: 'Collection request not found.' });
    return;
  }

  db.prepare(
    `UPDATE collection_requests
     SET status = ?, assigned_collector = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(status, assignedCollector, id);

  const updated = db
    .prepare(
      `SELECT cr.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
       FROM collection_requests cr
       JOIN users u ON u.id = cr.user_id
       WHERE cr.id = ?`
    )
    .get(id);

  res.json({ request: updated });
});

router.get('/messages', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const messages = db
    .prepare(`SELECT * FROM contact_messages ORDER BY datetime(created_at) DESC, id DESC`)
    .all();
  res.json({ messages });
});

router.patch('/messages/:id/review', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid message ID.' });
    return;
  }
  db.prepare(`UPDATE contact_messages SET status = 'Reviewed' WHERE id = ?`).run(id);
  res.json({ success: true });
});

router.get('/reports/csv', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT
        cr.id, u.name AS citizen_name, u.email AS citizen_email,
        cr.waste_category, cr.weight_kg, cr.pickup_address,
        cr.preferred_date, cr.time_slot, cr.status, cr.assigned_collector, cr.created_at
       FROM collection_requests cr
       JOIN users u ON u.id = cr.user_id
       ORDER BY cr.id DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const headers = [
    'Request ID',
    'Citizen Name',
    'Citizen Email',
    'Waste Category',
    'Weight (kg)',
    'Pickup Address',
    'Preferred Date',
    'Time Slot',
    'Status',
    'Assigned Collector',
    'Created At',
  ];

  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.citizen_name,
        r.citizen_email,
        r.waste_category,
        r.weight_kg,
        r.pickup_address,
        r.preferred_date,
        r.time_slot,
        r.status,
        r.assigned_collector || 'Unassigned',
        r.created_at,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="smart-waste-report-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  res.send(lines.join('\n'));
});

export default router;

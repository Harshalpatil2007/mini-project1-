import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { WASTE_CATEGORIES } from './waste.ts';

const router = Router();

router.get('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const userId = req.user!.id;

  if (statusFilter && ['Pending', 'Scheduled', 'In Progress', 'Completed', 'Cancelled'].includes(statusFilter)) {
    const rows = db
      .prepare(
        `SELECT * FROM collection_requests
         WHERE user_id = ? AND status = ?
         ORDER BY datetime(created_at) DESC, id DESC`
      )
      .all(userId, statusFilter);
    res.json({ requests: rows });
    return;
  }

  const rows = db
    .prepare(
      `SELECT * FROM collection_requests
       WHERE user_id = ?
       ORDER BY datetime(created_at) DESC, id DESC`
    )
    .all(userId);
  res.json({ requests: rows });
});

router.post('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const wasteCategory = typeof req.body?.wasteCategory === 'string' ? req.body.wasteCategory : '';
  const weightKg = Number(req.body?.weightKg);
  const pickupAddress = typeof req.body?.pickupAddress === 'string' ? req.body.pickupAddress.trim() : '';
  const preferredDate = typeof req.body?.preferredDate === 'string' ? req.body.preferredDate.trim() : '';
  const timeSlot = typeof req.body?.timeSlot === 'string' ? req.body.timeSlot.trim() : '';
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 500) : '';
  const classificationId = req.body?.classificationId ? Number(req.body.classificationId) : null;

  if (!WASTE_CATEGORIES.includes(wasteCategory as (typeof WASTE_CATEGORIES)[number])) {
    res.status(400).json({ error: 'Please select a valid waste category.' });
    return;
  }
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 10000) {
    res.status(400).json({ error: 'Estimated weight must be between 0.1 and 10,000 kg.' });
    return;
  }
  if (pickupAddress.length < 5 || pickupAddress.length > 300) {
    res.status(400).json({ error: 'Please provide a complete pickup address.' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    res.status(400).json({ error: 'Please select a valid pickup date.' });
    return;
  }
  if (!timeSlot) {
    res.status(400).json({ error: 'Please select a preferred pickup time slot.' });
    return;
  }

  let verifiedClassificationId: number | null = null;
  if (classificationId !== null && Number.isInteger(classificationId)) {
    const owned = db
      .prepare(`SELECT id FROM waste_classifications WHERE id = ? AND user_id = ?`)
      .get(classificationId, req.user!.id) as { id: number } | undefined;
    if (owned) {
      verifiedClassificationId = owned.id;
    }
  }

  const insert = db
    .prepare(
      `INSERT INTO collection_requests (
        user_id, classification_id, waste_category, weight_kg,
        pickup_address, preferred_date, time_slot, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
    )
    .run(
      req.user!.id,
      verifiedClassificationId,
      wasteCategory,
      Number(weightKg.toFixed(2)),
      pickupAddress,
      preferredDate,
      timeSlot,
      notes
    );

  const created = db
    .prepare(`SELECT * FROM collection_requests WHERE id = ?`)
    .get(insert.lastInsertRowid);
  res.status(201).json({ request: created });
});

router.patch('/:id/cancel', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid request ID.' });
    return;
  }

  const existing = db
    .prepare(`SELECT * FROM collection_requests WHERE id = ? AND user_id = ?`)
    .get(id, req.user!.id) as { id: number; status: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Collection request not found.' });
    return;
  }

  if (existing.status !== 'Pending') {
    res.status(400).json({ error: 'Only Pending requests can be cancelled by the user.' });
    return;
  }

  db.prepare(
    `UPDATE collection_requests
     SET status = 'Cancelled', updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(id, req.user!.id);

  const updated = db.prepare(`SELECT * FROM collection_requests WHERE id = ?`).get(id);
  res.json({ request: updated });
});

export default router;

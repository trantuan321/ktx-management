import { Router } from 'express';
import { db, transaction } from '../db.js';
import { authenticate, authorize } from '../middleware.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { invoiceDTO } from '../serializers.js';
import { calculateInvoice, currentPeriod, isValidPeriod } from '../finance.js';
import { ELECTRICITY_PRICE, WATER_PRICE } from '../config.js';

const router = Router();
router.use(authenticate);

const INVOICE_SELECT = `
  SELECT i.*, c.contract_code, c.student_id,
         s.mssv, s.full_name AS student_name,
         r.code AS room_code, b.name AS building_name
  FROM invoices i
  JOIN contracts c ON c.id = i.contract_id
  JOIN students s ON s.id = c.student_id
  JOIN rooms r ON r.id = c.room_id
  JOIN buildings b ON b.id = r.building_id
`;

function getInvoice(id) {
  const row = db.prepare(`${INVOICE_SELECT} WHERE i.id = ?`).get(id);
  if (!row) throw notFound('Không tìm thấy hóa đơn.');
  return invoiceDTO(row);
}

function buildInvoiceValues({
  roomFee,
  electricityStart,
  electricityEnd,
  waterStart,
  waterEnd,
  electricityPrice = ELECTRICITY_PRICE,
  waterPrice = WATER_PRICE,
}) {
  const calculated = calculateInvoice({
    roomFee,
    electricityStart,
    electricityEnd,
    waterStart,
    waterEnd,
    electricityPrice,
    waterPrice,
  });
  return {
    ...calculated,
    electricityStart: Number(electricityStart ?? 0),
    electricityEnd: Number(electricityEnd ?? 0),
    waterStart: Number(waterStart ?? 0),
    waterEnd: Number(waterEnd ?? 0),
  };
}

function insertInvoice({ contract, period, values, note }) {
  const info = db
    .prepare(
      `INSERT INTO invoices
         (contract_id, period, room_fee, electricity_fee, water_fee, total,
          electricity_start, electricity_end, water_start, water_end,
          electricity_price, water_price, note, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid')`,
    )
    .run(
      contract.id,
      period,
      values.roomFee,
      values.electricityFee,
      values.waterFee,
      values.total,
      Number(values.electricityStart ?? 0),
      Number(values.electricityEnd ?? 0),
      Number(values.waterStart ?? 0),
      Number(values.waterEnd ?? 0),
      values.electricityPrice,
      values.waterPrice,
      note || null,
    );
  return Number(info.lastInsertRowid);
}

router.get('/', (req, res) => {
  const where = [];
  const params = [];

  if (req.user.role === 'student') {
    if (!req.userRow.student_id) return res.json({ invoices: [] });
    where.push('c.student_id = ?');
    params.push(req.userRow.student_id);
  }
  if (req.query.period) {
    where.push('i.period = ?');
    params.push(String(req.query.period));
  }
  if (req.query.status) {
    where.push('i.status = ?');
    params.push(String(req.query.status));
  }
  if (req.query.contractId) {
    where.push('i.contract_id = ?');
    params.push(Number(req.query.contractId));
  }
  if (req.query.q) {
    const like = `%${String(req.query.q).trim()}%`;
    where.push('(s.mssv LIKE ? OR s.full_name LIKE ? OR c.contract_code LIKE ?)');
    params.push(like, like, like);
  }

  const sql = `${INVOICE_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY i.period DESC, i.id DESC`;
  res.json({ invoices: db.prepare(sql).all(...params).map(invoiceDTO) });
});

router.get('/summary', (req, res) => {
  const where = [];
  const params = [];
  if (req.user.role === 'student') {
    if (!req.userRow.student_id) {
      return res.json({ summary: { count: 0, unpaidCount: 0, unpaidTotal: 0, paidTotal: 0 } });
    }
    where.push('c.student_id = ?');
    params.push(req.userRow.student_id);
  }
  const sql = `
    SELECT COUNT(*) AS count,
           SUM(CASE WHEN i.status = 'unpaid' THEN 1 ELSE 0 END) AS unpaid_count,
           COALESCE(SUM(CASE WHEN i.status = 'unpaid' THEN i.total ELSE 0 END), 0) AS unpaid_total,
           COALESCE(SUM(CASE WHEN i.status = 'paid' THEN i.total ELSE 0 END), 0) AS paid_total
    FROM invoices i
    JOIN contracts c ON c.id = i.contract_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
  `;
  const row = db.prepare(sql).get(...params);
  res.json({
    summary: {
      count: row.count ?? 0,
      unpaidCount: row.unpaid_count ?? 0,
      unpaidTotal: row.unpaid_total ?? 0,
      paidTotal: row.paid_total ?? 0,
    },
  });
});

router.get('/:id', (req, res) => {
  const invoice = getInvoice(Number(req.params.id));
  if (req.user.role === 'student' && invoice.studentId !== req.userRow.student_id) {
    throw notFound('Không tìm thấy hóa đơn.');
  }
  res.json({ invoice });
});

router.post('/', authorize('manager', 'admin'), (req, res) => {
  const body = req.body || {};
  const contractId = Number(body.contractId);
  const period = String(body.period || currentPeriod());
  if (!contractId) throw badRequest('Vui lòng chọn hợp đồng.');
  if (!isValidPeriod(period)) throw badRequest('Kỳ hóa đơn phải có dạng YYYY-MM.');

  const contract = db
    .prepare(
      `SELECT c.*, r.price_per_month
       FROM contracts c JOIN rooms r ON r.id = c.room_id
       WHERE c.id = ?`,
    )
    .get(contractId);
  if (!contract) throw notFound('Không tìm thấy hợp đồng.');
  if (contract.status !== 'active') throw conflict('Chỉ có thể tạo hóa đơn cho hợp đồng đang hiệu lực.');

  const duplicated = db
    .prepare('SELECT id FROM invoices WHERE contract_id = ? AND period = ?')
    .get(contractId, period);
  if (duplicated) throw conflict('Hợp đồng đã có hóa đơn cho kỳ này.');

  const values = buildInvoiceValues({
    roomFee: body.roomFee !== undefined ? Number(body.roomFee) : contract.price_per_month,
    electricityStart: body.electricityStart,
    electricityEnd: body.electricityEnd,
    waterStart: body.waterStart,
    waterEnd: body.waterEnd,
    electricityPrice:
      body.electricityPrice !== undefined ? Number(body.electricityPrice) : ELECTRICITY_PRICE,
    waterPrice: body.waterPrice !== undefined ? Number(body.waterPrice) : WATER_PRICE,
  });
  const invoiceId = insertInvoice({ contract, period, values, note: body.note });
  res.status(201).json({ invoice: getInvoice(invoiceId) });
});

router.post('/generate', authorize('manager', 'admin'), (req, res) => {
  const body = req.body || {};
  const period = String(body.period || currentPeriod());
  if (!isValidPeriod(period)) throw badRequest('Kỳ hóa đơn phải có dạng YYYY-MM.');

  const contracts = db
    .prepare(
      `SELECT c.*, r.price_per_month
       FROM contracts c JOIN rooms r ON r.id = c.room_id
       WHERE c.status = 'active'
       ORDER BY c.id`,
    )
    .all();

  const readings = new Map(
    (Array.isArray(body.readings) ? body.readings : []).map((item) => [
      Number(item.contractId),
      item,
    ]),
  );

  const created = [];
  const skipped = [];
  transaction(() => {
    for (const contract of contracts) {
      const exists = db
        .prepare('SELECT id FROM invoices WHERE contract_id = ? AND period = ?')
        .get(contract.id, period);
      if (exists) {
        skipped.push(contract.id);
        continue;
      }
      const reading = readings.get(contract.id) || {};
      const values = buildInvoiceValues({
        roomFee: contract.price_per_month,
        electricityStart: reading.electricityStart,
        electricityEnd: reading.electricityEnd,
        waterStart: reading.waterStart,
        waterEnd: reading.waterEnd,
      });
      created.push(insertInvoice({ contract, period, values, note: reading.note }));
    }
  });

  res.status(201).json({
    period,
    createdCount: created.length,
    skippedCount: skipped.length,
    invoices: created.map(getInvoice),
  });
});

router.put('/:id', authorize('manager', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
  if (!current) throw notFound('Không tìm thấy hóa đơn.');

  const body = req.body || {};
  const values = buildInvoiceValues({
    roomFee: body.roomFee !== undefined ? Number(body.roomFee) : current.room_fee,
    electricityStart:
      body.electricityStart !== undefined ? Number(body.electricityStart) : current.electricity_start,
    electricityEnd:
      body.electricityEnd !== undefined ? Number(body.electricityEnd) : current.electricity_end,
    waterStart: body.waterStart !== undefined ? Number(body.waterStart) : current.water_start,
    waterEnd: body.waterEnd !== undefined ? Number(body.waterEnd) : current.water_end,
    electricityPrice:
      body.electricityPrice !== undefined ? Number(body.electricityPrice) : current.electricity_price,
    waterPrice: body.waterPrice !== undefined ? Number(body.waterPrice) : current.water_price,
  });

  const status = body.status !== undefined ? body.status : current.status;
  if (!['unpaid', 'paid'].includes(status)) throw badRequest('Trạng thái hóa đơn không hợp lệ.');
  const paidAt = status === 'paid' ? current.paid_at || new Date().toISOString() : null;

  db.prepare(
    `UPDATE invoices
     SET room_fee = ?, electricity_fee = ?, water_fee = ?, total = ?,
         electricity_start = ?, electricity_end = ?, water_start = ?, water_end = ?,
         electricity_price = ?, water_price = ?, note = ?, status = ?, paid_at = ?
     WHERE id = ?`,
  ).run(
    values.roomFee,
    values.electricityFee,
    values.waterFee,
    values.total,
    Number(body.electricityStart ?? current.electricity_start),
    Number(body.electricityEnd ?? current.electricity_end),
    Number(body.waterStart ?? current.water_start),
    Number(body.waterEnd ?? current.water_end),
    values.electricityPrice,
    values.waterPrice,
    body.note !== undefined ? body.note : current.note,
    status,
    paidAt,
    id,
  );

  res.json({ invoice: getInvoice(id) });
});

router.post('/:id/pay', authorize('manager', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
  if (!current) throw notFound('Không tìm thấy hóa đơn.');
  if (current.status === 'paid') throw conflict('Hóa đơn đã được thanh toán.');
  db.prepare(
    "UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE id = ?",
  ).run(id);
  res.json({ invoice: getInvoice(id) });
});

export default router;

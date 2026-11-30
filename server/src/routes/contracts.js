import { Router } from 'express';
import { db, transaction } from '../db.js';
import { authenticate, authorize } from '../middleware.js';
import { badRequest, conflict, forbidden, notFound } from '../errors.js';
import { contractDTO, contractEventDTO, invoiceDTO } from '../serializers.js';
import { addMonths, createContract, logContractEvent, today } from '../contracts.js';

const router = Router();
router.use(authenticate);

const CONTRACT_SELECT = `
  SELECT c.*, s.mssv, s.full_name AS student_name, s.class_name,
         r.code AS room_code, r.building_id,
         bd.code AS bed_code,
         b.code AS building_code, b.name AS building_name,
         (SELECT COUNT(*) FROM invoices i
           WHERE i.contract_id = c.id AND i.status = 'unpaid') AS unpaid_count,
         (SELECT COALESCE(SUM(i.total), 0) FROM invoices i
           WHERE i.contract_id = c.id AND i.status = 'unpaid') AS unpaid_total,
         (SELECT COUNT(*) FROM invoices i WHERE i.contract_id = c.id) AS invoice_count
  FROM contracts c
  JOIN students s ON s.id = c.student_id
  JOIN rooms r ON r.id = c.room_id
  JOIN beds bd ON bd.id = c.bed_id
  JOIN buildings b ON b.id = r.building_id
`;

function getContract(id) {
  const row = db.prepare(`${CONTRACT_SELECT} WHERE c.id = ?`).get(id);
  if (!row) throw notFound('Không tìm thấy hợp đồng.');
  return contractDTO(row);
}

function getContractRow(id) {
  const row = db.prepare('SELECT * FROM contracts WHERE id = ?').get(id);
  if (!row) throw notFound('Không tìm thấy hợp đồng.');
  return row;
}

function getEvents(contractId) {
  return db
    .prepare(
      `SELECT e.*, orr.code AS old_room_code, ob.code AS old_bed_code,
              nr.code AS new_room_code, nb.code AS new_bed_code,
              u.full_name AS creator_name
       FROM contract_events e
       LEFT JOIN rooms orr ON orr.id = e.old_room_id
       LEFT JOIN beds ob ON ob.id = e.old_bed_id
       LEFT JOIN rooms nr ON nr.id = e.new_room_id
       LEFT JOIN beds nb ON nb.id = e.new_bed_id
       LEFT JOIN users u ON u.id = e.created_by
       WHERE e.contract_id = ?
       ORDER BY e.created_at DESC, e.id DESC`,
    )
    .all(contractId)
    .map(contractEventDTO);
}

function ensureManager(req) {
  if (!['manager', 'admin'].includes(req.user.role)) {
    throw forbidden('Chỉ quản lý hoặc quản trị viên mới được thao tác hợp đồng.');
  }
}

router.get('/', (req, res) => {
  const where = [];
  const params = [];

  if (req.user.role === 'student') {
    if (!req.userRow.student_id) return res.json({ contracts: [] });
    where.push('c.student_id = ?');
    params.push(req.userRow.student_id);
  }
  if (req.query.status) {
    where.push('c.status = ?');
    params.push(String(req.query.status));
  }
  if (req.query.q) {
    const like = `%${String(req.query.q).trim()}%`;
    where.push('(s.mssv LIKE ? OR s.full_name LIKE ? OR c.contract_code LIKE ?)');
    params.push(like, like, like);
  }
  if (String(req.query.expiring) === 'true') {
    where.push("c.status = 'active' AND c.end_date IS NOT NULL AND date(c.end_date) <= date('now', '+30 day')");
  }

  const sql = `${CONTRACT_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY CASE c.status WHEN 'active' THEN 0 ELSE 1 END,
                        c.end_date IS NULL, c.end_date, c.id DESC`;
  res.json({ contracts: db.prepare(sql).all(...params).map(contractDTO) });
});

router.get('/:id', (req, res) => {
  const contract = getContract(Number(req.params.id));
  if (req.user.role === 'student' && contract.studentId !== req.userRow.student_id) {
    throw forbidden('Bạn chỉ có thể xem hợp đồng của mình.');
  }
  const invoices = db
    .prepare(
      `SELECT i.*, c.contract_code, s.mssv, s.full_name AS student_name,
              r.code AS room_code, b.name AS building_name
       FROM invoices i
       JOIN contracts c ON c.id = i.contract_id
       JOIN students s ON s.id = c.student_id
       JOIN rooms r ON r.id = c.room_id
       JOIN buildings b ON b.id = r.building_id
       WHERE i.contract_id = ?
       ORDER BY i.period DESC`,
    )
    .all(contract.id)
    .map(invoiceDTO);
  res.json({ contract, events: getEvents(contract.id), invoices });
});

router.get('/:id/history', (req, res) => {
  const contract = getContract(Number(req.params.id));
  if (req.user.role === 'student' && contract.studentId !== req.userRow.student_id) {
    throw forbidden('Bạn chỉ có thể xem lịch sử hợp đồng của mình.');
  }
  res.json({ events: getEvents(contract.id) });
});

router.post('/', authorize('manager', 'admin'), (req, res) => {
  const body = req.body || {};
  const studentId = Number(body.studentId);
  const bedId = Number(body.bedId);
  if (!studentId) throw badRequest('Vui lòng chọn sinh viên.');
  if (!bedId) throw badRequest('Vui lòng chọn giường.');

  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  if (!student) throw notFound('Không tìm thấy sinh viên.');
  if (student.status !== 'active') throw conflict('Hồ sơ sinh viên không hoạt động.');
  if (student.bed_id) throw conflict('Sinh viên đã được xếp chỗ.');
  const activeContract = db
    .prepare("SELECT id FROM contracts WHERE student_id = ? AND status = 'active'")
    .get(studentId);
  if (activeContract) throw conflict('Sinh viên đang có hợp đồng hiệu lực.');

  const bed = db
    .prepare(
      `SELECT bd.*, r.capacity, r.status AS room_status,
              (SELECT COUNT(*) FROM beds x WHERE x.room_id = bd.room_id AND x.status = 'occupied') AS occupied
       FROM beds bd JOIN rooms r ON r.id = bd.room_id WHERE bd.id = ?`,
    )
    .get(bedId);
  if (!bed) throw notFound('Không tìm thấy giường.');
  if (bed.status !== 'available') throw conflict('Giường không còn trống.');
  if (bed.room_status !== 'available') throw conflict('Phòng đang bảo trì hoặc đóng.');

  const startDate = body.startDate ? String(body.startDate).slice(0, 10) : today();
  const endDate = body.endDate ? String(body.endDate).slice(0, 10) : addMonths(startDate, 12);
  if (endDate <= startDate) throw badRequest('Ngày kết thúc phải sau ngày bắt đầu.');

  const contractId = transaction(() => {
    db.prepare("UPDATE beds SET status = 'occupied' WHERE id = ?").run(bedId);
    db.prepare("UPDATE students SET bed_id = ?, updated_at = datetime('now') WHERE id = ?").run(
      bedId,
      studentId,
    );
    return createContract({
      studentId,
      roomId: bed.room_id,
      bedId,
      startDate,
      endDate,
      deposit: Number(body.deposit || 0),
      note: body.note || null,
      createdBy: req.userRow.id,
      eventNote: body.note || 'Tạo hợp đồng nội trú.',
    });
  });

  res.status(201).json({ contract: getContract(contractId) });
});

router.post('/:id/renew', authorize('manager', 'admin'), (req, res) => {
  const contract = getContractRow(Number(req.params.id));
  if (contract.status !== 'active') throw conflict('Chỉ có thể gia hạn hợp đồng đang hiệu lực.');

  const body = req.body || {};
  const currentEnd = contract.end_date || contract.start_date;
  let endDate = body.endDate ? String(body.endDate).slice(0, 10) : null;
  if (!endDate) {
    const months = Number(body.months || 12);
    if (!Number.isInteger(months) || months < 1) {
      throw badRequest('Số tháng gia hạn phải là số nguyên >= 1.');
    }
    endDate = addMonths(currentEnd, months);
  }
  if (endDate <= currentEnd) throw badRequest('Ngày kết thúc mới phải sau ngày kết thúc hiện tại.');

  db.prepare(
    "UPDATE contracts SET end_date = ?, updated_at = datetime('now') WHERE id = ?",
  ).run(endDate, contract.id);
  logContractEvent({
    contractId: contract.id,
    type: 'renewed',
    note: body.note || `Gia hạn đến ${endDate}.`,
    createdBy: req.userRow.id,
  });

  res.json({ contract: getContract(contract.id) });
});

router.post('/:id/terminate', authorize('manager', 'admin'), (req, res) => {
  const contract = getContractRow(Number(req.params.id));
  if (contract.status !== 'active') throw conflict('Hợp đồng không còn hiệu lực.');

  const body = req.body || {};
  const endDate = body.endDate ? String(body.endDate).slice(0, 10) : today();
  const unpaid = db
    .prepare(
      `SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total
       FROM invoices WHERE contract_id = ? AND status = 'unpaid'`,
    )
    .get(contract.id);
  if (unpaid.count > 0 && body.force !== true) {
    throw conflict(
      `Hợp đồng còn ${unpaid.count} hóa đơn chưa thanh toán (${unpaid.total.toLocaleString('vi-VN')} đ). Dùng "force" nếu vẫn muốn trả phòng.`,
    );
  }

  transaction(() => {
    db.prepare(
      `UPDATE contracts
       SET status = 'terminated', end_date = ?, terminated_at = datetime('now'),
           updated_at = datetime('now'), note = COALESCE(?, note)
       WHERE id = ?`,
    ).run(endDate, body.reason || null, contract.id);
    db.prepare("UPDATE beds SET status = 'available' WHERE id = ?").run(contract.bed_id);
    db.prepare(
      "UPDATE students SET bed_id = NULL, updated_at = datetime('now') WHERE id = ? AND bed_id = ?",
    ).run(contract.student_id, contract.bed_id);
    logContractEvent({
      contractId: contract.id,
      type: 'terminated',
      oldRoomId: contract.room_id,
      oldBedId: contract.bed_id,
      note: body.reason || 'Trả phòng.',
      createdBy: req.userRow.id,
    });
  });

  res.json({ contract: getContract(contract.id) });
});

router.post('/:id/change-room', authorize('manager', 'admin'), (req, res) => {
  const contract = getContractRow(Number(req.params.id));
  if (contract.status !== 'active') throw conflict('Chỉ có thể chuyển phòng cho hợp đồng đang hiệu lực.');

  const bedId = Number(req.body?.bedId);
  if (!bedId) throw badRequest('Vui lòng chọn giường mới.');
  if (bedId === contract.bed_id) throw badRequest('Giường mới phải khác giường hiện tại.');

  const bed = db
    .prepare(
      `SELECT bd.*, r.capacity, r.status AS room_status,
              (SELECT COUNT(*) FROM beds x WHERE x.room_id = bd.room_id AND x.status = 'occupied') AS occupied
       FROM beds bd JOIN rooms r ON r.id = bd.room_id WHERE bd.id = ?`,
    )
    .get(bedId);
  if (!bed) throw notFound('Không tìm thấy giường mới.');
  if (bed.status !== 'available') throw conflict('Giường mới không còn trống.');
  if (bed.room_status !== 'available') throw conflict('Phòng mới đang bảo trì hoặc đóng.');

  transaction(() => {
    db.prepare("UPDATE beds SET status = 'available' WHERE id = ?").run(contract.bed_id);
    db.prepare("UPDATE beds SET status = 'occupied' WHERE id = ?").run(bedId);
    db.prepare(
      "UPDATE students SET bed_id = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(bedId, contract.student_id);
    db.prepare(
      `UPDATE contracts SET room_id = ?, bed_id = ?, updated_at = datetime('now') WHERE id = ?`,
    ).run(bed.room_id, bedId, contract.id);
    logContractEvent({
      contractId: contract.id,
      type: 'room_changed',
      oldRoomId: contract.room_id,
      oldBedId: contract.bed_id,
      newRoomId: bed.room_id,
      newBedId: bedId,
      note: req.body?.note || 'Chuyển phòng.',
      createdBy: req.userRow.id,
    });
  });

  res.json({ contract: getContract(contract.id) });
});

// Giữ ensureManager để tránh cảnh báo nếu sau này cần kiểm tra thủ công.
void ensureManager;

export default router;

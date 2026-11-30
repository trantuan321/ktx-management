import { Router } from 'express';
import { db, transaction } from '../db.js';
import { authenticate, authorize } from '../middleware.js';
import { badRequest, conflict, forbidden, notFound } from '../errors.js';
import { transferDTO } from '../serializers.js';
import { addMonths, createContract, logContractEvent, today } from '../contracts.js';
import { TRANSFER_FEE } from '../config.js';

const router = Router();
router.use(authenticate);

const TRANSFER_SELECT = `
  SELECT t.*, fs.mssv AS from_mssv, fs.full_name AS from_name,
         ts.mssv AS to_mssv, ts.full_name AS to_name,
         c.contract_code,
         r.id AS room_id, r.code AS room_code,
         bd.id AS bed_id, bd.code AS bed_code,
         b.name AS building_name,
         u.full_name AS reviewer_name
  FROM bed_transfers t
  JOIN students fs ON fs.id = t.from_student_id
  JOIN students ts ON ts.id = t.to_student_id
  LEFT JOIN contracts c ON c.id = t.contract_id
  LEFT JOIN rooms r ON r.id = c.room_id
  LEFT JOIN beds bd ON bd.id = c.bed_id
  LEFT JOIN buildings b ON b.id = r.building_id
  LEFT JOIN users u ON u.id = t.reviewed_by
`;

function getTransfer(id) {
  const row = db.prepare(`${TRANSFER_SELECT} WHERE t.id = ?`).get(id);
  if (!row) throw notFound('Không tìm thấy yêu cầu nhượng chỗ.');
  return transferDTO(row);
}

function getTransferRow(id) {
  const row = db.prepare('SELECT * FROM bed_transfers WHERE id = ?').get(id);
  if (!row) throw notFound('Không tìm thấy yêu cầu nhượng chỗ.');
  return row;
}

/**
 * Kiểm tra điều kiện nhượng chỗ theo quy tắc đã thống nhất với quản lý KTX:
 * - Người nhượng phải đang có hợp đồng hiệu lực và không còn nợ hóa đơn.
 * - Người nhận phải là sinh viên đang hoạt động và chưa được xếp chỗ.
 * - Cùng giới tính với tòa nhà (trừ tòa hỗn hợp).
 * - Mỗi sinh viên chỉ có một yêu cầu nhượng chỗ đang chờ xử lý.
 */
function assertEligible(fromStudentId, toStudentId, { ignoreTransferId = null } = {}) {
  if (!fromStudentId) throw badRequest('Vui lòng chọn sinh viên nhượng chỗ.');
  if (!toStudentId) throw badRequest('Vui lòng chọn sinh viên nhận chỗ.');
  if (Number(fromStudentId) === Number(toStudentId)) {
    throw badRequest('Không thể nhượng chỗ cho chính mình.');
  }

  const from = db
    .prepare(
      `SELECT s.*, r.id AS room_id, r.code AS room_code, b.id AS building_id,
              b.code AS building_code, b.name AS building_name, b.gender AS building_gender,
              bd.id AS bed_id, bd.code AS bed_code
       FROM students s
       LEFT JOIN beds bd ON bd.id = s.bed_id
       LEFT JOIN rooms r ON r.id = bd.room_id
       LEFT JOIN buildings b ON b.id = r.building_id
       WHERE s.id = ?`,
    )
    .get(Number(fromStudentId));
  if (!from) throw notFound('Không tìm thấy sinh viên nhượng chỗ.');
  if (from.status !== 'active') throw conflict('Sinh viên nhượng chỗ không còn hoạt động.');
  if (!from.bed_id) throw conflict('Sinh viên nhượng chỗ hiện không ở ký túc xá.');

  const contract = db
    .prepare("SELECT * FROM contracts WHERE student_id = ? AND status = 'active' ORDER BY id DESC")
    .get(from.id);
  if (!contract) throw conflict('Sinh viên nhượng chỗ không có hợp đồng hiệu lực.');

  const unpaid = db
    .prepare(
      `SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total
       FROM invoices WHERE contract_id = ? AND status = 'unpaid'`,
    )
    .get(contract.id);
  if (unpaid.count > 0) {
    throw conflict(
      `Không thể nhượng chỗ khi còn ${unpaid.count} hóa đơn chưa thanh toán (${unpaid.total.toLocaleString('vi-VN')} đ).`,
    );
  }

  const to = db.prepare('SELECT * FROM students WHERE id = ?').get(Number(toStudentId));
  if (!to) throw notFound('Không tìm thấy sinh viên nhận chỗ.');
  if (to.status !== 'active') throw conflict('Sinh viên nhận chỗ không còn hoạt động.');
  if (to.bed_id) throw conflict('Sinh viên nhận chỗ đã được xếp chỗ.');
  const activeContract = db
    .prepare("SELECT id FROM contracts WHERE student_id = ? AND status = 'active'")
    .get(to.id);
  if (activeContract) throw conflict('Sinh viên nhận chỗ đang có hợp đồng hiệu lực.');

  if (from.building_gender !== 'mixed' && to.gender !== from.building_gender) {
    throw conflict(
      `Tòa nhà ${from.building_code} chỉ dành cho ${from.building_gender === 'male' ? 'nam' : 'nữ'}.`,
    );
  }

  const pending = db
    .prepare(
      `SELECT id FROM bed_transfers
       WHERE from_student_id = ? AND status = 'pending' AND id <> ?`,
    )
    .get(from.id, ignoreTransferId ?? -1);
  if (pending) throw conflict('Sinh viên này đã có yêu cầu nhượng chỗ đang chờ xử lý.');

  return { from, to, contract };
}

router.get('/', (req, res) => {
  const where = [];
  const params = [];

  if (req.user.role === 'student') {
    if (!req.userRow.student_id) return res.json({ transfers: [] });
    where.push('(t.from_student_id = ? OR t.to_student_id = ?)');
    params.push(req.userRow.student_id, req.userRow.student_id);
  }
  if (req.query.status) {
    where.push('t.status = ?');
    params.push(String(req.query.status));
  }
  if (req.query.q) {
    const like = `%${String(req.query.q).trim()}%`;
    where.push('(fs.mssv LIKE ? OR fs.full_name LIKE ? OR ts.mssv LIKE ? OR ts.full_name LIKE ?)');
    params.push(like, like, like, like);
  }

  const sql = `${TRANSFER_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY CASE t.status WHEN 'pending' THEN 0 ELSE 1 END,
                        t.created_at DESC, t.id DESC`;
  res.json({ transfers: db.prepare(sql).all(...params).map(transferDTO) });
});

router.get('/:id', (req, res) => {
  const transfer = getTransfer(Number(req.params.id));
  if (
    req.user.role === 'student' &&
    transfer.fromStudentId !== req.userRow.student_id &&
    transfer.toStudentId !== req.userRow.student_id
  ) {
    throw forbidden('Bạn chỉ có thể xem yêu cầu nhượng chỗ liên quan đến mình.');
  }
  res.json({ transfer });
});

router.post('/', (req, res) => {
  const body = req.body || {};
  let fromStudentId;
  if (req.user.role === 'student') {
    fromStudentId = req.userRow.student_id;
    if (!fromStudentId) throw badRequest('Tài khoản chưa được liên kết với hồ sơ sinh viên.');
  } else {
    fromStudentId = Number(body.fromStudentId);
  }
  const toStudentId = Number(body.toStudentId);

  const { from, contract } = assertEligible(fromStudentId, toStudentId);

  const info = db
    .prepare(
      `INSERT INTO bed_transfers
         (from_student_id, to_student_id, contract_id, status, reason, transfer_fee, created_at)
       VALUES (?, ?, ?, 'pending', ?, ?, datetime('now'))`,
    )
    .run(from.id, toStudentId, contract.id, body.reason ? String(body.reason).trim() : null, TRANSFER_FEE);

  res.status(201).json({ transfer: getTransfer(Number(info.lastInsertRowid)) });
});

router.post('/:id/approve', authorize('manager', 'admin'), (req, res) => {
  const id = Number(req.params.id);

  transaction(() => {
    const transfer = getTransferRow(id);
    if (transfer.status !== 'pending') throw conflict('Chỉ có thể duyệt yêu cầu đang chờ xử lý.');

    const { from, to, contract } = assertEligible(
      transfer.from_student_id,
      transfer.to_student_id,
      { ignoreTransferId: transfer.id },
    );

    const endedOn = today();
    db.prepare(
      `UPDATE contracts
       SET status = 'terminated', end_date = ?, terminated_at = datetime('now'),
           updated_at = datetime('now')
       WHERE id = ?`,
    ).run(endedOn, contract.id);
    logContractEvent({
      contractId: contract.id,
      type: 'transferred_out',
      oldRoomId: contract.room_id,
      oldBedId: contract.bed_id,
      note: `Nhượng chỗ cho ${to.full_name} (${to.mssv}).`,
      createdBy: req.userRow.id,
    });

    db.prepare(
      "UPDATE students SET bed_id = NULL, updated_at = datetime('now') WHERE id = ?",
    ).run(from.id);
    db.prepare(
      "UPDATE students SET bed_id = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(contract.bed_id, to.id);

    const endDate =
      contract.end_date && contract.end_date > endedOn
        ? contract.end_date
        : addMonths(endedOn, 12);
    createContract({
      studentId: to.id,
      roomId: contract.room_id,
      bedId: contract.bed_id,
      startDate: endedOn,
      endDate,
      note: `Nhận nhượng chỗ từ ${from.full_name} (${from.mssv}).`,
      createdBy: req.userRow.id,
      eventType: 'transferred_in',
      eventNote: `Nhận nhượng chỗ từ ${from.full_name} (${from.mssv}).`,
    });

    db.prepare(
      `UPDATE bed_transfers
       SET status = 'approved', review_note = ?, reviewed_by = ?, reviewed_at = datetime('now'),
           transfer_fee = ?
       WHERE id = ?`,
    ).run(
      req.body?.reviewNote ? String(req.body.reviewNote).trim() : null,
      req.userRow.id,
      transfer.transfer_fee ?? TRANSFER_FEE,
      id,
    );
  });

  res.json({ transfer: getTransfer(id) });
});

router.post('/:id/reject', authorize('manager', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const transfer = getTransferRow(id);
  if (transfer.status !== 'pending') throw conflict('Chỉ có thể từ chối yêu cầu đang chờ xử lý.');

  db.prepare(
    `UPDATE bed_transfers
     SET status = 'rejected', review_note = ?, reviewed_by = ?, reviewed_at = datetime('now')
     WHERE id = ?`,
  ).run(
    req.body?.reviewNote ? String(req.body.reviewNote).trim() : null,
    req.userRow.id,
    id,
  );

  res.json({ transfer: getTransfer(id) });
});

router.post('/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  const transfer = getTransferRow(id);
  if (transfer.status !== 'pending') throw conflict('Chỉ có thể hủy yêu cầu đang chờ xử lý.');
  if (
    req.user.role === 'student' &&
    transfer.from_student_id !== req.userRow.student_id
  ) {
    throw forbidden('Bạn chỉ có thể hủy yêu cầu nhượng chỗ của mình.');
  }

  db.prepare(
    "UPDATE bed_transfers SET status = 'cancelled', reviewed_at = datetime('now') WHERE id = ?",
  ).run(id);
  res.json({ transfer: getTransfer(id) });
});

export default router;

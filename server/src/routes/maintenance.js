import { Router } from 'express';
import { db } from '../db.js';
import { authenticate, authorize } from '../middleware.js';
import { badRequest, forbidden, notFound } from '../errors.js';
import { maintenanceDTO } from '../serializers.js';

const router = Router();
router.use(authenticate);

const MAINTENANCE_SELECT = `
  SELECT m.*, s.mssv, s.full_name AS student_name,
         r.code AS room_code, b.name AS building_name,
         u.full_name AS handler_name
  FROM maintenance_requests m
  JOIN students s ON s.id = m.student_id
  LEFT JOIN rooms r ON r.id = m.room_id
  LEFT JOIN buildings b ON b.id = r.building_id
  LEFT JOIN users u ON u.id = m.handled_by
`;

const STATUSES = ['pending', 'in_progress', 'done'];

function getRequest(id) {
  const row = db.prepare(`${MAINTENANCE_SELECT} WHERE m.id = ?`).get(id);
  if (!row) throw notFound('Không tìm thấy yêu cầu sửa chữa.');
  return maintenanceDTO(row);
}

router.get('/', (req, res) => {
  const where = [];
  const params = [];

  if (req.user.role === 'student') {
    if (!req.userRow.student_id) return res.json({ requests: [] });
    where.push('m.student_id = ?');
    params.push(req.userRow.student_id);
  }
  if (req.query.status) {
    where.push('m.status = ?');
    params.push(String(req.query.status));
  }
  if (req.query.roomId) {
    where.push('m.room_id = ?');
    params.push(Number(req.query.roomId));
  }
  if (req.query.q) {
    const like = `%${String(req.query.q).trim()}%`;
    where.push('(m.title LIKE ? OR m.description LIKE ? OR s.mssv LIKE ? OR s.full_name LIKE ?)');
    params.push(like, like, like, like);
  }

  const sql = `${MAINTENANCE_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY CASE m.status WHEN 'pending' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
                        m.created_at DESC, m.id DESC`;
  res.json({ requests: db.prepare(sql).all(...params).map(maintenanceDTO) });
});

router.get('/:id', (req, res) => {
  const request = getRequest(Number(req.params.id));
  if (req.user.role === 'student' && request.studentId !== req.userRow.student_id) {
    throw forbidden('Bạn chỉ có thể xem yêu cầu sửa chữa của mình.');
  }
  res.json({ request });
});

router.post('/', authorize('student'), (req, res) => {
  const studentId = req.userRow.student_id;
  if (!studentId) throw badRequest('Tài khoản chưa được liên kết với hồ sơ sinh viên.');
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  if (!student) throw notFound('Không tìm thấy hồ sơ sinh viên.');

  const body = req.body || {};
  const title = body.title ? String(body.title).trim() : '';
  const description = body.description ? String(body.description).trim() : '';
  if (!title) throw badRequest('Tiêu đề yêu cầu là bắt buộc.');
  if (!description) throw badRequest('Mô tả sự cố là bắt buộc.');

  let roomId = student.bed_id
    ? db.prepare('SELECT room_id FROM beds WHERE id = ?').get(student.bed_id)?.room_id
    : null;
  if (body.roomId) {
    const room = db.prepare('SELECT id FROM rooms WHERE id = ?').get(Number(body.roomId));
    if (!room) throw badRequest('Phòng không tồn tại.');
    roomId = room.id;
  }

  const info = db
    .prepare(
      `INSERT INTO maintenance_requests
         (student_id, room_id, title, description, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'pending', datetime('now'), datetime('now'))`,
    )
    .run(studentId, roomId, title, description);

  res.status(201).json({ request: getRequest(Number(info.lastInsertRowid)) });
});

router.put('/:id', authorize('manager', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM maintenance_requests WHERE id = ?').get(id);
  if (!current) throw notFound('Không tìm thấy yêu cầu sửa chữa.');

  const body = req.body || {};
  const status = body.status ?? current.status;
  if (!STATUSES.includes(status)) throw badRequest('Trạng thái xử lý không hợp lệ.');
  const responseNote =
    body.responseNote !== undefined ? String(body.responseNote).trim() : current.response_note;

  db.prepare(
    `UPDATE maintenance_requests
     SET status = ?, response_note = ?, handled_by = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(status, responseNote || null, req.userRow.id, id);

  res.json({ request: getRequest(id) });
});

export default router;

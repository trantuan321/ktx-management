import { Router } from 'express';
import { db } from '../db.js';
import { authenticate, authorize } from '../middleware.js';
import { badRequest, forbidden, notFound } from '../errors.js';
import { notificationDTO } from '../serializers.js';

const router = Router();
router.use(authenticate);

const NOTIFICATION_SELECT = `
  SELECT n.*, u.full_name AS author_name
  FROM notifications n
  LEFT JOIN users u ON u.id = n.created_by
`;

const AUDIENCES = ['all', 'student', 'manager'];

function getNotification(id) {
  const row = db.prepare(`${NOTIFICATION_SELECT} WHERE n.id = ?`).get(id);
  if (!row) throw notFound('Không tìm thấy thông báo.');
  return notificationDTO(row);
}

function visibleAudiences(role) {
  // Quản lý/quản trị xem được tất cả thông báo để kiểm duyệt;
  // sinh viên chỉ nhận thông báo chung hoặc dành cho sinh viên.
  if (role === 'admin' || role === 'manager') return AUDIENCES;
  return ['all', 'student'];
}

router.get('/', (req, res) => {
  const where = [];
  const params = [];

  const audiences = visibleAudiences(req.user.role);
  where.push(`n.audience IN (${audiences.map(() => '?').join(', ')})`);
  params.push(...audiences);

  if (req.query.audience && AUDIENCES.includes(String(req.query.audience))) {
    where.push('n.audience = ?');
    params.push(String(req.query.audience));
  }
  if (req.query.q) {
    const like = `%${String(req.query.q).trim()}%`;
    where.push('(n.title LIKE ? OR n.content LIKE ?)');
    params.push(like, like);
  }

  const sql = `${NOTIFICATION_SELECT}
               WHERE ${where.join(' AND ')}
               ORDER BY n.is_pinned DESC, n.created_at DESC, n.id DESC`;
  res.json({ notifications: db.prepare(sql).all(...params).map(notificationDTO) });
});

router.get('/:id', (req, res) => {
  const notification = getNotification(Number(req.params.id));
  if (!visibleAudiences(req.user.role).includes(notification.audience)) {
    throw forbidden('Bạn không có quyền xem thông báo này.');
  }
  res.json({ notification });
});

router.post('/', authorize('manager', 'admin'), (req, res) => {
  const body = req.body || {};
  const title = body.title ? String(body.title).trim() : '';
  const content = body.content ? String(body.content).trim() : '';
  if (!title) throw badRequest('Tiêu đề thông báo là bắt buộc.');
  if (!content) throw badRequest('Nội dung thông báo là bắt buộc.');

  const audience = body.audience || 'all';
  if (!AUDIENCES.includes(audience)) throw badRequest('Đối tượng nhận thông báo không hợp lệ.');

  const info = db
    .prepare(
      `INSERT INTO notifications (title, content, audience, is_pinned, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    )
    .run(title, content, audience, body.isPinned ? 1 : 0, req.userRow.id);

  res.status(201).json({ notification: getNotification(Number(info.lastInsertRowid)) });
});

router.put('/:id', authorize('manager', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  if (!current) throw notFound('Không tìm thấy thông báo.');

  const body = req.body || {};
  const title = body.title !== undefined ? String(body.title).trim() : current.title;
  const content = body.content !== undefined ? String(body.content).trim() : current.content;
  if (!title) throw badRequest('Tiêu đề thông báo là bắt buộc.');
  if (!content) throw badRequest('Nội dung thông báo là bắt buộc.');
  const audience = body.audience ?? current.audience;
  if (!AUDIENCES.includes(audience)) throw badRequest('Đối tượng nhận thông báo không hợp lệ.');
  const isPinned = body.isPinned !== undefined ? (body.isPinned ? 1 : 0) : current.is_pinned;

  db.prepare(
    `UPDATE notifications
     SET title = ?, content = ?, audience = ?, is_pinned = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(title, content, audience, isPinned, id);

  res.json({ notification: getNotification(id) });
});

router.delete('/:id', authorize('manager', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT id FROM notifications WHERE id = ?').get(id);
  if (!current) throw notFound('Không tìm thấy thông báo.');
  db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
  res.json({ deleted: true });
});

export default router;

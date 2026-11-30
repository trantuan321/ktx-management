import { useCallback, useEffect, useState } from 'react';
import { api, formatAudience, formatDate } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  Badge,
  EmptyState,
  ErrorBanner,
  Field,
  LoadingBlock,
  Modal,
  PageHeader,
} from '../components/ui.jsx';

function emptyForm() {
  return { title: '', content: '', audience: 'all', isPinned: false };
}

export default function Notifications() {
  const { user } = useAuth();
  const canManage = user.role !== 'student';
  const toast = useToast();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ q: '', audience: '' });

  const [viewTarget, setViewTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.q.trim()) params.set('q', filters.q.trim());
      if (canManage && filters.audience) params.set('audience', filters.audience);
      const query = params.toString();
      const result = await api(`/notifications${query ? `?${query}` : ''}`);
      setNotifications(result.notifications);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, canManage]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditTarget({});
    setForm(emptyForm());
  };

  const openEdit = (notification) => {
    setEditTarget(notification);
    setForm({
      title: notification.title,
      content: notification.content,
      audience: notification.audience,
      isPinned: notification.isPinned,
    });
  };

  const submit = async () => {
    if (!form.title.trim() || !form.content.trim()) {
      toast('Vui lòng nhập tiêu đề và nội dung thông báo.', 'error');
      return;
    }
    setSaving(true);
    try {
      const body = {
        title: form.title.trim(),
        content: form.content.trim(),
        audience: form.audience,
        isPinned: form.isPinned,
      };
      if (editTarget?.id) {
        await api(`/notifications/${editTarget.id}`, { method: 'PUT', body });
        toast('Đã cập nhật thông báo.');
      } else {
        await api('/notifications', { method: 'POST', body });
        toast('Đã đăng thông báo.');
      }
      setEditTarget(null);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (notification) => {
    if (!window.confirm(`Xóa thông báo "${notification.title}"?`)) return;
    try {
      await api(`/notifications/${notification.id}`, { method: 'DELETE' });
      toast('Đã xóa thông báo.');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Thông báo KTX"
        subtitle={
          canManage
            ? 'Đăng thông báo chung hoặc theo đối tượng và ghim thông báo quan trọng.'
            : 'Nhận thông báo mới nhất từ ban quản lý ký túc xá.'
        }
        actions={
          canManage ? (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              Đăng thông báo
            </button>
          ) : null
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      <div className="filters">
        <Field label="Tìm kiếm">
          <input
            className="input"
            value={filters.q}
            onChange={(event) =>
              setFilters((current) => ({ ...current, q: event.target.value }))
            }
            placeholder="Tiêu đề hoặc nội dung..."
          />
        </Field>
        {canManage ? (
          <Field label="Đối tượng">
            <select
              className="select"
              value={filters.audience}
              onChange={(event) =>
                setFilters((current) => ({ ...current, audience: event.target.value }))
              }
            >
              <option value="">Tất cả</option>
              <option value="all">Tất cả</option>
              <option value="student">Sinh viên</option>
              <option value="manager">Quản lý</option>
            </select>
          </Field>
        ) : null}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Bảng tin</h3>
          {loading ? null : <span className="pill">{notifications.length} thông báo</span>}
        </div>
        <div className="card-body flush">
          {loading ? (
            <LoadingBlock />
          ) : notifications.length === 0 ? (
            <EmptyState
              icon="bell"
              title="Chưa có thông báo"
              description="Thông báo từ ban quản lý sẽ xuất hiện tại đây."
            />
          ) : (
            <div className="table-wrap tight">
              <table>
                <thead>
                  <tr>
                    <th>Tiêu đề</th>
                    <th>Đối tượng</th>
                    <th>Ngày đăng</th>
                    {canManage ? <th>Người đăng</th> : null}
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {notifications.map((notification) => (
                    <tr key={notification.id}>
                      <td>
                        <div className="cell-strong">
                          {notification.isPinned ? (
                            <Badge variant="warning">Ghim</Badge>
                          ) : null}{' '}
                          {notification.title}
                        </div>
                        <div className="cell-sub clamp-2">{notification.content}</div>
                      </td>
                      <td>
                        <Badge variant={notification.audience === 'all' ? 'info' : 'neutral'}>
                          {formatAudience(notification.audience)}
                        </Badge>
                      </td>
                      <td>{formatDate(notification.createdAt)}</td>
                      {canManage ? <td>{notification.authorName || '—'}</td> : null}
                      <td>
                        <div className="action-group stacked">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setViewTarget(notification)}
                          >
                            Xem
                          </button>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => openEdit(notification)}
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => remove(notification)}
                              >
                                Xóa
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(viewTarget)}
        title={viewTarget?.title || 'Thông báo'}
        onClose={() => setViewTarget(null)}
      >
        {viewTarget ? (
          <>
            <div className="detail-list">
              <div className="detail-row">
                <span>Đối tượng</span>
                <span>{formatAudience(viewTarget.audience)}</span>
              </div>
              <div className="detail-row">
                <span>Ngày đăng</span>
                <span>{formatDate(viewTarget.createdAt)}</span>
              </div>
              <div className="detail-row">
                <span>Người đăng</span>
                <span>{viewTarget.authorName || '—'}</span>
              </div>
            </div>
            <p className="notification-content">{viewTarget.content}</p>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        title={editTarget?.id ? 'Sửa thông báo' : 'Đăng thông báo'}
        onClose={() => setEditTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditTarget(null)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" onClick={submit} disabled={saving}>
              {saving ? 'Đang lưu...' : editTarget?.id ? 'Lưu thay đổi' : 'Đăng thông báo'}
            </button>
          </>
        }
      >
        <Field label="Tiêu đề" required>
          <input
            className="input"
            value={form.title}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            placeholder="VD: Lịch thu phí tháng 11/2026"
          />
        </Field>
        <div className="mt">
          <Field label="Nội dung" required>
            <textarea
              className="textarea"
              rows="6"
              value={form.content}
              onChange={(event) =>
                setForm((current) => ({ ...current, content: event.target.value }))
              }
              placeholder="Nội dung thông báo gửi đến sinh viên/quản lý..."
            />
          </Field>
        </div>
        <div className="grid-2 mt">
          <Field label="Đối tượng nhận">
            <select
              className="select"
              value={form.audience}
              onChange={(event) =>
                setForm((current) => ({ ...current, audience: event.target.value }))
              }
            >
              <option value="all">Tất cả</option>
              <option value="student">Sinh viên</option>
              <option value="manager">Quản lý</option>
            </select>
          </Field>
          <Field label="Ghim thông báo">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(event) =>
                  setForm((current) => ({ ...current, isPinned: event.target.checked }))
                }
              />
              Hiển thị ở đầu bảng tin
            </label>
          </Field>
        </div>
      </Modal>
    </div>
  );
}

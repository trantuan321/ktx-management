import { useCallback, useEffect, useState } from 'react';
import { api, formatDate, formatMaintenanceStatus } from '../api.js';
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

function statusVariant(status) {
  return (
    { pending: 'warning', in_progress: 'info', done: 'success' }[status] || 'neutral'
  );
}

export default function Maintenance() {
  const { user } = useAuth();
  const isManager = user.role !== 'student';
  const toast = useToast();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ status: '', q: '' });

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ title: '', description: '' });
  const [updateTarget, setUpdateTarget] = useState(null);
  const [updateForm, setUpdateForm] = useState({ status: 'pending', responseNote: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.q.trim()) params.set('q', filters.q.trim());
      const query = params.toString();
      const result = await api(`/maintenance${query ? `?${query}` : ''}`);
      setRequests(result.requests);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submitCreate = async () => {
    if (!createForm.title.trim() || !createForm.description.trim()) {
      toast('Vui lòng nhập tiêu đề và mô tả sự cố.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api('/maintenance', {
        method: 'POST',
        body: {
          title: createForm.title.trim(),
          description: createForm.description.trim(),
        },
      });
      toast('Đã gửi yêu cầu sửa chữa.');
      setCreateOpen(false);
      setCreateForm({ title: '', description: '' });
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openUpdate = (request) => {
    setUpdateTarget(request);
    setUpdateForm({ status: request.status, responseNote: request.responseNote || '' });
  };

  const submitUpdate = async () => {
    setSaving(true);
    try {
      await api(`/maintenance/${updateTarget.id}`, {
        method: 'PUT',
        body: {
          status: updateForm.status,
          responseNote: updateForm.responseNote.trim(),
        },
      });
      toast('Đã cập nhật trạng thái xử lý.');
      setUpdateTarget(null);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const pendingCount = requests.filter((item) => item.status === 'pending').length;

  return (
    <div>
      <PageHeader
        title={isManager ? 'Xử lý sửa chữa' : 'Yêu cầu sửa chữa'}
        subtitle={
          isManager
            ? 'Tiếp nhận và cập nhật trạng thái xử lý sự cố trong ký túc xá.'
            : 'Gửi yêu cầu sửa chữa và theo dõi tiến độ xử lý.'
        }
        actions={
          !isManager ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              Gửi yêu cầu sửa chữa
            </button>
          ) : null
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      <div className="filters">
        <Field label="Trạng thái">
          <select
            className="select"
            value={filters.status}
            onChange={(event) =>
              setFilters((current) => ({ ...current, status: event.target.value }))
            }
          >
            <option value="">Tất cả</option>
            <option value="pending">Chờ xử lý</option>
            <option value="in_progress">Đang xử lý</option>
            <option value="done">Hoàn thành</option>
          </select>
        </Field>
        {isManager ? (
          <Field label="Tìm kiếm">
            <input
              className="input"
              value={filters.q}
              onChange={(event) =>
                setFilters((current) => ({ ...current, q: event.target.value }))
              }
              placeholder="MSSV, họ tên, nội dung..."
            />
          </Field>
        ) : null}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Danh sách yêu cầu</h3>
          {loading ? null : (
            <span className="pill">
              {requests.length} yêu cầu · {pendingCount} chờ xử lý
            </span>
          )}
        </div>
        <div className="card-body flush">
          {loading ? (
            <LoadingBlock />
          ) : requests.length === 0 ? (
            <EmptyState
              icon="wrench"
              title="Chưa có yêu cầu sửa chữa"
              description="Yêu cầu sửa chữa sẽ xuất hiện tại đây."
            />
          ) : (
            <div className="table-wrap tight">
              <table>
                <thead>
                  <tr>
                    <th>Tiêu đề</th>
                    {isManager ? <th>Sinh viên</th> : null}
                    <th>Phòng</th>
                    <th>Ngày gửi</th>
                    <th>Trạng thái</th>
                    <th>Phản hồi</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        <div className="cell-strong">{request.title}</div>
                        <div className="cell-sub clamp-2">{request.description}</div>
                      </td>
                      {isManager ? (
                        <td>
                          <div className="cell-strong">{request.studentName}</div>
                          <div className="cell-sub">{request.mssv}</div>
                        </td>
                      ) : null}
                      <td>
                        {request.roomCode || '—'}
                        {request.buildingName ? (
                          <div className="cell-sub">{request.buildingName}</div>
                        ) : null}
                      </td>
                      <td>{formatDate(request.createdAt)}</td>
                      <td>
                        <Badge variant={statusVariant(request.status)}>
                          {formatMaintenanceStatus(request.status)}
                        </Badge>
                      </td>
                      <td className="muted">{request.responseNote || '—'}</td>
                      <td>
                        {isManager ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => openUpdate(request)}
                          >
                            Cập nhật
                          </button>
                        ) : (
                          <span className="muted">Theo dõi</span>
                        )}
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
        open={createOpen}
        title="Gửi yêu cầu sửa chữa"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" onClick={submitCreate} disabled={saving}>
              {saving ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </button>
          </>
        }
      >
        <div className="alert alert-info">
          Yêu cầu sẽ được gửi kèm phòng hiện tại của bạn để ban quản lý xử lý.
        </div>
        <Field label="Tiêu đề" required>
          <input
            className="input"
            value={createForm.title}
            onChange={(event) =>
              setCreateForm((current) => ({ ...current, title: event.target.value }))
            }
            placeholder="VD: Điều hòa không mát"
          />
        </Field>
        <div className="mt">
          <Field label="Mô tả sự cố" required>
            <textarea
              className="textarea"
              rows="5"
              value={createForm.description}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="Mô tả chi tiết tình trạng để kỹ thuật viên dễ xử lý..."
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(updateTarget)}
        title={updateTarget ? `Xử lý: ${updateTarget.title}` : 'Cập nhật xử lý'}
        onClose={() => setUpdateTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setUpdateTarget(null)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" onClick={submitUpdate} disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu cập nhật'}
            </button>
          </>
        }
      >
        {updateTarget ? (
          <>
            <div className="detail-list">
              <div className="detail-row">
                <span>Sinh viên</span>
                <span>
                  {updateTarget.studentName} ({updateTarget.mssv})
                </span>
              </div>
              <div className="detail-row">
                <span>Phòng</span>
                <span>{updateTarget.roomCode || '—'}</span>
              </div>
              <div className="detail-row">
                <span>Mô tả</span>
                <span>{updateTarget.description}</span>
              </div>
            </div>
            <div className="mt">
              <Field label="Trạng thái xử lý">
                <select
                  className="select"
                  value={updateForm.status}
                  onChange={(event) =>
                    setUpdateForm((current) => ({ ...current, status: event.target.value }))
                  }
                >
                  <option value="pending">Chờ xử lý</option>
                  <option value="in_progress">Đang xử lý</option>
                  <option value="done">Hoàn thành</option>
                </select>
              </Field>
            </div>
            <div className="mt">
              <Field label="Phản hồi cho sinh viên">
                <textarea
                  className="textarea"
                  value={updateForm.responseNote}
                  onChange={(event) =>
                    setUpdateForm((current) => ({ ...current, responseNote: event.target.value }))
                  }
                  placeholder="VD: Đã cử kỹ thuật viên, dự kiến hoàn thành trong hôm nay."
                />
              </Field>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

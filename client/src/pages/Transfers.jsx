import { useCallback, useEffect, useState } from 'react';
import {
  api,
  formatDate,
  formatMoney,
  formatTransferStatus,
} from '../api.js';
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
    {
      pending: 'warning',
      approved: 'success',
      rejected: 'danger',
      cancelled: 'neutral',
    }[status] || 'neutral'
  );
}

export default function Transfers() {
  const { user, student } = useAuth();
  const isManager = user.role !== 'student';
  const toast = useToast();

  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [createForm, setCreateForm] = useState({ toStudentId: '', reason: '' });

  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (isManager && statusFilter) params.set('status', statusFilter);
      const query = params.toString();
      const result = await api(`/transfers${query ? `?${query}` : ''}`);
      setTransfers(result.transfers);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isManager, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openCreate = async () => {
    setCreateOpen(true);
    setCreateForm({ toStudentId: '', reason: '' });
    try {
      const result = await api('/students?resident=false&status=active');
      setCandidates(result.students.filter((item) => item.id !== student?.id));
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const submitCreate = async () => {
    if (!createForm.toStudentId) {
      toast('Vui lòng chọn sinh viên nhận chỗ.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api('/transfers', {
        method: 'POST',
        body: {
          toStudentId: Number(createForm.toStudentId),
          reason: createForm.reason.trim(),
        },
      });
      toast('Đã gửi yêu cầu nhượng chỗ. Vui lòng chờ quản lý duyệt.');
      setCreateOpen(false);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cancelTransfer = async (transfer) => {
    if (!window.confirm('Hủy yêu cầu nhượng chỗ này?')) return;
    try {
      await api(`/transfers/${transfer.id}/cancel`, { method: 'POST' });
      toast('Đã hủy yêu cầu nhượng chỗ.');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const submitApprove = async () => {
    setSaving(true);
    try {
      await api(`/transfers/${approveTarget.id}/approve`, {
        method: 'POST',
        body: { reviewNote: reviewNote.trim() },
      });
      toast('Đã duyệt nhượng chỗ và cập nhật hợp đồng, giường.');
      setApproveTarget(null);
      setReviewNote('');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitReject = async () => {
    setSaving(true);
    try {
      await api(`/transfers/${rejectTarget.id}/reject`, {
        method: 'POST',
        body: { reviewNote: reviewNote.trim() },
      });
      toast('Đã từ chối yêu cầu nhượng chỗ.');
      setRejectTarget(null);
      setReviewNote('');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const canCreate = !isManager && Boolean(student?.roomCode);

  return (
    <div>
      <PageHeader
        title={isManager ? 'Duyệt nhượng chỗ' : 'Nhượng chỗ nội trú'}
        subtitle={
          isManager
            ? 'Xem xét yêu cầu nhượng chỗ giữa sinh viên và cập nhật hợp đồng tương ứng.'
            : 'Gửi yêu cầu nhượng chỗ cho sinh viên chưa có chỗ ở và theo dõi trạng thái.'
        }
        actions={
          !isManager ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={openCreate}
              disabled={!canCreate}
            >
              Tạo yêu cầu nhượng chỗ
            </button>
          ) : null
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      {!isManager && !student?.roomCode ? (
        <div className="alert alert-warning">
          Bạn cần có chỗ ở hiện tại (hợp đồng hiệu lực) để có thể nhượng chỗ.
        </div>
      ) : null}

      <div className="alert alert-info">
        <span>
          <strong>Quy tắc nhượng chỗ:</strong> người nhận phải là sinh viên đang hoạt động, chưa có
          chỗ ở và cùng giới tính với tòa nhà; người nhượng không còn nợ hóa đơn. Yêu cầu cần được
          quản lý KTX duyệt.
        </span>
      </div>

      {isManager ? (
        <div className="filters">
          <Field label="Trạng thái">
            <select
              className="select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="pending">Chờ duyệt</option>
              <option value="approved">Đã duyệt</option>
              <option value="rejected">Từ chối</option>
              <option value="cancelled">Đã hủy</option>
            </select>
          </Field>
        </div>
      ) : null}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Danh sách yêu cầu</h3>
          {loading ? null : <span className="pill">{transfers.length} yêu cầu</span>}
        </div>
        <div className="card-body flush">
          {loading ? (
            <LoadingBlock />
          ) : transfers.length === 0 ? (
            <EmptyState
              icon="swap"
              title="Chưa có yêu cầu nhượng chỗ"
              description="Yêu cầu của sinh viên sẽ xuất hiện tại đây."
            />
          ) : (
            <div className="table-wrap tight">
              <table>
                <thead>
                  <tr>
                    <th>Người nhượng</th>
                    <th>Người nhận</th>
                    <th>Phòng / giường</th>
                    <th>Lý do</th>
                    <th>Phí</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {transfers.map((transfer) => (
                    <tr key={transfer.id}>
                      <td>
                        <div className="cell-strong">{transfer.fromName}</div>
                        <div className="cell-sub">{transfer.fromMssv}</div>
                      </td>
                      <td>
                        <div className="cell-strong">{transfer.toName}</div>
                        <div className="cell-sub">{transfer.toMssv}</div>
                      </td>
                      <td>
                        {transfer.roomCode ? (
                          <>
                            <div className="cell-strong">
                              {transfer.roomCode} · {transfer.bedCode}
                            </div>
                            <div className="cell-sub">{transfer.buildingName}</div>
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="muted">{transfer.reason || '—'}</td>
                      <td>{formatMoney(transfer.transferFee)}</td>
                      <td>
                        <Badge variant={statusVariant(transfer.status)}>
                          {formatTransferStatus(transfer.status)}
                        </Badge>
                        {transfer.reviewNote ? (
                          <div className="cell-sub">{transfer.reviewNote}</div>
                        ) : null}
                        <div className="cell-sub">{formatDate(transfer.createdAt)}</div>
                      </td>
                      <td>
                        {isManager && transfer.status === 'pending' ? (
                          <div className="action-group">
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => {
                                setApproveTarget(transfer);
                                setReviewNote('');
                              }}
                            >
                              Duyệt
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => {
                                setRejectTarget(transfer);
                                setReviewNote('');
                              }}
                            >
                              Từ chối
                            </button>
                          </div>
                        ) : !isManager &&
                          transfer.status === 'pending' &&
                          transfer.fromStudentId === student?.id ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => cancelTransfer(transfer)}
                          >
                            Hủy
                          </button>
                        ) : (
                          <span className="muted">Đã xử lý</span>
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
        title="Tạo yêu cầu nhượng chỗ"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={submitCreate}
              disabled={saving || !createForm.toStudentId}
            >
              {saving ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </button>
          </>
        }
      >
        <div className="alert alert-info">
          Bạn đang nhượng chỗ tại phòng <strong>{student?.roomCode}</strong>
          {student?.bedCode ? ` · giường ${student.bedCode}` : ''}. Chỉ sinh viên chưa có chỗ ở mới
          có thể nhận.
        </div>
        <Field label="Sinh viên nhận chỗ" required>
          <select
            className="select"
            value={createForm.toStudentId}
            onChange={(event) =>
              setCreateForm((current) => ({ ...current, toStudentId: event.target.value }))
            }
          >
            <option value="">Chọn sinh viên chưa có chỗ</option>
            {candidates.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.mssv} · {candidate.fullName} · {candidate.className || '—'}
              </option>
            ))}
          </select>
        </Field>
        <div className="mt">
          <Field label="Lý do nhượng chỗ">
            <textarea
              className="textarea"
              value={createForm.reason}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, reason: event.target.value }))
              }
              placeholder="VD: Chuyển sang ở cùng bạn cùng lớp."
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(approveTarget)}
        title={approveTarget ? `Duyệt nhượng chỗ: ${approveTarget.fromName} → ${approveTarget.toName}` : 'Duyệt'}
        onClose={() => setApproveTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setApproveTarget(null)}>
              Hủy
            </button>
            <button type="button" className="btn btn-success" onClick={submitApprove} disabled={saving}>
              {saving ? 'Đang xử lý...' : 'Duyệt nhượng chỗ'}
            </button>
          </>
        }
      >
        {approveTarget ? (
          <>
            <div className="detail-list">
              <div className="detail-row">
                <span>Người nhượng</span>
                <span>
                  {approveTarget.fromName} ({approveTarget.fromMssv})
                </span>
              </div>
              <div className="detail-row">
                <span>Người nhận</span>
                <span>
                  {approveTarget.toName} ({approveTarget.toMssv})
                </span>
              </div>
              <div className="detail-row">
                <span>Phòng / giường</span>
                <span>
                  {approveTarget.roomCode} · {approveTarget.bedCode}
                </span>
              </div>
              <div className="detail-row">
                <span>Lý do</span>
                <span>{approveTarget.reason || '—'}</span>
              </div>
            </div>
            <div className="alert alert-warning mt">
              Khi duyệt, hợp đồng của người nhượng sẽ kết thúc và hợp đồng mới được tạo cho người nhận
              trên cùng giường.
            </div>
            <Field label="Ghi chú duyệt">
              <textarea
                className="textarea"
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
                placeholder="VD: Đã kiểm tra công nợ và điều kiện."
              />
            </Field>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        title={rejectTarget ? `Từ chối nhượng chỗ: ${rejectTarget.fromName} → ${rejectTarget.toName}` : 'Từ chối'}
        onClose={() => setRejectTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRejectTarget(null)}>
              Hủy
            </button>
            <button type="button" className="btn btn-danger" onClick={submitReject} disabled={saving}>
              {saving ? 'Đang xử lý...' : 'Xác nhận từ chối'}
            </button>
          </>
        }
      >
        <Field label="Lý do từ chối">
          <textarea
            className="textarea"
            value={reviewNote}
            onChange={(event) => setReviewNote(event.target.value)}
            placeholder="VD: Người nhận chưa đủ điều kiện."
          />
        </Field>
      </Modal>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  api,
  formatContractEvent,
  formatContractStatus,
  formatDate,
  formatDateOnly,
  formatInvoiceStatus,
  formatMoney,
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
  return { active: 'success', expired: 'warning', terminated: 'neutral' }[status] || 'neutral';
}

function invoiceVariant(status) {
  return { paid: 'success', unpaid: 'warning' }[status] || 'neutral';
}

export default function Contracts() {
  const { user } = useAuth();
  const isManager = user.role !== 'student';
  const toast = useToast();

  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ status: '', q: '', expiring: false });

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [renewTarget, setRenewTarget] = useState(null);
  const [renewForm, setRenewForm] = useState({ months: 12, note: '' });
  const [changeTarget, setChangeTarget] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [beds, setBeds] = useState([]);
  const [selectedBedId, setSelectedBedId] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [terminateTarget, setTerminateTarget] = useState(null);
  const [terminateForm, setTerminateForm] = useState({ reason: '', force: false });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (isManager) {
        if (filters.status) params.set('status', filters.status);
        if (filters.q.trim()) params.set('q', filters.q.trim());
        if (filters.expiring) params.set('expiring', 'true');
      }
      const query = params.toString();
      const result = await api(`/contracts${query ? `?${query}` : ''}`);
      setContracts(result.contracts);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, isManager]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openDetail = async (contract) => {
    setDetail({ contract, events: [], invoices: [] });
    setDetailLoading(true);
    try {
      const result = await api(`/contracts/${contract.id}`);
      setDetail(result);
    } catch (err) {
      toast(err.message, 'error');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openRenew = (contract) => {
    setRenewTarget(contract);
    setRenewForm({ months: 12, note: '' });
  };

  const submitRenew = async () => {
    setSaving(true);
    try {
      await api(`/contracts/${renewTarget.id}/renew`, {
        method: 'POST',
        body: { months: Number(renewForm.months), note: renewForm.note.trim() },
      });
      toast('Đã gia hạn hợp đồng.');
      setRenewTarget(null);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const loadBeds = async (roomId) => {
    if (!roomId) {
      setBeds([]);
      setSelectedBedId('');
      return;
    }
    try {
      const result = await api(`/beds?roomId=${roomId}&status=available`);
      setBeds(result.beds);
      setSelectedBedId(result.beds[0]?.id || '');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const openChange = async (contract) => {
    setChangeTarget(contract);
    setChangeNote('');
    try {
      const result = await api('/rooms?available=true');
      setRooms(result.rooms);
      const roomId = result.rooms[0]?.id || '';
      setSelectedRoomId(roomId);
      await loadBeds(roomId);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleRoomChange = async (event) => {
    const roomId = event.target.value;
    setSelectedRoomId(roomId);
    await loadBeds(roomId);
  };

  const submitChange = async () => {
    if (!selectedBedId) {
      toast('Vui lòng chọn giường mới.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api(`/contracts/${changeTarget.id}/change-room`, {
        method: 'POST',
        body: { bedId: Number(selectedBedId), note: changeNote.trim() },
      });
      toast('Đã chuyển phòng và cập nhật giường.');
      setChangeTarget(null);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openTerminate = (contract) => {
    setTerminateTarget(contract);
    setTerminateForm({ reason: '', force: false });
  };

  const submitTerminate = async () => {
    setSaving(true);
    try {
      await api(`/contracts/${terminateTarget.id}/terminate`, {
        method: 'POST',
        body: {
          reason: terminateForm.reason.trim(),
          force: terminateForm.force || undefined,
        },
      });
      toast('Đã trả phòng và kết thúc hợp đồng.');
      setTerminateTarget(null);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = contracts.filter((item) => item.status === 'active').length;

  return (
    <div>
      <PageHeader
        title={isManager ? 'Quản lý hợp đồng' : 'Hợp đồng nội trú của tôi'}
        subtitle={
          isManager
            ? 'Gia hạn, chuyển phòng, trả phòng và theo dõi lịch sử hợp đồng.'
            : 'Xem thông tin hợp đồng, thời hạn và lịch sử thay đổi.'
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      {isManager ? (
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
              <option value="active">Hiệu lực</option>
              <option value="expired">Hết hạn</option>
              <option value="terminated">Đã kết thúc</option>
            </select>
          </Field>
          <Field label="Tìm kiếm">
            <input
              className="input"
              value={filters.q}
              onChange={(event) =>
                setFilters((current) => ({ ...current, q: event.target.value }))
              }
              placeholder="MSSV, họ tên, mã hợp đồng..."
            />
          </Field>
          <Field label="Lọc nhanh">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={filters.expiring}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, expiring: event.target.checked }))
                }
              />
              Sắp hết hạn (30 ngày)
            </label>
          </Field>
        </div>
      ) : null}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Danh sách hợp đồng</h3>
          {loading ? null : (
            <span className="pill">
              {contracts.length} hợp đồng · {activeCount} hiệu lực
            </span>
          )}
        </div>
        <div className="card-body flush">
          {loading ? (
            <LoadingBlock />
          ) : contracts.length === 0 ? (
            <EmptyState
              icon="document"
              title="Chưa có hợp đồng"
              description="Hợp đồng được tạo tự động khi đơn đăng ký được duyệt."
            />
          ) : (
            <div className="table-wrap tight">
              <table>
                <thead>
                  <tr>
                    <th>Mã hợp đồng</th>
                    {isManager ? <th>Sinh viên</th> : null}
                    <th>Phòng / giường</th>
                    <th>Thời hạn</th>
                    <th>Trạng thái</th>
                    <th>Công nợ</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {contracts.map((contract) => (
                    <tr key={contract.id}>
                      <td className="mono cell-strong">{contract.contractCode || `#${contract.id}`}</td>
                      {isManager ? (
                        <td>
                          <div className="cell-strong">{contract.studentName}</div>
                          <div className="cell-sub">
                            {contract.mssv} · {contract.className || '—'}
                          </div>
                        </td>
                      ) : null}
                      <td>
                        <div className="cell-strong">
                          {contract.roomCode} · {contract.bedCode}
                        </div>
                        <div className="cell-sub">{contract.buildingName}</div>
                      </td>
                      <td>
                        <div>{formatDateOnly(contract.startDate)}</div>
                        <div className="cell-sub">đến {formatDateOnly(contract.endDate)}</div>
                        {contract.isExpiringSoon ? (
                          <Badge variant="warning">Còn {contract.daysLeft} ngày</Badge>
                        ) : null}
                      </td>
                      <td>
                        <Badge variant={statusVariant(contract.status)}>
                          {formatContractStatus(contract.status)}
                        </Badge>
                      </td>
                      <td>
                        {contract.unpaidCount > 0 ? (
                          <>
                            <div className="cell-strong">{formatMoney(contract.unpaidTotal)}</div>
                            <div className="cell-sub">{contract.unpaidCount} hóa đơn</div>
                          </>
                        ) : (
                          <span className="muted">Không nợ</span>
                        )}
                      </td>
                      <td>
                        <div className="action-group stacked">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openDetail(contract)}
                          >
                            Chi tiết
                          </button>
                          {isManager && contract.status === 'active' ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => openRenew(contract)}
                              >
                                Gia hạn
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => openChange(contract)}
                              >
                                Chuyển phòng
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => openTerminate(contract)}
                              >
                                Trả phòng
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
        open={Boolean(detail)}
        title={
          detail ? `Hợp đồng ${detail.contract.contractCode || `#${detail.contract.id}`}` : 'Hợp đồng'
        }
        onClose={() => setDetail(null)}
        width="820px"
      >
        {detail ? (
          detailLoading ? (
            <LoadingBlock />
          ) : (
            <>
              <div className="grid-2">
                <div className="detail-list">
                  <div className="detail-row">
                    <span>Sinh viên</span>
                    <span>
                      {detail.contract.studentName} ({detail.contract.mssv})
                    </span>
                  </div>
                  <div className="detail-row">
                    <span>Phòng / giường</span>
                    <span>
                      {detail.contract.roomCode} · {detail.contract.bedCode}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span>Tòa nhà</span>
                    <span>{detail.contract.buildingName}</span>
                  </div>
                  <div className="detail-row">
                    <span>Thời hạn</span>
                    <span>
                      {formatDateOnly(detail.contract.startDate)} →{' '}
                      {formatDateOnly(detail.contract.endDate)}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span>Trạng thái</span>
                    <span>
                      <Badge variant={statusVariant(detail.contract.status)}>
                        {formatContractStatus(detail.contract.status)}
                      </Badge>
                    </span>
                  </div>
                  <div className="detail-row">
                    <span>Tiền đặt cọc</span>
                    <span>{formatMoney(detail.contract.deposit)}</span>
                  </div>
                </div>
                <div>
                  <h4 className="section-title">Hóa đơn của hợp đồng</h4>
                  {detail.invoices.length === 0 ? (
                    <p className="muted">Chưa có hóa đơn.</p>
                  ) : (
                    <div className="table-wrap compact">
                      <table>
                        <thead>
                          <tr>
                            <th>Kỳ</th>
                            <th>Tổng</th>
                            <th>Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.invoices.map((invoice) => (
                            <tr key={invoice.id}>
                              <td>{invoice.period}</td>
                              <td>{formatMoney(invoice.total)}</td>
                              <td>
                                <Badge variant={invoiceVariant(invoice.status)}>
                                  {formatInvoiceStatus(invoice.status)}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <h4 className="section-title mt">Lịch sử hợp đồng</h4>
              {detail.events.length === 0 ? (
                <p className="muted">Chưa có lịch sử.</p>
              ) : (
                <ul className="timeline">
                  {detail.events.map((event) => (
                    <li key={event.id}>
                      <div className="timeline-dot" />
                      <div className="timeline-body">
                        <div className="timeline-title">
                          {formatContractEvent(event.type)}
                          <span className="muted"> · {formatDate(event.createdAt)}</span>
                        </div>
                        <div className="cell-sub">
                          {event.oldRoomCode
                            ? `${event.oldRoomCode}${event.oldBedCode ? ` · ${event.oldBedCode}` : ''}`
                            : '—'}
                          {event.newRoomCode
                            ? ` → ${event.newRoomCode}${event.newBedCode ? ` · ${event.newBedCode}` : ''}`
                            : ''}
                        </div>
                        {event.note ? <div className="cell-sub">{event.note}</div> : null}
                        {event.creatorName ? (
                          <div className="cell-sub">Bởi {event.creatorName}</div>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        ) : null}
      </Modal>

      <Modal
        open={Boolean(renewTarget)}
        title={renewTarget ? `Gia hạn hợp đồng ${renewTarget.contractCode || ''}` : 'Gia hạn'}
        onClose={() => setRenewTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRenewTarget(null)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" onClick={submitRenew} disabled={saving}>
              {saving ? 'Đang lưu...' : 'Xác nhận gia hạn'}
            </button>
          </>
        }
      >
        {renewTarget ? (
          <>
            <div className="alert alert-info">
              Hợp đồng hiện tại kết thúc ngày <strong>{formatDateOnly(renewTarget.endDate)}</strong>.
            </div>
            <Field label="Số tháng gia hạn" required>
              <input
                className="input"
                type="number"
                min="1"
                value={renewForm.months}
                onChange={(event) =>
                  setRenewForm((current) => ({ ...current, months: event.target.value }))
                }
              />
            </Field>
            <div className="mt">
              <Field label="Ghi chú">
                <textarea
                  className="textarea"
                  value={renewForm.note}
                  onChange={(event) =>
                    setRenewForm((current) => ({ ...current, note: event.target.value }))
                  }
                  placeholder="VD: Gia hạn thêm một học kỳ."
                />
              </Field>
            </div>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(changeTarget)}
        title={changeTarget ? `Chuyển phòng cho ${changeTarget.studentName}` : 'Chuyển phòng'}
        onClose={() => setChangeTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setChangeTarget(null)}>
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={submitChange}
              disabled={saving || !selectedBedId}
            >
              {saving ? 'Đang lưu...' : 'Xác nhận chuyển phòng'}
            </button>
          </>
        }
      >
        {changeTarget ? (
          <>
            <div className="alert alert-info">
              Phòng hiện tại: <strong>{changeTarget.roomCode}</strong> · giường{' '}
              <strong>{changeTarget.bedCode}</strong>.
            </div>
            <Field label="Phòng mới" required>
              <select className="select" value={selectedRoomId} onChange={handleRoomChange}>
                <option value="">Chọn phòng còn trống</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.buildingCode} · {room.code} ({room.availableBeds} giường trống)
                  </option>
                ))}
              </select>
            </Field>
            <div className="mt">
              <Field label="Giường mới" required>
                <select
                  className="select"
                  value={selectedBedId}
                  onChange={(event) => setSelectedBedId(event.target.value)}
                >
                  <option value="">Chọn giường trống</option>
                  {beds.map((bed) => (
                    <option key={bed.id} value={bed.id}>
                      {bed.roomCode} · {bed.code}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="mt">
              <Field label="Ghi chú">
                <textarea
                  className="textarea"
                  value={changeNote}
                  onChange={(event) => setChangeNote(event.target.value)}
                  placeholder="Lý do chuyển phòng..."
                />
              </Field>
            </div>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(terminateTarget)}
        title={terminateTarget ? `Trả phòng cho ${terminateTarget.studentName}` : 'Trả phòng'}
        onClose={() => setTerminateTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setTerminateTarget(null)}
            >
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={submitTerminate}
              disabled={saving}
            >
              {saving ? 'Đang xử lý...' : 'Xác nhận trả phòng'}
            </button>
          </>
        }
      >
        {terminateTarget ? (
          <>
            {terminateTarget.unpaidCount > 0 ? (
              <div className="alert alert-warning">
                Hợp đồng còn <strong>{terminateTarget.unpaidCount}</strong> hóa đơn chưa thanh toán (
                {formatMoney(terminateTarget.unpaidTotal)}). Cần xác nhận bắt buộc nếu vẫn trả phòng.
              </div>
            ) : (
              <div className="alert alert-info">
                Giường <strong>{terminateTarget.bedCode}</strong> sẽ được giải phóng sau khi trả phòng.
              </div>
            )}
            <Field label="Lý do trả phòng">
              <textarea
                className="textarea"
                value={terminateForm.reason}
                onChange={(event) =>
                  setTerminateForm((current) => ({ ...current, reason: event.target.value }))
                }
                placeholder="VD: Sinh viên chuyển trường."
              />
            </Field>
            {terminateTarget.unpaidCount > 0 ? (
              <label className="checkbox mt">
                <input
                  type="checkbox"
                  checked={terminateForm.force}
                  onChange={(event) =>
                    setTerminateForm((current) => ({ ...current, force: event.target.checked }))
                  }
                />
                Tôi xác nhận trả phòng dù còn công nợ
              </label>
            ) : null}
          </>
        ) : null}
      </Modal>
    </div>
  );
}

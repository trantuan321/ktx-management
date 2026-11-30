import { useCallback, useEffect, useState } from 'react';
import {
  api,
  formatDate,
  formatInvoiceStatus,
  formatMoney,
  formatPeriod,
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
  StatCard,
} from '../components/ui.jsx';

function statusVariant(status) {
  return { paid: 'success', unpaid: 'warning' }[status] || 'neutral';
}

function currentPeriod() {
  return new Date().toISOString().slice(0, 7);
}

export default function Invoices() {
  const { user } = useAuth();
  const isManager = user.role !== 'student';
  const toast = useToast();

  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({ count: 0, unpaidCount: 0, unpaidTotal: 0, paidTotal: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ period: '', status: '', q: '' });
  const [detail, setDetail] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [contracts, setContracts] = useState([]);
  const [createForm, setCreateForm] = useState({
    contractId: '',
    period: currentPeriod(),
    roomFee: 1200000,
    electricityStart: 0,
    electricityEnd: 0,
    waterStart: 0,
    waterEnd: 0,
    note: '',
  });
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generatePeriod, setGeneratePeriod] = useState(currentPeriod());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (isManager) {
        if (filters.period) params.set('period', filters.period);
        if (filters.status) params.set('status', filters.status);
        if (filters.q.trim()) params.set('q', filters.q.trim());
      }
      const query = params.toString();
      const [invoiceResult, summaryResult] = await Promise.all([
        api(`/invoices${query ? `?${query}` : ''}`),
        api('/invoices/summary'),
      ]);
      setInvoices(invoiceResult.invoices);
      setSummary(summaryResult.summary);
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

  const openCreate = async () => {
    setCreateOpen(true);
    try {
      const result = await api('/contracts?status=active');
      setContracts(result.contracts);
      setCreateForm((current) => ({
        ...current,
        contractId: current.contractId || result.contracts[0]?.id || '',
        period: currentPeriod(),
      }));
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const submitCreate = async () => {
    if (!createForm.contractId) {
      toast('Vui lòng chọn hợp đồng.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api('/invoices', {
        method: 'POST',
        body: {
          contractId: Number(createForm.contractId),
          period: createForm.period,
          roomFee: Number(createForm.roomFee),
          electricityStart: Number(createForm.electricityStart),
          electricityEnd: Number(createForm.electricityEnd),
          waterStart: Number(createForm.waterStart),
          waterEnd: Number(createForm.waterEnd),
          note: createForm.note.trim(),
        },
      });
      toast('Đã tạo hóa đơn.');
      setCreateOpen(false);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitGenerate = async () => {
    setSaving(true);
    try {
      const result = await api('/invoices/generate', {
        method: 'POST',
        body: { period: generatePeriod },
      });
      toast(
        `Đã tạo ${result.createdCount} hóa đơn cho ${formatPeriod(result.period)}${
          result.skippedCount ? `, bỏ qua ${result.skippedCount} hóa đơn đã có` : ''
        }.`,
      );
      setGenerateOpen(false);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const payInvoice = async (invoice) => {
    try {
      await api(`/invoices/${invoice.id}/pay`, { method: 'POST' });
      toast('Đã ghi nhận thanh toán.');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const detailPreview = async (invoice) => {
    try {
      const result = await api(`/invoices/${invoice.id}`);
      setDetail(result.invoice);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title={isManager ? 'Hóa đơn & công nợ' : 'Hóa đơn của tôi'}
        subtitle={
          isManager
            ? 'Tính tiền phòng, điện, nước theo kỳ và theo dõi công nợ sinh viên.'
            : 'Xem hóa đơn tiền phòng, điện, nước và trạng thái thanh toán.'
        }
        actions={
          isManager ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setGenerateOpen(true)}>
                Chốt hóa đơn kỳ
              </button>
              <button type="button" className="btn btn-primary" onClick={openCreate}>
                Tạo hóa đơn
              </button>
            </>
          ) : null
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      <div className="stat-grid">
        <StatCard icon="receipt" label="Tổng hóa đơn" value={summary.count} tone="primary" />
        <StatCard
          icon="alert"
          label="Chưa thanh toán"
          value={summary.unpaidCount}
          hint={formatMoney(summary.unpaidTotal)}
          tone={summary.unpaidCount > 0 ? 'warning' : 'success'}
        />
        <StatCard
          icon="check"
          label="Đã thu"
          value={formatMoney(summary.paidTotal)}
          tone="success"
        />
      </div>

      {isManager ? (
        <div className="filters">
          <Field label="Kỳ hóa đơn">
            <input
              className="input"
              type="month"
              value={filters.period}
              onChange={(event) =>
                setFilters((current) => ({ ...current, period: event.target.value }))
              }
            />
          </Field>
          <Field label="Trạng thái">
            <select
              className="select"
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({ ...current, status: event.target.value }))
              }
            >
              <option value="">Tất cả</option>
              <option value="unpaid">Chưa thanh toán</option>
              <option value="paid">Đã thanh toán</option>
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
        </div>
      ) : null}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Danh sách hóa đơn</h3>
          {loading ? null : <span className="pill">{invoices.length} hóa đơn</span>}
        </div>
        <div className="card-body flush">
          {loading ? (
            <LoadingBlock />
          ) : invoices.length === 0 ? (
            <EmptyState
              icon="receipt"
              title="Chưa có hóa đơn"
              description="Hóa đơn sẽ xuất hiện khi quản lý chốt phí theo kỳ."
            />
          ) : (
            <div className="table-wrap tight">
              <table>
                <thead>
                  <tr>
                    <th>Kỳ</th>
                    {isManager ? <th>Sinh viên</th> : null}
                    <th>Phòng</th>
                    <th>Chi tiết phí</th>
                    <th>Tổng</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="cell-strong">{formatPeriod(invoice.period)}</td>
                      {isManager ? (
                        <td>
                          <div className="cell-strong">{invoice.studentName}</div>
                          <div className="cell-sub">{invoice.mssv}</div>
                        </td>
                      ) : null}
                      <td>{invoice.roomCode}</td>
                      <td className="cell-fees">
                        <div className="cell-sub">Phòng: {formatMoney(invoice.roomFee)}</div>
                        <div className="cell-sub">
                          Điện: {formatMoney(invoice.electricityFee)} ({invoice.electricityUsage} kWh)
                        </div>
                        <div className="cell-sub">
                          Nước: {formatMoney(invoice.waterFee)} ({invoice.waterUsage} m³)
                        </div>
                      </td>
                      <td className="cell-strong mono">{formatMoney(invoice.total)}</td>
                      <td>
                        <Badge variant={statusVariant(invoice.status)}>
                          {formatInvoiceStatus(invoice.status)}
                        </Badge>
                      </td>
                      <td>
                        <div className="action-group">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => detailPreview(invoice)}
                          >
                            Chi tiết
                          </button>
                          {isManager && invoice.status === 'unpaid' ? (
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => payInvoice(invoice)}
                            >
                              Thu tiền
                            </button>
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
        title={detail ? `Hóa đơn ${formatPeriod(detail.period)}` : 'Hóa đơn'}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <>
            <div className="detail-list">
              <div className="detail-row">
                <span>Sinh viên</span>
                <span>
                  {detail.studentName} ({detail.mssv})
                </span>
              </div>
              <div className="detail-row">
                <span>Hợp đồng</span>
                <span>{detail.contractCode}</span>
              </div>
              <div className="detail-row">
                <span>Phòng</span>
                <span>
                  {detail.roomCode} · {detail.buildingName}
                </span>
              </div>
              <div className="detail-row">
                <span>Chỉ số điện</span>
                <span>
                  {detail.electricityStart} → {detail.electricityEnd} ({detail.electricityUsage} kWh ×{' '}
                  {formatMoney(detail.electricityPrice)})
                </span>
              </div>
              <div className="detail-row">
                <span>Chỉ số nước</span>
                <span>
                  {detail.waterStart} → {detail.waterEnd} ({detail.waterUsage} m³ ×{' '}
                  {formatMoney(detail.waterPrice)})
                </span>
              </div>
              <div className="detail-row">
                <span>Tiền phòng</span>
                <span>{formatMoney(detail.roomFee)}</span>
              </div>
              <div className="detail-row">
                <span>Tiền điện</span>
                <span>{formatMoney(detail.electricityFee)}</span>
              </div>
              <div className="detail-row">
                <span>Tiền nước</span>
                <span>{formatMoney(detail.waterFee)}</span>
              </div>
              <div className="detail-row">
                <span>Tổng cộng</span>
                <span className="cell-strong">{formatMoney(detail.total)}</span>
              </div>
              <div className="detail-row">
                <span>Trạng thái</span>
                <span>
                  <Badge variant={statusVariant(detail.status)}>
                    {formatInvoiceStatus(detail.status)}
                  </Badge>
                </span>
              </div>
              <div className="detail-row">
                <span>Ngày thanh toán</span>
                <span>{detail.paidAt ? formatDate(detail.paidAt) : '—'}</span>
              </div>
              {detail.note ? (
                <div className="detail-row">
                  <span>Ghi chú</span>
                  <span>{detail.note}</span>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </Modal>

      <Modal
        open={createOpen}
        title="Tạo hóa đơn"
        onClose={() => setCreateOpen(false)}
        width="720px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" onClick={submitCreate} disabled={saving}>
              {saving ? 'Đang lưu...' : 'Tạo hóa đơn'}
            </button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="Hợp đồng" required>
            <select
              className="select"
              value={createForm.contractId}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, contractId: event.target.value }))
              }
            >
              <option value="">Chọn hợp đồng hiệu lực</option>
              {contracts.map((contract) => (
                <option key={contract.id} value={contract.id}>
                  {contract.contractCode} · {contract.studentName} ({contract.mssv}) ·{' '}
                  {contract.roomCode}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kỳ hóa đơn" required>
            <input
              className="input"
              type="month"
              value={createForm.period}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, period: event.target.value }))
              }
            />
          </Field>
          <Field label="Tiền phòng (đ)">
            <input
              className="input"
              type="number"
              min="0"
              value={createForm.roomFee}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, roomFee: event.target.value }))
              }
            />
          </Field>
          <Field label="Chỉ số điện đầu (kWh)">
            <input
              className="input"
              type="number"
              min="0"
              value={createForm.electricityStart}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, electricityStart: event.target.value }))
              }
            />
          </Field>
          <Field label="Chỉ số điện cuối (kWh)">
            <input
              className="input"
              type="number"
              min="0"
              value={createForm.electricityEnd}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, electricityEnd: event.target.value }))
              }
            />
          </Field>
          <Field label="Chỉ số nước đầu (m³)">
            <input
              className="input"
              type="number"
              min="0"
              value={createForm.waterStart}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, waterStart: event.target.value }))
              }
            />
          </Field>
          <Field label="Chỉ số nước cuối (m³)">
            <input
              className="input"
              type="number"
              min="0"
              value={createForm.waterEnd}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, waterEnd: event.target.value }))
              }
            />
          </Field>
          <div className="span-2">
            <Field label="Ghi chú">
              <textarea
                className="textarea"
                value={createForm.note}
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, note: event.target.value }))
                }
              />
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={generateOpen}
        title="Chốt hóa đơn theo kỳ"
        onClose={() => setGenerateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setGenerateOpen(false)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" onClick={submitGenerate} disabled={saving}>
              {saving ? 'Đang tạo...' : 'Tạo cho tất cả hợp đồng'}
            </button>
          </>
        }
      >
        <div className="alert alert-info">
          Hệ thống sẽ tạo hóa đơn tiền phòng cho mọi hợp đồng đang hiệu lực trong kỳ đã chọn. Hóa đơn
          đã tồn tại sẽ được bỏ qua. Chỉ số điện/nước có thể cập nhật sau.
        </div>
        <Field label="Kỳ hóa đơn" required>
          <input
            className="input"
            type="month"
            value={generatePeriod}
            onChange={(event) => setGeneratePeriod(event.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}

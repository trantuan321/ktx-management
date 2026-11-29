import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  downloadApiFile,
  formatApplicationStatus,
  formatContractStatus,
  formatDate,
  formatDateOnly,
  formatInvoiceStatus,
  formatMaintenanceStatus,
  formatMoney,
  formatPeriod,
} from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  Badge,
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  ProgressBar,
  StatCard,
} from '../components/ui.jsx';
import { Icon } from '../components/icons.jsx';

function applicationVariant(status) {
  return (
    {
      pending: 'warning',
      approved: 'success',
      rejected: 'danger',
      cancelled: 'neutral',
    }[status] || 'neutral'
  );
}

function contractVariant(status) {
  return { active: 'success', expired: 'warning', terminated: 'neutral' }[status] || 'neutral';
}

function invoiceVariant(status) {
  return { paid: 'success', unpaid: 'warning' }[status] || 'neutral';
}

function maintenanceVariant(status) {
  return { pending: 'warning', in_progress: 'info', done: 'success' }[status] || 'neutral';
}

export default function Dashboard() {
  const { user } = useAuth();
  if (user.role === 'student') return <StudentDashboard />;
  return <ManagerDashboard user={user} />;
}

function ManagerDashboard({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const result = await api('/stats');
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const exportExcel = async () => {
    setExporting(true);
    try {
      const filename = `bao-cao-ktx-${new Date().toISOString().slice(0, 10)}.xlsx`;
      await downloadApiFile('/reports/excel', filename);
      toast('Đã xuất báo cáo Excel.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setExporting(false);
    }
  };

  const stats = data?.stats;

  return (
    <div>
      <PageHeader
        title={`Xin chào, ${user.fullName}`}
        subtitle="Tổng quan hoạt động ký túc xá trong kỳ hiện tại."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={exportExcel}
              disabled={exporting}
            >
              <Icon name="download" size={16} />
              {exporting ? 'Đang xuất...' : 'Xuất Excel'}
            </button>
            <Link className="btn btn-secondary" to="/don-dang-ky">
              Duyệt đơn đăng ký
            </Link>
            <Link className="btn btn-primary" to="/phong">
              Quản lý phòng
            </Link>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      {loading && !stats ? (
        <LoadingBlock />
      ) : stats ? (
        <>
          <div className="stat-grid">
            <StatCard
              icon="building"
              label="Tòa nhà"
              value={stats.buildings}
              hint="Đang vận hành"
              tone="primary"
            />
            <StatCard
              icon="door"
              label="Phòng"
              value={stats.rooms}
              hint={`trên ${stats.buildings} tòa nhà`}
              tone="info"
            />
            <StatCard
              icon="bed"
              label="Tổng giường"
              value={stats.beds}
              hint={`tại ${stats.rooms} phòng`}
              tone="primary"
            />
            <StatCard
              icon="graduation"
              label="Sinh viên nội trú"
              value={stats.residents}
              hint={`trên ${stats.students} hồ sơ sinh viên`}
              tone="success"
            />
            <StatCard
              icon="search"
              label="Giường còn trống"
              value={stats.availableBeds}
              hint={`trên ${stats.beds} giường`}
              tone="success"
            />
            <StatCard
              icon="clipboard"
              label="Đơn chờ duyệt"
              value={stats.pendingApplications}
              hint={`Tổng ${stats.approvedApplications} đơn đã duyệt`}
              tone={stats.pendingApplications > 0 ? 'warning' : 'primary'}
            />
            <StatCard
              icon="document"
              label="Hợp đồng hiệu lực"
              value={stats.activeContracts}
              hint={`${stats.expiringContracts} hợp đồng sắp hết hạn`}
              tone={stats.expiringContracts > 0 ? 'warning' : 'info'}
            />
            <StatCard
              icon="receipt"
              label="Hóa đơn chưa thu"
              value={stats.unpaidInvoices}
              hint={formatMoney(stats.unpaidTotal)}
              tone={stats.unpaidInvoices > 0 ? 'danger' : 'success'}
            />
            <StatCard
              icon="wrench"
              label="Sửa chữa chờ xử lý"
              value={stats.pendingMaintenance}
              hint="Yêu cầu mới từ sinh viên"
              tone={stats.pendingMaintenance > 0 ? 'warning' : 'primary'}
            />
            <StatCard
              icon="swap"
              label="Nhượng chỗ chờ duyệt"
              value={stats.pendingTransfers}
              hint="Cần quản lý phê duyệt"
              tone={stats.pendingTransfers > 0 ? 'warning' : 'primary'}
            />
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Tỷ lệ lấp đầy</h3>
                <Badge variant="info">{stats.occupancyRate}%</Badge>
              </div>
              <div className="card-body">
                <ProgressBar value={stats.occupancyRate} />
                <div className="detail-list mt">
                  <div className="detail-row">
                    <span>Giường đang ở</span>
                    <span>{stats.occupiedBeds} giường</span>
                  </div>
                  <div className="detail-row">
                    <span>Giường còn trống</span>
                    <span>{stats.availableBeds} giường</span>
                  </div>
                  <div className="detail-row">
                    <span>Giường bảo trì</span>
                    <span>{stats.maintenanceBeds} giường</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Công nợ &amp; doanh thu</h3>
                <Badge variant={stats.unpaidInvoices > 0 ? 'warning' : 'success'}>
                  {formatPeriod(stats.currentPeriod)}
                </Badge>
              </div>
              <div className="card-body">
                <div className="detail-list">
                  <div className="detail-row">
                    <span>Tổng công nợ</span>
                    <span className="cell-strong">{formatMoney(stats.unpaidTotal)}</span>
                  </div>
                  <div className="detail-row">
                    <span>Đã thu (tất cả)</span>
                    <span>{formatMoney(stats.paidTotal)}</span>
                  </div>
                  <div className="detail-row">
                    <span>Đã thu trong kỳ</span>
                    <span>{formatMoney(stats.periodRevenue)}</span>
                  </div>
                  <div className="detail-row">
                    <span>Tổng phát hành trong kỳ</span>
                    <span>{formatMoney(stats.periodInvoiced)}</span>
                  </div>
                </div>
                <div className="grid-2 mt">
                  <Link className="btn btn-secondary btn-block" to="/hoa-don">
                    <Icon name="receipt" size={16} /> Quản lý hóa đơn
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/hop-dong">
                    <Icon name="document" size={16} /> Quản lý hợp đồng
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="card mt">
            <div className="card-header">
              <h3 className="card-title">Việc cần xử lý</h3>
            </div>
            <div className="card-body">
              <div className="grid-2">
                <Link className="btn btn-secondary btn-block" to="/nhuong-cho">
                  <Icon name="swap" size={16} /> Duyệt nhượng chỗ ({stats.pendingTransfers})
                </Link>
                <Link className="btn btn-secondary btn-block" to="/sua-chua">
                  <Icon name="wrench" size={16} /> Xử lý sửa chữa ({stats.pendingMaintenance})
                </Link>
                <Link className="btn btn-secondary btn-block" to="/hop-dong">
                  <Icon name="calendar" size={16} /> Hợp đồng sắp hết hạn ({stats.expiringContracts})
                </Link>
                <Link className="btn btn-secondary btn-block" to="/thong-bao">
                  <Icon name="bell" size={16} /> Đăng thông báo
                </Link>
              </div>
            </div>
          </div>

          <div className="card mt">
            <div className="card-header">
              <h3 className="card-title">Đơn đăng ký gần đây</h3>
              <Link className="btn btn-ghost btn-sm" to="/don-dang-ky">
                Xem tất cả →
              </Link>
            </div>
            <div className="card-body flush">
              {data.recentApplications.length === 0 ? (
                <EmptyState
                  icon="clipboard"
                  title="Chưa có đơn đăng ký"
                  description="Đơn của sinh viên sẽ xuất hiện tại đây."
                />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Sinh viên</th>
                        <th>MSSV</th>
                        <th>Phòng mong muốn</th>
                        <th>Ngày gửi</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentApplications.map((row) => (
                        <tr key={row.id}>
                          <td className="cell-strong">{row.studentName}</td>
                          <td className="mono">{row.mssv}</td>
                          <td>{row.preferredRoomCode || '—'}</td>
                          <td>{formatDate(row.createdAt)}</td>
                          <td>
                            <Badge variant={applicationVariant(row.status)}>
                              {formatApplicationStatus(row.status)}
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

          <div className="grid-2 mt">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Hợp đồng gần đây</h3>
                <Link className="btn btn-ghost btn-sm" to="/hop-dong">
                  Xem tất cả →
                </Link>
              </div>
              <div className="card-body flush">
                {data.recentContracts.length === 0 ? (
                  <EmptyState icon="document" title="Chưa có hợp đồng" />
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Mã HĐ</th>
                          <th>Sinh viên</th>
                          <th>Hết hạn</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentContracts.map((row) => (
                          <tr key={row.id}>
                            <td className="mono">{row.contractCode}</td>
                            <td>
                              <div className="cell-strong">{row.studentName}</div>
                              <div className="cell-sub">{row.roomCode}</div>
                            </td>
                            <td>{formatDateOnly(row.endDate)}</td>
                            <td>
                              <Badge variant={contractVariant(row.status)}>
                                {formatContractStatus(row.status)}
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

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Hóa đơn gần đây</h3>
                <Link className="btn btn-ghost btn-sm" to="/hoa-don">
                  Xem tất cả →
                </Link>
              </div>
              <div className="card-body flush">
                {data.recentInvoices.length === 0 ? (
                  <EmptyState icon="receipt" title="Chưa có hóa đơn" />
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Kỳ</th>
                          <th>Sinh viên</th>
                          <th>Tổng</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentInvoices.map((row) => (
                          <tr key={row.id}>
                            <td>{formatPeriod(row.period)}</td>
                            <td>
                              <div className="cell-strong">{row.studentName}</div>
                              <div className="cell-sub">{row.roomCode}</div>
                            </td>
                            <td>{formatMoney(row.total)}</td>
                            <td>
                              <Badge variant={invoiceVariant(row.status)}>
                                {formatInvoiceStatus(row.status)}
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
          </div>

          <div className="card mt">
            <div className="card-header">
              <h3 className="card-title">Yêu cầu sửa chữa gần đây</h3>
              <Link className="btn btn-ghost btn-sm" to="/sua-chua">
                Xem tất cả →
              </Link>
            </div>
            <div className="card-body flush">
              {data.recentMaintenance.length === 0 ? (
                <EmptyState icon="wrench" title="Chưa có yêu cầu sửa chữa" />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tiêu đề</th>
                        <th>Sinh viên</th>
                        <th>Phòng</th>
                        <th>Ngày gửi</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentMaintenance.map((row) => (
                        <tr key={row.id}>
                          <td className="cell-strong">{row.title}</td>
                          <td>
                            {row.studentName}
                            <div className="cell-sub">{row.mssv}</div>
                          </td>
                          <td>{row.roomCode || '—'}</td>
                          <td>{formatDate(row.createdAt)}</td>
                          <td>
                            <Badge variant={maintenanceVariant(row.status)}>
                              {formatMaintenanceStatus(row.status)}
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
        </>
      ) : null}
    </div>
  );
}

function StudentDashboard() {
  const { student, refresh } = useAuth();
  const [applications, setApplications] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [invoiceSummary, setInvoiceSummary] = useState({
    count: 0,
    unpaidCount: 0,
    unpaidTotal: 0,
    paidTotal: 0,
  });
  const [notifications, setNotifications] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      await refresh();
      const [applicationResult, contractResult, invoiceResult, notificationResult, maintenanceResult] =
        await Promise.all([
          api('/applications'),
          api('/contracts'),
          api('/invoices/summary'),
          api('/notifications'),
          api('/maintenance'),
        ]);
      setApplications(applicationResult.applications || []);
      setContracts(contractResult.contracts || []);
      setInvoiceSummary(invoiceResult.summary || {});
      setNotifications(notificationResult.notifications || []);
      setMaintenance(maintenanceResult.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [refresh]);

  useEffect(() => {
    load();
  }, [load]);

  const latest = applications[0];
  const pending = applications.find((item) => item.status === 'pending');
  const activeContract = contracts.find((item) => item.status === 'active');
  const latestNotification = notifications[0];
  const openMaintenance = maintenance.filter((item) => item.status !== 'done');

  return (
    <div>
      <PageHeader
        title={`Xin chào, ${student?.fullName || 'bạn'}`}
        subtitle="Thông tin nội trú, hợp đồng, hóa đơn và thông báo của bạn."
        actions={
          student?.roomCode ? null : (
            <Link className="btn btn-primary" to="/phong-trong">
              <Icon name="search" size={16} /> Tìm phòng trống
            </Link>
          )
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      {loading && applications.length === 0 ? (
        <LoadingBlock />
      ) : (
        <>
          <div className="stat-grid">
            <StatCard
              icon="door"
              label="Phòng hiện tại"
              value={student?.roomCode || 'Chưa xếp'}
              hint={student?.bedCode ? `Giường ${student.bedCode}` : 'Chưa có giường'}
              tone={student?.roomCode ? 'success' : 'warning'}
            />
            <StatCard
              icon="building"
              label="Tòa nhà"
              value={student?.buildingName || '—'}
              hint={student?.buildingCode ? `Mã tòa ${student.buildingCode}` : 'Chưa xếp chỗ'}
              tone="info"
            />
            <StatCard
              icon="document"
              label="Hợp đồng"
              value={activeContract ? formatContractStatus(activeContract.status) : 'Chưa có'}
              hint={
                activeContract
                  ? `Hết hạn ${formatDateOnly(activeContract.endDate)}`
                  : 'Chưa có hợp đồng nội trú'
              }
              tone={activeContract ? 'success' : 'warning'}
            />
            <StatCard
              icon="receipt"
              label="Hóa đơn chưa thu"
              value={invoiceSummary.unpaidCount || 0}
              hint={formatMoney(invoiceSummary.unpaidTotal || 0)}
              tone={invoiceSummary.unpaidCount ? 'danger' : 'success'}
            />
            <StatCard
              icon="bell"
              label="Thông báo"
              value={notifications.length}
              hint={latestNotification ? latestNotification.title : 'Chưa có thông báo'}
              tone="info"
            />
            <StatCard
              icon="wrench"
              label="Sửa chữa đang xử lý"
              value={openMaintenance.length}
              hint={`Tổng ${maintenance.length} yêu cầu`}
              tone={openMaintenance.length ? 'warning' : 'primary'}
            />
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Đơn đăng ký gần nhất</h3>
                <Link className="btn btn-ghost btn-sm" to="/don-dang-ky">
                  Quản lý đơn →
                </Link>
              </div>
              <div className="card-body">
                {latest ? (
                  <div className="detail-list">
                    <div className="detail-row">
                      <span>Trạng thái</span>
                      <span>
                        <Badge variant={applicationVariant(latest.status)}>
                          {formatApplicationStatus(latest.status)}
                        </Badge>
                      </span>
                    </div>
                    <div className="detail-row">
                      <span>Phòng mong muốn</span>
                      <span>{latest.preferredRoomCode || 'Không chỉ định'}</span>
                    </div>
                    <div className="detail-row">
                      <span>Ngày gửi</span>
                      <span>{formatDate(latest.createdAt)}</span>
                    </div>
                    <div className="detail-row">
                      <span>Ghi chú duyệt</span>
                      <span>{latest.reviewNote || '—'}</span>
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    icon="document"
                    title="Bạn chưa gửi đơn đăng ký"
                    description="Chọn phòng trống và gửi đơn để được xếp chỗ."
                  />
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Lối tắt</h3>
              </div>
              <div className="card-body">
                <div className="shortcut-grid">
                  <Link className="btn btn-secondary btn-block" to="/phong-trong">
                    <Icon name="search" size={16} /> Phòng trống
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/don-dang-ky">
                    <Icon name="document" size={16} /> Đơn đăng ký
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/hop-dong">
                    <Icon name="document" size={16} /> Hợp đồng
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/hoa-don">
                    <Icon name="receipt" size={16} /> Hóa đơn
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/nhuong-cho">
                    <Icon name="swap" size={16} /> Nhượng chỗ
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/sua-chua">
                    <Icon name="wrench" size={16} /> Sửa chữa
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/thong-bao">
                    <Icon name="bell" size={16} /> Thông báo
                  </Link>
                  <Link className="btn btn-secondary btn-block" to="/ho-so">
                    <Icon name="user" size={16} /> Hồ sơ
                  </Link>
                </div>
                {student?.roomCode ? (
                  <div className="alert alert-success mt">
                    <span>
                      Bạn đang ở phòng <strong>{student.roomCode}</strong>
                      {student.bedCode ? (
                        <>
                          {' '}
                          · giường <strong>{student.bedCode}</strong>
                        </>
                      ) : null}{' '}
                      tại <strong>{student.buildingName}</strong>.
                    </span>
                  </div>
                ) : (
                  <div className="alert alert-warning mt">
                    <span>Bạn chưa được xếp chỗ. Hãy gửi đơn đăng ký ở ký túc xá.</span>
                  </div>
                )}
                {pending ? (
                  <p className="card-note">Bạn có một đơn đăng ký đang chờ quản lý xử lý.</p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid-2 mt">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Thông báo mới nhất</h3>
                <Link className="btn btn-ghost btn-sm" to="/thong-bao">
                  Xem tất cả →
                </Link>
              </div>
              <div className="card-body">
                {latestNotification ? (
                  <div>
                    <div className="cell-strong">
                      {latestNotification.isPinned ? <Badge variant="warning">Ghim</Badge> : null}{' '}
                      {latestNotification.title}
                    </div>
                    <p className="notification-content">{latestNotification.content}</p>
                    <p className="card-note">{formatDate(latestNotification.createdAt)}</p>
                  </div>
                ) : (
                  <EmptyState icon="bell" title="Chưa có thông báo" />
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Hợp đồng của tôi</h3>
                <Link className="btn btn-ghost btn-sm" to="/hop-dong">
                  Chi tiết →
                </Link>
              </div>
              <div className="card-body">
                {activeContract ? (
                  <div className="detail-list">
                    <div className="detail-row">
                      <span>Mã hợp đồng</span>
                      <span className="mono">{activeContract.contractCode}</span>
                    </div>
                    <div className="detail-row">
                      <span>Phòng / giường</span>
                      <span>
                        {activeContract.roomCode} · {activeContract.bedCode}
                      </span>
                    </div>
                    <div className="detail-row">
                      <span>Thời hạn</span>
                      <span>
                        {formatDateOnly(activeContract.startDate)} →{' '}
                        {formatDateOnly(activeContract.endDate)}
                      </span>
                    </div>
                    <div className="detail-row">
                      <span>Trạng thái</span>
                      <span>
                        <Badge variant={contractVariant(activeContract.status)}>
                          {formatContractStatus(activeContract.status)}
                        </Badge>
                      </span>
                    </div>
                    {activeContract.isExpiringSoon ? (
                      <div className="alert alert-warning mt">
                        Hợp đồng còn <strong>{activeContract.daysLeft}</strong> ngày. Vui lòng liên hệ
                        ban quản lý để gia hạn.
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <EmptyState
                    icon="document"
                    title="Chưa có hợp đồng hiệu lực"
                    description="Hợp đồng được tạo khi đơn đăng ký được duyệt."
                  />
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

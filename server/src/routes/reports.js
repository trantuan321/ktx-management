import { Router } from 'express';
import ExcelJS from 'exceljs';
import { db } from '../db.js';
import { authenticate, authorize } from '../middleware.js';
import { today } from '../contracts.js';

const router = Router();
router.use(authenticate, authorize('manager', 'admin'));

const STATUS_LABELS = {
  active: 'Hiệu lực',
  expired: 'Hết hạn',
  terminated: 'Đã kết thúc',
  unpaid: 'Chưa thanh toán',
  paid: 'Đã thanh toán',
  pending: 'Chờ xử lý',
  in_progress: 'Đang xử lý',
  done: 'Hoàn thành',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  cancelled: 'Đã hủy',
};

const GENDER_LABELS = { male: 'Nam', female: 'Nữ', other: 'Khác', mixed: 'Hỗn hợp' };

function count(sql, ...params) {
  return db.prepare(sql).get(...params).c;
}

function addSheet(workbook, name, columns, rows) {
  const sheet = workbook.addWorksheet(name, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  sheet.columns = columns;
  sheet.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E79' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });
  sheet.getRow(1).height = 22;
  rows.forEach((row) => sheet.addRow(row));
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };
  return sheet;
}

function moneyColumns(sheet, indexes) {
  indexes.forEach((index) => {
    sheet.getColumn(index).numFmt = '#,##0';
  });
}

router.get('/excel', async (req, res, next) => {
  try {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'QLKTX - Nhóm 10';
    workbook.created = new Date();

    const beds = count('SELECT COUNT(*) AS c FROM beds');
    const occupiedBeds = count("SELECT COUNT(*) AS c FROM beds WHERE status = 'occupied'");
    const availableBeds = count("SELECT COUNT(*) AS c FROM beds WHERE status = 'available'");
    const residents = count('SELECT COUNT(*) AS c FROM students WHERE bed_id IS NOT NULL');
    const activeContracts = count("SELECT COUNT(*) AS c FROM contracts WHERE status = 'active'");
    const unpaid = db
      .prepare(
        `SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total
         FROM invoices WHERE status = 'unpaid'`,
      )
      .get();
    const paid = db
      .prepare(
        `SELECT COALESCE(SUM(total), 0) AS total FROM invoices WHERE status = 'paid'`,
      )
      .get();

    addSheet(
      workbook,
      'Tổng quan',
      [
        { header: 'Chỉ tiêu', key: 'label', width: 34 },
        { header: 'Giá trị', key: 'value', width: 20 },
      ],
      [
        { label: 'Ngày xuất báo cáo', value: today() },
        { label: 'Tổng số giường', value: beds },
        { label: 'Giường đang ở', value: occupiedBeds },
        { label: 'Giường còn trống', value: availableBeds },
        { label: 'Sinh viên nội trú', value: residents },
        { label: 'Hợp đồng đang hiệu lực', value: activeContracts },
        { label: 'Đơn đăng ký chờ duyệt', value: count("SELECT COUNT(*) AS c FROM applications WHERE status = 'pending'") },
        { label: 'Hóa đơn chưa thanh toán', value: unpaid.count },
        { label: 'Tổng công nợ (đ)', value: unpaid.total },
        { label: 'Doanh thu đã thu (đ)', value: paid.total },
        { label: 'Yêu cầu sửa chữa chờ xử lý', value: count("SELECT COUNT(*) AS c FROM maintenance_requests WHERE status = 'pending'") },
        { label: 'Yêu cầu nhượng chỗ chờ duyệt', value: count("SELECT COUNT(*) AS c FROM bed_transfers WHERE status = 'pending'") },
      ],
    );

    const contracts = db
      .prepare(
        `SELECT c.contract_code, s.mssv, s.full_name AS student_name, s.class_name,
                b.name AS building_name, r.code AS room_code, bd.code AS bed_code,
                c.start_date, c.end_date, c.status,
                (SELECT COALESCE(SUM(i.total), 0) FROM invoices i
                  WHERE i.contract_id = c.id AND i.status = 'unpaid') AS unpaid_total
         FROM contracts c
         JOIN students s ON s.id = c.student_id
         JOIN rooms r ON r.id = c.room_id
         JOIN beds bd ON bd.id = c.bed_id
         JOIN buildings b ON b.id = r.building_id
         ORDER BY c.status, c.end_date, c.id`,
      )
      .all();
    const contractSheet = addSheet(
      workbook,
      'Hợp đồng',
      [
        { header: 'Mã hợp đồng', key: 'contract_code', width: 18 },
        { header: 'MSSV', key: 'mssv', width: 12 },
        { header: 'Sinh viên', key: 'student_name', width: 24 },
        { header: 'Lớp', key: 'class_name', width: 12 },
        { header: 'Tòa nhà', key: 'building_name', width: 16 },
        { header: 'Phòng', key: 'room_code', width: 10 },
        { header: 'Giường', key: 'bed_code', width: 9 },
        { header: 'Bắt đầu', key: 'start_date', width: 13 },
        { header: 'Kết thúc', key: 'end_date', width: 13 },
        { header: 'Trạng thái', key: 'status', width: 15 },
        { header: 'Công nợ (đ)', key: 'unpaid_total', width: 15 },
      ],
      contracts.map((row) => ({ ...row, status: STATUS_LABELS[row.status] || row.status })),
    );
    moneyColumns(contractSheet, [11]);

    const invoices = db
      .prepare(
        `SELECT c.contract_code, s.mssv, s.full_name AS student_name, r.code AS room_code,
                i.period, i.room_fee, i.electricity_fee, i.water_fee, i.total,
                i.status, i.paid_at
         FROM invoices i
         JOIN contracts c ON c.id = i.contract_id
         JOIN students s ON s.id = c.student_id
         JOIN rooms r ON r.id = c.room_id
         ORDER BY i.period DESC, i.id DESC`,
      )
      .all();
    const invoiceSheet = addSheet(
      workbook,
      'Hóa đơn',
      [
        { header: 'Mã hợp đồng', key: 'contract_code', width: 18 },
        { header: 'MSSV', key: 'mssv', width: 12 },
        { header: 'Sinh viên', key: 'student_name', width: 24 },
        { header: 'Phòng', key: 'room_code', width: 10 },
        { header: 'Kỳ', key: 'period', width: 10 },
        { header: 'Tiền phòng (đ)', key: 'room_fee', width: 15 },
        { header: 'Tiền điện (đ)', key: 'electricity_fee', width: 14 },
        { header: 'Tiền nước (đ)', key: 'water_fee', width: 14 },
        { header: 'Tổng (đ)', key: 'total', width: 15 },
        { header: 'Trạng thái', key: 'status', width: 16 },
        { header: 'Ngày thanh toán', key: 'paid_at', width: 20 },
      ],
      invoices.map((row) => ({ ...row, status: STATUS_LABELS[row.status] || row.status })),
    );
    moneyColumns(invoiceSheet, [6, 7, 8, 9]);

    const residentRows = db
      .prepare(
        `SELECT s.mssv, s.full_name, s.class_name, s.gender, s.phone,
                b.name AS building_name, r.code AS room_code, bd.code AS bed_code
         FROM students s
         JOIN beds bd ON bd.id = s.bed_id
         JOIN rooms r ON r.id = bd.room_id
         JOIN buildings b ON b.id = r.building_id
         ORDER BY b.code, r.code, bd.code`,
      )
      .all();
    addSheet(
      workbook,
      'Sinh viên nội trú',
      [
        { header: 'MSSV', key: 'mssv', width: 12 },
        { header: 'Họ tên', key: 'full_name', width: 24 },
        { header: 'Lớp', key: 'class_name', width: 12 },
        { header: 'Giới tính', key: 'gender', width: 11 },
        { header: 'Điện thoại', key: 'phone', width: 15 },
        { header: 'Tòa nhà', key: 'building_name', width: 16 },
        { header: 'Phòng', key: 'room_code', width: 10 },
        { header: 'Giường', key: 'bed_code', width: 9 },
      ],
      residentRows.map((row) => ({ ...row, gender: GENDER_LABELS[row.gender] || row.gender })),
    );

    const debts = db
      .prepare(
        `SELECT s.mssv, s.full_name, c.contract_code, r.code AS room_code,
                COUNT(i.id) AS unpaid_count, COALESCE(SUM(i.total), 0) AS unpaid_total
         FROM invoices i
         JOIN contracts c ON c.id = i.contract_id
         JOIN students s ON s.id = c.student_id
         JOIN rooms r ON r.id = c.room_id
         WHERE i.status = 'unpaid'
         GROUP BY c.id
         ORDER BY unpaid_total DESC`,
      )
      .all();
    const debtSheet = addSheet(
      workbook,
      'Công nợ',
      [
        { header: 'MSSV', key: 'mssv', width: 12 },
        { header: 'Sinh viên', key: 'full_name', width: 24 },
        { header: 'Mã hợp đồng', key: 'contract_code', width: 18 },
        { header: 'Phòng', key: 'room_code', width: 10 },
        { header: 'Số hóa đơn chưa thu', key: 'unpaid_count', width: 20 },
        { header: 'Tổng công nợ (đ)', key: 'unpaid_total', width: 17 },
      ],
      debts,
    );
    moneyColumns(debtSheet, [6]);

    const maintenance = db
      .prepare(
        `SELECT s.mssv, s.full_name, r.code AS room_code, m.title, m.description,
                m.status, m.response_note, m.created_at
         FROM maintenance_requests m
         JOIN students s ON s.id = m.student_id
         LEFT JOIN rooms r ON r.id = m.room_id
         ORDER BY m.created_at DESC`,
      )
      .all();
    addSheet(
      workbook,
      'Sửa chữa',
      [
        { header: 'MSSV', key: 'mssv', width: 12 },
        { header: 'Sinh viên', key: 'full_name', width: 24 },
        { header: 'Phòng', key: 'room_code', width: 10 },
        { header: 'Tiêu đề', key: 'title', width: 26 },
        { header: 'Mô tả', key: 'description', width: 40 },
        { header: 'Trạng thái', key: 'status', width: 15 },
        { header: 'Phản hồi', key: 'response_note', width: 34 },
        { header: 'Ngày gửi', key: 'created_at', width: 20 },
      ],
      maintenance.map((row) => ({ ...row, status: STATUS_LABELS[row.status] || row.status })),
    );

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `bao-cao-ktx-${today()}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
});

export default router;

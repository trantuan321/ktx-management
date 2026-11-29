import { Router } from 'express';
import { db } from '../db.js';
import { authenticate, authorize } from '../middleware.js';

const router = Router();
router.use(authenticate, authorize('manager', 'admin'));

function count(sql, ...params) {
  return db.prepare(sql).get(...params).c;
}

function currentPeriod() {
  return new Date().toISOString().slice(0, 7);
}

router.get('/', (_req, res) => {
  const buildings = count('SELECT COUNT(*) AS c FROM buildings');
  const rooms = count('SELECT COUNT(*) AS c FROM rooms');
  const beds = count('SELECT COUNT(*) AS c FROM beds');
  const availableBeds = count("SELECT COUNT(*) AS c FROM beds WHERE status = 'available'");
  const occupiedBeds = count("SELECT COUNT(*) AS c FROM beds WHERE status = 'occupied'");
  const maintenanceBeds = count("SELECT COUNT(*) AS c FROM beds WHERE status = 'maintenance'");
  const students = count("SELECT COUNT(*) AS c FROM students WHERE status = 'active'");
  const residents = count('SELECT COUNT(*) AS c FROM students WHERE bed_id IS NOT NULL');
  const pendingApplications = count(
    "SELECT COUNT(*) AS c FROM applications WHERE status = 'pending'",
  );
  const approvedApplications = count(
    "SELECT COUNT(*) AS c FROM applications WHERE status = 'approved'",
  );

  // --- Sprint 2: hợp đồng, hóa đơn, sửa chữa, nhượng chỗ ---
  const activeContracts = count("SELECT COUNT(*) AS c FROM contracts WHERE status = 'active'");
  const expiringContracts = count(
    `SELECT COUNT(*) AS c FROM contracts
     WHERE status = 'active' AND end_date IS NOT NULL
       AND date(end_date) BETWEEN date('now') AND date('now', '+30 day')`,
  );
  const invoiceSummary = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'unpaid' THEN 1 ELSE 0 END) AS unpaid_count,
              COALESCE(SUM(CASE WHEN status = 'unpaid' THEN total ELSE 0 END), 0) AS unpaid_total,
              COALESCE(SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END), 0) AS paid_total
       FROM invoices`,
    )
    .get();
  const period = currentPeriod();
  const periodRevenue = db
    .prepare(
      `SELECT COALESCE(SUM(total), 0) AS total FROM invoices
       WHERE status = 'paid' AND period = ?`,
    )
    .get(period).total;
  const periodInvoiced = db
    .prepare('SELECT COALESCE(SUM(total), 0) AS total FROM invoices WHERE period = ?')
    .get(period).total;
  const pendingMaintenance = count(
    "SELECT COUNT(*) AS c FROM maintenance_requests WHERE status = 'pending'",
  );
  const pendingTransfers = count("SELECT COUNT(*) AS c FROM bed_transfers WHERE status = 'pending'");

  const recentApplications = db
    .prepare(
      `SELECT a.id, a.status, a.created_at, s.mssv, s.full_name AS student_name,
              r.code AS preferred_room_code
       FROM applications a
       JOIN students s ON s.id = a.student_id
       LEFT JOIN rooms r ON r.id = a.preferred_room_id
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT 5`,
    )
    .all();

  const recentContracts = db
    .prepare(
      `SELECT c.id, c.contract_code, c.status, c.end_date, c.created_at,
              s.mssv, s.full_name AS student_name, r.code AS room_code, bd.code AS bed_code,
              b.name AS building_name
       FROM contracts c
       JOIN students s ON s.id = c.student_id
       JOIN rooms r ON r.id = c.room_id
       JOIN beds bd ON bd.id = c.bed_id
       JOIN buildings b ON b.id = r.building_id
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT 5`,
    )
    .all();

  const recentInvoices = db
    .prepare(
      `SELECT i.id, i.period, i.total, i.status, i.created_at,
              s.mssv, s.full_name AS student_name, r.code AS room_code,
              c.contract_code
       FROM invoices i
       JOIN contracts c ON c.id = i.contract_id
       JOIN students s ON s.id = c.student_id
       JOIN rooms r ON r.id = c.room_id
       ORDER BY i.period DESC, i.id DESC
       LIMIT 5`,
    )
    .all();

  const recentMaintenance = db
    .prepare(
      `SELECT m.id, m.title, m.status, m.created_at,
              s.mssv, s.full_name AS student_name, r.code AS room_code
       FROM maintenance_requests m
       JOIN students s ON s.id = m.student_id
       LEFT JOIN rooms r ON r.id = m.room_id
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 5`,
    )
    .all();

  res.json({
    stats: {
      buildings,
      rooms,
      beds,
      availableBeds,
      occupiedBeds,
      maintenanceBeds,
      students,
      residents,
      pendingApplications,
      approvedApplications,
      occupancyRate: beds > 0 ? Math.round((occupiedBeds / beds) * 1000) / 10 : 0,
      activeContracts,
      expiringContracts,
      totalInvoices: invoiceSummary.total ?? 0,
      unpaidInvoices: invoiceSummary.unpaid_count ?? 0,
      unpaidTotal: invoiceSummary.unpaid_total ?? 0,
      paidTotal: invoiceSummary.paid_total ?? 0,
      currentPeriod: period,
      periodRevenue,
      periodInvoiced,
      pendingMaintenance,
      pendingTransfers,
    },
    recentApplications: recentApplications.map((row) => ({
      id: row.id,
      status: row.status,
      createdAt: row.created_at,
      mssv: row.mssv,
      studentName: row.student_name,
      preferredRoomCode: row.preferred_room_code,
    })),
    recentContracts: recentContracts.map((row) => ({
      id: row.id,
      contractCode: row.contract_code,
      status: row.status,
      endDate: row.end_date,
      createdAt: row.created_at,
      mssv: row.mssv,
      studentName: row.student_name,
      roomCode: row.room_code,
      bedCode: row.bed_code,
      buildingName: row.building_name,
    })),
    recentInvoices: recentInvoices.map((row) => ({
      id: row.id,
      period: row.period,
      total: row.total,
      status: row.status,
      createdAt: row.created_at,
      mssv: row.mssv,
      studentName: row.student_name,
      roomCode: row.room_code,
      contractCode: row.contract_code,
    })),
    recentMaintenance: recentMaintenance.map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      createdAt: row.created_at,
      mssv: row.mssv,
      studentName: row.student_name,
      roomCode: row.room_code,
    })),
  });
});

export default router;

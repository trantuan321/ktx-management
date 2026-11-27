# Thiết kế module nhượng chỗ

| Thông tin | Nội dung |
|---|---|
| Dự án | Hệ thống Quản lý Ký túc xá (QLKTX) – Nhóm 10 |
| Hạng mục | PB-10 – Thiết kế chi tiết module nhượng chỗ |
| Phiên bản | v1.0 – 21/11/2026 |
| Người lập | Phan Phạm Tuấn Anh (Kiến trúc & CSDL) |
| Căn cứ | [Quy tắc nhượng chỗ](11-quy-tac-nhuong-cho.md) |
| Phạm vi code | `server/src/routes/transfers.js`, `server/src/contracts.js`, `client/src/pages/Transfers.jsx` |

## 1. Mục tiêu thiết kế

1. Mô hình hóa **vòng đời yêu cầu nhượng chỗ** bằng máy trạng thái rõ ràng.
2. Bổ sung bảng dữ liệu còn thiếu so với ERD Sprint 1 (`bed_transfers`, `contract_events`).
3. Chốt danh sách API, quyền truy cập và các bước kiểm tra trong transaction.
4. Ánh xạ sang giao diện để frontend và backend triển khai song song.

## 2. Máy trạng thái yêu cầu nhượng chỗ

```mermaid
stateDiagram-v2
    [*] --> pending : Người nhượng tạo yêu cầu
    pending --> approved : Quản lý duyệt (transaction)
    pending --> rejected : Quản lý từ chối + lý do
    pending --> cancelled : Người nhượng hủy
    approved --> [*]
    rejected --> [*]
    cancelled --> [*]
```

| Trạng thái | Ý nghĩa | Ai chuyển sang | Tác động dữ liệu |
|---|---|---|---|
| `pending` | Chờ quản lý xem xét | Người nhượng | Tạo bản ghi `bed_transfers` |
| `approved` | Đã duyệt, đã chuyển chỗ | Quản lý / Admin | Kết thúc hợp đồng cũ, tạo hợp đồng mới, đổi `students.bed_id` |
| `rejected` | Bị từ chối | Quản lý / Admin | Chỉ ghi `review_note`, không đổi giường |
| `cancelled` | Người nhượng tự hủy | Người nhượng (chủ yêu cầu) | Không đổi giường |

**Quy tắc chuyển trạng thái:** chỉ bản ghi `pending` mới được duyệt/từ chối/hủy. Mọi thao tác khác
trả `409 Conflict`.

## 3. ERD bổ sung

```mermaid
erDiagram
    STUDENTS ||--o{ BED_TRANSFERS : "nhượng (from)"
    STUDENTS ||--o{ BED_TRANSFERS : "nhận (to)"
    CONTRACTS ||--o{ BED_TRANSFERS : "nguồn"
    CONTRACTS ||--o{ CONTRACT_EVENTS : "lịch sử"
    USERS ||--o{ BED_TRANSFERS : "duyệt"

    BED_TRANSFERS {
        INTEGER id PK
        INTEGER from_student_id FK
        INTEGER to_student_id FK
        INTEGER contract_id FK
        TEXT status "pending/approved/rejected/cancelled"
        TEXT reason "Lý do nhượng"
        TEXT review_note "Ghi chú duyệt"
        REAL transfer_fee "Phí nhượng (mặc định 0)"
        INTEGER reviewed_by FK
        TEXT created_at
        TEXT reviewed_at
    }

    CONTRACT_EVENTS {
        INTEGER id PK
        INTEGER contract_id FK
        TEXT type "created/renewed/room_changed/terminated/transferred_out/transferred_in"
        INTEGER old_room_id FK
        INTEGER old_bed_id FK
        INTEGER new_room_id FK
        INTEGER new_bed_id FK
        TEXT note
        INTEGER created_by FK
        TEXT created_at
    }
```

### 3.1. `bed_transfers` – Yêu cầu nhượng chỗ

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| from_student_id | INTEGER | NOT NULL, FK → students.id, ON DELETE CASCADE | Người nhượng |
| to_student_id | INTEGER | NOT NULL, FK → students.id, ON DELETE CASCADE | Người nhận |
| contract_id | INTEGER | FK → contracts.id, ON DELETE SET NULL | Hợp đồng nguồn |
| status | TEXT | NOT NULL, CHECK in (pending, approved, rejected, cancelled) | Trạng thái |
| reason | TEXT | | Lý do nhượng |
| review_note | TEXT | | Ghi chú/lý do của quản lý |
| transfer_fee | REAL | NOT NULL, DEFAULT 0 | Phí nhượng (chốt tại thời điểm tạo) |
| reviewed_by | INTEGER | FK → users.id, ON DELETE SET NULL | Người duyệt |
| created_at | TEXT | NOT NULL | Thời điểm tạo |
| reviewed_at | TEXT | | Thời điểm xử lý |

**Chỉ mục:** `ix_transfers_status(status)`, `ix_transfers_from(from_student_id)`, `ix_transfers_to(to_student_id)`.

> **Vì sao lưu `transfer_fee` trên từng yêu cầu?** Khi khách hàng đổi mức phí, các yêu cầu cũ vẫn
> giữ đúng số tiền tại thời điểm phát sinh — cùng nguyên tắc với `invoices` lưu đơn giá điện/nước.

### 3.2. `contract_events` – Lịch sử hợp đồng

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| contract_id | INTEGER | NOT NULL, FK → contracts.id, ON DELETE CASCADE | Hợp đồng |
| type | TEXT | NOT NULL, CHECK in (created, renewed, room_changed, terminated, transferred_out, transferred_in) | Loại sự kiện |
| old_room_id | INTEGER | FK → rooms.id, ON DELETE SET NULL | Phòng trước |
| old_bed_id | INTEGER | FK → beds.id, ON DELETE SET NULL | Giường trước |
| new_room_id | INTEGER | FK → rooms.id, ON DELETE SET NULL | Phòng sau |
| new_bed_id | INTEGER | FK → beds.id, ON DELETE SET NULL | Giường sau |
| note | TEXT | | Diễn giải |
| created_by | INTEGER | FK → users.id, ON DELETE SET NULL | Người thực hiện |
| created_at | TEXT | NOT NULL | Thời điểm |

**Chỉ mục:** `ix_contract_events_c(contract_id)`.

## 4. Danh sách API

Base: `/api/transfers` · Tất cả yêu cầu đăng nhập.

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/transfers` | Đã đăng nhập | Danh sách; SV chỉ thấy yêu cầu liên quan đến mình; lọc `status` |
| GET | `/transfers/:id` | Đã đăng nhập | Chi tiết (SV chỉ xem yêu cầu của mình) |
| POST | `/transfers` | student, manager, admin | Tạo yêu cầu. SV: `from` = chính mình; quản lý: truyền `fromStudentId` |
| POST | `/transfers/:id/approve` | manager, admin | Duyệt trong transaction |
| POST | `/transfers/:id/reject` | manager, admin | Từ chối kèm `reviewNote` |
| POST | `/transfers/:id/cancel` | Chủ yêu cầu | Hủy khi còn `pending` |

### 4.1. Request/response mẫu

**Tạo yêu cầu (sinh viên)**

```json
POST /api/transfers
{
  "toStudentId": 5,
  "reason": "Em có nguyện vọng chuyển sang ở cùng bạn cùng lớp."
}
```

```json
201 Created
{
  "transfer": {
    "id": 1,
    "status": "pending",
    "fromStudent": { "id": 1, "mssv": "SV001", "fullName": "Nguyễn Văn An" },
    "toStudent": { "id": 5, "mssv": "SV005", "fullName": "Hoàng Văn Em" },
    "roomCode": "A101",
    "bedCode": "G1",
    "transferFee": 0,
    "createdAt": "2026-11-22 20:04:00"
  }
}
```

**Duyệt**

```json
POST /api/transfers/1/approve
{ "reviewNote": "Đủ điều kiện, duyệt chuyển chỗ." }
```

## 5. Luồng duyệt trong transaction

```mermaid
sequenceDiagram
    participant M as Quản lý
    participant A as API /transfers
    participant D as SQLite
    participant C as contracts.js

    M->>A: POST /transfers/:id/approve
    A->>D: BEGIN IMMEDIATE
    A->>D: SELECT transfer + kiểm tra status = pending
    A->>A: assertEligible(from, to) — kiểm tra lại BR-T01…T07
    alt Không đạt
        A-->>M: 409 + lý do
    end
    A->>D: UPDATE contracts SET status='terminated', end_date=?
    A->>C: logContractEvent(transferred_out)
    A->>D: UPDATE students SET bed_id=NULL (người nhượng)
    A->>D: UPDATE students SET bed_id=? (người nhận)
    A->>C: createContract(người nhận, cùng phòng/giường)
    A->>C: logContractEvent(transferred_in)
    A->>D: UPDATE bed_transfers SET status='approved', reviewed_by, reviewed_at
    A->>D: COMMIT
    A-->>M: 200 transfer
```

**Vì sao kiểm tra lại?** Giữa lúc tạo và lúc duyệt, người nhận có thể đã được xếp chỗ qua luồng đăng ký,
hoặc phát sinh nợ mới. Kiểm tra lại trong transaction bảo đảm không tạo hai hợp đồng hiệu lực cho cùng
một sinh viên hoặc hai sinh viên cùng một giường.

## 6. Ánh xạ giao diện

| Thành phần UI | Dữ liệu / hành động |
|---|---|
| Banner quy tắc | Tóm tắt BR-T01…T08, hiển thị cho cả hai vai trò |
| Bộ lọc trạng thái | `GET /transfers?status=` |
| Bảng danh sách | Người nhượng, người nhận, phòng/giường, lý do, phí, trạng thái, thao tác |
| Nút **Tạo yêu cầu** (SV) | Mở modal chọn người nhận + lý do → `POST /transfers` |
| Nút **Duyệt / Từ chối** (quản lý) | Modal nhập ghi chú → `POST /:id/approve` hoặc `/reject` |
| Nút **Hủy** (SV, chủ yêu cầu) | `POST /:id/cancel` |
| Cột trạng thái | Badge màu: vàng `Chờ duyệt`, xanh `Đã duyệt`, đỏ `Từ chối`, xám `Đã hủy` |

## 7. Xử lý lỗi

| Tình huống | HTTP | Thông điệp |
|---|---|---|
| Thiếu người nhận | 400 | `Vui lòng chọn sinh viên nhận chỗ.` |
| Nhượng cho chính mình | 400 | `Không thể nhượng chỗ cho chính mình.` |
| Người nhượng không có hợp đồng | 409 | `Sinh viên nhượng chỗ không có hợp đồng hiệu lực.` |
| Còn nợ | 409 | `Không thể nhượng chỗ khi còn N hóa đơn chưa thanh toán (X đ).` |
| Người nhận đã có chỗ | 409 | `Sinh viên nhận chỗ đã được xếp chỗ.` |
| Khác giới tính tòa | 409 | `Tòa nhà X chỉ dành cho nam/nữ.` |
| Duyệt yêu cầu không `pending` | 409 | `Chỉ có thể duyệt yêu cầu đang chờ xử lý.` |
| SV hủy yêu cầu người khác | 403 | `Bạn chỉ có thể hủy yêu cầu nhượng chỗ của mình.` |

## 8. Kiểm thử tương ứng

| Test | Nội dung |
|---|---|
| T11 | Chặn điều kiện sai (nợ/khác giới tính), duyệt yêu cầu → hợp đồng cũ `terminated`, hợp đồng mới `active`, giường chuyển cho người nhận, có 2 `contract_events` |

## 9. Tài liệu liên quan

- [Quy tắc nhượng chỗ](11-quy-tac-nhuong-cho.md)
- [ERD & từ điển dữ liệu](05-erd.md)
- [Kiến trúc & API](06-kien-truc.md)
- [Kế hoạch kiểm thử](08-test-plan.md)

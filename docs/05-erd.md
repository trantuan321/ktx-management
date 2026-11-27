# ERD & Từ điển dữ liệu – Hệ thống Quản lý Ký túc xá

## 1. Sơ đồ quan hệ thực thể (ERD)

```mermaid
erDiagram
    BUILDINGS ||--o{ ROOMS : "chứa"
    ROOMS ||--o{ BEDS : "có"
    BEDS ||--o| STUDENTS : "được gán cho"
    STUDENTS ||--o{ APPLICATIONS : "gửi"
    ROOMS ||--o{ APPLICATIONS : "nguyện vọng"
    BEDS ||--o| APPLICATIONS : "xếp vào"
    USERS ||--o| STUDENTS : "liên kết hồ sơ"
    USERS ||--o{ APPLICATIONS : "duyệt"
    STUDENTS ||--o{ CONTRACTS : "ký"
    ROOMS ||--o{ CONTRACTS : "thuê"
    BEDS ||--o{ CONTRACTS : "sử dụng"
    CONTRACTS ||--o{ CONTRACT_EVENTS : "lịch sử"
    CONTRACTS ||--o{ INVOICES : "phát sinh"
    CONTRACTS ||--o{ BED_TRANSFERS : "nguồn nhượng"
    STUDENTS ||--o{ BED_TRANSFERS : "nhượng (from)"
    STUDENTS ||--o{ BED_TRANSFERS : "nhận (to)"
    USERS ||--o{ BED_TRANSFERS : "duyệt"
    USERS ||--o{ NOTIFICATIONS : "tạo"
    STUDENTS ||--o{ MAINTENANCE_REQUESTS : "gửi"
    ROOMS ||--o{ MAINTENANCE_REQUESTS : "liên quan"

    BUILDINGS {
        INTEGER id PK
        TEXT code UK "Mã tòa"
        TEXT name "Tên tòa"
        TEXT address "Địa chỉ"
        TEXT gender "male/female/mixed"
        INTEGER floors "Số tầng"
        TEXT description "Mô tả"
        TEXT created_at "Thời điểm tạo"
    }

    ROOMS {
        INTEGER id PK
        INTEGER building_id FK "Thuộc tòa"
        TEXT code "Mã phòng"
        TEXT name "Tên phòng"
        INTEGER floor "Tầng"
        INTEGER capacity "Sức chứa"
        TEXT room_type "Loại phòng"
        REAL price_per_month "Giá/tháng"
        TEXT status "available/maintenance/closed"
        TEXT description "Mô tả"
        TEXT created_at "Thời điểm tạo"
    }

    BEDS {
        INTEGER id PK
        INTEGER room_id FK "Thuộc phòng"
        TEXT code "Mã giường"
        TEXT status "available/occupied/maintenance"
        TEXT created_at "Thời điểm tạo"
    }

    STUDENTS {
        INTEGER id PK
        TEXT mssv UK "Mã số sinh viên"
        TEXT full_name "Họ tên"
        TEXT gender "male/female/other"
        TEXT date_of_birth "Ngày sinh"
        TEXT class_name "Lớp"
        TEXT faculty "Khoa"
        TEXT phone "SĐT"
        TEXT email "Email"
        TEXT address "Địa chỉ"
        TEXT status "active/inactive"
        INTEGER bed_id FK "Giường hiện tại"
        TEXT created_at "Thời điểm tạo"
        TEXT updated_at "Thời điểm cập nhật"
    }

    USERS {
        INTEGER id PK
        TEXT username UK "Tên đăng nhập"
        TEXT password_hash "Mật khẩu băm"
        TEXT role "student/manager/admin"
        TEXT full_name "Họ tên"
        TEXT email "Email"
        TEXT phone "SĐT"
        INTEGER student_id FK "Liên kết sinh viên"
        INTEGER is_active "1/0"
        TEXT created_at "Thời điểm tạo"
    }

    APPLICATIONS {
        INTEGER id PK
        INTEGER student_id FK "Sinh viên gửi"
        INTEGER preferred_room_id FK "Phòng nguyện vọng"
        TEXT status "pending/approved/rejected/cancelled"
        TEXT note "Ghi chú của SV"
        TEXT review_note "Ghi chú duyệt"
        INTEGER assigned_bed_id FK "Giường được gán"
        INTEGER reviewed_by FK "Người duyệt"
        TEXT created_at "Thời điểm gửi"
        TEXT reviewed_at "Thời điểm duyệt"
    }

    CONTRACTS {
        INTEGER id PK
        TEXT contract_code UK "Mã hợp đồng"
        INTEGER student_id FK
        INTEGER room_id FK
        INTEGER bed_id FK
        TEXT start_date "Ngày bắt đầu"
        TEXT end_date "Ngày kết thúc"
        REAL deposit "Tiền đặt cọc"
        TEXT note "Ghi chú"
        TEXT status "active/expired/terminated"
        TEXT terminated_at "Thời điểm trả phòng"
        TEXT created_at
        TEXT updated_at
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

    INVOICES {
        INTEGER id PK
        INTEGER contract_id FK
        TEXT period "YYYY-MM"
        REAL room_fee "Tiền phòng"
        REAL electricity_fee "Tiền điện"
        REAL water_fee "Tiền nước"
        REAL total "Tổng tiền"
        REAL electricity_start "Chỉ số đầu"
        REAL electricity_end "Chỉ số cuối"
        REAL water_start "Chỉ số đầu"
        REAL water_end "Chỉ số cuối"
        REAL electricity_price "Đơn giá điện"
        REAL water_price "Đơn giá nước"
        TEXT note "Ghi chú"
        TEXT status "unpaid/paid"
        TEXT paid_at "Thời điểm thu tiền"
        TEXT created_at
    }

    BED_TRANSFERS {
        INTEGER id PK
        INTEGER from_student_id FK "Người nhượng"
        INTEGER to_student_id FK "Người nhận"
        INTEGER contract_id FK "Hợp đồng nguồn"
        TEXT status "pending/approved/rejected/cancelled"
        TEXT reason "Lý do nhượng"
        TEXT review_note "Ghi chú duyệt"
        REAL transfer_fee "Phí nhượng"
        INTEGER reviewed_by FK
        TEXT created_at
        TEXT reviewed_at
    }

    NOTIFICATIONS {
        INTEGER id PK
        TEXT title "Tiêu đề"
        TEXT content "Nội dung"
        TEXT audience "all/student/manager"
        INTEGER is_pinned "1/0"
        INTEGER created_by FK
        TEXT created_at
        TEXT updated_at
    }

    MAINTENANCE_REQUESTS {
        INTEGER id PK
        INTEGER student_id FK
        INTEGER room_id FK
        TEXT title "Tiêu đề sự cố"
        TEXT description "Nội dung sự cố"
        TEXT status "pending/in_progress/done"
        TEXT response_note "Phản hồi của quản lý"
        INTEGER handled_by FK
        TEXT created_at
        TEXT updated_at
    }
```

> **Phạm vi:** đến hết Sprint 2, toàn bộ 12 bảng trong sơ đồ đều đã được sử dụng. Các bảng
> `contracts`, `contract_events`, `invoices`, `bed_transfers`, `notifications`, `maintenance_requests`
> được bổ sung/hoàn thiện trong Sprint 2; chi tiết nghiệp vụ xem
> [quy tắc nhượng chỗ](11-quy-tac-nhuong-cho.md) và [quy tắc tính phí](13-quy-tac-tinh-phi.md).

## 2. Từ điển dữ liệu

### 2.1. `buildings` – Tòa nhà

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| code | TEXT | NOT NULL, UNIQUE | Mã tòa (A, B, C…) |
| name | TEXT | NOT NULL | Tên tòa |
| address | TEXT | | Địa chỉ |
| gender | TEXT | NOT NULL, CHECK in (male, female, mixed) | Giới tính tòa |
| floors | INTEGER | NOT NULL, CHECK >= 1 | Số tầng |
| description | TEXT | | Mô tả |
| created_at | TEXT | NOT NULL, DEFAULT datetime('now') | Thời điểm tạo |

### 2.2. `rooms` – Phòng

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| building_id | INTEGER | NOT NULL, FK → buildings.id, ON DELETE CASCADE | Tòa nhà |
| code | TEXT | NOT NULL | Mã phòng |
| name | TEXT | | Tên phòng |
| floor | INTEGER | NOT NULL, CHECK >= 1 | Tầng |
| capacity | INTEGER | NOT NULL, CHECK > 0 | Sức chứa tối đa |
| room_type | TEXT | NOT NULL, DEFAULT 'standard' | Loại phòng |
| price_per_month | REAL | NOT NULL, CHECK >= 0 | Giá thuê/tháng |
| status | TEXT | NOT NULL, CHECK in (available, maintenance, closed) | Trạng thái phòng |
| description | TEXT | | Mô tả |
| created_at | TEXT | NOT NULL | Thời điểm tạo |

**Ràng buộc bổ sung:** `UNIQUE(building_id, code)` – mã phòng không trùng trong cùng tòa.

### 2.3. `beds` – Giường

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| room_id | INTEGER | NOT NULL, FK → rooms.id, ON DELETE CASCADE | Phòng |
| code | TEXT | NOT NULL | Mã giường (G1, G2…) |
| status | TEXT | NOT NULL, CHECK in (available, occupied, maintenance) | Trạng thái giường |
| created_at | TEXT | NOT NULL | Thời điểm tạo |

**Ràng buộc bổ sung:** `UNIQUE(room_id, code)` – mã giường không trùng trong phòng.

### 2.4. `students` – Sinh viên

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| mssv | TEXT | NOT NULL, UNIQUE | Mã số sinh viên |
| full_name | TEXT | NOT NULL | Họ tên |
| gender | TEXT | CHECK in (male, female, other) | Giới tính |
| date_of_birth | TEXT | | Ngày sinh (YYYY-MM-DD) |
| class_name | TEXT | | Lớp |
| faculty | TEXT | | Khoa |
| phone | TEXT | | Số điện thoại |
| email | TEXT | | Email |
| address | TEXT | | Địa chỉ |
| status | TEXT | NOT NULL, CHECK in (active, inactive) | Trạng thái hồ sơ |
| bed_id | INTEGER | FK → beds.id, ON DELETE SET NULL | Giường hiện tại |
| created_at | TEXT | NOT NULL | Thời điểm tạo |
| updated_at | TEXT | NOT NULL | Thời điểm cập nhật |

**Ràng buộc bổ sung:** unique index trên `bed_id` (khi khác NULL) – mỗi giường tối đa một sinh viên.

### 2.5. `users` – Tài khoản

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| username | TEXT | NOT NULL, UNIQUE | Tên đăng nhập |
| password_hash | TEXT | NOT NULL | Chuỗi `salt:hash` (scrypt) |
| role | TEXT | NOT NULL, CHECK in (student, manager, admin) | Vai trò |
| full_name | TEXT | NOT NULL | Họ tên |
| email | TEXT | | Email |
| phone | TEXT | | SĐT |
| student_id | INTEGER | FK → students.id, ON DELETE SET NULL | Liên kết hồ sơ SV |
| is_active | INTEGER | NOT NULL, DEFAULT 1 | 1: hoạt động, 0: khóa |
| created_at | TEXT | NOT NULL | Thời điểm tạo |

### 2.6. `applications` – Đơn đăng ký ở

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK, AUTOINCREMENT | Khóa chính |
| student_id | INTEGER | NOT NULL, FK → students.id, ON DELETE CASCADE | Sinh viên gửi |
| preferred_room_id | INTEGER | FK → rooms.id, ON DELETE SET NULL | Phòng nguyện vọng |
| status | TEXT | NOT NULL, CHECK in (pending, approved, rejected, cancelled) | Trạng thái đơn |
| note | TEXT | | Ghi chú của sinh viên |
| review_note | TEXT | | Ghi chú/lý do của quản lý |
| assigned_bed_id | INTEGER | FK → beds.id, ON DELETE SET NULL | Giường được gán |
| reviewed_by | INTEGER | FK → users.id, ON DELETE SET NULL | Người duyệt |
| created_at | TEXT | NOT NULL | Thời điểm gửi |
| reviewed_at | TEXT | | Thời điểm duyệt |

**Ràng buộc bổ sung:** partial unique index `(student_id) WHERE status = 'pending'` – mỗi sinh viên tối đa một đơn chờ.

### 2.7. `contracts` – Hợp đồng nội trú (Sprint 2)

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK | Khóa chính |
| contract_code | TEXT | UNIQUE | Mã hợp đồng (`HD-YYYY-NNNN`) |
| student_id | INTEGER | NOT NULL, FK → students.id, ON DELETE CASCADE | Sinh viên |
| room_id | INTEGER | NOT NULL, FK → rooms.id, ON DELETE CASCADE | Phòng |
| bed_id | INTEGER | NOT NULL, FK → beds.id, ON DELETE CASCADE | Giường |
| start_date | TEXT | NOT NULL | Ngày bắt đầu |
| end_date | TEXT | | Ngày kết thúc |
| deposit | REAL | NOT NULL, DEFAULT 0 | Tiền đặt cọc |
| note | TEXT | | Ghi chú |
| status | TEXT | NOT NULL, CHECK in (active, expired, terminated) | Trạng thái hợp đồng |
| terminated_at | TEXT | | Thời điểm trả phòng |
| created_at | TEXT | NOT NULL | Thời điểm tạo |
| updated_at | TEXT | NOT NULL | Thời điểm cập nhật |

### 2.8. `contract_events` – Lịch sử hợp đồng (Sprint 2)

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK | Khóa chính |
| contract_id | INTEGER | NOT NULL, FK → contracts.id, ON DELETE CASCADE | Hợp đồng |
| type | TEXT | NOT NULL, CHECK in (created, renewed, room_changed, terminated, transferred_out, transferred_in) | Loại sự kiện |
| old_room_id | INTEGER | FK → rooms.id, ON DELETE SET NULL | Phòng trước |
| old_bed_id | INTEGER | FK → beds.id, ON DELETE SET NULL | Giường trước |
| new_room_id | INTEGER | FK → rooms.id, ON DELETE SET NULL | Phòng sau |
| new_bed_id | INTEGER | FK → beds.id, ON DELETE SET NULL | Giường sau |
| note | TEXT | | Diễn giải |
| created_by | INTEGER | FK → users.id, ON DELETE SET NULL | Người thực hiện |
| created_at | TEXT | NOT NULL | Thời điểm |

### 2.9. `invoices` – Hóa đơn (Sprint 2)

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK | Khóa chính |
| contract_id | INTEGER | NOT NULL, FK → contracts.id, ON DELETE CASCADE | Hợp đồng |
| period | TEXT | NOT NULL | Kỳ `YYYY-MM` |
| room_fee | REAL | NOT NULL, DEFAULT 0 | Tiền phòng |
| electricity_fee | REAL | NOT NULL, DEFAULT 0 | Tiền điện |
| water_fee | REAL | NOT NULL, DEFAULT 0 | Tiền nước |
| total | REAL | NOT NULL, DEFAULT 0 | Tổng |
| electricity_start | REAL | NOT NULL, DEFAULT 0 | Chỉ số điện đầu kỳ |
| electricity_end | REAL | NOT NULL, DEFAULT 0 | Chỉ số điện cuối kỳ |
| water_start | REAL | NOT NULL, DEFAULT 0 | Chỉ số nước đầu kỳ |
| water_end | REAL | NOT NULL, DEFAULT 0 | Chỉ số nước cuối kỳ |
| electricity_price | REAL | NOT NULL, DEFAULT 0 | Đơn giá điện tại thời điểm tạo |
| water_price | REAL | NOT NULL, DEFAULT 0 | Đơn giá nước tại thời điểm tạo |
| note | TEXT | | Ghi chú |
| status | TEXT | NOT NULL, CHECK in (unpaid, paid) | Trạng thái thanh toán |
| paid_at | TEXT | | Thời điểm thu tiền |
| created_at | TEXT | NOT NULL | Thời điểm tạo |

**Ràng buộc bổ sung:** `UNIQUE(contract_id, period)`.

### 2.10. `bed_transfers` – Yêu cầu nhượng chỗ (Sprint 2)

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK | Khóa chính |
| from_student_id | INTEGER | NOT NULL, FK → students.id, ON DELETE CASCADE | Người nhượng |
| to_student_id | INTEGER | NOT NULL, FK → students.id, ON DELETE CASCADE | Người nhận |
| contract_id | INTEGER | FK → contracts.id, ON DELETE SET NULL | Hợp đồng nguồn |
| status | TEXT | NOT NULL, CHECK in (pending, approved, rejected, cancelled) | Trạng thái |
| reason | TEXT | | Lý do nhượng |
| review_note | TEXT | | Ghi chú/lý do của quản lý |
| transfer_fee | REAL | NOT NULL, DEFAULT 0 | Phí nhượng tại thời điểm tạo |
| reviewed_by | INTEGER | FK → users.id, ON DELETE SET NULL | Người duyệt |
| created_at | TEXT | NOT NULL | Thời điểm tạo |
| reviewed_at | TEXT | | Thời điểm xử lý |

### 2.11. `notifications` – Thông báo (Sprint 2)

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK | Khóa chính |
| title | TEXT | NOT NULL | Tiêu đề |
| content | TEXT | NOT NULL | Nội dung |
| audience | TEXT | NOT NULL, CHECK in (all, student, manager) | Đối tượng nhận |
| is_pinned | INTEGER | NOT NULL, DEFAULT 0 | 1: ghim lên đầu |
| created_by | INTEGER | FK → users.id, ON DELETE SET NULL | Người tạo |
| created_at | TEXT | NOT NULL | Thời điểm tạo |
| updated_at | TEXT | | Thời điểm cập nhật |

### 2.12. `maintenance_requests` – Yêu cầu sửa chữa (Sprint 2)

| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | INTEGER | PK | Khóa chính |
| student_id | INTEGER | NOT NULL, FK → students.id, ON DELETE CASCADE | Sinh viên gửi |
| room_id | INTEGER | FK → rooms.id, ON DELETE SET NULL | Phòng liên quan |
| title | TEXT | | Tiêu đề sự cố |
| description | TEXT | NOT NULL | Nội dung sự cố |
| status | TEXT | NOT NULL, CHECK in (pending, in_progress, done) | Trạng thái xử lý |
| response_note | TEXT | | Phản hồi của quản lý |
| handled_by | INTEGER | FK → users.id, ON DELETE SET NULL | Người xử lý |
| created_at | TEXT | NOT NULL | Thời điểm tạo |
| updated_at | TEXT | | Thời điểm cập nhật |

## 3. Quy tắc toàn vẹn & chỉ mục

| Tên | Loại | Mục đích |
|---|---|---|
| `ux_students_bed` | UNIQUE INDEX (bed_id) WHERE bed_id IS NOT NULL | Mỗi giường tối đa 1 sinh viên |
| `ux_applications_pending_student` | UNIQUE INDEX (student_id) WHERE status='pending' | Mỗi SV tối đa 1 đơn chờ |
| `ix_rooms_building` | INDEX (building_id) | Lọc phòng theo tòa |
| `ix_beds_room` | INDEX (room_id) | Lấy giường theo phòng |
| `ix_students_name` | INDEX (full_name) | Tra cứu theo tên |
| `ix_students_class` | INDEX (class_name) | Tra cứu theo lớp |
| `ix_applications_st` | INDEX (student_id) | Lấy đơn của sinh viên |
| `ix_applications_stt` | INDEX (status) | Lọc đơn theo trạng thái |
| `ix_contracts_student` | INDEX (student_id) | Lấy hợp đồng của sinh viên |
| `ix_contracts_status` | INDEX (status) | Lọc hợp đồng hiệu lực/hết hạn |
| `ix_contracts_end` | INDEX (end_date) | Cảnh báo sắp hết hạn |
| `ix_contract_events_c` | INDEX (contract_id) | Lịch sử theo hợp đồng |
| `ix_invoices_contract` | INDEX (contract_id) | Hóa đơn theo hợp đồng |
| `ix_invoices_period` | INDEX (period) | Lọc theo kỳ |
| `ix_invoices_status` | INDEX (status) | Lọc chưa/đã thanh toán |
| `ix_transfers_status` | INDEX (status) | Lọc yêu cầu chờ duyệt |
| `ix_transfers_from` | INDEX (from_student_id) | Yêu cầu của người nhượng |
| `ix_transfers_to` | INDEX (to_student_id) | Yêu cầu của người nhận |
| `ix_maintenance_st` | INDEX (student_id) | Yêu cầu của sinh viên |
| `ix_maintenance_stt` | INDEX (status) | Lọc yêu cầu chờ xử lý |
| `ix_notifications_at` | INDEX (created_at) | Sắp xếp bảng tin |

## 4. Ánh xạ trạng thái

```mermaid
stateDiagram-v2
    [*] --> pending : Sinh viên gửi đơn
    pending --> approved : Quản lý duyệt & gán giường
    pending --> rejected : Quản lý từ chối
    pending --> cancelled : Sinh viên hủy
    approved --> [*]
    rejected --> [*]
    cancelled --> [*]
```

**Giường:** `available` → `occupied` (khi duyệt đơn hoặc nhận nhượng chỗ); `available` ↔ `maintenance` (quản lý đổi trạng thái); `occupied` → `available` (khi trả phòng/nhượng chỗ).

**Hợp đồng:**

```mermaid
stateDiagram-v2
    [*] --> active : Duyệt đơn / nhận nhượng chỗ / tạo tay
    active --> active : Gia hạn (cập nhật end_date)
    active --> active : Chuyển phòng (đổi room_id, bed_id)
    active --> terminated : Trả phòng / nhượng chỗ
    active --> expired : Quá end_date
    terminated --> [*]
    expired --> [*]
```

**Hóa đơn:** `unpaid` → `paid` (ghi nhận thu tiền); hóa đơn `paid` không sửa chỉ số.

**Yêu cầu nhượng chỗ:** `pending` → `approved` / `rejected` / `cancelled`; chỉ bản ghi `pending` mới xử lý được.

## 5. Ghi chú thiết kế

1. Dùng SQLite cho Sprint 1 để nhóm clone và chạy ngay, không cần cài máy chủ CSDL.
2. Schema viết bằng SQL thuần trong `server/src/schema.sql`, có thể chuyển sang MySQL/PostgreSQL khi triển khai thật.
3. Toàn bộ thao tác xếp chỗ chạy trong transaction `BEGIN IMMEDIATE` để tránh xếp trùng.
4. Các trường thời gian lưu dạng TEXT ISO (`YYYY-MM-DD HH:MM:SS`) để tương thích SQLite.
5. **Sprint 2:** hóa đơn và yêu cầu nhượng chỗ **lưu bản sao đơn giá/phí** tại thời điểm tạo để thay đổi cấu hình về sau không làm sai dữ liệu cũ.
6. **Sprint 2:** `contract_events` là nguồn sự thật cho lịch sử hợp đồng; không sửa/xóa sự kiện, chỉ thêm mới.
7. **Sprint 2:** duyệt nhượng chỗ kiểm tra lại toàn bộ điều kiện trong transaction trước khi kết thúc hợp đồng cũ và tạo hợp đồng mới.

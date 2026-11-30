# Quy tắc tính phí & hóa đơn

| Thông tin | Nội dung |
|---|---|
| Dự án | Hệ thống Quản lý Ký túc xá (QLKTX) – Nhóm 10 |
| Hạng mục | PB-12 – Tính phí & hóa đơn (phòng, điện, nước) |
| Phiên bản | v1.0 – 22/11/2026 |
| Người lập | Nguyễn Trọng Đăng (Backend), Lê Vĩnh Quốc (Fullstack) |
| Phạm vi code | `server/src/finance.js`, `server/src/routes/invoices.js`, `client/src/pages/Invoices.jsx` |
| Trạng thái | **Tạm chốt** – đơn giá chờ KTX xác nhận |

## 1. Mục tiêu

1. Xác định rõ **công thức tính tiền phòng, điện, nước** cho từng kỳ hóa đơn.
2. Quy định cách **chốt kỳ**, sinh hóa đơn hàng loạt và ghi nhận thanh toán.
3. Gắn công nợ với hợp đồng để phục vụ trả phòng, chuyển phòng và nhượng chỗ.

## 2. Công thức

Mỗi hóa đơn gắn với **một hợp đồng** và **một kỳ** (`YYYY-MM`):

```
tiền phòng   = giá phòng/tháng (rooms.price_per_month)
tiền điện    = max(0, chỉ số cuối − chỉ số đầu) × đơn giá điện
tiền nước    = max(0, chỉ số cuối − chỉ số đầu) × đơn giá nước
tổng cộng    = tiền phòng + tiền điện + tiền nước
```

| Thành phần | Nguồn dữ liệu | Ghi chú |
|---|---|---|
| Tiền phòng | `rooms.price_per_month` | Tính **đủ tháng**, không chia theo ngày |
| Chỉ số điện | `electricity_start`, `electricity_end` | Nhập tay khi chốt kỳ |
| Đơn giá điện | `ELECTRICITY_PRICE` (mặc định **3.500 đ/kWh**) | Lưu lại vào hóa đơn |
| Chỉ số nước | `water_start`, `water_end` | Nhập tay khi chốt kỳ |
| Đơn giá nước | `WATER_PRICE` (mặc định **15.000 đ/m³**) | Lưu lại vào hóa đơn |

**Làm tròn:** mọi giá trị tiền làm tròn 2 chữ số thập phân (`roundMoney`). Lượng tiêu thụ lấy
`max(0, cuối − đầu)` để tránh số âm khi nhập nhầm.

## 3. Cấu hình đơn giá

Đơn giá đọc từ biến môi trường khi khởi động server (`server/src/config.js`):

| Biến | Mặc định | Đơn vị |
|---|---|---|
| `ELECTRICITY_PRICE` | `3500` | đ/kWh |
| `WATER_PRICE` | `15000` | đ/m³ |
| `TRANSFER_FEE` | `0` | đ/lần nhượng chỗ |

Ví dụ đặt giá khi chạy:

```powershell
$env:ELECTRICITY_PRICE="3800"; $env:WATER_PRICE="16000"; npm run dev
```

> **Quan trọng:** mỗi hóa đơn lưu `electricity_price` và `water_price` tại thời điểm tạo. Khi KTX đổi
> giá, hóa đơn cũ **không bị tính lại** — đúng nghiệp vụ và thuận tiện đối soát.

## 4. Vòng đời hóa đơn

```mermaid
stateDiagram-v2
    [*] --> unpaid : Tạo / chốt kỳ
    unpaid --> paid : Quản lý ghi nhận thu tiền
    unpaid --> unpaid : Sửa chỉ số / tiền phòng
    paid --> paid : Chỉ xem, không sửa chỉ số
```

| Trạng thái | Ý nghĩa | Cho phép |
|---|---|---|
| `unpaid` | Chưa thanh toán | Sửa chỉ số, tiền phòng; thu tiền |
| `paid` | Đã thanh toán | Xem; lưu `paid_at` |

**Ràng buộc:** `UNIQUE(contract_id, period)` — mỗi hợp đồng chỉ có một hóa đơn cho mỗi kỳ.

## 5. Quy trình chốt kỳ

```mermaid
sequenceDiagram
    participant M as Quản lý
    participant A as API /invoices
    participant D as SQLite

    M->>A: POST /invoices/generate { period, readings[] }
    A->>D: SELECT hợp đồng đang hiệu lực
    loop Mỗi hợp đồng
        A->>D: Kiểm tra đã có hóa đơn kỳ này?
        alt Đã có
            A->>A: Bỏ qua (skipped)
        else Chưa có
            A->>A: calculateInvoice(giá phòng, chỉ số, đơn giá)
            A->>D: INSERT invoice (unpaid)
        end
    end
    A-->>M: { createdCount, skippedCount, invoices }
```

**Đầu vào `readings`** (tùy chọn, theo hợp đồng):

```json
POST /api/invoices/generate
{
  "period": "2026-11",
  "readings": [
    {
      "contractId": 1,
      "electricityStart": 1200,
      "electricityEnd": 1360,
      "waterStart": 300,
      "waterEnd": 316,
      "note": "Chốt chỉ số ngày 30/11"
    }
  ]
}
```

Hợp đồng không truyền chỉ số sẽ nhận giá trị `0` cho lượng tiêu thụ (chỉ thu tiền phòng) và có thể
cập nhật lại sau bằng `PUT /invoices/:id`.

## 6. Ví dụ tính toán

**Ví dụ 1 – Phòng A101, kỳ 11/2026**

| Khoản | Cách tính | Số tiền |
|---|---|---|
| Tiền phòng | 1.200.000 đ | 1.200.000 đ |
| Điện | (1.360 − 1.200) = 160 kWh × 3.500 đ | 560.000 đ |
| Nước | (316 − 300) = 16 m³ × 15.000 đ | 240.000 đ |
| **Tổng** | | **2.000.000 đ** |

**Ví dụ 2 – Nhập chỉ số cuối nhỏ hơn đầu**

- Điện: đầu 1.500, cuối 1.480 → lượng tiêu thụ `max(0, −20) = 0` → tiền điện 0 đ (không âm).
- Quản lý cần kiểm tra lại đồng hồ; hệ thống không chặn nhưng không tạo số âm.

**Ví dụ 3 – Đổi đơn giá giữa các kỳ**

- Kỳ 10/2026 tạo khi giá điện 3.500 đ → hóa đơn lưu 3.500.
- Kỳ 11/2026 đổi giá 3.800 đ → hóa đơn mới lưu 3.800; hóa đơn kỳ 10 giữ nguyên.

## 7. Quan hệ với hợp đồng & công nợ

| Tình huống | Quy tắc |
|---|---|
| **Trả phòng** | Chặn nếu còn hóa đơn `unpaid`; quản lý có thể gửi `force: true` để vẫn kết thúc hợp đồng (nợ vẫn truy thu). |
| **Chuyển phòng** | Hiện **không chặn** theo nợ: hợp đồng giữ nguyên, chỉ đổi phòng/giường nên công nợ vẫn theo hợp đồng. Đề xuất bổ sung kiểm tra ở Sprint 3 nếu KTX yêu cầu. |
| **Nhượng chỗ** | Chặn nếu người nhượng còn hóa đơn `unpaid`. |
| **Hợp đồng hết hạn** | Hóa đơn cũ vẫn thuộc hợp đồng cũ, không tự xóa. |
| **Xóa hợp đồng** | Chỉ xóa được khi không còn hóa đơn (ràng buộc FK `ON DELETE CASCADE` ở CSDL, route chặn ở tầng nghiệp vụ). |

Công nợ của một hợp đồng = `SUM(total)` các hóa đơn `unpaid` của hợp đồng đó. Dashboard và trang
Hợp đồng hiển thị công nợ theo công thức này.

## 8. API

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/invoices` | Đã đăng nhập | SV chỉ thấy hóa đơn của mình; lọc `period`, `status`, `q` |
| GET | `/invoices/summary` | Đã đăng nhập | Tổng số, số chưa thu, tổng chưa thu, tổng đã thu |
| GET | `/invoices/:id` | Đã đăng nhập | Chi tiết (SV chỉ xem của mình) |
| POST | `/invoices` | manager, admin | Tạo một hóa đơn cho hợp đồng |
| POST | `/invoices/generate` | manager, admin | Chốt kỳ cho toàn bộ hợp đồng hiệu lực |
| PUT | `/invoices/:id` | manager, admin | Sửa chỉ số/tiền phòng/trạng thái |
| DELETE | `/invoices/:id` | manager, admin | Xóa hóa đơn chưa thu |

## 9. Câu hỏi mở với KTX

| # | Câu hỏi | Giả định hiện tại |
|---|---|---|
| Q1 | Đơn giá điện/nước chính thức? | 3.500 đ/kWh · 15.000 đ/m³ |
| Q2 | Chốt chỉ số vào ngày nào? | Cuối tháng, quản lý nhập tay |
| Q3 | Có tính tiền phòng theo ngày khi vào/ra giữa tháng? | **Không** – thu đủ tháng |
| Q4 | Có phụ phí (rác, gửi xe, internet)? | **Chưa có** – để Sprint 4 |
| Q5 | Hạn thanh toán và xử lý quá hạn? | Chưa quy định – hiển thị công nợ |
| Q6 | Miễn/giảm phí cho diện chính sách? | Chưa hỗ trợ |

## 10. Tài liệu liên quan

- [ERD & từ điển dữ liệu](05-erd.md)
- [Kiến trúc & API](06-kien-truc.md)
- [Quy tắc nhượng chỗ](11-quy-tac-nhuong-cho.md)
- [Kế hoạch kiểm thử](08-test-plan.md)

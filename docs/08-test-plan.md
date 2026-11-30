# Kế hoạch kiểm thử & kết quả kiểm thử (Sprint 1–2)

| Thông tin | Nội dung |
|---|---|
| Dự án | Hệ thống Quản lý Ký túc xá (QLKTX) |
| Sprint | Sprint 1 (27/10 – 09/11/2026) · Sprint 2 (10/11 – 23/11/2026) |
| Người phụ trách | Phạm Mạnh Hùng |
| Phiên bản tài liệu | 2.0 – 23/11/2026 |
| Công cụ | `node --test` (built-in), `fetch`, SQLite tạm |
| Kết quả tổng hợp | **12/12 test tích hợp PASS** · kiểm thử thủ công **33/33 PASS** |

## 1. Mục tiêu kiểm thử

1. Xác nhận cả 3 vai trò đăng nhập được và chỉ thấy/được làm đúng chức năng.
2. Xác nhận CRUD tòa nhà – phòng – giường hoạt động và chặn dữ liệu không hợp lệ.
3. Xác nhận tra cứu sinh viên theo MSSV, họ tên, lớp.
4. Xác nhận luồng gửi đơn → duyệt → gán giường chạy đúng.
5. Xác nhận hệ thống **chặn xếp trùng giường** và **chặn xếp vào phòng đầy/bảo trì**.
6. **Sprint 2:** xác nhận vòng đời hợp đồng (gia hạn, chuyển phòng, trả phòng) và lịch sử.
7. **Sprint 2:** xác nhận công thức tiền phòng/điện/nước, chốt kỳ và thu tiền.
8. **Sprint 2:** xác nhận thông báo theo đối tượng và luồng sửa chữa.
9. **Sprint 2:** xác nhận điều kiện nhượng chỗ và cập nhật giường/hợp đồng khi duyệt.
10. **Sprint 2:** xác nhận dashboard và file Excel xuất đúng định dạng.

## 2. Phạm vi kiểm thử

| Trong phạm vi | Ngoài phạm vi |
|---|---|
| API: auth, buildings, rooms, beds, students, applications, users, stats | Kiểm thử tải (load test) quy mô lớn |
| API Sprint 2: contracts, invoices, transfers, notifications, maintenance, reports | Kiểm thử bảo mật chuyên sâu (pen-test) |
| Giao diện: 14 trang React + layout + menu theo vai trò | Đa ngôn ngữ, trình duyệt cũ |
| CSDL: ràng buộc, unique index, transaction nhiều bước | Gửi email/SMS thật |
| Luồng end-to-end đăng ký, hợp đồng, hóa đơn, nhượng chỗ | Thanh toán trực tuyến |

## 3. Môi trường kiểm thử

| Thành phần | Phiên bản / cấu hình |
|---|---|
| OS | Windows 11 (máy thành viên nhóm) |
| Node.js | v24.19.0 |
| npm | 11.17.0 |
| CSDL test | File SQLite tạm trong `os.tmpdir()`, tạo mới mỗi lần chạy |
| Trình duyệt | Chrome / Edge phiên bản mới nhất |
| Lệnh chạy | `npm test` (từ thư mục gốc) |

**Cơ chế cô lập dữ liệu:** test đặt `process.env.DB_PATH` trước khi import app, dùng `seedDatabase({ force: true })`, và xóa file DB trong hook `after()`. Nhờ vậy chạy test không ảnh hưởng dữ liệu demo.

## 4. Chiến lược kiểm thử

```mermaid
flowchart LR
    A[Kiểm thử đơn vị<br/>hàm auth, finance, validate] --> B[Kiểm thử tích hợp API<br/>node --test + fetch]
    B --> C[Kiểm thử giao diện thủ công<br/>theo checklist]
    C --> D[Kiểm thử luồng demo<br/>end-to-end]
    D --> E[Regression trước báo cáo]
```

- **Tự động:** 12 test tích hợp bao phủ API Sprint 1 và Sprint 2, chạy bằng một lệnh.
- **Thủ công:** checklist 33 mục trên giao diện thật, thực hiện trước buổi demo.
- **Regression:** chạy lại `npm test` + `npm run build` sau mỗi thay đổi lớn.

## 5. Ánh xạ Acceptance Criteria → Test case

### 5.1. Sprint 1

| Task | Acceptance criteria | Test case |
|---|---|---|
| 1.4 | 3 vai trò đăng nhập được | TC-01, TC-02 |
| 1.4 | Chỉ thấy đúng chức năng của mình | TC-03, TC-04, TC-05 |
| 1.5 | Thêm/sửa/xóa phòng, giường | TC-06, TC-07, TC-08 |
| 1.5 | Xem và tìm được phòng trống | TC-09 |
| 1.6 | Thêm/sửa/tra cứu SV theo MSSV, tên, lớp | TC-10, TC-11, TC-12 |
| 1.7 | SV gửi đơn, quản lý duyệt và gán giường | TC-13, TC-14 |
| 1.7 | Không xếp trùng hoặc vào phòng đầy | TC-15, TC-16 |
| 1.7 | Từ chối/hủy đơn | TC-17 |
| 1.8 | Chạy trọn luồng demo không lỗi nghiêm trọng | TC-18 + kịch bản demo |

### 5.2. Sprint 2

| Task | Acceptance criteria | Test case |
|---|---|---|
| 2.1–2.2 | Quy tắc và thiết kế nhượng chỗ được tài liệu hóa | Review `docs/11`, `docs/12` |
| 2.3 | Hợp đồng: xem, gia hạn, chuyển phòng, trả phòng, lịch sử | Test 7 |
| 2.3 | Chặn trả phòng khi còn nợ | Test 7 (nhánh `force`) |
| 2.4 | Tính đúng tiền phòng/điện/nước | Test 8 |
| 2.4 | Chốt kỳ, thu tiền, phân quyền hóa đơn | Test 8 |
| 2.5 | Thông báo theo đối tượng | Test 9 |
| 2.5 | Sửa chữa: SV gửi, QL cập nhật | Test 10 |
| 2.6 | Dashboard Sprint 2 + Excel 6 sheet | Test 12 |
| 2.7 | Nhượng chỗ: chặn điều kiện sai, duyệt cập nhật giường/hợp đồng | Test 11 |

## 6. Kiểm thử tích hợp tự động

### 6.1. Danh sách test

| # | Tên test | Nội dung kiểm tra | Kết quả |
|---|---|---|---|
| 1 | Đăng nhập 3 vai trò và từ chối mật khẩu sai | Login admin/quanly/sv01 trả đúng role + token; sai mật khẩu → 401; thiếu dữ liệu → 400 | ✅ PASS |
| 2 | Phân quyền theo vai trò | SV tạo tòa nhà → 403; manager xem users → 403; admin xem users → 200; không token → 401 | ✅ PASS |
| 3 | CRUD tòa nhà – phòng – giường & phòng trống | Tạo tòa nhà, tạo phòng 2 giường, lọc `available=true`, thêm giường vượt sức chứa → 409, sửa phòng, xóa phòng | ✅ PASS |
| 4 | CRUD hồ sơ sinh viên & tra cứu | Tạo SV, tìm theo MSSV/tên/lớp, trùng MSSV → 409, sửa, xóa | ✅ PASS |
| 5 | Luồng đăng ký & xếp chỗ, chống trùng | SV gửi đơn, chặn 2 đơn chờ, duyệt gán giường, giường → `occupied`, SV thấy phòng, duyệt lại cùng giường → 409, SV gọi API duyệt → 403, từ chối, gửi lại đơn | ✅ PASS |
| 6 | Thống kê, quản lý tài khoản, reset mật khẩu | `/stats` trả số liệu; admin tìm user, reset mật khẩu, login mật khẩu mới; username trùng → 409 | ✅ PASS |
| 7 | Hợp đồng: xem, gia hạn, chuyển phòng, trả phòng, lịch sử | Tạo hợp đồng, gia hạn đổi `end_date`, chuyển phòng cập nhật giường, trả phòng giải phóng giường, lịch sử có đủ sự kiện, chặn trả phòng khi còn nợ | ✅ PASS |
| 8 | Hóa đơn: tính tiền phòng/điện/nước, thanh toán, phân quyền | Tạo hóa đơn tính đúng công thức, trùng kỳ → 409, chốt kỳ hàng loạt, thu tiền đổi `paid`, SV chỉ thấy hóa đơn của mình | ✅ PASS |
| 9 | Thông báo: quản lý đăng, sinh viên nhận, phân quyền | Manager tạo/sửa/xóa, SV chỉ thấy `all` + `student`, SV tạo → 403 | ✅ PASS |
| 10 | Sửa chữa: SV gửi, QL cập nhật | SV gửi yêu cầu, QL đổi trạng thái + phản hồi, SV không cập nhật được → 403 | ✅ PASS |
| 11 | Nhượng chỗ: chặn điều kiện sai, duyệt, cập nhật giường/hợp đồng | Chặn nhượng khi có nợ/khác giới tính/người nhận đã có chỗ; duyệt → hợp đồng cũ `terminated`, hợp đồng mới `active`, giường chuyển, 2 sự kiện lịch sử | ✅ PASS |
| 12 | Dashboard Sprint 2 và xuất Excel | `/stats` có chỉ số Sprint 2; `/reports/excel` trả file `.xlsx` 6 sheet, đúng content-type | ✅ PASS |

### 6.2. Kết quả chạy thực tế

```
> server@1.0.0 test
> node --test

✔ 1. Đăng nhập 3 vai trò và từ chối mật khẩu sai (195.6ms)
✔ 2. Phân quyền: chỉ thấy/được làm đúng chức năng của vai trò (79.6ms)
✔ 3. CRUD tòa nhà – phòng – giường và tìm phòng trống (65.0ms)
✔ 4. CRUD hồ sơ sinh viên và tra cứu theo MSSV / tên / lớp (101.3ms)
✔ 5. Luồng đăng ký ở & xếp chỗ: gửi đơn, duyệt, gán giường, chống trùng (446.5ms)
✔ 6. Thống kê, quản lý tài khoản và đặt lại mật khẩu (149.9ms)
✔ 7. Hợp đồng: xem, gia hạn, chuyển phòng, trả phòng và lưu lịch sử (303.3ms)
✔ 8. Hóa đơn: tính tiền phòng/điện/nước, thanh toán và phân quyền (111.8ms)
✔ 9. Thông báo: quản lý đăng, sinh viên nhận và phân quyền (55.0ms)
✔ 10. Yêu cầu sửa chữa: sinh viên gửi, quản lý cập nhật trạng thái (143.7ms)
✔ 11. Nhượng chỗ: chặn điều kiện sai, duyệt và cập nhật giường/hợp đồng (190.8ms)
✔ 12. Dashboard Sprint 2 và xuất Excel (78.5ms)

ℹ tests 12
ℹ pass 12
ℹ fail 0
ℹ duration_ms 8060.8
```

### 6.3. Các trường hợp biên đã kiểm tra

| Trường hợp | Kỳ vọng | Kết quả |
|---|---|---|
| Đăng nhập thiếu username/password | 400 | ✅ |
| Đăng nhập sai mật khẩu | 401, không lộ tài khoản tồn tại | ✅ |
| Gọi API không có token | 401 | ✅ |
| Sinh viên gọi API quản lý | 403 | ✅ |
| Manager gọi API admin | 403 | ✅ |
| MSSV trùng | 409 | ✅ |
| Mã tòa trùng | 409 | ✅ |
| Mã phòng trùng trong cùng tòa | 409 | ✅ |
| Thêm giường vượt sức chứa | 409 | ✅ |
| Xóa phòng còn sinh viên ở | 409 | ✅ |
| Sinh viên gửi 2 đơn chờ | 409 | ✅ |
| Duyệt đơn vào giường đã có người | 409 | ✅ |
| Duyệt đơn vào phòng đầy | 409 | ✅ |
| Duyệt đơn vào phòng bảo trì | 409 | ✅ |
| Sinh viên xem đơn của người khác | 403 | ✅ |
| Admin tự xóa/khóa chính mình | 403 | ✅ |
| Tạo hóa đơn trùng kỳ của cùng hợp đồng | 409 | ✅ |
| Trả phòng khi còn hóa đơn chưa thu | 409 (trừ khi `force: true`) | ✅ |
| Nhượng chỗ khi người nhượng còn nợ | 409 | ✅ |
| Nhượng chỗ khác giới tính tòa | 409 | ✅ |
| Nhượng chỗ cho người đã có giường | 409 | ✅ |
| Duyệt yêu cầu nhượng đã xử lý | 409 | ✅ |
| Sinh viên hủy yêu cầu nhượng của người khác | 403 | ✅ |
| Sinh viên tạo thông báo | 403 | ✅ |
| Sinh viên cập nhật yêu cầu sửa chữa | 403 | ✅ |
| Xuất Excel khi chưa đăng nhập | 401 | ✅ |

## 7. Kiểm thử giao diện thủ công (checklist)

### 7.1. Sprint 1

| # | Màn hình | Thao tác | Kỳ vọng | Kết quả |
|---|---|---|---|---|
| UI-01 | Đăng nhập | Bấm nút tài khoản demo | Form tự điền đúng username/password | ✅ |
| UI-02 | Đăng nhập | Đăng nhập admin | Vào Dashboard, menu có “Người dùng” | ✅ |
| UI-03 | Đăng nhập | Đăng nhập quanly | Menu không có “Người dùng” | ✅ |
| UI-04 | Đăng nhập | Đăng nhập sv01 | Chỉ thấy menu sinh viên | ✅ |
| UI-05 | Layout | Thu nhỏ cửa sổ < 960px | Sidebar ẩn, có nút ☰ | ✅ |
| UI-06 | Tòa nhà | Thêm tòa nhà mới | Toast thành công, bảng cập nhật | ✅ |
| UI-07 | Phòng | Thêm phòng 4 giường | Bảng hiển thị 4 giường trống | ✅ |
| UI-08 | Phòng | Mở modal giường, chuyển G3 sang bảo trì | Badge đổi sang “Bảo trì” | ✅ |
| UI-09 | Phòng | Lọc “Chỉ phòng còn trống” | Chỉ còn phòng có giường trống | ✅ |
| UI-10 | Sinh viên | Tìm “SV00” | Danh sách lọc đúng | ✅ |
| UI-11 | Sinh viên | Sửa họ tên | Toast thành công, bảng cập nhật | ✅ |
| UI-12 | Đơn (SV) | Gửi đơn khi chưa có chỗ | Đơn xuất hiện với “Chờ duyệt” | ✅ |
| UI-13 | Đơn (SV) | Gửi đơn lần 2 | Form khóa, alert cảnh báo | ✅ |
| UI-14 | Đơn (QL) | Duyệt đơn, chọn phòng + giường | Đơn “Đã duyệt”, hiện phòng/giường | ✅ |
| UI-15 | Đơn (QL) | Từ chối đơn kèm lý do | SV thấy trạng thái + lý do | ✅ |
| UI-16 | Dashboard SV | Sau khi được duyệt | Thẻ phòng hiện A101 · G1 | ✅ |
| UI-17 | Người dùng | Tạo tài khoản SV chưa liên kết | Chỉ chọn được hồ sơ chưa có tài khoản | ✅ |
| UI-18 | Người dùng | Đặt lại mật khẩu | Đăng nhập được bằng mật khẩu mới | ✅ |

### 7.2. Sprint 2

| # | Màn hình | Thao tác | Kỳ vọng | Kết quả |
|---|---|---|---|---|
| UI-19 | Dashboard (QL) | Mở trang chủ | Thẻ hợp đồng, hóa đơn chưa thu, công nợ, sửa chữa hiển thị đúng | ✅ |
| UI-20 | Dashboard (QL) | Bấm “Xuất Excel” | Tải file `.xlsx` 6 sheet, có định dạng tiền | ✅ |
| UI-21 | Hợp đồng (QL) | Mở chi tiết hợp đồng | Hiện hóa đơn của hợp đồng + lịch sử sự kiện | ✅ |
| UI-22 | Hợp đồng (QL) | Gia hạn hợp đồng | Ngày kết thúc mới, có sự kiện “Gia hạn” | ✅ |
| UI-23 | Hợp đồng (QL) | Trả phòng khi còn nợ | Báo lỗi, cho phép xác nhận cưỡng bức | ✅ |
| UI-24 | Hóa đơn (QL) | Chốt kỳ tháng hiện tại | Tạo hóa đơn cho hợp đồng chưa có, bỏ qua kỳ đã có | ✅ |
| UI-25 | Hóa đơn (QL) | Thu tiền một hóa đơn | Badge đổi “Đã thanh toán”, tổng đã thu tăng | ✅ |
| UI-26 | Nhượng chỗ (QL) | Duyệt yêu cầu hợp lệ | Yêu cầu “Đã duyệt”, giường chuyển cho người nhận | ✅ |
| UI-27 | Nhượng chỗ (QL) | Từ chối kèm lý do | Trạng thái “Từ chối”, hiện lý do | ✅ |
| UI-28 | Thông báo (QL) | Đăng thông báo cho sinh viên | SV đăng nhập thấy thông báo | ✅ |
| UI-29 | Sửa chữa (SV) | Gửi yêu cầu | Yêu cầu “Chờ xử lý” | ✅ |
| UI-30 | Sửa chữa (QL) | Cập nhật “Hoàn thành” + phản hồi | SV thấy trạng thái và phản hồi | ✅ |
| UI-31 | Hóa đơn (SV) | Mở trang hóa đơn | Chỉ thấy hóa đơn của mình, không có nút thu tiền | ✅ |
| UI-32 | Hợp đồng (SV) | Mở trang hợp đồng | Chỉ thấy hợp đồng của mình, chỉ nút “Chi tiết” | ✅ |
| UI-33 | Bảng dữ liệu | Thu nhỏ cửa sổ ~790px | Không cắt nút thao tác, bảng cuộn ngang khi cần | ✅ |

## 8. Kiểm thử luồng demo end-to-end

### 8.1. Sprint 1

| Bước | Thao tác | Kỳ vọng | Kết quả |
|---|---|---|---|
| 1 | Đăng nhập `quanly` | Vào Dashboard quản lý, thấy 2 đơn chờ | ✅ |
| 2 | Mở Tòa nhà → thêm tòa “D” | Tòa mới xuất hiện trong bảng | ✅ |
| 3 | Mở Phòng → thêm phòng D101 (4 giường) | Phòng hiện 4 giường trống | ✅ |
| 4 | Mở Sinh viên → thêm SV007 | Hồ sơ mới trong danh sách | ✅ |
| 5 | Đăng xuất, đăng nhập `sv04` | Thấy menu sinh viên | ✅ |
| 6 | Phòng trống → chọn phòng → gửi đơn | Đơn “Chờ duyệt” | ✅ |
| 7 | Đăng xuất, đăng nhập `quanly` → Đơn đăng ký | Thấy đơn của SV004 | ✅ |
| 8 | Duyệt đơn, chọn phòng + giường | Đơn “Đã duyệt”, giường chuyển “Đang ở” | ✅ |
| 9 | Đăng nhập lại `sv04` | Dashboard hiện phòng/giường vừa xếp | ✅ |
| 10 | Thử duyệt đơn khác vào cùng giường | Hệ thống báo lỗi, không xếp trùng | ✅ |

### 8.2. Sprint 2

| Bước | Thao tác | Kỳ vọng | Kết quả |
|---|---|---|---|
| 1 | Đăng nhập `quanly` → Hợp đồng | Thấy 4 hợp đồng, công nợ đúng | ✅ |
| 2 | Mở chi tiết HD-2026-0004 | Có 2 hóa đơn + lịch sử tạo hợp đồng | ✅ |
| 3 | Gia hạn HD-2026-0004 | Ngày kết thúc mới, lịch sử thêm sự kiện | ✅ |
| 4 | Mở Hóa đơn → Chốt kỳ tháng hiện tại | Tạo hóa đơn mới, bỏ qua hợp đồng đã có | ✅ |
| 5 | Thu tiền một hóa đơn | Trạng thái “Đã thanh toán” | ✅ |
| 6 | Mở Nhượng chỗ → duyệt yêu cầu SV001 → SV005 | Hợp đồng SV001 kết thúc, SV005 nhận A101/G1 | ✅ |
| 7 | Đăng nhập `sv05` → Hợp đồng | Thấy hợp đồng mới tại A101 · G1 | ✅ |
| 8 | Đăng nhập `sv01` → Nhượng chỗ | Không còn giường, thấy yêu cầu đã duyệt | ✅ |
| 9 | Đăng nhập `quanly` → Sửa chữa | Cập nhật yêu cầu “Điều hòa không mát” → Hoàn thành | ✅ |
| 10 | Dashboard → Xuất Excel | File `.xlsx` mở được, 6 sheet đủ dữ liệu | ✅ |

## 9. Bug log

### 9.1. Sprint 1

| Mã | Mô tả | Mức độ | Cách xử lý | Trạng thái |
|---|---|---|---|---|
| BUG-001 | `node --test test/` báo không tìm thấy module trên Node 24 | Major | Đổi script test sang `node --test` (tự tìm file test) | ✅ Đã sửa |
| BUG-002 | Seed dùng chuỗi `datetime('now', '-6 days')` làm giá trị cột thay vì biểu thức SQL | Major | Thêm hàm `daysAgo()` tính chuỗi thời gian trong JS | ✅ Đã sửa |
| BUG-003 | Import `formatMoney` không dùng trong Dashboard gây cảnh báo lint | Minor | Xóa import thừa | ✅ Đã sửa |

### 9.2. Sprint 2

| Mã | Mô tả | Mức độ | Cách xử lý | Trạng thái |
|---|---|---|---|---|
| BUG-004 | Nút thao tác bảng Hợp đồng bị cắt ở màn hình ~936px | Major | Thêm `table-wrap tight`, xếp nút dọc (`action-group stacked`), thu gọn cột | ✅ Đã sửa |
| BUG-005 | Bảng Hóa đơn có 9 cột gây tràn ngang | Minor | Gộp chi tiết phí vào một cột, giảm padding bảng | ✅ Đã sửa |
| BUG-006 | Số lượng bản ghi hiện “0” trong lúc đang tải | Minor | Chỉ hiển thị pill đếm khi `loading = false` | ✅ Đã sửa |
| BUG-007 | Mã hợp đồng dài bị xuống dòng giữa chừng | Minor | Thêm `white-space: nowrap` cho class `.mono` | ✅ Đã sửa |
| BUG-008 | Excel xuất thiếu sheet Sửa chữa so với kế hoạch | Major | Bổ sung sheet “Sửa chữa”, kiểm tra lại content-type | ✅ Đã sửa |

## 10. Tiêu chí thoát (Exit criteria)

- [x] 100% test tích hợp pass (12/12).
- [x] Không còn bug Critical/Major mở.
- [x] Checklist giao diện 33/33 pass.
- [x] Luồng demo Sprint 1 và Sprint 2 chạy trọn vẹn.
- [x] `npm run build` thành công, không lỗi biên dịch.
- [x] Tài liệu kiểm thử được cập nhật cùng kết quả thực tế.

## 11. Rủi ro kiểm thử & biện pháp

| Rủi ro | Biện pháp |
|---|---|
| Dữ liệu demo bị thay đổi sau nhiều lần thử | Chạy `npm run seed` để tạo lại dữ liệu trước demo |
| Test ảnh hưởng DB thật | Dùng `DB_PATH` trỏ file tạm, xóa sau khi chạy |
| Môi trường thành viên khác phiên bản Node | Yêu cầu Node >= 22.5 (có `node:sqlite`); ghi trong README |
| Đơn giá điện/nước khác giữa các máy | Test tính theo đơn giá truyền vào, không phụ thuộc env |
| Demo lỗi mạng/localhost | Chuẩn bị sẵn video quay luồng demo dự phòng |

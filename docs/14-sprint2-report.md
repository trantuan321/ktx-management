# Báo cáo Sprint 2

| Thông tin | Nội dung |
|---|---|
| Dự án | Hệ thống Quản lý Ký túc xá (QLKTX) – Nhóm 10 |
| Sprint | Sprint 2 – Hợp đồng, phí & hoàn thiện nghiệp vụ |
| Thời gian | 10/11/2026 – 23/11/2026 (14 ngày) |
| Sprint Goal | Demo được vòng đời nội trú: hợp đồng → hóa đơn → nhượng chỗ → thông báo/sửa chữa → báo cáo |
| Người báo cáo | Phạm Mạnh Hùng (PM) |
| Buổi review | 24/11/2026 |
| Kết quả | **Hoàn thành 7/7 hạng mục · 31/31 story point** |

## 1. Tóm tắt điều hành

Sprint 2 hoàn thành toàn bộ 7 hạng mục theo kế hoạch. Nhóm đã chốt bộ quy tắc nhượng chỗ và thiết kế
module nhượng chỗ (máy trạng thái + ERD bổ sung); xây dựng vòng đời hợp đồng nội trú (tạo tự động khi
duyệt đơn, gia hạn, chuyển phòng, trả phòng, lưu lịch sử); tính phí và hóa đơn theo kỳ cho tiền phòng –
điện – nước; thêm bảng thông báo và yêu cầu sửa chữa; nâng cấp dashboard với chỉ số mới và xuất Excel
6 sheet. Bộ kiểm thử tích hợp tăng từ 6 lên **12/12 pass**, giao diện build thành công.

## 2. Kết quả theo từng hạng mục

| WBS | Hạng mục | SP | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 2.1 | Chốt quy tắc nghiệp vụ nhượng chỗ | 2 | ✅ Done | `docs/11-quy-tac-nhuong-cho.md` (15 quy tắc, 12 điều kiện kiểm tra, 7 câu hỏi mở) |
| 2.2 | Thiết kế chi tiết module nhượng chỗ | 3 | ✅ Done | `docs/12-thiet-ke-nhuong-cho.md`, bảng `bed_transfers`, `contract_events` |
| 2.3 | Hợp đồng nội trú: gia hạn, trả phòng, chuyển phòng | 5 | ✅ Done | Test 7, `contracts.js`, `Contracts.jsx` |
| 2.4 | Tính phí & hóa đơn (phòng, điện, nước) | 8 | ✅ Done | Test 8, `finance.js`, `invoices.js`, `Invoices.jsx` |
| 2.5 | Thông báo & yêu cầu sửa chữa | 5 | ✅ Done | Test 9–10, `notifications.js`, `maintenance.js`, 2 trang UI |
| 2.6 | Dashboard thống kê & xuất Excel | 5 | ✅ Done | Test 12, `stats.js`, `reports.js`, `Dashboard.jsx` (6 sheet Excel) |
| 2.7 | Kiểm thử, sửa lỗi Sprint 2 | 3 | ✅ Done | `server/test/integration.test.js`, 12/12 pass |
| | **Tổng** | **31** | **100%** | |

## 3. Chỉ số Sprint

| Chỉ số | Kế hoạch | Thực tế |
|---|---|---|
| Story point hoàn thành | 31 | 31 (100%) |
| Hạng mục hoàn thành | 7 | 7 (100%) |
| Test tích hợp | ≥ 12 | 12/12 pass |
| Bug Critical/Major mở | 0 | 0 |
| Trang giao diện mới | 5 | 5 (Hợp đồng, Hóa đơn, Nhượng chỗ, Thông báo, Sửa chữa) |
| Bảng CSDL mới | 4 | 4 (`contracts`, `contract_events`, `invoices`, `bed_transfers`) + mở rộng 2 bảng |
| Sheet Excel | 4 | 6 (Tổng quan, Hợp đồng, Hóa đơn, Sinh viên nội trú, Công nợ, Sửa chữa) |
| Build frontend | Thành công | Thành công (298,51 kB JS, 17,43 kB CSS) |

## 4. Chức năng đã hoàn thành

### 4.1. Nhượng chỗ

- Chốt 15 quy tắc nghiệp vụ và 12 điều kiện kiểm tra khi tạo/duyệt yêu cầu.
- Máy trạng thái `pending → approved / rejected / cancelled`.
- Duyệt trong transaction: kết thúc hợp đồng cũ, giải phóng giường, tạo hợp đồng mới, ghi 2 sự kiện lịch sử.
- Kiểm tra lại toàn bộ điều kiện tại thời điểm duyệt.

### 4.2. Hợp đồng nội trú

- Tự động tạo hợp đồng khi đơn đăng ký được duyệt.
- Gia hạn hợp đồng, chuyển phòng/giường, trả phòng (chặn khi còn nợ, hỗ trợ `force`).
- Lịch sử hợp đồng (`contract_events`) hiển thị trong modal chi tiết.
- Bộ lọc trạng thái, tìm kiếm, lọc "sắp hết hạn 30 ngày".

### 4.3. Tính phí & hóa đơn

- Công thức tiền phòng + điện + nước, làm tròn 2 chữ số.
- Chốt kỳ hàng loạt cho mọi hợp đồng hiệu lực, bỏ qua hợp đồng đã có hóa đơn kỳ đó.
- Lưu đơn giá điện/nước tại thời điểm tạo hóa đơn.
- Ghi nhận thanh toán, thống kê công nợ theo hợp đồng và toàn hệ thống.

### 4.4. Thông báo & sửa chữa

- Thông báo có đối tượng (`all`, `student`, `manager`), ghim thông báo quan trọng.
- Sinh viên gửi yêu cầu sửa chữa; quản lý cập nhật trạng thái và phản hồi.

### 4.5. Dashboard & Excel

- Thẻ thống kê: tỷ lệ lấp đầy, hợp đồng hiệu lực, hóa đơn chưa thu, công nợ, sửa chữa chờ xử lý.
- Bảng gần đây: đơn đăng ký, hợp đồng, hóa đơn, sửa chữa.
- Xuất Excel 6 sheet với định dạng tiền tệ.

## 5. Những gì đã hoạt động tốt

1. **Chốt quy tắc trước khi code.** Tài liệu `11` giúp backend và frontend thống nhất điều kiện, giảm sửa đi sửa lại.
2. **Thiết kế máy trạng thái rõ ràng.** Mọi thao tác chỉ hợp lệ trên bản ghi `pending`, tránh dữ liệu rác.
3. **Tái sử dụng `createContract`/`logContractEvent`.** Luồng duyệt đơn, nhượng chỗ và tạo tay dùng chung một hàm.
4. **Lưu đơn giá trên hóa đơn.** Đổi giá không làm sai lệch hóa đơn cũ.
5. **Transaction cho nghiệp vụ nhiều bước.** Duyệt nhượng chỗ và chốt kỳ hóa đơn chạy trong `BEGIN IMMEDIATE`.
6. **Kiểm thử tăng gấp đôi.** 12 test bao phủ cả 4 nhóm chức năng mới, chạy khoảng 8 giây.

## 6. Khó khăn & cách xử lý

| Khó khăn | Ảnh hưởng | Cách xử lý |
|---|---|---|
| Quy tắc nhượng chỗ chưa được KTX xác nhận | Nguy cơ làm sai nghiệp vụ | Ghi rõ giả định trong `docs/11`, thiết kế dễ đổi (cấu hình phí, kiểm tra tách hàm) |
| Đơn giá điện/nước chưa chốt | Không biết dùng số nào | Đưa vào biến môi trường, mặc định 3.500 / 15.000, lưu vào hóa đơn |
| Bảng rộng bị tràn trên màn hình nhỏ | Nút thao tác bị cắt | Thêm class `table-wrap tight`, xếp nút dọc cho bảng nhiều thao tác |
| ExcelJS thêm 174 gói phụ thuộc | Tăng dung lượng cài đặt | Chấp nhận cho đồ án; ghi chú 2 cảnh báo mức moderate |
| Số liệu dashboard phải khớp nhiều bảng | Dễ lệch | Tập trung truy vấn trong `stats.js`, dùng chung với `reports.js` |

## 7. Bài học kinh nghiệm

1. **Viết tài liệu quy tắc trước** giúp phát hiện mâu thuẫn (ví dụ: chặn nợ khi nhượng nhưng không chặn khi chuyển phòng).
2. **Lưu bối cảnh tại thời điểm phát sinh** (đơn giá, phí nhượng) là cách an toàn để thay đổi cấu hình về sau.
3. **Kiểm tra lại trong transaction** quan trọng hơn kiểm tra lúc tạo yêu cầu.
4. **Đặt tên class CSS dùng chung** (`tight`, `stacked`) giúp sửa một chỗ, đẹp nhiều bảng.
5. **Test theo luồng nghiệp vụ** (tạo → duyệt → kiểm tra dữ liệu) phát hiện lỗi nhanh hơn test từng API rời.

## 8. Rủi ro còn lại

| Rủi ro | Mức độ | Biện pháp |
|---|---|---|
| Quy tắc nhượng chỗ có thể thay đổi sau khi KTX xác nhận | Trung bình | Cấu hình phí qua env; tách hàm `assertEligible` dễ sửa |
| Đơn giá điện/nước thực tế khác giả định | Trung bình | Chỉ cần đổi biến môi trường, không sửa code |
| Chưa có phân quyền chi tiết theo tòa nhà | Thấp | Ghi nhận cho Sprint 4 |
| Chưa có audit log đầy đủ | Thấp | Đã có `contract_events`; mở rộng cho các bảng khác ở Sprint 4 |
| File Excel lớn khi dữ liệu thật tăng | Thấp | Theo dõi; có thể chuyển sang streaming nếu cần |

## 9. Kế hoạch Sprint 3 (24/11 – 07/12/2026)

| Hạng mục | Story point | Phụ trách |
|---|---|---|
| Đăng tin nhượng chỗ & gửi yêu cầu nhận chỗ | TBD | Backend + UI |
| Quản lý duyệt, tự động cập nhật hợp đồng/giường, lưu lịch sử | TBD | Backend |
| Kiểm soát nghiệp vụ & thông báo cho hai bên | TBD | Backend + UI |
| Kiểm thử, báo cáo Sprint 3 | TBD | Kiểm thử |
| **Tổng** | **TBD** | |

> Sprint 3 sẽ ước lượng chi tiết sau khi khách hàng xác nhận các câu hỏi mở trong `docs/11` và `docs/13`.

## 10. Phân công & đóng góp

| Thành viên | Vai trò | Đóng góp chính trong Sprint 2 |
|---|---|---|
| Phạm Mạnh Hùng | Project Manager / Kiểm thử | Điều phối, chốt quy tắc, test plan, báo cáo, slide |
| Hà Văn Hùng | BA | Quy tắc nhượng chỗ, câu hỏi mở với KTX, rà soát tài liệu |
| Phan Phạm Tuấn Anh | Kiến trúc & CSDL | Thiết kế module nhượng chỗ, ERD bổ sung, schema Sprint 2 |
| Ngô Đức Thắng | UI/UX | Thiết kế 5 trang mới, bảng dữ liệu, badge trạng thái |
| Lê Vĩnh Quốc | Fullstack | Dashboard, xuất Excel, trang Hóa đơn |
| Nguyễn Trọng Đăng | Backend | Hợp đồng, lịch sử hợp đồng, tính phí |
| Đặng Minh Cường | Backend | Thông báo, yêu cầu sửa chữa |
| Trần Xuân Trọng | Backend | Nhượng chỗ, kiểm tra điều kiện, transaction duyệt |

## 11. Kết luận

Sprint 2 đạt 100% mục tiêu. Hệ thống đã khép kín vòng đời nội trú từ đăng ký → hợp đồng → hóa đơn →
nhượng chỗ/trả phòng, kèm kênh thông báo và báo cáo Excel. Các quy tắc nghiệp vụ còn phụ thuộc xác nhận
của KTX đã được tài liệu hóa và thiết kế để dễ thay đổi. Nhóm sẵn sàng cho Sprint 3 với trọng tâm là
hoàn thiện luồng đăng tin nhượng chỗ và thông báo hai chiều.

**Tài liệu tham chiếu**

- [Quy tắc nhượng chỗ](11-quy-tac-nhuong-cho.md)
- [Thiết kế module nhượng chỗ](12-thiet-ke-nhuong-cho.md)
- [Quy tắc tính phí & hóa đơn](13-quy-tac-tinh-phi.md)
- [ERD](05-erd.md) · [Kiến trúc & API](06-kien-truc.md)
- [Kế hoạch kiểm thử](08-test-plan.md)
- [Slide báo cáo Sprint 2 (HTML)](slides/sprint2.html) · [bản PPTX theo template HUST](slides/Sprint%202%20Review%20-%20He%20thong%20Quan%20ly%20Ky%20tuc%20xa.pptx)

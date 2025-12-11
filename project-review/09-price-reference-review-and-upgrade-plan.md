# Đánh giá & Kế hoạch Nâng cấp Chức năng Tham khảo giá (PriceReference)

> **Tài liệu này** tổng hợp hiện trạng chức năng **Tham khảo giá** (`/tham-khao-gia`) trong hệ thống Bất Động Sản 3MAN, chỉ rõ những gì đã làm được, các điểm yếu cần khắc phục và lộ trình nâng cấp.

---

## 1. Vị trí mã nguồn hiện tại
- **Component chính:** `real-estate-frontend/src/features/properties/PriceReference.js` (876 dòng)
- **Wrapper tương thích:** `real-estate-frontend/src/components/PriceReference.js`
- **Dịch vụ sử dụng:** `locationService.getProvinces()` / `getDistricts()`, `API_URL/property-types`, `API_URL/properties?limit=1000`
- **Backend:** Hiện chưa có endpoint thống kê giá chuyên biệt (mọi phép tính trung bình, lọc theo tháng/năm đều xử lý ở phía Client).

---

## 2. Chức năng hiện đang có & làm được những gì?

### 2.1. Bộ lọc tra cứu
- Chọn **Tỉnh / Thành phố** (`selectedProvince`), **Quận / Huyện** (`searchParams.district`) và **Loại bất động sản** (`searchParams.propertyType`).
- Hỗ trợ chuẩn hóa chuỗi tiếng Việt không dấu (`normalizeString`) để so khớp địa danh và loại BĐS.

### 2.2. Thống kê giá theo mốc thời gian
- Hàm `getPriceForTimeRange(properties, monthsAgo)` tính giá trung bình (đơn vị triệu VNĐ) dựa trên trường `NgayTao` và các trường giá (`Gia`, `GiaBan`, `Tien`, `price`, `MucGia`).
- Hiển thị các chỉ số:
  - **Giá trung bình hiện tại** (`currentPrice`)
  - **So sánh tháng trước** (`priceLastMonth`) & **năm trước** (`priceLastYear`) kèm biểu tượng tăng/giảm (`FaArrowUp`, `FaArrowDown`).
  - **Khoảng giá thấp nhất / cao nhất** (`minPrice`, `maxPrice`).
- Hiển thị **dữ liệu theo khu vực** (`regionalData`).

---

## 3. Các hạn chế & vấn đề cần khắc phục

| Hạng mục | Vấn đề hiện tại | Ảnh hưởng |
| :--- | :--- | :--- |
| **Đơn vị tính giá** | Đang tính trung bình trên **tổng giá trị BĐS** (`Gia / 1.000.000`) thay vì **đơn giá theo m²** (`Gia / DienTich`). | Sai lệch lớn khi so sánh căn hộ 50m² với nhà phố 200m² hoặc đất nền 1000m². |
| **Hiệu năng & Tải dữ liệu** | Gọi `GET /properties?limit=1000` lấy toàn bộ dữ liệu thô về trình duyệt rồi mới lọc/tính toán. | Chậm khi dữ liệu lớn, tốn băng thông, dễ sai số nếu tổng số tin vượt quá 1.000. |
| **Trộn lẫn Mua bán & Cho thuê** | Chưa tách biệt rõ thống kê giá **Bán** (tỷ/triệu/m²) và giá **Cho thuê** (triệu/tháng). | Làm méo giá trung bình nếu cùng khu vực có cả tin bán và tin thuê. |
| **Trực quan hóa dữ liệu** | Thiếu biểu đồ xu hướng biến động giá theo 6–12 tháng hoặc so sánh giữa các quận/huyện. | Người dùng khó nhìn ra xu hướng tăng/giảm trực quan. |
| **Công cụ định giá nhanh** | Chưa có form nhập thông số (diện tích, mặt tiền, loại BĐS, khu vực) để **ước tính giá tham khảo**. | Chỉ xem được số liệu tĩnh, chưa hỗ trợ người mua/bán tự định giá tài sản. |
| **Chuẩn SEO & Accessibility** | Chưa tối ưu cấu trúc HTML ngữ nghĩa (`<main>`, `<section>`, `<article>`, `aria-label`) và dữ liệu có cấu trúc. | Hạn chế khả năng lập chỉ mục và hiển thị trên công cụ tìm kiếm. |

---

## 4. Kế hoạch sửa đổi, khắc phục & nâng cấp

### Giai đoạn 1: Khắc phục cốt lõi (Ưu tiên cao)
1. **Chuyển sang tính Đơn giá / m² (triệu/m²):**
   - Chuẩn hóa công thức `donGia = Gia / DienTich` (loại bỏ các tin thiếu diện tích hoặc giá bất thường/ngoại lai).
2. **Tách biệt 2 tab: `Giá Mua bán` và `Giá Cho thuê`:**
   - Mua bán hiển thị **triệu/m²**; Cho thuê hiển thị **triệu/tháng** (hoặc nghìn/m²/tháng).
3. **Bổ sung API thống kê ở Backend (hoặc tối ưu query):**
   - Tạo endpoint chuyên biệt (ví dụ `GET /api/properties/price-stats?province=&district=&type=&purpose=`) dùng SQL/Aggregation để trả về min, max, avg/m², số lượng tin mẫu và chuỗi 12 tháng, thay vì tải 1.000 bản ghi về client.

### Giai đoạn 2: Nâng cấp trải nghiệm & tính năng
4. **Biểu đồ xu hướng giá (Price Trend Chart):**
   - Thêm biểu đồ đường/cột hiển thị biến động giá 6–12 tháng gần nhất và bảng xếp hạng giá theo Quận/Huyện.
5. **Công cụ Ước tính giá BĐS nhanh (Quick Estimator):**
   - Cho phép người dùng nhập *Khu vực + Loại BĐS + Diện tích (m²)* ➔ Trả về khoảng giá ước tính dựa trên đơn giá trung bình khu vực.
6. **Liên kết chéo với Bản đồ GIS:**
   - Nút *"Xem trên bản đồ"* mở `/ban-do` lọc sẵn khu vực đó để người dùng xem trực tiếp các ghim giá thực tế.

### Giai đoạn 3: Chuẩn hóa SEO & Giao diện
7. **Chuẩn hóa Semantic HTML & SEO:**
   - Dùng `<main>`, `<section>`, `<h1>`–`<h2>`, `aria-label` cho bộ lọc và bảng thống kê, đồng bộ font **Roboto**.

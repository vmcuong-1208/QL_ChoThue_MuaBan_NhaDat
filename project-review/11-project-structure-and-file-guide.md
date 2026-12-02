# Cấu trúc Project & Giải thích Chi tiết Từng Folder / File

> Tài liệu này liệt kê **cấu trúc thư mục đầy đủ** của dự án **Bất Động Sản 3MAN** (`real-estate-backend` và `real-estate-frontend`), giải thích **từng folder chứa gì, từng file làm nhiệm vụ gì và code bên trong chạy như thế nào** để bạn trả lời Mentor.

---

## 1. Cấu trúc tổng quan dự án (`DACS-BDSTC/`)
```text
DACS-BDSTC/
├── real-estate-backend/     # Server Node.js + Express + MySQL + Socket.IO (cổng 5000)
├── real-estate-frontend/    # Giao diện React + TailwindCSS + Leaflet GIS (cổng 3000)
└── project-review/          # Tài liệu đánh giá, kiến trúc và hướng dẫn bảo vệ
```

---

## 2. Chi tiết Backend (`real-estate-backend/`)

Backend tổ chức theo mô hình **3 lớp (Routes ➔ Controllers ➔ Services)**:

| Folder / File | Vai trò & Giải thích cách code chạy |
| :--- | :--- |
| **`server.js`** | File khởi chạy chính: tạo Express server, bật CORS, cấu hình `express.json()`, gắn Socket.IO realtime, phục vụ ảnh tĩnh `/uploads` (có fallback SVG 200 OK nếu file cũ không còn trên đĩa) và chạy cron 10 phút/lần nhắc gia hạn tin nổi bật. |
| **`config/db.js`** | Tạo MySQL Connection Pool (`mysql2`) đọc thông tin `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` từ `.env` để tái sử dụng kết nối DB nhanh và ổn định. |
| **`middleware/authenticateToken.js`** | Kiểm tra JWT token từ header `Authorization: Bearer <token>`. Nếu hợp lệ thì giải mã gán `req.user` rồi gọi `next()`; nếu sai/hết hạn thì trả `401/403`. |
| **`routes/`** | Định nghĩa URL endpoint và gắn middleware/multer/controller tương ứng:<br>• `properties.js`: `/api/properties` (lấy danh sách, `/search`, `/price-stats`, `/user`, `/:id`, thêm/sửa/xóa).<br>• `auth.js`: Đăng nhập, đăng ký, Google OAuth.<br>• `momo-payment.js`, `sepay.js`, `featuredPosts.js`: Thanh toán MoMo/VietQR & nâng cấp tin VIP.<br>• `admin.js`, `brokerVerification.js`, `propertyReports.js`, `contactRequests.js`, `notifications.js`, `messages.js`, `locations.js`, `property-types.js`. |
| **`controllers/`** | Nhận `req` (lấy `req.query`, `req.params`, `req.body`, `req.user`), gọi hàm bên `services/`, rồi trả `res.json(...)` hoặc `res.status(500)` nếu có lỗi. |
| **`services/`** | Nơi viết câu lệnh SQL (`db.promise().query(...)`) và xử lý logic nghiệp vụ:<br>• `propertyService.js`: `getAllProperties` (sắp xếp `Featured = 1` còn hạn lên đầu rồi tới `NgayTao DESC`), `getPriceStats` (chạy 3 câu SQL song song `Promise.all` tính `AVG/MIN/MAX` triệu/m² cho Bán và triệu/tháng cho Thuê), `createProperty`, `updateProperty`, `deleteProperty`.<br>• Các service khác: `propertyReportService.js`, `propertyTypeService.js`, v.v. |
| **`uploads/`** | Lưu file ảnh/tài liệu người dùng upload (`properties/`, `documents/`, `videos/`). |

---

## 3. Chi tiết Frontend (`real-estate-frontend/`)

### 3.1. Thư mục `public/`
- `data/sorted.json` & `data/gis/`: Dữ liệu ranh giới hành chính **63 tỉnh, 696 huyện, 10.047 xã** khắp Việt Nam.
- `quyhoach/Tien_Giang/`: Dữ liệu ảnh lớp phủ bản đồ quy hoạch 10 khu vực của tỉnh Tiền Giang.

### 3.2. Thư mục `src/`

| Folder / File | Vai trò & Giải thích cách code chạy |
| :--- | :--- |
| **`App.js`** | Khai báo `BrowserRouter` và toàn bộ `<Routes>` điều hướng (`/`, `/ban-do`, `/tham-khao-gia`, `/bat-dong-san/:id`, `/dang-tin`, `/quan-ly-khach-hang`, `/admin`, v.v.). |
| **`index.css`** | Import TailwindCSS, Leaflet CSS, đồng bộ font **Roboto**, style cho ghim giá BĐS (`.price-badge-pin`), thước đo (`.measure-vertex-pin`) và thanh trượt độ mờ (`.swipe-opacity-slider`). |
| **`services/`** | `api.js` (cấu hình `API_URL`, `SERVER_URL` từ `.env`) và `locationService.js` (lấy danh sách Tỉnh/Huyện/Xã). |
| **`context/`** | Quản lý state toàn cục (User đăng nhập `AuthContext`, kết nối Socket.IO thông báo realtime). |
| **`hooks/`** | • `useGISLogic.js`: Tải song song `Promise.all` 63 file JSON tỉnh + lưu cache RAM (`cachedAllGISData`) để tìm ranh giới theo tọa độ `0ms`; gán màu phân cấp Tỉnh/Huyện/Xã.<br>• `usePropertyLogic.js`: Tải và lọc danh sách BĐS hiển thị lên bản đồ. |
| **`utils/`** | • `nominatimService.js`: Gọi OpenStreetMap Nominatim API (`searchPlaces`, `getPlaceByCoordinates`) để gợi ý địa chỉ và dịch tọa độ.<br>• `osmRoutingService.js`: Gọi `routing.openstreetmap.de` tách 3 engine (`routed-car`, `routed-bike`, `routed-foot`) + fallback `router.project-osrm.org`.<br>• `textNormalizer.js`, `gisUtils.js`, `pointInPolygon.js`, `planningDataLoader.js`. |

### 3.3. Chi tiết các module trong `src/features/`

1. **`features/map-gis/` (Bản đồ GIS):**
   - `GoogleMapComponent.js`: Khởi tạo bản đồ Leaflet (`L.map`, `L.tileLayer` với `updateWhenZooming: false, keepBuffer: 4`), tách vòng `MultiPolygon` (`normalizeMultiPolygon`), vẽ ghim giá BĐS, ghim đỏ tìm kiếm, tuyến đường A/B.
   - `google-map/MapControls.js`: Thanh công cụ 1 hàng dọc gọn gàng sát mép trái (`Loại bản đồ` + `Công cụ & Lớp`) chuẩn HTML ngữ nghĩa (`<aside>`, `<nav>`).
   - `google-map/AdminBoundariesPanel.js`: Bảng *Ranh giới hành chính* ở góc phải điều chỉnh độ mờ từng lớp Tỉnh/Huyện/Xã.
   - `PlanningSwipeSlider.js`: Thanh trượt so sánh quy hoạch dùng `clipPath` trên GPU + `requestAnimationFrame` mượt 60-120fps.
   - `PlanningLegendPanel.js`: Bảng chú giải ký hiệu loại đất theo Thông tư 27/2018.
   - `DirectionsPanel.js`: Bảng Tìm đường (điểm đi/đến, GPS, chọn trên bản đồ, 3 phương tiện).
   - `MeasurementPanel.js` & `measurementUtils.js`: Thước đo khoảng cách & diện tích đa giác trên bản đồ.
   - `priceMarkerUtils.js`: Tạo HTML ghim giá BĐS phong cách Airbnb.

2. **`features/properties/` (Tin đăng & Tham khảo giá & CRM):**
   - `PostForm.js`: Form đăng/sửa tin (validate dữ liệu, gợi ý địa chỉ ngắn gọn không lặp Tỉnh/Huyện/Xã, tự điền GPS, upload ảnh/video).
   - `PropertyDetail.js`: Trang chi tiết tin đăng (khử trùng lặp địa chỉ `getFullAddress()`, cập nhật `document.title` & `meta description` động cho SEO).
   - `PriceReference.js`: Trang Tham khảo giá (2 tab Mua bán triệu/m² & Cho thuê triệu/tháng, gọi `/api/properties/price-stats`, ước tính giá nhanh, biểu đồ 12 tháng, xếp hạng Quận/Huyện).
   - `Post.js`: Trang quản lý tin đăng của môi giới (thống kê tổng lượt xem `SoLuotXem`, hiển thị song song badge *Tin nổi bật* + *Xác thực*).
   - `SearchPanel.js`: Hộp tìm kiếm địa chỉ chi tiết + ranh giới + lịch sử tìm kiếm `localStorage`.
   - `ContactRequestManager.js`: Quản lý khách hàng quan tâm (`/quan-ly-khach-hang`) với 7 thẻ lọc trạng thái đơn sắc.

3. **`features/admin/` (Quản trị Admin):**
   - `PropertyModerationManager.js`: Duyệt/từ chối/gỡ vi phạm tin đăng, phân biệt *"Xem & Duyệt"* vs *"Xem chi tiết"*, hiển thị trạng thái thanh toán gói Nổi bật trong modal.
   - `FeaturedPostManager.js`, `AdminPanel.js`, `AdminBoundary.js`.

4. **`features/common/` (Dùng chung):**
   - `Home.js`: Trang chủ hiển thị danh sách tin nổi bật và tin mới.
   - `NotificationBell.js`: Chuông thông báo realtime + nút *"Xem tất cả"* mở Modal lọc *Tất cả / Chưa đọc*.

5. **`features/auth/`, `features/payment/`, `features/chat/`, `features/reports/`, `features/reviews/`:**
   - Xử lý đăng nhập/đăng ký, thanh toán MoMo/VietQR SePay, chat, báo cáo vi phạm và đánh giá môi giới.

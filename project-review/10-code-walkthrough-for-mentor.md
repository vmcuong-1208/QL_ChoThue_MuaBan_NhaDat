# Giải thích Chi tiết Code từng File (Tài liệu Bảo vệ / Trả lời Mentor)

> Tài liệu này giải thích **từng file chạy như thế nào, tại sao viết như vậy và luồng dữ liệu đi qua các hàm** để bạn tự tin trả lời khi Mentor hỏi sát vào code.

---

## 1. Luồng chạy tổng thể (Full-Stack Flow)
1. **Frontend (React - cổng 3000)** gửi HTTP Request (qua `fetch` / `axios`) tới **Domain API** (`REACT_APP_API_URL`, ví dụ `http://localhost:5000/api`).
2. **Backend (Node.js + Express - cổng 5000)** nhận request tại `routes/` ➔ chuyển vào `controllers/` để lấy `req.query` / `req.body` ➔ gọi `services/` thực thi câu lệnh SQL trên **MySQL Pool** (`db.promise().query(...)`) ➔ trả JSON về Frontend.
3. Các tính năng realtime (thông báo, chat) dùng **Socket.IO** kết nối song song giữa Frontend và `server.js`.

---

## 2. Backend (`real-estate-backend/`)

### 2.1. `server.js` — Điểm khởi đầu của Server
- **Khởi tạo:** Tạo Express `app`, cấu hình CORS, `express.json()`, Passport (Google OAuth), và gắn `Socket.IO` lên HTTP server.
- **Phục vụ ảnh tĩnh (`/uploads`):**
  ```js
  app.use("/uploads", express.static(path.join(__dirname, "uploads")));
  app.use("/uploads", (req, res) => { /* Trả về SVG placeholder 200 OK */ });
  ```
  - *Giải thích:* Nếu file ảnh tồn tại trên ổ đĩa thì `express.static` trả về bình thường. Nếu tin cũ trong DB trỏ tới file đã bị xóa, middleware thứ 2 chặn lại và trả về ảnh SVG `"Không có ảnh"` để không bị lỗi `404 Not Found`.
- **Cron Service:** Cứ 10 phút kiểm tra tin nổi bật sắp hết hạn để gửi thông báo nhắc nhở.

### 2.2. `routes/properties.js` ➔ `controllers/propertyController.js` ➔ `services/propertyService.js`
- **Lưu ý thứ tự Route:** Các route tĩnh như `/search`, `/price-stats`, `/user` **bắt buộc đặt trước** `/:id`, nếu đặt sau thì Express sẽ hiểu nhầm chữ `"price-stats"` là một `:id` và báo lỗi 404.
- **Hàm `getAllProperties` (Sắp xếp tin nổi bật trang chủ):**
  ```sql
  ORDER BY (tt.Featured = 1 AND (tt.FeaturedEndDate IS NULL OR tt.FeaturedEndDate >= NOW())) DESC, tt.NgayTao DESC
  ```
  - *Giải thích:* Ưu tiên 1 là các tin có `Featured = 1` và **còn hạn** đẩy lên đầu; Ưu tiên 2 trong cùng nhóm là tin mới đăng nhất (`NgayTao DESC`).
- **Hàm `getPriceStats` (Thống kê Tham khảo giá):**
  - Dùng `db.promise().query(...)` chạy song song 3 câu SQL (`Promise.all`): Tổng quan (`AVG`, `MIN`, `MAX`, `COUNT`), chuỗi 12 tháng (`DATE_FORMAT(NgayTao, '%Y-%m')`), và top 10 khu vực (`GROUP BY MaHuyen`).
  - **Mua bán:** Tính đơn giá `(Gia / DienTich) / 1.000.000` (**triệu/m²**), lọc ngoại lai `BETWEEN 100000 AND 2000000000`.
  - **Cho thuê:** Tính giá thuê `Gia / 1.000.000` (**triệu/tháng**), lọc dựa trên `ThoiHanThue` / `TienDatCoc`.

---

## 3. Frontend — Hệ thống Bản đồ GIS (`src/features/map-gis/`)

### 3.1. `GoogleMapComponent.js` — Bản đồ trung tâm (Leaflet)
- **Khởi tạo bản đồ:** Dùng `L.map(mapCanvasRef.current)` và `L.tileLayer(...)` lấy ảnh nền Google Maps (`mt0..mt3`).
  - Cấu hình `updateWhenZooming: false`, `updateWhenIdle: true`, `keepBuffer: 4` để khi người dùng lăn chuột zoom liên tục, Leaflet chỉ tải ảnh ở mức zoom cuối, giảm giật lag và ô xám.
- **Hàm `normalizeCoordinates` & `normalizeMultiPolygon`:**
  - *Vấn đề:* Dữ liệu ranh giới tỉnh/huyện (như TP.HCM có Cần Giờ, đảo) là mảng đa giác lồng nhau (**MultiPolygon**). Nếu làm phẳng thành 1 mảng duy nhất, Leaflet sẽ nối đường chéo từ đất liền ra đảo.
  - *Cách chạy:* `normalizeMultiPolygon` giữ nguyên từng vòng đa giác (`ring`) độc lập trước khi truyền vào `L.polygon(rings)` nên vẽ chuẩn từng vùng rời.
- **Tìm kiếm & Cắm ghim (`handlePlaceSelect`, `handleSearchCommit`):**
  - Gọi `searchPlaces` ➔ bay tới tọa độ (`setView([lat, lng], 17)`) ➔ cắm ghim đỏ 3D (`clickMarker`) ➔ gọi `handleSelectByCoordinates` để vẽ ranh giới hành chính và tải BĐS lân cận.

### 3.2. `hooks/useGISLogic.js` — Xử lý Ranh giới hành chính toàn quốc
- Dữ liệu `/public/data/sorted.json` chứa **63 tỉnh, 696 huyện, 10.047 xã**.
- **Hàm `loadAllGISData`:**
  - Dùng `Promise.all` tải song song 63 file JSON tỉnh thay vì tải tuần tự từng file.
  - Lưu vào biến cache `cachedAllGISData` trên RAM ➔ Từ lần tìm kiếm/click thứ 2 trở đi trả về **0ms**.
- **Màu sắc phân cấp:** Tỉnh (`#2563EB` xanh dương, viền nét đứt), Huyện (`#059669` xanh ngọc), Xã (`#7C3AED` tím đậm).

### 3.3. `PlanningSwipeSlider.js` — Thanh trượt So sánh Quy hoạch
- **Cắt lớp GPU (`updateClip`):** Tính tọa độ pixel tại vị trí đường chia `percent%`, sau đó gán `pane.style.clipPath = polygon(...)` trực tiếp lên `planningSwipePane` thông qua `requestAnimationFrame` (mượt 60-120fps, không gây re-render React).
- **Thanh độ mờ `Độ rõ QH`:** Khóa cứng chiều rộng input `70px` bằng inline style + CSS để thanh ray không bị Chromium phóng dài đè lên chữ hoặc nút *Thoát*.
- **Nút Thoát:** Gọi `setIsSwipeActive(false)`, `setShowPlanningLayer(false)`, `setInternalPlanningData(null)` để tắt sạch lớp quy hoạch.

### 3.4. `utils/osmRoutingService.js` — Định tuyến Tìm đường 3 phương tiện
- Dùng 3 engine riêng biệt của OpenStreetMap (`routing.openstreetmap.de`):
  - `driving` ➔ `routed-car` (chỉ đi đường lớn, tuân thủ 1 chiều).
  - `cycling` ➔ `routed-bike` (đi được đường hẻm, điều chỉnh tốc độ xe máy ~30 km/h).
  - `walking` ➔ `routed-foot` (đi được hẻm nhỏ, lối đi bộ ~5 km/h).
- Có cơ chế fallback tự động về `router.project-osrm.org` nếu server chính lỗi.

---

## 4. Frontend — Đăng tin, Chi tiết, Tham khảo giá & Quản trị

### 4.1. `PostForm.js` — Form Đăng tin
- **Gợi ý địa chỉ chi tiết (`#field-DiaChi`):** Khi gõ >= 3 ký tự, debounce 350ms gọi `searchPlaces()`. Khi bấm chọn gợi ý, code chỉ trích xuất `house_number + road` (hoặc tên địa điểm ngắn gọn), **không lấy Tỉnh/Huyện/Xã** để tránh trùng lặp với 3 dropdown bên trên, đồng thời tự điền `GPS_Lat / GPS_Lng` nếu đang trống.

### 4.2. `PropertyDetail.js` — Trang Chi tiết tin đăng
- **`getFullAddress()`:** Kiểm tra nếu `DiaChi` cũ đã chứa sẵn tên Phường/Quận/Tỉnh thì bỏ qua không ghép lặp lại.
- **SEO động:** `useEffect` cập nhật `document.title` và `<meta name="description">` theo từng tin đăng.

### 4.3. `PriceReference.js` — Trang Tham khảo giá (`/tham-khao-gia`)
- Có 2 tab tách biệt: **Giá Mua bán (`triệu/m²`)** và **Giá Cho thuê (`triệu/tháng`)**.
- Gọi API `/api/properties/price-stats` để lấy số liệu SQL Aggregation thay vì tải 1.000 tin về trình duyệt.
- Tích hợp **Ước tính giá nhanh** (`diện tích × đơn giá trung bình ± 15%`), biểu đồ cột 12 tháng, xếp hạng Quận/Huyện và nút icon mở `/ban-do` lọc sẵn khu vực.

### 4.4. `PropertyModerationManager.js` & `Post.js` & `NotificationBell.js` & `ContactRequestManager.js`
- **`PropertyModerationManager.js` (Admin):** Tin `PENDING` hiện nút *"Xem & Duyệt"*, tin đã duyệt hiện *"Xem chi tiết"*; trong modal hiển thị rõ trạng thái thanh toán gói Nổi bật (`FeaturedPlan`, `FeaturedEndDate`).
- **`Post.js` (Môi giới):** Gom badge *Tin nổi bật* và *Xác thực* vào chung một hàng `flex` ở `top-3 left-3` để không bị đè mất chữ *Xác thực*.
- **`NotificationBell.js`:** Nút *"Xem tất cả"* mở Modal hiển thị toàn bộ thông báo với bộ lọc *Tất cả / Chưa đọc*.
- **`ContactRequestManager.js`:** Hàng 7 thẻ lọc trạng thái khách hàng quan tâm dùng chung 1 mảng dữ liệu với màu đơn sắc (`bg-slate-900` khi chọn, `bg-white` khi chưa chọn).

---

## 5. Giải thích từng đoạn code trọng điểm (Trả lời sát code khi Mentor hỏi)

### Đoạn 1: Fallback ảnh `/uploads` trong `real-estate-backend/server.js`
```js
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/uploads", (req, res) => {
  res.setHeader("Content-Type", "image/svg+xml");
  res.status(200).send('<svg ...>Không có ảnh</svg>');
});
```
- **Chạy như thế nào:** Express duyệt middleware từ trên xuống dưới. Khi trình duyệt gọi `/uploads/properties/abc.jpg`, `express.static` tìm file trên ổ đĩa; nếu **có file**, nó trả ảnh và kết thúc luôn. Nếu **không có file**, Express đi tiếp xuống middleware thứ 2 ngay bên dưới.
- **Ý nghĩa:** Chặn không cho request ảnh bị thiếu rơi xuống handler `404 Not Found` ở cuối file, trả về ảnh SVG placeholder (`200 OK`) để giao diện không bị vỡ ảnh và terminal backend không bị spam log lỗi 404.

---

### Đoạn 2: Sắp xếp Tin nổi bật trên Trang chủ (`real-estate-backend/services/propertyService.js`)
```sql
ORDER BY (tt.Featured = 1 AND (tt.FeaturedEndDate IS NULL OR tt.FeaturedEndDate >= NOW())) DESC, tt.NgayTao DESC
```
- **Chạy như thế nào:** MySQL tính biểu thức logic `(tt.Featured = 1 AND ...)` cho từng dòng, trả về `1` (Đúng) hoặc `0` (Sai). `DESC` đẩy toàn bộ dòng có kết quả `1` lên trên dòng `0`. Sau đó trong cùng nhóm, `tt.NgayTao DESC` xếp bài mới nhất lên trước.
- **Ý nghĩa:** Đảm bảo chỉ những tin VIP **còn hạn** mới được ưu tiên hiển thị đầu trang; tin VIP hết hạn (`FeaturedEndDate < NOW()`) tự động rớt xuống nhóm tin thường mà không cần sửa tay từng dòng.

---

### Đoạn 3: Thống kê SQL Aggregation trong `getPriceStats` (`propertyService.js`)
```js
const metricExpr = isRent ? "(tt.Gia / 1000000)" : "((tt.Gia / tt.DienTich) / 1000000)";
const [[summaryRows], [monthlyRows], [regionalRows]] = await Promise.all([
  db.promise().query(summarySql, params),
  db.promise().query(monthlySql, params),
  db.promise().query(regionalSql, params),
]);
```
- **Chạy như thế nào:** `db.promise().query(...)` chuyển hàm callback của `mysql2` sang Promise để dùng được `await`. `Promise.all` gửi cả 3 câu SQL (`AVG/MIN/MAX`, chuỗi 12 tháng, top 10 khu vực) chạy song song cùng lúc thay vì chờ từng câu một.
- **Ý nghĩa:** Tính toán trực tiếp trên MySQL giúp tránh việc phải tải 1.000 dòng dữ liệu thô về trình duyệt rồi mới lọc, đồng thời tách rõ đơn vị **triệu/m²** (Bán) và **triệu/tháng** (Thuê).

---

### Đoạn 4: Tách vòng `MultiPolygon` trong `GoogleMapComponent.js`
```js
function normalizeMultiPolygon(coords) {
  if (!coords || !Array.isArray(coords) || coords.length === 0) return [];
  if (!Array.isArray(coords[0]) || (typeof coords[0][0] === "number")) {
    const single = normalizeCoordinates(coords);
    return single.length >= 3 ? [single] : [];
  }
  const rings = [];
  for (const ring of coords) {
    const normalized = normalizeCoordinates(ring);
    if (normalized.length >= 3) rings.push(normalized);
  }
  return rings;
}
```
- **Chạy như thế nào:** Kiểm tra xem dữ liệu đầu vào là 1 đa giác đơn hay nhiều đa giác lồng nhau. Nếu là nhiều vùng rời (như đất liền + đảo Cần Giờ của TP.HCM), vòng `for` chuẩn hóa riêng từng `ring` rồi đẩy vào mảng `rings` (`[[[lat, lng], ...], [[lat, lng], ...]]`).
- **Ý nghĩa:** Khi truyền `rings` vào `L.polygon(rings)`, Leaflet hiểu đây là nhiều vùng độc lập nên **không vẽ đường thẳng nối chéo** từ đất liền ra đảo.

---

### Đoạn 5: Cache RAM & Tải song song 63 tỉnh trong `useGISLogic.js`
```js
let cachedAllGISData = null;
let cachedAllGISDataPromise = null;
// ...
if (cachedAllGISData) return cachedAllGISData;
if (cachedAllGISDataPromise) return cachedAllGISDataPromise;
```
- **Chạy như thế nào:** Hai biến `cachedAllGISData` và `cachedAllGISDataPromise` nằm ngoài component (cấp module), nên không bị reset khi React re-render. Lần gọi đầu tiên chạy `Promise.all` tải đồng thời 63 file JSON rồi lưu vào `cachedAllGISData`. Các lần sau kiểm tra thấy có cache sẽ `return` ngay lập tức.
- **Ý nghĩa:** Biến thời gian tìm ranh giới từ vài giây (tải tuần tự 63 file mỗi lần click) xuống **0ms** từ lần thứ 2 trở đi.

---

### Đoạn 6: Khử trùng lặp địa chỉ trong `PropertyDetail.js`
```js
const baseAddr = (property.DiaChi || "").trim();
const lowerBase = baseAddr.toLowerCase();
if (locationNames.district && !lowerBase.includes(locationNames.district.toLowerCase())) {
  addressParts.push(locationNames.district);
}
```
- **Chạy như thế nào:** Chuyển `DiaChi` về chữ thường rồi dùng `.includes(...)` kiểm tra xem tên Phường/Quận/Tỉnh đã nằm sẵn trong `DiaChi` chưa. Nếu chưa có mới nối thêm vào mảng `addressParts`.
- **Ý nghĩa:** Ngăn chặn lỗi hiển thị lặp lại 2 lần tên Quận/Tỉnh đối với các tin đăng cũ.

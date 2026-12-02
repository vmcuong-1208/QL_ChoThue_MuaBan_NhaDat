# Cẩm nang Bảo vệ Đồ án & Vấn đáp Thực tế với Senior / Mentor

> Tài liệu hệ thống hóa toàn bộ **Triết lý thiết kế**, **Luồng chạy tổng thể**, **Mổ xẻ chi tiết từng file trọng điểm** và **Bộ câu hỏi vấn đáp thực chiến** của dự án **Bất Động Sản 3MAN**.

---

## 1. Sơ đồ Cấu trúc Thư mục & Triết lý Thiết kế

### 1.1. Triết lý thiết kế (Design Philosophy)
Dự án áp dụng **Separation of Concerns (Phân tách trách nhiệm)** ở cả hai đầu:
- **Backend (`real-estate-backend/`):** Kiến trúc phân tầng **3-Tier (Routes ➔ Controllers ➔ Services)** giúp tách biệt tầng giao tiếp HTTP (`req/res`), tầng định tuyến bảo mật (`JWT middleware`), và tầng truy vấn SQL (`mysql2`). Nhờ vậy, khi đổi logic nghiệp vụ hay tối ưu SQL, không làm vỡ cấu trúc API.
- **Frontend (`real-estate-frontend/`):** Kiến trúc **Feature-Based Modular** — gom code theo từng tính năng nghiệp vụ (`map-gis/`, `properties/`, `admin/`, `payment/`, `auth/`, `common/`), kết hợp **Custom Hooks** (`useGISLogic.js`, `usePropertyLogic.js`) để tách logic xử lý nặng ra khỏi giao diện UI.

### 1.2. Sơ đồ thư mục
```text
DACS-BDSTC/
├── real-estate-backend/                 # Node.js + Express + MySQL + Socket.IO (Port 5000)
│   ├── server.js                        # Entry point: Express, CORS, Socket.IO, /uploads, Cron
│   ├── config/db.js                     # MySQL Connection Pool
│   ├── middleware/authenticateToken.js  # Kiểm tra JWT Token bảo vệ API
│   ├── routes/                          # Định tuyến RESTful API (/api/properties, /api/auth...)
│   ├── controllers/                     # Nhận req/res, gọi Service, trả HTTP status
│   ├── services/                        # Truy vấn SQL thuần (Prepared Statements) & nghiệp vụ
│   └── uploads/                         # Lưu ảnh/tài liệu upload từ Multer
│
└── real-estate-frontend/                # React 19 + TailwindCSS + Leaflet (Port 3000)
    ├── public/
    │   ├── data/                        # sorted.json & 63 file GIS tỉnh (696 huyện, 10.047 xã)
    │   └── quyhoach/Tien_Giang/         # Ảnh lớp phủ quy hoạch 10 khu vực Tiền Giang
    └── src/
        ├── App.js                       # Khai báo Routes điều hướng toàn hệ thống
        ├── index.css                    # Tailwind, Leaflet CSS, font Roboto, Pin/Slider CSS
        ├── services/                    # api.js (API_URL), locationService.js
        ├── context/                     # AuthContext, SocketContext (Realtime)
        ├── hooks/                       # useGISLogic.js (cache 63 tỉnh), usePropertyLogic.js
        ├── utils/                       # nominatimService.js, osmRoutingService.js, gisUtils.js
        └── features/
            ├── map-gis/                 # GoogleMapComponent, PlanningSwipeSlider, DirectionsPanel...
            ├── properties/              # PostForm, PropertyDetail, PriceReference, Post, SearchPanel...
            ├── admin/                   # PropertyModerationManager, FeaturedPostManager...
            ├── common/                  # Home, NotificationBell...
            └── auth/, payment/, chat/   # Đăng nhập, MoMo/VietQR SePay, Chat
```

---

## 2. Sơ đồ Luồng chạy Tổng thể của Toàn bộ Ứng dụng

```mermaid
flowchart LR
    U["Người dùng / Môi giới / Admin"] --> FE["React Frontend (Port 3000)"]
    FE -- "HTTP + JWT (Axios/Fetch)" --> BE["Express API (Port 5000)"]
    FE <-- "WebSocket (Realtime)" --> SIO["Socket.IO Server"]
    BE --> MW["Middleware (JWT / Multer)"]
    MW --> RT["Routes (/api/*)"]
    RT --> CT["Controllers"]
    CT --> SV["Services (SQL / Logic)"]
    SV --> DB[("MySQL Connection Pool")]
    FE -- "Geocoding / Routing" --> OSM["OpenStreetMap (Nominatim & OSRM 3-Engine)"]
    BE -- "Thanh toán" --> PAY["MoMo / SePay VietQR"]
```

### 4 Luồng nghiệp vụ chính:
1. **Luồng Xác thực (Auth):** Đăng nhập ➔ Backend kiểm tra mật khẩu (bcrypt) ➔ ký **JWT Token** ➔ Frontend lưu `localStorage` và gửi kèm `Authorization: Bearer <token>` ở mọi request cần quyền.
2. **Luồng Đăng tin & Duyệt tin:** Môi giới điền `PostForm` (gợi ý địa chỉ ngắn gọn + tự điền GPS + upload ảnh qua `Multer`) ➔ Lưu vào `THONGTINNHADAT` với `TrangThaiDuyet = 'PENDING'` ➔ Admin duyệt trong `PropertyModerationManager` ➔ Hiện công khai trên `Home` & Bản đồ.
3. **Luồng Bản đồ GIS & Định tuyến:** `GoogleMapComponent` khởi tạo Leaflet ➔ `useGISLogic` tải song song + cache RAM 63 file tỉnh ➔ vẽ đa giác `MultiPolygon` & ghim giá BĐS ➔ `DirectionsPanel` gọi `osmRoutingService` (3 engine `car/bike/foot`).
4. **Luồng Tham khảo giá (SQL Aggregation):** `PriceReference` gọi `GET /api/properties/price-stats` ➔ `propertyService.getPriceStats` chạy 3 câu SQL `AVG/MIN/MAX/GROUP BY` song song ➔ trả về đơn giá **triệu/m²** (Bán) hoặc **triệu/tháng** (Thuê).

### Phân quyền Hệ thống (3 Vai trò: Khách hàng – Môi giới – Admin)

| Vai trò | Chức năng chính | File code liên quan (FE & BE) | Cách code chạy để thực thi chức năng |
| :--- | :--- | :--- | :--- |
| **1. Khách hàng / Người xem** (`user` / chưa đăng nhập) | • Xem trang chủ, tìm kiếm/lọc BĐS, xem chi tiết tin.<br>• Dùng Bản đồ GIS (đo đạc, tìm đường, so sánh quy hoạch Swipe, xem ranh giới).<br>• Tham khảo giá & ước tính giá nhanh.<br>• Gửi yêu cầu liên hệ tư vấn, đánh giá môi giới, báo cáo tin sai phạm. | • **FE:** `Home.js`, `SearchResults.js`, `PropertyDetail.js`, `GoogleMapComponent.js`, `PriceReference.js`, `ContactRequestModal.js`.<br>• **BE:** `routes/properties.js`, `routes/contactRequests.js`, `routes/brokerReviews.js`, `routes/propertyReports.js`. | • Trang chủ gọi `GET /api/properties` (tin VIP còn hạn lên đầu).<br>• Mở chi tiết gọi `GET /api/properties/:id` + `POST /api/properties/:id/view` tăng `SoLuotXem`.<br>• Gửi liên hệ: `POST /api/contact-requests` lưu DB và bắn **Socket.IO** thông báo realtime tới Môi giới. |
| **2. Môi giới** (`broker`) | • Đăng tin, sửa/xóa tin BĐS, gợi ý địa chỉ & tọa độ VN2000/GPS.<br>• Quản lý tin đăng (`Post.js`), xem tổng lượt xem.<br>• Thanh toán nâng cấp **Tin nổi bật** (MoMo / VietQR SePay).<br>• Quản lý khách hàng quan tâm (CRM Leads: cập nhật trạng thái chăm sóc).<br>• Nhận thông báo realtime & chat với khách. | • **FE:** `PostForm.js`, `Post.js`, `ContactRequestManager.js`, `NotificationBell.js`, `payment/`.<br>• **BE:** `authenticateToken.js`, `routes/properties.js` (`multer` upload), `routes/sepay.js`, `routes/momo-payment.js`, `routes/featuredPosts.js`. | • Mọi thao tác gửi kèm header `Authorization: Bearer <JWT>` qua `authenticateToken`.<br>• `PostForm` gửi `FormData` (ảnh + thông tin) ➔ `Multer` lưu ảnh vào `/uploads` ➔ `propertyService.createProperty` insert MySQL với `TrangThaiDuyet = 'PENDING'`.<br>• Thanh toán VIP: Webhook SePay/MoMo cập nhật `Featured = 1` và `FeaturedEndDate`. |
| **3. Quản trị viên** (`admin`) | • **Duyệt / Từ chối / Gỡ vi phạm** tin đăng.<br>• Ghim tin nổi bật & xem trạng thái thanh toán gói.<br>• Xác minh hồ sơ môi giới, xử lý báo cáo vi phạm.<br>• Quản lý ranh giới hành chính & thống kê doanh thu. | • **FE:** `PropertyModerationManager.js`, `FeaturedPostManager.js`, `AdminPanel.js`, `AdminBoundary.js`.<br>• **BE:** `routes/admin.js`, `routes/brokerVerification.js`, `routes/revenue.js`, `services/propertyService.js`. | • API kiểm tra JWT + vai trò `admin`.<br>• Khi bấm **Duyệt / Từ chối / Gỡ vi phạm** trong `PropertyModerationManager.js`, FE gọi API cập nhật `TrangThaiDuyet` (`APPROVED` / `REJECTED`) và `LyDoTuChoi` trong MySQL, đồng thời gửi thông báo về chuông `NotificationBell` của Môi giới. |

---

## 3. Mổ xẻ Chi tiết Tất cả File Code (Chia theo Nhóm chức năng của 3 Phân quyền)

### 3.1. Nhóm Công khai & Khách hàng (`user` / Khách vãng lai)
| File | Cơ chế chạy & Điểm kỹ thuật cốt lõi |
| :--- | :--- |
| **`Home.js` & `SearchResults.js`** | Gọi `GET /api/properties` hiển thị danh sách tin nổi bật và tin mới; hỗ trợ lọc theo giá, diện tích, khu vực, loại BĐS. |
| **`PropertyDetail.js`** | Gọi `GET /api/properties/:id` + `POST /api/properties/:id/view` tăng `SoLuotXem`; dùng `getFullAddress()` khử trùng lặp địa chỉ; cập nhật `document.title` và `meta description` động cho SEO. |
| **`PriceReference.js`** | Gọi `GET /api/properties/price-stats` (SQL Aggregation); tách 2 tab Mua bán (`triệu/m²`) & Cho thuê (`triệu/tháng`); tính khoảng giá ước tính `±15%`; vẽ biểu đồ 12 tháng, xếp hạng Quận/Huyện và link icon sang `/ban-do`. |
| **`GoogleMapComponent.js`** | Khởi tạo Leaflet (`L.map`, `L.tileLayer` với `updateWhenZooming: false, keepBuffer: 4`), tách vòng `MultiPolygon` (`normalizeMultiPolygon`), vẽ ghim giá BĐS, ghim đỏ tìm kiếm 3D và tuyến đường A/B. |
| **`useGISLogic.js`** | Tải song song `Promise.all` 63 file JSON tỉnh và lưu cache RAM (`cachedAllGISData`) để tìm ranh giới theo tọa độ `0ms`; gán màu phân cấp Tỉnh (`#2563EB`), Huyện (`#059669`), Xã (`#7C3AED`). |
| **`PlanningSwipeSlider.js` & `PlanningLegendPanel.js`** | `PlanningSwipeSlider` dùng `requestAnimationFrame` cập nhật `clipPath` trên GPU (60–120fps) để so sánh Hiện trạng & Quy hoạch; `PlanningLegendPanel` tra cứu ký hiệu đất Thông tư 27/2018. |
| **`DirectionsPanel.js` & `osmRoutingService.js`** | Gọi `routing.openstreetmap.de` với 3 engine riêng (`routed-car`, `routed-bike`, `routed-foot`) + fallback `router.project-osrm.org`; chọn điểm GPS hoặc click bản đồ. |
| **`SearchPanel.js` & `MeasurementPanel.js`** | `SearchPanel` gợi ý địa chỉ chi tiết (`nominatimService`) + ranh giới + lịch sử `localStorage`; `MeasurementPanel` đo khoảng cách và diện tích đa giác trên bản đồ. |

### 3.2. Nhóm Môi giới (`broker`)
| File | Cơ chế chạy & Điểm kỹ thuật cốt lõi |
| :--- | :--- |
| **`PostForm.js`** | Form đăng/sửa tin BĐS; validate trường bắt buộc; gợi ý địa chỉ chi tiết ngắn gọn (`house_number + road`, không lặp Tỉnh/Huyện/Xã) kèm tự điền GPS; upload ảnh/video qua `FormData`. |
| **`Post.js`** | Quản lý tin đăng của môi giới; thống kê **Tổng lượt xem** cộng dồn từ `SoLuotXem`; hiển thị song song cả badge **Tin nổi bật** và **Xác thực** ở góc trên bên trái. |
| **`ContactRequestManager.js`** | Quản lý khách hàng quan tâm (`/quan-ly-khach-hang` - CRM Leads) với 7 thẻ lọc trạng thái đơn sắc (`Mới nhận`, `Đang liên hệ`, `Đang tư vấn`, `Đã xem nhà`, `Đã giao dịch`, `Không có nhu cầu`). |
| **`NotificationBell.js`** | Chuông thông báo realtime qua Socket.IO; nút **"Xem tất cả"** mở Modal hiển thị toàn bộ thông báo kèm tab lọc *Tất cả / Chưa đọc*. |
| **`features/payment/` (`momo-payment.js`, `sepay.js`)** | Tạo mã thanh toán QR / MoMo nâng cấp gói **Tin nổi bật**; xử lý webhook cập nhật `Featured = 1` và `FeaturedEndDate`. |

### 3.3. Nhóm Quản trị viên (`admin`)
| File | Cơ chế chạy & Điểm kỹ thuật cốt lõi |
| :--- | :--- |
| **`PropertyModerationManager.js`** | Duyệt (`APPROVED`), Từ chối (`REJECTED`) hoặc Gỡ vi phạm tin đăng; phân biệt nút *"Xem & Duyệt"* (tin `PENDING`) vs *"Xem chi tiết"* (tin đã duyệt); hiển thị trạng thái thanh toán gói Nổi bật (`FeaturedPlan`, `FeaturedEndDate`) trong modal. |
| **`FeaturedPostManager.js` & `AdminPanel.js`** | Quản lý danh sách tin VIP, thống kê doanh thu và tổng quan hệ thống. |
| **`AdminBoundary.js` & `brokerVerification.js`** | Quản lý ranh giới hành chính và xác minh hồ sơ/chứng chỉ môi giới. |

### 3.4. Lõi Backend & Dùng chung (`real-estate-backend/` & Auth)
| File | Cơ chế chạy & Điểm kỹ thuật cốt lõi |
| :--- | :--- |
| **`server.js`** | Khởi tạo Express + Socket.IO; cấu hình CORS; phục vụ `/uploads` kèm fallback SVG `200 OK` khi thiếu file; chạy cron 10 phút/lần nhắc gia hạn tin nổi bật. |
| **`config/db.js` & `authenticateToken.js`** | `db.js` tạo MySQL Connection Pool; `authenticateToken.js` xác thực JWT Token từ header `Authorization: Bearer <token>`. |
| **`routes/properties.js` & `propertyController.js`** | Định tuyến `/api/properties` (đặt `/price-stats`, `/search`, `/user` trước `/:id`); nhận `req` và gọi `propertyService`. |
| **`services/propertyService.js`** | Thực thi SQL Prepared Statements (`?`): `getAllProperties` (ưu tiên `Featured = 1` còn hạn), `getPriceStats` (3 câu SQL Aggregation chạy song song bằng `db.promise().query`), `createProperty`, `updateProperty`, `deleteProperty`. |

---

## 4. Cẩm nang Đề phòng Câu hỏi Vấn đáp từ Senior & Mentor

### Câu 1: *"Làm sao em chống SQL Injection ở Backend?"*
- **Trả lời:** Toàn bộ câu truy vấn trong `services/` (như `propertyService.js`) đều dùng **Parameterized Queries (Prepared Statements)** với dấu `?` (`db.promise().query(sql, params)`), tuyệt đối không nối chuỗi trực tiếp từ `req.query` hay `req.body` vào câu SQL.

### Câu 2: *"Tại sao trong `routes/properties.js` em phải đặt `/price-stats` và `/search` lên trên `/:id`?"*
- **Trả lời:** Vì Express duyệt route từ trên xuống dưới. Nếu `/:id` nằm trên, khi gọi `/api/properties/price-stats`, Express sẽ hiểu nhầm chữ `"price-stats"` là tham số `:id` và gọi nhầm vào `getPropertyById`, gây lỗi 404.

### Câu 3: *"Tại sao phần Tham khảo giá không lấy hết 1.000 tin về Frontend rồi dùng JavaScript `.reduce()` tính trung bình cho nhanh?"*
- **Trả lời:** Vì làm vậy rất tốn băng thông, chậm trình duyệt khi dữ liệu phình to và sai số nếu DB có hơn 1.000 tin. Em đã chuyển sang dùng **SQL Aggregation (`AVG`, `MIN`, `MAX`, `COUNT`, `GROUP BY`)** ngay trên MySQL (`getPriceStats`), chỉ trả về vài dòng kết quả JSON nhẹ và chính xác tuyệt đối.

### Câu 4: *"Khi zoom bản đồ nhanh hay bị ô xám hoặc lag, em xử lý thế nào?"*
- **Trả lời:** Bản đồ dùng Raster Tiles (ảnh lưới 256×256 px) nên mỗi mức zoom phải tải bộ ảnh mới. Em đã cấu hình `updateWhenZooming: false` (chờ dừng lăn chuột mới tải tile ở mức zoom cuối), `updateWhenIdle: true` và `keepBuffer: 4` để giữ đệm ảnh xung quanh, giảm đáng kể request thừa.

### Câu 5: *"Làm sao em xử lý bài toán Tìm ranh giới hành chính 63 tỉnh, 10.047 xã mà không bị đơ máy?"*
- **Trả lời:** Trước đây tải tuần tự 63 file JSON mỗi lần click mất vài giây. Em đã tối ưu bằng 2 cách: (1) dùng `Promise.all` tải song song 63 file trong lần đầu, và (2) lưu vào **module-level cache (`cachedAllGISData`)** trên RAM nên các lần tìm kiếm sau trả kết quả tức thì (0ms). Đồng thời dùng `normalizeMultiPolygon` để giữ nguyên từng vòng đa giác rời, tránh nối chéo qua sông/biển.

### Câu 6: *"Cơ chế bảo mật đăng nhập và phân quyền Admin/Môi giới hoạt động ra sao?"*
- **Trả lời:** Dùng **JWT (Stateless Authentication)**. Khi đăng nhập thành công, server ký JWT chứa `MaNgDung` và `VaiTro`. Các API nhạy cảm (đăng tin, duyệt tin, thanh toán) đều đi qua `authenticateToken` middleware để xác thực chữ ký token trước khi cho phép vào Controller.

### Câu 7: *"Khi clone code sang máy khác bị lỗi kết nối MySQL thì xử lý sao?"*
- **Trả lời:** Vì `.env` và database MySQL nằm trong `.gitignore` (bảo mật thông tin nhạy cảm, không đẩy lên GitHub). Sang máy mới chỉ cần: (1) Bật MySQL Server, (2) Tạo & import DB `QUANLYTHUEMUABANNHADAT`, (3) Tạo file `real-estate-backend/.env` cấu hình đúng `DB_USER`, `DB_PASSWORD`, `DB_NAME`.

---

### Câu 8 (Domain & API): *"Domain lưu API là gì? Nếu Frontend deploy trên Vercel gọi sang Domain API trên Render/Railway bị lỗi CORS thì xử lý thế nào?"*
- **Trả lời:**
  - **Domain lưu API** là địa chỉ URL của server Backend (ví dụ `http://localhost:5000/api` ở local, hoặc `https://bds-backend.onrender.com/api` khi deploy), được khai báo qua biến môi trường `REACT_APP_API_URL` ở Frontend.
  - Khi Frontend (`vercel.app`) gọi sang Backend (`onrender.com`) là khác domain (**Cross-Origin**). Để không bị trình duyệt chặn CORS, trong `server.js` phải cấu hình `cors({ origin: process.env.CLIENT_URL, credentials: true })` với `CLIENT_URL` khớp chính xác domain Vercel (không có dấu `/` ở cuối).

### Câu 9 (Bảo mật API — IDOR): *"Nếu một môi giới A lấy được JWT Token hợp lệ của chính mình rồi cố tình gửi request `PUT/DELETE /api/properties/99` (bài của môi giới B) thì hệ thống có chặn được không?"*
- **Trả lời:** `authenticateToken` chỉ mới xác thực *"anh là ai"* (Authentication). Để chống lỗi **IDOR (Insecure Direct Object Reference)**, ở tầng Controller/Service trước khi sửa hoặc xóa phải kiểm tra **Authorization (Ownership)**: đối chiếu `property.MaNgDung === req.user.MaNgDung` (hoặc `req.user.VaiTro === 'admin'`), nếu không khớp phải trả về `403 Forbidden`.

### Câu 10 (Deploy thực tế): *"Tại sao khi deploy Backend lên Render/Railway miễn phí, ảnh upload vào thư mục `/uploads` chạy được lúc đầu nhưng qua ngày hôm sau lại mất hết?"*
- **Trả lời:** Vì các nền tảng PaaS như Render/Railway dùng **Ephemeral Filesystem** (ổ đĩa tạm thời sẽ bị reset mỗi khi server sleep hoặc redeploy). Để lưu ảnh bền vững trên Production, cần chuyển từ `multer` lưu đĩa cục bộ sang **Cloud Storage** (như **Cloudinary** hoặc **AWS S3**) và chỉ lưu URL ảnh vào MySQL. *(Hiện tại ở local em đã thêm middleware fallback SVG cho `/uploads` để tránh lỗi 404 khi thiếu file).*

### Câu 11 (API bên thứ 3 & Rate Limit): *"Em dùng Nominatim và OSRM miễn phí của OpenStreetMap (giới hạn 1 request/giây). Nếu nhiều người dùng tìm địa chỉ hoặc tìm đường cùng lúc bị lỗi `429 Too Many Requests` thì sao?"*
- **Trả lời:**
  1. Ở Frontend em đã dùng **Debounce (350ms)** khi gõ tìm kiếm để không bắn request liên tục từng phím.
  2. Với Định tuyến (`osmRoutingService.js`), em đã làm cơ chế **Fallback tự động** sang `router.project-osrm.org` nếu server chính `routing.openstreetmap.de` quá tải.
  3. Khi mở rộng Production lớn, giải pháp chuẩn là dựng **Backend Proxy + Redis Cache** cho các tọa độ/địa chỉ phổ biến, hoặc nâng cấp lên **Google Places / Directions API** có API Key thương mại.

### Câu 12 (Thanh toán & Idempotency): *"Trong luồng thanh toán MoMo / VietQR nâng cấp Tin nổi bật, nếu Webhook gọi về Backend 2 lần liên tiếp cho cùng 1 giao dịch thì có bị cộng dồn ngày VIP 2 lần không?"*
- **Trả lời:** Để tránh cộng đúp (**Double-credit**), Webhook xử lý thanh toán phải đảm bảo tính **Idempotency**: kiểm tra trạng thái đơn hàng (`TrangThai = 'PAID'`) trong **MySQL Transaction** trước khi cộng `FeaturedEndDate`. Nếu đơn đã ở trạng thái `PAID` rồi thì bỏ qua và trả `200 OK` ngay.

### Câu 13 (Scale hệ thống & Socket.IO): *"Hiện tại Socket.IO chạy chung trong `server.js`. Nếu sau này hệ thống lớn lên, chạy 2-3 server Backend song song (Load Balancing) thì thông báo realtime có bị mất không?"*
- **Trả lời:** Có, vì mặc định Socket.IO lưu danh sách kết nối trong RAM của từng process. Nếu user A nối vào Server 1 và user B nối vào Server 2, họ sẽ không thấy nhau. Giải pháp chuẩn là gắn thêm **Socket.IO Redis Adapter** để đồng bộ sự kiện Pub/Sub giữa tất cả các server Backend.

---

## 5. Bộ Câu hỏi Vấn đáp Toàn diện theo 9 Chủ đề (Kèm Gợi ý Trả lời Chuẩn Dự án)

### 1. Tổng quan dự án (Project Overview)
- **Dự án giải quyết vấn đề gì?** Giúp người mua/thuê tìm nhà đất minh bạch (xem vị trí, ranh giới hành chính, quy hoạch trực quan trên bản đồ GIS, tham khảo giá/m²) và giúp môi giới đăng tin, quản lý khách hàng quan tâm (CRM) tập trung.
- **Người dùng mục tiêu:** Khách hàng tìm mua/thuê nhà đất, Môi giới bất động sản, và Quản trị viên sàn (Admin).
- **Chức năng chính:** Đăng/duyệt tin BĐS, Bản đồ GIS (ranh giới 63 tỉnh, đo đạc, tìm đường 3 phương tiện, so sánh quy hoạch Swipe), Tham khảo giá SQL, Thanh toán tin VIP (MoMo/VietQR), CRM khách hàng & Thông báo realtime.
- **Số vai trò người dùng:** 3 vai trò chính (**Khách hàng/User**, **Môi giới/Broker**, **Quản trị viên/Admin**).
- **Điểm nổi bật:** Bản đồ GIS đa lớp (tải song song + cache RAM 63 tỉnh 0ms, `MultiPolygon` chuẩn), định tuyến 3 engine (`car/bike/foot`), thống kê giá SQL Aggregation, và thanh toán VietQR/MoMo.

---

### 2. Domain và API
- **Domain của dự án là gì?** Ở local: Frontend `http://localhost:3000`, Backend API `http://localhost:5000`. Khi deploy: Frontend trên Vercel (`*.vercel.app`), Backend API trên Render/Railway (`*.onrender.com`).
- **API Base URL nằm ở đâu?** Trong `real-estate-frontend/.env` (`REACT_APP_API_URL=http://localhost:5000/api`) và được đọc tập trung tại `real-estate-frontend/src/services/api.js`.
- **API được lưu ở file nào?** Backend định nghĩa tại `real-estate-backend/routes/*.js` (ví dụ `routes/properties.js`, `routes/auth.js`, `routes/sepay.js`).
- **RESTful API & các method:** Dùng HTTP method chuẩn theo hành động: `GET` (lấy dữ liệu), `POST` (tạo mới), `PUT/PATCH` (cập nhật toàn bộ / một phần), `DELETE` (xóa).
- **Cấu trúc JSON trả về:** Trả JSON gồm dữ liệu chính (`properties`, `total`, `page`, `limit` cho danh sách phân trang; hoặc object thống kê `{ avgPrice, minPrice, maxPrice, sampleCount, monthlySeries }` cho `/price-stats`) hoặc `{ message, error }` khi lỗi.
- **Kiểm tra & xử lý lỗi API:** Kiểm tra bằng Postman / tab Network (F12) xem HTTP Status (`200`, `400`, `401`, `404`, `500`). Ở Frontend dùng `try/catch` hiển thị thông báo lỗi thân thiện; ở Backend dùng `try/catch` trả status `500` và log console.
- **Phân trang (Pagination):** Có — `GET /api/properties?page=1&limit=10` dùng `LIMIT ? OFFSET ?` trong `propertyService.js`.

---

### 3. Backend
- **Ngôn ngữ & Framework:** Node.js + Express.js.
- **Trách nhiệm:** Xác thực JWT, phân quyền, validate dữ liệu, upload file (`multer`), truy vấn MySQL, tích hợp thanh toán MoMo/SePay và bắn thông báo Socket.IO.
- **Frontend giao tiếp với Backend:** Qua HTTP (`fetch` / `axios` kèm header `Authorization: Bearer <token>`) và WebSocket (`socket.io-client`).
- **Middleware là gì?** Hàm trung gian chạy trước Controller (ví dụ `authenticateToken` kiểm tra JWT, `multer` xử lý upload ảnh).
- **Controller vs Service:** `Controller` nhận `req/res`, gọi `Service` và trả HTTP response; `Service` chứa logic nghiệp vụ và câu truy vấn SQL thuần.
- **Validation & Xử lý lỗi:** Validate cả ở Frontend (`PostForm.js`) lẫn Backend trước khi ghi DB; lỗi được bắt bằng `try/catch` và middleware xử lý lỗi tập trung ở cuối `server.js`.

---

### 4. Database
- **Database sử dụng:** **MySQL** (quan hệ — SQL), kết nối qua `mysql2` Connection Pool trong `real-estate-backend/config/db.js`.
- **Lưu trữ ở đâu:** Local trên MySQL Server (XAMPP / MySQL Workbench) với tên DB `QUANLYTHUEMUABANNHADAT`; khi deploy lưu trên Railway/Aiven MySQL Cloud.
- **Các bảng chính:** `NGUOIDUNG` (Users), `THONGTINNHADAT` (Properties), `HINHANHBDS` (Images), `LOAINHADAT` (Property Types), `YEUCAULIENHE` (Contact Requests), `THONGBAO` (Notifications), `THANHTOAN` / `GOINOIBAT`.
- **Khóa & Quan hệ:** `MaTTND`, `MaNgDung` là Primary Key; `THONGTINNHADAT.MaNgDung` tham chiếu `NGUOIDUNG.MaNgDung` là Foreign Key (quan hệ `1-n`: 1 môi giới đăng nhiều tin; 1 tin có nhiều ảnh `HINHANHBDS`).
- **Truy vấn dữ liệu:** Dùng SQL Prepared Statements (`db.promise().query(sql, params)`) với tham số `?` để chống SQL Injection.

---

### 5. Authentication & Authorization
- **Đăng nhập / Đăng ký:** Mật khẩu được băm bằng `bcrypt` trước khi lưu DB. Khi đăng nhập đúng, server tạo **JWT Token** trả về Frontend.
- **Authentication vs Authorization:** *Authentication* là xác thực danh tính ("bạn là ai?" — kiểm tra JWT); *Authorization* là phân quyền ("bạn được làm gì?" — kiểm tra `VaiTro`: `user`, `broker`, `admin` và quyền sở hữu bài đăng).
- **JWT & Lưu trữ:** JWT gồm 3 phần `Header.Payload.Signature`. Frontend lưu token trong `localStorage` và gửi kèm mỗi request. Khi token hết hạn (`401`), xóa token và yêu cầu đăng nhập lại.

---

### 6. Frontend
- **Công nghệ:** React 19, React Router DOM v7, TailwindCSS, Leaflet (GIS), React Icons.
- **Component, Props & State:** Component là khối UI tái sử dụng; `Props` là dữ liệu truyền từ cha xuống con (chỉ đọc); `State` (`useState`) là dữ liệu nội bộ thay đổi theo tương tác người dùng.
- **Quản lý State & Gọi API:** Dùng `useState`, `useContext` (Auth/Socket), Custom Hooks (`useGISLogic`), gọi API trong `useEffect` / `useCallback` và luôn xử lý 3 trạng thái: **Loading** (spinner), **Error** (thông báo lỗi), **Empty** (chưa có dữ liệu).

---

### 7. Git & Deployment
- **Git & GitHub:** Git là công cụ quản lý phiên bản ở máy local (`commit`, `branch`, `merge`); GitHub là nền tảng lưu trữ repo trực tuyến (`push`, `pull`).
- **Deploy & `.env`:** Frontend build tĩnh deploy lên **Vercel**; Backend chạy Node.js trên **Render/Railway**. File `.env` chứa mật khẩu DB, `JWT_SECRET`, `REACT_APP_API_URL` (được đưa vào `.gitignore` để bảo mật, khi deploy phải khai báo trực tiếp trên Dashboard của Vercel/Render).

---

### 8. Testing & Debugging
- **Cách test & debug:** Kiểm tra API trực tiếp qua **Postman** / `curl` / Python `urllib`, kiểm tra UI & Network request trên **Chrome/Edge DevTools (F12)**, đọc log terminal Backend (`console.log`, `console.error`) và chạy `npm run build` để bắt lỗi cú pháp trước khi deploy.
- **Unit Test vs Integration Test:** *Unit Test* kiểm tra từng hàm/component nhỏ độc lập (như hàm tính khoảng giá, chuẩn hóa tọa độ); *Integration Test* kiểm tra luồng kết nối giữa Frontend – API – Database hoạt động khớp với nhau.

---

### 9. Kiến trúc & Tư duy Kỹ thuật
- **Kiến trúc:** Backend **3-Tier (Routes – Controllers – Services)**, Frontend **Feature-Based Modular**.
- **Tái sử dụng code:** Tách logic dùng chung ra `hooks/` (`useGISLogic`), `services/` (`api.js`, `locationService.js`) và `utils/` (`osmRoutingService.js`, `nominatimService.js`).
- **Khi tăng lên 10.000+ người dùng:** Cần bổ sung **Redis Cache** cho API thống kê & tìm kiếm địa chỉ, chuyển `/uploads` sang **Cloud Storage (Cloudinary/S3)**, dùng **Socket.IO Redis Adapter** khi scale nhiều server, và đánh **Index** cho các cột `MaTinh`, `MaHuyen`, `Featured`, `NgayTao` trong MySQL.

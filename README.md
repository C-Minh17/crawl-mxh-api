# Hệ thống thu thập & phân tích trend TikTok / Shopee cho Affiliate

Hệ thống backend tự động đồng bộ sản phẩm, doanh số và hiệu suất video từ **TikTok Shop** & **Shopee Affiliate**, tính điểm trending theo thời gian thực và cung cấp REST API / Swagger UI phục vụ việc chọn sản phẩm làm affiliate.

## 🚀 Tech Stack

- **Framework**: NestJS (TypeScript)
- **Database**: PostgreSQL (TypeORM)
- **Cache/Token Store**: Redis (hỗ trợ in-memory fallback)
- **Scheduler**: `@nestjs/schedule` (Cron jobs)
- **API Docs**: Swagger UI (`/api/docs`)
- **Security**: Mã hóa token AES-256-GCM, ký request HMAC-SHA256

---

## 📁 Cấu trúc thư mục

```
src/
├── common/
│   ├── enums/                      # PlatformType (tiktok, shopee), SyncStatus
│   ├── filters/                    # HttpExceptionFilter
│   ├── interceptors/              # LoggingInterceptor (thời gian xử lý request)
│   ├── redis/                      # RedisModule & RedisService (có fallback)
│   └── utils/
│       ├── encryption.util.ts      # AES-256-GCM encrypt/decrypt token
│       └── hmac-sign.util.ts       # HMAC-SHA256 signature cho TikTok & Shopee
├── config/
│   └── configuration.ts            # Quản lý config môi trường
├── modules/
│   ├── platform-connection/        # Quản lý token & credentials của Shop/Affiliate
│   ├── tiktok/                     # TikTok Open API client & Auth service
│   ├── shopee/                     # Shopee Open API client & Auth service
│   ├── products/                   # Quản lý sản phẩm, time-series snapshots, video stats
│   ├── trending/                   # Thuật toán tính Trend Score & ranking
│   └── scheduler/                  # Cron jobs điều phối đồng bộ tự động & logs
├── app.module.ts
└── main.ts
```

---

## 🛠️ Cài đặt & Khởi chạy

### 1. Khởi động PostgreSQL & Redis qua Docker

```bash
docker compose up -d
```

### 2. Thiết lập biến môi trường

Tạo file `.env` từ `.env.example`:

```bash
cp .env.example .env
```

Cập nhật các thông số cần thiết:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=crawl_db

REDIS_HOST=localhost
REDIS_PORT=6379

ENCRYPTION_KEY=my_super_secret_aes_encryption_key_32_chars!

# TikTok Shop Open API (Tùy chọn khi chạy thực tế)
TIKTOK_APP_KEY=your_tiktok_app_key
TIKTOK_APP_SECRET=your_tiktok_app_secret

# Shopee Open API (Tùy chọn khi chạy thực tế)
SHOPEE_PARTNER_ID=your_shopee_partner_id
SHOPEE_PARTNER_KEY=your_shopee_partner_key
```

### 3. Cài đặt dependencies & Chạy server

```bash
# Cài đặt thư viện
npm install

# Chạy chế độ development (watch mode)
npm run start:dev

# Build & Chạy production
npm run build
npm run start:prod
```

---

## 📖 Swagger API Documentation

Truy cập giao diện Swagger UI để test trực tiếp tất cả API:
👉 **[http://localhost:3000/api/docs](http://localhost:3000/api/docs)**

---

## 📡 Danh sách Endpoints chính

### 1. Platform Connections (`/platform-connections`)
- `POST /platform-connections`: Lưu/cập nhật thông tin kết nối TikTok / Shopee (token được tự động mã hóa AES-256-GCM).
- `GET /platform-connections`: Danh sách các kết nối đang hoạt động.
- `GET /platform-connections/:id`: Chi tiết 1 kết nối.
- `DELETE /platform-connections/:id`: Xóa kết nối.

### 2. Products (`/products`)
- `GET /products`: Tra cứu danh sách sản phẩm (hỗ trợ lọc `platform`, `category`, tìm kiếm `search`, phân trang `page`, `limit`, sắp xếp `sortBy`).
- `GET /products/categories`: Danh sách các ngành hàng hiện có.
- `GET /products/:id`: Chi tiết 1 sản phẩm kèm snapshot, video stats và trend score.
- `GET /products/:id/history`: Lịch sử time-series snapshots theo thời gian.

### 3. Trending (`/trending`)
- `GET /trending`: Lấy top sản phẩm đang lên trend (lọc theo `period` = `24h` / `7d`, `category`, `platform`, `minSales`).
- `POST /trending/recalculate`: Kích hoạt tính toán lại điểm trend tức thời.

### 4. Synchronization (`/sync`)
- `POST /sync/trigger`: Trigger đồng bộ dữ liệu thủ công (có thể truyền `?platform=tiktok` hoặc `?platform=shopee` hoặc để trống để sync toàn bộ).
- `GET /sync/logs`: Xem lịch sử và trạng thái các lần đồng bộ gần nhất.
- `GET /sync/status`: Kiểm tra trạng thái sync hiện tại và mốc thời gian lần sync gần nhất.

---

## 📊 Công thức tính Trend Score

```
sales_growth_rate = (sales_count_now - sales_count_prev) / GREATEST(sales_count_prev, 1)
view_growth_rate  = (views_now - views_prev) / GREATEST(views_prev, 1)

# Với TikTok (có số liệu video):
trend_score = (sales_growth_rate * 0.7) + (view_growth_rate * 0.3)

# Với Shopee (hoặc sản phẩm không có video):
trend_score = sales_growth_rate * 1.0
```
- Kết quả được chuẩn hóa sang thang điểm dương và lưu trữ độc lập theo từng chu kỳ (`24h`, `7d`).

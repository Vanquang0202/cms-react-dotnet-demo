# Danh mục bài viết CMS

## Giới thiệu

Project cá nhân để thực hành quản lý danh mục bài viết với React và ASP.NET Core. Dữ liệu lưu trong SQLite trên máy local.

## Công nghệ

- Frontend dùng React 19, TypeScript và Vite.
- Backend dùng ASP.NET Core Web API (.NET 8) và Swagger.
- Database dùng SQLite với EF Core 8.

## Chức năng

- Xem danh sách và tìm kiếm theo mã hoặc tên.
- Thêm và sửa danh mục. Mã danh mục phải duy nhất.
- Bật hoặc tắt danh mục sau khi xác nhận. Tắt là xóa mềm bằng `IsActive = false`. Bản ghi vẫn nằm trong bảng `Categories` và hiển thị trong danh sách để có thể bật lại.

## Cấu trúc thư mục

```text
CategoryDemo.sln
backend/
  Program.cs
  Controllers/
  DTOs/
  Entities/
  Data/
    Migrations/
frontend/
  src/
    pages/
    components/
    api/
    types/
```

## Cách chạy

Cần .NET 8 SDK x64, Node.js và npm. Chạy các lệnh từ thư mục gốc của project.

**Backend**

Nếu chạy lần đầu và chưa có `backend/categories.db`, tạo database local:

```powershell
dotnet tool restore
dotnet ef database update --project backend --startup-project backend
```

Khởi động API:

```powershell
cd backend
dotnet run
```

API chạy tại `http://localhost:5080`. Swagger ở `http://localhost:5080/swagger`.

**Frontend**

Mở terminal thứ hai tại thư mục gốc:

```powershell
cd frontend
npm ci
npm run dev
```

Mở `http://localhost:5173`. Frontend mặc định gọi API ở cổng `5080`.

## API

| Method | Đường dẫn | Chức năng |
|---|---|---|
| GET | `/api/categories?search=...` | Lấy danh sách. Tham số tìm kiếm là tùy chọn. |
| GET | `/api/categories/{id}` | Lấy chi tiết danh mục. |
| POST | `/api/categories` | Thêm danh mục. |
| PUT | `/api/categories/{id}` | Sửa danh mục hoặc chỉ đổi trạng thái với body `{"isActive": false}`. |

## Luồng xử lý

`CategoryPage` gọi HTTP qua `categoryApi`. `CategoriesController` nhận request và dùng `CategoryDbContext` để đọc hoặc ghi bảng `Categories` trong SQLite. Sau khi lưu thành công, trang tải lại danh sách.

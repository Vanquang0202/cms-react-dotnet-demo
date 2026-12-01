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

Chạy migration lần đầu hoặc sau khi cập nhật code:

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

## Xác thực và cấu hình khi deploy

Frontend mở màn đăng nhập trước khi vào trang danh mục. Admin và User đều xem và tìm kiếm được danh mục. Chỉ Admin được thêm, sửa, bật/tắt danh mục và tạo tài khoản User.

- Development lấy origin local từ `backend/appsettings.json`. Mở FE và API bằng cùng hostname, ví dụ đều dùng `localhost`.
- Production lấy origin từ `backend/appsettings.Production.json`. Thay `https://cms.example.com` bằng origin FE thật, gồm scheme, hostname và port nếu có. Dùng HTTPS cho FE lẫn API. Nếu cùng origin, FE mặc định gọi đường dẫn tương đối. Nếu khác origin, đặt `VITE_API_BASE_URL` lúc build FE.
- Identity dùng cookie HttpOnly. API ghi cần token CSRF lấy từ `GET /api/auth/csrf`. React gửi cookie bằng `credentials: 'include'`. Cookie Production có Secure và SameSite=None. Nên deploy cùng site vì trình duyệt có thể chặn cookie bên thứ ba.
- Khi cập nhật từ bản cũ, chạy `dotnet ef database update --project backend --startup-project backend` từ thư mục gốc để thêm bảng Identity. Migration giữ dữ liệu danh mục và chỉ thêm role Admin/User. Tài khoản đăng ký luôn là User.

### Tạo Admin local

Chạy migration trước. Tại thư mục `backend`, nhập email mới và mật khẩu đủ mạnh. Hai biến chỉ tồn tại trong phiên PowerShell hiện tại.

```powershell
$env:DemoAdmin__Email = Read-Host 'Email Admin'
$env:DemoAdmin__Password = Read-Host 'Mật khẩu Admin' -MaskInput
try {
    dotnet run -- --provision-admin
} finally {
    Remove-Item Env:DemoAdmin__Email, Env:DemoAdmin__Password
}
```

Lệnh chỉ tạo Admin mới. Đăng nhập bằng tài khoản đó để thấy nút tạo User. API `POST /api/users` trả 401 nếu thiếu phiên và 403 nếu thiếu role Admin.

Demo chưa xác minh email, khôi phục mật khẩu hoặc MFA. Đăng ký/đăng nhập giới hạn 8 lượt/phút theo IP và endpoint trong từng tiến trình. Một tài khoản có thể bị khóa tạm khi nhập sai nhiều lần. Đăng xuất thu hồi mọi phiên của tài khoản. Mỗi request có cookie đọc lại security stamp từ DB. Khi deploy nhiều instance, cần lưu và chia sẻ khóa Data Protection phù hợp.

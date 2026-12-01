# Luồng xử lý danh mục

```mermaid
flowchart LR
  A[React CategoryPage] --> B[categoryApi]
  B --> C[HTTP]
  C --> D[CategoriesController]
  D --> E[EF Core CategoryDbContext]
  E --> F[(SQLite)]
```

Các mục dưới đây dùng `frontend/src/pages/CategoryPage.tsx`, `frontend/src/components/CategoryForm.tsx`, `frontend/src/api/categoryApi.ts` và `backend/Controllers/CategoriesController.cs`. Backend truy cập bảng `Categories` qua `backend/Data/CategoryDbContext.cs`.

## Lấy danh sách

- **B1.** Khi mở trang hoặc khi `search` hay `revision` đổi, effect của `CategoryPage` bật loading và gọi `categoryApi.list` bằng `GET /api/categories`.
- **B2.** `CategoriesController.GetAll` đọc `Categories` bằng `AsNoTracking`, sắp theo ID giảm dần và trả HTTP 200 cùng danh sách DTO.
- **B3.** React lưu kết quả vào `rows` và render bảng. Nếu tải lỗi, trang báo lỗi và có nút **Thử lại**. Effect hủy request cũ khi cần tải lại hoặc rời trang.

## Tìm kiếm

- **B1.** Người dùng nhập mã hoặc tên. Khi gửi form, `CategoryPage.applySearch` cắt khoảng trắng, cập nhật `search` và tăng `revision`.
- **B2.** Effect gọi lại `categoryApi.list` bằng `GET /api/categories?search=...`. `GetAll` dùng `LIKE` qua EF Core để lọc cột `Code` hoặc `Name` trong SQLite nếu từ khóa có nội dung.
- **B3.** Trang thay `rows` bằng danh sách API trả về. Xóa từ khóa rồi tìm lại sẽ tải danh sách đầy đủ.

## Thêm danh mục

- **B1.** Người dùng bấm **Thêm danh mục**. `CategoryPage` mở dialog chứa `CategoryForm`.
- **B2.** Khi bấm **Lưu danh mục**, `CategoryForm.submit` cắt khoảng trắng đầu cuối của mã và tên. Nếu đủ dữ liệu, hàm gọi `onSave`. Ví dụ mã `TIN-TUC`, tên `Tin tức`, trạng thái hoạt động.
- **B3.** `CategoryPage.save` gọi `categoryApi.create` để gửi JSON qua `POST /api/categories`.
- **B4.** ASP.NET Core kiểm tra `CategoryRequest` trong `backend/DTOs/CategoryDtos.cs`. Nếu dữ liệu không hợp lệ, API trả 400. `CategoriesController.Create` tạo Entity `Category` và đặt `CreatedAt` theo UTC khi request hợp lệ.
- **B5.** `Create` gọi `_dbContext.Categories.Add` rồi `SaveChangesAsync` để ghi vào SQLite. Nếu unique index chặn mã trùng, API trả 409.
- **B6.** API trả 201 với danh mục vừa tạo và header `Location` trỏ đến API chi tiết. `save` đóng dialog, báo thành công rồi tăng `revision` để tải lại bảng. Nếu API báo lỗi, form giữ nguyên dữ liệu đã nhập và hiện lỗi.

## Sửa danh mục

- **B1.** Khi bấm **Sửa**, `CategoryPage.openEdit` gọi `categoryApi.get` qua `GET /api/categories/{id}`. `CategoriesController.GetById` dùng DbContext đọc bản ghi theo ID và trả 200 hoặc 404. Trang dùng kết quả để điền `CategoryForm`.
- **B2.** `CategoryForm.submit` kiểm tra mã và tên. `CategoryPage.save` gọi `categoryApi.update` qua `PUT /api/categories/{id}` với dữ liệu đã sửa.
- **B3.** Sau khi kiểm tra `CategoryUpdateRequest`, `CategoriesController.Update` dùng `FindAsync` để tìm danh mục trong SQLite. `ApplyDetails` cập nhật các trường từ form và `SaveChangesAsync` lưu thay đổi. API trả 204 khi thành công, 400 nếu request sai, 404 nếu không tìm thấy hoặc 409 nếu trùng mã.
- **B4.** Trang báo kết quả và tải lại bảng khi thành công. Khi lưu lỗi, form vẫn mở để người dùng kiểm tra hoặc sửa dữ liệu.

## Bật hoặc tắt danh mục

- **B1.** Bấm công tắc để mở hộp thoại xác nhận. Bấm **Hủy** hoặc **Esc** thì giữ trạng thái cũ và không gửi request.
- **B2.** Khi xác nhận, `CategoryPage.confirmStatus` khóa công tắc và nút xác nhận, rồi gọi `categoryApi.updateStatus` qua `PUT /api/categories/{id}` với JSON chỉ chứa `isActive`.
- **B3.** `CategoriesController.Update` nhận ra request chỉ đổi trạng thái, tìm bản ghi qua DbContext rồi gọi `SaveChangesAsync`. Chỉ `IsActive` thay đổi. Danh mục đã tắt vẫn giữ cùng ID trong SQLite và vẫn có trong danh sách. API không có endpoint DELETE.
- **B4.** Khi API trả 204, trang cập nhật công tắc, đóng hộp thoại, báo thành công và tải lại bảng. Nếu API lỗi, hộp thoại hiện lỗi và công tắc giữ trạng thái cũ.

## Thông báo

`CategoryPage` hiển thị thông báo thành công sau khi API trả kết quả. Effect theo dõi `notice` tự ẩn thông báo thành công sau **3 giây** và lỗi sau **5 giây**. Bấm **X** để đóng ngay. Timer được dọn khi thông báo đổi hoặc khi rời trang.

## CORS và phiên đăng nhập

- **B1.** Trình duyệt có thể gửi OPTIONS trước request khác origin. `UseCors` xử lý đối chiếu origin trước xác thực. Origin khớp mới nhận header CORS và cho phép credentials.
- **B2.** Form gọi `sessionApi.login`. Hàm `request` lấy CSRF token và gửi token trong header `X-CSRF-TOKEN` cùng cookie. `AuthController.Login` dùng Identity kiểm tra mật khẩu với hash. Đúng thì cấp cookie và trả 204. Sai thì trả 401.
- **B3.** `App` gọi `GET /api/auth/session` sau login và khi refresh. Cookie hợp lệ thì trả email và quyền Admin. Cookie hết hạn hoặc đã thu hồi thì trả 401.
- **B4.** `AuthController.Logout` đổi security stamp và xóa cookie. Cookie cũ cũng bị từ chối ở request tiếp theo.

## Đăng ký và tạo User

- **B1.** `AccountPage.submit` gửi email và mật khẩu. Đăng ký gọi `POST /api/auth/register`. Admin tạo User qua `POST /api/users`.
- **B2.** Đăng ký công khai có CSRF và rate limit. API Admin kiểm tra phiên và role trước khi vào action. Thiếu phiên trả 401, thiếu role trả 403.
- **B3.** `AccountCreation.CreateUserAsync` dùng Identity để kiểm tra và hash mật khẩu, rồi ghi User và role User trong cùng transaction. Trả 201 với ID, email và quyền. Mã lỗi trùng email là 409.

## Gọi API danh mục cần xác thực

- **B1.** `categoryApi.create`, `update` và `updateStatus` dùng chung hàm `request` để gửi cookie và CSRF token.
- **B2.** ASP.NET Core kiểm tra cookie và vai trò trước khi chạy action. Admin và User được đọc danh mục. POST và PUT yêu cầu Admin. Thiếu phiên trả 401 và React quay về đăng nhập. User gọi API ghi nhận 403. Nếu CSRF sai, request bị từ chối trước khi ghi SQLite.

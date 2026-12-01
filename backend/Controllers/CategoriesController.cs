using CategoryDemo.Api.Data;
using CategoryDemo.Api.DTOs;
using CategoryDemo.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace CategoryDemo.Api.Controllers;

// ASP.NET Core chọn action theo HTTP method và đường dẫn. [ApiController] trả 400 nếu binding hoặc validation thất bại.
[ApiController]
[Route("api/categories")]
// B1: Middleware kiểm tra cookie. Chưa đăng nhập thì trả 401.
// B2: Cả Admin và User được đọc. Tài khoản thiếu vai trò phù hợp nhận 403.
[Authorize(Roles = "Admin,User")]
public sealed class CategoriesController : ControllerBase
{
    private const int SqliteUniqueConstraintError = 2067;
    private readonly CategoryDbContext _dbContext;

    /// <summary>Nhận DbContext từ ASP.NET Core để các action truy cập SQLite.</summary>
    public CategoriesController(CategoryDbContext dbContext)
    {
        // ASP.NET Core truyền DbContext đã đăng ký trong Program.cs vào constructor.
        _dbContext = dbContext;
    }

    /// <summary>GET danh sách. Nhận từ khóa tùy chọn và trả HTTP 200 với các danh mục khớp.</summary>
    [HttpGet]
    public async Task<ActionResult<List<CategoryResponse>>> GetAll([FromQuery] string? search)
    {
        // B1: Nhận từ khóa từ query string và chuẩn bị truy vấn chỉ đọc với AsNoTracking.
        var query = _dbContext.Categories.AsNoTracking();
        var searchTerm = search?.Trim();

        // B2: Có từ khóa thì lọc theo tên hoặc mã. Escape để %, _ và \\ được tìm như ký tự thường.
        if (!string.IsNullOrEmpty(searchTerm))
        {
            var escapedTerm = searchTerm.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
            var pattern = $"%{escapedTerm}%";
            query = query.Where(category =>
                EF.Functions.Like(category.Name, pattern, "\\") ||
                EF.Functions.Like(category.Code, pattern, "\\"));
        }

        // B3: ToListAsync lấy kết quả từ SQLite. await đợi truy vấn hoàn tất rồi mới tạo DTO.
        var categories = await query.OrderByDescending(category => category.Id).ToListAsync();
        // B4: Đổi từng Entity sang DTO và trả HTTP 200. Không có kết quả thì trả danh sách rỗng.
        var response = categories.Select(ToResponse).ToList();
        return Ok(response);
    }

    /// <summary>GET theo ID. Đọc SQLite và trả danh mục hoặc HTTP 404.</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<CategoryResponse>> GetById(int id)
    {
        // B1: Nhận ID từ URL. SingleOrDefaultAsync đọc một dòng theo khóa chính hoặc trả null.
        var category = await _dbContext.Categories.AsNoTracking()
            .SingleOrDefaultAsync(category => category.Id == id);

        // B2: ID không tồn tại thì kết thúc với HTTP 404.
        if (category == null)
        {
            return NotFound();
        }

        // B3: Có dữ liệu thì chuyển sang DTO và trả HTTP 200.
        return Ok(ToResponse(category));
    }

    /// <summary>POST nhận dữ liệu form, ghi danh mục mới và trả HTTP 201 hoặc 409 nếu trùng mã.</summary>
    // B3: API ghi còn yêu cầu Admin. User nhận 403 trước khi action chạy.
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<CategoryResponse>> Create(CategoryRequest request)
    {
        // B1: ASP.NET Core đọc JSON vào CategoryRequest và kiểm tra mã, tên, độ dài trước khi gọi action.
        // B2: Tạo Entity, đặt thời điểm tạo theo UTC và chuẩn hóa nội dung từ request.
        var category = new Category();
        category.CreatedAt = DateTime.UtcNow;
        ApplyDetails(category, request.Code, request.Name, request.Description, request.IsActive);
        // B3: Add đánh dấu Entity là bản ghi mới trong DbContext. Dữ liệu chưa được ghi ở bước này.
        _dbContext.Categories.Add(category);

        try
        {
            // B4: SaveChangesAsync gửi INSERT xuống SQLite. Unique index kiểm tra Code trùng ngay lúc ghi.
            await _dbContext.SaveChangesAsync();
        }
        catch (DbUpdateException exception) when (IsUniqueViolation(exception))
        {
            // Code phải định danh duy nhất. SQLite từ chối mã trùng nên API trả HTTP 409.
            return DuplicateCode();
        }

        // B5: Trả HTTP 201 cùng DTO và header Location dẫn tới GET chi tiết.
        return CreatedAtAction(nameof(GetById), new { id = category.Id }, ToResponse(category));
    }

    /// <summary>PUT theo ID để sửa thông tin hoặc chỉ đổi IsActive. Thành công trả HTTP 204.</summary>
    // Task<IActionResult> biểu diễn thao tác bất đồng bộ trả về một kết quả HTTP.
    // B3: API ghi còn yêu cầu Admin. User nhận 403 trước khi action chạy.
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, CategoryUpdateRequest request)
    {
        // B1: Nhận ID từ URL và DTO từ JSON. ASP.NET Core kiểm tra request trước khi gọi action.
        // B2: FindAsync tìm theo khóa chính và cho DbContext theo dõi bản ghi để có thể lưu thay đổi.
        var category = await _dbContext.Categories.FindAsync(id);

        if (category == null)
        {
            // Dừng với HTTP 404 vì không có danh mục để cập nhật.
            return NotFound();
        }

        // B3: Phân biệt thao tác công tắc với thao tác sửa thông tin danh mục.
        if (request.IsStatusOnly)
        {
            // Chỉ đổi IsActive. Khi tắt, bản ghi vẫn còn với cùng ID để có thể bật lại.
            category.IsActive = request.IsActive.GetValueOrDefault();
        }
        else
        {
            // Sửa đầy đủ cần mã và tên hợp lệ. Giữ nguyên ID và ngày tạo.
            ApplyDetails(category, request.Code!, request.Name!, request.Description, request.IsActive ?? true);
        }

        // B4: Ghi thay đổi xuống SQLite và chờ kết quả trước khi trả phản hồi.
        try
        {
            await _dbContext.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            // Bản ghi không còn cập nhật được sau khi đã đọc. Action trả HTTP 404.
            return NotFound();
        }
        catch (DbUpdateException exception) when (IsUniqueViolation(exception))
        {
            // Mã mới đã được dùng ở bản ghi khác. Trả HTTP 409.
            return DuplicateCode();
        }

        // B5: Trả HTTP 204 khi lưu thành công. Phản hồi này không có body.
        return NoContent();
    }

    /// <summary>Gán và chuẩn hóa thông tin request vào Entity đang xử lý.</summary>
    private static void ApplyDetails(Category category, string code, string name, string? description, bool isActive)
    {
        category.Code = code.Trim();
        category.Name = name.Trim();
        category.IsActive = isActive;

        if (string.IsNullOrWhiteSpace(description))
        {
            category.Description = null;
        }
        else
        {
            category.Description = description.Trim();
        }
    }

    /// <summary>Chuyển Entity sang DTO để trả JSON cho frontend.</summary>
    private static CategoryResponse ToResponse(Category category)
    {
        return new CategoryResponse(
            category.Id, category.Code, category.Name, category.Description, category.IsActive, category.CreatedAt);
    }

    /// <summary>Tạo phản hồi HTTP 409 khi unique index từ chối mã trùng.</summary>
    private ObjectResult DuplicateCode()
    {
        return Problem(statusCode: StatusCodes.Status409Conflict, title: "Mã danh mục đã tồn tại.");
    }

    /// <summary>Nhận lỗi lưu và kiểm tra mã lỗi ràng buộc duy nhất của SQLite.</summary>
    private static bool IsUniqueViolation(DbUpdateException exception)
    {
        var sqliteException = exception.InnerException as SqliteException;
        return sqliteException != null && sqliteException.SqliteExtendedErrorCode == SqliteUniqueConstraintError;
    }
}

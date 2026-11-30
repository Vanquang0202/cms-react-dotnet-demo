namespace CategoryDemo.Api.Entities;

// Entity được EF Core lưu vào bảng Categories. Id là khóa chính.
public sealed class Category
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    // Dấu ? cho phép mô tả là null khi người dùng để trống.
    public string? Description { get; set; }
    // false là ngừng hoạt động. Bản ghi vẫn tồn tại để có thể bật lại.
    public bool IsActive { get; set; }
    // Thời điểm tạo được gán theo UTC khi thêm danh mục.
    public DateTime CreatedAt { get; set; }
}

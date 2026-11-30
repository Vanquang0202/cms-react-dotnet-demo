using System.ComponentModel.DataAnnotations;

namespace CategoryDemo.Api.DTOs;

// DTO cho POST. Các attribute mô tả điều kiện ASP.NET Core kiểm tra trên JSON đầu vào.
public sealed class CategoryRequest
{
    [Required, StringLength(100)]
    public string Code { get; set; } = string.Empty;

    [Required, StringLength(200)]
    public string Name { get; set; } = string.Empty;

    [StringLength(1000)]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;
}

// DTO cho PUT. Request có thể gửi đầy đủ thông tin hoặc chỉ gửi IsActive để bật/tắt.
public sealed class CategoryUpdateRequest : IValidatableObject
{
    [StringLength(100)]
    public string? Code { get; set; }

    [StringLength(200)]
    public string? Name { get; set; }

    [StringLength(1000)]
    public string? Description { get; set; }

    public bool? IsActive { get; set; }

    // Các trường mô tả đều null và IsActive có giá trị thì xử lý theo nhánh bật/tắt.
    public bool IsStatusOnly
    {
        get
        {
            return Code == null && Name == null && Description == null && IsActive.HasValue;
        }
    }

    /// <summary>ASP.NET Core gọi khi kiểm tra PUT. Trả danh sách lỗi theo từng trường.</summary>
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        var errors = new List<ValidationResult>();

        // B1: Request bật/tắt được phép bỏ qua mã và tên.
        if (IsStatusOnly)
        {
            return errors;
        }

        // B2: Request sửa đầy đủ phải có mã và tên. Trả lỗi theo tên trường để FE hiển thị.
        if (string.IsNullOrWhiteSpace(Code))
        {
            errors.Add(new ValidationResult("Nhập mã danh mục.", new[] { nameof(Code) }));
        }

        if (string.IsNullOrWhiteSpace(Name))
        {
            errors.Add(new ValidationResult("Nhập tên danh mục.", new[] { nameof(Name) }));
        }

        return errors;
    }
}

// DTO xuất ra JSON khi đọc hoặc tạo danh mục.
public sealed record CategoryResponse(
    int Id, string Code, string Name, string? Description, bool IsActive, DateTime CreatedAt);

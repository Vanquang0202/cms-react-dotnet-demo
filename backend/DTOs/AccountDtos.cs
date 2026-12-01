using System.ComponentModel.DataAnnotations;

namespace CategoryDemo.Api.DTOs;

// Dữ liệu đăng ký và đăng nhập. DTO không nhận vai trò từ client.
public sealed class AccountRequest
{
    [Required, EmailAddress, StringLength(256)]
    public string Email { get; set; } = "";
    [Required, StringLength(128)]
    public string Password { get; set; } = "";
}

// Chỉ trả thông tin cần để React hiển thị phiên và quyền.
public sealed record AccountResponse(string Id, string Email, bool IsAdmin);

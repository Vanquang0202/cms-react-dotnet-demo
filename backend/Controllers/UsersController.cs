using CategoryDemo.Api.Data;
using CategoryDemo.Api.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace CategoryDemo.Api.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = "Admin")]
public sealed class UsersController : ControllerBase
{
    private readonly CategoryDbContext _db;
    private readonly UserManager<IdentityUser> _users;

    /// <summary>Nhận DbContext và UserManager từ DI để lưu tài khoản mới.</summary>
    public UsersController(CategoryDbContext db, UserManager<IdentityUser> users)
    {
        _db = db;
        _users = users;
    }

    /// <summary>Admin gửi email và mật khẩu. Trả 201 với tài khoản User đã tạo.</summary>
    [HttpPost]
    public async Task<IActionResult> Create(AccountRequest request)
    {
        // B1: Middleware trả 401 khi thiếu phiên hoặc 403 khi tài khoản không có role Admin.
        // B2: Nếu qua kiểm tra quyền và CSRF, dùng cùng logic tạo User như đăng ký.
        var result = await AccountCreation.CreateUserAsync(_db, _users, request);
        return StatusCode(result.Status, result.Body);
    }
}

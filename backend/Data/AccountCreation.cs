using CategoryDemo.Api.DTOs;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CategoryDemo.Api.Data;

// Dùng chung cho đăng ký và Admin tạo User. Identity tự hash mật khẩu.
internal static class AccountCreation
{
    /// <summary>Nhận email và mật khẩu đã qua binding, tạo tài khoản User và trả 201 hoặc lỗi validation/trùng.</summary>
    internal static async Task<(int Status, object Body)> CreateUserAsync(
        CategoryDbContext db, UserManager<IdentityUser> users, AccountRequest request)
    {
        // B1: Tạo User và gán role trong một transaction để tránh tài khoản thiếu role.
        await using var transaction = await db.Database.BeginTransactionAsync();
        var email = request.Email.Trim();
        var user = new IdentityUser { UserName = email, Email = email };
        IdentityResult result;
        try
        {
            result = await users.CreateAsync(user, request.Password);
        }
        catch (DbUpdateException exception) when (
            exception.InnerException is Microsoft.Data.Sqlite.SqliteException { SqliteExtendedErrorCode: 2067 })
        {
            return (409, new { title = "Tài khoản đã tồn tại." });
        }

        // B2: Identity kiểm tra trùng tài khoản và quy tắc mật khẩu.
        if (!result.Succeeded)
        {
            if (result.Errors.Any(error => error.Code == "DuplicateUserName" || error.Code == "DuplicateEmail"))
                return (409, new { title = "Tài khoản đã tồn tại." });

            return (400, new { title = "Tài khoản không hợp lệ.", errors = new
            {
                account = result.Errors.Select(error => error.Description).ToArray()
            } });
        }

        // B3: Role do server chọn. Commit chỉ khi cả hai thao tác thành công.
        var roleResult = await users.AddToRoleAsync(user, "User");
        if (!roleResult.Succeeded)
            return (500, new { title = "Không thể gán vai trò cho tài khoản." });

        await transaction.CommitAsync();
        return (201, new AccountResponse(user.Id, email, false));
    }
}

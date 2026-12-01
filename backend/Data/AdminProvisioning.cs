using Microsoft.AspNetCore.Identity;

namespace CategoryDemo.Api.Data;

internal static class AdminProvisioning
{
    /// <summary>Lệnh local đọc bí mật từ cấu hình, tạo Admin mới rồi thoát trước khi mở HTTP.</summary>
    internal static async Task CreateAsync(IServiceProvider services, IConfiguration configuration)
    {
        // B1: Đọc bí mật từ môi trường hoặc User Secrets, không in email hay mật khẩu.
        var email = configuration["DemoAdmin:Email"]?.Trim();
        var password = configuration["DemoAdmin:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException("Thiếu DemoAdmin:Email hoặc DemoAdmin:Password.");

        // B2: Chỉ tạo tài khoản mới. Không nâng quyền tài khoản đã đăng ký.
        var db = services.GetRequiredService<CategoryDbContext>();
        var users = services.GetRequiredService<UserManager<IdentityUser>>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        if (await users.FindByEmailAsync(email) != null)
            throw new InvalidOperationException("Email đã tồn tại. Không thay đổi quyền tài khoản cũ.");

        var user = new IdentityUser { UserName = email, Email = email };
        var created = await users.CreateAsync(user, password);
        if (!created.Succeeded)
            throw new InvalidOperationException("Không tạo được Admin. Kiểm tra quy tắc mật khẩu và email.");

        // B3: Gán role rồi lưu transaction. Nếu lỗi, tài khoản mới cũng được hoàn tác.
        var assigned = await users.AddToRoleAsync(user, "Admin");
        if (!assigned.Succeeded)
            throw new InvalidOperationException("Không gán được role Admin. Kiểm tra migration.");

        await transaction.CommitAsync();
        Console.WriteLine("Đã tạo tài khoản Admin.");
    }
}

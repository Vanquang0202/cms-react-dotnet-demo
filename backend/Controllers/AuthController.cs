using CategoryDemo.Api.Data;
using CategoryDemo.Api.DTOs;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CategoryDemo.Api.Controllers;

[ApiController]
[Route("api/auth")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AuthController : ControllerBase
{
    private readonly CategoryDbContext _db;
    private readonly UserManager<IdentityUser> _users;
    private readonly SignInManager<IdentityUser> _signIn;

    /// <summary>ASP.NET Core truyền DbContext và các dịch vụ Identity để quản lý tài khoản và phiên.</summary>
    public AuthController(CategoryDbContext db, UserManager<IdentityUser> users, SignInManager<IdentityUser> signIn)
    {
        _db = db;
        _users = users;
        _signIn = signIn;
    }

    /// <summary>React lấy request token trước thao tác ghi. Framework cũng đặt cookie CSRF tương ứng.</summary>
    [HttpGet("csrf")]
    [AllowAnonymous]
    public IActionResult Csrf([FromServices] IAntiforgery antiforgery)
    {
        var tokens = antiforgery.GetAndStoreTokens(HttpContext);
        return Ok(new { token = tokens.RequestToken });
    }

    /// <summary>Đăng ký công khai. Nhận email và mật khẩu, trả tài khoản User hoặc lỗi.</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting("account")]
    public async Task<IActionResult> Register(AccountRequest request)
    {
        // B1: Model binding và bộ lọc CSRF kiểm tra trước action.
        // B2: Identity tạo tài khoản với role User đã cố định ở server.
        var result = await AccountCreation.CreateUserAsync(_db, _users, request);
        return StatusCode(result.Status, result.Body);
    }

    /// <summary>Nhận thông tin đăng nhập từ React. Đúng thì cấp cookie, sai thì trả 401.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("account")]
    public async Task<IActionResult> Login(AccountRequest request)
    {
        // B1: Tìm bằng username chuẩn hóa. Ở demo username chính là email.
        // B2: Identity so mật khẩu với hash và khóa tạm sau nhiều lần sai.
        var result = await _signIn.PasswordSignInAsync(
            request.Email.Trim(), request.Password, isPersistent: false, lockoutOnFailure: true);
        if (!result.Succeeded)
            return Unauthorized(new { title = "Không đăng nhập được. Kiểm tra thông tin hoặc thử lại sau." });

        // B3: SignInManager đã phát hành cookie phiên. Frontend kiểm tra phiên qua GET session.
        return NoContent();
    }

    /// <summary>Khi tải hoặc refresh trang, trả tài khoản từ cookie đã xác thực. Thiếu phiên trả 401.</summary>
    [Authorize]
    [HttpGet("session")]
    public IActionResult Session()
    {
        var id = _users.GetUserId(User);
        if (id == null)
            return Unauthorized();

        return Ok(new AccountResponse(id, User.Identity?.Name ?? "", User.IsInRole("Admin")));
    }

    /// <summary>React gọi khi đăng xuất. Thu hồi các cookie cũ của tài khoản rồi trả 204.</summary>
    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        // B1: Tìm tài khoản từ vé Identity đang dùng.
        var user = await _users.GetUserAsync(User);
        if (user == null)
            return Unauthorized();

        // B2: Đổi security stamp để vé cũ không qua được lần kiểm tra tiếp theo.
        var updated = await _users.UpdateSecurityStampAsync(user);
        if (!updated.Succeeded)
            return Problem(title: "Không thu hồi được phiên. Hãy thử lại.");

        // B3: Yêu cầu trình duyệt xóa cookie hiện tại.
        await _signIn.SignOutAsync();
        return NoContent();
    }
}

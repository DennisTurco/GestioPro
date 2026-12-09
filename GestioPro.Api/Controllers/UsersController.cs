using GestioPro.Common.DTOs;
using GestioPro.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace GestioPro.Api.Controllers;

[ApiController]
[Route("api/v1/users")]
public class UsersController(IUserService userService) : ControllerBase
{
    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userId =
            User.FindFirst(ClaimTypes.NameIdentifier)?.Value ??
            User.FindFirst("sub")?.Value;

        if (!Guid.TryParse(userId, out var guid))
        {
            await userService.LogUnauthorizedAsync(guid);
            return Unauthorized();
        }

        var user = await userService.LoginByIdAsync(guid);

        if (user is null)
            return NotFound();

        return Ok(user);
    }

    [Authorize]
    [HttpGet("logout")]
    public async Task<IActionResult> Logout()
    {
        var userId =
            User.FindFirst(ClaimTypes.NameIdentifier)?.Value ??
            User.FindFirst("sub")?.Value;

        if (!Guid.TryParse(userId, out var guid))
            await userService.LogUnauthorizedAsync(guid);

        await userService.LogoutAsync(guid);

        return Ok();
    }

    /// <summary>
    /// Return all users
    /// </summary>
    /// <returns>Complete list of users</returns>
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var result = await userService.GetAllAsync();
        return Ok(result);
    }

    /// <summary>
    /// Returns a user by ID
    /// </summary>
    /// <param name="id">User ID</param>
    /// <returns>The requested user</returns>
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var result = await userService.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    /// <summary>
    /// Create a new user (Admin only — public self-registration is POST /auth/register)
    /// </summary>
    /// <param name="dto">User information</param>
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] UserRequestDTO dto)
    {
        await userService.CreateAsync(dto);
        return StatusCode(StatusCodes.Status201Created);
    }

    /// <summary>
    /// Update a user's own profile (username/email/name/surname). Callers may only
    /// update themselves; Admins should use PUT /{id}/force to edit other users.
    /// </summary>
    /// <param name="id">User ID</param>
    /// <param name="dto">User information</param>
    [Authorize]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UserUpdateDTO dto)
    {
        var callerId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!User.IsInRole("Admin") && callerId != id.ToString())
            return Forbid();

        var updated = await userService.UpdateAsync(id, dto);

        if (updated is null)
            return NotFound();

        return Ok(updated);
    }

    /// <summary>
    /// Update a user by admin
    /// </summary>
    /// <param name="id">User ID</param>
    /// <param name="dto">User information</param>
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:guid}/force")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UserRequestDTO dto)
    {
        var updated = await userService.UpdateForceAsync(id, dto);

        if (updated is null)
            return NotFound();

        return Ok(updated);
    }

    public record ChangePasswordRequest(string OldPassword, string NewPassword);

    /// <summary>
    /// Update user password - Simple password change from the user
    /// </summary>
    /// <param name="id">User ID</param>
    /// <param name="changePasswordRequest">Old password and the new password</param>
    [Authorize]
    [HttpPut("{id:guid}/change-password")]
    public async Task<IActionResult> UpdatePassword(Guid id, [FromBody] ChangePasswordRequest changePasswordRequest)
    {
        var callerId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (callerId != id.ToString())
            return Forbid();

        var updated = await userService.UpdatePasswordAsync(id, changePasswordRequest.OldPassword, changePasswordRequest.NewPassword);

        if (updated is null)
            return NotFound();

        return Ok(updated);
    }

    /// <summary>
    /// Update user password - Forced admin update
    /// </summary>
    /// <param name="id">User ID</param>
    /// <param name="password">New password</param>s
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:guid}/change-password-forced")]
    public async Task<IActionResult> UpdatePasswordForced(Guid id, [FromBody] string password)
    {
        var updated = await userService.UpdatePasswordForcedAsync(id, password);

        if (updated is null)
            return NotFound();

        return Ok(updated);
    }

    /// <summary>
    /// Delete a user (Admin only)
    /// </summary>
    /// <param name="id">User ID</param>
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await userService.DeleteAsync(id);
        return NoContent();
    }
}

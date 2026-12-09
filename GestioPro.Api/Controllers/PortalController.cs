using System.Security.Claims;
using GestioPro.Common.Enums;
using GestioPro.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GestioPro.Api.Controllers;

[ApiController]
[Route("api/v1/portal")]
[Authorize(Roles = nameof(UserRole.Customer))]
public class PortalController(IPortalService portalService) : ControllerBase
{
    /// <summary>
    /// Returns the dashboard of the customer linked to the logged user
    /// </summary>
    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard()
    {
        // the customer always comes from the token, never from an id sent by the client
        if (!Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
            return Unauthorized();

        var result = await portalService.GetDashboardAsync(userId);
        return result is null ? NotFound() : Ok(result);
    }

    /// <summary>
    /// Sends a contract request (renewal if the customer already has one, new otherwise)
    /// </summary>
    [HttpPost("contract-request")]
    public async Task<IActionResult> RequestContract()
    {
        // the customer always comes from the token, never from an id sent by the client
        if (!Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
            return Unauthorized();

        var sent = await portalService.RequestContractAsync(userId);
        return sent ? NoContent() : NotFound();
    }
}

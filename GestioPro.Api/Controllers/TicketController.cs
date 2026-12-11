using System.Security.Claims;
using GestioPro.Common.DTOs;
using GestioPro.Common.Enums;
using GestioPro.Common.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace GestioPro.Api.Controllers;

[ApiController]
[Route("api/v1/tickets")]
public class TicketController(ITicketService ticketService) : ControllerBase
{
    /// <summary>
    /// Return all tickets
    /// </summary>
    /// <returns>Complete list of tickets</returns>
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var result = await ticketService.GetAllAsync();
        return Ok(result);
    }

    /// <summary>
    /// Return all tickets by customer
    /// </summary>
    /// <returns>Customer list of tickets</returns>
    /// <param name="customerId">Customer Id</param>
    [HttpGet("customer/{customerId:long}")]
    public async Task<IActionResult> GetAllByCustomer(long customerId)
    {
        var result = await ticketService.GetAllByCustomerIdAsync(customerId);
        return Ok(result);
    }

    /// <summary>
    /// Returns a ticket by ID
    /// </summary>
    /// <param name="id">Ticket ID</param>
    /// <returns>The requested ticket</returns>
    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await ticketService.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    /// <summary>
    /// Create a new ticket
    /// </summary>
    /// <param name="dto">Ticket information</param>
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] TicketRequestDTO dto)
    {
        // who opens the ticket always comes from the token, never from the body
        if (!Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
            return Unauthorized();

        var created = await ticketService.CreateAsync(dto with { RequestingUserId = userId });
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    /// <summary>
    /// Update a ticket
    /// </summary>
    /// <param name="id">Ticket ID</param>
    /// <param name="dto">Ticket information</param>
    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, [FromBody] TicketRequestDTO dto)
    {
        var updated = await ticketService.UpdateAsync(id, dto);

        if (updated is null)
            return NotFound();

        return Ok(updated);
    }

    /// <summary>
    /// Update a ticket status
    /// </summary>
    /// <param name="id">Ticket ID</param>
    /// <param name="status">New ticket status</param>
    [HttpPatch("{id:long}/status")]
    public async Task<IActionResult> UpdateStatus(long id, [FromBody] TicketStatus status)
    {
        var updated = await ticketService.UpdateStatusAsync(id, status);

        if (updated is null)
            return NotFound();

        return Ok(updated);
    }
}

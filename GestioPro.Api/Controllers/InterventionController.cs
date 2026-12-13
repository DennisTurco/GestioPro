using GestioPro.Common.DTOs;
using GestioPro.Common.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace GestioPro.Api.Controllers;

[ApiController]
[Route("api/v1/interventions")]
public class InterventionController(IInterventionService interventionService) : ControllerBase
{
    /// <summary>
    /// Return all interventions
    /// </summary>
    /// <returns>Complete list of interventions</returns>
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var result = await interventionService.GetAllAsync();
        return Ok(result);
    }

    /// <summary>
    /// Return all interventions by customer
    /// </summary>
    /// <param name="customerId">Customer Id</param>
    /// <returns>Customer list of interventions</returns>
    [HttpGet("customer/{customerId:long}")]
    public async Task<IActionResult> GetAllByCustomer(long customerId)
    {
        var result = await interventionService.GetAllByCustomerIdAsync(customerId);
        return Ok(result);
    }

    /// <summary>
    /// Returns a intervention by ID
    /// </summary>
    /// <param name="id">Intervention ID</param>
    /// <returns>The requested intervention</returns>
    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await interventionService.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    /// <summary>
    /// Create a new intervention
    /// </summary>
    /// <param name="dto">Intervention information</param>
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] InterventionRequestDTO dto)
    {
        var created = await interventionService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    /// <summary>
    /// Complete the intervention
    /// </summary>
    /// <param name="id">Intervention ID</param>
    [HttpPatch("{id:long}/complete")]
    public async Task<IActionResult> Complete(long id)
    {
        var updated = await interventionService.CompleteAsync(id);
        return Ok(updated);
    }

    /// <summary>
    /// Update a intervention
    /// </summary>
    /// <param name="id">intervention ID</param>
    /// <param name="notes">Intervention notes</param>
    [HttpPatch("{id:long}/notes")]
    public async Task<IActionResult> UpdateNotes(long id, [FromBody] string notes)
    {
        var updated = await interventionService.UpdateNotesAsync(id, notes);
        return Ok(updated);
    }
}

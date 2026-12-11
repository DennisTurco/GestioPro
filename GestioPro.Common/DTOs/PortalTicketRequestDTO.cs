using System.ComponentModel.DataAnnotations;
using GestioPro.Common.Enums;

namespace GestioPro.Common.DTOs;

/// <summary>
/// Ticket opened by a customer from the portal: customer and requesting user come from the token
/// </summary>
public record PortalTicketRequestDTO(
    [Required, MaxLength(50)] string Summary,
    [Required, MaxLength(1000)] string Description,
    [Required] TicketUrgency TicketUrgency
);

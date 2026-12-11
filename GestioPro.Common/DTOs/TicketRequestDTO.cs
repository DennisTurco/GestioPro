using System.ComponentModel.DataAnnotations;
using GestioPro.Common.Enums;

namespace GestioPro.Common.DTOs;

public record TicketRequestDTO(
    long CustomerId,
    Guid RequestingUserId,
    Guid? AssignedUserId,
    [Required] string Summary,
    [MaxLength(1000)] string Description,
    [MaxLength(1000)] string? Notes,
    [MaxLength(1000)] string? ResolvingNotes,
    [Required] TicketStatus TicketStatus,
    [Required] TicketUrgency TicketUrgency,
    DateTimeOffset CreatedDate,
    DateTimeOffset? ResolutionDate,
    DateTimeOffset LastUpdateDate,
    [Range(0, float.MaxValue)] decimal? TicketCostAmount,
    bool UnderContract
);

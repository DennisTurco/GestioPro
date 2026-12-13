using GestioPro.Common.Enums;

namespace GestioPro.Common.DTOs;

public record PortalDashboardDTO(
    string Name,
    string Surname,
    string? CompanyName,
    string Email,
    string Phone,
    string? Address,
    string? City,
    string? Province,
    PortalContractDTO? Contract,
    List<PortalProductDTO> SuggestedProducts,
    List<PortalTicketDTO> OpenedTickets,
    PortalInterventionDTO? InterventionInProgress
);

public record PortalContractDTO(string Title, string Number, DateOnly EndDate, string Status);

public record PortalProductDTO(long Id, string Name, string? Description, ItemType ItemType);

public record PortalTicketDTO(long Id, string Summary, TicketStatus TicketStatus);

public record PortalInterventionDTO(long Id, DateTimeOffset StartDate, string OperatorFullName);

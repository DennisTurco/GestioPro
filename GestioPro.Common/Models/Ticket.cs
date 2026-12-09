using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using GestioPro.Common.Enums;

namespace GestioPro.Common.Models;

[Table("tickets")]
public class Ticket
{
    [Key]
    public long Id { get; set; }

    [Required]
    public long CustomerId { get; set; } // the customer linked to the ticket

    [Required]
    public Guid RequestingUserId { get; set; } // who created the ticket

    public Guid? AssignedUserId { get; set; } // who is taking care of the ticket

    [ForeignKey(nameof(CustomerId))]
    public Customer Customer { get; set; } = null!;

    [ForeignKey(nameof(RequestingUserId))]
    public User RequestingUser { get; set; } = null!;

    [ForeignKey(nameof(AssignedUserId))]
    public User? AssignedUser { get; set; }

    [Required]
    [MaxLength(50)]
    public required string Summary { get; set; }

    [Required]
    [MaxLength(1000)]
    public required string Description { get; set; }

    [MaxLength(1000)]
    public string? Notes { get; set; }

    [MaxLength(1000)]
    public string? ResolvingNotes { get; set; }

    [Required]
    public TicketStatus TicketStatus { get; set; }

    [Required]
    public TicketUrgency TicketUrgency { get; set; }

    [Required]
    public DateTimeOffset CreatedDate { get; set; }

    public DateTimeOffset? ResolutionDate { get; set; }

    [Required]
    public DateTimeOffset LastUpdateDate { get; set; }

    public decimal? TicketCostAmount { get; set; }

    public bool UnderContract { get; set; }
}

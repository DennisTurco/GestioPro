using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace GestioPro.Common.Models;

[Table("interventions")]
public class Intervention
{
    [Key]
    public long Id { get; set; }

    public long? TicketId { get; set; }

    [Required]
    public long CustomerId { get; set; }

    [Required]
    public Guid AssignedUserId { get; set; }

    [ForeignKey(nameof(TicketId))]
    public Ticket? Ticket { get; set; }

    [ForeignKey(nameof(CustomerId))]
    public Customer Customer { get; set; } = null!;

    [ForeignKey(nameof(AssignedUserId))]
    public User AssignedUser { get; set; } = null!;

    [MaxLength(1000)]
    public string? Notes { get; set; }

    [Required]
    public DateTimeOffset StartDate { get; set; }

    public DateTimeOffset? EndDate { get; set; }
}

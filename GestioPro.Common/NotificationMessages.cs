using GestioPro.Common.DTOs;

namespace GestioPro.Common;

public static class NotificationMessages
{
    public static NotificationRequestDTO UserForceUpdate
        => new("Aggiornamento Utente", "Il tuo utente è stato aggiornato forzatamente da un admin di sistema");

    public static NotificationRequestDTO UserPasswordForceUpdate
        => new("Aggiornamento Utente", "La password del tuo utente è stata aggiornata forzatamente da un admin di sistema");

    public static NotificationRequestDTO ContractRenewed(string contractTitle, string number, DateOnly endDate, string customerFullName)
        => new("Contratto rinnovato", $"Il contratto '{contractTitle}' ({number}) del cliente '{customerFullName}' è stato rinnovato fino al {FormatDate(endDate)}!");

    public static NotificationRequestDTO ContractRenewedToCustomer(string contractTitle, string number, DateOnly endDate)
        => new("Contratto rinnovato", $"Il contratto '{contractTitle}' ({number}) è stato rinnovato con successo fino al {FormatDate(endDate)}!");

    public static NotificationRequestDTO ContractExpiration(string contractTitle, string number, DateOnly endDate, string customerFullName)
        => new("Contratto in scadenza", $"Il contratto '{contractTitle}' ({number}) del cliente '{customerFullName}' è in scadenza. Scadenza prevista in data {FormatDate(endDate)}", SendEmail: true);

    public static NotificationRequestDTO ContractExpirationToCustomer(string contractTitle, string number, DateOnly endDate)
        => new("Contratto in scadenza", $"Il contratto '{contractTitle}' ({number}) è in scadenza. Scadenza prevista in data {FormatDate(endDate)}. Contatta l'assistenza per rinnovarlo", SendEmail: true);

    public static NotificationRequestDTO NewUserCreated(string email, string password)
        => new("Nuova utenza creata", $"Ti abbiamo creato una nuova utenza per accedere al gestionale:\nEmail: {email}\nPassword: {password}\nTi consigliamo di cambiare password dopo il primo accesso.\nPer qualsiasi problema non esitare a contattarci.");

    public static NotificationRequestDTO RenewContractRequest(string contractTitle, string number, DateOnly endDate, string customerFullName, string? companyName)
        => new("Richiesta di rinnovo contratto", $"Il cliente {CustomerInfoDetails(customerFullName, companyName)} ha richiesto informazioni per rinnovare il contratto attuale '{contractTitle}' ({number}) con scadenza prevista in data {FormatDate(endDate)}.");

    public static NotificationRequestDTO NewContractRequest(string customerFullName, string? companyName)
        => new("Richiesta di stipula contratto", $"Il cliente {CustomerInfoDetails(customerFullName, companyName)} ha richiesto informazioni per stipulare un nuovo contratto.");

    public static NotificationRequestDTO NewTicketRequest(string customerFullName, string? companyName, string ticketSummary, DateOnly creationDate)
        => new("Nuovo Ticket aperto", $"Il cliente {CustomerInfoDetails(customerFullName, companyName)} ha aperto un nuovo ticket '{ticketSummary}' in data {FormatDate(creationDate)}");

    public static NotificationRequestDTO TicketCompleted(long ticketId, string ticketSummary, DateOnly date)
    => new("Nuovo Ticket aperto", $"Il ticket '{ticketSummary}' di numero #{ticketId} è stato risolto con successo dalla nostra assistenza in data {FormatDate(date)}");

    private static string CustomerInfoDetails(string customerFullName, string? companyName)
        => $"{customerFullName}{(string.IsNullOrWhiteSpace(companyName) ? "" : " (dell'azienda " + companyName + ")")}";

    private static string FormatDate(DateOnly date)
        => $"{date.Day}/{date.Month}/{date.Year}";
}

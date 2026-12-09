using GestioPro.Common.DTOs;

namespace GestioPro.Common;

public static class NotificationMessages
{
    public static NotificationRequestDTO UserForceUpdate
        => new("Aggiornamento Utente", "Il tuo utente è stato aggiornato forzatamente da un admin di sistema");

    public static NotificationRequestDTO UserPasswordForceUpdate
        => new("Aggiornamento Utente", "La password del tuo utente è stata aggiornata forzatamente da un admin di sistema");

    public static NotificationRequestDTO ContractRenewed(string contractTitle, string number, DateOnly endDate, string customerFullName)
        => new("Contratto rinnovato", $"Il contratto '{contractTitle}' ({number}) del cliente '{customerFullName}' è stato rinnovato fino al {endDate.Day}/{endDate.Month}/{endDate.Year}!");

    public static NotificationRequestDTO ContractRenewedToCustomer(string contractTitle, string number, DateOnly endDate)
        => new("Contratto rinnovato", $"Il contratto '{contractTitle}' ({number}) è stato rinnovato con successo fino al {endDate.Day}/{endDate.Month}/{endDate.Year}!");

    public static NotificationRequestDTO ContractExpiration(string contractTitle, string number, DateOnly endDate, string customerFullName)
        => new("Contratto in scadenza", $"Il contratto '{contractTitle}' ({number}) del cliente '{customerFullName}' è in scadenza. Scadenza prevista in data {endDate.Day}/{endDate.Month}/{endDate.Year}", SendEmail: true);

    public static NotificationRequestDTO ContractExpirationToCustomer(string contractTitle, string number, DateOnly endDate)
        => new("Contratto in scadenza", $"Il contratto '{contractTitle}' ({number}) è in scadenza. Scadenza prevista in data {endDate.Day}/{endDate.Month}/{endDate.Year}. Contatta l'assistenza per rinnovarlo", SendEmail: true);

    public static NotificationRequestDTO NewUserCreated(string email, string password)
        => new("Nuova utenza creata", $"Ti abbiamo creato una nuova utenza per accedere al gestionale:\nEmail: {email}\nPassword: {password}\nTi consigliamo di cambiare password dopo il primo accesso.\nPer qualsiasi problema non esitare a contattarci.");

    public static NotificationRequestDTO RenewContractRequest(string contractTitle, string number, DateOnly endDate, string customerFullName, string? companyName)
        => new("Richiesta di rinnovo contratto", $"Il cliente {customerFullName}{(string.IsNullOrWhiteSpace(companyName) ? "" : " (dell'azienda " + companyName + ")")} ha richiesto informazioni per rinnovare il contratto attuale '{contractTitle}' ({number}) con scadenza prevista in data {endDate.Day}/{endDate.Month}/{endDate.Year}.");

    public static NotificationRequestDTO NewContractRequest(string customerFullName, string? companyName)
        => new("Richiesta di stipula contratto", $"Il cliente {customerFullName}{(string.IsNullOrWhiteSpace(companyName) ? "" : " (dell'azienda " + companyName + ")")} ha richiesto informazioni per stipulare un nuovo contratto.");
}

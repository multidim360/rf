# La Ruota

Versione 1.8

## Indirizzi
- Gioco (TV): https://multidim360.github.io/rf/
- Prova TV + 3 giocatori: https://multidim360.github.io/rf/?test
- Admin tabelloni: https://multidim360.github.io/rf/?admin

## GitHub
1. Add file > Upload files: trascina tutto il contenuto dello zip (file e cartelle), poi Commit changes.
2. Settings > Pages > Deploy from a branch > main > /(root) > Save.

## Firebase (progetto ruotafortuna-12ea9)
1. Authentication > Inizia > Email/Password > Abilita.
2. Utenti > Aggiungi utente: `admin@ruota.app`, password a scelta (almeno 6 caratteri).
3. Copia l'UID dell'utente.
4. Realtime Database > Regole: incolla, metti il tuo UID nei due punti e premi Pubblica.

```json
{
  "rules": {
    "rooms": { "$code": { ".read": true, ".write": "$code.length === 6" } },
    "categories": { ".read": true, ".write": "auth != null && auth.uid === 'IL_TUO_UID'" },
    "classifica": {
      ".read": true,
      "$id": { ".write": "!data.exists() || (auth != null && auth.uid === 'IL_TUO_UID')" }
    }
  }
}
```

## Problemi durante la partita
- Telefono: riaprendo il link rientra da solo; con un altro telefono usare lo stesso nome.
- Se si scollega chi ha il turno il gioco va in pausa; in alternativa "Passa turno".
- Cambio TV: prima di creare la partita scrivi la password di recupero. Sulla nuova TV usa "Cambio TV" con codice stanza e password.

## Gioco
- Partita libera dalle categorie, oppure "Gioca una partita completa" (scaletta biblica).
- Chi risolve aggiunge al totale bonus + parziale; gli altri perdono il parziale.
- Ultimo Round: un giro, lettere +1000, 10 secondi per risolvere.
- Finale del campione: 3 tabelloni in 120 secondi, buste verdi, classifica.
- Tabelloni nuovi: da `?admin`, "Salva online".

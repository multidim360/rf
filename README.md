# La Ruota

Versione 7.0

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
    "partite": { ".read": true, ".write": "auth != null && auth.uid === 'IL_TUO_UID'" },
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

## Tastiera esterna
Nelle partite tutto con un dispositivo: Menu partita > TastieraEsterna, inquadra il QR. Il telefono diventa telecomando (frecce, OK, tastiera, microfono).

## Gioco
- Se la sai, raddoppi: chi risolve può giocare un tabellone affine (scritto in admin; 10 secondi per accettare, 4 consonanti, 1 vocale, 20 secondi per indovinare) e raddoppiare il parziale.
- Mistero: due spicchi; consonante trovata, poi 1000 a lettera oppure si gira (10000 o Bancarotta).
- Cinema: Stella (prende i parziali avversari) e due Popcorn (il parziale va agli avversari).
- Express: spicchio EXPRESS, 500 per ogni consonante indovinata; poi si può giocare senza ruota, e il primo errore è bancarotta (vale anche per la prima consonante).
- Partita libera dalle categorie, partite salvate (filtrabili per categoria) o scaletta da file.
- Chi risolve aggiunge al totale bonus + parziale; gli altri perdono il parziale.
- Triplete: senza ruota, una lettera alla volta, 1000 a tabellone; chi li vince tutti e tre arriva a 5000. Il terzo è Superfast: per 30 secondi le lettere lampeggiano e spariscono.
- Nel generatore di partite (admin > Partite) si scelgono anche Ultimo Round e Finale.
- Ultimo Round: un giro, lettere +1000, 10 secondi per risolvere.
- Finale del campione: 3 tabelloni in 120 secondi, buste verdi, classifica. Premi (3 estratti a sorte): 100, 200, 500, 1.000, 5.000, 10.000, 50.000, 100.000, 200.000.
- Tabelloni nuovi: da `?admin`, "Salva online".

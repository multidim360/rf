# La Ruota

## Indirizzi
- Gioco (TV): https://multidim360.github.io/rf/
- Prova TV + 3 giocatori: https://multidim360.github.io/rf/?test
- Admin tabelloni: https://multidim360.github.io/rf/?admin

## GitHub
1. Add file > Upload files: trascina tutto il contenuto dello zip (file e cartelle), poi Commit changes.
2. Settings > Pages > Deploy from a branch > main > /(root) > Save.

## Firebase (progetto ruotafortuna-12ea9)
1. Authentication > Inizia > Metodo di accesso > Email/Password > Abilita.
2. Authentication > Utenti > Aggiungi utente: email `admin@ruota.app`, password a scelta (almeno 6 caratteri).
3. Copia l'UID dell'utente (colonna "UID utente").
4. Realtime Database > Regole: incolla, sostituisci IL_TUO_UID e premi Pubblica.

```json
{
  "rules": {
    "rooms": {
      "$code": { ".read": true, ".write": "$code.length === 6" }
    },
    "categories": {
      ".read": true,
      ".write": "auth != null && auth.uid === 'IL_TUO_UID'"
    }
  }
}
```

La configurazione web e gia in `js/firebase-config.js`.
Chi conosce il codice stanza puo modificare quella partita, e le categorie (soluzioni comprese) sono leggibili.

## Tabelloni
Da `?admin`: accedi, compila, premi "Salva online" e ricarica la pagina TV.
In alternativa scarica il JSON, mettilo in `categories/` e aggiorna `categories/index.json`.

## Regole di gioco
- Ruota di 24 spicchi con 3 spazi ciascuno; lo specchio e BANCAROTTA / RADDOPPIA / BANCAROTTA.
- Il Jolly salva da un errore, PASSA o BANCAROTTA; dopo la presa lo spicchio vale 100.
- La soluzione incassa i punti del tabellone (minimo 1000); BANCAROTTA azzera solo quelli.

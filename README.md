# La Ruota

## 1. Firebase
1. In console.firebase.google.com crea un progetto, poi **Realtime Database**.
2. Aggiungi un'app Web e copia la configurazione in `js/firebase-config.js`.
3. In **Regole** incolla:

```json
{ "rules": { "rooms": { "$code": { ".read": true, ".write": "$code.length === 6" } } } }
```

Sono regole di prova: chi conosce il codice stanza può leggere e scrivere quella stanza.
Vanno bene tra amici, non per premi o gare ufficiali.

## 2. Categorie
Apri `editor.html`, scarica il JSON, copialo in `categories/` e aggiorna `categories/index.json`.

## 3. GitHub Pages
Carica il contenuto della cartella nel repository, poi Settings > Pages > Deploy from a branch > main / root.
La TV apre `index.html`; i telefoni usano il QR.

## Modalità test
Apri `index.html?test`: TV e 3 giocatori in un’unica pagina, senza usare Firebase.

## Prova in locale
`python3 -m http.server` e apri http://localhost:8000. Senza configurazione Firebase
i giocatori si simulano in altre schede dello stesso browser.

## Regole di gioco
- Tabellone: 4 righe da 14 caselle.
- La soluzione vale i punti del tabellone (minimo 1000).
- BANCAROTTA azzera solo i punti del tabellone. Il jolly salva da un errore, PASSA o BANCAROTTA.

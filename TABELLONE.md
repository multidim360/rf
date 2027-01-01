# Logica del tabellone

Funzioni in `js/board.js`: `tokenizeBoard(frase)`, `normalizeChar(ch)` (alias `normalizeLetter`), `revealLetter(stato, lettera)`.
Test: `node --test tests/*.test.js`. Esempio: `esempio-tabellone.html`.

## Struttura consigliata di una manche
```json
{
  "id": "manche-1",
  "category": "Luoghi",
  "displayText": "L'ISOLA CHE NON C'È.",
  "playableKey": "LISOLACHENONCE",
  "rows": 4,
  "cols": 14,
  "valid": true,
  "called": [],
  "cells": [{"state": "hidden", "ch": "L", "norm": "L", "row": 1, "col": 1}]
}
```
`playableKey`, `cells` e `valid` si calcolano dalla frase: nei file delle categorie basta continuare a salvare il testo.
`valid` è falso se la frase non entra in 4 righe da 14 caselle.
Stati: `hidden`, `revealed`, `punct`, `apostrophe`; le posizioni senza casella in `cells` sono `empty`.

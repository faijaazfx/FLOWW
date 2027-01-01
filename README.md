# FLOWW
## Rooktest
`python3 -m http.server 8767 & node tests/smoke.mjs` opent elke pagina van de demo (NL en EN) en faalt bij een JavaScript-fout. GitHub draait dezelfde test na elke push (.github/workflows/test.yml).

## Bewaker
Deze opslag is openbaar. `node tests/geheim.mjs` faalt als er iets persoonlijks of geheims in een bestand staat. Persoonlijke gegevens horen alleen in de beveiligde database.

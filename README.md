# Receipt desk for Jeeves

A small working demo made by Dhruv Paleja for the Jeeves AI Engineer role (unsolicited, not affiliated with Jeeves).
It reads an invoice, checks it (sums, tax ID check digits, duplicates), sorts it, matches it to a card swipe, applies one policy everywhere, and only hands it to a person when something breaks.
All invoices, shops, tax IDs and card swipes are made up. The pipeline is in `src/pipeline.js`; the test set in `src/samples.js`.

# Book Section

A personal library for your phone. Catalogue books and literary journals, tag them any way you like, record editions and condition, and keep lists, a reading calendar, a personal ranking and a year in review.

## Use it

Open the app link in Safari (iPhone) or Chrome (Android), then:

- **iPhone:** Share button → *Add to Home Screen*
- **Android:** menu → *Install app* (or *Add to Home screen*)

Everything is saved on your phone. Use **Backup & restore** now and then to keep a backup file somewhere safe.

## Features

- Scan a barcode or type an ISBN; details and cover choices are looked up online
- Covers stored as small pixel images (about 3 KB each)
- Three layouts: big covers, small covers, list
- Free-form tags, filters you can combine, and stickers (♥, Reread me, Partway, Duplicate, Donor, Short read, Signed, 1st edition)
- Edition and condition notes for each copy
- Literary journals: issues, contents and the issues you're still looking for
- Lists, a reading calendar with seasons, months, weeks and lead-ups to reading events, and a year in review you can save as an image
- Share my shelf: a read-only page friends can open to see what they can borrow
- More about a book, fetched only when you open it

## What's inside

- `index.html`: layout and styles
- `words.js`: all the wording, grouped by screen, including theme names
- `app.js`: everything the app does
- `sw.js`: lets the app open offline and keeps cover images
- `vendor/zxing.min.js`: barcode reader ([ZXing](https://github.com/zxing-js/library), Apache 2.0, see `vendor/ZXING-LICENSE`)

Book details, covers and suggestions come from [Open Library](https://openlibrary.org) and Google Books. Facts and connections come from [Wikipedia](https://www.wikipedia.org) and [Wikidata](https://www.wikidata.org).

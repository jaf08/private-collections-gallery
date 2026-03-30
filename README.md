# Private Collection Gallery Setup

This project generates password-protected private gallery pages for the main website using traced Dropbox shared-folder payloads.

Each private collection lives in its own folder, for example:

- [RLS_Noroz_2026](/Users/junaid.fakhruddin/dropbox project/RLS_Noroz_2026)
- [Persian_Heritage_Month](/Users/junaid.fakhruddin/dropbox project/Persian_Heritage_Month)

Each collection folder contains:

- `index.html`: standalone gallery page styled to match the main site
- `generate-gallery-data.mjs`: generator that reads Dropbox payload files
- `gallery-config.json`: collection-specific config like title and `Download All` URL
- `gallery-data.js`: generated runtime data used by the page
- `gallery-data.json`: generated debug/reference output
- `link_folder_entries*.json`: traced Dropbox payload files for that collection

## New Collection

1. Create a new folder for the collection.
2. Copy these files from an existing collection folder:
   - `index.html`
   - `generate-gallery-data.mjs`
   - `gallery-config.json`
3. Update `gallery-config.json`:
   - set `title` to the collection name you want shown on the page
   - set `downloadAllUrl` to the Dropbox parent-folder shared link with `dl=1`
4. Add the traced Dropbox payload files into that same folder using names like:
   - `link_folder_entries.json`
   - `link_folder_entries v1.json`
   - `link_folder_entries v2.json`
   - and so on

## Capture Dropbox Payloads

1. Open the shared Dropbox folder in the browser.
2. Open DevTools and go to `Network`.
3. Filter requests by `link_folder_entries`.
4. Enable `Preserve log`.
5. Reload the page.
6. Scroll until Dropbox finishes loading all folder entries.
7. Save every `link_folder_entries` response body into the collection folder.

Notes:

- Dropbox may paginate the folder, so one JSON file is often not enough.
- Keep collecting until the final payload shows no more pages.
- The generator deduplicates overlapping entries across payload files.

## Download All Link

The traced Dropbox payloads usually expose the web-size subfolder shared link, not necessarily the parent folder you want for zip download.

Because of that, `Download All` is controlled explicitly in `gallery-config.json`.

Use this format:

```json
{
  "title": "Collection Name",
  "downloadAllUrl": "https://www.dropbox.com/scl/fo/...?...&dl=1"
}
```

If Dropbox gives you a shared link with `dl=0`, change it to `dl=1`.

## Generate Gallery Data

From inside the collection folder, run:

```bash
node generate-gallery-data.mjs
```

This will:

- read all `link_folder_entries*.json` files
- extract image metadata and Dropbox URLs
- deduplicate images
- write `gallery-data.js`
- write `gallery-data.json`

## Local Test

Do not open the page directly with `file://`.

Serve the collection folder locally instead:

```bash
cd "/Users/junaid.fakhruddin/dropbox project/Your_Collection_Folder"
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000/index.html
```

## Deploy To Main Website

Upload these files from the collection folder to the live private gallery folder:

- `index.html`
- `gallery-data.js`

Keep these files locally for future refreshes:

- `generate-gallery-data.mjs`
- `gallery-config.json`
- `gallery-data.json`
- `link_folder_entries*.json`

## Live Site Assumptions

The gallery page expects to live one level below the main website so these links resolve correctly:

- `../images/logo.jpg`
- `../images/instagram.png`
- `../index.html`
- `../gallery.html`
- `../about.html`
- `../blog.html`
- `../contact.html`
- `../events.html`

## Refresh Existing Collection

1. Replace or add the latest `link_folder_entries*.json` files in that collection folder.
2. Update `gallery-config.json` if the title or `Download All` link changed.
3. Run `node generate-gallery-data.mjs`.
4. Upload the refreshed `index.html` and `gallery-data.js` to the live site.

## Current Features

- Mosaic-style responsive gallery grid
- Deduplicated Dropbox-backed image data
- Per-image zoom and download controls
- `Download All` zip link
- Lightbox with previous/next navigation
- Placeholder loading cards in the gallery
- Placeholder-style loading state in the zoomed view
- Main-site-aligned header, footer, and navigation

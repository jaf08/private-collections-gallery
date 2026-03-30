import fs from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const INPUT_PATTERN = /^link_folder_entries.*\.json$/i;
const OUTPUT_JS = path.join(cwd, "gallery-data.js");
const OUTPUT_JSON = path.join(cwd, "gallery-data.json");
const CONFIG_JSON = path.join(cwd, "gallery-config.json");

const inputFiles = fs
  .readdirSync(cwd)
  .filter((file) => INPUT_PATTERN.test(file))
  .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));

const galleryConfig = fs.existsSync(CONFIG_JSON)
  ? JSON.parse(fs.readFileSync(CONFIG_JSON, "utf8"))
  : {};

if (!inputFiles.length) {
  console.error("No link_folder_entries*.json files found.");
  process.exit(1);
}

const extracted = [];
const seen = new Set();
let downloadAllUrl = normalizeFolderDownloadUrl(galleryConfig.downloadAllUrl || "");

for (const file of inputFiles) {
  const payload = JSON.parse(fs.readFileSync(path.join(cwd, file), "utf8"));
  const entries = Array.isArray(payload.entries) ? payload.entries : [];
  const sharedInfos = Array.isArray(payload.shared_link_infos) ? payload.shared_link_infos : [];
  downloadAllUrl ||= buildFolderDownloadUrl(payload);

  entries.forEach((entry, index) => {
    if (!entry || entry.is_dir) return;

    const candidate = buildImageRecord(entry, sharedInfos[index], file, index);
    if (!candidate) return;

    const dedupeKey = buildDedupeKey(candidate);
    if (seen.has(dedupeKey)) return;

    seen.add(dedupeKey);
    extracted.push(candidate);
  });
}

extracted.sort((left, right) => left.filename.localeCompare(right.filename, undefined, { numeric: true }));

const galleryData = {
  generatedAt: new Date().toISOString(),
  title: resolveGalleryTitle(),
  sourceFiles: inputFiles,
  downloadAllUrl,
  count: extracted.length,
  images: extracted.map((image, index) => ({
    id: index + 1,
    title: image.title,
    filename: image.filename,
    shareUrl: image.shareUrl,
    downloadSrc: image.downloadSrc,
    displaySrc: image.displaySrc,
    thumbnailSrc: image.thumbnailSrc,
    lightboxSrc: image.lightboxSrc,
    srcSet: image.srcSet,
    sizes: "(max-width: 860px) 50vw, 25vw",
    width: image.width,
    height: image.height,
    bytes: image.bytes,
    sourceFile: image.sourceFile
  }))
};

fs.writeFileSync(
  OUTPUT_JS,
  `window.GALLERY_DATA = ${JSON.stringify(galleryData, null, 2)};\n`,
  "utf8"
);

fs.writeFileSync(OUTPUT_JSON, `${JSON.stringify(galleryData, null, 2)}\n`, "utf8");

console.log(`Generated ${path.basename(OUTPUT_JS)} with ${galleryData.count} unique images from ${inputFiles.length} source file(s).`);

function buildFolderDownloadUrl(payload) {
  const sharedUrl = firstNonEmpty(
    payload?.folder_shared_link_info?.url,
    payload?.folder?.href
  );

  return normalizeFolderDownloadUrl(sharedUrl);
}

function buildImageRecord(entry, sharedInfo, sourceFile, index) {
  const content = entry.preview?.content || {};
  const shareUrl = firstNonEmpty(entry.href, sharedInfo?.url);
  const displaySrc = firstNonEmpty(content.default_src, entry.preview?.preview_url, content.thumbnail_url_tmpl);
  const lightboxSrc = firstNonEmpty(content.full_size_src, content.default_src, entry.preview?.preview_url);
  const downloadSrc = toDropboxRawUrl(shareUrl);
  const filename = entry.filename || fileNameFromUrl(shareUrl) || `image-${index + 1}.jpg`;
  const extension = (entry.preview?.file_type_extension || path.extname(filename) || "").toLowerCase();
  const isImage = /\.(avif|gif|jpe?g|png|webp)$/i.test(extension || filename);

  if (!isImage) return null;
  if (!displaySrc && !downloadSrc) return null;

  return {
    fileId: entry.file_id || "",
    title: stripExtension(filename),
    filename,
    shareUrl,
    downloadSrc,
    displaySrc: displaySrc || downloadSrc,
    thumbnailSrc: firstNonEmpty(content.thumbnail_url_tmpl, entry.preview?.preview_url, displaySrc, downloadSrc),
    lightboxSrc: lightboxSrc || displaySrc || downloadSrc,
    srcSet: normalizeSrcSet(content.src_set),
    width: entry.preview?.dimensions?.width || null,
    height: entry.preview?.dimensions?.height || null,
    bytes: entry.bytes || null,
    sourceFile
  };
}

function buildDedupeKey(image) {
  return [
    image.fileId && `id:${image.fileId}`,
    image.filename && `name:${image.filename.toLowerCase()}`,
    image.shareUrl && `share:${normalizeUrl(image.shareUrl)}`,
    image.downloadSrc && `download:${normalizeUrl(image.downloadSrc)}`
  ].find(Boolean);
}

function toDropboxRawUrl(url) {
  if (!url) return "";

  const parsed = new URL(url);

  if (parsed.hostname === "dl.dropboxusercontent.com") {
    return parsed.toString();
  }

  if (parsed.hostname.endsWith("dropbox.com")) {
    parsed.hostname = "dl.dropboxusercontent.com";
    parsed.searchParams.delete("dl");
    parsed.searchParams.set("raw", "1");
  }

  return parsed.toString();
}

function normalizeSrcSet(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function stripExtension(value) {
  return value.replace(/\.[a-z0-9]{2,5}$/i, "");
}

function normalizeUrl(value) {
  try {
    const parsed = new URL(value);
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return value;
  }
}

function fileNameFromUrl(value) {
  if (!value) return "";
  try {
    const parsed = new URL(value);
    return decodeURIComponent(parsed.pathname.split("/").pop() || "");
  } catch {
    return "";
  }
}

function firstNonEmpty(...values) {
  return values.find((value) => typeof value === "string" && value.trim()) || "";
}

function normalizeFolderDownloadUrl(url) {
  if (!url) return "";

  try {
    const parsed = new URL(url);
    parsed.searchParams.set("dl", "1");
    return parsed.toString();
  } catch {
    return "";
  }
}

function resolveGalleryTitle() {
  return firstNonEmpty(galleryConfig.title, prettifyFolderName(path.basename(cwd)));
}

function prettifyFolderName(value) {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

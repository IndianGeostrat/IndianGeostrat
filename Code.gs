/**
 * INDIAN GEOSTRAT — GOOGLE DRIVE AUTO-SYNC WEB APP (Code.gs)
 * Deploy ONCE in https://script.google.com — every daily newspaper folder or
 * PDF uploaded into your ROOT_FOLDER_ID automatically maps to its calendar
 * date on your website with ZERO daily code changes!
 */

const ROOT_FOLDER_ID = "PASTE_YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE";
const USE_CREATED_DATE_FALLBACK = true;
const MAX_DEPTH = 3;

const MONTH_LOOKUP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

function doGet() {
  try {
    if (!ROOT_FOLDER_ID || ROOT_FOLDER_ID.indexOf("PASTE_") === 0) {
      return jsonResponse({ ok: false, error: "ROOT_FOLDER_ID is not configured yet." });
    }
    const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    const editions = {};
    scanFolder_(root, 0, null, editions);
    return jsonResponse({
      ok: true,
      updatedAt: new Date().toISOString(),
      count: Object.keys(editions).length,
      editions: editions
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function scanFolder_(folder, depth, parentMonthCtx, editions) {
  if (depth > MAX_DEPTH) return;

  const subFolders = folder.getFolders();
  while (subFolders.hasNext()) {
    const sub = subFolders.next();
    const name = sub.getName();
    const parsedDate = parseDateFromName_(name, parentMonthCtx);
    if (parsedDate) {
      editions[parsedDate] = {
        url: sub.getUrl(),
        title: name,
        languages: detectLanguagesInFolder_(sub)
      };
    } else {
      const monthCtx = parseMonthContext_(name) || parentMonthCtx;
      scanFolder_(sub, depth + 1, monthCtx, editions);
    }
  }

  const files = folder.getFiles();
  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    let dateKey = parseDateFromName_(name, parentMonthCtx);
    if (!dateKey && USE_CREATED_DATE_FALLBACK && depth <= 1) {
      dateKey = Utilities.formatDate(file.getDateCreated(), "Asia/Kolkata", "yyyy-MM-dd");
    }
    if (dateKey) {
      const fileLangs = detectLanguagesFromText_(name);
      if (!editions[dateKey]) {
        editions[dateKey] = {
          url: file.getUrl(),
          title: name,
          languages: fileLangs.length ? fileLangs : ["eng", "hin", "ben"]
        };
      } else {
        const merged = unique_(editions[dateKey].languages.concat(fileLangs));
        editions[dateKey].languages = merged.length ? merged : ["eng", "hin", "ben"];
      }
    }
  }
}

function parseMonthContext_(name) {
  const lower = name.toLowerCase();
  const yearMatch = lower.match(/\b(20\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : Number(Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy"));
  for (const key in MONTH_LOOKUP) {
    if (new RegExp("\\b" + key + "\\b", "i").test(lower)) {
      return { year: year, month: MONTH_LOOKUP[key] };
    }
  }
  return null;
}

function parseDateFromName_(name, parentMonthCtx) {
  const s = String(name).trim();
  let m = s.match(/\b(20\d{2})[-_.\s](\d{1,2})[-_.\s](\d{1,2})\b/);
  if (m) return formatKey_(Number(m[1]), Number(m[2]), Number(m[3]));

  m = s.match(/\b(\d{1,2})[-_.\s](\d{1,2})[-_.\s](20\d{2})\b/);
  if (m) return formatKey_(Number(m[3]), Number(m[2]), Number(m[1]));

  m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)(?:,?\s+(20\d{2}))?\b/);
  if (m && MONTH_LOOKUP[m[2].toLowerCase()]) {
    const yr = m[3] ? Number(m[3]) : (parentMonthCtx ? parentMonthCtx.year : Number(Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy")));
    return formatKey_(yr, MONTH_LOOKUP[m[2].toLowerCase()], Number(m[1]));
  }

  m = s.match(/\b([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\b/);
  if (m && MONTH_LOOKUP[m[1].toLowerCase()]) {
    const yr = m[3] ? Number(m[3]) : (parentMonthCtx ? parentMonthCtx.year : Number(Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy")));
    return formatKey_(yr, MONTH_LOOKUP[m[1].toLowerCase()], Number(m[2]));
  }

  if (parentMonthCtx && /^\d{1,2}$/.test(s)) {
    const day = Number(s);
    if (day >= 1 && day <= 31) return formatKey_(parentMonthCtx.year, parentMonthCtx.month, day);
  }
  return null;
}

function formatKey_(y, m, d) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}

function detectLanguagesInFolder_(folder) {
  const langs = [];
  const files = folder.getFiles();
  while (files.hasNext()) {
    detectLanguagesFromText_(files.next().getName()).forEach(l => langs.push(l));
  }
  const uniq = unique_(langs);
  return uniq.length ? uniq : ["eng", "hin", "ben"];
}

function detectLanguagesFromText_(text) {
  const t = String(text).toLowerCase();
  const out = [];
  if (/\b(eng|english|hindu|express|times|telegraph|statesman)\b/.test(t)) out.push("eng");
  if (/\b(hin|hindi|dainik|jagran|bhaskar|amar|ujala|hindustan)\b/.test(t) || /[\u0900-\u097F]/.test(t)) out.push("hin");
  if (/\b(ben|bengali|bangla|anandabazar|bartaman|sangbad|ei samay)\b/.test(t) || /[\u0980-\u09FF]/.test(t)) out.push("ben");
  return unique_(out);
}

function unique_(arr) {
  return Array.from(new Set(arr));
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Receiver for assets/note.js. Runs in Michal's own Google account (script.google.com).
 * Creates a private Google Sheet on first use: one tab for visits, one for notes.
 * Every note is also emailed to the account that owns the script.
 */
const SECTIONS = ['Top', 'Nebius', 'Research Agent', 'Trip Agent', 'Chess', 'Shop API', 'Workshop', 'Tests', 'Skills', 'Contact'];
const VISITS = ['מתי', 'עמוד', 'סך הכול (שניות)', 'הכי הרבה זמן על', ...SECTIONS, 'קישורים שנפתחו', 'הגיע מ', 'מכשיר', 'מזהה ביקור'];
const NOTES = ['מתי', 'תגובה', 'שם או פרטי קשר'];
const MAX_ROWS = 20000, MAX_MAILS_A_DAY = 40;

/** Run this once by hand: it asks for permission, creates the sheet and logs its address. */
function setup() { console.log(book().getUrl()); }

function book() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty('sheet');
  if (id) return SpreadsheetApp.openById(id);
  const b = SpreadsheetApp.create('ביקורים ותגובות באתר');
  const v = b.getSheets()[0].setName('ביקורים'), n = b.insertSheet('תגובות');
  v.appendRow(VISITS); n.appendRow(NOTES);
  [v, n].forEach(s => { s.setFrozenRows(1); s.setRightToLeft(true); });
  p.setProperty('sheet', b.getId());
  return b;
}

// Anyone can post here, so text is cut to length and can never become a spreadsheet formula.
const clean = (x, max) => { const s = String(x == null ? '' : x).slice(0, max); return /^\s*[=+\-@]/.test(s) ? "'" + s : s; };
const secs = x => Math.max(0, Math.min(86400, Math.round(Number(x)) || 0));
const reply = ok => ContentService.createTextOutput(JSON.stringify({ ok })).setMimeType(ContentService.MimeType.JSON);

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents.slice(0, 20000));
    lock.waitLock(12000);
    if (d.k === 'note') return reply(saveNote(d));
    if (d.k === 'visit') return reply(saveVisit(d));
    return reply(false);
  } catch (err) {
    console.error(err);
    return reply(false);
  } finally { lock.releaseLock(); }
}

function saveNote(d) {
  const text = String(d.text || '').trim().slice(0, 3000), name = String(d.name || '').trim().slice(0, 200);
  const s = book().getSheetByName('תגובות');
  if (!text || s.getLastRow() > MAX_ROWS) return false;
  s.appendRow([new Date(), clean(text, 3000), clean(name, 200)]);
  try { // the note is already saved; a mail problem must not lose it
    const p = PropertiesService.getScriptProperties(), day = new Date().toISOString().slice(0, 10);
    const [d0, n] = (p.getProperty('mails') || '').split('|'), count = d0 === day ? Number(n) : 0;
    if (count < MAX_MAILS_A_DAY) {
      p.setProperty('mails', day + '|' + (count + 1));
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'תגובה חדשה מהאתר שלך', text + '\n\n' + (name ? 'מאת: ' + name : 'בלי שם'));
    }
  } catch (err) { console.error(err); }
  return true;
}

function saveVisit(d) {
  const id = String(d.id || '');
  if (!/^[a-z0-9]{4,12}$/.test(id)) return false;
  const s = book().getSheetByName('ביקורים'), spent = d.spent || {}, total = secs(d.total), last = s.getLastRow();
  const times = SECTIONS.map(n => secs(spent[n])), top = Math.max(...times);
  const row = [new Date(), clean(d.page, 40), total, top ? SECTIONS[times.indexOf(top)] : clean(d.page, 40), ...times,
    clean((Array.isArray(d.opened) ? d.opened : []).slice(0, 20).join('\n'), 2000), clean(d.from, 100), d.phone ? 'טלפון' : 'מחשב', 'v' + id];
  // A visitor who leaves the tab and comes back updates the same row.
  const hit = last > 1 && s.getRange(2, VISITS.length, last - 1, 1).createTextFinder('v' + id).matchEntireCell(true).findNext();
  if (hit) {
    const r = s.getRange(hit.getRow(), 1, 1, row.length), old = r.getValues()[0];
    if (total >= old[2]) { row[0] = old[0]; r.setValues([row]); }
  } else if (last <= MAX_ROWS) s.appendRow(row);
  return true;
}

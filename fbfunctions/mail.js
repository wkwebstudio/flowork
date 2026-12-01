// Flowork – e-maile przez Resend: weryfikacja konta, reset hasła, powiadomienie o wyniku ucznia.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const crypto = require("crypto");

const REGION = "europe-west1";
const RESEND_KEY = defineSecret("RESEND_API_KEY");
const FROM = "Flowork <powiadomienia@flowork.pl>";
const REPLY_TO = "wkwebstudio@gmail.com";
const SITE = "https://flowork.pl";
const DAILY_CAP = 30; // maks. powiadomień o wynikach na nauczyciela na dobę

const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function send(to, subject, html, text, extra) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + RESEND_KEY.value(), "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ from: FROM, to: Array.isArray(to) ? to : [to], reply_to: REPLY_TO, subject, html, text }, extra || {}))
  });
  if (!r.ok) throw new Error("Resend " + r.status + " " + (await r.text()).slice(0, 200));
}

const layout = (title, body, btn, url) => `<!doctype html><html lang="pl"><body style="margin:0;background:#f5f3fb;font-family:Arial,Helvetica,sans-serif;color:#16132b">
<div style="max-width:520px;margin:0 auto;padding:28px 16px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px"><tr><td style="vertical-align:middle;padding-right:10px"><a href="${SITE}" style="text-decoration:none"><img src="${SITE}/logo.png" width="44" height="44" alt="Flowork" style="display:block;border:0;width:44px;height:44px"></a></td><td style="vertical-align:middle;font-size:24px;font-weight:700;color:#3b1fa8;letter-spacing:-.3px">Flowork</td></tr></table>
<div style="background:#fff;border-radius:18px;padding:28px">
<h1 style="font-size:21px;margin:0 0 12px">${esc(title)}</h1>
<div style="font-size:15px;line-height:1.6;color:#3b3857">${body}</div>
${btn ? `<p style="margin:24px 0 6px"><a href="${esc(url)}" style="background:#6340ff;color:#fff;text-decoration:none;font-weight:700;padding:13px 24px;border-radius:99px;display:inline-block">${esc(btn)}</a></p>` : ""}
</div><p style="font-size:12px;color:#8a87a0;margin:16px 6px">Flowork · flowork.pl · KUL-TRANS Paweł Kuldanek</p></div></body></html>`;

// Prosty limit: minimalny odstęp między mailami danego typu do danego klucza.
async function throttle(key, gapMs) {
  const ref = admin.firestore().doc("mailrl/" + crypto.createHash("sha256").update(key).digest("hex").slice(0, 40));
  return admin.firestore().runTransaction(async tx => {
    const s = await tx.get(ref);
    const last = s.exists ? s.data().t : 0;
    if (Date.now() - last < gapMs) return false;
    tx.set(ref, { t: Date.now() });
    return true;
  });
}

const cont = "https://flowork.pl/logowanie.html";

// Ponowne/pierwsze wysłanie linku weryfikacyjnego (użytkownik zalogowany, jeszcze niepotwierdzony).
exports.sendVerification = onCall({ region: REGION, secrets: [RESEND_KEY] }, async req => {
  if (!req.auth || !req.auth.token.email) throw new HttpsError("unauthenticated", "Zaloguj się.");
  if (req.auth.token.email_verified) return { ok: true, already: true };
  const email = req.auth.token.email;
  if (!(await throttle("v:" + req.auth.uid, 60000))) throw new HttpsError("resource-exhausted", "Poczekaj minutę przed kolejną wiadomością.");
  const link = await admin.auth().generateEmailVerificationLink(email, { url: cont });
  await send(email, "Potwierdź adres e-mail w Flowork",
    layout("Potwierdź swój adres e-mail", "Dziękujemy za założenie konta. Kliknij przycisk, aby potwierdzić adres. Po potwierdzeniu zaczyna się 24-godzinny okres próbny.<br><br>Jeśli to nie Ty zakładałeś konto, zignoruj tę wiadomość.", "Potwierdź e-mail", link),
    "Potwierdź adres e-mail w Flowork: " + link);
  return { ok: true };
});

// Reset hasła – zawsze odpowiada „ok”, żeby nie zdradzać, czy konto istnieje.
exports.sendReset = onCall({ region: REGION, secrets: [RESEND_KEY] }, async req => {
  const email = String((req.data && req.data.email) || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) throw new HttpsError("invalid-argument", "Nieprawidłowy adres e-mail.");
  if (!(await throttle("r:" + email, 60000))) return { ok: true };
  try {
    const link = await admin.auth().generatePasswordResetLink(email, { url: cont });
    await send(email, "Zmiana hasła w Flowork",
      layout("Zmiana hasła", "Otrzymaliśmy prośbę o zmianę hasła do Twojego konta. Jeśli to nie Ty, zignoruj tę wiadomość.", "Ustaw nowe hasło", link),
      "Ustaw nowe hasło w Flowork: " + link);
  } catch (e) {
    if (!(e && e.code === "auth/user-not-found")) console.error("sendReset", e && e.message);
  }
  return { ok: true };
});

// Powiadomienie dla nauczyciela, gdy uczeń zakończy ćwiczenie.
exports.notifyResult = onDocumentCreated({ document: "res/{exId}/items/{rid}", region: REGION, secrets: [RESEND_KEY] }, async ev => {
  const d = ev.data && ev.data.data();
  if (!d || !d.owner) return;
  const db = admin.firestore();
  // Sygnał dla panelu nauczyciela: nowy wynik (panel nasłuchuje dokumentu feed/<uid> i od razu pobiera wyniki).
  try { await db.doc("feed/" + d.owner).set({ at: admin.firestore.FieldValue.serverTimestamp(), ex: ev.params.exId, n: admin.firestore.FieldValue.increment(1) }, { merge: true }); } catch (e) { console.error("feed", e && e.message); }
  // Dzienne statystyki dla panelu admina (liczba wyników i aktywni nauczyciele).
  try { await db.doc("stats/d_" + new Date().toISOString().slice(0, 10)).set({ res: admin.firestore.FieldValue.increment(1), o: { [d.owner]: admin.firestore.FieldValue.increment(1) } }, { merge: true }); } catch (e) { console.error("stats", e && e.message); }
  const prefs = await db.doc("prefs/" + d.owner).get();
  if (prefs.exists && prefs.data().notify === false) return;
  const user = await db.doc("users/" + d.owner).get();
  if (!user.exists || !user.data().email) return;

  const day = new Date().toISOString().slice(0, 10);
  const capRef = db.doc("mailrl/cap_" + d.owner + "_" + day);
  const ok = await db.runTransaction(async tx => {
    const s = await tx.get(capRef);
    const n = s.exists ? s.data().n : 0;
    if (n >= DAILY_CAP) return false;
    tx.set(capRef, { n: n + 1 });
    return true;
  });
  if (!ok) return;

  let title = "ćwiczenie";
  try {
    const ex = await db.doc("ex/" + d.lk).get();
    if (ex.exists) { const p = JSON.parse(ex.data().p); title = p.t || p.title || p.ti || title; }
  } catch (e) {}
  const name = String(d.n || "Uczeń").slice(0, 60);
  const game = String(ev.params.exId).includes("~lb");
  const resUrl = SITE + "/panel.html#wynik=" + encodeURIComponent(String(ev.params.exId).split("~")[0]) + (game ? "" : "/" + encodeURIComponent(ev.params.rid));
  const score = game ? (+d.t < 0 ? ((+d.c || 0) / 1000).toFixed(2).replace(".", ",") + " s" : `${+d.c || 0} pkt`) : (d.t ? `${+d.c || 0} / ${+d.t}` : "");
  const body = `<b>${esc(name)}</b> ukończył(a) ${game ? "grę" : "ćwiczenie"} „${esc(title)}”.` + (score ? `<br><br>Wynik: <b>${esc(score)}</b>` : "") +
    (game ? `<br><br>Wyniki gier są w panelu: otwórz tę grę i kliknij zakładkę <b>🏆 Ranking klasy</b>.` : "") +
    `<br><br><span style="font-size:13px;color:#8a87a0">Powiadomienia możesz wyłączyć w panelu (przycisk 🔔 na dole ekranu).</span>`;
  await send(user.data().email, `${name} ukończył(a): ${title}`, layout("Nowy wynik ucznia", body, game ? "Zobacz ranking w panelu" : "Zobacz odpowiedzi ucznia", resUrl),
    `${name} ukończył(a) ćwiczenie „${title}”.` + (score ? " Wynik: " + score : "") + " " + resUrl);
});

// Zgłoszenie błędu / pomysłu z panelu nauczyciela → e-mail do twórcy (odpowiedź trafia do nauczyciela).
const BUG_TO = "wkwebstudio@gmail.com";
exports.reportBug = onCall({ region: REGION, secrets: [RESEND_KEY] }, async req => {
  if (!req.auth || !req.auth.token.email) throw new HttpsError("unauthenticated", "Zaloguj się.");
  const d = req.data || {};
  const txt = String(d.t || "").trim().slice(0, 4000);
  if (txt.length < 5) throw new HttpsError("invalid-argument", "Opis jest za krótki.");
  if (!(await throttle("bug:" + req.auth.uid, 60000))) throw new HttpsError("resource-exhausted", "Poczekaj minutę przed kolejnym zgłoszeniem.");
  const kind = { bug: "Błąd", idea: "Pomysł", q: "Pytanie", lib: "Zgłoszenie z biblioteki" }[d.k] || "Zgłoszenie";
  const c = d.ctx && typeof d.ctx === "object" ? d.ctx : {};
  const email = req.auth.token.email;
  const rows = [["Od", email], ["UID", req.auth.uid], ["Ćwiczenie", c.ex], ["Widok", c.view], ["Motyw", c.th], ["Język", c.lang], ["Ekran", c.scr], ["Przeglądarka", c.ua]]
    .filter(r => r[1]).map(r => `<tr><td style="padding:3px 10px 3px 0;color:#8a87a0;vertical-align:top">${esc(r[0])}</td><td style="padding:3px 0">${esc(String(r[1]).slice(0, 400))}</td></tr>`).join("");
  const extra = { reply_to: email };
  let imgNote = "";
  const m = typeof d.img === "string" && d.img.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (m && m[2].length < 3000000) { extra.attachments = [{ filename: "zrzut." + (m[1] === "jpeg" ? "jpg" : m[1]), content: m[2] }]; imgNote = "<p>Zrzut ekranu w załączniku.</p>"; }
  await send(BUG_TO, `[Flowork] ${kind}: ${txt.replace(/\s+/g, " ").slice(0, 60)}`,
    layout(kind + " z panelu", `<div style="white-space:pre-wrap;background:#f5f3fb;border-radius:12px;padding:14px;color:#16132b">${esc(txt)}</div>${imgNote}<table style="margin-top:16px;font-size:13px">${rows}</table><p style="font-size:13px">Odpowiedz na tę wiadomość, a trafi prosto do nauczyciela.</p>`),
    kind + " od " + email + ":\n\n" + txt, extra);
  return { ok: true };
});

// ---------- Powiadomienia dla właścicieli: nowe konto (okres próbny) i nowy zakup ----------
const OWNERS = ["wkwebstudio@gmail.com", "wojtekkuldanek11@gmail.com"];
const PLAN_PL = { monthly: "miesięczny", quarterly: "kwartalny", yearly: "roczny" };
const plDate = () => new Date().toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" });
async function emailOf(uid, d) {
  if (d && d.email) return String(d.email);
  try { const u = await admin.auth().getUser(uid); return u.email || "(brak e-maila)"; } catch (e) { return "(nie znaleziono)"; }
}
exports.ownerNewUser = onDocumentCreated({ document: "users/{uid}", region: REGION, secrets: [RESEND_KEY] }, async ev => {
  const d = (ev.data && ev.data.data()) || {};
  const email = await emailOf(ev.params.uid, d);
  const rows = `<b>E-mail:</b> ${esc(email)}<br><b>Imię / nazwa:</b> ${esc(d.name || "—")}<br><b>Kiedy:</b> ${esc(plDate())}`;
  try {
    await send(OWNERS, "🆕 Nowe konto w Flowork: " + email,
      layout("Nowe konto – darmowy okres próbny", "Ktoś założył konto i zaczyna darmowy okres próbny.<br><br>" + rows, "Panel admina", SITE + "/admin.html"),
      "Nowe konto w Flowork: " + email + " (" + plDate() + ")");
  } catch (e) { console.error("ownerNewUser", e && e.message); }
});
exports.ownerNewSub = onDocumentWritten({ document: "subs/{uid}", region: REGION, secrets: [RESEND_KEY] }, async ev => {
  const b = ev.data && ev.data.before && ev.data.before.exists ? ev.data.before.data() : null;
  const a = ev.data && ev.data.after && ev.data.after.exists ? ev.data.after.data() : null;
  if (!a || !a.subscriptionId) return;
  const okNow = a.status === "active" || a.status === "trialing";
  const okBefore = b && b.subscriptionId === a.subscriptionId && (b.status === "active" || b.status === "trialing");
  if (!okNow || okBefore) return; // tylko nowy zakup (albo powrót po nieudanej płatności), bez odnowień
  if (!(await throttle("ownersub:" + a.subscriptionId, 3600e3))) return;
  let u = null; try { const s = await admin.firestore().doc("users/" + ev.params.uid).get(); u = s.exists ? s.data() : null; } catch (e) {}
  const email = await emailOf(ev.params.uid, u);
  const plan = PLAN_PL[a.plan] || a.plan || "?";
  const until = a.accessUntil && a.accessUntil.toDate ? a.accessUntil.toDate().toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw" }) : "—";
  const rows = `<b>E-mail:</b> ${esc(email)}<br><b>Plan:</b> ${esc(plan)}<br><b>Dostęp do:</b> ${esc(until)}<br><b>Kiedy:</b> ${esc(plDate())}`;
  try {
    await send(OWNERS, "💳 Nowy zakup Flowork: " + email + " (" + plan + ")",
      layout("Ktoś wykupił panel!", "Nowa płatna subskrypcja.<br><br>" + rows, "Panel admina", SITE + "/admin.html"),
      "Nowy zakup Flowork: " + email + ", plan " + plan + " (" + plDate() + ")");
  } catch (e) { console.error("ownerNewSub", e && e.message); }
});

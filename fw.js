// Warstwa danych panelu i ćwiczeń: tłumaczy stare zapytania (styl Realtime Database) na Firestore.
//   /ex/<id>     – ćwiczenie dla uczniów (czyta każdy, kto zna link, o ile właściciel ma aktywny dostęp)
//   /res/<id>    – wyniki uczniów (kolekcja res/<id>/items)
//   /panel/<key> – stan panelu nauczyciela (tylko właściciel, dzielony na kawałki)
import { db, serverTimestamp, doc, getDoc, setDoc } from "/fb.js";
import { collection, addDoc, getDocs, deleteDoc, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const maps = {}; // id ćwiczenia -> { owner, lk }, zapamiętane przy odczycie linku przez ucznia
const CH = 300000; // znaków na kawałek panelu: nawet przy samych znakach 3-bajtowych to poniżej 1 MB
// Dzieli tekst na kawałki, nie rozcinając emotek (pary znaków), bo rozcięta emotka psuje się przy zapisie.
function cut(s, size) {
  const out = []; let i = 0;
  while (i < s.length) {
    let j = Math.min(s.length, i + size);
    if (j < s.length) { const c = s.charCodeAt(j - 1); if (c >= 0xD800 && c <= 0xDBFF) j--; }
    out.push(s.slice(i, j)); i = j;
  }
  return out.length ? out : [""];
}
const CHX = 450000; // kawałek ćwiczenia pod linkiem (bezpiecznie poniżej 1 MB także przy polskich znakach)

export function makeReq(uid) {
  return async function req(path, method, body) {
    const seg = String(path).split("/").filter(Boolean);
    if (seg[0] === "ex" && seg.length === 2) {
      if (seg[1] === "_test") return { ok: 1 };
      const ref = doc(db, "ex", seg[1]);
      if (method === "PUT") {
        if (!uid) throw new Error("Brak logowania");
        const s = JSON.stringify(body);
        if (s.length <= CHX) { await setDoc(ref, { owner: uid, p: s, at: serverTimestamp() }); return body; }
        // Duże ćwiczenie (np. plansza ze zdjęciami): dzielimy na kawałki ex/<id>/c/<nr>.
        const parts = cut(s, CHX), n = parts.length;
        if (n > 20) throw new Error("Ćwiczenie jest za duże (ponad 9 MB). Zmniejsz albo usuń część zdjęć.");
        const v = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        // W głównym dokumencie zostaje krótki opis (id, rodzaj, tytuł), treść jest w kawałkach.
        const meta = JSON.stringify({ i: body.i, k: body.k, t: body.t, md: body.md, ch: n });
        await setDoc(ref, { owner: uid, p: meta, at: serverTimestamp(), n, v });
        for (let i = 0; i < n; i++) await setDoc(doc(db, "ex", seg[1], "c", String(i)), { owner: uid, p: parts[i], v });
        return body;
      }
      try {
        let o = null, own = null;
        for (let a = 0; a < 5 && o === null; a++) {
          const s = await getDoc(ref);
          if (!s.exists()) return null;
          const d = s.data(); own = d.owner;
          let txt = d.n ? "" : d.p, ok = true;
          for (let i = 0; i < (+d.n || 0); i++) {
            const c = await getDoc(doc(db, "ex", seg[1], "c", String(i)));
            if (!c.exists() || c.data().v !== d.v) { ok = false; break; }
            txt += c.data().p;
          }
          if (ok) o = JSON.parse(txt); else await new Promise(r => setTimeout(r, 400 + a * 400));
        }
        if (o === null) throw new Error("Ćwiczenie jest właśnie aktualizowane. Odśwież stronę za chwilę.");
        if (o && o.i) maps[o.i] = { owner: own, lk: seg[1] };
        return o;
      } catch (e) {
        if (e && e.code === "permission-denied") throw new Error("inactive");
        throw e;
      }
    }
    // Ranking gier: /res/<id gry>~lb<rodzaj> (ten sam zbiór reguł co wyniki), usuwanie wpisu: /res/<id>/<wpis> (tylko nauczyciel)
    if (seg[0] === "res" && seg.length === 3 && method === "DELETE") {
      if (!uid) throw new Error("Brak logowania");
      await deleteDoc(doc(db, "res", seg[1], "items", seg[2]));
      return null;
    }
    if (seg[0] === "res" && seg.length === 2) {
      const col = collection(db, "res", seg[1], "items");
      if (method === "POST") {
        const m = maps[seg[1]] || maps[seg[1].split("~")[0]];
        if (!m) throw new Error("Brak kontekstu linku");
        const o = { owner: m.owner, lk: m.lk, n: String(body.n || "").slice(0, 60), c: +body.c || 0, t: +body.t || 0, d: String(body.d || ""), at: serverTimestamp() };
        if (body.a !== undefined) o.aj = JSON.stringify(body.a);
        await addDoc(col, o);
        return { name: "ok" };
      }
      const q = await getDocs(col);
      const out = {};
      q.forEach(d => {
        const v = d.data();
        const r = { n: v.n, c: v.c, t: v.t, d: v.d };
        if (v.aj) { try { r.a = JSON.parse(v.aj); } catch (e) {} }
        out[d.id] = r;
      });
      return Object.keys(out).length ? out : null;
    }
    if (seg[0] === "panelhead") {
      if (!uid) throw new Error("Brak logowania");
      const h = await getDoc(doc(db, "panels", uid));
      return h.exists() ? h.data() : null;
    }
    // Kopie zapasowe panelu: /panelbak (lista), /panelbak/<dzień> (odczyt, zapis, usunięcie)
    if (seg[0] === "panelbak") {
      if (!uid) throw new Error("Brak logowania");
      if (seg.length === 1) {
        const q = await getDocs(collection(db, "panels", uid, "bak"));
        const out = [];
        q.forEach(d => out.push(Object.assign({ d: d.id }, d.data())));
        return out.sort((a, b) => (a.d < b.d ? 1 : -1));
      }
      const day = seg[1].replace(/[^0-9-]/g, "").slice(0, 10);
      const head = doc(db, "panels", uid, "bak", day);
      if (method === "PUT") {
        const parts = cut(JSON.stringify(body.s), CH), n = parts.length;
        for (let i = 0; i < n; i++) await setDoc(doc(db, "panels", uid, "bak", day, "c", String(i)), { s: parts[i] });
        await setDoc(head, { n, upd: +body.s.upd || Date.now(), cnt: +body.cnt || 0 });
        return { ok: 1 };
      }
      if (method === "DELETE") {
        const h = await getDoc(head);
        const n = h.exists() ? h.data().n || 1 : 0;
        for (let i = 0; i < n; i++) await deleteDoc(doc(db, "panels", uid, "bak", day, "c", String(i)));
        await deleteDoc(head);
        return { ok: 1 };
      }
      const h = await getDoc(head);
      if (!h.exists()) return null;
      let s = "";
      for (let i = 0; i < (h.data().n || 1); i++) {
        const c = await getDoc(doc(db, "panels", uid, "bak", day, "c", String(i)));
        if (!c.exists()) return null;
        s += c.data().s;
      }
      return JSON.parse(s);
    }
    if (seg[0] === "panel") {
      if (!uid) throw new Error("Brak logowania");
      const head = doc(db, "panels", uid);
      if (method === "PUT") {
        // Duży panel (np. quizy i plansze ze zdjęciami) nie mieści się w jednej transakcji (limit 10 MB).
        // Dlatego: 1) kawałki nowej wersji zapisujemy pod własnymi nazwami (<wersja>_<nr>), stara wersja zostaje nietknięta,
        // 2) krótka transakcja przełącza nagłówek na nową wersję – tylko jeśli w chmurze nadal jest wersja <upd> (inaczej "conflict"),
        // 3) kawałki starej wersji usuwamy. Czytający zawsze widzi albo całą starą, albo całą nową wersję.
        const base = seg.length > 2 ? +seg[2] : null;
        if (!(+body.upd)) body.upd = Date.now();
        const parts = cut(JSON.stringify(body), CH), n = parts.length;
        const v = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        const upd = +body.upd || Date.now();
        const cref = i => doc(db, "panels", uid, "chunks", v + "_" + i);
        for (let i = 0; i < n; i += 6) await Promise.all(parts.slice(i, i + 6).map((p, k) => setDoc(cref(i + k), { s: p, v })));
        let old = null;
        try {
          await runTransaction(db, async tx => {
            const h = await tx.get(head);
            const d = h.exists() ? h.data() : null;
            if (base !== null && !isNaN(base)) {
              const cur = d ? (+d.upd || 0) : 0;
              if (cur !== base) throw new Error("conflict");
            }
            old = d;
            tx.set(head, { n, upd, v, cv: 1 });
          });
        } catch (e) {
          parts.forEach((p, i) => deleteDoc(cref(i)).catch(() => {}));
          throw e;
        }
        if (old && old.v !== v) {
          const on = +old.n || 1;
          for (let i = 0; i < on; i++) deleteDoc(doc(db, "panels", uid, "chunks", old.cv ? old.v + "_" + i : String(i))).catch(() => {});
        }
        return body;
      }
      // Odczyt: wszystkie kawałki muszą pochodzić z tej samej wersji (inaczej czytamy jeszcze raz).
      for (let a = 0; a < 6; a++) {
        const h = await getDoc(head);
        if (!h.exists()) return null;
        const n = h.data().n || 1, v = h.data().v, cv = h.data().cv;
        let s = "", ok = true;
        const got = await Promise.all(Array.from({ length: n }, (_, i) => getDoc(doc(db, "panels", uid, "chunks", cv ? v + "_" + i : String(i)))));
        for (let i = 0; i < n; i++) {
          const c = got[i];
          if (!c.exists() || (v && c.data().v !== v)) { ok = false; break; }
          s += c.data().s;
        }
        if (ok) { try { return JSON.parse(s); } catch (e) { if (v) throw e; } }
        await new Promise(r => setTimeout(r, 300 + a * 300));
      }
      throw new Error("Panel w chmurze jest właśnie zapisywany. Spróbuj za chwilę.");
    }
    throw new Error("Nieznana ścieżka " + path);
  };
}

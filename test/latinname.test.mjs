// latinname.mjs: names in other scripts become English / Latin letters (Rick, 28/11/2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { latinName, hasNonLatin, transliterate, latinPart } from "../scripts/lib/latinname.mjs";

test("Latin names come back untouched (Italy, Hawaii okina, diacritics)", () => {
  for (const n of ["Passo dello Stelvio", "Col du Galibier", "Puʻukea", "Przelełęcz", "Kahoolawe Highway 1"]) {
    assert.equal(hasNonLatin(n), false, n);
    assert.equal(latinName({ name: n, "name:en": "Other" }), n);
  }
});

test("name:en first, then the Latin half of a bilingual name, then romanised tags", () => {
  assert.equal(latinName({ name: "武嶺", "name:en": "Wuling" }), "Wuling");
  assert.equal(latinName({ name: "Безимени врх / Bezimeni vrh" }), "Bezimeni vrh");
  assert.equal(latinName({ name: "手稲山", "name:ja-Latn": "Teine-yama" }), "Teine-yama");
  assert.equal(latinName({ name: "手稲山", "name:ja_rm": "Teineyama" }), "Teineyama");
  assert.equal(latinName({ name: "Oukaimeden ⵓⴽⴰⵢⵎⴷⴰⵏ أوكايمدن" }), "Oukaimeden");
  assert.equal(latinName({ name: "Swimmer Branch Road;ᎠᏳᎢᏂ ᎨᏴᎢ" }), "Swimmer Branch Road");
});

test("transliteration: Cyrillic (Bulgarian, Serbian, Ukrainian), Greek, Georgian, Armenian, Hangul, kana", () => {
  assert.equal(latinName({ name: "Троянски проход" }), "Troyanski prokhod");
  assert.equal(latinName({ name: "Щърково" }), "Shtarkovo");          // Bulgarian sht / a
  assert.equal(latinName({ name: "Јањића брдо" }), "Janjića brdo"); // Serbian Latin
  assert.equal(latinName({ name: "Перевал Джогуль" }), "Dzhogul Pass");
  assert.equal(latinName({ name: "Αυχένας Μπάρος" }), "Avchenas Baros");
  assert.equal(latinName({ name: "ჯვრის უღელტეხილი" }), "Jvris Pass");
  assert.equal(latinName({ name: "Ամուլսար" }), "Amulsar");
  assert.equal(latinName({ name: "두문동재" }), "Dumundongjae");
  assert.equal(latinName({ name: "ピンネシリ" }), "Pinneshiri");
});

test("kanji/hanzi or Arabic alone cannot be read: null, the builder falls back", () => {
  assert.equal(latinName({ name: "三ッ石山" }), null);
  assert.equal(latinName({ name: "武嶺" }), null);
  assert.equal(transliterate("دشتان"), null);
  assert.equal(latinPart("武嶺"), null);
  assert.equal(latinName({}), null);
});

test("transliterate never returns a string that still holds non-Latin letters", () => {
  for (const s of ["Зворець", "Μιτσικέλι", "정령치", "ზაგაროს"]) {
    const t = transliterate(s);
    assert.ok(t && !hasNonLatin(t), s + " -> " + t);
  }
});

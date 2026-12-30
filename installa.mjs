/*
 * installa.mjs - locaride.app/installa (Rick 30/12/2026): one link to send to whoever asks for the app. It shows only the
 * steps of the phone that opens it. Inside Instagram, Facebook, TikTok... nothing can be installed: first the way out to the
 * real browser. Without JavaScript the page shows the iPhone and the Android steps. Pure parts tested in test/installa.test.mjs.
 */
const INAPP = /Instagram|FBAN|FBAV|FB_IAB|Messenger|Threads|musical_ly|BytedanceWebview|TikTok|Snapchat|Pinterest|LinkedInApp|Line\/|; wv\)/i;

/* installed | inapp | ios | prompt | menu | desk */
export function whereAmI({ ua = "", standalone = false, prompt = false, touch = 0 } = {}) {
  if (standalone) return "installed";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1), android = /Android/.test(ua);
  if ((ios || android) && INAPP.test(ua)) return "inapp";
  if (ios) return "ios";
  if (prompt && android) return "prompt";
  return android ? "menu" : "desk";
}
export function pickLang(saved, langs = []) {
  for (const l of [saved, ...langs]) { const k = String(l || "").slice(0, 2).toLowerCase(); if (k === "it" || k === "en" || k === "es") return k; }
  return "en";
}
export const TXT = {
  en: { title: "Install LocaRide on your phone", h1: "LocaRide on your phone", sub: "Free, no store. One minute and it's among your apps.",
    in_h: "You already have it", in_p: "You are using LocaRide installed on your phone.", open: "Open LocaRide",
    ia_h: "Open your browser first", ia_p: "It can't be installed from here: this is a window inside another app.", ia_1a: "Tap", ia_1b: "at the top right", ia_2: "Choose", ia_2b: "Open in browser", ia_3: "This page opens again there, with the right steps", ia_c: "Open in Chrome", copy: "Copy the link", copied: "Link copied: paste it in your browser",
    pr_h: "One tap, that's it", pr_b: "Install LocaRide", done: "Done: look for the icon on your Home screen",
    io_1a: "Tap", io_1b: "Share", io_1c: "Can't see it? It's inside ⋯", io_2a: "Scroll and choose", io_2b: "Add to Home Screen", io_3a: "Confirm with", io_3b: "Add",
    an_1a: "Tap", an_1b: "at the top right", an_2a: "Choose", an_2b: "Install app", an_2c: "or “Add to Home screen”", an_3a: "Confirm with", an_3b: "Install",
    qr_h: "Scan it with your phone", qr_p: "or open locaride.app/installa in your phone's browser",
    q1: "Why isn't it on the Play Store or the App Store?", a1: "No need: it installs from the browser and works like your other apps.",
    q2: "What about updates?", a2: "They come by themselves: every time you open it online you have the latest version.",
    q3: "What data does it use?", a3: "Without an account, none of yours. Your position only when you ask for it.", a3l: "Privacy",
    q4: "How do I remove it?", a4: "Like any other app: hold the icon and choose Remove or Uninstall.", web: "Use it without installing" },
  es: { title: "Instala LocaRide en el móvil", h1: "LocaRide en el móvil", sub: "Gratis, sin tienda. Un minuto y la tienes entre tus apps.",
    in_h: "Ya la tienes", in_p: "Estás usando LocaRide instalada en el móvil.", open: "Abrir LocaRide",
    ia_h: "Primero abre el navegador", ia_p: "Desde aquí no se puede instalar: es una ventana dentro de otra app.", ia_1a: "Toca", ia_1b: "arriba a la derecha", ia_2: "Elige", ia_2b: "Abrir en el navegador", ia_3: "Esta página se abre allí, con los pasos correctos", ia_c: "Abrir en Chrome", copy: "Copiar el enlace", copied: "Enlace copiado: pégalo en el navegador",
    pr_h: "Un toque y ya está", pr_b: "Instalar LocaRide", done: "Listo: busca el icono en la pantalla de inicio",
    io_1a: "Toca", io_1b: "Compartir", io_1c: "¿No lo ves? Está dentro de ⋯", io_2a: "Desliza y elige", io_2b: "Añadir a pantalla de inicio", io_3a: "Confirma con", io_3b: "Añadir",
    an_1a: "Toca", an_1b: "arriba a la derecha", an_2a: "Elige", an_2b: "Instalar aplicación", an_2c: "o «Añadir a pantalla de inicio»", an_3a: "Confirma con", an_3b: "Instalar",
    qr_h: "Escanéalo con el móvil", qr_p: "o abre locaride.app/installa en el navegador del móvil",
    q1: "¿Por qué no está en Play Store ni en App Store?", a1: "No hace falta: se instala desde el navegador y funciona como las demás apps.",
    q2: "¿Y las actualizaciones?", a2: "Llegan solas: cada vez que la abres con conexión tienes la última versión.",
    q3: "¿Qué datos usa?", a3: "Sin cuenta, ninguno tuyo. La ubicación solo cuando la pides tú.", a3l: "Privacidad",
    q4: "¿Y si quiero quitarla?", a4: "Como cualquier otra: mantén pulsado el icono y elige Eliminar o Desinstalar.", web: "Usarla sin instalar" }
};

if (typeof document !== "undefined") {
  const $ = (s) => document.querySelector(s), IT = { title: document.title, copied: "Link copiato: incollalo nel browser", done: "Fatto: cerca l'icona nella schermata Home" };
  document.querySelectorAll("[data-t]").forEach((e) => { IT[e.dataset.t] = e.textContent; });
  let ev = null, said = {}, lang = "it";
  const t = (k) => (lang === "it" ? IT : TXT[lang])[k] || IT[k];
  const words = () => {
    document.documentElement.lang = lang; document.title = t("title");
    document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t); });
    document.querySelectorAll("[data-l]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.l === lang)));
    for (const [id, k] of Object.entries(said)) $("#" + id).textContent = t(k);
  };
  const say = (id, k) => { said[id] = k; $("#" + id).textContent = t(k); };
  const show = () => {
    const ua = navigator.userAgent, w = whereAmI({ ua, standalone: matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, prompt: !!ev, touch: navigator.maxTouchPoints });
    document.querySelectorAll("[data-w]").forEach((e) => { e.hidden = !(e.dataset.w === w || (w === "prompt" && said.done && e.dataset.w === "prompt")); });
    $("#toChrome").hidden = !(w === "inapp" && /Android/.test(ua));
  };
  let saved = null; try { saved = localStorage.getItem("locaride_lang"); } catch { /* private mode */ }
  lang = pickLang(saved, navigator.languages || [navigator.language]); words(); show();
  document.querySelectorAll("[data-l]").forEach((b) => b.addEventListener("click", () => { lang = b.dataset.l; try { localStorage.setItem("locaride_lang", lang); } catch { /* private mode */ } words(); }));
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ev = e; show(); });
  addEventListener("appinstalled", () => say("done", "done"));
  $("#go").addEventListener("click", async () => {
    if (!ev) return;
    await ev.prompt(); const r = await ev.userChoice;                    // the event works once: refused = the menu steps stay
    if (r && r.outcome === "accepted") { say("done", "done"); $("#go").hidden = true; } else { ev = null; show(); }
  });
  $("#copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText("https://locaride.app/installa"); say("copied", "copied"); } catch { $("#copied").textContent = "locaride.app/installa"; } });
}

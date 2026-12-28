// ============================================================
// TOT HET LICHT AANGAAT
// 1 Inhoud   2 Instellingen   3 States   4 Beweging   5 Geluid
// 6 Sporen   7 De trap   8 De club   9 De bar en de wc
// 10 Licht aan   11 De lus
// ============================================================


// ---------- 1 INHOUD ----------
// Mijn eigen nacht in de club, in volgorde. Elke zin blijft een paar tellen staan.
// uur: wanneer de tekst opduikt (23 tot 31, want 24 = middernacht, 31 = 7 uur)
// x, y: plek op het scherm, van 0 (links/boven) tot 1 (rechts/onder)
const fragmenten = [
  { uur: 23.08, x: .50, y: .58, tekst: "Super luid. En donker." },
  { uur: 23.8, x: .50, y: .58, tekst: "Allemaal mensen tegen mij aan." },
  { uur: 24.4, x: .50, y: .58, tekst: "Dansen bij de dj booth." },
  { uur: 25.2, x: .50, y: .58, tekst: "De vloer plakt super hard." },
  { uur: 25.9, x: .50, y: .58, tekst: "Iedereen roept in mijn oor.", roept: true },
  { uur: 26.6, x: .50, y: .58, tekst: "Super warm. Mijn hand is zweterig." },
  { uur: 30.4, x: .50, y: .58, tekst: "We dansen tot het einde." }
];
const TEKSTDUUR = 5;               // seconden dat een zin blijft staan

// Vanaf ZOEK ben je je vrienden kwijt. Je vindt ze alleen met je flash.
const ZOEK = 27.2, ZOEK_EINDE = 30.1;
const PLEKKEN = [{ x: .40, y: .40 }, { x: .34, y: .47 }, { x: .62, y: .47 }, { x: .56, y: .42 }];


// ---------- 2 INSTELLINGEN ----------
// Hoelang een nacht duurt, in seconden.
// Voor je schermopname of een snelle test: zet ?nacht=20 achter het adres.
const NACHT = Number(new URLSearchParams(location.search).get("nacht")) || 30;
const WENNEN = 2.5;                // seconden tot je ogen gewend zijn
const BEGIN = 23, EINDE = 31;      // 23:00 tot 07:00
const DUWEN = 1.8;                 // seconden dat je de deur moet duwen
const FLITS = .9;                  // seconden dat je flash schijnt
const DRANKJE = .75;                // uren die je kwijt bent aan de bar
const AANSCHUIVEN = .25;           // uren per persoon in de rij voor de wc
const TREDEN = 18;                 // hoeveel treden de trap heeft
const EERSTE_LOCKER = 49;          // de lockers op mijn foto beginnen bij 049
const BOX = { x: .78, y: .25 };    // de dj booth, hier staat de geluidsbox

// De club is drie schermen breed. x = 0 tot 1 is de dansvloer, links daarvan
// (x onder 0) is de bar, rechts (x boven 1) is de wc.
const BAR_X = -.5, WC_X = 1.5;
const RAND = .15;                  // zo dicht bij de rand begin je te lopen

const $ = id => document.getElementById(id);
const canvas = $("vloer"), pen = canvas.getContext("2d");
const rustig = matchMedia("(prefers-reduced-motion: reduce)").matches;
const beperk = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));

for (const f of fragmenten) {
  f.el = document.createElement("p");
  f.el.className = "fragment";
  f.el.textContent = f.tekst;
  f.el.style.left = f.x * 100 + "%";
  f.el.style.top = f.y * 100 + "%";
  $("binnen").append(f.el);
}


// ---------- 3 STATES ----------
let state = "buiten";
let duwt = false, open = 0;        // de deur
let gezocht = 0;                   // hoeveel zakken je al controleerde
let mijnLocker = null, fouten = 0;
let nachtNr = 0;
let diepte = 0, stap = 0;          // hoe ver je op de trap bent (0 tot 1), en op welke trede
let tijd = 0;                      // seconden binnen
let gewend = 0;                    // 0 = verblind, 1 = je ogen zijn gewend
let flits = 0;                     // 1 = je maakt nu licht, daalt naar 0
let laatsteFlits = -10, aantalFlitsen = 0;
let vriend = { x: 0, y: 0, gevonden: false, mis: false };
let kijkt = 0;                     // waar je kijkt: -1 = bar, 0 = dansvloer, 1 = wc
let loopt = 0, loopDoel = null, pauze = 0;
let muisX = null;                  // plek van je muis, leeg op een touchscreen
let randVrij = false;              // pas lopen als je muis eerst van de rand weg was
let gesleept = false;
let schuld = 0;                    // uren die de teller nog moet inhalen (bar, wc)
let dronken = 0;                   // hoeveel drankjes je op hebt
let knal = 0, turbo = 0;           // boxen en ventilator, 1 = net aangetikt
let T = 0;                         // echte seconden, voor alle bewegingen
let schrikTijd = 0, volgendeBoe = 0;

function ga(naar) {
  state = naar;
  document.body.dataset.state = naar;
}

// --- Ticket: zit altijd in de laatste zak die je controleert
const zakken = [...document.querySelectorAll("#zakken button")];
const NIET = ["Hier niet.", "Ook niet.", "Ik had het toch?"];

function naarTicket() {
  duwt = false;
  gezocht = 0;
  zakken.forEach(z => z.disabled = false);
  $("ticket-tekst").textContent = "Waar is mijn ticket?";
  ga("ticket");
}
zakken.forEach(zak => zak.addEventListener("click", () => {
  zak.disabled = true;
  gezocht++;
  if (gezocht < zakken.length) {
    $("ticket-tekst").textContent = NIET[gezocht - 1];
  } else {
    $("ticket-tekst").textContent = "Gevonden. Gescand.";
    setTimeout(naarLocker, 1100);
  }
}));

// --- Lockers: een muur vol, en jij kiest er een
const SPULLEN = '<svg viewBox="0 0 60 74" fill="#120b26"><path d="M30 4a5 5 0 0 1 2 9.600V16l17 9 5 32-8 1-3-15v27H17V43l-3 15-8-1 5-32 17-9v-4h2a2.500 2.500 0 1 0-2.500-2.500H25A5 5 0 0 1 30 4z"/></svg>';

function maakWand() {
  const kolommen = Math.max(4, Math.round(innerWidth / 135)), rijen = Math.max(4, Math.round(innerHeight / 165));
  const wand = $("wand");
  wand.className = "";
  wand.style.setProperty("--kolommen", kolommen);
  wand.style.setProperty("--rijen", rijen);
  wand.replaceChildren(...Array.from({ length: kolommen * rijen }, (_, i) => {
    const nummer = String(EERSTE_LOCKER + i).padStart(3, "0");
    const kastje = document.createElement("button");
    kastje.className = "kastje";
    kastje.setAttribute("aria-label", "Locker " + nummer);
    kastje.innerHTML = '<span class="in">' + SPULLEN + '</span><span class="front"><b>' + nummer + '</b><i></i></span>';
    kastje.addEventListener("click", () => state === "terug" ? zoekLocker(kastje) : kiesLocker(kastje));
    return kastje;
  }));
}
function klap() { if (audio) toon("square", audio.currentTime, 190, 50, .09, .5); }

function naarLocker() {
  maakWand();
  mijnLocker = null;
  $("locker-zin").textContent = "Kies een locker.";
  $("naar-beneden").hidden = $("naar-buiten").hidden = true;
  ga("locker");
}
function kiesLocker(kastje) {
  if (mijnLocker) return;
  mijnLocker = kastje;
  kastje.classList.add("van-mij", "open");
  $("wand").classList.add("gekozen");
  $("locker-zin").textContent = "Je spullen erin.";
  klap();
  setTimeout(() => {
    kastje.classList.remove("open");
    klap();
    $("locker-zin").textContent = "Onthou je nummer.";
    $("naar-beneden").hidden = false;
  }, 1300);
}
$("naar-beneden").addEventListener("click", naarTrap);

// Op het einde van de nacht: welke was het ook alweer?
function naarTerug() {
  fouten = 0;
  $("wand").classList.remove("gekozen");
  mijnLocker.classList.remove("van-mij");
  $("locker-zin").textContent = "Welke was van jou?";
  $("naar-beneden").hidden = $("naar-buiten").hidden = true;
  ga("terug");
}
function zoekLocker(kastje) {
  if (!$("naar-buiten").hidden || kastje.classList.contains("open")) return;
  const juist = kastje === mijnLocker;
  if (!juist) fouten++;
  if (juist || fouten === 3) {
    mijnLocker.classList.add("van-mij", "open");
    $("locker-zin").textContent = juist ? "Je spullen zijn er nog." : "Iemand van de club deed hem voor je open.";
    $("naar-buiten").hidden = false;
  } else {
    kastje.classList.add("open");
    $("locker-zin").textContent = fouten === 1 ? "Niet van jou." : "Ook niet. Iedereen moet naar huis.";
  }
  klap();
}
addEventListener("pointermove", e => {
  $("locker").style.setProperty("--x", e.clientX + "px");
  $("locker").style.setProperty("--y", e.clientY + "px");
});
$("naar-locker").addEventListener("click", naarTerug);

// --- Trap: scrollen is afdalen
function naarTrap() {
  diepte = stap = 0;
  ga("trap");
  $("trap").scrollTop = 0;
  $("trap").focus({ preventScroll: true });
}

function naarBinnen() {
  tijd = gewend = flits = aantalFlitsen = snelheid = schuld = dronken = 0;
  laatsteFlits = -10;
  jij.x = doel.x = .5; jij.y = doel.y = .62;
  dezeNacht = [];
  fragmenten.forEach(f => f.el.style.opacity = 0);
  nachtNr++;
  vriend = { ...PLEKKEN[Math.floor(Math.random() * PLEKKEN.length)], gevonden: false, mis: false };
  kijkt = loopt = 0; loopDoel = null; randVrij = false;
  document.activeElement.blur();
  ga("binnen");
}

// --- 7 uur: muziek weg, licht aan, iedereen schrikt en roept boe
function lichtAan() {
  bewaar();
  canvas.style.transform = "";
  schrikTijd = 0;
  volgendeBoe = .55;               // heel even stil van het schrikken
  $("schrik").replaceChildren();
  ga("schrik");
}
function boe(x, y, groot) {
  const p = document.createElement("p");
  p.className = "boe";
  p.textContent = "B" + "O".repeat(1 + Math.floor(Math.random() * 3)) + "E" + "E".repeat(Math.floor(Math.random() * 4));
  p.style.left = x * 100 + "%";
  p.style.top = y * 100 + "%";
  p.style.fontSize = groot + "vmin";
  $("schrik").append(p);
  setTimeout(() => p.remove(), 1900);
  roepBoe();
}
$("schrik").addEventListener("pointerdown", e => boe(e.clientX / innerWidth, e.clientY / innerHeight, 26));

function naarVloer() {
  const aantal = oudeSporen.length;
  $("verslag").textContent =
    "Het is 07:00. " +
    (vriend.gevonden ? "Je vond je vrienden terug. " : "Je vrienden vond je niet terug. ") +
    (aantal > 1 ? "Er liggen sporen van " + aantal + " nachten." : "");
  ga("licht");
}

function naarBuiten() {
  open = 0;
  $("buiten-tekst").textContent = "23:00. Weer een rij. De vloer kent je nog.";
  ga("buiten");
}


// ---------- 4 BEWEGING ----------
// jij: waar je staat, van 0 tot 1. doel: waar je naartoe wil.
const jij = { x: .5, y: .8 }, doel = { x: .5, y: .8 };
let snelheid = 0;
const toetsen = {};
let houdt = false;                 // je vinger of muisknop is ingedrukt
let druk = null;                   // onthoudt waar en wanneer je drukte

addEventListener("pointermove", e => {
  if (e.pointerType === "touch") {
    muisX = null;
    if (druk && state === "binnen") {                         // op gsm: sleep de zaal opzij
      kijkt = beperk(kijkt - (e.clientX / innerWidth - doel.x) * 1.5, -1, 1);
      loopDoel = null;
    }
  } else muisX = e.clientX / innerWidth;
  if (druk && Math.hypot(e.clientX - druk.x, e.clientY - druk.y) > 14) gesleept = true;
  doel.x = e.clientX / innerWidth;
  doel.y = e.clientY / innerHeight;
});
addEventListener("pointerdown", e => {
  druk = { x: e.clientX, y: e.clientY, t: performance.now() };
  gesleept = false;
  doel.x = e.clientX / innerWidth;
  doel.y = e.clientY / innerHeight;
  if (!e.target.closest("button")) { houdt = true; if (state === "wc") wcDruk(); }
});
addEventListener("pointerup", e => {
  duwt = houdt = false;
  startGeluid();
  // Kort tikken zonder te slepen = licht maken
  const kort = druk && performance.now() - druk.t < 300 &&
               Math.hypot(e.clientX - druk.x, e.clientY - druk.y) < 12;
  if (kort && state === "binnen" && !e.target.closest("button")) maakLicht();
  if (kort && state === "wc" && !e.target.closest("button")) wcTik();
  if (state === "wc" && wcStap === 2) { lijn = null; bewaarSpiegel(); }
  if (gesleept && state === "binnen" && e.pointerType === "touch") loopDoel = Math.round(kijkt);   // val op je plek
  druk = null;
});
addEventListener("pointercancel", () => { duwt = houdt = false; druk = null; });
document.documentElement.addEventListener("pointerleave", () => muisX = null);
// Wie sleept, wil lopen en niet klikken
addEventListener("click", e => { if (gesleept && state === "binnen") { e.stopPropagation(); gesleept = false; } }, true);
addEventListener("blur", () => duwt = houdt = false);

$("deur").addEventListener("pointerdown", () => { duwt = true; startGeluid(); });
$("deur").addEventListener("contextmenu", e => e.preventDefault());

addEventListener("keydown", e => {
  toetsen[e.key] = true;
  const opKnop = document.activeElement.closest("button");
  if (state === "buiten" && document.activeElement === $("deur") && (e.key === " " || e.key === "Enter")) {
    e.preventDefault(); duwt = true; startGeluid();
  }
  if (e.key === " " && !opKnop && ["binnen", "bar", "wc"].includes(state)) {
    e.preventDefault();
    if (state === "binnen" && !e.repeat) maakLicht();
    if (state === "wc" && !e.repeat) wcTik();
    if (state === "bar") houdt = true;
  }
});
addEventListener("keyup", e => {
  toetsen[e.key] = false;
  if (e.key === " " || e.key === "Enter") duwt = houdt = false;
});

// Je flash toont de club in echte kleuren, maar daarna zie je even minder.
// Zoek je je vrienden, dan vind je ze alleen als je dicht genoeg schijnt.
function maakLicht() {
  if (tijd - laatsteFlits < FLITS) return;      // nooit snel na elkaar flitsen
  laatsteFlits = tijd;
  aantalFlitsen++;
  flits = 1;
  dezeNacht.push([rond(vloerX()), rond(jij.y), 0, -1]);
  if (zoekt() && !vriend.gevonden) {
    const afstand = Math.hypot((vriend.x - kijkt - doel.x) * B, (vriend.y - doel.y) * H);
    if (afstand < Math.min(B, H) * .5) { vriend.gevonden = true; vriend.wanneer = T; }
    else vriend.mis = true;
  }
}

// Door de club lopen: pijltjestoetsen, je muis aan de rand, of tik op een bord
function loop(dt) {
  let wil = (toetsen.ArrowRight ? 1 : 0) - (toetsen.ArrowLeft ? 1 : 0), metRand = false;
  pauze = Math.max(0, pauze - dt);
  if (muisX !== null && muisX > RAND && muisX < 1 - RAND) randVrij = true;
  if (!wil && muisX !== null && randVrij && !pauze) {
    if (muisX < RAND) wil = -.45 - .55 * (1 - muisX / RAND);
    if (muisX > 1 - RAND) wil = .45 + .55 * (1 - (1 - muisX) / RAND);
    metRand = wil !== 0;
  }
  if (wil) loopDoel = null;
  else if (loopDoel !== null) {
    wil = beperk((loopDoel - kijkt) * 5, -1, 1);
    if (Math.abs(loopDoel - kijkt) < .004) { kijkt = loopDoel; loopDoel = null; loopt = 0; return; }
  }
  loopt += (wil - loopt) * Math.min(1, dt * 9);
  const eerst = kijkt;
  kijkt = beperk(kijkt + loopt * dt * 1.5, -1, 1);
  if (metRand && eerst * kijkt < 0) { kijkt = loopt = 0; pauze = .7; }   // even halt op de dansvloer
}

function beweeg(dt) {
  const pas = dt * .7;
  if (state !== "binnen") {                                   // binnen loop je met de pijltjes, zie loop()
    if (toetsen.ArrowLeft)  doel.x -= pas;
    if (toetsen.ArrowRight) doel.x += pas;
  }
  if (toetsen.ArrowUp)    doel.y -= pas;
  if (toetsen.ArrowDown)  doel.y += pas;
  doel.x = beperk(doel.x); doel.y = beperk(doel.y);

  // Je loopt achter je muis aan, je springt niet
  const vorigeX = jij.x, vorigeY = jij.y, plakt = state === "binnen" && Math.hypot(jij.x + kijkt - .5, jij.y - .5) < .2;
  const volg = 1 - Math.exp(-dt * (plakt ? 2.2 : 7));       // op de dansvloer plakken je voeten
  jij.x += (doel.x - jij.x) * volg;
  jij.y += (doel.y - jij.y) * volg;
  const nu = Math.hypot(jij.x - vorigeX, jij.y - vorigeY) / dt;
  snelheid += (nu - snelheid) * .1;
}


// ---------- 5 GELUID ----------
// Geen mp3: de browser maakt de kick en de bas zelf.
let audio, filter, volume, volgende = 0, tel = 0, geluidAan = true;
const TEL = 60 / 128;              // 128 beats per minuut

function startGeluid() {
  if (!audio) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio = new Audio();
    filter = audio.createBiquadFilter();     // laat enkel lage tonen door
    filter.type = "lowpass";
    filter.frequency.value = 90;
    volume = audio.createGain();
    volume.gain.value = 0;
    filter.connect(volume).connect(audio.destination);
  }
  if (audio.state === "suspended" && !document.hidden) audio.resume();
}

function toon(soort, start, van, naar, duur, hard) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = soort;
  o.frequency.setValueAtTime(van, start);
  o.frequency.exponentialRampToValueAtTime(naar, start + duur * .4);
  g.gain.setValueAtTime(hard, start);
  g.gain.exponentialRampToValueAtTime(.001, start + duur);
  o.connect(g).connect(filter);
  o.start(start); o.stop(start + duur);
}

function speel() {
  if (!audio || audio.state !== "running") return;
  const nu = audio.currentTime;
  if (volgende < nu) volgende = nu + .05;
  while (volgende < nu + .15) {
    toon("sine", volgende, 150, 45, .32, .9);                                   // kick
    toon("sawtooth", volgende + TEL / 2, tel % 8 < 6 ? 55 : 65, 54, .2, .22);   // bas
    toon("square", volgende + TEL / 2, 7200, 6800, .04, .04);                   // tik
    volgende += TEL; tel++;
  }
  // Door een muur hoor je alleen bas. "helder" is hoeveel hoge tonen erdoor mogen.
  let helder = 90 + open * 160, hard = .25;                    // buiten
  if (state === "ticket" || state === "locker") { helder = 150; hard = .28; }
  if (state === "trap") {                                      // elke trede: luider en helderder
    helder = 150 * (1800 / 150) ** diepte;
    hard = .22 + diepte * .4;
  }
  if (state === "binnen") {
    const dicht = 1 - beperk(Math.hypot(jij.x + kijkt - BOX.x, jij.y - BOX.y) / 1.3);
    // Hoe dichter bij de wc, hoe meer de muziek weer achter een muur valt.
    const stil = beperk(kijkt * 1.1 - .2) * .85;
    helder = (1800 + 7000 * dicht ** 2) * (1 - stil) + 130 * stil;
    hard = (.5 + dicht * .2) * (1 - stil * .6);
  }
  if (state === "bar") { helder = 900; hard = .42; }
  if (state === "wc") { helder = 130; hard = .26; }            // achter de muur
  hard *= 1 + knal * .7;
  const muziekUit = !geluidAan || ["schrik", "licht", "terug"].includes(state);
  if (muziekUit) hard = 0;
  filter.frequency.setTargetAtTime(helder, nu, .15);
  volume.gain.setTargetAtTime(hard, nu, muziekUit ? .01 : .15);
}

// De piep van de betaalterminal
function piep() {
  if (!audio || !geluidAan) return;
  const o = audio.createOscillator(), g = audio.createGain(), nu = audio.currentTime;
  o.frequency.value = 1750;
  g.gain.setValueAtTime(.08, nu); g.gain.setValueAtTime(.001, nu + .16);
  o.connect(g).connect(audio.destination);
  o.start(nu); o.stop(nu + .18);
}

// Hoe hard de beat nu slaat: 1 = net op de kick, daarna zakt het naar 0
function slag() {
  if (rustig || !audio || audio.state !== "running" || !geluidAan) return 0;
  return beperk(((volgende - audio.currentTime) % TEL) / TEL);
}

// Eén "boe": acht stemmen die samen zakken, gefilterd tot een oe-klank
function roepBoe() {
  if (!audio || audio.state !== "running" || !geluidAan) return;
  const nu = audio.currentTime;
  const mond = audio.createBiquadFilter(), sterkte = audio.createGain();
  mond.type = "lowpass"; mond.frequency.value = 420; mond.Q.value = 6;
  sterkte.gain.setValueAtTime(.001, nu);
  sterkte.gain.exponentialRampToValueAtTime(.05, nu + .12);
  sterkte.gain.setValueAtTime(.05, nu + .8);
  sterkte.gain.exponentialRampToValueAtTime(.001, nu + 1.6);
  mond.connect(sterkte).connect(audio.destination);
  for (let i = 0; i < 8; i++) {
    const stem = audio.createOscillator(), hoogte = 105 + Math.random() * 150;
    stem.type = "sawtooth";
    stem.frequency.setValueAtTime(hoogte * 1.1, nu);
    stem.frequency.exponentialRampToValueAtTime(hoogte * .72, nu + 1.6);
    stem.connect(mond);
    stem.start(nu + Math.random() * .1); stem.stop(nu + 1.7);
  }
}

$("geluid").addEventListener("click", () => {
  startGeluid();
  geluidAan = !geluidAan;
  $("geluid").textContent = geluidAan ? "Geluid aan" : "Geluid uit";
  $("geluid").setAttribute("aria-pressed", geluidAan);
});
document.addEventListener("visibilitychange", () => {
  if (audio) document.hidden ? audio.suspend() : audio.resume();
});


// ---------- 6 SPOREN ----------
// Eén spoor = [x, y, richting, gewicht]. Gewicht -1 = hier maakte je licht.
// localStorage onthoudt ze in deze browser, ook als je de site sluit.
const rond = n => Math.round(n * 1000) / 1000;
let oudeSporen = [], dezeNacht = [];
let ontmoet = false;               // de meisjes aan de spiegel zie je maar één keer, ooit
try {
  // ?opnieuw achter het adres wist alles, handig voor een presentatie
  if (new URLSearchParams(location.search).has("opnieuw")) ["sporen", "ontmoet", "spiegel"].forEach(k => localStorage.removeItem(k));
  ontmoet = localStorage.getItem("ontmoet") === "ja";
} catch { }
try { oudeSporen = JSON.parse(localStorage.getItem("sporen")) || []; } catch { }

const vloerX = () => (jij.x + kijkt + 1) / 3;   // de hele club op één vloer
function laatSpoor(dt) {
  let vorig = null;
  for (let i = dezeNacht.length - 1; i >= 0 && !vorig; i--) if (dezeNacht[i][3] >= 0) vorig = dezeNacht[i];
  const dx = vorig ? (vloerX() - vorig[0]) * innerWidth : 99;
  const dy = vorig ? (jij.y - vorig[1]) * innerHeight : 99;
  if (Math.hypot(dx, dy) > 22) {
    if (dezeNacht.length < 4000) dezeNacht.push([rond(vloerX()), rond(jij.y), rond(Math.atan2(dy, dx)), 0]);
  } else {
    vorig[3] = rond(vorig[3] + dt);         // blijven staan maakt het spoor zwaarder
  }
}

function bewaar() {
  oudeSporen.push(dezeNacht);
  oudeSporen = oudeSporen.slice(-8);        // onthoud de laatste 8 nachten
  try { localStorage.setItem("sporen", JSON.stringify(oudeSporen)); } catch { }
}

$("naar-buiten").addEventListener("click", naarBuiten);
$("dweilen").addEventListener("click", () => {
  oudeSporen = [];
  try { localStorage.removeItem("sporen"); } catch { }
  $("verslag").textContent = "De vloer is proper. Niemand weet dat je er was.";
});


let plekVent;
let kwaliteit = 1, traag = 0;      // hapert het op een trager toestel, dan tekenen we iets minder scherp
let B, H;                          // breedte en hoogte van het scherm
function meet() {
  const scherp = Math.min(devicePixelRatio || 1, 1.5) * kwaliteit;
  B = innerWidth; H = innerHeight;
  canvas.width = B * scherp; canvas.height = H * scherp;
  pen.setTransform(scherp, 0, 0, scherp, 0, 0);
  plekVent = B > H ? [.48, .17] : [.18, .24];               // op gsm hangt de ventilator links
}
addEventListener("resize", meet);
meet();

function gloed(x, y, straal, kleur, sterkte, enkelHier) {
  const g = pen.createRadialGradient(x, y, 0, x, y, straal);
  g.addColorStop(0, `rgb(${kleur} / ${sterkte})`);
  g.addColorStop(1, `rgb(${kleur} / 0)`);
  pen.fillStyle = g;
  if (enkelHier) pen.fillRect(x - straal, y - straal, straal * 2, straal * 2);
  else pen.fillRect(0, 0, B, H);
}

// De vloer is van traanplaat, zoals op mijn foto
function tekenVloer() {
  const m = 46;
  pen.fillStyle = "rgb(18 11 38 / .055)";
  for (let r = 0; r * m < H + m; r++) for (let k = 0; k * m < B + m; k++) {
    pen.save();
    pen.translate(k * m, r * m);
    pen.rotate((r + k) % 2 ? .8 : -.8);
    pen.beginPath();
    pen.moveTo(-19, 0); pen.quadraticCurveTo(0, -8, 19, 0); pen.quadraticCurveTo(0, 8, -19, 0);
    pen.fill();
    pen.restore();
  }
}

function tekenSporen() {
  oudeSporen.forEach((nacht, i) => {
    const ouder = oudeSporen.length - 1 - i;                // 0 = deze nacht
    const sterkte = Math.max(.12, .5 - ouder * .1);
    nacht.forEach(([x, y, richting, gewicht], nr) => {
      pen.save();
      pen.translate(x * B, y * H);
      if (gewicht < 0) {                                    // hier maakte je licht
        pen.strokeStyle = `rgb(18 11 38 / ${sterkte})`;
        pen.lineWidth = 2;
        pen.beginPath(); pen.arc(0, 0, 26, 0, 7); pen.stroke();
      } else {
        pen.rotate(richting);
        const dik = 5 + Math.min(34, gewicht * 7);
        pen.translate(0, nr % 2 ? 9 : -9);                  // linkervoet, rechtervoet
        pen.fillStyle = `rgb(46 34 92 / ${sterkte})`;
        pen.beginPath(); pen.ellipse(0, 0, 11 + dik * .7, dik, 0, 0, 7); pen.fill();
      }
      pen.restore();
    });
  });
}


// ---------- 7 DE TRAP ----------
// Je kijkt door je eigen ogen naar beneden. Elke trede is een vlak in 3D dat
// we zelf naar het scherm omrekenen. De textuur komt uit mijn foto van de trap.
const trapFoto = new Image();
trapFoto.src = "fotos/trap.jpg";
const DIEP = .32, HOOG = .19, OOG = 1.6;     // maten in meter
const KIJK = .80;                            // hoe ver je hoofd naar beneden kijkt

function tekenTrap(s) {
  const f = H * .52, half = Math.max(1.15, B / H * 1.55);
  const trede = Math.floor(s), t = s - trede;
  const zacht = t * t * (3 - 2 * t);                        // je blijft even staan op elke trede
  const nu = trede + zacht;
  const deuk = rustig ? 0 : Math.sin(Math.PI * t) * .05 - Math.exp(-t * 9) * .035;   // je zakt door bij elke stap
  const zwaai = rustig ? 0 : Math.sin(Math.PI * nu) * .055;                           // van links naar rechts
  const oogY = OOG - nu * HOOG + deuk, oogZ = (nu + .5) * DIEP - .14;
  const sin = Math.sin(KIJK), cos = Math.cos(KIJK), beat = slag() * diepte;

  // Van een punt in de ruimte (x, y, z) naar een punt op het scherm
  const punt = (x, y, z) => {
    const dy = y - oogY, dz = z - oogZ, ver = Math.max(.12, dz * cos - dy * sin);
    return [B / 2 + (x - zwaai) * f / ver, H / 2 - (dy * cos + dz * sin) * f / ver, ver];
  };
  const vlak = (punten, kleur) => {
    pen.fillStyle = kleur;
    pen.beginPath();
    punten.forEach((p, i) => i ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1]));
    pen.fill();
  };

  pen.save();
  if (!rustig) { pen.translate(B / 2, H / 2); pen.rotate(Math.sin(Math.PI * nu) * .012); pen.scale(1.03, 1.03); pen.translate(-B / 2, -H / 2); }

  // Beneden: het licht van de club, dat meeklopt
  const onder = -TREDEN * HOOG, zEind = TREDEN * DIEP;
  const [, gy, gv] = punt(0, onder, zEind + 1.2);
  gloed(B / 2, gy, f * 5 / gv * (1 + beat * .25), "143 120 255", .35 + diepte * .4 + beat * .25);
  for (let i = -3; i <= 3; i++) {
    const a = punt(i * half / 3, onder, zEind), b = punt(i * half * .75, onder, zEind + 9);
    pen.strokeStyle = i % 2 ? "rgb(190 170 255 / .8)" : "rgb(110 70 255 / .8)";
    pen.lineWidth = f * .035 / a[2];
    pen.beginPath(); pen.moveTo(a[0], a[1]); pen.lineTo(b[0], b[1]); pen.stroke();
  }

  // De treden, van ver naar dichtbij
  for (let k = Math.min(TREDEN - 1, trede + 17); k >= Math.max(-1, trede - 2); k--) {
    const y = -k * HOOG, z = k * DIEP;
    const a = punt(-half, y, z), b = punt(half, y, z), c = punt(half, y, z + DIEP), d = punt(-half, y, z + DIEP);
    const c2 = punt(half, y - .05, z + DIEP), d2 = punt(-half, y - .05, z + DIEP);
    vlak([a, b, c, c2, d2, d], "#06030d");
    const licht = beperk(1.25 - (k - nu) * .055) * (.8 + beat * .3);
    if (trapFoto.complete && trapFoto.naturalWidth) {
      const repen = Math.ceil(beperk(Math.abs(a[1] - d[1]) / 5, 3, 26));
      for (let i = 0; i < repen; i++) {
        const p = punt(-half, y, z + DIEP * i / repen), q = punt(half, y, z + DIEP * (i + 1) / repen);
        const r = punt(half, y, z + DIEP * i / repen);
        pen.globalAlpha = beperk(licht * (1.05 - i / repen * .6));          // het ledje zit onder de vorige trede
        pen.drawImage(trapFoto, 0, 912 + i / repen * 190, 1490, 190 / repen, p[0], q[1] - .6, r[0] - p[0], p[1] - q[1] + 1.2);
      }
      pen.globalAlpha = 1;
    }
    // De ledlijn en de rand van de trede
    pen.lineCap = "butt";
    pen.strokeStyle = `rgb(200 180 255 / ${beperk(licht * .9)})`;
    pen.lineWidth = Math.max(1, f * .012 / a[2]);
    pen.beginPath(); pen.moveTo(a[0], a[1]); pen.lineTo(b[0], b[1]); pen.stroke();
    pen.strokeStyle = "#030106";
    pen.lineWidth = Math.max(1, f * .035 / d[2]);
    pen.beginPath(); pen.moveTo(d[0], d[1]); pen.lineTo(c[0], c[1]); pen.stroke();
  }

  // De leuning schuift langs je heen
  const leuning = k => punt(-half + .1, -k * HOOG + .92, (k + .5) * DIEP);
  pen.lineCap = "round";
  for (let k = trede + 16; k >= trede + 1; k--) {
    if (k > TREDEN) continue;
    const p = leuning(k), q = leuning(k + 1);
    if (k % 3 === 0) {
      const voet = punt(-half + .1, -k * HOOG, (k + .5) * DIEP);
      pen.strokeStyle = "#0a0614"; pen.lineWidth = f * .05 / voet[2];
      pen.beginPath(); pen.moveTo(p[0], p[1]); pen.lineTo(voet[0], voet[1]); pen.stroke();
    }
    pen.strokeStyle = "#1c1236"; pen.lineWidth = f * .055 / p[2];
    pen.beginPath(); pen.moveTo(p[0], p[1]); pen.lineTo(q[0], q[1]); pen.stroke();
  }

  // Je eigen voeten: de ene staat, de andere stapt twee treden verder
  for (const kant of [0, 1]) {
    const staat = trede % 2 === kant;
    const op = staat ? trede : trede - 1 + 2 * zacht;
    const y = -op * HOOG + (staat ? 0 : Math.sin(Math.PI * t) * .13) + .05;
    const z = (op + .5) * DIEP, x = kant ? .13 : -.13;
    const enkel = punt(x, y + .1, z - .09), zool = [], neus = [];
    for (let h = 0; h < 6.28; h += .35) {
      const breed = .052 + .012 * Math.sin(h);
      zool.push(punt(x + Math.cos(h) * (breed + .012), y - .03, z + .03 + Math.sin(h) * .162));
      neus.push(punt(x + Math.cos(h) * breed, y + .02, z + .03 + Math.sin(h) * .145));
    }
    const knieX = B / 2 + (kant ? 1 : -1) * f * .19, been = f * .085;
    vlak([[enkel[0] - been * .6, enkel[1]], [enkel[0] + been * .6, enkel[1]], [knieX + been * 1.5, H * 1.1], [knieX - been * 1.5, H * 1.1]], "#0b0716");
    vlak(zool, "#d8ceff");
    vlak(neus, "#171026");
    pen.strokeStyle = "#8f78ff"; pen.lineWidth = f * .008;
    for (let i = 0; i < 4; i++) {
      const l = punt(x - .03, y + .05, z + .0 + i * .028), r = punt(x + .03, y + .05, z + .0 + i * .028);
      pen.beginPath(); pen.moveTo(l[0], l[1]); pen.lineTo(r[0], r[1]); pen.stroke();
    }
  }
  pen.restore();
}


// ---------- 8 DE CLUB ----------
// Geen foto's, wel getekend naar mijn foto's: de ledlijnen, de boxen, de
// ventilator vol stof, de deur naar de wc. In het donker is alles
// paars, in het licht van je flash zie je de echte kleuren.
const SEC_PER_UUR = NACHT / (EINDE - BEGIN);
const uurNu = () => BEGIN + tijd / NACHT * (EINDE - BEGIN);
const zoekt = () => uurNu() >= ZOEK && uurNu() < ZOEK_EINDE;

function opPlek(x, y, draai, teken) {
  pen.save(); pen.translate(x * B, y * H); pen.rotate(draai); teken(); pen.restore();
}
function vorm(punten, vul, lijn, dik) {
  pen.beginPath();
  punten.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
  pen.closePath();
  if (vul) { pen.fillStyle = vul; pen.fill(); }
  if (lijn) { pen.strokeStyle = lijn; pen.lineWidth = dik || 2; pen.stroke(); }
}
function rondje(x, y, r, vul, lijn, dik) {
  pen.beginPath(); pen.arc(x, y, r, 0, 7);
  if (vul) { pen.fillStyle = vul; pen.fill(); }
  if (lijn) { pen.strokeStyle = lijn; pen.lineWidth = dik || 2; pen.stroke(); }
}

// Vijf ledlijnen die samenlopen, met kleur die erdoor schuift
function tekenLedlijnen(echt, beat) {
  const kleuren = ["170 120 255", "95 40 240"];
  for (let l = 0; l < 5; l++) {
    const x1 = B * .5 + (l - 2) * B * .012, y1 = H * .95, x2 = B * .5 + (l - 2) * B * .2, y2 = -H * .05;
    let van = 0, nr = Math.floor(T * 3) + l * 3;
    const schuif = (T * 3) % 1;
    const punt = v => [x1 + (x2 - x1) * v, y1 + (y2 - y1) * v];
    const verloop = pen.createLinearGradient(x1, y1, x2, y2);   // zelfde kleuren, maar zacht in elkaar: voor de gloed
    const dik = v => 1.5 + v * Math.min(B, H) * .008;
    const stukken = [];
    for (let i = 0; van < 1; i++) {
      const lang = .05 + .09 * Math.abs(Math.sin(nr * 12.9)), tot = Math.min(1, van + lang * (i ? 1 : 1 - schuif) + .01);
      const a = van ** 1.5, b = tot ** 1.5;                  // perspectief: boven zijn de stukken langer
      stukken.push([a, b, kleuren[nr % 2]]);
      verloop.addColorStop((a + b) / 2, `rgb(${kleuren[nr % 2]})`);
      van = tot; nr++;
    }
    const alfa = pen.globalAlpha;
    pen.lineCap = "butt";
    for (const breed of [16, 13, 10.5, 8, 6, 4, 2.5]) {      // veel dunne lagen maken een zachte gloed
      const w1 = dik(0) * breed / 2, w2 = dik(1) * breed / 2;
      pen.globalAlpha = alfa * (.028 + beat * .045);
      vorm([[x1 - w1, y1], [x1 + w1, y1], [x2 + w2, y2], [x2 - w2, y2]], verloop);
    }
    pen.globalAlpha = alfa;
    for (const [a, b, kleur] of stukken) {
      pen.beginPath(); pen.moveTo(...punt(a)); pen.lineTo(...punt(b));
      pen.strokeStyle = `rgb(${kleur} / ${.7 + beat * .3})`; pen.lineWidth = dik(b); pen.stroke();
    }
  }
}

function tekenBoxen(u, echt, beat) {
  const aan = wijst === "op-box", kast = aan ? "#4a22c4" : "#3512a0", rand = "rgb(150 110 255 / .35)", diep = "#1c0860";
  for (const kant of [-1, 1]) opPlek(BOX.x, BOX.y, kant * .13, () => {
    pen.translate(kant * u * .155, 0);
    const g = u * .14 * (1 + beat * .06 + knal * .14), hoorn = 1 + beat * .18 + knal * .3;
    pen.beginPath(); pen.roundRect(-g, -g, g * 2, g * 2.1, g * .16);
    pen.fillStyle = kast; pen.fill(); pen.strokeStyle = rand; pen.lineWidth = 2; pen.stroke();
    vorm([[-g * .3, -g * .82], [g * .42, -g * .82], [g * .42, -g * .36], [-g * .3, -g * .36]], diep, rand);
    vorm([[-g * .8, -g * .2], [g * .8, -g * .2], [g * .8, g * .9], [-g * .8, g * .9]], diep, rand);
    vorm([[-g * .55 * hoorn, g * .42], [0, g * .2], [g * .55 * hoorn, g * .42], [g * .28, g * .74], [-g * .28, g * .74]], kast, rand);
  });
}

let wiek = 0;                      // hoe ver de ventilator gedraaid is
function tekenVentilator(u, echt) {
  const lijn = wijst === "op-ventilator" ? "#9d7bff" : "#5a2be0", blad = "#1c0860";
  opPlek(plekVent[0], plekVent[1], 0, () => {
    const r = u * .1;
    rondje(0, 0, r, "#2a0d8a");
    for (let i = 0; i < 3; i++) {
      pen.save(); pen.rotate(wiek + i * 2.094);
      pen.beginPath(); pen.moveTo(0, 0); pen.quadraticCurveTo(r * .3, -r * .75, r * .75, -r * .5); pen.quadraticCurveTo(r * .7, -r * .05, 0, 0);
      pen.fillStyle = blad; pen.fill(); pen.restore();
    }
    for (let i = 2; i < 13; i++) rondje(0, 0, r * i / 12, null, lijn, i === 12 ? 4 : 1);
    pen.strokeStyle = lijn; pen.lineWidth = 1.5;
    for (let h = 0; h < 6.2; h += .524) { pen.beginPath(); pen.moveTo(Math.cos(h) * r * .15, Math.sin(h) * r * .15); pen.lineTo(Math.cos(h) * r, Math.sin(h) * r); pen.stroke(); }
    pen.fillStyle = "#5a2be0";            // stof aan het rooster
    for (let i = 0; i < 70; i++) { const h = i * 2.4, d = r * (.75 + .27 * Math.abs(Math.sin(i * 7.7))); pen.fillRect(Math.cos(h) * d, Math.sin(h) * d, 3, 6); }
    if (turbo > 0) for (let i = 0; i < 40; i++) {            // het stof vliegt eraf
      const h = i * 2.4, d = r * (1 + (1 - turbo) * (1.5 + Math.sin(i * 5) * 1.2));
      pen.fillStyle = `rgb(200 185 255 / ${turbo * .8})`;
      pen.fillRect(Math.cos(h) * d, Math.sin(h) * d + (1 - turbo) ** 2 * r, 4, 4);
    }
    rondje(0, 0, r * .15, "#7a4cff");
  });
}

// Letters van licht aan de muur
function neon(tekst, x, y, groot, fel, echt) {
  pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.font = `500 ${groot}px "Familjen Grotesk", Arial, sans-serif`;
  gloed(x, y, groot * 2.2, "150 90 255", .25 + fel * .3, true);
  pen.fillStyle = "#e6dbff"; pen.fillText(tekst, x, y);
}

// Een bord met een pijl, zoals het bord naar de wc op mijn foto
function tekenBord(x, y, u, tekst, kant, aan) {
  const b = bordMaat(u), h = b * .62;
  pen.save(); pen.translate(x, y - h * .5 - 14); pen.rotate(Math.sin(T * 1.2 + x) * .02 + knal * .06 * Math.sin(T * 30)); pen.translate(0, h * .5 + 14);
  pen.strokeStyle = "#5a2be0"; pen.lineWidth = 2;
  for (const k of [-.36, .36]) { pen.beginPath(); pen.moveTo(k * b, -h / 2); pen.lineTo(k * b, -h / 2 - 26); pen.stroke(); }
  pen.fillStyle = aan ? "#3a2a86" : "#14063f"; pen.fillRect(-b / 2, -h / 2, b, h);
  pen.strokeStyle = "#cbb8ff"; pen.lineWidth = 2; pen.strokeRect(-b / 2 + 5, -h / 2 + 5, b - 10, h - 10);
  pen.fillStyle = "#cbb8ff";
  const duw = Math.sin(T * 5) * 3;                          // de pijl wenkt een beetje
  pen.save(); pen.translate(kant * (b * (tekst.length > 3 ? .31 : .24) + duw), 0); pen.scale(kant, 1);
  const a = h * (tekst.length > 3 ? .2 : .27);
  vorm([[a, 0], [0, -a], [0, -a * .38], [-a * .9, -a * .38], [-a * .9, a * .38], [0, a * .38], [0, a]], "#cbb8ff");
  pen.restore();
  pen.font = `500 ${b * (tekst.length > 3 ? .165 : .27)}px "Familjen Grotesk", Arial, sans-serif`;
  pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.fillText(tekst, -kant * b * (tekst.length > 3 ? .15 : .17), h * .02);
  pen.restore();
}
const bordMaat = u => Math.max(104, u * .17);

// De bar: flessen in tegenlicht, een toog en iemand erachter
const barMaat = u => u * .34;
function tekenBar(u, echt) {
  const kleur = ["#8a5cff", "#4a1cc8", "#a985ff", "#3a12a8", "#c4aaff"];
  const s = barMaat(u), fel = wijst === "naar-bar" ? 1 : 0;
  pen.save();
  pen.translate(BAR_X * B, .50 * H);
  gloed(0, -s * .2, s * 1.9, "143 90 255", .4 + fel * .3, true);
  pen.fillStyle = `rgb(143 120 255 / ${.3 + fel * .2})`;
  pen.fillRect(-s, -s * .78, s * 2, s * 1.2);
  for (const plank of [0, 1]) {                             // twee planken vol flessen
    const vloer = plank ? s * .4 : -s * .2, maat = plank ? .5 : .42;
    pen.fillStyle = "#a985ff"; if (!plank) pen.fillRect(-s, vloer, s * 2, 2);
    for (let i = 0; i < 13; i++) {
      const x = -s * .9 + i * s * .15, hoog = s * maat * (.75 + .22 * Math.sin(i * 4.3 + plank * 2)), b = s * .047;
      pen.fillStyle = kleur[(i * 3 + plank) % 5];
      pen.beginPath();
      pen.moveTo(x - b, vloer); pen.lineTo(x - b, vloer - hoog * .62);
      pen.quadraticCurveTo(x - b, vloer - hoog * .76, x - b * .38, vloer - hoog * .82);
      pen.lineTo(x - b * .38, vloer - hoog); pen.lineTo(x + b * .38, vloer - hoog); pen.lineTo(x + b * .38, vloer - hoog * .82);
      pen.quadraticCurveTo(x + b, vloer - hoog * .76, x + b, vloer - hoog * .62); pen.lineTo(x + b, vloer);
      pen.fill();
    }
  }
  pen.save(); pen.beginPath(); pen.rect(-s * 2, -s * 2, s * 4, s * 2.4); pen.clip();   // zijn benen zitten achter de toog
  tekenIemand(s * .42, -s * .22, s * .36, 9, "#0f0530", .25, 3);
  pen.restore();
  pen.fillStyle = "#14063f"; pen.fillRect(-s * 1.2, s * .4, s * 2.4, s * .8);
  pen.fillStyle = "#c4aaff"; pen.fillRect(-s * 1.2, s * .4, s * 2.4, 4);
  for (const [gx, vol] of [[-.75, .7], [-.5, .4], [.05, .8]]) {   // glazen op de toog
    pen.fillStyle = "rgb(236 232 255 / .3)"; pen.fillRect(gx * s, s * .24, s * .09, s * .16);
    pen.fillStyle = "#c4aaff"; pen.fillRect(gx * s, s * (.4 - .16 * vol), s * .09, s * .16 * vol);
  }
  neon("bar", 0, -s * .98, s * .3, fel, echt);
  pen.restore();
}

// De wc: een deur waar licht uit valt, met stickers op de muur ernaast
const wcVloer = () => B > H ? .76 : .62;   // op gsm staat de deur hoger, anders zit ze achter de mensen
function tekenWc(u, echt) {
  const b = u * .27, h = u * .52, fel = wijst === "naar-wc" ? 1 : 0;
  pen.save();
  pen.translate(WC_X * B, wcVloer() * H);
  gloed(0, -h * .5, u * .55, "165 120 255", .4 + fel * .3, true);
  pen.fillStyle = fel ? "#cdb6ff" : "#a27bff"; pen.fillRect(-b / 2, -h, b, h);
  const kier = .12 + fel * -.22;                            // wijs je ernaar, dan gaat ze verder open
  vorm([[-b / 2, -h], [b * kier, -h + b * .14], [b * kier, 0], [-b / 2, 0]], "#1c0860");
  rondje(b * kier - u * .018, -h * .45, u * .008, "#cbb8ff");
  for (const [x, y, n] of [[-.32, -.40, 7], [-.25, -.27, 12], [-.36, -.24, 2], [.29, -.42, 5], [.35, -.30, 9], [.25, -.24, 18]])
    tekenSticker(x * u, y * u, u * .042, n, true);
  neon("wc", 0, -h - u * .075, u * .11, fel, echt);
  pen.restore();
}

// Silhouetten in de rook, zoals op mijn foto van de dansvloer: je ziet mensen
// van achteren, met hun handen in de lucht. Elke vorm wordt een keer zacht
// getekend en bewaard ("sprite"), daarna schuiven we ze alleen nog rond.
const sprites = new Map();
addEventListener("resize", () => sprites.clear());

function maakSprite(sleutel, breed, hoog, waas, kleur, teken) {
  if (sprites.has(sleutel)) return sprites.get(sleutel);
  const scherp = canvas.width / B, c = document.createElement("canvas");
  c.width = Math.ceil(breed * scherp); c.height = Math.ceil(hoog * scherp);
  const p = c.getContext("2d");
  // We tekenen de vorm buiten beeld en houden enkel haar wazige schaduw over
  p.shadowColor = kleur; p.shadowBlur = waas * scherp; p.shadowOffsetX = 9999;
  p.setTransform(scherp, 0, 0, scherp, -9999, 0);
  p.fillStyle = p.strokeStyle = "#000"; p.lineCap = p.lineJoin = "round";
  teken(p);
  sprites.set(sleutel, c);
  if (sprites.size > 160) sprites.delete(sprites.keys().next().value);
  return c;
}

// Hoofd en schouders. S = hoe hoog het hoofd is, soort = welk kapsel
function hoofdSprite(S, soort, kleur) {
  return maakSprite(`h${S | 0}|${soort}|${kleur}`, S * 4.4, S * 5.4, S * .09, kleur, p => {
    const x = S * 2.2, y = S * 1.2, r = S * .5;
    const bol = (dx, dy, straal) => { p.beginPath(); p.arc(x + dx * S, y + dy * S, straal * S, 0, 7); p.fill(); };
    p.beginPath(); p.ellipse(x, y, r * .8, r, 0, 0, 7); p.fill();
    p.fillRect(x - S * .2, y + S * .3, S * .4, S * .5);
    p.beginPath();                                          // schouders en rug
    p.moveTo(x - S * .2, y + S * .55);
    p.bezierCurveTo(x - S * .35, y + S * .8, x - S * .95, y + S * .72, x - S * 1.08, y + S * 1.25);
    p.bezierCurveTo(x - S * 1.2, y + S * 2.2, x - S * 1.0, y + S * 3, x - S * .95, y + S * 4.4);
    p.lineTo(x + S * .95, y + S * 4.4);
    p.bezierCurveTo(x + S * 1.0, y + S * 3, x + S * 1.2, y + S * 2.2, x + S * 1.08, y + S * 1.25);
    p.bezierCurveTo(x + S * .95, y + S * .72, x + S * .35, y + S * .8, x + S * .2, y + S * .55);
    p.fill();
    if (soort === 0) { bol(-.42, .05, .08); bol(.42, .05, .08); for (let i = 0; i < 9; i++) bol(-.32 + i * .08, -.4 - .07 * Math.sin(i * .4 + .3) - (i % 2) * .03, .1); }   // kort, met oren
    if (soort === 1) for (let i = 0; i < 16; i++) { const h = Math.PI + i / 15 * Math.PI, d = .42 + .05 * Math.sin(i * 5); bol(Math.cos(h) * d, Math.sin(h) * d - .02, .15 + .04 * Math.sin(i * 3)); }   // krullen
    if (soort === 2) { p.beginPath(); p.moveTo(x - S * .44, y - S * .1); p.quadraticCurveTo(x - S * .62, y + S * .7, x - S * .5, y + S * 1.35); p.lineTo(x + S * .5, y + S * 1.35); p.quadraticCurveTo(x + S * .62, y + S * .7, x + S * .44, y - S * .1); p.fill(); bol(0, -.1, .46); }   // lang haar
    if (soort === 3) { bol(.04, -.66, .21); bol(0, -.12, .44); }                                                       // knot
    if (soort === 4) { bol(0, -.12, .45); p.lineWidth = S * .2; p.beginPath(); p.moveTo(x, y - S * .2); p.quadraticCurveTo(x + S * .38, y + S * .4, x + S * .16, y + S * 1.2); p.stroke(); }   // staart
    if (soort === 5) { bol(0, -.1, .45); p.lineWidth = S * .1; p.beginPath(); p.moveTo(x - S * .44, y - S * .1); p.lineTo(x + S * .62, y - S * .06); p.stroke(); }   // pet
  });
}
// Bovenarm: een dikke, zachte lijn
function armSprite(S, kleur) {
  return maakSprite(`a${S | 0}|${kleur}`, S * .8, S * 1.6, S * .08, kleur, p => {
    p.lineWidth = S * .3; p.beginPath(); p.moveTo(S * .4, S * 1.3); p.lineTo(S * .4, S * .32); p.stroke();
  });
}
// Onderarm met een hand: 0 = open vingers, 1 = losse pols, 2 = wijzend
function handSprite(S, soort, kleur) {
  return maakSprite(`o${S | 0}|${soort}|${kleur}`, S * 1.6, S * 2.4, S * .055, kleur, p => {
    const x = S * .8;
    p.beginPath(); p.moveTo(x - S * .14, S * 2.25); p.lineTo(x - S * .075, S * .95); p.lineTo(x + S * .075, S * .95); p.lineTo(x + S * .14, S * 2.25); p.fill();
    p.lineWidth = S * .16; p.beginPath(); p.moveTo(x, S * 2.2); p.lineTo(x, S); p.stroke();
    p.save(); p.translate(x, S * .95); p.rotate([.1, 1.15, -.15][soort]);
    p.beginPath(); p.ellipse(0, -S * .13, S * .115, S * .17, 0, 0, 7); p.fill();
    const vinger = (hoek, lang, krom) => {
      p.lineWidth = S * .055; p.beginPath(); p.moveTo(Math.sin(hoek) * S * .1, -S * .2 - Math.cos(hoek) * S * .03);
      p.quadraticCurveTo(Math.sin(hoek) * S * (.1 + lang * .6), -S * .2 - Math.cos(hoek) * S * lang * .7, Math.sin(hoek + krom) * S * (.1 + lang), -S * .2 - Math.cos(hoek + krom) * S * lang); p.stroke();
    };
    if (soort === 2) { vinger(-.1, .36, 0); vinger(.25, .13, 0); vinger(.5, .1, 0); }
    else { vinger(-.45, .28, -.1); vinger(-.12, .35, .05); vinger(.18, .33, .12); vinger(.5, .26, .25); }
    p.lineWidth = S * .06; p.beginPath(); p.moveTo(-S * .08, -S * .06); p.lineTo(-S * .25, -S * .2); p.stroke();   // duim
    p.restore();
  });
}
function plaatsSprite(c, x, y, hoek, ankerX, ankerY, spiegel) {
  const scherp = canvas.width / B;
  pen.save(); pen.translate(x, y); if (hoek) pen.rotate(hoek); if (spiegel) pen.scale(-1, 1);
  pen.drawImage(c, -ankerX, -ankerY, c.width / scherp, c.height / scherp);
  pen.restore();
}

// Eén iemand. x, y = het midden van het hoofd, S = hoogte van het hoofd.
// Het nummer bepaalt kapsel, tempo en of de armen omhoog gaan.
function tekenIemand(x, y, S, nr, kleur, energie, soort) {
  const eigen = Math.abs(Math.sin(nr * 78.23)), maat = T * 2.133 * Math.PI, traag = maat * .5 + eigen * 6;
  y -= Math.abs(Math.sin(maat + (nr % 3) * .4)) * S * .13 * energie * (1 + knal * 3) + knal * S * .3 * energie;
  x += Math.sin(traag) * S * .12 * energie;
  if (energie > .3) for (const k of [-1, 1]) {              // de armen, achter het lichaam
    const kans = Math.abs(Math.sin(nr * 31.7 + k * 5));
    if (kans < .5) continue;
    const boven = k * (.35 + eigen * .45 + Math.sin(traag + k) * .13), onder = -k * (.1 + kans * .35) + Math.sin(maat * .5 + nr + k) * .22;
    const sx = x + k * S * .78, sy = y + S * 1.12, ex = sx + Math.sin(boven) * S * .98, ey = sy - Math.cos(boven) * S * .98;
    plaatsSprite(armSprite(S, kleur), sx, sy, boven, S * .4, S * 1.3);
    plaatsSprite(handSprite(S, (nr + (k > 0 ? 1 : 0)) % 3, kleur), ex, ey, onder, S * .8, S * 2.2, k < 0);
  }
  plaatsSprite(hoofdSprite(S, soort ?? nr % 6, kleur), x, y, Math.sin(traag) * .05 * energie, S * 2.2, S * 1.2);
}

// Rook: grote zachte wolken die traag voorbij drijven
function tekenRook(laag, sterkte, u, kleur) {
  const wolk = maakSprite("rook" + kleur, 220, 220, 60, `rgb(${kleur})`, p => {
    for (let i = 0; i < 6; i++) { p.beginPath(); p.arc(110 + Math.sin(i * 2.1) * 26, 110 + Math.cos(i * 3.3) * 20, 26, 0, 7); p.fill(); }
  });
  pen.save(); pen.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i++) {
    const maat = u * (.9 + .5 * Math.abs(Math.sin(i * 7 + laag))), baan = B + maat * 2;
    const x = (((i * .37 + laag * .21) * baan + T * u * .02 * (i % 2 ? 1 : -1.3) - kijkt * B * (.5 + laag * .15)) % baan + baan) % baan - maat;
    pen.globalAlpha = sterkte * (.6 + .4 * Math.sin(T * .3 + i + laag));
    pen.drawImage(wolk, x - maat / 2, H * (.42 + laag * .09 + .08 * Math.sin(i * 5)) - maat * .3, maat * 1.6, maat * .8);
  }
  pen.restore();
}

// Beeldruis, zoals een gsm-foto in het donker
const ruis = document.createElement("canvas");
ruis.width = ruis.height = 160;
{ const p = ruis.getContext("2d"), d = p.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = v * .8; d.data[i + 1] = v * .6; d.data[i + 2] = v; d.data[i + 3] = 26; }
  p.putImageData(d, 0, 0); }
const ruisPatroon = pen.createPattern(ruis, "repeat");
function tekenRuis() {
  const x = Math.floor(Math.random() * 160), y = Math.floor(Math.random() * 160);
  pen.save(); pen.translate(-x, -y); pen.fillStyle = ruisPatroon; pen.fillRect(0, 0, B + 160, H + 160); pen.restore();
}

// Het publiek, vijf rijen diep. Hoe verder, hoe meer ze oplossen in de rook
const RIJEN = [
  { y: .600, S: .042, kleur: "#4a1cc0" },
  { y: .635, S: .058, kleur: "#3a15a0" },
  { y: .685, S: .082, kleur: "#290d78" },
  { y: .765, S: .122, kleur: "#180748" },
  { y: .900, S: .185, kleur: "#0a0320" }
];
const mensMaat = () => Math.min(H, Math.max(B, H * .62));   // op gsm iets groter, zodat je er middenin staat
function tekenRij(r) {
  const rij = RIJEN[r], u = mensMaat(), S = u * rij.S, breed = S * (r < 4 ? 1.75 : 2.5), schuif = kijkt * B * (.86 + r * .13);
  for (let i = Math.floor(schuif / breed) - 2; i <= Math.ceil((schuif + B) / breed) + 2; i++) {
    const nr = (i + 400) * 7 + r * 13 + (nachtNr % 3);
    let x = (i + .5 + Math.sin(nr * 3.1) * .3) * breed - schuif;
    const weg = x - jij.x * B, dicht = Math.max(0, 1 - Math.abs(weg) / (S * 3));
    x -= Math.sign(weg || 1) * dicht * S * .35;             // ze komen tegen je aan staan
    tekenIemand(x, H * rij.y + Math.sin(nr * 5.7) * S * .3, S, nr, rij.kleur, 1);
  }
}

// Je vriend: een figuur van ledpuntjes, zoals het scherm achter de dj
function tekenVriend(u, echt) {
  gloed(vriend.x * B, vriend.y * H, u * .34, "14 4 48", .9, true);     // donker erachter, zodat de puntjes opvallen
  const hoog = u * .46, stip = hoog / 26, zwaait = Math.sin(T * 9) * .5;
  opPlek(vriend.x, vriend.y, 0, () => {
    for (let r = 0; r < 26; r++) for (let k = -10; k <= 10; k++) {
      const x = k, y = r - 4, arm = Math.abs(Math.abs(x) - (4 + (8 - y) * .55 + zwaait));
      const erin = Math.hypot(x, y - 1) < 3.3 || (Math.abs(x) < 4 - (y > 14 ? .6 : 0) && y > 5 && y < 15) ||
                   (y > 14 && Math.abs(x) > .6 && Math.abs(x) < 3.6) || (y > -3 && y <= 8 && arm < 1.1);
      if (!erin) continue;
      const nr = (r * 7 + k * 3 + Math.floor(T * 8)) & 3;
      pen.fillStyle = echt || vriend.gevonden ? ["#fff", "#ff5fd2", "#8fb4ff", "#ffc2f0"][nr] : "#8f78ff";
      pen.beginPath(); pen.arc(x * stip, y * stip - hoog * .4, stip * .38, 0, 7); pen.fill();
    }
  });
}

let wijst = "";                    // boven welke knop je muis hangt
document.querySelectorAll(".plek").forEach(k => {
  k.addEventListener("pointerenter", () => wijst = k.id);
  k.addEventListener("pointerleave", () => wijst = "");
});
function zetKnop(id, x, y, b, h) {
  const k = $(id), zicht = x > -b / 2 && x < B + b / 2;
  k.style.display = zicht ? "" : "none";
  if (!zicht) return;
  k.style.width = b + "px"; k.style.height = h + "px";
  k.style.transform = `translate(${x - b / 2}px, ${y - h / 2}px)`;
}
[["bord-bar", -1], ["bord-wc", 1], ["bord-terug1", 0], ["bord-terug2", 0]].forEach(([id, plek]) =>
  $(id).addEventListener("click", () => { loopDoel = plek; randVrij = false; }));

// Het ledscherm achter de dj: een zacht gloeiend vlak in de rook
function tekenScherm(u, beat) {
  const w = Math.min(B * .30, u * .42), t = H * .37, o = H * .66, m = B * .5;
  const punten = g => [[m - w - g, t - g], [m + w * 1.04 + g, t - H * .022 - g], [m + w * .98 + g, o + g], [m - w * .9 - g, o + g]];
  for (const [groei, a] of [[26, .10], [17, .14], [9, .2], [3, .35], [0, .75]]) vorm(punten(groei), `rgb(112 48 255 / ${a * (.75 + beat * .25)})`);
  gloed(m, H * .47, w * 1.15, "190 140 255", .55 + beat * .35);
}

function tekenBinnen() {
  const schijn = beperk(flits * 2.5), u = Math.min(B, H), beat = slag();

  // De rook kleurt alles paars: licht rond het scherm, bijna zwart onderaan
  const lucht = pen.createLinearGradient(0, 0, 0, H);
  lucht.addColorStop(0, "#1c0555"); lucht.addColorStop(.42, "#330d98"); lucht.addColorStop(.62, "#2f0b8c"); lucht.addColorStop(1, "#0a0320");
  pen.fillStyle = lucht; pen.fillRect(0, 0, B, H);

  pen.save();
  pen.translate(-kijkt * B, 0);                             // de hele zaal schuift mee als je loopt
  gloed(B * .5, H * .5, u * (.85 + beat * .1), "110 40 245", .3 + beat * .4, true);
  pen.globalAlpha = .55; tekenLedlijnen(false, beat); pen.globalAlpha = 1;
  tekenScherm(u, beat);
  pen.globalAlpha = .8; tekenBoxen(u, false, beat); tekenVentilator(u, false); pen.globalAlpha = 1;
  if (kijkt < 0) tekenBar(u, false);
  if (kijkt > 0) tekenWc(u, false);
  pen.restore();

  // Je flash: de rook licht op en iedereen wordt een scherp silhouet
  if (schijn) gloed(jij.x * B, jij.y * H, u * 1.1, "232 218 255", schijn * .85);

  tekenRook(0, .20, u, "90 30 230");
  tekenRij(0); tekenRij(1);
  tekenRook(1, .20, u, "80 26 210");
  pen.save(); pen.translate(-kijkt * B, 0);
  if (zoekt() && schijn > .15 || vriend.gevonden) tekenVriend(u, true);
  pen.restore();
  tekenRij(2);
  tekenRook(2, .20, u, "64 18 180");
  const grond = pen.createLinearGradient(0, H * .78, 0, H * .9);   // geen licht tussen de lichamen onderaan
  grond.addColorStop(0, "rgb(24 7 72 / 0)"); grond.addColorStop(1, "#180748");
  pen.fillStyle = grond; pen.fillRect(0, H * .78, B, H * .22);
  tekenRij(3);
  tekenRook(3, .13, u, "50 14 150");
  tekenRij(4);

  const onder = pen.createLinearGradient(0, H * .6, 0, H);
  onder.addColorStop(0, "rgb(6 2 18 / 0)"); onder.addColorStop(1, "rgb(6 2 18 / .8)");
  pen.fillStyle = onder; pen.fillRect(0, H * .6, B, H * .4);

  // Je ogen moeten nog wennen: eerst zie je enkel iets rond jezelf
  if (gewend < 1 && !schijn) {
    const x = jij.x * B, y = jij.y * H, zicht = pen.createRadialGradient(x, y, 0, x, y, u * (.4 + gewend));
    zicht.addColorStop(0, `rgb(5 3 8 / ${(1 - gewend) * .35})`); zicht.addColorStop(1, `rgb(5 3 8 / ${(1 - gewend) * .92})`);
    pen.fillStyle = zicht; pen.fillRect(0, 0, B, H);
  }
  tekenRuis();

  // De borden, en de onzichtbare knoppen die erboven liggen
  const rand = bordMaat(u) * .62 + 6;
  for (const [id, wx, tekst, kant] of [["bord-bar", rand, "bar", -1], ["bord-wc", B - rand, "wc", 1], ["bord-terug1", -rand - 8, "dansen", 1], ["bord-terug2", B + rand + 8, "dansen", -1]]) {
    const bx = wx - kijkt * B, by = H * (tekst === "dansen" && B < H ? .24 : .47);   // op gsm hangt het hoger
    if (bx > -rand && bx < B + rand) tekenBord(bx, by, u, tekst, kant, wijst === id);
    zetKnop(id, bx, by, bordMaat(u) * 1.1, bordMaat(u) * .75);
  }
  const s = barMaat(u);
  zetKnop("naar-bar", (BAR_X - kijkt) * B, H * .50, s * 2.2, s * 2.3);
  zetKnop("naar-wc", (WC_X - kijkt) * B, H * wcVloer() - u * .3, u * .42, u * .72);
  zetKnop("op-box", (BOX.x - kijkt) * B, BOX.y * H, u * .58, u * .32);
  zetKnop("op-ventilator", (plekVent[0] - kijkt) * B, plekVent[1] * H, u * .22, u * .22);

  // Elk drankje maakt de zaal een beetje dubbel en scheef
  if (dronken && !rustig) {
    const scherp = canvas.width / B;
    pen.save();
    pen.globalAlpha = Math.min(.5, .2 + dronken * .1);
    pen.drawImage(canvas, 0, 0, canvas.width, canvas.height, Math.sin(T * 1.3) * u * .018 * dronken, Math.cos(T * .9) * u * .008 * dronken, canvas.width / scherp, canvas.height / scherp);
    pen.restore();
    canvas.style.transform = `rotate(${Math.sin(T * .8) * .5 * dronken}deg) scale(${1 + dronken * .02})`;
  }

  // Je vrienden schijnen terug: een klein lichtje dat traag knippert
  if (zoekt() && !vriend.gevonden) {
    const aan = .35 + .65 * (Math.sin(T * 9) > 0 ? 1 : 0);
    gloed((vriend.x - kijkt) * B, vriend.y * H, u * .09, "255 255 255", aan);
    rondje((vriend.x - kijkt) * B, vriend.y * H, 4, `rgb(255 255 255 / ${aan})`);
  }
  $("flits").style.opacity = beperk(flits * 5 - 4) * (rustig ? .15 : .6);
}

const zoekTekst = document.createElement("p");
zoekTekst.className = "fragment";
$("binnen").append(zoekTekst);

// De teller loopt van 23:00 naar 07:00
function toonKlok() {
  const uur = uurNu();
  const minuten = Math.min(EINDE * 60, Math.floor(uur * 60));
  $("klok").textContent = String(Math.floor(minuten / 60) % 24).padStart(2, "0") + ":" + String(minuten % 60).padStart(2, "0");
}

function toonTeksten() {
  const uur = uurNu();
  for (const f of fragmenten) {
    const bezig = (uur - f.uur) * SEC_PER_UUR, duur = Math.min(TEKSTDUUR, SEC_PER_UUR * .7);        // hoelang deze tekst er al is
    f.el.style.opacity = beperk(bezig / .4) * beperk((duur - bezig) / .5) * beperk(1 - Math.abs(kijkt) * 2);
    if (f.roept) f.el.style.scale = .6 + beperk(bezig / duur) * .75 + slag() * .08;   // steeds dichter bij je oor
  }
  zoekTekst.textContent = vriend.gevonden ? "Gevonden." : "Waar zijn mijn vrienden?";
  zoekTekst.style.left = "50%";
  zoekTekst.style.top = "58%";
  // De vraag staat er even groot, daarna blijft enkel de hint onderaan
  const sinds = vriend.gevonden ? T - vriend.wanneer : (uur - ZOEK) * SEC_PER_UUR;
  zoekTekst.style.opacity = zoekt() || vriend.gevonden ? beperk((6 - sinds) / .5) * beperk(1 - Math.abs(kijkt) * 2) : 0;

  toonKlok();


let hint = "";
  if (zoekt() && !vriend.gevonden) {
    hint = Math.abs(kijkt) > .5 ? "Je vrienden zijn op de dansvloer." : vriend.mis ? "Hier niet." : "Tik op het lichtje om te flashen.";
  } else if (kijkt === 0 && tijd < 8 && dronken === 0) hint = muisX === null ? "Sleep om rond te lopen." : "Ga naar links of rechts om rond te lopen.";
  else if (kijkt < -.7) hint = "Tik op de bar.";
  else if (kijkt > .7) hint = "Tik op de deur.";
  if ($("hint").textContent !== hint) $("hint").textContent = hint;
}


// ---------- 9 DE BAR EN DE WC ----------
// Terwijl je hier bent, staat de dansvloer stil. Maar het kost wel tijd:
// "schuld" zijn uren die de teller daarna razendsnel inhaalt.
let barStap = 0, glas = 1, betaald = false, klaarOp = 0;
let wcStap = 0, rij = 0, rijSchuif = 0;
let spiegel = [], lijn = null;     // wat je op de spiegel tekent en plakt, blijft hangen
try { spiegel = JSON.parse(localStorage.getItem("spiegel")) || []; } catch { }

function zeg(zin, uitleg) { $("scene-zin").textContent = zin; $("scene-uitleg").textContent = uitleg; }
function terugDansen() {
  if (state === "wc" && wcStap === 2 && !ontmoet) {          // de meisjes zie je maar een keer
    ontmoet = true;
    try { localStorage.setItem("ontmoet", "ja"); } catch { }
  }
  jij.x = doel.x = .5; jij.y = doel.y = .62;
  gewend = .3;
  loopDoel = 0; randVrij = false;                            // je loopt vanzelf terug naar de dansvloer
  ga("binnen");
}
$("terug-dansen").addEventListener("click", terugDansen);

$("naar-bar").addEventListener("click", () => {
  barStap = 0; glas = 1; betaald = false;
  jij.x = doel.x = .2; jij.y = doel.y = .4;
  zeg("Een drankje aan de bar.", "Hou je kaart tegen de terminal.");
  $("terug-dansen").hidden = false;
  canvas.style.transform = "";
  ga("bar");
});
$("naar-wc").addEventListener("click", () => {
  wcStap = 0; rij = 5; rijSchuif = 0; betaald = false;
  zeg("Een super lange rij.", "Tik om aan te schuiven.");
  $("terug-dansen").hidden = false;
  canvas.style.transform = "";
  ga("wc");
});
$("op-box").addEventListener("click", () => {                // een extra bas, en iedereen springt
  knal = 1;
  if (audio) toon("sine", audio.currentTime, 110, 28, .9, 1.6);
});
$("op-ventilator").addEventListener("click", () => turbo = 1);

// --- Betalen: je kaart volgt je hand, de terminal piept als je dicht genoeg bent
const TERMINAL = { x: .62, y: .40 };
function tekenBetalen(u) {
  const tx = TERMINAL.x * B, ty = TERMINAL.y * H, dicht = Math.hypot(jij.x * B - tx, jij.y * H - ty) < u * .17;
  gloed(tx, ty, u * .6, "110 80 255", .4);
  pen.save(); pen.translate(tx, ty); pen.rotate(.08);
  pen.fillStyle = "#171029"; pen.strokeStyle = "#8f78ff"; pen.lineWidth = 2;
  pen.beginPath(); pen.roundRect(-u * .12, -u * .19, u * .24, u * .38, u * .03); pen.fill(); pen.stroke();
  pen.fillStyle = betaald ? "#14d6a4" : "#c9bdff";
  pen.beginPath(); pen.roundRect(-u * .095, -u * .165, u * .19, u * .12, u * .012); pen.fill();
  pen.strokeStyle = pen.fillStyle = "#120b26"; pen.lineWidth = u * .009; pen.lineCap = "round";
  if (betaald) { pen.beginPath(); pen.moveTo(-u * .03, -u * .105); pen.lineTo(-u * .008, -u * .082); pen.lineTo(u * .036, -u * .13); pen.stroke(); }
  else for (let i = 1; i < 4; i++) { pen.beginPath(); pen.arc(-u * .03, -u * .105, u * .016 * i, -.8, .8); pen.stroke(); }
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { pen.fillStyle = "#4a3590"; pen.beginPath(); pen.roundRect(-u * .085 + k * u * .062, -u * .015 + r * u * .044, u * .046, u * .03, 4); pen.fill(); }
  pen.restore();
  pen.save(); pen.translate(jij.x * B, jij.y * H); pen.rotate(-.25);
  pen.fillStyle = "#a792ff"; pen.beginPath(); pen.roundRect(-u * .13, -u * .08, u * .26, u * .16, u * .015); pen.fill();
  pen.fillStyle = "#e9e3ff"; pen.beginPath(); pen.roundRect(-u * .1, -u * .025, u * .045, u * .035, 4); pen.fill();
  pen.fillStyle = "#4a2ad8"; pen.fillRect(-u * .13, u * .035, u * .26, u * .012);
  pen.restore();
  if (dicht && !betaald) { betaald = true; klaarOp = T + .8; piep(); }
  return betaald && T > klaarOp;
}

// --- De bar
function tekenBarScene(dt, u) {
  gloed(B * .5, H * .2, Math.max(B, H) * .7, "92 60 255", .3 + slag() * .2);
  if (barStap === 0) {
    if (tekenBetalen(u)) {
      barStap = 1; houdt = false; schuld += DRANKJE;
      zeg("Betaald met de kaart.", "Houd ingedrukt om te drinken.");
    }
    return;
  }
  if (barStap === 1 && houdt) glas = Math.max(0, glas - dt / 1.5);
  if (barStap === 1 && glas === 0) {
    barStap = 2; klaarOp = T + .9; dronken = Math.min(4, dronken + 1);
    zeg("Op. Terug dansen.", "");
  }
  if (barStap === 2 && T > klaarOp) { terugDansen(); return; }

  // Het glas: kantelt terwijl je drinkt, de drank blijft waterpas
  const hoek = houdt && barStap === 1 ? .35 : 0, boven = u * .15, onder = u * .11, hoog = u * .44;
  tekenBarScene.hoek = (tekenBarScene.hoek || 0) + (hoek - (tekenBarScene.hoek || 0)) * Math.min(1, dt * 8);
  const a = tekenBarScene.hoek;
  gloed(B * .5, H * .42, u * .5, "160 135 255", .35 * glas + .1);
  pen.save(); pen.translate(B * .5, H * .42); pen.rotate(-a);
  pen.save();
  vormPad([[-boven, -hoog / 2], [boven, -hoog / 2], [onder, hoog / 2], [-onder, hoog / 2]]); pen.clip();
  pen.fillStyle = "rgb(200 185 255 / .1)"; pen.fillRect(-u, -u, u * 2, u * 2);
  pen.rotate(a);
  const top = hoog / 2 - glas * hoog * .84;
  const drank = pen.createLinearGradient(0, top, 0, hoog / 2);
  drank.addColorStop(0, "#c9bdff"); drank.addColorStop(1, "#5a2fe8");
  pen.fillStyle = drank; pen.fillRect(-u, top + Math.sin(T * 5) * 2, u * 2, u);
  for (let i = 0; i < 3; i++) {                              // ijsblokjes drijven mee
    pen.save(); pen.translate((i - 1) * u * .062, Math.min(top + u * .035, hoog / 2 - u * .04) + Math.sin(T * 3 + i) * 3); pen.rotate(i + Math.sin(T + i) * .15);
    pen.fillStyle = "rgb(255 255 255 / .38)"; pen.fillRect(-u * .027, -u * .027, u * .054, u * .054); pen.restore();
  }
  pen.restore();
  pen.lineWidth = u * .009; pen.strokeStyle = "#ece8ff"; pen.lineJoin = "round";
  vormPad([[-boven, -hoog / 2], [-onder, hoog / 2], [onder, hoog / 2], [boven, -hoog / 2]], true); pen.stroke();
  pen.restore();
}
function vormPad(punten, los) {
  pen.beginPath(); punten.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y)); if (!los) pen.closePath();
}

// --- De wc: rij, weer betalen, spiegel
function wcTik() {
  if (wcStap === 0 && rijSchuif < .2) {
    rij--; rijSchuif = 1; schuld += AANSCHUIVEN;
    if (rij === 0) {
      wcStap = 1; jij.x = doel.x = .2; jij.y = doel.y = .4;
      zeg("Voor de wc moet ik weer betalen.", "Hou je kaart tegen de terminal.");
    } else zeg("Een super lange rij.", "Nog " + rij + " voor jou.");
  } else if (wcStap === 2) {
    spiegel.push({ x: rond(doel.x), y: rond(doel.y), s: Math.floor(Math.random() * 1000) });
    bewaarSpiegel();
  }
}
function wcDruk() {
  if (wcStap !== 2) return;
  lijn = { l: [[rond(doel.x), rond(doel.y)]] };
  spiegel.push(lijn);
}
addEventListener("pointermove", e => {
  if (!lijn || state !== "wc") return;
  const vorig = lijn.l[lijn.l.length - 1];
  if (Math.hypot((doel.x - vorig[0]) * B, (doel.y - vorig[1]) * H) > 5) lijn.l.push([rond(doel.x), rond(doel.y)]);
});
function bewaarSpiegel() {
  spiegel = spiegel.filter(d => !d.l || d.l.length > 1).slice(-60);
  try { localStorage.setItem("spiegel", JSON.stringify(spiegel)); } catch { }
}

function tekenSticker(x, y, r, nr, paars) {
  const kleur = paars ? ["#8f78ff", "#4a2ad8", "#c5b8ff", "#1a0f4a", "#6a4cf0", "#a792ff"] : ["#ffd23e", "#ff4d73", "#f4f1ea", "#1b1b22", "#54c6e8", "#8f78ff"], vul = kleur[nr % 6], in_ = kleur[(nr + 1 + nr % 4) % 6];
  pen.save(); pen.translate(x, y); pen.rotate(Math.sin(nr) * .6);
  if (nr % 4 === 0) { rondje(0, 0, r, vul); rondje(0, 0, r * .62, null, in_, r * .12); }
  if (nr % 4 === 1) { pen.fillStyle = vul; pen.fillRect(-r * 1.4, -r * .7, r * 2.8, r * 1.4); pen.fillStyle = in_; pen.fillRect(-r * 1.4, -r * .7, r * 2.8, r * .4); }
  if (nr % 4 === 2) { vorm([0, 1, 2, 3, 4, 5].map(h => [Math.cos(h * 1.047) * r, Math.sin(h * 1.047) * r]), vul); vorm([0, 1, 2, 3, 4, 5].map(h => [Math.cos(h * 1.047) * r * .72, Math.sin(h * 1.047) * r * .72]), null, in_, r * .1); }
  if (nr % 4 === 3) { rondje(0, 0, r, kleur[0]); rondje(-r * .35, -r * .2, r * .11, "#1b1b22"); rondje(r * .35, -r * .2, r * .11, "#1b1b22"); pen.strokeStyle = "#1b1b22"; pen.lineWidth = r * .1; pen.beginPath(); pen.arc(0, 0, r * .6, .5, 2.6); pen.stroke(); }
  pen.restore();
}

function tekenWcScene(dt, u) {
  rijSchuif = Math.max(0, rijSchuif - dt * 2.5);
  if (wcStap === 0) {
    // Je staat zelf in de rij en kijkt naar de ruggen voor jou. Elke stap komt de deur dichter.
    const nader = 5 - rij - rijSchuif, h = u * (.36 + nader * .06), b = h * .5, vloer = H * .38 + h * .55;
    pen.fillStyle = "#1c0860"; pen.fillRect(0, 0, B, H);
    gloed(B / 2, vloer - h * .5, u * (.8 + nader * .08), "130 60 255", .85);
    pen.fillStyle = "#b796ff"; pen.fillRect(B / 2 - b / 2, vloer - h, b, h);
    gloed(B / 2, vloer - h * .5, h * .8, "225 205 255", .6);
    neon("wc", B / 2, vloer - h * 1.14, h * .2, 0, false);
    tekenRook(0, .3, u, "90 30 230");
    const kleuren = ["#4a1cc0", "#3a15a0", "#290d78", "#180748", "#0a0320"];
    for (let i = 0; i < rij; i++) {                          // i = 0 staat vlak voor de deur
      const diep = i + rijSchuif + (5 - rij), S = u * (.062 + diep * .032);
      tekenIemand(B / 2 + Math.sin((rij - i) * 2.4 + i) * u * .05 * (1 + i), vloer - h * .12 + diep * diep * H * .012, S, i * 5 + 2, kleuren[Math.min(4, Math.round(diep))], .22, [2, 0, 1, 3, 5][(i + 5 - rij) % 5]);
      if (i === 2) tekenRook(2, .16, u, "64 18 180");
    }
    const onder = pen.createLinearGradient(0, H * .6, 0, H);
    onder.addColorStop(0, "rgb(6 2 18 / 0)"); onder.addColorStop(.6, "rgb(6 2 18 / .92)");
    pen.fillStyle = onder; pen.fillRect(0, H * .6, B, H * .4);
    tekenRuis();
    return;
  }
  if (wcStap === 1) {
    if (tekenBetalen(u)) {
      wcStap = 2; houdt = false;
      zeg(ontmoet ? "Ze zijn er niet meer." : "Nieuwe meisjes aan de spiegel. Ik zie ze waarschijnlijk nooit meer.",
          "Sleep om met lippenstift te tekenen. Tik om een sticker te plakken.");
    }
    return;
  }
  // De spiegel, met een lamp erboven
  const l = Math.max(B * .06, B / 2 - u * .75), b = B - l * 2, t = H * (B > H ? .29 : .2), hoog = H * (B > H ? .35 : .4);
  pen.fillStyle = "#0b0716"; pen.fillRect(0, 0, B, H);
  const glans = pen.createLinearGradient(l, t, l + b, t + hoog);
  glans.addColorStop(0, "#4b37a8"); glans.addColorStop(.5, "#2a1b6b"); glans.addColorStop(1, "#3c2b8e");
  gloed(B / 2, t, u * .9, "143 120 255", .45);
  pen.fillStyle = glans; pen.fillRect(l, t, b, hoog);
  pen.save(); pen.beginPath(); pen.rect(l, t, b, hoog); pen.clip();
  gloed(B / 2, t + hoog * .4, b * .6, "190 140 255", .5, true);
  const meisje = Math.min(hoog * .42, b * .2);
  if (!ontmoet) [["#1c0860", -.29, 2], ["#2a0d8a", 0, 3], ["#160650", .29, 1]].forEach(([kleur, plaats, haar], i) =>
    tekenIemand(B / 2 + plaats * Math.min(b, u * 1.2), t + hoog - meisje * (2 - i % 2 * .15), meisje, [3, 11, 20][i], kleur, .45, haar));
  tekenRook(0, .16, u, "120 60 255");
  pen.fillStyle = "rgb(255 255 255 / .06)";
  vorm([[l + b * .1, t], [l + b * .24, t], [l + b * .08, t + hoog], [l - b * .06, t + hoog]], "rgb(255 255 255 / .07)");
  pen.restore();
  pen.fillStyle = "#fff"; pen.fillRect(l, t - 14, b, 7);
  pen.strokeStyle = "#8f78ff"; pen.lineWidth = 2; pen.strokeRect(l, t, b, hoog);
  for (const d of spiegel) {
    if (d.l) {
      pen.strokeStyle = "#ff2f6d"; pen.lineWidth = u * .013; pen.lineCap = pen.lineJoin = "round";
      pen.beginPath(); d.l.forEach(([x, y], i) => i ? pen.lineTo(x * B, y * H) : pen.moveTo(x * B, y * H)); pen.stroke();
    } else tekenSticker(d.x * B, d.y * H, u * .05, d.s);
  }
}


// ---------- 10 LICHT AAN ----------
// De tl-lijnen van het plafond springen een voor een aan, en dan is alles wit.
function tekenPlafond() {
  const lampen = [[-.1, .30, 1.1, .12], [.18, -.1, .62, 1.1], [-.1, .86, 1.1, .58], [.62, -.1, 1.02, 1.1], [-.1, .52, .42, 1.1]];
  const fel = schrikTijd > .32;
  pen.fillStyle = fel ? "#edebf3" : "#050308";
  pen.fillRect(0, 0, B, H);
  lampen.forEach(([x1, y1, x2, y2], i) => {
    if (schrikTijd < i * .06) return;
    const dik = Math.min(B, H) * .035;
    pen.lineCap = "butt";
    pen.beginPath(); pen.moveTo(x1 * B, y1 * H); pen.lineTo(x2 * B, y2 * H);
    for (const [breed, kleur] of fel
      ? [[1.7, "#c9c4d8"], [1, "#fff"]]
      : [[7, "rgb(220 212 255 / .12)"], [3, "rgb(230 224 255 / .3)"], [1, "#fff"]]) {
      pen.lineWidth = dik * breed; pen.strokeStyle = kleur; pen.stroke();
    }
  });
}


// ---------- 11 DE LUS ----------
// Loopt ongeveer 60 keer per seconde. dt = seconden sinds de vorige keer.
let vorige = performance.now();
function lus(nu) {
  const dt = beperk((nu - vorige) / 1000, .001, .1);
  vorige = nu;
  T += dt;
  traag = beperk(traag + (dt > .03 ? 1 : -.5), 0, 30);
  if (traag === 30 && kwaliteit > .5 && state === "binnen") { kwaliteit -= .25; traag = 0; sprites.clear(); meet(); }
  knal = Math.max(0, knal - dt * 1.6);
  turbo = Math.max(0, turbo - dt * .7);
  wiek += dt * (7 + turbo * 30);
  pen.clearRect(0, 0, B, H);

  if (state === "buiten") {
    open = beperk(open + (duwt ? dt / DUWEN : -dt * 1.5));  // laat je los, dan valt ze dicht
    $("deur").style.setProperty("--open", open);
    if (open === 1) naarTicket();
  }

  if (state === "trap") {
    const t = $("trap"), doelStap = beperk(t.scrollTop / (t.scrollHeight - t.clientHeight)) * TREDEN;
    const vorigeTrede = Math.floor(stap);
    stap += beperk((doelStap - stap) * (1 - Math.exp(-dt * 6)), -dt * 5, dt * 5);   // nooit sneller dan 5 treden per seconde
    if (doelStap - stap < .02) stap = doelStap;
    diepte = stap / TREDEN;
    if (Math.floor(stap) !== vorigeTrede && audio) toon("sine", audio.currentTime, 130, 45, .12, 1.2);   // je voet landt
    tekenTrap(Math.min(stap, TREDEN - .001));
    const begin = Math.max(.07, 24 / (innerWidth * .34));    // op gsm mag het woord niet te klein beginnen
    $("luider").style.transform = `translate(-50%, -50%) scale(${begin + diepte ** 1.5 * (.9 - begin) + slag() * diepte * .07})`;
    $("trap-hint").style.opacity = 1 - beperk(diepte * 6);
    if (diepte > .99) naarBinnen();
  }

  if (state === "binnen") {
    tijd += dt;
    loop(dt);
    beweeg(dt);
    laatSpoor(dt);
    flits = Math.max(0, flits - dt / FLITS);
    if (flits > 0) gewend = .3;
    else gewend = beperk(gewend + dt / WENNEN);
    tekenBinnen();
    toonTeksten();
  }

  if (state === "bar" || state === "wc") {
    beweeg(dt);
    toonKlok();
    if (state === "bar") tekenBarScene(dt, Math.min(B, H)); else tekenWcScene(dt, Math.min(B, H));
  }

  // Bar en rij kosten uren: de teller haalt ze snel in. 7 uur is 7 uur, ook in de rij.
  if (["binnen", "bar", "wc"].includes(state)) {
    const inhalen = Math.min(schuld, dt * 1.6);
    schuld -= inhalen;
    tijd += inhalen / (EINDE - BEGIN) * NACHT;
    if (tijd >= NACHT) lichtAan();
  }

  if (state === "schrik") {
    schrikTijd += dt;
    if (schrikTijd > volgendeBoe && schrikTijd < 2.6) {
      boe(.12 + Math.random() * .76, .12 + Math.random() * .76, 9 + Math.random() * 20);
      volgendeBoe += .16;
    }
    tekenPlafond();
    if (schrikTijd > 4) naarVloer();
  }

  if (state === "licht") { tekenVloer(); tekenSporen(); }
  speel();
  requestAnimationFrame(lus);
}
requestAnimationFrame(lus);

// Flamingo County Permit Helper: the page logic. No framework, no build step.
import {
  JOBS, QUESTIONS, LINKS, SOURCE_NAMES, DEMOS, CHECKED_ON, buildChecklist, jobById,
  PERMIT_TYPES, IMPROVEMENTS, FORM_INFO, MEASURE_LABEL, costBracket, looksLikeCompany, digitsOnly,
  PORTAL_CATEGORIES, portalCategory, checkPacket, DEMO_FORMS,
} from "./data.js";
import { scanPhoto, rotatePage, pagesToPdf } from "./scan.js";

const T = {
  appName: { en: "Flamingo County Permit Helper", es: "Ayudante de Permisos de Flamingo County" },
  brandSub: { en: "Permit Helper · Hialeah", es: "Ayudante de permisos · Hialeah" },
  heroTitle: { en: "Your Hialeah permit, ready the easy way", es: "Su permiso de Hialeah, listo de la forma fácil" },
  tagline: { en: "Find out which papers you need, fill out the application once, and get a clean, checked packet that's quick for the city to review. Free.", es: "Sepa qué papeles necesita, llene la solicitud una sola vez y reciba un paquete limpio y revisado, fácil de revisar para la ciudad. Gratis." },
  how1: { en: "Tell us about your job", es: "Cuéntenos de su trabajo" },
  how2: { en: "Get your checklist from the city's own rules", es: "Reciba su lista según las reglas de la ciudad" },
  how3: { en: "Fill out your application once", es: "Llene su solicitud una sola vez" },
  how4: { en: "Get your packet and send it on the city's portal", es: "Reciba su paquete y envíelo en el portal de la ciudad" },
  start: { en: "Start", es: "Empezar" },
  demo: { en: "See an example", es: "Ver un ejemplo" },
  pickJob: { en: "What are you working on?", es: "¿En qué está trabajando?" },
  back: { en: "Back", es: "Atrás" },
  next: { en: "Next", es: "Siguiente" },
  step: { en: "Step {n} of {m}", es: "Paso {n} de {m}" },
  yourList: { en: "Your checklist", es: "Su lista" },
  gather: { en: "Papers to get ready", es: "Papeles que debe preparar" },
  tickHint: { en: "Tap a box when you have that paper.", es: "Marque la casilla cuando tenga ese papel." },
  know: { en: "Good to know", es: "Bueno saber" },
  ourTip: { en: "Our tip", es: "Nuestro consejo" },
  source: { en: "Source", es: "Fuente" },
  haveCount: { en: "You have {n} of {m}", es: "Tiene {n} de {m}" },
  fillApp: { en: "Fill out my application", es: "Llenar mi solicitud" },
  checkDocs: { en: "Check my papers", es: "Revisar mis papeles" },
  checkSoon: { en: "Paper check coming soon", es: "Revisión de papeles muy pronto" },
  applyPortal: { en: "Apply on the city's portal", es: "Aplicar en el portal de la ciudad" },
  portalHelp: { en: "How to use the city's portal", es: "Cómo usar el portal de la ciudad" },
  print: { en: "Print this list", es: "Imprimir esta lista" },
  startOver: { en: "Start over", es: "Empezar de nuevo" },
  uploadTitle: { en: "Check my papers", es: "Revisar mis papeles" },
  uploadHelp: { en: "Take photos of your papers or pick PDFs. We compare them with your list. It takes about 30 seconds.", es: "Tome fotos de sus papeles o escoja PDFs. Los comparamos con su lista. Toma unos 30 segundos." },
  privacy: { en: "Your files go to our AI only for this check. This site does not save them. Do not upload bank, Social Security or credit card papers.", es: "Sus archivos van a nuestra IA solo para esta revisión. Este sitio no los guarda. No suba papeles del banco, del Seguro Social ni de tarjetas de crédito." },
  addFiles: { en: "Add photos or files", es: "Agregar fotos o archivos" },
  addMore: { en: "Add more", es: "Agregar más" },
  scanBtn: { en: "Scan a paper with my camera", es: "Escanear un papel con mi cámara" },
  pickFiles: { en: "Pick photos or PDFs I already have", es: "Escoger fotos o PDF que ya tengo" },
  scanTips: { en: "Put the paper flat on a dark table, in good light. Fit the whole page in the picture.", es: "Ponga el papel plano sobre una mesa oscura, con buena luz. Que salga la hoja completa en la foto." },
  scanTitle: { en: "Scanning a paper", es: "Escaneando un papel" },
  scanPageN: { en: "Page {n}", es: "Página {n}" },
  scanNext: { en: "Take the next page", es: "Tomar la siguiente página" },
  scanFirst: { en: "Take a picture of page 1", es: "Tomar foto de la página 1" },
  scanDone: { en: "Done with this paper", es: "Listo con este papel" },
  scanCancel: { en: "Cancel this scan", es: "Cancelar este escaneo" },
  scanRotate: { en: "Turn", es: "Girar" },
  scanBlurry: { en: "This page looks blurry. Try again with more light and a steady hand.", es: "Esta página se ve borrosa. Intente otra vez con más luz y la mano firme." },
  scanRetake: { en: "Take it again", es: "Tomarla otra vez" },
  scanWorking: { en: "Getting the page ready…", es: "Preparando la página…" },
  scanName: { en: "Scanned paper {n} ({p} pages).pdf", es: "Papel escaneado {n} ({p} páginas).pdf" },
  scanName1: { en: "Scanned paper {n}.pdf", es: "Papel escaneado {n}.pdf" },
  scanTooBig: { en: "This scan has too many pages to send. Split it into two papers.", es: "Este escaneo tiene demasiadas páginas para enviar. Divídalo en dos papeles." },
  scanHint: { en: "One paper can have several pages. When it's all there, tap Done.", es: "Un papel puede tener varias páginas. Cuando estén todas, toque Listo." },
  checkNow: { en: "Check now", es: "Revisar ahora" },
  checking: { en: "Checking your papers", es: "Revisando sus papeles" },
  checkingSub: { en: "About 30 seconds. Please keep this page open.", es: "Unos 30 segundos. No cierre esta página." },
  remove: { en: "Remove", es: "Quitar" },
  noFiles: { en: "No files yet.", es: "Todavía no hay archivos." },
  ready_looks_ready: { en: "Looks ready to apply", es: "Parece listo para aplicar" },
  ready_almost: { en: "Almost ready", es: "Casi listo" },
  ready_not_yet: { en: "Not ready yet", es: "Todavía no está listo" },
  ready_cant_tell: { en: "We couldn't tell", es: "No pudimos saber" },
  st_found: { en: "Have it", es: "Lo tiene" },
  st_check: { en: "Take a look", es: "Revíselo" },
  st_missing: { en: "Missing", es: "Falta" },
  st_not_needed: { en: "Not needed", es: "No hace falta" },
  otherNoticed: { en: "Other things we noticed", es: "Otras cosas que vimos" },
  notOfficial: { en: "This is a helper, not the city's review. Only the City of Hialeah can approve a permit.", es: "Esto es una ayuda, no la revisión de la ciudad. Solo la Ciudad de Hialeah puede aprobar un permiso." },
  fixAgain: { en: "Fix and check again", es: "Arreglar y revisar otra vez" },
  backToList: { en: "Back to my list", es: "Volver a mi lista" },
  somethingElse: { en: "Describe your job", es: "Describa su trabajo" },
  askHelp: { en: "In one sentence, what do you want to do?", es: "En una oración, ¿qué quiere hacer?" },
  askExample: { en: "Example: I want to put a gate on my driveway.", es: "Ejemplo: Quiero poner un portón en la entrada de mi casa." },
  ask: { en: "Ask", es: "Preguntar" },
  thinking: { en: "Thinking", es: "Pensando" },
  askOff: { en: "The AI helper isn't switched on yet. You can ask the city's Building Department.", es: "La ayuda con IA todavía no está activada. Puede preguntar al Departamento de Construcción de la ciudad." },
  cityDept: { en: "City Building Department", es: "Departamento de Construcción de la ciudad" },
  cityReqs: { en: "City permit requirements", es: "Requisitos de permisos de la ciudad" },
  needs_yes: { en: "Needs a permit", es: "Necesita permiso" },
  needs_likely: { en: "Probably needs a permit", es: "Probablemente necesita permiso" },
  needs_maybe: { en: "Might need a permit", es: "Puede necesitar permiso" },
  needs_ask_city: { en: "Ask the city", es: "Pregunte a la ciudad" },
  seeList: { en: "See the list", es: "Ver la lista" },
  nextStep: { en: "Next step", es: "Próximo paso" },
  demoPick: { en: "Pick an example", es: "Escoja un ejemplo" },
  demoBar: { en: "Example: {title}. Tap the button with the arrow.", es: "Ejemplo: {title}. Toque el botón con la flecha." },
  exitDemo: { en: "Exit example", es: "Salir del ejemplo" },
  sample: { en: "Sample result for the example", es: "Resultado de ejemplo" },
  sampleFiles: { en: "Sample files for the example", es: "Archivos de ejemplo" },
  bannerEn: { en: "Flamingo County is an independent local site. We are not the City of Hialeah and are not affiliated with or endorsed by the city. You apply on the city's official portal." },
  bannerEs: { es: "Flamingo County es un sitio local independiente. No somos la Ciudad de Hialeah ni estamos afiliados o respaldados por la ciudad. Usted aplica en el portal oficial de la ciudad." },
  bannerLink: { en: "Official city portal", es: "Portal oficial de la ciudad" },
  footer: { en: "Flamingo County is an independent local project. It is not affiliated with or endorsed by the City of Hialeah. Permit facts come from the city's public pages, checked on {date}. Always confirm with the city.", es: "Flamingo County es un proyecto local independiente. No está afiliado ni respaldado por la Ciudad de Hialeah. La información de permisos viene de las páginas públicas de la ciudad, revisadas el {date}. Siempre confirme con la ciudad." },
  about: { en: "About and privacy", es: "Acerca de y privacidad" },
  aboutTitle: { en: "About this site", es: "Acerca de este sitio" },
  about1: { en: "Flamingo County made this free helper so people in Hialeah can get their building permit papers and application ready before they apply. It is independent. It is not the City of Hialeah, and the city does not run, review or endorse it.", es: "Flamingo County hizo esta ayuda gratis para que la gente de Hialeah prepare sus papeles y su solicitud antes de pedir un permiso de construcción. Es independiente. No es la Ciudad de Hialeah, y la ciudad no la maneja, revisa ni respalda." },
  about2: { en: "The checklists come from the city's public pages, and each item links to its source. Rules change, so always confirm with the city. You sign your application and send it yourself on the city's official portal. Flamingo County does not file permits for you.", es: "Las listas vienen de las páginas públicas de la ciudad, y cada punto tiene un enlace a su fuente. Las reglas cambian, así que siempre confirme con la ciudad. Usted firma su solicitud y la envía en el portal oficial de la ciudad. Flamingo County no hace los trámites por usted." },
  about3: { en: "Privacy: your answers and the application you type stay in this browser tab, and they are cleared when you close it. When you use the paper check, your files and typed details are sent to an AI service (Anthropic's Claude) for that one check. This site does not save them.", es: "Privacidad: sus respuestas y la solicitud que escribe se quedan en esta pestaña del navegador y se borran cuando la cierra. Cuando usa la revisión de papeles, sus archivos y datos escritos se envían a un servicio de IA (Claude de Anthropic) solo para esa revisión. Este sitio no los guarda." },
  about4: { en: "The AI can make mistakes. It never approves anything. Only the City of Hialeah Building Department decides.", es: "La IA puede equivocarse. Nunca aprueba nada. Solo el Departamento de Construcción de la Ciudad de Hialeah decide." },
  bigText: { en: "Bigger text", es: "Letra más grande" },
  langName: { en: "Español", es: "English" },
  errPdfBig: { en: "\"{name}\" is too big. PDFs must be under 3 MB. Try photos of the pages instead.", es: "\"{name}\" es muy grande. Los PDF deben ser de menos de 3 MB. Pruebe con fotos de las páginas." },
  errPhoto: { en: "\"{name}\" didn't work. Try a JPG photo or a screenshot.", es: "\"{name}\" no funcionó. Pruebe con una foto JPG o una captura de pantalla." },
  errType: { en: "\"{name}\" isn't a photo or PDF.", es: "\"{name}\" no es una foto ni un PDF." },
  errTooMany: { en: "Use 6 files or fewer.", es: "Use 6 archivos o menos." },
  errTotal: { en: "The files are too big together. Remove one, or use photos instead of big PDFs.", es: "Los archivos juntos son muy grandes. Quite uno, o use fotos en vez de PDF grandes." },
  errNetwork: { en: "We couldn't reach the checker. Check your internet and try again.", es: "No pudimos conectar con la revisión. Revise su internet e intente de nuevo." },

  // The application
  f1Title: { en: "Where is the job?", es: "¿Dónde es el trabajo?" },
  f2Title: { en: "Who owns the property?", es: "¿Quién es el dueño de la propiedad?" },
  f3Title: { en: "Who is your contractor?", es: "¿Quién es su contratista?" },
  f4Title: { en: "About the work", es: "Sobre el trabajo" },
  formStep: { en: "Application, part {n} of {m}", es: "Solicitud, parte {n} de {m}" },
  formIntro: { en: "We'll fill out the city's application with you. The city's form is in English, so we word the answers for you.", es: "Vamos a llenar la solicitud de la ciudad con usted. El formulario de la ciudad está en inglés, así que nosotros redactamos las respuestas." },
  reqNote: { en: "Boxes marked * are needed.", es: "Las casillas con * hacen falta." },
  fixRed: { en: "Please fill in the boxes marked in red.", es: "Por favor llene las casillas marcadas en rojo." },
  zipBad: { en: "The ZIP code needs 5 numbers.", es: "El código postal lleva 5 números." },
  moreDetails: { en: "More details from the Property Appraiser (optional)", es: "Más detalles del Property Appraiser (opcional)" },
  moreDetailsHelp: { en: "These are on your Property Appraiser printout, under the legal description.", es: "Están en su hoja del Property Appraiser, en la descripción legal." },
  sameAddr: { en: "The owner gets mail at the job address", es: "El dueño recibe correo en la dirección del trabajo" },
  contractorNote: { en: "Your contractor can give you these. The license number is on their state license card.", es: "Su contratista se los puede dar. El número de licencia está en su tarjeta de licencia del estado." },
  ourSuggestion: { en: "Our suggestion", es: "Nuestra sugerencia" },
  descrHelp: { en: "Written in English for the city's form. You can change it.", es: "Escrito en inglés para el formulario de la ciudad. Lo puede cambiar." },
  valueHelp: { en: "The full price of the job: labor and materials.", es: "El precio total del trabajo: mano de obra y materiales." },
  designer: { en: "Architect or engineer (only if someone drew your plans)", es: "Arquitecto o ingeniero (solo si alguien hizo sus planos)" },
  makePacket: { en: "Make my packet", es: "Hacer mi paquete" },

  // The packet
  packet_ready: { en: "Your packet is ready", es: "Su paquete está listo" },
  packet_almost: { en: "Almost ready", es: "Casi listo" },
  packet_not_yet: { en: "Not ready yet", es: "Todavía no está listo" },
  packetSub_ready: { en: "Everything we can check looks right. Sign it, then send it on the city's portal.", es: "Todo lo que podemos revisar está bien. Fírmelo y envíelo en el portal de la ciudad." },
  packetSub_almost: { en: "Look at the notes below before you send it.", es: "Revise las notas de abajo antes de enviarlo." },
  packetSub_not_yet: { en: "Fix the items marked ❗ first. Your answers are saved while this tab is open.", es: "Primero arregle lo marcado con ❗. Sus respuestas se guardan mientras esta pestaña esté abierta." },
  beforeSend: { en: "Before you send", es: "Antes de enviar" },
  missingTitle: { en: "Papers still missing", es: "Papeles que todavía faltan" },
  missingHelp: { en: "Tap a box when you have it.", es: "Marque la casilla cuando lo tenga." },
  secondLook1: { en: "The paper check asked you to look again at 1 thing. See Check my papers.", es: "La revisión de papeles le pidió revisar otra vez 1 cosa. Vea Revisar mis papeles." },
  secondLookN: { en: "The paper check asked you to look again at {n} things. See Check my papers.", es: "La revisión de papeles le pidió revisar otra vez {n} cosas. Vea Revisar mis papeles." },
  newTab: { en: "(opens a new tab)", es: "(abre una pestaña nueva)" },
  yourApp: { en: "Your application", es: "Su solicitud" },
  yourAppHelp: { en: "Copy these answers onto the city's application form. On the portal, tap Copy and paste.", es: "Copie estas respuestas en la solicitud de la ciudad. En el portal, toque Copiar y pegue." },
  copy: { en: "Copy", es: "Copiar" },
  copied: { en: "Copied ✓", es: "Copiado ✓" },
  sendTitle: { en: "How to send it on the city's portal", es: "Cómo enviarlo en el portal de la ciudad" },
  cityForm: { en: "Get the city's application form (PDF)", es: "Bajar la solicitud de la ciudad (PDF)" },
  share: { en: "Send it to myself or my contractor", es: "Enviármelo o mandarlo a mi contratista" },
  printPacket: { en: "Print my packet", es: "Imprimir mi paquete" },
  editAnswers: { en: "Change my answers", es: "Cambiar mis respuestas" },
  packetNote: { en: "Flamingo County prepares this packet to help you. It is not a permit and not the city's review. You sign it and send it yourself on the city's official portal.", es: "Flamingo County prepara este paquete para ayudarle. No es un permiso ni la revisión de la ciudad. Usted lo firma y lo envía en el portal oficial de la ciudad." },
};

// Labels for the application's boxes: what the person reads, and the name on the city's form.
const F = {
  address: { en: "Job address", es: "Dirección del trabajo", form: "Job Address" },
  unit: { en: "Unit number (if any)", es: "Número de unidad (si tiene)", form: "Unit #" },
  zip: { en: "ZIP code", es: "Código postal", form: "Zip" },
  folio: { en: "Folio number", es: "Número de folio", form: "Folio No." },
  use: { en: "What the property is used for now", es: "Para qué se usa la propiedad ahora", form: "Current Use" },
  units: { en: "Number of units", es: "Número de unidades", form: "No. of Units" },
  lot: { en: "Lot", es: "Lote", form: "Lot" },
  block: { en: "Block", es: "Bloque", form: "Block" },
  subdivision: { en: "Subdivision", es: "Subdivisión", form: "Subdivision" },
  pbpg: { en: "Plat book and page", es: "Libro y página del plano", form: "Pb/Pg" },
  ownerName: { en: "Owner's full name, or the company's name", es: "Nombre completo del dueño, o el de la compañía", form: "Owner" },
  ownerPhone: { en: "Owner's phone", es: "Teléfono del dueño", form: "Phone" },
  ownerEmail: { en: "Owner's email", es: "Correo electrónico del dueño", form: "Email" },
  ownerAddr: { en: "Owner's mailing address", es: "Dirección postal del dueño", form: "Address" },
  ownerCity: { en: "City, state and ZIP", es: "Ciudad, estado y código postal", form: "City/St/Zip" },
  company: { en: "Company name", es: "Nombre de la compañía", form: "Company Name" },
  qualifier: { en: "Qualifier's name (the license holder)", es: "Nombre del qualifier, quien tiene la licencia", form: "Qualifier Name" },
  license: { en: "License number", es: "Número de licencia", form: "Lic #" },
  cPhone: { en: "Contractor's phone", es: "Teléfono del contratista", form: "Phone" },
  cEmail: { en: "Contractor's email", es: "Correo del contratista", form: "Email" },
  permit: { en: "Permit type", es: "Tipo de permiso", form: "Permit Type" },
  improve: { en: "Type of improvement", es: "Tipo de mejora", form: "Type of Improvement" },
  value: { en: "Job value in dollars", es: "Valor del trabajo en dólares", form: "Est. Value" },
  descr: { en: "Description of work", es: "Descripción del trabajo", form: "Description of Work" },
  aeName: { en: "Name", es: "Nombre", form: "Name" },
  aeReg: { en: "Registration number", es: "Número de registro", form: "Reg #" },
  aeDisc: { en: "Architect or engineer?", es: "¿Arquitecto o ingeniero?", form: "Discipline" },
  aePhone: { en: "Phone", es: "Teléfono", form: "Phone" },
};

const MAX_FILES = 6;
const MAX_TOTAL_B64 = 4_400_000;

const app = document.getElementById("app");
const state = {
  lang: load("lang", (navigator.language || "en").toLowerCase().startsWith("es") ? "es" : "en"),
  screen: "home",
  job: null,
  answers: {},
  q: 0,
  have: {},
  files: [],
  scan: null,
  scanBusy: false,
  scanCount: 0,
  result: null,
  askResult: null,
  question: "",
  error: "",
  demo: null,
  aiOn: null,
  form: loadForm(),
  bad: new Set(),
};

// ---------- small helpers ----------
function load(key, fallback) {
  try { return localStorage.getItem("ph_" + key) || fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem("ph_" + key, value); } catch { /* private mode: fine */ }
}
// The application stays only in this tab (sessionStorage), so it's gone when the tab closes.
function loadForm() {
  try { return JSON.parse(sessionStorage.getItem("ph_form") || "{}") || {}; } catch { return {}; }
}
function saveForm() {
  if (state.demo) return;
  try { sessionStorage.setItem("ph_form", JSON.stringify(state.form)); } catch { /* fine */ }
}
function clearForm() {
  try { sessionStorage.removeItem("ph_form"); } catch { /* fine */ }
  return {};
}
function t(key, vars = {}) {
  const entry = T[key];
  let s = entry ? (entry[state.lang] ?? entry.en ?? entry.es ?? "") : key;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
function L(obj) { return obj ? (obj[state.lang] ?? obj.en) : ""; }
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function ext(href, label, cls = "") {
  return `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}<span class="ext" aria-hidden="true">↗</span><span class="sr"> ${esc(t("newTab"))}</span></a>`;
}
function go(screen, extra = {}) {
  Object.assign(state, extra, { error: "" });
  state.screen = screen;
  render();
  window.scrollTo(0, 0);
  const h = app.querySelector("h1, h2");
  if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
}
function rerenderKeepScroll() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}
function demoPick(kind, id) {
  // In the example, the presenter's next tap is marked with an arrow.
  if (!state.demo) return false;
  if (kind === "job") return state.demo.job === id;
  return state.demo.answers[kind] === id;
}
// A dollar or size amount typed any way ("$3,800", "3800.50") as a number.
function num(v) {
  const n = parseFloat(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
function money(v) {
  const n = num(v);
  return Number.isFinite(n) && n > 0 ? "$" + n.toLocaleString("en-US") : "";
}
function formInfo() {
  return FORM_INFO[state.job] || { permit: "Building", improve: "", measure: "area", descr: () => "" };
}
function formSteps() {
  return state.answers.who === "contractor" ? ["f1", "f2", "f3", "f4"] : ["f1", "f2", "f4"];
}

// ---------- chrome around every screen ----------
function banner() {
  return `<div class="banner" role="note">
    <p lang="en"><strong>${esc(T.bannerEn.en)}</strong></p>
    <p lang="es"><strong>${esc(T.bannerEs.es)}</strong></p>
    <p>${ext(LINKS.portal, esc(t("bannerLink")), "banner-link")}</p>
  </div>`;
}
function header() {
  return `<header class="top">
    <button class="brand" data-act="home" aria-label="${esc(t("appName"))}">
      <img class="logo" src="img/fc-icon.png" alt="" width="44" height="44">
      <span><span class="brand-name">Flamingo County</span><span class="brand-sub">${esc(t("brandSub"))}</span></span>
    </button>
    <div class="top-actions">
      <button class="pill" data-act="bigtext" aria-pressed="${document.documentElement.classList.contains("big")}" aria-label="${esc(t("bigText"))}">A<span class="plus">+</span></button>
      <button class="pill lang" data-act="lang" lang="${state.lang === "en" ? "es" : "en"}">${esc(t("langName"))}</button>
    </div>
  </header>`;
}
function demoBar() {
  if (!state.demo) return "";
  return `<div class="demobar" role="status"><span>${esc(t("demoBar", { title: L(state.demo.title) }))}</span><button class="link-btn" data-act="exitdemo">${esc(t("exitDemo"))}</button></div>`;
}
function footer() {
  return `<footer class="foot">
    <p>${esc(t("footer", { date: CHECKED_ON }))}</p>
    <p><button class="link-btn" data-act="about">${esc(t("about"))}</button> · ${ext(LINKS.buildingDept, esc(t("cityDept")))} · ${ext(LINKS.portal, esc(t("bannerLink")))}</p>
  </footer>`;
}
function backBtn(act = "back") {
  return `<button class="back" data-act="${act}">‹ ${esc(t("back"))}</button>`;
}
function errorBox() {
  return state.error ? `<div class="error" role="alert">${esc(state.error)}</div>` : "";
}
function sourceLink(src) {
  if (!src || !LINKS[src]) return "";
  return `<span class="src">${esc(t("source"))}: ${ext(LINKS[src], esc(L(SOURCE_NAMES[src]) || src))}</span>`;
}

// ---------- screens ----------
function homeScreen() {
  return `<section class="hero">
    <div class="hero-text"><h1>${esc(t("heroTitle"))}</h1></div>
    <img class="mascot" src="img/flamingo.png" alt="" width="92" height="262">
    <p class="lead">${esc(t("tagline"))}</p>
    <ol class="how">
      <li><span>1</span>${esc(t("how1"))}</li>
      <li><span>2</span>${esc(t("how2"))}</li>
      <li><span>3</span>${esc(t("how3"))}</li>
      <li><span>4</span>${esc(t("how4"))}</li>
    </ol>
    <div class="stack">
      <button class="big primary" data-act="start">${esc(t("start"))} ›</button>
      <button class="big secondary" data-act="demos">▶ ${esc(t("demo"))}</button>
    </div>
  </section>`;
}

function jobScreen() {
  return `${backBtn("home")}
  <h1>${esc(t("pickJob"))}</h1>
  <div class="grid">
    ${JOBS.map((j) => `<button class="tile ${demoPick("job", j.id) ? "hint" : ""}" data-act="job" data-id="${j.id}">
      <span class="icon" aria-hidden="true">${j.icon}</span><span>${esc(L(j.name))}</span>
    </button>`).join("")}
  </div>`;
}

function questionScreen() {
  const q = QUESTIONS[state.q];
  const job = jobById(state.job);
  return `${backBtn()}
  <p class="progress">${esc(t("step", { n: state.q + 1, m: QUESTIONS.length }))} · ${job.icon} ${esc(L(job.name))}</p>
  <div class="dots" aria-hidden="true">${QUESTIONS.map((_, i) => `<i class="${i <= state.q ? "on" : ""}"></i>`).join("")}</div>
  <h1>${esc(L(q.q))}</h1>
  <div class="stack">
    ${q.options.map((o) => `<button class="big choice ${state.answers[q.id] === o.id ? "chosen" : ""} ${demoPick(q.id, o.id) ? "hint" : ""}" data-act="answer" data-q="${q.id}" data-id="${o.id}">
      <span class="icon" aria-hidden="true">${o.icon}</span><span>${esc(L(o.label))}</span>
    </button>`).join("")}
  </div>`;
}

function resultScreen() {
  const job = jobById(state.job);
  const { items, notes } = buildChecklist(state.job, state.answers);
  const have = items.filter((it) => state.have[it.id]).length;
  const aiOff = state.aiOn === false && !state.demo;
  const hintCheck = state.demo && !state.result;
  const hintFill = state.demo && state.result;
  return `${backBtn()}
  <p class="progress">${job.icon} ${esc(L(job.name))}</p>
  <h1>${esc(t("yourList"))}</h1>
  <div class="actions-top no-print">
    <button class="big primary ${hintFill ? "hint" : ""}" data-act="fill">📝 ${esc(t("fillApp"))}</button>
    <button class="big secondary ${hintCheck ? "hint" : ""}" data-act="upload" ${aiOff ? "disabled" : ""}>✅ ${esc(aiOff ? t("checkSoon") : t("checkDocs"))}</button>
  </div>
  <h2>${esc(t("gather"))}</h2>
  <p class="hint-text no-print">${esc(t("tickHint"))} <strong>${esc(t("haveCount", { n: have, m: items.length }))}</strong></p>
  <ul class="checklist">
    ${items.map((it) => `<li class="item ${it.kind}">
      <label>
        <input type="checkbox" data-act="have" data-id="${it.id}" ${state.have[it.id] ? "checked" : ""}>
        <span class="txt">
          ${it.kind === "tip" ? `<span class="tag">${esc(t("ourTip"))}</span>` : ""}
          <span class="main">${esc(L(it.text))}</span>
          ${it.note ? `<span class="note">${esc(L(it.note))}</span>` : ""}
        </span>
      </label>
      ${it.kind === "tip" ? (it.id === "noa_lookup" ? sourceLink("productControl") : "") : sourceLink(it.src)}
    </li>`).join("")}
  </ul>
  <h2>${esc(t("know"))}</h2>
  <ul class="notes">
    ${notes.map((n) => `<li><span class="main">${esc(L(n.text))}</span>${n.id === "exempt" ? ` <span class="src">${ext(state.lang === "es" ? LINKS.exemptionGuideEs : LINKS.exemptionGuideEn, state.lang === "es" ? "Guía de la ciudad (PDF)" : "City guide (PDF)")}</span>` : ""}${sourceLink(n.src)}</li>`).join("")}
  </ul>
  <div class="stack no-print">
    ${ext(LINKS.portal, "🏛️ " + esc(t("applyPortal")), "big secondary as-btn")}
    ${ext(LINKS.portalFaq, esc(t("portalHelp")), "small-link")}
    <button class="big ghost" data-act="print">🖨️ ${esc(t("print"))}</button>
    <button class="big ghost" data-act="restart">↺ ${esc(t("startOver"))}</button>
  </div>`;
}

function uploadScreen() {
  const demoFiles = state.demo ? state.demo.files : null;
  return `${backBtn("toresult")}
  <h1>${esc(t("uploadTitle"))}</h1>
  <p class="lead">${esc(t("uploadHelp"))}</p>
  <p class="privacy">🔒 ${esc(t("privacy"))}</p>
  ${errorBox()}
  ${demoFiles ? `<p class="progress">${esc(t("sampleFiles"))}</p><ul class="files">${demoFiles.map((n) => `<li><span>📄 ${esc(n)}</span></li>`).join("")}</ul>` : state.scan ? scanBlock() : `
  <label class="big primary as-btn file-btn">
    📷 ${esc(t("scanBtn"))}
    <input type="file" id="scanInput" accept="image/*" capture="environment">
  </label>
  <p class="small muted">${esc(t("scanTips"))}</p>
  <label class="big secondary as-btn file-btn">
    📁 ${esc(t("pickFiles"))}
    <input type="file" id="fileInput" accept="image/*,application/pdf" multiple>
  </label>
  <ul class="files">
    ${state.files.length ? state.files.map((f, i) => `<li><span>${f.type === "application/pdf" ? "📄" : "🖼️"} ${esc(f.name)}</span><button class="link-btn" data-act="rmfile" data-i="${i}">${esc(t("remove"))}</button></li>`).join("") : `<li class="muted">${esc(t("noFiles"))}</li>`}
  </ul>`}
  ${state.scan ? "" : `<button class="big primary ${state.demo ? "hint" : ""}" data-act="check" ${!demoFiles && !state.files.length ? "disabled" : ""}>${esc(t("checkNow"))} ›</button>`}`;
}

// The pages of the paper being scanned, with Turn and Remove on each.
function scanBlock() {
  const pages = state.scan;
  const takeLabel = pages.length ? t("scanNext") : t("scanFirst");
  return `<h2>${esc(t("scanTitle"))}</h2>
  <p class="small muted">${esc(t("scanHint"))}</p>
  <ul class="scan-pages">
    ${pages.map((p, i) => `<li class="${p.blurry ? "blurry" : ""}">
      <img src="${p.url}" alt="${esc(t("scanPageN", { n: i + 1 }))}">
      <div class="scan-row">
        <strong>${esc(t("scanPageN", { n: i + 1 }))}</strong>
        <button class="link-btn" data-act="scanrot" data-i="${i}">↻ ${esc(t("scanRotate"))}</button>
        <button class="link-btn" data-act="scanrm" data-i="${i}">${esc(p.blurry ? t("scanRetake") : t("remove"))}</button>
      </div>
      ${p.blurry ? `<p class="scan-warn">⚠️ ${esc(t("scanBlurry"))}</p>` : ""}
    </li>`).join("")}
  </ul>
  ${state.scanBusy ? `<p class="progress" role="status">${esc(t("scanWorking"))}</p>` : ""}
  <div class="stack">
    <label class="big ${pages.length ? "secondary" : "primary"} as-btn file-btn ${state.scanBusy ? "busy" : ""}">
      📷 ${esc(takeLabel)}
      <input type="file" id="scanInput" accept="image/*" capture="environment" ${state.scanBusy ? "disabled" : ""}>
    </label>
    ${pages.length ? `<button class="big primary" data-act="scandone" ${state.scanBusy ? "disabled" : ""}>✅ ${esc(t("scanDone"))}</button>` : ""}
    <button class="big ghost" data-act="scancancel">${esc(t("scanCancel"))}</button>
  </div>`;
}

function waitingScreen(titleKey) {
  return `<div class="waiting" role="status" aria-live="polite">
    <div class="spinner" aria-hidden="true"></div>
    <h1>${esc(t(titleKey))}…</h1>
    <p class="lead">${esc(t("checkingSub"))}</p>
  </div>`;
}

const STATUS_ICON = { found: "✅", check: "⚠️", missing: "❌", not_needed: "➖" };
const READY_ICON = { looks_ready: "🎉", almost: "👍", not_yet: "📝", cant_tell: "🤔" };

function checkedScreen() {
  const r = state.result;
  const { items } = buildChecklist(state.job, state.answers);
  const byId = new Map((r.items || []).map((x) => [x.id, x]));
  const ready = READY_ICON[r.ready] ? r.ready : "cant_tell";
  return `${backBtn("toresult")}
  ${state.demo ? `<p class="sample-flag">${esc(t("sample"))}</p>` : ""}
  <div class="verdict v-${ready}">
    <span class="icon" aria-hidden="true">${READY_ICON[ready]}</span>
    <h1>${esc(t("ready_" + ready))}</h1>
    <p>${esc(r.summary || "")}</p>
  </div>
  <ul class="checklist results">
    ${items.map((it) => {
      const x = byId.get(it.id);
      const st = x && STATUS_ICON[x.status] ? x.status : "check";
      return `<li class="item st-${st}">
        <span class="badge">${STATUS_ICON[st]} ${esc(t("st_" + st))}</span>
        <span class="main">${esc(L(it.text))}</span>
        ${x?.note ? `<span class="note">${esc(x.note)}</span>` : ""}
      </li>`;
    }).join("")}
  </ul>
  ${(r.other || []).length ? `<h2>${esc(t("otherNoticed"))}</h2><ul class="notes">${r.other.slice(0, 3).map((o) => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}
  <p class="disclaimer">${esc(t("notOfficial"))}</p>
  <div class="stack no-print">
    <button class="big primary ${state.demo ? "hint" : ""}" data-act="fill">📝 ${esc(t("fillApp"))}</button>
    <button class="big secondary" data-act="upload">↻ ${esc(t("fixAgain"))}</button>
    <button class="big ghost" data-act="toresult">${esc(t("backToList"))}</button>
    <button class="big ghost" data-act="print">🖨️ ${esc(t("print"))}</button>
  </div>`;
}

// ---------- the application ----------
function field(key, { type = "text", req = false, help = "", label = null, auto = "off", mode = "", max = 120, rows = 0 } = {}) {
  const v = state.form[key] ?? "";
  const lab = label ?? L(F[key]);
  const attrs = `id="f-${key}" data-f="${key}" autocomplete="${auto}" ${mode ? `inputmode="${mode}"` : ""} maxlength="${max}" ${req ? 'aria-required="true"' : ""} ${state.bad.has(key) ? 'aria-invalid="true"' : ""}`;
  const control = rows
    ? `<textarea ${attrs} rows="${rows}">${esc(v)}</textarea>`
    : `<input type="${type}" ${attrs} value="${esc(v)}">`;
  return `<label class="field ${state.bad.has(key) ? "bad" : ""}" for="f-${key}">
    <span>${esc(lab)}${req ? " *" : ""}</span>
    ${help ? `<small>${esc(help)}</small>` : ""}
    ${control}
  </label>`;
}
function selectField(key, options, suggested) {
  const v = state.form[key] || suggested || "";
  return `<label class="field" for="f-${key}">
    <span>${esc(L(F[key]))}</span>
    ${suggested ? `<small><span class="suggest">${esc(t("ourSuggestion"))}: ${esc(suggested)}</span></small>` : ""}
    <select id="f-${key}" data-f="${key}">
      ${v && !options.includes(v) ? `<option selected>${esc(v)}</option>` : ""}
      ${options.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}
    </select>
  </label>`;
}
function formHead(id) {
  const steps = formSteps();
  const n = steps.indexOf(id) + 1;
  return `${backBtn("fback")}
  <p class="progress">${esc(t("formStep", { n, m: steps.length }))}</p>
  <div class="dots" aria-hidden="true">${steps.map((_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>
  <h1>${esc(t(id + "Title"))}</h1>`;
}
function formNext(id) {
  const last = id === "f4";
  return `${state.error ? errorBox() : ""}
  <button class="big primary ${state.demo ? "hint" : ""}" data-act="fnext">${esc(last ? t("makePacket") : t("next"))} ›</button>`;
}

function f1Screen() {
  return `${formHead("f1")}
  <p class="lead">${esc(t("formIntro"))}</p>
  <p class="muted">${esc(t("reqNote"))}</p>
  ${field("address", { req: true, auto: "street-address" })}
  ${field("unit", { max: 20 })}
  ${field("zip", { req: true, auto: "postal-code", mode: "numeric", max: 10 })}
  ${field("folio", { mode: "numeric", max: 20, help: state.lang === "es" ? "13 dígitos. Está en la hoja del Property Appraiser." : "13 digits. It's on the Property Appraiser printout." })}
  <details class="more">
    <summary>${esc(t("moreDetails"))}</summary>
    <p class="muted">${esc(t("moreDetailsHelp"))}</p>
    ${field("use")}
    ${field("units", { mode: "numeric", max: 6 })}
    ${field("lot", { max: 20 })}
    ${field("block", { max: 20 })}
    ${field("subdivision")}
    ${field("pbpg", { max: 20 })}
  </details>
  ${formNext("f1")}`;
}

function f2Screen() {
  const same = state.form.sameAddr !== false;
  return `${formHead("f2")}
  ${field("ownerName", { req: true, auto: "name" })}
  ${field("ownerPhone", { req: true, type: "tel", auto: "tel", mode: "tel", max: 20 })}
  ${field("ownerEmail", { type: "email", auto: "email", mode: "email" })}
  <label class="check-row"><input type="checkbox" data-f="sameAddr" ${same ? "checked" : ""}> ${esc(t("sameAddr"))}</label>
  ${same ? "" : field("ownerAddr", { req: true, auto: "street-address" }) + field("ownerCity", { req: true })}
  ${formNext("f2")}`;
}

function f3Screen() {
  return `${formHead("f3")}
  <p class="lead">${esc(t("contractorNote"))}</p>
  ${field("company", { req: true, auto: "organization" })}
  ${field("qualifier", { req: true })}
  ${field("license", { req: true, max: 20 })}
  ${field("cPhone", { type: "tel", mode: "tel", max: 20 })}
  ${field("cEmail", { type: "email", mode: "email" })}
  ${formNext("f3")}`;
}

function f4Screen() {
  const info = formInfo();
  const m = info.measure ? MEASURE_LABEL[info.measure] : null;
  return `${formHead("f4")}
  ${selectField("permit", PERMIT_TYPES, info.permit)}
  ${selectField("improve", IMPROVEMENTS, info.improve)}
  ${m ? field("size", { label: L(m), mode: "numeric", max: 8 }) : ""}
  ${field("value", { req: true, mode: "numeric", max: 9, help: t("valueHelp") })}
  ${field("descr", { req: true, rows: 3, max: 400, help: t("descrHelp") })}
  <details class="more">
    <summary>${esc(t("designer"))}</summary>
    ${field("aeName")}
    ${field("aeReg", { max: 20 })}
    ${field("aeDisc", { max: 40 })}
    ${field("aePhone", { type: "tel", mode: "tel", max: 20 })}
  </details>
  ${formNext("f4")}`;
}

// What still has to be checked before leaving a part of the application.
function missingOn(id) {
  const f = state.form;
  const has = (k) => String(f[k] ?? "").trim().length > 0;
  const need = {
    f1: ["address", "zip"],
    f2: ["ownerName", "ownerPhone", ...(f.sameAddr === false ? ["ownerAddr", "ownerCity"] : [])],
    f3: ["company", "qualifier", "license"],
    f4: ["value", "descr"],
  }[id] || [];
  const bad = need.filter((k) => !has(k));
  if (id === "f1" && has("zip") && digitsOnly(f.zip).length !== 5) bad.push("zip");
  if (id === "f4" && has("value") && !(num(f.value) > 0)) bad.push("value");
  return bad;
}

// Fill in our suggestions the first time someone reaches a part.
function prefill(id) {
  const f = state.form;
  const info = formInfo();
  if (id === "f1") {
    if (!f.use) f.use = { house: "Single-family home", condo: "Condominium", commercial: "Commercial" }[state.answers.prop] || "";
    if (!f.units && state.answers.prop === "house") f.units = "1";
  }
  if (id === "f4") {
    if (!f.permit) f.permit = info.permit;
    if (!f.improve) f.improve = info.improve;
    if (!f.descr) f.descr = info.descr(f);
  }
  saveForm();
}

// ---------- the packet ----------
function paperState() {
  const { items } = buildChecklist(state.job, state.answers);
  const ai = new Map((state.result?.items || []).map((x) => [x.id, x.status]));
  const uploadable = items.filter((it) => portalCategory(it.id));
  const has = (it) => state.have[it.id] || ["found", "not_needed", "check"].includes(ai.get(it.id));
  return {
    uploadable,
    // The application itself is signed after this packet is made (step 1 below), so it isn't "missing" here.
    missing: uploadable.filter((it) => it.id !== "application" && !has(it)),
    secondLook: items.filter((it) => ai.get(it.id) === "check").length,
  };
}

function appSections() {
  const f = state.form;
  const who = state.answers.who;
  const same = f.sameAddr !== false;
  const zip = digitsOnly(f.zip).slice(0, 5);
  const info = formInfo();
  const m = info.measure ? MEASURE_LABEL[info.measure] : null;
  const row = (key, value, form) => ({ label: L(F[key]) || key, form: form || F[key]?.form || "", value: String(value ?? "").trim() });
  const sections = [
    { h: { en: "Job", es: "Trabajo" }, rows: [
      row("address", f.address), row("unit", f.unit), row("folio", f.folio), row("use", f.use), row("units", f.units),
      row("lot", f.lot), row("block", f.block), row("subdivision", f.subdivision), row("pbpg", f.pbpg)] },
    { h: { en: "1. Owner", es: "1. Dueño" }, rows: [
      row("ownerName", f.ownerName),
      row("ownerAddr", same ? f.address : f.ownerAddr),
      row("ownerCity", same ? (zip ? `Hialeah, FL ${zip}` : "") : f.ownerCity),
      row("ownerEmail", f.ownerEmail), row("ownerPhone", f.ownerPhone),
      { label: state.lang === "es" ? "Dueño-constructor" : "Owner-builder", form: "Owner-Builder", value: who === "owner" ? "Yes" : "No" }] },
  ];
  if (who === "contractor") sections.push({ h: { en: "2. Contractor", es: "2. Contratista" }, rows: [
    row("company", f.company), row("qualifier", f.qualifier), row("license", f.license), row("cPhone", f.cPhone), row("cEmail", f.cEmail)] });
  sections.push(
    { h: { en: "3. Permit type", es: "3. Tipo de permiso" }, rows: [row("permit", f.permit)] },
    { h: { en: "5. Type of improvement", es: "5. Tipo de mejora" }, rows: [row("improve", f.improve)] });
  if (f.aeName) sections.push({ h: { en: "6. Architect or engineer", es: "6. Arquitecto o ingeniero" }, rows: [
    row("aeName", f.aeName), row("aeReg", f.aeReg), row("aeDisc", f.aeDisc), row("aePhone", f.aePhone)] });
  sections.push(
    { h: { en: "7. The work", es: "7. El trabajo" }, rows: [
      row("descr", f.descr), row("value", money(f.value)),
      ...(m && m.form ? [{ label: L(m), form: m.form, value: String(f.size ?? "").trim() }] : [])] },
    { h: { en: "9. Contact", es: "9. Contacto" }, rows: [
      { label: state.lang === "es" ? "Nombre" : "Name", form: "Name", value: String(f.ownerName ?? "").trim() },
      row("ownerEmail", f.ownerEmail, "Email"), row("ownerPhone", f.ownerPhone, "Phone")] });
  for (const s of sections) s.rows = s.rows.filter((r) => r.value);
  return sections.filter((s) => s.rows.length);
}

function packetMessages(missing, secondLook) {
  const value = num(state.form.value);
  const out = checkPacket({ job: state.job, answers: state.answers, form: { ...state.form, value }, missing: missing.map((m) => m.id) });
  if (secondLook) {
    const k = secondLook === 1 ? T.secondLook1 : T.secondLookN;
    out.messages.splice(1, 0, { level: "warn", text: { en: k.en.replace("{n}", secondLook), es: k.es.replace("{n}", secondLook) } });
  }
  const rank = { fix: 0, warn: 1, info: 2 };
  out.messages.sort((x, y) => rank[x.level] - rank[y.level]);
  out.level = out.messages.some((m) => m.level === "fix") ? "not_yet" : out.messages.some((m) => m.level === "warn") ? "almost" : "ready";
  return out;
}

const MSG_ICON = { fix: "❗", warn: "⚠️", info: "ℹ️" };
const PACKET_ICON = { ready: "🎉", almost: "👍", not_yet: "📝" };

function portalSteps(uploadable) {
  const f = state.form;
  const es = state.lang === "es";
  const who = state.answers.who;
  const groups = PORTAL_CATEGORIES.map((c) => ({ c, items: uploadable.filter((it) => portalCategory(it.id) === c.id) })).filter((g) => g.items.length);
  const sign = who === "contractor"
    ? (es ? "El dueño y el qualifier del contratista firman, cada uno ante un notario." : "The owner and the contractor's qualifier each sign in front of a notary.")
    : (es ? "Fírmela ante un notario." : "Sign it in front of a notary.");
  const steps = [
    `${es ? "Imprima la solicitud de la ciudad y copie en ella sus respuestas de arriba." : "Print the city's application form and copy your answers from above onto it."} ${sign} ${es ? "Luego tómele una foto clara o escanéela." : "Then scan it or take a clear photo."} ${ext(LINKS.applicationPdf, esc(t("cityForm")))}`,
    es ? "Abra el portal de la ciudad, entre a su cuenta y empiece una solicitud de permiso nueva." : "Open the city's portal, sign in and start a new permit application.",
    `<strong>LOCATION</strong>: ${es ? "busque" : "search for"} <strong>${esc(f.address || "…")}</strong>. ${es ? "Confirme que sea la propiedad correcta." : "Make sure it's the right property."}`,
    `<strong>TYPE</strong>: ${es ? "escoja el que corresponde a" : "pick the one that matches"} <strong>${esc(f.permit || "…")}</strong>${f.improve ? ` (${esc(f.improve)})` : ""}.`,
    `<strong>CONTACTS</strong>: ${who === "contractor"
      ? (es ? `el portal lo agrega a usted. Busque a su contratista por su compañía: <strong>${esc(f.company || "…")}</strong>.` : `the portal adds you. Search for your contractor by company: <strong>${esc(f.company || "…")}</strong>.`)
      : (es ? "el portal lo agrega a usted como dueño-constructor." : "the portal adds you as the owner-builder.")}`,
    `<strong>MORE INFO</strong>: ${formInfo().measure
      ? (es ? "copie la descripción, el valor y el tamaño de su solicitud de arriba." : "copy the description, value and size from your application above.")
      : (es ? "copie la descripción y el valor de su solicitud de arriba." : "copy the description and value from your application above.")}`,
    `<strong>ATTACHMENTS</strong>: ${es ? "suba cada papel en su grupo:" : "upload each paper in its group:"}<ul>${groups.map((g) => `<li><strong>${esc(g.c.name)}</strong>: ${g.items.map((it) => esc(L(it.text))).join("; ")}</li>`).join("")}</ul>`,
    `<strong>REVIEW AND SUBMIT</strong>, ${es ? "y luego pague el cargo inicial: Pay Now, Add to Cart, Go to Cart, Check out." : "then pay the upfront fee: Pay Now, Add to Cart, Go to Cart, Check out."} ${ext(LINKS.fees, es ? "Tarifas de la ciudad" : "City fees")}`,
  ];
  return `<ol class="steps">${steps.map((s) => `<li>${s}</li>`).join("")}</ol>`;
}

function packetScreen() {
  const { uploadable, missing, secondLook } = paperState();
  const { level, messages } = packetMessages(missing, secondLook);
  const job = jobById(state.job);
  const sections = appSections();
  return `${backBtn("fback")}
  ${state.demo ? `<p class="sample-flag">${esc(t("sample"))}</p>` : ""}
  <p class="progress">${job.icon} ${esc(L(job.name))}</p>
  <div class="verdict v-${level}">
    <span class="icon" aria-hidden="true">${PACKET_ICON[level]}</span>
    <h1>${esc(t("packet_" + level))}</h1>
    <p>${esc(t("packetSub_" + level))}</p>
  </div>
  <h2>${esc(t("beforeSend"))}</h2>
  <ul class="msgs">
    ${messages.map((m) => `<li class="${m.level}"><span class="m-icon" aria-hidden="true">${MSG_ICON[m.level]}</span><span>${esc(L(m.text))}${sourceLink(m.src)}</span></li>`).join("")}
  </ul>
  ${missing.length ? `<h2>${esc(t("missingTitle"))}</h2>
  <p class="hint-text no-print">${esc(t("missingHelp"))}</p>
  <ul class="checklist">
    ${missing.map((it) => `<li class="item"><label><input type="checkbox" data-act="have" data-id="${it.id}"><span class="txt"><span class="main">${esc(L(it.text))}</span>${it.note ? `<span class="note">${esc(L(it.note))}</span>` : ""}</span></label>${sourceLink(it.src)}</li>`).join("")}
  </ul>` : ""}
  <h2>${esc(t("yourApp"))}</h2>
  <p class="hint-text">${esc(t("yourAppHelp"))}</p>
  <div class="sheet">
    ${sections.map((s) => `<h3>${esc(L(s.h))}</h3>${s.rows.map((r) => `<div class="row">
      <span><span class="k">${esc(r.label)}${state.lang === "es" && r.form ? ` <span lang="en">(${esc(r.form)})</span>` : ""}</span><span class="v">${esc(r.value)}</span></span>
      <button class="copy" data-act="copy" data-v="${esc(r.value)}" aria-label="${esc(t("copy"))}: ${esc(r.label)}">${esc(t("copy"))}</button>
    </div>`).join("")}`).join("")}
  </div>
  <h2>${esc(t("sendTitle"))}</h2>
  ${portalSteps(uploadable)}
  <div class="stack no-print">
    ${ext(LINKS.portal, "🏛️ " + esc(t("applyPortal")), "big primary as-btn")}
    <button class="big secondary" data-act="share">✉️ ${esc(t("share"))}</button>
    <button class="big secondary" data-act="print">🖨️ ${esc(t("printPacket"))}</button>
    ${state.aiOn === false && !state.demo ? "" : `<button class="big ghost" data-act="upload">✅ ${esc(t("checkDocs"))}</button>`}
    <button class="big ghost" data-act="fill">✏️ ${esc(t("editAnswers"))}</button>
    <button class="big ghost" data-act="restart">↺ ${esc(t("startOver"))}</button>
  </div>
  <p class="disclaimer">${esc(t("packetNote"))}</p>`;
}

function shareText() {
  const job = jobById(state.job);
  const { missing } = paperState();
  const lines = [t("appName"), `${L(job.name)}`, ""];
  for (const s of appSections()) {
    lines.push(L(s.h).toUpperCase());
    for (const r of s.rows) lines.push(`${r.form || r.label}: ${r.value}`);
    lines.push("");
  }
  if (missing.length) {
    lines.push(t("missingTitle").toUpperCase());
    for (const it of missing) lines.push("- " + L(it.text));
    lines.push("");
  }
  lines.push(state.lang === "es" ? T.bannerEs.es : T.bannerEn.en);
  lines.push(LINKS.portal);
  return lines.join("\n");
}

async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* try the old way */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = s;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}

// ---------- other screens ----------
function askScreen() {
  const off = state.aiOn === false;
  return `${backBtn("tojobs")}
  <h1>${esc(t("somethingElse"))}</h1>
  ${off ? `<p class="lead">${esc(t("askOff"))}</p>` : `
  <label class="lead" for="q">${esc(t("askHelp"))}</label>
  <textarea id="q" rows="3" maxlength="600" placeholder="${esc(t("askExample"))}">${esc(state.question)}</textarea>
  ${errorBox()}
  <button class="big primary" data-act="ask">${esc(t("ask"))} ›</button>`}
  <div class="stack">
    ${ext(LINKS.buildingDept, "🏛️ " + esc(t("cityDept")), "big ghost as-btn")}
    ${ext(LINKS.requirementsPage, "📋 " + esc(t("cityReqs")), "big ghost as-btn")}
  </div>`;
}

function askResultScreen() {
  const r = state.askResult;
  const need = ["yes", "likely", "maybe", "ask_city"].includes(r.needs_permit) ? r.needs_permit : "ask_city";
  const jobs = (r.jobs || []).map(jobById).filter((j) => j && j.id !== "other").slice(0, 3);
  return `${backBtn("toask")}
  <div class="verdict v-${need === "yes" || need === "likely" ? "almost" : "cant_tell"}">
    <h1>${esc(t("needs_" + need))}</h1>
    <p>${esc(r.answer || "")}</p>
  </div>
  ${r.next_step ? `<p class="lead"><strong>${esc(t("nextStep"))}:</strong> ${esc(r.next_step)}</p>` : ""}
  <div class="stack">
    ${jobs.map((j) => `<button class="big primary" data-act="job" data-id="${j.id}">${j.icon} ${esc(t("seeList"))}: ${esc(L(j.name))}</button>`).join("")}
    ${ext(LINKS.buildingDept, "🏛️ " + esc(t("cityDept")), "big ghost as-btn")}
  </div>
  <p class="disclaimer">${esc(t("notOfficial"))}</p>`;
}

function demosScreen() {
  return `${backBtn("home")}
  <h1>${esc(t("demoPick"))}</h1>
  <div class="stack">
    ${DEMOS.map((d) => `<button class="card-btn" data-act="demo" data-id="${d.id}">
      <span class="icon" aria-hidden="true">${jobById(d.job).icon}</span>
      <span><strong>${esc(L(d.title))}</strong><br><span class="muted">${esc(L(d.story))}</span></span>
    </button>`).join("")}
  </div>`;
}

function aboutScreen() {
  return `${backBtn("home")}
  <h1>${esc(t("aboutTitle"))}</h1>
  <p class="lead">${esc(t("about1"))}</p>
  <p>${esc(t("about2"))}</p>
  <p>${esc(t("about3"))}</p>
  <p>${esc(t("about4"))}</p>
  <p>${ext(LINKS.portal, esc(t("bannerLink")))} · ${ext(LINKS.buildingDept, esc(t("cityDept")))}</p>`;
}

const SCREENS = {
  home: homeScreen, jobs: jobScreen, q: questionScreen, result: resultScreen, upload: uploadScreen,
  checking: () => waitingScreen("checking"), checked: checkedScreen, ask: askScreen,
  asking: () => waitingScreen("thinking"), askResult: askResultScreen, demos: demosScreen, about: aboutScreen,
  f1: f1Screen, f2: f2Screen, f3: f3Screen, f4: f4Screen, packet: packetScreen,
};

function render() {
  document.documentElement.lang = state.lang;
  document.title = t("appName");
  app.innerHTML = `${banner()}${header()}${demoBar()}<main id="main" class="screen s-${state.screen}">${SCREENS[state.screen]()}</main>${footer()}`;
}

// ---------- actions ----------
const fresh = () => ({ job: null, answers: {}, have: {}, files: [], scan: null, scanBusy: false, result: null, askResult: null, bad: new Set() });

app.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  switch (act) {
    case "home":
    case "exitdemo":
      return go("home", state.demo ? { demo: null, form: loadForm(), ...fresh() } : { demo: null });
    case "lang":
      state.lang = state.lang === "en" ? "es" : "en";
      save("lang", state.lang);
      return render();
    case "bigtext": {
      const on = document.documentElement.classList.toggle("big");
      save("big", on ? "1" : "");
      return render();
    }
    case "start": return go("jobs", { demo: null, form: loadForm(), ...fresh() });
    case "restart": return go("jobs", { demo: null, form: clearForm(), ...fresh() });
    case "demos": return go("demos");
    case "demo": {
      const d = DEMOS.find((x) => x.id === el.dataset.id);
      return go("jobs", { demo: d, form: { ...(DEMO_FORMS[d.id] || {}) }, ...fresh() });
    }
    case "about": return go("about");
    case "tojobs": return go("jobs");
    case "toask": return go("ask");
    case "toresult": return go("result");
    case "job": {
      const id = el.dataset.id;
      if (id === "other") return go("ask");
      return go("q", { job: id, q: 0 });
    }
    case "answer": {
      state.answers[el.dataset.q] = el.dataset.id;
      if (state.q < QUESTIONS.length - 1) return go("q", { q: state.q + 1 });
      return go("result");
    }
    case "back":
      if (state.screen === "q") return state.q > 0 ? go("q", { q: state.q - 1 }) : go("jobs");
      if (state.screen === "result") return go("q", { q: QUESTIONS.length - 1 });
      return go("home");
    case "fill":
      prefill("f1");
      return go("f1", { bad: new Set() });
    case "fback": {
      const steps = formSteps();
      if (state.screen === "packet") return go(steps[steps.length - 1], { bad: new Set() });
      const i = steps.indexOf(state.screen);
      return i > 0 ? go(steps[i - 1], { bad: new Set() }) : go("result", { bad: new Set() });
    }
    case "fnext": {
      const id = state.screen;
      const bad = missingOn(id);
      if (bad.length) {
        state.bad = new Set(bad);
        state.error = id === "f1" && bad.length === 1 && bad[0] === "zip" && state.form.zip ? t("zipBad") : t("fixRed");
        render();
        const first = app.querySelector(".field.bad input, .field.bad textarea");
        if (first) first.focus();
        return;
      }
      if (id === "f2") state.answers.ownerCompany = looksLikeCompany(state.form.ownerName);
      if (id === "f4") {
        const bracket = costBracket(num(state.form.value));
        if (bracket) state.answers.cost = bracket;
        return go("packet", { bad: new Set() });
      }
      const steps = formSteps();
      const nextId = steps[steps.indexOf(id) + 1];
      prefill(nextId);
      return go(nextId, { bad: new Set() });
    }
    case "copy": {
      const ok = await copyText(el.dataset.v || "");
      if (ok) {
        el.textContent = t("copied");
        setTimeout(() => { el.textContent = t("copy"); }, 1600);
      }
      return;
    }
    case "share": {
      const text = shareText();
      if (navigator.share) {
        try { await navigator.share({ title: t("appName"), text }); return; } catch (err) { if (err && err.name === "AbortError") return; }
      }
      window.location.href = `mailto:?subject=${encodeURIComponent(t("appName"))}&body=${encodeURIComponent(text)}`;
      return;
    }
    case "upload": return go("upload");
    case "rmfile":
      state.files.splice(Number(el.dataset.i), 1);
      return render();
    case "scanrm":
      state.scan.splice(Number(el.dataset.i), 1);
      return rerenderKeepScroll();
    case "scanrot": {
      const i = Number(el.dataset.i);
      state.scanBusy = true; rerenderKeepScroll();
      try { state.scan[i] = await rotatePage(state.scan[i]); } catch { /* keep the page as it was */ }
      state.scanBusy = false;
      return rerenderKeepScroll();
    }
    case "scancancel":
      state.scan = null;
      return render();
    case "scandone": return finishScan();
    case "print": return window.print();
    case "check": return runCheck();
    case "ask": {
      const q = document.getElementById("q");
      state.question = q ? q.value : "";
      return runAsk();
    }
  }
});

// Typing in the application updates it without redrawing the screen.
app.addEventListener("input", (e) => {
  const el = e.target;
  const key = el.dataset && el.dataset.f;
  if (!key || el.type === "checkbox") return;
  state.form[key] = el.value;
  saveForm();
  if (state.bad.has(key) && el.value.trim()) {
    state.bad.delete(key);
    el.closest(".field")?.classList.remove("bad");
    el.removeAttribute("aria-invalid");
  }
});

app.addEventListener("change", async (e) => {
  const el = e.target;
  if (el.matches('input[type="checkbox"][data-act="have"]')) {
    state.have[el.dataset.id] = el.checked;
    return rerenderKeepScroll();
  }
  if (el.matches('input[type="checkbox"][data-f]')) {
    state.form[el.dataset.f] = el.checked;
    saveForm();
    return rerenderKeepScroll();
  }
  if (el.matches("select[data-f]")) {
    state.form[el.dataset.f] = el.value;
    saveForm();
    return;
  }
  if (el.id === "fileInput") {
    await addFiles([...el.files]);
  }
  if (el.id === "scanInput" && el.files && el.files[0]) {
    await addScanPage(el.files[0]);
  }
});

// ---------- files ----------
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function decodeImage(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

async function shrinkPhoto(file) {
  const img = await decodeImage(file);
  const w = img.width || img.naturalWidth;
  const h = img.height || img.naturalHeight;
  const scale = Math.min(1, 2000 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.82));
  if (!blob) throw new Error("toBlob failed");
  return blob;
}

async function addFiles(list) {
  state.error = "";
  for (const file of list) {
    if (state.files.length >= MAX_FILES) { state.error = t("errTooMany"); break; }
    const name = file.name || "file";
    try {
      if (file.type === "application/pdf" || /\.pdf$/i.test(name)) {
        if (file.size > 3 * 1024 * 1024) { state.error = t("errPdfBig", { name }); continue; }
        state.files.push({ name, type: "application/pdf", data: await blobToBase64(file) });
      } else if ((file.type || "").startsWith("image/") || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(name)) {
        const blob = await shrinkPhoto(file);
        state.files.push({ name, type: "image/jpeg", data: await blobToBase64(blob) });
      } else {
        state.error = t("errType", { name });
      }
    } catch {
      state.error = t("errPhoto", { name });
    }
  }
  const total = state.files.reduce((s, f) => s + f.data.length, 0);
  if (total > MAX_TOTAL_B64) {
    state.files.pop();
    state.error = t("errTotal");
  }
  render();
}

// ---------- scanning ----------
async function addScanPage(file) {
  state.error = "";
  if (!state.scan) {
    if (state.files.length >= MAX_FILES) { state.error = t("errTooMany"); return render(); }
    state.scan = [];
  }
  state.scanBusy = true;
  render();
  try {
    state.scan.push(await scanPhoto(file));
  } catch {
    state.error = t("errPhoto", { name: file.name || "photo" });
  }
  state.scanBusy = false;
  render();
  const last = app.querySelector(".scan-pages li:last-child");
  if (last) last.scrollIntoView({ block: "center" });
}

async function finishScan() {
  const pages = state.scan || [];
  if (!pages.length) return;
  const pdf = pagesToPdf(pages);
  const data = await blobToBase64(pdf);
  const used = state.files.reduce((s, f) => s + f.data.length, 0);
  if (used + data.length > MAX_TOTAL_B64) {
    state.error = pages.length > 1 ? t("scanTooBig") : t("errTotal");
    return render();
  }
  state.scanCount += 1;
  const name = pages.length > 1 ? t("scanName", { n: state.scanCount, p: pages.length }) : t("scanName1", { n: state.scanCount });
  state.files.push({ name, type: "application/pdf", data });
  state.scan = null;
  render();
}

// ---------- calls to the function ----------
async function callApi(payload) {
  let res;
  try {
    res = await fetch("/api/precheck", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: t("errNetwork") };
  }
  const text = await res.text();
  try {
    if ((res.headers.get("content-type") || "").includes("application/json")) {
      const data = JSON.parse(text);
      return res.ok ? data : { ok: false, error: data.error || t("errNetwork") };
    }
    const lines = text.trim().split("\n");
    return JSON.parse(lines[lines.length - 1]);
  } catch {
    return { ok: false, error: t("errNetwork") };
  }
}

// The typed details the AI compares with the papers (names, address, license).
const FORM_FOR_AI = ["address", "unit", "zip", "folio", "ownerName", "company", "qualifier", "license", "descr", "value", "size"];
function formForAi() {
  const out = {};
  for (const k of FORM_FOR_AI) {
    const v = String(state.form[k] ?? "").trim();
    if (v) out[k] = v.slice(0, 300);
  }
  return out;
}

async function runCheck() {
  if (state.demo) {
    go("checking");
    await new Promise((r) => setTimeout(r, 2500));
    const d = state.demo.result;
    state.result = {
      ready: d.ready,
      summary: L(d.summary),
      items: Object.entries(d.items).map(([id, [status, note]]) => ({ id, status, note: L(note) })),
      other: (d.other || []).map(L),
    };
    return go("checked");
  }
  go("checking");
  const out = await callApi({ mode: "check", lang: state.lang, job: state.job, answers: state.answers, form: formForAi(), files: state.files });
  if (out.ok && out.result) return go("checked", { result: out.result });
  go("upload");
  state.error = out.error || t("errNetwork");
  render();
}

async function runAsk() {
  if (state.question.trim().length < 3) return;
  go("asking");
  const out = await callApi({ mode: "ask", lang: state.lang, question: state.question });
  if (out.ok && out.result) return go("askResult", { askResult: out.result });
  go("ask");
  state.error = out.error || t("errNetwork");
  render();
}

// ---------- start ----------
if (load("big", "")) document.documentElement.classList.add("big");
render();
fetch("/api/precheck")
  .then((r) => (r.ok ? r.json() : { ai: false }))
  .then((d) => { state.aiOn = Boolean(d.ai); render(); })
  .catch(() => { state.aiOn = false; render(); });

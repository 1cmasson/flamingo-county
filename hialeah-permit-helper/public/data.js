// Flamingo County Permit Helper: permit rules and wording (English and Spanish).
// Every "city" item comes from a City of Hialeah page or PDF named in `src`.
// "tip" items are our own suggestions and are labeled that way on screen.
// Last checked against the city's pages: 2026-12-09. See README for how to re-check.
// This file has no browser code, so the Netlify Function imports it too.

export const CHECKED_ON = "2026-12-09";

export const LINKS = {
  portal: "https://hialeahfl-energovpub.tylerhost.net/apps/selfservice#/home",
  portalFaq: "https://www.hialeahfl.gov/697/Tyler-CSS-FAQ",
  requirementsPage: "https://www.hialeahfl.gov/773/Permit-Requirements",
  requirementsPdf: "https://www.hialeahfl.gov/DocumentCenter/View/7553/Permit-Requirements",
  howToSubmitPdf: "https://www.hialeahfl.gov/DocumentCenter/View/17425",
  exemptions: "https://www.hialeahfl.gov/1221/Building-Permit-Exemptions-for-Residenti",
  exemptionGuideEn: "https://www.hialeahfl.gov/DocumentCenter/View/22117/Work-Valued-at-Less-Than-7500pdf",
  exemptionGuideEs: "https://www.hialeahfl.gov/DocumentCenter/View/22116/Solicitud-para-Trabajos-Menores-de-7500pdf",
  buildingDept: "https://www.hialeahfl.gov/154/Building-Department",
  contact: "https://www.hialeahfl.gov/682/Contact-Us",
  fees: "https://www.hialeahfl.gov/203/Fee-Schedules",
  forms: "https://www.hialeahfl.gov/204/Forms-Documents",
  inspections: "https://www.hialeahfl.gov/208/Schedule-an-Inspection",
  floodZones: "https://www.hialeahfl.gov/661/Flood-Zones",
  productControl: "https://www.miamidade.gov/building/product-control.asp",
  stateLaw: "https://m.flsenate.gov/Statutes/553.792",
  roofingPackage: "https://www.hialeahfl.gov/DocumentCenter/View/18631/Roofing-Package-Code-2023pdf",
  ownerBuilderLaw: "https://m.flsenate.gov/statutes/489.103",
  roofToWallLaw: "https://m.flsenate.gov/statutes/553.844",
};

// Names shown next to each source link.
export const SOURCE_NAMES = {
  requirementsPage: { en: "City: Permit Requirements page", es: "Ciudad: página de Requisitos de Permisos" },
  requirementsPdf: { en: "City: General Permit Requirements (PDF)", es: "Ciudad: Requisitos Generales de Permisos (PDF)" },
  howToSubmitPdf: { en: "City: How to Submit an Online Permit (PDF)", es: "Ciudad: Cómo enviar un permiso en línea (PDF)" },
  exemptions: { en: "City: Permit Exemptions page", es: "Ciudad: página de Exenciones de Permisos" },
  fees: { en: "City: Fee Schedules", es: "Ciudad: Tarifas" },
  inspections: { en: "City: Schedule an Inspection", es: "Ciudad: Pedir una inspección" },
  productControl: { en: "Miami-Dade County: Product Control search", es: "Condado Miami-Dade: búsqueda de Product Control" },
  stateLaw: { en: "Florida law 553.792", es: "Ley de Florida 553.792" },
  buildingDept: { en: "City: Building Department", es: "Ciudad: Departamento de Construcción" },
  floodZones: { en: "City: Flood Zones", es: "Ciudad: Zonas de inundación" },
  roofingPackage: { en: "City: Roofing Package (PDF)", es: "Ciudad: Paquete de techos (PDF)" },
  ownerBuilderLaw: { en: "Florida law 489.103 (owner-builders)", es: "Ley de Florida 489.103 (dueño-constructor)" },
  roofToWallLaw: { en: "Florida law 553.844 (roof-to-wall)", es: "Ley de Florida 553.844 (techo a pared)" },
};

// The questions, in order. One per screen.
export const QUESTIONS = [
  {
    id: "who",
    q: { en: "Who will do the work?", es: "¿Quién va a hacer el trabajo?" },
    options: [
      { id: "contractor", icon: "👷", label: { en: "A licensed contractor", es: "Un contratista con licencia" } },
      { id: "owner", icon: "🙋", label: { en: "Me, the owner", es: "Yo, el dueño" } },
      { id: "unsure", icon: "🤔", label: { en: "Not sure yet", es: "Todavía no sé" } },
    ],
  },
  {
    id: "prop",
    q: { en: "What kind of property?", es: "¿Qué tipo de propiedad?" },
    options: [
      { id: "house", icon: "🏡", label: { en: "House, duplex or townhouse", es: "Casa, dúplex o townhouse" } },
      { id: "condo", icon: "🏢", label: { en: "Condo or apartment building", es: "Condominio o edificio de apartamentos" } },
      { id: "commercial", icon: "🏪", label: { en: "Business or commercial", es: "Negocio o comercial" } },
    ],
  },
  {
    id: "cost",
    q: { en: "About how much will the job cost?", es: "¿Más o menos cuánto va a costar el trabajo?" },
    options: [
      { id: "lt2500", icon: "💵", label: { en: "Less than $2,500", es: "Menos de $2,500" } },
      { id: "lt5000", icon: "💵", label: { en: "$2,500 to $4,999", es: "De $2,500 a $4,999" } },
      { id: "lt7500", icon: "💵", label: { en: "$5,000 to $7,499", es: "De $5,000 a $7,499" } },
      { id: "gte7500", icon: "💰", label: { en: "$7,500 or more", es: "$7,500 o más" } },
      { id: "unsure", icon: "🤔", label: { en: "Not sure", es: "No sé" } },
    ],
  },
];

// Helper to keep the job list short to write.
const city = (id, en, es, src, noteEn, noteEs) => ({
  id, kind: "city", text: { en, es }, src,
  ...(noteEn ? { note: { en: noteEn, es: noteEs } } : {}),
});
const tip = (id, en, es) => ({ id, kind: "tip", text: { en, es } });

const SURVEY = (id = "survey") =>
  city(id, "Updated survey of the property (2 copies)", "Survey (agrimensura) actualizado de la propiedad (2 copias)", "requirementsPdf",
    "Made by a licensed land surveyor, no older than 6 months.", "Hecho por un agrimensor con licencia, de no más de 6 meses.");

const NOA_TIP = tip("noa_lookup",
  "Get the product approval (NOA) numbers from your contractor or the seller. You can look them up on Miami-Dade's Product Control search.",
  "Pídale a su contratista o al vendedor los números de aprobación del producto (NOA). Puede buscarlos en Product Control del Condado Miami-Dade.");

// The job types. Items are what the city's General Permit Requirements PDF lists for each one.
export const JOBS = [
  {
    id: "roof", icon: "🏠",
    name: { en: "Roof", es: "Techo" },
    // The city's Roofing Package (DocumentCenter 18631) has the forms. Items that
    // depend on the answers (contract, roof-to-wall, owner-builder notes) are added in buildChecklist.
    items: [
      city("hvhz_app", "High-Velocity Hurricane Zone uniform roofing application, with a sketch of the roof", "Solicitud uniforme de techos para Zona de Huracanes de Alta Velocidad (HVHZ), con un dibujo del techo", "roofingPackage",
        "The sketch shows every roof level with its measurements, drains and scuppers. Shingle, tile and metal roofs fill in Section D, flat roofs Section C, and tile roofs also need the tile calculations in Section E.",
        "El dibujo muestra cada nivel del techo con sus medidas, drenajes y desagües (scuppers). Los techos de tejas asfálticas (shingle), de tejas de barro y de metal llenan la Sección D, los techos planos la Sección C, y los de tejas de barro también necesitan los cálculos de la Sección E."),
      city("roof_fee", "Roofing permit fee sheet, with your roof's square feet next to its roof type, signed", "Hoja de tarifas del permiso de techo, con los pies cuadrados de su techo al lado del tipo de techo, firmada", "roofingPackage",
        "You sign it under penalty of perjury, so the square feet must be right.",
        "Se firma bajo pena de perjurio, así que los pies cuadrados tienen que estar bien."),
      city("roof_noa", "Product approvals (NOAs) for the roof materials: the front page, your system's description and limits, and the detail drawings", "Aprobaciones de producto (NOA) de los materiales del techo: la primera página, la descripción y los límites de su sistema, y los dibujos de detalle", "roofingPackage",
        "Keep a copy at the job site too. The inspector looks for it.",
        "Tenga también una copia en la obra. El inspector la busca."),
      city("roof_notice", "Owners Notification for Roofing Considerations (for a re-roof): initial all 7 items and sign", "Notificación al dueño sobre el techo (Owners Notification for Roofing Considerations, para cambiar el techo): ponga sus iniciales en los 7 puntos y firme", "roofingPackage",
        "It warns that the wood deck may need re-nailing and that water ponding may show up once the old roof is off. Both can add cost.",
        "Avisa que puede que haya que reclavar la madera del techo y que pueden aparecer charcos de agua cuando quiten el techo viejo. Las dos cosas pueden subir el costo."),
      NOA_TIP,
    ],
    extraNotes: [
      city("roof_inspections", "Roof inspections, by roof type. Shingles: tin cap, shingles in progress, final. Tile: tin cap, in progress, tile installation, final. Metal: tin cap, fire barrier, in progress, final. Flat roof: before the anchor sheet is covered, final. Repairs: in progress, final.",
        "Inspecciones del techo, según el tipo. Tejas asfálticas (shingle): tin cap, en progreso, final. Tejas de barro: tin cap, en progreso, instalación de tejas, final. Metal: tin cap, barrera de fuego, en progreso, final. Techo plano: antes de tapar la primera capa (anchor sheet), final. Reparaciones: en progreso, final.", "roofingPackage"),
      city("roof_ladder", "Have an OSHA-approved ladder at every roof inspection. The city's roofing package says it fines $120 for a ladder that doesn't comply.",
        "Tenga una escalera aprobada por OSHA en cada inspección del techo. El paquete de techos de la ciudad dice que multa $120 si la escalera no cumple.", "roofingPackage"),
      city("roof_violation", "If you got a violation: add an engineer's certification for the roofing work that is covered up.", "Si le pusieron una violación: incluya una certificación de un ingeniero para el trabajo del techo que quedó tapado.", "requirementsPdf"),
    ],
  },
  {
    id: "windows", icon: "🪟",
    name: { en: "Windows or doors", es: "Ventanas o puertas" },
    items: [
      city("win_noa", "Product approvals (NOAs) for the windows or doors (2 copies)", "Aprobaciones de producto (NOA) de las ventanas o puertas (2 copias)", "requirementsPdf"),
      city("win_layout", "Floor plan or layout with every room and space labeled", "Plano o dibujo de la casa con cada cuarto y espacio marcado", "requirementsPdf"),
      city("win_pressure", "Wind pressures (only for commercial buildings)", "Presiones de viento (solo para edificios comerciales)", "requirementsPdf"),
      NOA_TIP,
    ],
  },
  {
    id: "shutters", icon: "🌀",
    name: { en: "Hurricane shutters", es: "Shutters (contra huracanes)" },
    items: [
      city("sh_noa", "Product approvals (NOAs) for the shutters (2 copies)", "Aprobaciones de producto (NOA) de los shutters (2 copias)", "requirementsPdf"),
      city("sh_pressure", "Design wind pressures (2 copies)", "Presiones de viento de diseño (2 copias)", "requirementsPdf"),
      city("sh_letter", "Letter from the shutter maker authorizing use of its product approval (2 copies)", "Carta del fabricante autorizando el uso de su aprobación de producto (2 copias)", "requirementsPdf"),
      NOA_TIP,
    ],
  },
  {
    id: "fence", icon: "🚧",
    name: { en: "Fence", es: "Cerca" },
    items: [
      SURVEY(),
      city("fence_plan", "Fence plan (2 copies)", "Plano de la cerca (2 copias)", "requirementsPdf",
        "Show where the fence goes, its height and its material.", "Muestre dónde va la cerca, su altura y su material."),
      city("fence_easement", "Only if the fence is on a utility easement: approval letters from the utility companies and water/sewer (2 copies)", "Solo si la cerca va sobre una servidumbre de servicios: cartas de aprobación de las compañías de servicios y de agua/alcantarillado (2 copias)", "requirementsPdf"),
    ],
  },
  {
    id: "aluminum", icon: "⛱️",
    name: { en: "Aluminum roof, awning or canvas cover", es: "Techo de aluminio, toldo o lona" },
    items: [
      SURVEY(),
      city("al_specs", "Specifications of the structure (2 copies)", "Especificaciones de la estructura (2 copias)", "requirementsPdf"),
      city("al_noa", "Product approvals (NOAs) (2 copies)", "Aprobaciones de producto (NOA) (2 copias)", "requirementsPdf"),
      city("al_plan", "Floor plan with dimensions (2 copies)", "Plano con medidas (2 copias)", "requirementsPdf"),
      city("al_swatch", "For canvas or tent covers: a sample of the material", "Para lona o carpa: una muestra del material", "requirementsPdf"),
      NOA_TIP,
    ],
  },
  {
    id: "shed", icon: "🛖",
    name: { en: "Shed", es: "Caseta (shed)" },
    items: [
      SURVEY(),
      city("shed_noa", "Product approvals from the State of Florida or Miami-Dade County (2 copies)", "Aprobaciones de producto del Estado de Florida o del Condado Miami-Dade (2 copias)", "requirementsPdf"),
      city("shed_site", "Site plan showing the shed, its size and how far it is from the property lines", "Plano del terreno con la caseta, su tamaño y la distancia a los límites de la propiedad", "requirementsPdf"),
      NOA_TIP,
    ],
  },
  {
    id: "driveway", icon: "🚗",
    name: { en: "Driveway", es: "Entrada de carro (driveway)" },
    items: [
      city("dw_survey", "Updated survey showing the driveway's size, location and type (2 copies)", "Survey actualizado que muestre el tamaño, lugar y tipo de la entrada (2 copias)", "requirementsPdf",
        "Made by a licensed land surveyor, no older than 6 months.", "Hecho por un agrimensor con licencia, de no más de 6 meses."),
      city("dw_stamp", "For the part that meets the street (approach): the survey stamped by the city's Streets department", "Para la parte que llega a la calle (approach): el survey sellado por el departamento de Calles de la ciudad", "requirementsPdf",
        "The city's PDF gives the Streets office address.", "El PDF de la ciudad da la dirección de la oficina de Calles."),
    ],
  },
  {
    id: "slab", icon: "🧱",
    name: { en: "Concrete slab or walkway", es: "Losa de concreto o pasillo" },
    items: [
      city("slab_survey", "Updated survey with the size and location of the slab or walkway drawn on both copies (2 copies)", "Survey actualizado con el tamaño y lugar de la losa o pasillo marcado en las dos copias (2 copias)", "requirementsPdf",
        "Made by a licensed land surveyor, no older than 6 months.", "Hecho por un agrimensor con licencia, de no más de 6 meses."),
      city("slab_specs", "Concrete specifications", "Especificaciones del concreto", "requirementsPdf"),
    ],
  },
  {
    id: "pool", icon: "🏊",
    name: { en: "Pool", es: "Piscina" },
    items: [
      SURVEY(),
      city("pool_plans", "Plans for the pool (2 copies)", "Planos de la piscina (2 copias)", "requirementsPdf"),
    ],
  },
  {
    id: "addition", icon: "📐",
    name: { en: "Addition, remodel, or fixing work done without a permit", es: "Ampliación, remodelación, o legalizar un trabajo hecho sin permiso" },
    items: [
      SURVEY(),
      city("add_plans", "Plans for the work (2 copies)", "Planos del trabajo (2 copias)", "requirementsPdf"),
      tip("add_designer", "Plans for structural work are usually drawn and sealed by an architect or engineer.", "Los planos de trabajos estructurales normalmente los hace y sella un arquitecto o ingeniero."),
    ],
  },
  {
    id: "repair", icon: "🔧",
    name: { en: "Repairs (after fire or damage)", es: "Reparaciones (después de fuego o daños)" },
    items: [
      city("rep_list", "Repair list, filled out", "Lista de reparaciones, llena", "requirementsPdf"),
      city("rep_sketch", "Sketches of the work, if the city asks (2 copies)", "Dibujos del trabajo, si la ciudad los pide (2 copias)", "requirementsPdf"),
      city("rep_damage", "Only for fire or structural damage: the insurance claim report and a report from an architect or engineer", "Solo si hubo fuego o daño estructural: el reporte del seguro y un reporte de un arquitecto o ingeniero", "requirementsPdf"),
    ],
  },
  {
    id: "waterheater", icon: "🚿",
    name: { en: "Water heater or plumbing", es: "Calentador de agua o plomería" },
    items: [
      city("wh_permit", "A plumbing permit. The city's small-job exemption does not cover plumbing work.", "Un permiso de plomería. La exención de la ciudad para trabajos pequeños no cubre la plomería.", "exemptions"),
      tip("wh_plumber", "Usually a licensed plumber pulls this permit. If the heater is electric, the wiring may need its own electrical permit.", "Normalmente un plomero con licencia saca este permiso. Si el calentador es eléctrico, la conexión eléctrica puede necesitar su propio permiso."),
      tip("wh_specs", "Have the new heater's brand, model, size (gallons) and its spec sheet ready.", "Tenga a mano la marca, modelo, tamaño (galones) y la hoja de especificaciones del calentador nuevo."),
    ],
    extraNotes: [
      city("wh_ask", "The city's checklist has no separate list for water heaters. Ask the Building Department what else to bring.", "La lista de la ciudad no tiene una sección para calentadores de agua. Pregunte al Departamento de Construcción qué más debe llevar.", "buildingDept"),
    ],
  },
  { id: "other", icon: "❓", name: { en: "Something else", es: "Otra cosa" }, items: [] },
];

export function jobById(id) {
  return JOBS.find((j) => j.id === id) || null;
}

// Builds the checklist for one job and the answers to the 3 questions.
// Returns { items: [...], notes: [...] }. Items are things to gather; notes are things to know.
export function buildChecklist(jobId, answers = {}) {
  const job = jobById(jobId);
  if (!job || job.id === "other") return { items: [], notes: [] };
  const { who, prop, cost } = answers;
  const items = [];
  const notes = [];

  // Everyone
  items.push(city("application", "Building permit application, filled out, signed and notarized", "Solicitud de permiso de construcción, llena, firmada y notarizada", "requirementsPage"));
  items.push(city("affidavit", "Owner affidavit(s), signed and notarized", "Declaración(es) jurada(s) del dueño (owner affidavit), firmadas y notarizadas", "requirementsPage"));
  items.push(city("pa_printout", "Printout of your property's page from the Miami-Dade Property Appraiser website", "Hoja impresa de su propiedad del sitio web del Tasador de Propiedades de Miami-Dade (Property Appraiser)", "howToSubmitPdf"));

  // Depends on the answers
  if (prop === "condo") {
    items.push(city("condo_letter", "Letter from the condo association approving the work, signed by the president and notarized", "Carta de la asociación del condominio aprobando el trabajo, firmada por el presidente y notarizada", "requirementsPage"));
  }
  if (prop === "commercial") {
    items.push(city("owner_auth", "If a tenant is applying: original letter from the owner or company president authorizing the work, signed and notarized", "Si el que aplica es el inquilino: carta original del dueño o presidente de la compañía autorizando el trabajo, firmada y notarizada", "requirementsPage"));
    notes.push(city("tenant_limit", "A tenant can only do non-structural work up to 500 sq ft and/or under $5,000. Anything else needs a licensed contractor.", "Un inquilino solo puede hacer trabajo no estructural de hasta 500 pies cuadrados y/o menos de $5,000. Para lo demás necesita un contratista con licencia.", "requirementsPage"));
  }
  if (who === "owner") {
    items.push(city("owner_dl", "Your Florida driver license showing the same address as the property", "Su licencia de manejar de Florida con la misma dirección de la propiedad", "requirementsPdf",
      "As an owner-builder you must live at the property. Sometimes the city also asks for the warranty deed and homestead exemption. If your name changed by marriage or divorce, bring the legal papers.",
      "Como dueño-constructor (owner-builder) usted tiene que vivir en la propiedad. A veces la ciudad también pide la escritura (warranty deed) y la exención de homestead. Si su nombre cambió por matrimonio o divorcio, traiga los papeles legales."));
    items.push(city("ob_disclosure", "Owner-builder disclosure statement, signed", "Declaración de dueño-constructor (owner-builder disclosure statement), firmada", "howToSubmitPdf",
      "In it you promise the home is for you to live in or use, that you'll supervise the work on site yourself, and that you won't hire an unlicensed person as your contractor.",
      "En ella usted promete que la casa es para vivir o usarla usted, que va a supervisar el trabajo en la obra usted mismo, y que no va a contratar a una persona sin licencia como su contratista."));
  }
  if (prop === "commercial" || answers.ownerCompany) {
    items.push(city("sunbiz", "If a company owns the property: a printout of the company's Sunbiz page showing its officers", "Si una compañía es dueña de la propiedad: hoja impresa de la compañía en Sunbiz con sus oficiales", "howToSubmitPdf"));
  }
  if (cost === "lt7500" || cost === "gte7500") {
    items.push(city("noc", "Notice of Commencement, recorded with the Miami-Dade County Recorder", "Aviso de Comienzo de Obra (Notice of Commencement), registrado en la oficina del Registrador del Condado Miami-Dade", "requirementsPage",
      "Needed when the job is $5,000 or more. Sign it in front of a notary first (the county's recording office has no notaries), then record it. The recorded copy must be at the job site for the first inspection.",
      "Se necesita cuando el trabajo cuesta $5,000 o más. Fírmelo primero ante un notario (la oficina de registro del condado no tiene notarios) y después regístrelo. La copia registrada tiene que estar en la obra para la primera inspección."));
  } else if (cost === "lt5000" || cost === "unsure") {
    notes.push(city("noc_maybe", "Jobs of $5,000 or more need a recorded Notice of Commencement. An older city PDF says $2,500, so ask the city if your job is between $2,500 and $5,000.", "Los trabajos de $5,000 o más necesitan un Aviso de Comienzo de Obra registrado. Un PDF más viejo de la ciudad dice $2,500, así que pregunte a la ciudad si su trabajo está entre $2,500 y $5,000.", "requirementsPage"));
  }

  // The job's own items
  for (const it of job.items) items.push(it);
  for (const n of job.extraNotes || []) notes.push(n);
  if (job.id === "roof") addRoofItems(items, notes, answers);
  items.sort((a, b) => (a.kind === "tip") - (b.kind === "tip")); // our suggestions go last

  // Small-job exemption (new state law, July 2026)
  const smallJob = cost === "lt2500" || cost === "lt5000" || cost === "lt7500";
  const neverExempt = ["waterheater", "pool", "addition", "repair"].includes(job.id);
  if (prop === "house" && smallJob && !neverExempt) {
    notes.push(city("exempt", "Small jobs under $7,500 on a house may not need a permit under a new Florida law, but only minor work with no structural, electrical, plumbing, mechanical or gas work, no zoning review, and not in a flood zone. You must ask the city first on the city portal, with an estimate or contract, and wait for the city's email saying the work is exempt. A job can't be split up to get under the limit.",
      "Algunos trabajos pequeños de menos de $7,500 en una casa pueden no necesitar permiso por una nueva ley de Florida, pero solo trabajos menores sin estructura, electricidad, plomería, aire acondicionado ni gas, sin revisión de zonificación y fuera de zona de inundación. Primero tiene que pedirlo a la ciudad en el portal, con un estimado o contrato, y esperar el email de la ciudad diciendo que el trabajo está exento. No se puede dividir un trabajo para quedar debajo del límite.", "exemptions"));
    if (job.id === "roof") notes.push(tip("exempt_roof", "The city's exemption page doesn't mention roofs. For a small roof repair, ask the city before you count on it. A new roof needs a permit.",
      "La página de exenciones de la ciudad no menciona techos. Para una reparación pequeña del techo, pregunte a la ciudad antes de contar con eso. Un techo nuevo necesita permiso."));
  }

  // Always good to know
  notes.push(city("fee", "You pay a fee when you apply, and the city says it is not refunded.", "Usted paga una tarifa al aplicar, y la ciudad dice que no se devuelve.", "requirementsPdf"));
  notes.push(city("inspections", "After the permit is issued, you or your contractor ask for each inspection on the city portal, at least 24 hours ahead. On inspection day, have the approved permit, the permit card, the approved plans and the Notice of Commencement at the job site.",
    "Después de sacar el permiso, usted o su contratista pide cada inspección en el portal de la ciudad, con 24 horas de anticipación por lo menos. El día de la inspección, tenga en la obra el permiso aprobado, la tarjeta del permiso, los planos aprobados y el Aviso de Comienzo de Obra.", "inspections"));
  notes.push(city("expires", "The permit expires 6 months after the last approved inspection.", "El permiso vence 6 meses después de la última inspección aprobada.", "requirementsPage"));
  notes.push(city("five_days", "Florida law gives the city 5 business days to tell you if your application is missing something.", "La ley de Florida le da a la ciudad 5 días hábiles para avisarle si a su solicitud le falta algo.", "stateLaw"));

  return { items, notes };
}

// Roof papers and notes that depend on who does the work and the kind of property.
function addRoofItems(items, notes, { who, prop }) {
  if (who !== "owner") {
    items.push(city("roof_contract", "Copy of the contract between the owner and the contractor", "Copia del contrato entre el dueño y el contratista", "requirementsPdf"));
  }
  if (prop === "house") {
    items.push(city("roof_r2w", "Roof-to-wall affidavit, signed and notarized (houses)", "Declaración jurada de conexión techo-pared (roof-to-wall), firmada y notarizada (casas)", "roofingPackage",
      "Florida law can require roof-to-wall straps on a new roof when the house is insured for $300,000 or more (or, with no insurance, its just value on the Property Appraiser printout is $300,000 or more), unless they'd cost over 15% of the roof job. The city's package has an owner affidavit for when they're not required and an affidavit for when they were done. Ask the city which one fits your house.",
      "La ley de Florida puede exigir conexiones techo-pared en un techo nuevo cuando la casa está asegurada por $300,000 o más (o, sin seguro, su valor (just value) en la hoja del Property Appraiser es $300,000 o más), a menos que cuesten más del 15% del trabajo del techo. El paquete de la ciudad tiene una declaración del dueño para cuando no se exigen y otra para cuando se hicieron. Pregunte a la ciudad cuál le toca a su casa."));
  }
  if (who === "owner") {
    notes.push(city("roof_owner", "As an owner-builder you supervise the roofing work on site yourself. Anyone you pay to work on it must be licensed. Hiring an unlicensed person can bring fines of $500 to $5,000.",
      "Como dueño-constructor usted supervisa el trabajo del techo en la obra. Cualquier persona a quien le pague por trabajar en él tiene que tener licencia. Contratar a alguien sin licencia puede traer multas de $500 a $5,000.", "roofingPackage"));
    notes.push(tip("roof_owner_affidavits", "The city's re-nailing and roofing affidavits are written for a roofing company's qualifier. Ask the Building Department which ones you sign as an owner-builder.",
      "Las declaraciones juradas de reclavado y de techo de la ciudad están escritas para el qualifier de una compañía de techos. Pregunte al Departamento de Construcción cuáles firma usted como dueño-constructor."));
  } else if (who === "contractor") {
    notes.push(city("roof_affidavits", "Later in the job, your roofer's qualifier signs two more papers in front of a notary: the re-nailing (sheathing) affidavit and the roofing affidavit for the work the inspector can't see.",
      "Más adelante, el qualifier de su techador firma dos papeles más ante un notario: la declaración de reclavado (sheathing affidavit) y la declaración de techo (roofing affidavit) por el trabajo que el inspector no puede ver.", "roofingPackage"));
  }
}

// Sample cases for the demo. The "check" results are made up for the demo and say so on screen.
export const DEMOS = [
  {
    id: "fence", job: "fence", answers: { who: "owner", prop: "house", cost: "lt5000" },
    title: { en: "Maria's new fence", es: "La cerca nueva de María" },
    story: { en: "Maria owns her house and wants a $3,800 chain link fence in the back yard. She'll do it herself.", es: "María es dueña de su casa y quiere una cerca de alambre de $3,800 en el patio. La va a poner ella misma." },
    files: ["application-signed.pdf", "owner-affidavit.jpg", "property-appraiser.pdf", "survey-2024.pdf", "drivers-license.jpg"],
    result: {
      ready: "not_yet",
      summary: { en: "Almost there. Get a new survey and draw a fence plan before you apply.", es: "Casi listo. Consiga un survey nuevo y haga el plano de la cerca antes de aplicar." },
      items: {
        application: ["found", { en: "Signed and notarized.", es: "Firmada y notarizada." }],
        affidavit: ["check", { en: "Signed, but the notary stamp is hard to read. Take a clearer photo.", es: "Firmada, pero el sello del notario no se lee bien. Tome una foto más clara." }],
        pa_printout: ["found", { en: "Matches the property address.", es: "Coincide con la dirección de la propiedad." }],
        owner_dl: ["found", { en: "Same address as the property.", es: "Misma dirección de la propiedad." }],
        ob_disclosure: ["missing", { en: "No owner-builder disclosure statement found.", es: "No hay declaración de dueño-constructor." }],
        survey: ["missing", { en: "The survey is dated 2024. The city wants one from the last 6 months.", es: "El survey es de 2024. La ciudad quiere uno de los últimos 6 meses." }],
        fence_plan: ["missing", { en: "No fence plan found. Show where the fence goes, its height and material.", es: "No hay plano de la cerca. Muestre dónde va, su altura y su material." }],
        fence_easement: ["check", { en: "Can't tell if the fence crosses a utility easement. Look for it on the new survey.", es: "No se sabe si la cerca pasa por una servidumbre. Búsquelo en el survey nuevo." }],
      },
    },
  },
  {
    id: "waterheater", job: "waterheater", answers: { who: "contractor", prop: "house", cost: "lt2500" },
    title: { en: "José's water heater", es: "El calentador de José" },
    story: { en: "José's water heater broke. A licensed plumber will put in a new 40-gallon electric one for $1,600.", es: "Se rompió el calentador de José. Un plomero con licencia le va a poner uno eléctrico nuevo de 40 galones por $1,600." },
    files: ["plumber-application.pdf", "owner-affidavit.pdf", "property-appraiser.pdf", "heater-spec-sheet.pdf"],
    result: {
      ready: "almost",
      summary: { en: "Looks close. Ask the city if the electric wiring needs its own permit before you apply.", es: "Está cerca. Antes de aplicar, pregunte a la ciudad si la conexión eléctrica necesita su propio permiso." },
      items: {
        application: ["found", { en: "Filled out by the plumber, signed and notarized.", es: "Llena por el plomero, firmada y notarizada." }],
        affidavit: ["found", { en: "Signed and notarized.", es: "Firmada y notarizada." }],
        pa_printout: ["found", { en: "Matches the address on the application.", es: "Coincide con la dirección de la solicitud." }],
        wh_permit: ["found", { en: "The application is for a plumbing permit.", es: "La solicitud es para un permiso de plomería." }],
        wh_plumber: ["check", { en: "Electric heater: ask the city if the wiring needs a separate electrical permit.", es: "Calentador eléctrico: pregunte si la conexión necesita un permiso eléctrico aparte." }],
        wh_specs: ["found", { en: "Spec sheet shows a 40-gallon electric heater.", es: "La hoja muestra un calentador eléctrico de 40 galones." }],
      },
    },
  },
  {
    id: "roof", job: "roof", answers: { who: "contractor", prop: "house", cost: "gte7500" },
    title: { en: "The Garcias' new roof", es: "El techo nuevo de los García" },
    story: { en: "The Garcia family is replacing their shingle roof for $18,000 with a licensed roofer.", es: "La familia García va a cambiar su techo de tejas por $18,000 con un techador con licencia." },
    files: ["hvhz-application.pdf", "roof-fee-sheet.pdf", "owners-notification.pdf", "roof-to-wall-affidavit.pdf", "noa-shingles.pdf", "noa-underlayment.pdf", "contract.pdf", "owner-affidavit.pdf", "property-appraiser.pdf"],
    result: {
      ready: "almost",
      summary: { en: "Almost ready. Fix the house number on the Owners Notification, notarize the roof-to-wall affidavit, and record the Notice of Commencement before the first inspection.", es: "Casi listo. Corrija el número de la casa en la Notificación al dueño, notarice la declaración techo-pared y registre el Aviso de Comienzo de Obra antes de la primera inspección." },
      other: [{ en: "The Owners Notification says 798 Sample Court, but the application says 789. Every paper should show the same address.", es: "La Notificación al dueño dice 798 Sample Court, pero la solicitud dice 789. Todos los papeles deben tener la misma dirección." }],
      items: {
        application: ["found", { en: "The HVHZ uniform application is filled out and notarized.", es: "La solicitud uniforme HVHZ está llena y notarizada." }],
        affidavit: ["found", { en: "Signed and notarized.", es: "Firmada y notarizada." }],
        pa_printout: ["found", { en: "Matches the address.", es: "Coincide con la dirección." }],
        noc: ["missing", { en: "Job is $18,000, so a recorded Notice of Commencement is needed.", es: "El trabajo es de $18,000, así que necesita el Aviso de Comienzo de Obra registrado." }],
        hvhz_app: ["found", { en: "Has the roof sketch and Section D for shingles.", es: "Tiene el dibujo del techo y la Sección D para tejas asfálticas." }],
        roof_fee: ["found", { en: "2,200 sq ft next to Shingles, signed.", es: "2,200 pies cuadrados al lado de Shingles, firmada." }],
        roof_noa: ["found", { en: "NOAs for shingles and underlayment. Check that they're not expired.", es: "NOA de las tejas y del underlayment. Verifique que no estén vencidas." }],
        roof_notice: ["check", { en: "All 7 items initialed and signed, but the address has a different house number.", es: "Los 7 puntos tienen iniciales y firma, pero la dirección tiene otro número de casa." }],
        roof_contract: ["found", { en: "Signed by owner and roofer.", es: "Firmado por el dueño y el techador." }],
        roof_r2w: ["check", { en: "Owner affidavit is signed, but the notary part is blank.", es: "La declaración del dueño está firmada, pero la parte del notario está en blanco." }],
        noa_lookup: ["found", { en: "NOA numbers are on the documents.", es: "Los números de NOA están en los documentos." }],
      },
    },
  },
];

// ---------------------------------------------------------------------------
// The application form. Section names and choices copy the city's paper
// Permit Application (DocumentCenter 3124). The suggested choice per job is
// ours, so the screen labels it "Our suggestion".
// ---------------------------------------------------------------------------
LINKS.applicationPdf = "https://www.hialeahfl.gov/DocumentCenter/View/3124/Permit-Application-PDF";
SOURCE_NAMES.applicationPdf = { en: "City: Permit Application (PDF)", es: "Ciudad: Solicitud de Permiso (PDF)" };

export const PERMIT_TYPES = ["Building", "Electrical", "Mechanical", "Plumbing/Gas", "Paving", "Drainage", "Sign", "Roofing"];
export const IMPROVEMENTS = ["New Construction", "Addition Attached", "Addition Detached", "Alteration Interior", "Alteration Exterior",
  "Repair/Replace", "Repair Due to Fire", "Demolition", "Driveway", "Fence", "Pool", "Shed", "Shutters", "Windows", "Doors", "Violation/Legalization"];

// measure: which size box to show. descr: a starting description of work, in English because the city's form is in English.
export const FORM_INFO = {
  roof: { permit: "Roofing", improve: "Repair/Replace", measure: "area", descr: (f) => `Re-roof: remove and replace the roof covering${f.size ? `, about ${f.size} sq ft` : ""}.` },
  windows: { permit: "Building", improve: "Windows", measure: "count", descr: (f) => `Replace ${f.size || "__"} windows/doors with approved products.` },
  shutters: { permit: "Building", improve: "Shutters", measure: "count", descr: (f) => `Install hurricane shutters on ${f.size || "__"} openings.` },
  fence: { permit: "Building", improve: "Fence", measure: "length", descr: (f) => `Install new fence${f.size ? `, about ${f.size} linear ft` : ""}.` },
  aluminum: { permit: "Building", improve: "Addition Attached", measure: "area", descr: (f) => `Install aluminum roof/awning${f.size ? `, about ${f.size} sq ft` : ""}.` },
  shed: { permit: "Building", improve: "Shed", measure: "area", descr: (f) => `Install shed${f.size ? `, about ${f.size} sq ft` : ""}.` },
  driveway: { permit: "Paving", improve: "Driveway", measure: "area", descr: (f) => `New driveway${f.size ? `, about ${f.size} sq ft` : ""}.` },
  slab: { permit: "Building", improve: "Alteration Exterior", measure: "area", descr: (f) => `Concrete slab/walkway${f.size ? `, about ${f.size} sq ft` : ""}.` },
  pool: { permit: "Building", improve: "Pool", measure: "area", descr: (f) => `New swimming pool${f.size ? `, about ${f.size} sq ft` : ""}.` },
  addition: { permit: "Building", improve: "Addition Attached", measure: "area", descr: () => "" },
  repair: { permit: "Building", improve: "Repair/Replace", measure: "area", descr: () => "Repairs: " },
  waterheater: { permit: "Plumbing/Gas", improve: "Repair/Replace", measure: null, descr: () => "Replace water heater." },
};

export const MEASURE_LABEL = {
  area: { en: "Size (square feet)", es: "Tamaño (pies cuadrados)", form: "Area" },
  length: { en: "Length (feet)", es: "Largo (pies)", form: "Length" },
  count: { en: "How many openings (windows, doors)", es: "Cuántas aberturas (ventanas, puertas)", form: null },
};

// Value → the cost answer, so the checklist follows the real number.
export function costBracket(value) {
  const v = Number(value);
  if (!Number.isFinite(v) || v <= 0) return null;
  if (v < 2500) return "lt2500";
  if (v < 5000) return "lt5000";
  if (v < 7500) return "lt7500";
  return "gte7500";
}

export function looksLikeCompany(name) {
  return /\b(L\.?L\.?C|INC|INCORPORATED|CORP|CORPORATION|COMPANY|LTD|L\.?L\.?P|L\.?P|P\.?A)\b\.?/i.test(String(name || ""));
}

export function digitsOnly(s) { return String(s || "").replace(/\D/g, ""); }

// Where each paper goes on the city portal's Attachments step
// (City: How to Submit an Online Permit, DocumentCenter 17425).
export const PORTAL_CATEGORIES = [
  { id: "pa", name: "Miami Dade Property Appraiser", label: { en: "Miami-Dade Property Appraiser printout", es: "Hoja del Property Appraiser de Miami-Dade" } },
  { id: "app", name: "Permit Application", label: { en: "Permit application and owner papers", es: "Solicitud de permiso y papeles del dueño" } },
  { id: "review", name: "Review Files", label: { en: "Plans and job papers (surveys, plans, NOAs)", es: "Planos y papeles del trabajo (surveys, planos, NOA)" } },
  { id: "sunbiz", name: "Sunbiz", label: { en: "Sunbiz printout (only if a company owns the property)", es: "Hoja de Sunbiz (solo si una compañía es dueña)" } },
];
const CATEGORY_OF = {
  pa_printout: "pa",
  application: "app", affidavit: "app", owner_dl: "app", ob_disclosure: "app", condo_letter: "app", owner_auth: "app", roof_notice: "app",
  sunbiz: "sunbiz",
};
// Papers that are not uploaded at all (tips, or things for the job site).
const NOT_UPLOADED = new Set(["noa_lookup", "wh_plumber", "add_designer", "wh_permit", "noc", "rep_sketch"]);
export function portalCategory(itemId) {
  if (NOT_UPLOADED.has(itemId)) return null;
  return CATEGORY_OF[itemId] || "review";
}

// The ZIP codes that include parts of Hialeah. Several are shared with
// Hialeah Gardens, Miami Lakes and unincorporated Miami-Dade.
const HIALEAH_ZIPS = new Set(["33002", "33010", "33011", "33012", "33013", "33014", "33015", "33016", "33017", "33018"]);

const msg = (level, en, es, src) => ({ level, text: { en, es }, ...(src ? { src } : {}) });

// Checks a filled-in application before it goes to the city.
// level: "fix" (must fix), "warn" (look at it), "info" (good to know).
export function checkPacket({ job, answers = {}, form = {}, missing = [] }) {
  const out = [];
  const req = (v) => String(v ?? "").trim().length > 0;
  const blank = [];
  if (!req(form.address)) blank.push(["job address", "dirección del trabajo"]);
  if (!req(form.zip)) blank.push(["ZIP code", "código postal"]);
  if (!req(form.ownerName)) blank.push(["owner name", "nombre del dueño"]);
  if (!req(form.ownerPhone)) blank.push(["owner phone", "teléfono del dueño"]);
  if (answers.who === "contractor") {
    if (!req(form.company)) blank.push(["contractor company", "compañía del contratista"]);
    if (!req(form.qualifier)) blank.push(["qualifier name", "nombre del qualifier"]);
    if (!req(form.license)) blank.push(["license number", "número de licencia"]);
  }
  if (!req(form.descr)) blank.push(["description of work", "descripción del trabajo"]);
  if (!(Number(form.value) > 0)) blank.push(["job value", "valor del trabajo"]);
  if (blank.length) out.push(msg("fix", `Fill in: ${blank.map((b) => b[0]).join(", ")}.`, `Llene: ${blank.map((b) => b[1]).join(", ")}.`));

  if (missing.length) out.push(msg("fix",
    `${missing.length} paper${missing.length === 1 ? " is" : "s are"} still missing. They're listed below.`,
    `${missing.length === 1 ? "Falta 1 papel" : `Faltan ${missing.length} papeles`}. Están en la lista de abajo.`));

  if (answers.who === "unsure" || !answers.who) out.push(msg("fix",
    "Decide who does the work: a licensed contractor, or you as the owner-builder. The papers are different.",
    "Decida quién hace el trabajo: un contratista con licencia, o usted como dueño-constructor. Los papeles cambian."));

  const zip = digitsOnly(form.zip).slice(0, 5);
  if (zip && !HIALEAH_ZIPS.has(zip)) out.push(msg("warn",
    `ZIP ${zip} isn't a Hialeah ZIP code. This helper is only for City of Hialeah permits.`,
    `El código ${zip} no es de Hialeah. Esta ayuda es solo para permisos de la Ciudad de Hialeah.`));
  out.push(msg("info",
    "Make sure your Property Appraiser printout says Municipality: Hialeah. Some Hialeah ZIP codes also cover Hialeah Gardens, Miami Lakes or unincorporated Miami-Dade, which have their own permit offices.",
    "Asegúrese de que la hoja del Property Appraiser diga Municipality: Hialeah. Algunos códigos postales de Hialeah también cubren Hialeah Gardens, Miami Lakes o áreas del condado, que tienen sus propias oficinas de permisos."));

  const folio = digitsOnly(form.folio);
  if (folio && folio.length !== 13) out.push(msg("warn",
    "The folio number should have 13 digits, like 00-0000-000-0000. Copy it from the Property Appraiser printout.",
    "El número de folio debe tener 13 dígitos, como 00-0000-000-0000. Cópielo de la hoja del Property Appraiser."));

  const value = Number(form.value);
  if (value >= 5000) out.push(msg("warn",
    "This job is $5,000 or more, so it needs a Notice of Commencement recorded with the county.",
    "Este trabajo es de $5,000 o más, así que necesita un Aviso de Comienzo de Obra registrado en el condado.", "requirementsPage"));

  if (job === "roof") {
    const sqft = Number(String(form.size || "").replace(/,/g, ""));
    if (!(sqft > 0)) out.push(msg("warn",
      "Add the roof's size in square feet. The roofing application and the fee sheet both ask for it.",
      "Agregue el tamaño del techo en pies cuadrados. La solicitud de techo y la hoja de tarifas lo piden.", "roofingPackage"));
    else {
      // Homes and apartments (R3, R2) pay one rate for every square foot; other buildings pay 0.10 past 10,000 sq ft.
      const tiered = answers.prop === "commercial" && sqft > 10000;
      const fee = (rate) => Math.max(180, Math.round(tiered ? 10000 * rate + (sqft - 10000) * 0.1 : sqft * rate));
      const fmt = (n) => "$" + n.toLocaleString("en-US");
      out.push(msg("info",
        `On the city's roofing fee sheet, ${sqft.toLocaleString("en-US")} sq ft comes to about ${fmt(fee(0.15))} for shingles or a flat roof, or ${fmt(fee(0.2))} for tile or metal. Other city fees may apply.`,
        `Según la hoja de tarifas de techos de la ciudad, ${sqft.toLocaleString("en-US")} pies cuadrados son unos ${fmt(fee(0.15))} para tejas asfálticas o techo plano, o ${fmt(fee(0.2))} para tejas de barro o metal. Puede haber otras tarifas de la ciudad.`, "roofingPackage"));
    }
  }

  if (answers.who === "owner") out.push(msg("info",
    "As an owner-builder you must live at the property, and your Florida driver license must show this address.",
    "Como dueño-constructor usted tiene que vivir en la propiedad, y su licencia de manejar de Florida debe tener esta dirección.", "requirementsPage"));

  if (looksLikeCompany(form.ownerName)) out.push(msg("info",
    "A company owns this property, so add its Sunbiz printout showing the officers.",
    "Una compañía es dueña de esta propiedad, así que agregue su hoja de Sunbiz con los oficiales.", "howToSubmitPdf"));

  out.push(msg("info",
    answers.who === "contractor"
      ? "The owner and the contractor's qualifier each sign the application in front of a notary."
      : "Sign the application in front of a notary.",
    answers.who === "contractor"
      ? "El dueño y el qualifier del contratista firman la solicitud, cada uno ante un notario."
      : "Firme la solicitud ante un notario.", "applicationPdf"));

  const smallJob = value > 0 && value < 7500;
  const neverExempt = ["waterheater", "pool", "addition", "repair"].includes(job);
  if (answers.prop === "house" && smallJob && !neverExempt) out.push(msg("info",
    "Under $7,500 on a house, minor non-structural work may not need a permit. You'd have to ask the city in writing first.",
    "Por menos de $7,500 en una casa, un trabajo menor no estructural puede no necesitar permiso. Primero tendría que pedirlo por escrito a la ciudad.", "exemptions"));

  const level = out.some((m) => m.level === "fix") ? "not_yet" : out.some((m) => m.level === "warn") ? "almost" : "ready";
  return { level, messages: out };
}

// Sample application details for the demo. Clearly made up: 555-01xx phone
// numbers, example.com emails and a 00-0000 folio.
export const DEMO_FORMS = {
  fence: { address: "123 Sample Street", unit: "", zip: "33010", folio: "00-0000-000-0001", ownerName: "Maria Example", ownerPhone: "305-555-0101", ownerEmail: "maria@example.com", sameAddr: true, size: "120", value: "3800", use: "Single-family home", units: "1" },
  waterheater: { address: "456 Sample Avenue", unit: "", zip: "33012", folio: "00-0000-000-0002", ownerName: "Jose Example", ownerPhone: "305-555-0102", ownerEmail: "jose@example.com", sameAddr: true, company: "Sample Plumbing LLC", qualifier: "Ana Example", license: "CFC0000000", cPhone: "305-555-0110", cEmail: "office@example.com", value: "1600", use: "Single-family home", units: "1" },
  roof: { address: "789 Sample Court", unit: "", zip: "33013", folio: "00-0000-000-0003", ownerName: "Luis Garcia Example", ownerPhone: "305-555-0103", ownerEmail: "garcia@example.com", sameAddr: true, company: "Sample Roofing Inc", qualifier: "Pedro Example", license: "CCC0000000", cPhone: "305-555-0120", cEmail: "roofing@example.com", size: "2200", value: "18000", use: "Single-family home", units: "1" },
};

/**
 * Curated German→English term dictionary for query-translation.ts.
 *
 * Why this exists: OpenAlex, Crossref, Europe PMC, and NCBI/PubMed index
 * overwhelmingly English-language content. A German question sent to them
 * as-is returns almost nothing — "Schlaf" never matches "sleep". This isn't
 * a full machine translator; it's a flat, single-token lookup covering the
 * vocabulary that actually shows up in TEKMESIS's 12 topic categories (both
 * their own DE/EN copy in content/topics.ts and generally adjacent
 * scientific/everyday terms), so the search query sent to the 4 sources has
 * a fighting chance of matching real English abstracts and titles.
 *
 * Deliberately not exhaustive and not grammatically precise (English verb
 * forms are normalized to a base form, e.g. "verbessert"/"verbessern" both
 * → "improve") — the source APIs do their own stemming/relevance ranking on
 * their side; what matters here is getting the right content words present,
 * not correct conjugation. Unmatched tokens pass through unchanged in
 * query-translation.ts rather than being dropped, so a coverage gap never
 * makes the query worse than before this dictionary existed.
 *
 * Keys are lowercase, singular/base forms match query-translation.ts's
 * tokenizer output. Grouped by the topic that motivated each entry, but
 * general enough to be reused across topics and free-typed questions.
 */
export const DE_EN_DICTIONARY: Record<string, string> = {
  // General question/science vocabulary (cuts across all topics)
  massnahmen: "measures",
  massnahme: "measure",
  senken: "reduce",
  senkt: "reduces",
  risiko: "risk",
  risiken: "risks",
  häufiger: "common",
  häufige: "common",
  wirkung: "effect",
  wirkungen: "effects",
  wirksam: "effective",
  wirksamkeit: "effectiveness",
  // Live bug found 2026-12-18: "erfolgreich" ("successful") was missing
  // from this dictionary while its near-synonym "wirksam" above was
  // already covered. An untranslated German adjective becomes its own
  // concept in relevance.ts's concept-level AND check (meetsRelevanceThreshold)
  // and can then never match English-language record text, so a question
  // like "Welche Lernmethode ist erfolgreich?" failed as "not enough
  // evidence" while a differently-worded but synonymous question
  // ("...verbessert den Lernerfolg?") succeeded — a real, user-visible
  // inconsistency. "effektiv", "nützlich", "geeignet", and "vorteilhaft"
  // are the same class of generic evaluative adjective and are added
  // alongside it for the same reason.
  erfolgreich: "successful",
  effektiv: "effective",
  nützlich: "useful",
  geeignet: "suitable",
  vorteilhaft: "beneficial",
  wirkt: "affects",
  wirken: "affect",
  auswirkt: "affects",
  auswirken: "affect",
  auswirkung: "effect",
  auswirkungen: "effects",
  einfluss: "influence",
  beeinflusst: "affects",
  beeinflussen: "affect",
  beeinflussende: "influencing",
  effekt: "effect",
  effekte: "effects",
  nutzen: "benefit",
  vorteile: "benefits",
  vorteil: "benefit",
  nachteile: "drawbacks",
  studien: "studies",
  studie: "study",
  forschung: "research",
  forschungslage: "evidence base",
  studienlage: "evidence base",
  nachweislich: "demonstrably",
  belegt: "supported",
  wissenschaftlich: "scientific",
  faktoren: "factors",
  faktor: "factor",
  rolle: "role",
  spielt: "plays",
  regelmässige: "regular",
  regelmässig: "regular",
  regelmässigen: "regular",
  regelmässiger: "regular",
  regelmässiges: "regular",
  langfristige: "long-term",
  langfristig: "long-term",
  kurzfristig: "short-term",
  gesunde: "healthy",
  gesund: "healthy",
  gesundheit: "health",
  erwachsene: "adults",
  erwachsenen: "adults",
  kinder: "children",
  // Live-verifiziert 2026-12-19 (docs/LAUNCH_V2_READINESS.md): fehlende
  // Einträge für "Frauen"/"postmenopausalen"/"Insulinsensitivität" liessen
  // diese Wörter unübersetzt im Suchbegriff stehen — bei NCBI (strikte
  // UND-Verknüpfung aller Wörter, siehe ncbi.ts) genügt schon ein einziges
  // unübersetztes Wort, um 0 Treffer für ein gut erforschtes Thema
  // (Intervallfasten bei postmenopausalen Frauen) zu erzeugen.
  frauen: "women",
  frau: "woman",
  männer: "men",
  mann: "man",
  postmenopausalen: "postmenopausal",
  postmenopausaler: "postmenopausal",
  postmenopausale: "postmenopausal",
  insulinsensitivität: "insulin sensitivity",
  allgemeine: "general",
  allgemeinen: "general",
  allgemeines: "general",
  individuelle: "individual",
  besser: "better",
  beste: "best",
  besten: "best",
  stärksten: "strongest",
  stärkste: "strongest",
  effizientesten: "most efficient",
  effizienter: "more efficient",
  methode: "method",
  methoden: "methods",
  ansatz: "approach",
  ansätze: "approaches",
  interventionen: "interventions",
  intervention: "intervention",
  massnahmenpaket: "intervention",
  vergleich: "comparison",
  unterschied: "difference",
  unterstützt: "supports",
  unterstützen: "support",
  fördert: "promotes",
  fördern: "promote",
  verbessert: "improves",
  verbessern: "improve",
  verbesserung: "improvement",
  reduziert: "reduces",
  reduzieren: "reduce",
  erhöht: "increases",
  erhöhen: "increase",
  alltag: "everyday life",
  alltäglichen: "everyday",
  alltägliche: "everyday",

  // Gesundheit & Prävention / Health & Prevention
  // Found 2026-12-19 (concept sweep): "typ" in "Typ-2-Diabetes" left
  // untranslated — the German word, never matching the English "type"
  // real papers use.
  typ: "type",
  prävention: "prevention",
  präventionsmassnahmen: "prevention measures",
  präventive: "preventive",
  rückenschmerzen: "back pain",
  erkrankungsrisiko: "disease risk",
  immunsystem: "immune system",
  bewegung: "exercise",
  diagnose: "diagnosis",
  behandlung: "treatment",
  // Confirmed missing live (2026-07-28, OPEN_RISKS.md #2) — "herz" and
  // "kreislauf" are core German health vocabulary that had no entry at all.
  herz: "heart",
  // Hyphens are stripped before tokenizing (query-translation.ts's
  // tokenize()), so "Herz-Kreislauf-System" becomes 3 separate tokens —
  // "herz"/"kreislauf"/"system" above already cover that case. This entry
  // is only reached for the one-word compound spelling some users type.
  herzkreislaufsystem: "cardiovascular system",
  kreislauf: "circulation",
  kreislaufsystem: "circulatory system",
  herzgesundheit: "heart health",
  herzerkrankung: "heart disease",
  herzerkrankungen: "heart disease",
  // Live-verifiziert 2026-12-19 (docs/LAUNCH_V2_READINESS.md): die PubMed-Suche
  // lieferte für "Senkt Omega-3 das Risiko für Herzinfarkt?" 0 Treffer, obwohl
  // das Thema extrem gut erforscht ist — "infarkt" allein ist kein
  // Dictionary-Eintrag, also scheitert auch der Kompositum-Split von
  // "herzinfarkt" ("herz"+"infarkt"), und das deutsche Wort blieb unübersetzt
  // im an die 4 Quellen gesendeten Suchbegriff stehen.
  herzinfarkt: "heart attack",
  myokardinfarkt: "myocardial infarction",
  blutdruck: "blood pressure",
  bluthochdruck: "high blood pressure",
  cholesterin: "cholesterol",
  puls: "pulse",
  herzfrequenz: "heart rate",
  ausdauersport: "endurance sport",
  ausdauertraining: "endurance training",
  // Found 2026-12-19 (follow-up sweep, Erwin: "Ich strebe das Optimum an"):
  // "krebs"/"darm" are core German health vocabulary with no entry at all,
  // so "Erhöht rotes Fleisch das Darmkrebsrisiko?" — one of the
  // best-studied topics in nutrition epidemiology (IARC classified red
  // meat as a Group 2A carcinogen in 2015) — sent the fully untranslated
  // German compound "darmkrebsrisiko" to all 4 sources. "darmkrebs" is
  // added directly (not just via darm+krebs compound-split) so the
  // existing splitCompound() can still resolve "darmkrebsrisiko" through
  // it ("darmkrebs" + "risiko", both now known).
  krebs: "cancer",
  darm: "intestine",
  darmkrebs: "colon cancer",
  // Same sweep: "infarkt" alone (not just inside "herzinfarkt", already
  // covered above) is its own standalone token in "...nach einem Infarkt?".
  infarkt: "heart attack",
  herzfunktion: "cardiac function",
  chronische: "chronic",
  schmerzen: "pain",
  ungesund: "unhealthy",
  autismus: "autism",
  impfung: "vaccine",
  impfungen: "vaccines",

  // Ernährung & Supplements / Nutrition & Supplements
  ernährung: "nutrition",
  ernährungsweise: "diet",
  ernährungsweisen: "diets",
  ernährungsumstellungen: "dietary changes",
  omega3: "omega-3",
  // Found 2026-12-19 (concept sweep across the 50-question benchmark set):
  // "Senkt Zucker-Reduktion das Risiko für Typ-2-Diabetes?" left "zucker"
  // and "reduktion" (hyphen-split, dictionary-reachable individually)
  // untranslated — German words that would never match the English
  // "sugar"/"reduction" real papers actually use.
  zucker: "sugar",
  reduktion: "reduction",
  kreatin: "creatine",
  // Found 2026-12-23 (Final-Launch-Audit Testblock 1, live retrieval
  // sweep): "Creatin" — the anglicized spelling some German speakers use
  // instead of "Kreatin" — was missing here, which collapsed the real
  // included-result count for an otherwise identical question from 28 to
  // 1 (confirmed live against the real source APIs). Same underlying bug
  // class as the "zucker"/"reduktion" find above, just for a brand/product
  // spelling variant rather than a compound-word split.
  creatin: "creatine",
  geistige: "mental",
  körperliche: "physical",
  leistung: "performance",
  leistungsfähigkeit: "performance",
  intervallfasten: "intermittent fasting",
  probiotika: "probiotics",
  sinnvoll: "useful",
  proteinzufuhr: "protein intake",
  protein: "protein",
  muskelerhalt: "muscle preservation",
  alter: "age",
  supplement: "supplement",
  supplements: "supplements",
  nahrungsergänzung: "supplements",
  dosierung: "dosage",
  dosierungen: "dosages",
  vitamin: "vitamin",
  // Found 2026-12-19 (follow-up sweep): "kaffee"/"fleisch" are extremely
  // common question words with no entry — "Verbessert Kaffee die
  // kognitive Leistung am Morgen?" and "Erhöht rotes Fleisch das
  // Darmkrebsrisiko?" both sent the German word straight through.
  kaffee: "coffee",
  fleisch: "meat",
  rot: "red",
  rotes: "red",
  fett: "fat",
  gesättigtes: "saturated",
  alkohol: "alcohol",
  lebenserwartung: "life expectancy",
  magnesium: "magnesium",

  // Schlaf & Regeneration / Sleep & Regeneration
  schlaf: "sleep",
  schlafqualität: "sleep quality",
  schlafstörungen: "sleep disorders",
  schlafrhythmus: "sleep schedule",
  melatonin: "melatonin",
  bildschirmnutzung: "screen use",
  koffeinkonsum: "caffeine consumption",
  koffein: "caffeine",
  nachmittag: "afternoon",
  erholung: "recovery",
  regeneration: "recovery",

  // Fitness & Leistungsfähigkeit / Fitness & Physical Performance
  trainingsmethode: "training method",
  training: "training",
  muskelaufbau: "muscle growth",
  ausdauer: "endurance",
  kälteexposition: "cold exposure",
  trainingsfrequenz: "training frequency",
  kraftzuwachs: "strength gain",
  dehnen: "stretching",
  dehnung: "stretching",
  verletzungsprävention: "injury prevention",
  verletzung: "injury",
  verletzungen: "injuries",
  rehabilitation: "rehabilitation",

  // Lernen & Bildung / Learning & Education
  lernmethode: "learning method",
  lernerfolg: "learning outcome",
  lernen: "learning",
  bildung: "education",
  gedächtnis: "memory",
  wiederlesen: "rereading",
  handschriftliches: "handwritten",
  notieren: "note-taking",
  behalten: "retention",
  interleaving: "interleaving",

  // Arbeit, Produktivität & Organisation / Work, Productivity & Organization
  homeoffice: "remote work",
  produktivität: "productivity",
  meetingformate: "meeting formats",
  meeting: "meeting",
  fokuszeiten: "focus blocks",
  arbeitsleistung: "work performance",
  arbeitszeitmodelle: "work-time models",
  wohlbefinden: "well-being",
  unterbrechungen: "interruptions",
  unterbrechung: "interruption",
  konzentrierte: "focused",
  konzentration: "concentration",
  arbeit: "work",
  organisation: "organization",
  arbeitsplatz: "workplace",
  zusatzleistungen: "employee benefits",
  zusatzleistung: "employee benefit",
  mitarbeiterzufriedenheit: "job satisfaction",
  vergütung: "compensation",
  gehalt: "salary",
  lohn: "wage",

  // Psychologie, Wohlbefinden & Gewohnheiten / Psychology, Well-being & Habits
  // Found 2026-12-19 (follow-up sweep): "psychische" ("psychological" in
  // the clinical/mental-health sense) had no entry — "psychische
  // Gesundheit" is one of the most common health-research phrases and
  // was sent to the 4 sources untranslated. Mapped to "mental" (not
  // "psychological") to match "mental health"'s standard English
  // collocation, consistent with "geistige" above already using "mental".
  psychische: "mental",
  gewohnheiten: "habits",
  gewohnheit: "habit",
  stressregulation: "stress regulation",
  alltagsstress: "everyday stress",
  stress: "stress",
  dankbarkeit: "gratitude",
  // Live bug found 2026-07-29 (OPEN_RISKS.md): German elliptical shared-
  // suffix compounds ("Dankbarkeits- oder Achtsamkeitsübungen" — the first
  // word drops its own "-übungen" since the second word supplies it) leave
  // the truncated stem as a token this dictionary's exact-match lookup
  // never covers. The full compound is covered too, for whichever form a
  // user actually types.
  dankbarkeits: "gratitude",
  dankbarkeitsübungen: "gratitude exercises",
  achtsamkeit: "mindfulness",
  achtsamkeitsübungen: "mindfulness exercises",
  übungen: "practices",
  begünstigen: "favor",
  durchhalten: "sticking with",
  soziale: "social",
  sozialen: "social",
  kontakte: "contacts",

  // Beziehungen & Kommunikation / Relationships & Communication
  kommunikationsmethoden: "communication methods",
  kommunikation: "communication",
  konfliktlösung: "conflict resolution",
  beziehungszufriedenheit: "relationship satisfaction",
  beziehungsqualität: "relationship quality",
  beziehungen: "relationships",
  beziehung: "relationship",
  zuhören: "listening",
  aktives: "active",
  gemeinsame: "shared",
  zeit: "time",
  wertschätzung: "appreciation",
  zufriedenheit: "satisfaction",

  // Kinder, Erziehung & Entwicklung / Children, Parenting & Development
  erziehungsansätze: "parenting approaches",
  erziehung: "parenting",
  selbstregulation: "self-regulation",
  bildschirmzeit: "screen time",
  entwicklungsbereiche: "areas of development",
  lernumgebung: "learning environment",
  routine: "routine",
  entwicklung: "development",
  kindliche: "child",
  vorlesen: "reading aloud",
  sprachentwicklung: "language development",

  // Konsum & Kaufentscheidungen / Consumer & Purchasing Decisions
  produktmerkmale: "product features",
  haltbarkeit: "durability",
  preisanker: "price anchors",
  kaufverhalten: "buying behavior",
  labels: "labels",
  haushaltsmassnahmen: "household measures",
  sparen: "save",
  energie: "energy",
  bewertungen: "reviews",
  nutzer: "users",
  konsum: "consumption",
  kaufentscheidungen: "purchasing decisions",

  // Umwelt, Nachhaltigkeit & Alltag / Environment, Sustainability & Everyday Life
  umwelt: "environment",
  nachhaltigkeit: "sustainability",
  alltagsmassnahmen: "everyday measures",
  energieverbrauch: "energy consumption",
  verpackungsalternativen: "packaging alternatives",
  verpackung: "packaging",
  mobilitätsformen: "mobility choices",
  mobilität: "mobility",
  ökologischen: "ecological",
  ökologische: "ecological",
  recycling: "recycling",
  konsumreduktion: "reducing consumption",
  // Confirmed missing live (2026-08-05): none of these had an entry, so a
  // climate-change question like "Welche Faktoren treiben den Klimawandel
  // an?" sent every content word except "faktoren" untranslated into the
  // (English-only) source APIs — the query effectively became just
  // "factors", which is generic enough to match unrelated papers.
  klimawandel: "climate change",
  klima: "climate",
  klimaschutz: "climate protection",
  klimaneutral: "climate neutral",
  klimaneutralität: "climate neutrality",
  erderwärmung: "global warming",
  erwärmung: "warming",
  treibhausgase: "greenhouse gases",
  treibhausgas: "greenhouse gas",
  treibhauseffekt: "greenhouse effect",
  emissionen: "emissions",
  emission: "emission",
  fussabdruck: "footprint",
  kohlenstoff: "carbon",
  kohlendioxid: "carbon dioxide",
  treiben: "drive",
  treibt: "drives",
  antreiben: "drive",
  treiber: "drivers",
  // Content gap closed 2026-12-23 (Test-Sprint, first non-health post):
  // "Ist ein Elektroauto umweltfreundlicher als ein benzinbetriebenes
  // Auto?" sent almost entirely untranslated German nouns to the 4
  // (English-only) sources — same failure mode as the "Klimawandel" gap
  // above, just for everyday mobility vocabulary instead of climate terms.
  elektroauto: "electric car",
  elektroautos: "electric cars",
  elektrofahrzeug: "electric vehicle",
  elektrofahrzeuge: "electric vehicles",
  benziner: "gasoline car",
  benzin: "gasoline",
  benzinbetrieben: "gasoline-powered",
  benzinbetriebenes: "gasoline-powered",
  benzinbetriebener: "gasoline-powered",
  diesel: "diesel",
  verbrennungsmotor: "combustion engine",
  fahrzeug: "vehicle",
  fahrzeuge: "vehicles",
  auto: "car",
  autos: "cars",
  umweltfreundlich: "environmentally friendly",
  umweltfreundlicher: "more environmentally friendly",
  lebenszyklus: "life cycle",
  batterie: "battery",
  batterien: "batteries",

  // Technologie & Digital Life / Technology & Digital Life
  medien: "media",
  digitale: "digital",
  digitales: "digital",
  digitalen: "digital",
  ki: "AI",
  lernverhalten: "learning behavior",
  passwort: "password",
  sicherheitsgewohnheiten: "security habits",
  benachrichtigungen: "notifications",
  smartphone: "smartphone",
  technologie: "technology",

  // Content gaps closed 2026-12-23 (own taxonomy-untranslated-terms-sweep.test.ts,
  // first run after the Elektroauto fix): these are the project's OWN
  // example questions / evidence-check questions, not free-typed user
  // input — so unlike the benchmark sweep's BASELINE exceptions, every one
  // of these was worth a real, permanent entry rather than an accepted gap.
  akupunktur: "acupuncture",
  johanniskraut: "St. John's wort",
  depression: "depression",
  depressionen: "depression",
  symptom: "symptom",
  symptome: "symptoms",
  reizdarmsyndrom: "irritable bowel syndrome",
  reizdarmsyndroms: "irritable bowel syndrome",
  chronisch: "chronic",
  chronischen: "chronic",
  schmerz: "pain",
  // "gut belegt" ("well supported") — "belegt" alone already translates
  // to "supported"; without "gut" too, the concept-grouping in
  // query-translation.ts's buildSearchQueryConcepts would otherwise treat
  // "gut" as its own untranslated concept instead of joining "supported".
  gut: "well",
  verschieden: "different",
  verschiedene: "different",
  verschiedenen: "different",
  gruppe: "group",
  gruppen: "groups",
  aufbau: "building",
  einsatz: "use",
  // "schneiden ... ab" (separable verb "abschneiden", "to perform/score") —
  // the detached prefix "ab" itself carries no search-relevant meaning on
  // its own and is stopworded instead (query-translation.ts's STOPWORDS_DE,
  // same class as "ab sofort"/"Montag ab" — see that file for the "ab" entry).
  schneiden: "perform",
  zeigen: "show",
  // Test-Sprint, zweite Nicht-Gesundheits-Domain (23.12.2026): proaktiv vor
  // dem Entwurf geprüft (findUntranslatedTerms), statt erst live zu finden.
  produktiv: "productive",
  produktiver: "more productive",
  büro: "office",
  büroarbeit: "office work",
  gesunden: "healthy",
  gesundes: "healthy",
  grössten: "largest",
  messbaren: "measurable",
  leichte: "mild",
  funktioniert: "works",
  stammzellentherapie: "stem cell therapy",
  bestimmte: "specific",
  ziele: "goals",
  grapefruitsaft: "grapefruit juice",
  diät: "diet",
  abnehmen: "lose weight",
  beitragen: "contribute",
  // "kognitive" is close to but NOT identical to its English cognate
  // ("cognitive") — one letter off is enough that it would not match real
  // English abstracts/titles untranslated, unlike a true same-spelling
  // loanword (e.g. "Smartphone"). Real gap, not a baseline case.
  kognitive: "cognitive",
  kognitiven: "cognitive",
  verhaltenstherapie: "behavioral therapy",
  schlaflosigkeit: "insomnia",
  schichtarbeit: "shift work",
  schlafmangel: "sleep deprivation",
  stressresilienz: "stress resilience",
  berufstätigen: "employed people",
  neuer: "new",
  tatsächlich: "actually",
  anderer: "other",
  wirklich: "really",
  // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche):
  // real gaps found while live-validating new canonical_questions
  // candidates per domain via mcp__Vercel__web_fetch_vercel_url against
  // production /search.
  pflanzlich: "plant-based",
  pflanzliche: "plant-based",
  samenöle: "seed oils",
  entzündungsfördernd: "pro-inflammatory",
  bessere: "better",
  gehirnreinigung: "brain clearance",
  demenzrisiko: "dementia risk",
  locker: "easy",
  lockeres: "easy",
  wirksamer: "more effective",
  hochintensiv: "high-intensity",
  hochintensives: "high-intensity",
  intervalltraining: "interval training",
  mehrtägig: "several-day",
  mehrtägiger: "several-day",
  verzicht: "abstinence",
  paar: "couple",
  paare: "couples",
  kennenlernen: "meet",
  kennengelernt: "met",
  gering: "low",
  geringe: "low",
  geringere: "lower",
  beeinträchtigen: "impair",
  beeinträchtigt: "impairs",
  elterlich: "parental",
  elterliche: "parental",
  kleinkind: "toddler",
  kleinkindern: "toddlers",
  öko: "eco",
  produkt: "product",
  produkten: "products",
  begleiter: "companion",
  positiv: "positive",
  negativ: "negative",
  // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche
  // Batch 2 — Erwin's 60-question submission, merged per-domain picks).
  sitzen: "sitting",
  sterberisiko: "mortality risk",
  trotz: "despite",
  abendlich: "evening",
  abendlichem: "evening",
  sport: "exercise",
  hochverarbeitet: "ultra-processed",
  hochverarbeitete: "ultra-processed",
  lebensmittel: "food",
  übergewicht: "overweight",
  stoffwechselerkrankung: "metabolic disease",
  stoffwechselerkrankungen: "metabolic diseases",
  kurz: "short",
  kurze: "short",
  intensiv: "intense",
  intensive: "intense",
  bewegungseinheit: "exercise bout",
  bewegungseinheiten: "exercise bouts",
  genauso: "equally",
  tatsächliche: "actual",
  kaufentscheidung: "purchase decision",
  supermarkt: "supermarket",
  verstärken: "amplify",
  algorithmisch: "algorithmic",
  algorithmische: "algorithmic",
  politisch: "political",
  politische: "political",
  polarisierung: "polarization",
  verschlechtert: "worsens",
  gespräch: "conversation",
  nachholen: "catch up on",
  wochenende: "weekend",
  woche: "week",
  vier: "four",
  tage: "days",
  vollem: "full",
  lohnausgleich: "pay compensation",
  einsamkeit: "loneliness",
  riskant: "risky",
  rauchen: "smoking",
  verändert: "changes",
  viel: "much",
  regelmässigem: "regular",
  abend: "evening",
  gegenüber: "compared to",
};

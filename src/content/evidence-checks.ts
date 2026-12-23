import type { Locale } from "@/lib/i18n/config";
import type { EvidenceVerdict } from "@/lib/reports/evidence-verdict";

export type { Locale } from "@/lib/i18n/config";

export interface EvidenceCheckSource {
  authors: string;
  year: number | null;
  title: string;
  venue: string | null;
  sourceUrl: string | null;
}

export interface EvidenceCheckCopy {
  /** The exact claim/question being checked — the page's H1. */
  question: string;
  /** 2-4 sentences, plain language — never a verdict word stronger than what `verdict` itself states. */
  shortAnswer: string;
  /** The single most important caveat a reader needs before acting on this (small sample, short follow-up, indirect outcome, etc.) — never omitted, per the evidence-integrity rule against presenting a limited result as settled. */
  keyLimitation: string;
}

export interface EvidenceCheck {
  slug: string;
  /** Reuses the Report V2.0 fixed vocabulary (LAUNCH_V2_PLAN.md PKG-3, src/lib/reports/evidence-verdict.ts) — the same 5 values, same rule that "not_convincing" is never phrased as "disproven". */
  verdict: EvidenceVerdict;
  sources: EvidenceCheckSource[];
  /** ISO date — when the underlying search was last run, not when this file was edited. */
  lastUpdated: string;
  de: EvidenceCheckCopy;
  en: EvidenceCheckCopy;
  fr: EvidenceCheckCopy;
}

/**
 * First real entry added 2026-12-19 (LAUNCH_V2_PLAN.md PKG-12). Built from
 * a real, live run of the actual search pipeline against the real source
 * APIs (OpenAlex, Crossref, Europe PMC, NCBI, CORE) on this date — not a
 * reused, undated claim, and not AI-synthesized (no Anthropic key
 * available in this sandbox): shortAnswer/keyLimitation are hand-written,
 * conservatively, directly from the 3 cited sources' own abstracts, never
 * stating a number or finding those abstracts don't themselves state. The
 * same live run surfaced and fixed two real bugs first (see
 * docs/LAUNCH_V2_READINESS.md, 2026-12-19 entries): the
 * `RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED` screening filter (farmed-
 * fish/poultry "creatine" + "muscle growth" studies were otherwise
 * contaminating the candidate pool) had to exist and be live-verified
 * before this entry could be built honestly. `verdict: "partially_supported"`
 * is the correct ceiling per evidence-verdict.ts's own rule
 * (fallbackVerdictFromConfidence): without an independent claim-
 * verification pass (CLAIM_VERIFICATION_ENABLED is off), nothing here can
 * be labeled "mostly_supported", regardless of how consistent the
 * underlying studies look.
 */
export const evidenceChecks: EvidenceCheck[] = [
  {
    slug: "kreatin-muskelaufbau",
    verdict: "partially_supported",
    lastUpdated: "2026-12-19",
    sources: [
      {
        authors: "Shih-Hao Wu, Kuan-Lin Chen, Chin Hsu, Hang-Cheng Chen, Jianyu Chen, Sheng-Yan Yu, Yi-Jie Shiu",
        year: 2022,
        title: "Creatine Supplementation for Muscle Growth: A Scoping Review of Randomized Clinical Trials from 2012 to 2021",
        venue: "Nutrients",
        sourceUrl: "https://doi.org/10.3390/nu14061255",
      },
      {
        authors: "Huang H, Zhang H, Fan M, Wang L, Li Y",
        year: 2027,
        title: "Exercise combined with creatine supplementation for skeletal muscle hypertrophy: mechanistic basis, nutritional context, and applications",
        venue: "Critical Reviews in Food Science and Nutrition",
        sourceUrl: "https://doi.org/10.1080/10408398.2026.2742761",
      },
      {
        authors:
          "D. G. Burke, Darren Glenn Candow, Philip David Chilibeck, Lauren MacNeil, Brian D. Roy, Mark Andrew Tarnopolsky, Tim N. Ziegenfuss",
        year: 2008,
        title: "Effect of Creatine Supplementation and Resistance-Exercise Training on Muscle Insulin-Like Growth Factor in Young Adults",
        venue: "International Journal of Sport Nutrition and Exercise Metabolism",
        sourceUrl: "https://doi.org/10.1123/ijsnem.18.4.389",
      },
    ],
    de: {
      question: "Hilft Kreatin beim Muskelaufbau?",
      shortAnswer:
        "Mehrere kontrollierte Studien und eine systematische Übersichtsarbeit zeigen, dass Kreatin in Kombination mit Krafttraining den Muskelaufbau bei gesunden, trainierenden Erwachsenen unterstützen kann – unter anderem über eine Zunahme muskelbezogener Wachstumsfaktoren. Die Wirkung fällt jedoch nicht bei allen Personen gleich aus. Die hier zitierten Quellen stammen aus Studien an trainierenden Erwachsenen; für andere Bevölkerungsgruppen trifft dieser Eintrag keine eigene Aussage.",
      keyLimitation:
        "Das Ausmass der Wirkung unterscheidet sich zwischen Personen und hängt unter anderem vom Trainingsreiz ab – nicht jede Person profitiert im gleichen Mass. Mehrere der eingeschlossenen Studien sind älter oder messen primär biochemische Marker statt direkt gemessenen Muskelzuwachs. " +
        // Added 2026-12-23 (Final-Launch-Audit, L-03): Zahlen direkt gegen
        // das PubMed-Abstract verifiziert (PMID 18708688), nicht aus einer
        // externen Zusammenfassung übernommen.
        "Konkret: Die Studie von Burke et al. (2008) misst intramuskuläres IGF-I (einen biochemischen Wachstumsfaktor-Marker, nicht direkt gemessenen Muskelzuwachs) und findet dort keinen statistisch signifikanten Unterschied zwischen Kreatin- und Placebogruppe (p=.06; übliche Signifikanzschwelle ist p<.05).",
    },
    en: {
      question: "Does creatine help with muscle growth?",
      shortAnswer:
        "Several controlled studies and a systematic review show that creatine, combined with resistance training, can support muscle growth in healthy, training adults — partly through increases in muscle-related growth factors. The effect is not the same for everyone, though. The sources cited here come from studies on training adults; this entry makes no claim for other population groups.",
      keyLimitation:
        "The size of the effect differs between individuals and depends, among other things, on the training stimulus — not everyone benefits to the same degree. Several of the included studies are older or primarily measure biochemical markers rather than directly measured muscle growth. " +
        "Specifically: Burke et al. (2008) measured intramuscular IGF-I (a biochemical growth-factor marker, not directly measured muscle growth) and found no statistically significant difference between the creatine and placebo groups (p=.06; the conventional significance threshold is p<.05).",
    },
    fr: {
      question: "La créatine aide-t-elle à la prise de masse musculaire ?",
      shortAnswer:
        "Plusieurs études contrôlées et une revue systématique montrent que la créatine, associée à un entraînement en résistance, peut favoriser la prise de masse musculaire chez des adultes en bonne santé qui s'entraînent — notamment via une augmentation de facteurs de croissance liés au muscle. L'effet n'est toutefois pas le même pour tout le monde. Les sources citées ici proviennent d'études menées chez des adultes qui s'entraînent ; cet article ne fait aucune affirmation pour d'autres groupes de population.",
      keyLimitation:
        "L'ampleur de l'effet varie d'une personne à l'autre et dépend notamment du stimulus d'entraînement — tout le monde n'en profite pas dans la même mesure. Plusieurs des études incluses sont plus anciennes ou mesurent surtout des marqueurs biochimiques plutôt que la croissance musculaire mesurée directement. " +
        "Concrètement : l'étude de Burke et al. (2008) mesure l'IGF-I intramusculaire (un marqueur biochimique de facteur de croissance, et non une prise de masse musculaire mesurée directement) et ne trouve pas de différence statistiquement significative entre le groupe créatine et le groupe placebo (p=,06 ; le seuil de signification conventionnel est p<,05).",
    },
  },
  /**
   * 5 more entries added 2026-12-19, same discipline as the first: live,
   * current pipeline runs (not reused claims), hand-curated real sources
   * with real DOIs, shortAnswer/keyLimitation grounded only in what those
   * sources' own abstracts state. Two were dropped from the original
   * candidate list after a live check found them unusable without
   * inventing content: "Lindert Probiotika Symptome des
   * Reizdarmsyndroms?" was unusable until a real, separate bug was found
   * and fixed live (the "lindert" stopword gap — see relevance.ts); a
   * first pass at "Verbessert Kaffee die kognitive Leistung am Morgen?"
   * and "Wirkt Melatonin gegen Jetlag?" returned too few or too
   * off-topic/unabstracted results to build an honest entry from, so they
   * were replaced with better-evidenced substitutes instead of being
   * forced.
   */
  {
    slug: "omega3-herzinfarkt",
    verdict: "contradictory",
    lastUpdated: "2026-12-19",
    sources: [
      {
        authors: "Seung-Kwon Myung",
        year: 2012,
        title:
          "Efficacy of Omega-3 Fatty Acid Supplements (Eicosapentaenoic Acid and Docosahexaenoic Acid) in the Secondary Prevention of Cardiovascular Disease: A Meta-analysis of Randomized, Double-blind, Placebo-Controlled Trials",
        venue: "Archives of Internal Medicine",
        sourceUrl: "https://doi.org/10.1001/archinternmed.2012.262",
      },
      {
        authors:
          "Safi Ullah Khan, Ahmad Naeem Lone, Muhammad Shahzeb Khan, Salim S. Virani, Roger Scott Blumenthal, Khurram Nasir, Michael J. Miller Jr., Erin D. Michos, Christie Mitchell Ballantyne, William E. Boden, Deepak L. Bhatt",
        year: 2021,
        title: "Effect of omega-3 fatty acids on cardiovascular outcomes: A systematic review and meta-analysis",
        venue: "EClinicalMedicine",
        sourceUrl: "https://doi.org/10.1016/j.eclinm.2021.100997",
      },
      {
        authors: "ASCEND Study Collaborative Group (Bowman L, Mafham M, Wallendszus K, et al.)",
        year: 2018,
        title: "Effects of n-3 Fatty Acid Supplements in Diabetes Mellitus",
        venue: "New England Journal of Medicine",
        sourceUrl: "https://doi.org/10.1056/NEJMoa1804989",
      },
    ],
    de: {
      question: "Senkt Omega-3 das Risiko für Herzinfarkt?",
      shortAnswer:
        "Die Studienlage zu Omega-3-Fettsäuren und Herz-Kreislauf-Risiko ist uneinheitlich. Eine grosse Meta-Analyse (149'051 Teilnehmende) fand eine Reduktion von Herzinfarkten und kardiovaskulärem Tod unter Omega-3-Supplementierung. Eine andere Meta-Analyse zur Sekundärprävention (20'485 Patient:innen mit bekannter Herz-Kreislauf-Erkrankung) fand dagegen keinen klaren Schutzeffekt. Auch die grosse ASCEND-Studie an über 15'000 Menschen mit Diabetes zeigte keinen signifikanten Unterschied im Risiko schwerer Gefässereignisse.",
      keyLimitation:
        "Die Ergebnisse hängen stark von der untersuchten Population (z. B. bereits erkrankte vs. gesunde Personen), der Dosierung und davon ab, ob EPA allein oder in Kombination mit DHA verwendet wurde — eine einzelne pauschale Antwort wird der Studienlage nicht gerecht. Omega-3-Supplementierung war zudem mit einem erhöhten Risiko für Vorhofflimmern verbunden.",
    },
    en: {
      question: "Does omega-3 reduce the risk of heart attack?",
      shortAnswer:
        "The evidence on omega-3 fatty acids and cardiovascular risk is mixed. One large meta-analysis (149,051 participants) found that omega-3 supplementation reduced heart attacks and cardiovascular death. Another meta-analysis focused on secondary prevention (20,485 patients with existing cardiovascular disease) found no clear protective effect. The large ASCEND trial, in over 15,000 people with diabetes, likewise found no significant difference in the risk of serious vascular events.",
      keyLimitation:
        "Results depend heavily on the population studied (e.g. people with existing disease vs. healthy adults), the dose, and whether EPA was used alone or combined with DHA — a single blanket answer doesn't do the evidence justice. Omega-3 supplementation was also linked to an increased risk of atrial fibrillation.",
    },
    fr: {
      question: "Les oméga-3 réduisent-ils le risque d'infarctus ?",
      shortAnswer:
        "Les données sur les oméga-3 et le risque cardiovasculaire sont contradictoires. Une vaste méta-analyse (149 051 participants) a montré qu'une supplémentation en oméga-3 réduisait les infarctus et la mortalité cardiovasculaire. Une autre méta-analyse axée sur la prévention secondaire (20 485 patients déjà atteints d'une maladie cardiovasculaire) n'a trouvé aucun effet protecteur clair. Le grand essai ASCEND, mené auprès de plus de 15 000 personnes diabétiques, n'a lui non plus trouvé aucune différence significative du risque d'événements vasculaires graves.",
      keyLimitation:
        "Les résultats dépendent fortement de la population étudiée (personnes déjà malades ou en bonne santé), du dosage et de l'utilisation d'EPA seul ou combiné au DHA — une réponse unique et tranchée ne rend pas justice aux données. La supplémentation en oméga-3 a également été associée à un risque accru de fibrillation auriculaire.",
    },
  },
  {
    slug: "akupunktur-chronische-schmerzen",
    verdict: "partially_supported",
    lastUpdated: "2026-12-19",
    sources: [
      {
        authors: "Benno Brinkhaus, Miriam Ortiz, Joanna Dietzel, Stefan N. Willich",
        year: 2020,
        title: "Akupunktur bei Schmerzerkrankungen und Allergien – von der klinischen Erfahrung zur Evidenz",
        venue: "Bundesgesundheitsblatt - Gesundheitsforschung - Gesundheitsschutz",
        sourceUrl: "https://doi.org/10.1007/s00103-020-03127-6",
      },
      {
        authors: "Frauke Musial, I. Tao, G. J. Dobos",
        year: 2009,
        title: "Ist die analgetische Wirkung der Akupunktur ein Placeboeffekt?",
        venue: "Der Schmerz",
        sourceUrl: "https://doi.org/10.1007/s00482-009-0810-9",
      },
      {
        authors: "Mike Cummings",
        year: 2009,
        title: "Modellvorhaben Akupunktur – a Summary of the Art, Arc and Gerac Trials",
        venue: "Acupuncture in Medicine",
        sourceUrl: "https://doi.org/10.1136/aim.2008.000281",
      },
    ],
    de: {
      question: "Wirkt Akupunktur gegen chronische Schmerzen?",
      shortAnswer:
        "Mehrere grosse deutsche Studien (u. a. die ART- und GERAC-Studien) sowie Übersichtsarbeiten zeigen, dass Akupunktur bei chronischen Schmerzen wie Rückenschmerzen, Kniearthrose, Migräne und Spannungskopfschmerz wirksamer ist als keine Behandlung oder die übliche Standardversorgung. Eine wichtige Einschränkung: In denselben Studien war Akupunktur an den klassischen Punkten nicht eindeutig wirksamer als eine Scheinakupunktur (oberflächliches Stechen an falschen Punkten) — beide schnitten ähnlich gut ab.",
      keyLimitation:
        "Der Behandlungseffekt gegenüber keiner Therapie ist gut belegt, der spezifische Zusatznutzen der klassischen Akupunkturpunkte gegenüber einer Scheinbehandlung dagegen nicht eindeutig. Das bedeutet nicht, dass Akupunktur wirkungslos ist, sondern dass der Wirkmechanismus noch nicht abschliessend geklärt ist.",
    },
    en: {
      question: "Does acupuncture help with chronic pain?",
      shortAnswer:
        "Several large German trials (including the ART and GERAC studies) and reviews show that acupuncture for chronic pain — such as back pain, knee osteoarthritis, migraine, and tension headache — works better than no treatment or usual standard care. An important caveat: in the same trials, acupuncture at the classic points wasn't clearly more effective than sham acupuncture (superficial needling at the wrong points) — both performed similarly well.",
      keyLimitation:
        "The effect compared with no treatment is well documented; the specific added benefit of the classic acupuncture points over a sham treatment is not clearly established. This doesn't mean acupuncture has no effect — only that its exact mechanism isn't yet fully understood.",
    },
    fr: {
      question: "L'acupuncture est-elle efficace contre les douleurs chroniques ?",
      shortAnswer:
        "Plusieurs grandes études allemandes (notamment les études ART et GERAC) ainsi que des revues montrent que l'acupuncture contre les douleurs chroniques — maux de dos, arthrose du genou, migraine, céphalées de tension — est plus efficace que l'absence de traitement ou les soins standards habituels. Une réserve importante : dans ces mêmes études, l'acupuncture aux points classiques ne s'est pas montrée clairement plus efficace qu'une acupuncture simulée (piqûres superficielles à de faux points) — les deux ont obtenu des résultats similaires.",
      keyLimitation:
        "L'effet par rapport à l'absence de traitement est bien documenté ; le bénéfice spécifique des points d'acupuncture classiques par rapport à un traitement simulé n'est pas clairement établi. Cela ne signifie pas que l'acupuncture est sans effet — seulement que son mécanisme exact n'est pas encore totalement compris.",
    },
  },
  {
    slug: "johanniskraut-depression",
    verdict: "partially_supported",
    lastUpdated: "2026-12-19",
    sources: [
      {
        authors: "Christoph Bachmann",
        year: 2017,
        title:
          "Wirksamkeit eines hochdosierten Johanniskraut-Extraktes bei mittelschweren Depressionen: Studien bestätigen gleiche Wirksamkeit wie und bessere Sicherheit als Citalopram",
        venue: "Schweizerische Zeitschrift für Ganzheitsmedizin / Swiss Journal of Integrative Medicine",
        sourceUrl: "https://doi.org/10.1159/000481964",
      },
      {
        authors: "Ulrich E. Honegger, Ulrich N. Wiesmann",
        year: 2017,
        title: "Johanniskraut, eine Alternative zu klassischen Antidepressiva",
        venue: "Primary and Hospital Care: Allgemeine Innere Medizin",
        sourceUrl: "https://doi.org/10.4414/phc-d.2017.01549",
      },
      {
        authors: "V. Schulz",
        year: 2002,
        title:
          "Klinische Studien mit Hypericum-Extrakten bei Patienten mit Depressionen — Ergebnisse, Vergleiche, Schlussfolgerungen für die antidepressive Pharmakotherapie",
        venue: "Steinkopff eBooks",
        sourceUrl: "https://doi.org/10.1007/978-3-642-57528-0_16",
      },
    ],
    de: {
      question: "Wirkt Johanniskraut gegen leichte Depressionen?",
      shortAnswer:
        "Mehrere klinische Studien und Übersichtsarbeiten zeigen, dass standardisierte Johanniskraut-Extrakte (Hypericum perforatum) bei leichten bis mittelschweren Depressionen eine mit klassischen Antidepressiva vergleichbare Wirkung haben können — eine Studie zu einem hochdosierten Extrakt zeigte eine Nichtunterlegenheit gegenüber dem SSRI Citalopram bei besserer Verträglichkeit, zusätzlich zur Überlegenheit gegenüber Placebo.",
      keyLimitation:
        "Wie andere Antidepressiva wirkt Johanniskraut nicht sofort, sondern typischerweise erst nach mehreren Wochen. Die Wirksamkeit wurde mit standardisierten, dosierten Extrakten gezeigt — die Ergebnisse lassen sich nicht ohne Weiteres auf jedes frei verkäufliche Johanniskraut-Präparat übertragen, da sich Extrakte in Zusammensetzung und Dosierung deutlich unterscheiden können. " +
        // Added 2026-12-23 (Final-Launch-Audit, BUG-12 / L-04): die
        // ursprüngliche keyLimitation nannte nur Wirkeintritt und
        // Extrakt-Variabilität, nicht aber die klinisch gut belegten
        // Wechselwirkungen. Allgemein bekannte, in Fachinformationen und
        // z. B. beim NIH/NCCIH (nccih.nih.gov/health/st-johns-wort)
        // dokumentierte Pharmakologie, keine erfundene oder individuell
        // zugeschnittene medizinische Beratung.
        "Zusätzlich wichtig: Johanniskraut kann die Wirksamkeit hormoneller Verhütungsmittel vermindern, interagiert mit SSRI-Antidepressiva (Risiko eines Serotonin-Syndroms) und kann über eine Induktion des Enzyms CYP3A4 die Wirkung von Blutverdünnern und Immunsuppressiva verändern. Bei bestehender Medikation vor der Einnahme ärztlichen oder pharmazeutischen Rat einholen — dieser Hinweis ersetzt keine individuelle medizinische Beratung.",
    },
    en: {
      question: "Does St. John's Wort help with mild depression?",
      shortAnswer:
        "Several clinical studies and reviews show that standardized St. John's Wort extracts (Hypericum perforatum) can have an effect comparable to classic antidepressants in mild-to-moderate depression — one study on a high-dose extract found non-inferiority to the SSRI citalopram with better tolerability, in addition to superiority over placebo.",
      keyLimitation:
        "Like other antidepressants, St. John's Wort doesn't work immediately — the effect typically takes several weeks to appear. Efficacy was shown with standardized, dosed extracts; results don't automatically transfer to every over-the-counter St. John's Wort product, since extracts can differ substantially in composition and dosage. " +
        "Also important: St. John's Wort can reduce the effectiveness of hormonal contraceptives, interacts with SSRI antidepressants (risk of serotonin syndrome), and can alter the effect of blood thinners and immunosuppressants by inducing the CYP3A4 enzyme. Anyone on existing medication should seek medical or pharmacist advice before use — this note does not replace individual medical advice.",
    },
    fr: {
      question: "Le millepertuis est-il efficace contre la dépression légère ?",
      shortAnswer:
        "Plusieurs études cliniques et revues montrent que des extraits standardisés de millepertuis (Hypericum perforatum) peuvent avoir un effet comparable aux antidépresseurs classiques en cas de dépression légère à modérée — une étude sur un extrait fortement dosé a montré une non-infériorité par rapport à l'ISRS citalopram, avec une meilleure tolérance, en plus d'une supériorité par rapport au placebo.",
      keyLimitation:
        "Comme d'autres antidépresseurs, le millepertuis n'agit pas immédiatement — l'effet apparaît généralement après plusieurs semaines. L'efficacité a été démontrée avec des extraits standardisés et dosés ; les résultats ne se transposent pas automatiquement à tous les produits de millepertuis en vente libre, car les extraits peuvent varier sensiblement en composition et en dosage. " +
        "À noter également : le millepertuis peut réduire l'efficacité des contraceptifs hormonaux, interagit avec les antidépresseurs ISRS (risque de syndrome sérotoninergique) et peut modifier l'effet des anticoagulants et des immunosuppresseurs via l'induction de l'enzyme CYP3A4. En cas de traitement médicamenteux en cours, demander conseil à un médecin ou un pharmacien avant toute prise — cette information ne remplace pas un avis médical individuel.",
    },
  },
  {
    slug: "probiotika-reizdarmsyndrom",
    verdict: "partially_supported",
    lastUpdated: "2026-12-19",
    sources: [
      {
        authors: "Heiner Krammer, C Weiss",
        year: 2008,
        title:
          "Effekt eines probiotischen Milchprodukts mit Bifidobacterium animalis DN-173 010 auf Symptome eines Reizdarmsyndrom vom Obstipationstyp: Eine Untersuchung mit 5.359 Patienten",
        venue: "Zeitschrift für Gastroenterologie",
        sourceUrl: "https://doi.org/10.1055/s-0028-1089753",
      },
      {
        authors: "Paul Enck, Kurt Zimmermann, G. Menke, Sibylle Klosterhalfen",
        year: 2009,
        title:
          "Randomized Controlled Treatment Trial of Irritable Bowel Syndrome with a Probiotic E.-coli Preparation (DSM17252) Compared to Placebo",
        venue: "Zeitschrift für Gastroenterologie",
        sourceUrl: "https://doi.org/10.1055/s-2008-1027702",
      },
      {
        authors: "S. Kampshoff",
        year: 2024,
        title:
          "Therapeutisches Potenzial und Evidenz von Probiotika beim Reizdarmsyndrom – Ableitung von Handlungsempfehlungen für Betroffene",
        venue: "Aktuelle Ernährungsmedizin",
        sourceUrl: "https://doi.org/10.1055/s-0044-1785778",
      },
    ],
    de: {
      question: "Lindert Probiotika Symptome des Reizdarmsyndroms?",
      shortAnswer:
        "Mehrere Studien zeigen, dass bestimmte Probiotika-Stämme Symptome des Reizdarmsyndroms lindern können — eine grosse Praxisuntersuchung mit über 5'000 Patient:innen fand einen Effekt eines spezifischen probiotischen Milchprodukts (Bifidobacterium animalis DN-173 010) auf Verstopfung, Blähungen und die Lebensqualität. Eine randomisierte, placebokontrollierte Studie mit einem anderen Präparat (einem E.-coli-Stamm, DSM17252) weist jedoch selbst darauf hin, dass Studien mit probiotischen Präparaten beim Reizdarmsyndrom bislang insgesamt widersprüchliche Ergebnisse geliefert haben.",
      keyLimitation:
        "Die Wirkung ist stammspezifisch: Ergebnisse zu einem bestimmten probiotischen Bakterienstamm lassen sich nicht automatisch auf andere Probiotika-Präparate übertragen. Mehrere der zugrunde liegenden Studien sind unkontrollierte Praxisbeobachtungen statt randomisierter, placebokontrollierter Studien.",
    },
    en: {
      question: "Do probiotics relieve irritable bowel syndrome symptoms?",
      shortAnswer:
        "Several studies show that specific probiotic strains can relieve irritable bowel syndrome symptoms — a large practice-based study with over 5,000 patients found an effect of a specific probiotic dairy product (Bifidobacterium animalis DN-173 010) on constipation, bloating, and quality of life. However, a randomized, placebo-controlled trial of a different preparation (an E. coli strain, DSM17252) itself notes that studies of probiotic products for irritable bowel syndrome have so far produced contradictory results overall.",
      keyLimitation:
        "The effect is strain-specific: results for one particular probiotic bacterial strain don't automatically transfer to other probiotic products. Several of the underlying studies are uncontrolled, practice-based observations rather than randomized, placebo-controlled trials.",
    },
    fr: {
      question: "Les probiotiques soulagent-ils les symptômes du syndrome de l'intestin irritable ?",
      shortAnswer:
        "Plusieurs études montrent que certaines souches probiotiques spécifiques peuvent soulager les symptômes du syndrome de l'intestin irritable — une vaste étude de pratique portant sur plus de 5 000 patients a mis en évidence un effet d'un produit laitier probiotique spécifique (Bifidobacterium animalis DN-173 010) sur la constipation, les ballonnements et la qualité de vie. Cependant, un essai randomisé contrôlé contre placebo portant sur une autre préparation (une souche d'E. coli, DSM17252) indique lui-même que les études sur les probiotiques dans le syndrome de l'intestin irritable ont, dans l'ensemble, donné des résultats jusqu'ici contradictoires.",
      keyLimitation:
        "L'effet est spécifique à la souche : les résultats obtenus avec une souche probiotique donnée ne se transposent pas automatiquement à d'autres produits probiotiques. Plusieurs des études sous-jacentes sont des observations de pratique non contrôlées plutôt que des essais randomisés contrôlés contre placebo.",
    },
  },
  {
    slug: "kaffee-lebenserwartung",
    verdict: "partially_supported",
    lastUpdated: "2026-12-23",
    sources: [
      {
        authors: "Guangcan Yan, Xiaoqi Dai, Yun Yan, Jie Yan, Wei Tian, Rui Jiang",
        year: 2025,
        title:
          "Association between coffee consumption and life expectancy: a prospective cohort study from NHANES 2001–2018",
        venue: "Public Health Nutrition",
        sourceUrl: "https://doi.org/10.1017/s1368980025100888",
      },
      {
        authors: "Aleksander Sławiński, Patrycja Klein, Zofia Małgorzata Górecka",
        year: 2024,
        title:
          "Can drinking coffee extend life? – what do we know about the impact of coffee consumption on cardiovascular health",
        venue: "Environmental Medicine",
        sourceUrl: "https://doi.org/10.26444/ms/193946",
      },
    ],
    de: {
      question: "Verbessert Kaffee die Lebenserwartung?",
      shortAnswer:
        "Eine grosse US-amerikanische Kohortenstudie (NHANES, über 43'000 Teilnehmende) fand einen Zusammenhang zwischen moderatem Kaffeekonsum (rund 1–2 Tassen täglich) und einer um rund 2 Jahre höheren Lebenserwartung, zu rund 30 % erklärt durch weniger Herz-Kreislauf-Todesfälle. Eine Übersichtsarbeit bestätigt, dass regelmässiger Kaffeekonsum mit einem tieferen Gesamtsterberisiko verbunden ist, weist aber darauf hin, dass der Effekt auf das Risiko für koronare Herzkrankheit je nach Geschlecht unterschiedlich ausfallen kann.",
      keyLimitation:
        "Es handelt sich um Beobachtungsstudien, die einen statistischen Zusammenhang zeigen, aber keine Kausalität beweisen können — andere, mit Kaffeekonsum verbundene Lebensstilfaktoren könnten einen Teil des gefundenen Effekts erklären.",
    },
    en: {
      question: "Does coffee improve life expectancy?",
      shortAnswer:
        "A large US cohort study (NHANES, over 43,000 participants) found an association between moderate coffee consumption (around 1-2 cups a day) and roughly 2 additional years of life expectancy, with around 30% explained by fewer cardiovascular deaths. A review confirms that regular coffee consumption is linked to lower overall mortality risk, but notes the effect on coronary heart disease risk may differ by sex.",
      keyLimitation:
        "These are observational studies, which show a statistical association but cannot prove causation — other lifestyle factors linked to coffee consumption could explain part of the effect found.",
    },
    fr: {
      question: "Le café améliore-t-il l'espérance de vie ?",
      shortAnswer:
        "Une vaste étude de cohorte américaine (NHANES, plus de 43 000 participants) a trouvé une association entre une consommation modérée de café (environ 1 à 2 tasses par jour) et une espérance de vie supérieure d'environ 2 ans, expliquée à environ 30 % par une baisse des décès d'origine cardiovasculaire. Une revue confirme qu'une consommation régulière de café est associée à un risque de mortalité globale plus faible, mais note que l'effet sur le risque de maladie coronarienne peut différer selon le sexe.",
      keyLimitation:
        "Il s'agit d'études observationnelles, qui montrent une association statistique mais ne peuvent pas prouver un lien de causalité — d'autres facteurs de mode de vie liés à la consommation de café pourraient expliquer une partie de l'effet observé.",
    },
  },
];

export function getEvidenceCheck(slug: string): EvidenceCheck | undefined {
  return evidenceChecks.find((check) => check.slug === slug);
}

export function evidenceCheckCopy(check: EvidenceCheck, locale: Locale): EvidenceCheckCopy {
  return check[locale];
}

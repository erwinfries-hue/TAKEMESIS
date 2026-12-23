/**
 * Topic taxonomy — source of truth for the 12 categories from
 * docs/04_TARGET_AUDIENCE_AND_TOPIC_TAXONOMY.md, decision #1 (all 12 active
 * at beta start) and decision #2 (high-risk sub-topics hard-blocked via risk
 * classification regardless of category). Source routing summaries follow
 * docs/SOURCE_COVERAGE_MATRIX.md.
 *
 * `riskProfile: "elevated"` marks categories where high-risk sub-topics are
 * expected often enough to warrant an explicit UI notice — the actual gate
 * (routing a specific question to `restricted_high_risk`) is a per-question
 * classifier decision (Phase 3), not a category-level block.
 */

import type { Locale } from "@/lib/i18n/config";

export type { Locale } from "@/lib/i18n/config";
export type TopicRiskProfile = "standard" | "elevated";

export interface TopicCopy {
  name: string;
  description: string;
  examples: string[];
  limitations: string;
}

export interface Topic {
  slug: string;
  riskProfile: TopicRiskProfile;
  sourceRoute: string;
  de: TopicCopy;
  en: TopicCopy;
  fr: TopicCopy;
}

export const topics: Topic[] = [
  {
    slug: "gesundheit-praevention",
    riskProfile: "elevated",
    sourceRoute: "Europe PMC, PubMed/NCBI (primär) · OpenAlex, Crossref (ergänzend)",
    de: {
      name: "Gesundheit & Prävention",
      description:
        "Allgemeine, nicht-diagnostische Fragen zu Prävention und gesunder Lebensweise — keine Diagnosen, keine individuelle Behandlung.",
      examples: [
        "Welche Massnahmen senken das Risiko häufiger Rückenschmerzen?",
        "Welche Präventionsmassnahmen sind für gesunde Erwachsene gut belegt?",
        "Welche Massnahmen zeigen die stärkste präventive Wirkung bei gesunden Erwachsenen?",
        "Welchen Einfluss hat regelmässige Bewegung auf das allgemeine Erkrankungsrisiko?",
        "Welche Massnahmen unterstützen ein gesundes Immunsystem im Alltag?",
        // Added 2026-12-23 (Final-Launch-Audit Testblock 2, BUG-03): this
        // topic had no vocabulary at all for clinical/cardiac therapy
        // questions, so "Verbessert eine Stammzellentherapie die
        // Herzfunktion nach einem Herzinfarkt?" scored 0 here and fell
        // through to an unrelated topic purely on the generic connector
        // word "verbessert". Fixing the missing vocabulary, not removing
        // connector words — see domain.ts's own stopword-removal caveat.
        // Phrased with "Effekt" (an already-stopworded effect-noun)
        // instead of "verbessert" so this fix doesn't newly entangle this
        // topic with every other "verbessert ...?" question elsewhere.
        "Welchen Effekt hat eine Stammzellentherapie auf die Herzfunktion nach einem Infarkt?",
        // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche
        // Batch 2): "sitzen"/"sterberisiko" had zero overlap anywhere in this
        // topic's own vocabulary, so the question scored 0 against all 12
        // topics at once (the real "active couch potato" debate, Ekelund
        // et al. 2016 Lancet).
        "Welchen Einfluss hat viel Sitzen trotz regelmässigem Sport am Abend auf das Sterberisiko?",
      ],
      limitations:
        "Fragen zu Diagnosen, Medikamenten, Dosierungen, akuten Symptomen oder anderen Hochrisiko-Themen werden nicht individuell beantwortet und ersetzen keine fachärztliche Beratung.",
    },
    en: {
      name: "Health & Prevention",
      description:
        "General, non-diagnostic questions about prevention and healthy living — no diagnosis, no individual treatment.",
      examples: [
        "Which measures reduce the risk of common back pain?",
        "Which prevention measures are well supported for healthy adults?",
        "Which measures show the strongest preventive effect for healthy adults?",
        "What effect does regular exercise have on general disease risk?",
        "Which everyday measures support a healthy immune system?",
        "What effect does stem cell therapy have on heart function after a heart attack?",
        "What influence does prolonged sitting despite regular evening exercise have on mortality risk?",
      ],
      limitations:
        "Questions about diagnosis, medication, dosing, acute symptoms, or other high-risk topics are not answered individually and do not replace professional medical advice.",
    },
    fr: {
      name: "Santé & Prévention",
      description:
        "Questions générales et non diagnostiques sur la prévention et un mode de vie sain — aucun diagnostic, aucun traitement individuel.",
      examples: [
        "Quelles mesures réduisent le risque de douleurs dorsales fréquentes ?",
        "Quelles mesures de prévention sont bien étayées pour les adultes en bonne santé ?",
        "Quelles mesures montrent l'effet préventif le plus marqué chez les adultes en bonne santé ?",
        "Quel est l'effet de l'activité physique régulière sur le risque général de maladie ?",
        "Quelles mesures soutiennent un système immunitaire sain au quotidien ?",
        "Quel effet a la thérapie par cellules souches sur la fonction cardiaque après un infarctus ?",
        "Quelle influence le fait de rester longtemps assis malgré une activité physique régulière le soir a-t-il sur le risque de mortalité ?",
      ],
      limitations:
        "Les questions portant sur des diagnostics, médicaments, dosages, symptômes aigus ou autres thèmes à risque élevé ne reçoivent pas de réponse individuelle et ne remplacent pas un avis médical spécialisé.",
    },
  },
  {
    slug: "ernaehrung-supplements",
    riskProfile: "standard",
    sourceRoute: "Europe PMC, PubMed/NCBI (primär) · OpenAlex, Crossref (ergänzend)",
    de: {
      name: "Ernährung & Supplements",
      description:
        "Fragen zu Ernährungsweisen, Nahrungsergänzung und deren Nutzen für bestimmte Ziele.",
      examples: [
        "Welche Vorteile von Omega-3 sind gut belegt?",
        // "(Creatin)" added 2026-12-23 (Final-Launch-Audit Testblock 1):
        // the anglicized spelling some German speakers use wasn't part of
        // this topic's term index, so domain.ts's content-derived
        // classifier scored it noticeably weaker than "Kreatin" — this
        // keeps the classifier in sync with real spelling variants via
        // the taxonomy content itself, per this file's own design intent.
        "Verbessert Kreatin (Creatin) die geistige oder körperliche Leistung?",
        "Welche Effekte hat Intervallfasten?",
        "Sind Probiotika für bestimmte Ziele sinnvoll?",
        "Welche Rolle spielt Proteinzufuhr für den Muskelerhalt im Alter?",
        // Added 2026-12-23 (Final-Launch-Audit Testblock 2, BUG-03): "Kann
        // eine Grapefruitsaft-Diät beim Abnehmen helfen?" had no overlap
        // with this topic's own vocabulary ("diät"/"abnehmen" weren't
        // indexed anywhere) and fell through to an unrelated topic.
        // Phrased without "beim"/"helfen"/"führt" (all three already
        // shared with other examples/questions elsewhere — "führt" in
        // particular turned a deliberately unresearchable benchmark case,
        // "Führt hoher Zuckerkonsum bei Kindern zu
        // Verhaltensauffälligkeiten?", into a false match during this
        // fix's first iteration) to avoid giving this topic a false point
        // on unrelated questions that happen to share those common words.
        "Kann eine Grapefruitsaft-Diät zum Abnehmen beitragen?",
        // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche):
        // real, current scientific debate (seed-oil/pro-inflammatory
        // controversy) with no prior overlap in this topic's own
        // vocabulary — without this, the question fell through to
        // schlaf-regeneration purely on "Bildschirmnutzung"-style noise
        // (no actual overlap at all; the classifier had nothing to match
        // against here and defaulted elsewhere).
        "Sind pflanzliche Samenöle entzündungsfördernd?",
        // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche
        // Batch 2): the ultra-processed-food debate (Hall et al. 2019 NIH
        // inpatient RCT) had no overlap with this topic's own vocabulary.
        "Begünstigen hochverarbeitete Lebensmittel Übergewicht und Stoffwechselerkrankungen?",
      ],
      limitations:
        "Keine individuellen Dosierungsempfehlungen oder Aussagen zu Wechselwirkungen mit Medikamenten.",
    },
    en: {
      name: "Nutrition & Supplements",
      description:
        "Questions about diets, supplements, and their benefit for specific goals.",
      examples: [
        "Which benefits of omega-3 are well supported?",
        "Does creatine improve mental or physical performance?",
        "What effects does intermittent fasting have?",
        "Are probiotics useful for specific goals?",
        "What role does protein intake play in preserving muscle with age?",
        "Does a grapefruit juice diet lead to weight loss?",
        "Are plant-based seed oils pro-inflammatory?",
        "Do ultra-processed foods promote overweight and metabolic disease?",
      ],
      limitations:
        "No individual dosing recommendations or statements about drug interactions.",
    },
    fr: {
      name: "Alimentation & Compléments",
      description:
        "Questions sur les habitudes alimentaires, les compléments alimentaires et leur utilité pour des objectifs précis.",
      examples: [
        "Quels bénéfices des oméga-3 sont bien étayés ?",
        "La créatine améliore-t-elle la performance mentale ou physique ?",
        "Quels sont les effets du jeûne intermittent ?",
        "Les probiotiques sont-ils utiles pour des objectifs précis ?",
        "Quel rôle joue l'apport en protéines pour le maintien musculaire avec l'âge ?",
        "Un régime au jus de pamplemousse entraîne-t-il une perte de poids ?",
        "Les huiles végétales de graines favorisent-elles l'inflammation ?",
        "Les aliments ultra-transformés favorisent-ils le surpoids et les maladies métaboliques ?",
      ],
      limitations:
        "Aucune recommandation de dosage individuelle ni indication sur les interactions médicamenteuses.",
    },
  },
  {
    slug: "schlaf-regeneration",
    riskProfile: "standard",
    sourceRoute: "Europe PMC, PubMed/NCBI (primär) · OpenAlex, Crossref (ergänzend)",
    de: {
      name: "Schlaf & Regeneration",
      description: "Fragen zu Schlafqualität, Erholung und beeinflussenden Faktoren.",
      examples: [
        "Welche Massnahmen verbessern nachweislich die Schlafqualität?",
        "Welche Wirkung hat Melatonin bei verschiedenen Gruppen?",
        "Wie beeinflusst Bildschirmnutzung den Schlaf?",
        "Welchen Effekt hat Koffeinkonsum am Nachmittag auf den Schlaf?",
        "Wie wirkt sich ein regelmässiger Schlafrhythmus auf die Erholung aus?",
        // Both added 2026-12-23 (Final-Launch-Audit Testblock 2, BUG-03):
        // the specific terms ("Schlaflosigkeit"/"kognitive
        // Verhaltenstherapie", "Schichtarbeit"/"Schlafmangel") weren't
        // indexed anywhere here, so both questions lost to unrelated
        // topics on generic connector words alone. Phrased with "Effekt"/
        // "Einfluss" (already-stopworded effect-nouns) instead of
        // "wirksam"/"wirkt", which this topic's existing examples already
        // use once each — reusing them again would have inflated this
        // topic's score on every other "wirksam"/"wirkt ... aus" question
        // too (that inflation is exactly what caused a regression on the
        // unrelated Intervallfasten benchmark case during this fix).
        "Welchen Effekt hat kognitive Verhaltenstherapie bei Schlaflosigkeit?",
        "Welchen Einfluss hat Schichtarbeit auf Schlafmangel?",
      ],
      limitations:
        "Keine Bewertung diagnostizierter Schlafstörungen oder individueller Medikation.",
    },
    en: {
      name: "Sleep & Regeneration",
      description: "Questions about sleep quality, recovery, and influencing factors.",
      examples: [
        "Which measures demonstrably improve sleep quality?",
        "What effect does melatonin have across different groups?",
        "How does screen use affect sleep?",
        "What effect does afternoon caffeine intake have on sleep?",
        "How does a regular sleep schedule affect recovery?",
        "What effect does cognitive behavioral therapy have on insomnia?",
        "What effect does shift work have on sleep deprivation?",
      ],
      limitations:
        "No assessment of diagnosed sleep disorders or individual medication.",
    },
    fr: {
      name: "Sommeil & Récupération",
      description: "Questions sur la qualité du sommeil, la récupération et les facteurs qui les influencent.",
      examples: [
        "Quelles mesures améliorent démontrablement la qualité du sommeil ?",
        "Quel effet a la mélatonine selon les groupes ?",
        "Comment l'utilisation des écrans influence-t-elle le sommeil ?",
        "Quel effet a la consommation de caféine l'après-midi sur le sommeil ?",
        "Comment un rythme de sommeil régulier influence-t-il la récupération ?",
        "Quel effet a la thérapie cognitivo-comportementale sur l'insomnie ?",
        "Quel effet a le travail posté sur le manque de sommeil ?",
      ],
      limitations:
        "Aucune évaluation des troubles du sommeil diagnostiqués ni de la médication individuelle.",
    },
  },
  {
    slug: "fitness-leistungsfaehigkeit",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · Europe PMC/NCBI, Crossref (ergänzend)",
    de: {
      name: "Fitness & körperliche Leistungsfähigkeit",
      description: "Fragen zu Training, Ausdauer, Regeneration und körperlicher Leistung.",
      examples: [
        "Welche Trainingsmethode unterstützt Muskelaufbau am stärksten?",
        "Was verbessert Ausdauer am effizientesten?",
        "Welchen Nutzen hat Kälteexposition für Regeneration?",
        "Wie wirkt sich Trainingsfrequenz auf den Kraftzuwachs aus?",
        "Welche Rolle spielt Dehnen für Verletzungsprävention?",
        // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche
        // Batch 2): "Exercise Snacks" (Jenkins 2019, Islam 2021) first
        // scored 0 here and fell through to umwelt-nachhaltigkeit — that
        // topic's own name literally contains "Alltag", so the original
        // "... im Alltag ..." phrasing gave it a false point. Dropped
        // "im Alltag" (same class of fix as the "über" lesson) and added
        // the missing vocabulary here instead.
        "Welchen Nutzen haben kurze, intensive Bewegungseinheiten gegenüber einem langen Workout?",
      ],
      limitations:
        "Keine individuelle Trainings- oder Rehabilitationsplanung bei bestehenden Verletzungen.",
    },
    en: {
      name: "Fitness & Physical Performance",
      description:
        "Questions about training, endurance, recovery, and physical performance.",
      examples: [
        "Which training method best supports muscle growth?",
        "What most efficiently improves endurance?",
        "What benefit does cold exposure have for recovery?",
        "How does training frequency affect strength gains?",
        "What role does stretching play in injury prevention?",
        "What benefit do short, intense exercise bouts have compared to a long workout?",
      ],
      limitations:
        "No individual training or rehabilitation planning for existing injuries.",
    },
    fr: {
      name: "Fitness & Performance physique",
      description: "Questions sur l'entraînement, l'endurance, la récupération et la performance physique.",
      examples: [
        "Quelle méthode d'entraînement soutient le mieux la prise de muscle ?",
        "Qu'est-ce qui améliore l'endurance le plus efficacement ?",
        "Quel bénéfice a l'exposition au froid pour la récupération ?",
        "Comment la fréquence d'entraînement influence-t-elle les gains de force ?",
        "Quel rôle joue l'étirement dans la prévention des blessures ?",
        "Quel bénéfice ont de courtes séances d'exercice intense par rapport à un long entraînement ?",
      ],
      limitations:
        "Aucune planification individuelle d'entraînement ou de rééducation en cas de blessures existantes.",
    },
  },
  {
    slug: "lernen-bildung",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · Europe PMC (lernpsychologisch angrenzend), Crossref, ERIC (bildungsfachlich) (ergänzend)",
    de: {
      name: "Lernen & Bildung",
      description: "Fragen zu Lernmethoden, Gedächtnis und Lernerfolg.",
      examples: [
        "Welche Lernmethode verbessert den Lernerfolg?",
        "Funktioniert Active Recall besser als Wiederlesen?",
        "Welche Rolle spielt Spaced Repetition?",
        "Verbessert handschriftliches Notieren das Behalten?",
        "Wie wirkt sich Interleaving auf den Lernerfolg aus?",
      ],
      limitations:
        "Ergebnisse stammen überwiegend aus Studien mit spezifischen Populationen (z. B. Studierende) und sind nicht ohne Weiteres auf jede Lernsituation übertragbar.",
    },
    en: {
      name: "Learning & Education",
      description: "Questions about learning methods, memory, and learning outcomes.",
      examples: [
        "Which learning method improves learning outcomes?",
        "Does active recall work better than rereading?",
        "What role does spaced repetition play?",
        "Does handwritten note-taking improve retention?",
        "How does interleaving affect learning outcomes?",
      ],
      limitations:
        "Results mostly come from studies with specific populations (e.g. students) and don't automatically transfer to every learning situation.",
    },
    fr: {
      name: "Apprentissage & Éducation",
      description: "Questions sur les méthodes d'apprentissage, la mémoire et la réussite scolaire.",
      examples: [
        "Quelle méthode d'apprentissage améliore la réussite scolaire ?",
        "Le rappel actif fonctionne-t-il mieux que la relecture ?",
        "Quel rôle joue la répétition espacée ?",
        "La prise de notes manuscrite améliore-t-elle la rétention ?",
        "Comment l'entrelacement influence-t-il la réussite de l'apprentissage ?",
      ],
      limitations:
        "Les résultats proviennent surtout d'études portant sur des populations spécifiques (p. ex. étudiant·es) et ne se transposent pas automatiquement à toute situation d'apprentissage.",
    },
  },
  {
    slug: "arbeit-produktivitaet",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · Europe PMC (arbeits-/kognitionspsychologisch angrenzend), Crossref, CORE (ergänzend)",
    de: {
      name: "Arbeit, Produktivität & Organisation",
      description:
        "Fragen zu Arbeitsformen, Produktivität, Vergütung/Zusatzleistungen und Organisation im Berufsalltag.",
      examples: [
        "Wie beeinflusst Homeoffice die Produktivität?",
        "Welchen Einfluss hat Multitasking auf die Arbeitsleistung?",
        "Unterstützen Fokuszeiten die Arbeitsleistung?",
        "Welche Arbeitszeitmodelle verbessern Leistung und Wohlbefinden?",
        "Wie wirken sich Unterbrechungen auf konzentrierte Arbeit aus?",
        "Welche Zusatzleistungen verbessern die Mitarbeiterzufriedenheit am stärksten?",
      ],
      limitations:
        "Ergebnisse sind stark kontextabhängig (Branche, Rolle, Unternehmenskultur) und nicht universell übertragbar.",
    },
    en: {
      name: "Work, Productivity & Organization",
      description:
        "Questions about work formats, productivity, compensation/benefits, and organization at work.",
      examples: [
        "How does remote work affect productivity?",
        "What influence does multitasking have on productivity?",
        "Do focus blocks support work performance?",
        "Which work-time models improve performance and well-being?",
        "How do interruptions affect focused work?",
        "Which employee benefits most improve job satisfaction?",
      ],
      limitations:
        "Results are highly context-dependent (industry, role, company culture) and don't transfer universally.",
    },
    fr: {
      name: "Travail, Productivité & Organisation",
      description:
        "Questions sur les formes de travail, la productivité, la rémunération/les avantages et l'organisation au travail.",
      examples: [
        "Comment le télétravail influence-t-il la productivité ?",
        "Quelle influence le multitâche a-t-il sur la performance au travail ?",
        "Les plages de concentration soutiennent-elles la performance au travail ?",
        "Quels modèles de temps de travail améliorent la performance et le bien-être ?",
        "Comment les interruptions influencent-elles le travail concentré ?",
        "Quels avantages sociaux améliorent le plus la satisfaction des employé·es ?",
      ],
      limitations:
        "Les résultats dépendent fortement du contexte (secteur, fonction, culture d'entreprise) et ne se transposent pas universellement.",
    },
  },
  {
    slug: "psychologie-wohlbefinden",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · Europe PMC (klinisch angrenzend), Crossref, CORE (ergänzend)",
    de: {
      name: "Psychologie, Wohlbefinden & Gewohnheiten",
      description: "Fragen zu Gewohnheitsbildung, Stressregulation und alltäglichem Wohlbefinden.",
      examples: [
        "Welche Methoden helfen beim Aufbau stabiler Gewohnheiten?",
        "Welche Interventionen reduzieren Alltagsstress?",
        "Wie wirksam sind Achtsamkeitsübungen?",
        "Welche Faktoren begünstigen das Durchhalten neuer Gewohnheiten?",
        "Wie hängen soziale Kontakte und allgemeines Wohlbefinden zusammen?",
        // Added 2026-12-23 (Final-Launch-Audit Testblock 2, BUG-03):
        // "Verbessert Achtsamkeitstraining die Stressresilienz bei
        // Berufstätigen?" uses different exact wording than the existing
        // "Achtsamkeitsübungen" example (this classifier does no stemming,
        // so "achtsamkeitstraining" and "achtsamkeitsübungen" don't
        // overlap as tokens) and "Stressresilienz" wasn't indexed anywhere
        // either. Phrased with "Effekt" instead of "verbessert" (this
        // topic didn't previously use "verbessert" at all — reusing it
        // would have given this topic a false point on every other
        // "verbessert ...?" question elsewhere, which is exactly what
        // caused collateral regressions during this fix).
        "Welchen Effekt hat Achtsamkeitstraining auf die Stressresilienz bei Berufstätigen?",
      ],
      limitations:
        "Akute psychische Krisen oder klinische Fragestellungen werden nicht individuell behandelt; es erfolgt ein Verweis auf Fachstellen.",
    },
    en: {
      name: "Psychology, Well-being & Habits",
      description: "Questions about habit formation, stress regulation, and everyday well-being.",
      examples: [
        "Which methods help build stable habits?",
        "Which interventions reduce everyday stress?",
        "How effective are mindfulness exercises?",
        "What factors favor sticking with new habits?",
        "How are social contact and general well-being related?",
        "What effect does mindfulness training have on stress resilience in working adults?",
      ],
      limitations:
        "Acute mental-health crises or clinical questions are not addressed individually; users are pointed to qualified support instead.",
    },
    fr: {
      name: "Psychologie, Bien-être & Habitudes",
      description: "Questions sur la formation des habitudes, la régulation du stress et le bien-être au quotidien.",
      examples: [
        "Quelles méthodes aident à instaurer des habitudes durables ?",
        "Quelles interventions réduisent le stress quotidien ?",
        "Dans quelle mesure les exercices de pleine conscience sont-ils efficaces ?",
        "Quels facteurs favorisent le maintien de nouvelles habitudes ?",
        "Quel est le lien entre les contacts sociaux et le bien-être général ?",
        "Quel effet a l'entraînement à la pleine conscience sur la résilience au stress chez les actifs ?",
      ],
      limitations:
        "Les crises psychiques aiguës ou les questions cliniques ne sont pas traitées individuellement ; un renvoi vers des services spécialisés est proposé.",
    },
  },
  {
    slug: "beziehungen-kommunikation",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · Europe PMC, Crossref, CORE (ergänzend)",
    de: {
      name: "Beziehungen & Kommunikation",
      description: "Fragen zu Kommunikation, Konfliktlösung und Beziehungszufriedenheit.",
      examples: [
        "Welche Kommunikationsmethoden verbessern Konfliktlösung?",
        "Welche Faktoren unterstützen langfristige Beziehungszufriedenheit?",
        "Wie wirkt aktives Zuhören?",
        "Welche Rolle spielt gemeinsame Zeit für die Beziehungsqualität?",
        "Wie beeinflusst Wertschätzung die Zufriedenheit in Beziehungen?",
      ],
      limitations:
        "Keine individuelle Paar- oder Familienberatung; allgemeine, nicht personalisierte Orientierung.",
    },
    en: {
      name: "Relationships & Communication",
      description: "Questions about communication, conflict resolution, and relationship satisfaction.",
      examples: [
        "Which communication methods improve conflict resolution?",
        "What factors support long-term relationship satisfaction?",
        "How effective is active listening for resolving conflict?",
        "What role does shared time play in relationship quality?",
        "How does appreciation affect satisfaction in relationships?",
      ],
      limitations:
        "No individual couples or family counseling; general, non-personalized orientation only.",
    },
    fr: {
      name: "Relations & Communication",
      description: "Questions sur la communication, la résolution de conflits et la satisfaction relationnelle.",
      examples: [
        "Quelles méthodes de communication améliorent la résolution de conflits ?",
        "Quels facteurs soutiennent la satisfaction relationnelle à long terme ?",
        "Quelle est l'efficacité de l'écoute active ?",
        "Quel rôle joue le temps partagé pour la qualité de la relation ?",
        "Comment la reconnaissance influence-t-elle la satisfaction dans les relations ?",
      ],
      limitations:
        "Aucun conseil individuel de couple ou familial ; orientation générale, non personnalisée.",
    },
  },
  {
    slug: "kinder-erziehung",
    riskProfile: "elevated",
    sourceRoute: "OpenAlex (primär) · Europe PMC/NCBI (entwicklungsmedizinisch angrenzend), Crossref, CORE (ergänzend)",
    de: {
      name: "Kinder, Erziehung & Entwicklung",
      description:
        "Allgemeine Fragen zu Erziehungsansätzen und kindlicher Entwicklung — keine Einschätzung einzelner Kinder.",
      examples: [
        "Welche Erziehungsansätze fördern Selbstregulation?",
        "Welchen Effekt hat regelmässige Bewegung auf die kindliche Entwicklung?",
        "Welche Lernumgebung unterstützt Kinder am besten?",
        "Welche Rolle spielt Routine für die kindliche Entwicklung?",
        "Wie wirkt sich Vorlesen auf die Sprachentwicklung aus?",
        // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche):
        // "Bildschirmnutzung" is already an indexed term for
        // schlaf-regeneration ("Wie beeinflusst Bildschirmnutzung den
        // Schlaf?"), so without a matching example here this topic lost
        // to schlaf-regeneration purely on that shared noun despite
        // "Sprachentwicklung" being this topic's own term too — adding
        // the term here as well rebalances the classifier for this exact,
        // real, current debate (parental phone use / "technoference").
        "Beeinträchtigt elterliche Bildschirmnutzung die Sprachentwicklung von Kleinkindern?",
      ],
      limitations:
        "Keine individuelle Einschätzung oder Behandlung einzelner Kinder; erhöhte Sorgfalt bei sensiblen Themen (Safeguarding).",
    },
    en: {
      name: "Children, Parenting & Development",
      description:
        "General questions about parenting approaches and child development — no assessment of individual children.",
      examples: [
        "Which parenting approaches foster self-regulation?",
        "What effect does regular physical activity have on child development?",
        "Which learning environment best supports children?",
        "What role does routine play in child development?",
        "How does reading aloud affect language development?",
        "Does parental screen use impair toddlers' language development?",
      ],
      limitations:
        "No individual assessment or treatment of specific children; heightened safeguarding care for sensitive topics.",
    },
    fr: {
      name: "Enfants, Éducation & Développement",
      description:
        "Questions générales sur les approches éducatives et le développement de l'enfant — aucune évaluation d'enfants individuels.",
      examples: [
        "Quelles approches éducatives favorisent l'autorégulation ?",
        "Quel effet l'activité physique régulière a-t-elle sur le développement de l'enfant ?",
        "Quel environnement d'apprentissage soutient le mieux les enfants ?",
        "Quel rôle joue la routine dans le développement de l'enfant ?",
        "Comment la lecture à voix haute influence-t-elle le développement du langage ?",
        "L'utilisation des écrans par les parents nuit-elle au développement du langage chez les jeunes enfants ?",
      ],
      limitations:
        "Aucune évaluation ou traitement individuel d'enfants spécifiques ; vigilance accrue pour les sujets sensibles (protection de l'enfance).",
    },
  },
  {
    slug: "konsum-kaufentscheidungen",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · Crossref, CORE (ergänzend) — erwartungsgemäss schwächere Abdeckung",
    de: {
      name: "Konsum & Kaufentscheidungen",
      description: "Fragen zu Kaufverhalten, Produktentscheidungen und Konsumpsychologie.",
      examples: [
        "Welchen Einfluss hat Nachhaltigkeit auf das Kaufverhalten?",
        "Wie beeinflusst Verpackung das Kaufverhalten?",
        "Welche Labels beeinflussen das Kaufverhalten nachweislich?",
        "Welche Haushaltsmassnahmen sparen tatsächlich Energie?",
        "Wie beeinflussen Bewertungen anderer Nutzer das Kaufverhalten?",
        // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche
        // Batch 2): this topic's own vocabulary only ever used
        // "Kaufverhalten" ("buying behavior"), never "Kaufentscheidung"
        // ("purchase decision") — a different word, not an inflection —
        // so the Nutri-Score question scored 0 here despite being
        // squarely in-topic.
        "Verändert der Nutri-Score die tatsächliche Kaufentscheidung im Supermarkt?",
      ],
      limitations:
        "Forschungsabdeckung zu Konsumentscheidungen ist unregelmässiger als in Gesundheit/Bildung; häufiger nur eingeschränkte Eignung.",
    },
    en: {
      name: "Consumer & Purchasing Decisions",
      description: "Questions about buying behavior, product decisions, and consumer psychology.",
      examples: [
        "What influence does sustainability have on buying behavior?",
        "How does packaging influence buying behavior?",
        "Which labels demonstrably influence buying behavior?",
        "Which household measures actually save energy?",
        "How do other users' reviews influence buying behavior?",
        "Does the Nutri-Score change actual purchase decisions in the supermarket?",
      ],
      limitations:
        "Research coverage for consumer decisions is less consistent than in health/education; limited eligibility is more common.",
    },
    fr: {
      name: "Consommation & Décisions d'achat",
      description: "Questions sur le comportement d'achat, les décisions relatives aux produits et la psychologie de la consommation.",
      examples: [
        "Quelle influence la durabilité a-t-elle sur le comportement d'achat ?",
        "Comment l'emballage influence-t-il le comportement d'achat ?",
        "Quels labels influencent démontrablement le comportement d'achat ?",
        "Quelles mesures ménagères permettent réellement d'économiser de l'énergie ?",
        "Comment les avis d'autres utilisateur·rices influencent-ils le comportement d'achat ?",
        "Le Nutri-Score modifie-t-il réellement la décision d'achat au supermarché ?",
      ],
      limitations:
        "La couverture de recherche sur les décisions de consommation est moins homogène que dans la santé/l'éducation ; une éligibilité limitée est plus fréquente.",
    },
  },
  {
    slug: "umwelt-nachhaltigkeit",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · Crossref, CORE (ergänzend) — erwartungsgemäss schwächere Abdeckung",
    de: {
      name: "Umwelt, Nachhaltigkeit & Alltag",
      description:
        "Fragen zu nachhaltigem Verhalten, Klimawandel und dessen messbarer Wirkung im Alltag.",
      examples: [
        // Replaced 2026-12-23 (Test-Sprint, erster Nicht-Gesundheits-Post):
        // the original "Welchen Einfluss hat Mobilität auf die
        // Nachhaltigkeit?" contributed no vocabulary not already covered
        // by the other mobility example below, while this exact live
        // question ("Ist ein Elektroauto umweltfreundlicher als ein
        // benzinbetriebenes Auto?") scored a flat zero in classifyDomain()
        // — no mobility/vehicle vocabulary existed anywhere in this
        // topic's name/description/examples, same failure mode as the
        // "Klimawandel" gap below. Kept short (no "über"/"Lebenszyklus")
        // to avoid "über" itself tipping an unrelated question's domain
        // score purely on that connector word (see domain.test.ts).
        "Ist ein Elektroauto umweltfreundlicher als ein Auto mit Verbrennungsmotor?",
        "Welche Verpackungsalternativen schneiden in Studien besser ab?",
        "Welche Mobilitätsformen haben den grössten messbaren ökologischen Effekt?",
        "Wie wirksam ist Recycling im Vergleich zu Konsumreduktion?",
        "Welche Ernährungsumstellungen haben den grössten ökologischen Effekt?",
        "Welche Massnahmen reduzieren den CO2-Fussabdruck im Alltag nachweislich?",
        "Welche Faktoren treiben den Klimawandel nachweislich am stärksten an?",
        "Wie wirksam sind Massnahmen gegen den Klimawandel im Alltag wirklich?",
      ],
      limitations:
        "Studienlage ist oft kontext- und länderspezifisch; Ergebnisse lassen sich nicht immer verallgemeinern.",
    },
    en: {
      name: "Environment, Sustainability & Everyday Life",
      description:
        "Questions about sustainable behavior, climate change, and its measurable everyday impact.",
      examples: [
        "Is an electric car more environmentally friendly than a car with a combustion engine?",
        "Which packaging alternatives perform better in studies?",
        "Which mobility choices have the largest measurable ecological effect?",
        "How effective is recycling compared to reducing consumption?",
        "Which dietary changes have the largest ecological effect?",
        "Which everyday measures demonstrably reduce your carbon footprint?",
        "Which factors are the largest proven drivers of climate change?",
        "How effective are everyday measures against climate change really?",
      ],
      limitations:
        "Evidence is often context- and country-specific; results don't always generalize.",
    },
    fr: {
      name: "Environnement, Durabilité & Quotidien",
      description:
        "Questions sur les comportements durables, le changement climatique et leur effet mesurable au quotidien.",
      examples: [
        "Une voiture électrique est-elle plus respectueuse de l'environnement qu'une voiture à moteur thermique ?",
        "Quelles alternatives d'emballage obtiennent de meilleurs résultats dans les études ?",
        "Quels modes de mobilité ont l'effet écologique mesurable le plus important ?",
        "Quelle est l'efficacité du recyclage par rapport à la réduction de la consommation ?",
        "Quels changements alimentaires ont l'effet écologique le plus important ?",
        "Quelles mesures quotidiennes réduisent réellement l'empreinte carbone ?",
        "Quels facteurs sont les principaux moteurs prouvés du changement climatique ?",
        "Quelle est l'efficacité réelle des mesures quotidiennes contre le changement climatique ?",
      ],
      limitations:
        "Les données sont souvent spécifiques au contexte et au pays ; les résultats ne se généralisent pas toujours.",
    },
  },
  {
    slug: "technologie-digital-life",
    riskProfile: "standard",
    sourceRoute: "OpenAlex (primär) · arXiv, Crossref (ergänzend)",
    de: {
      name: "Technologie & Digital Life",
      description: "Fragen zu digitalen Gewohnheiten, Tools und deren Wirkung auf Alltag und Leistung.",
      examples: [
        "Wie beeinflussen soziale Medien Konzentration und Wohlbefinden?",
        "Wie beeinflusst der Einsatz von KI-Tools das digitale Lernverhalten?",
        "Welche Passwort- und Sicherheitsgewohnheiten sind wirksam?",
        "Wie wirken digitale Unterbrechungen auf Leistung?",
        "Wie wirken sich Smartphone-Benachrichtigungen auf das digitale Wohlbefinden aus?",
      ],
      limitations:
        "Schnelllebiges Forschungsfeld; viele Studien beziehen sich auf spezifische Plattformen oder Altersgruppen.",
    },
    en: {
      name: "Technology & Digital Life",
      description: "Questions about digital habits, tools, and their effect on everyday life and performance.",
      examples: [
        "How do social media affect concentration and well-being?",
        "How does the use of AI tools affect digital learning behavior?",
        "Which password and security habits are effective?",
        "How do digital interruptions affect performance?",
        "How do smartphone notifications affect digital well-being?",
      ],
      limitations:
        "Fast-moving research field; many studies relate to specific platforms or age groups.",
    },
    fr: {
      name: "Technologie & Vie numérique",
      description: "Questions sur les habitudes numériques, les outils et leur effet sur le quotidien et la performance.",
      examples: [
        "Comment les réseaux sociaux influencent-ils la concentration et le bien-être ?",
        "Comment l'utilisation d'outils d'IA influence-t-elle le comportement d'apprentissage numérique ?",
        "Quelles habitudes en matière de mots de passe et de sécurité sont efficaces ?",
        "Comment les interruptions numériques influencent-elles la performance ?",
        "Comment les notifications sur smartphone influencent-elles le bien-être numérique ?",
      ],
      limitations:
        "Domaine de recherche en évolution rapide ; de nombreuses études portent sur des plateformes ou tranches d'âge spécifiques.",
    },
  },
];

export function getTopic(slug: string): Topic | undefined {
  return topics.find((topic) => topic.slug === slug);
}

export function topicCopy(topic: Topic, locale: Locale): TopicCopy {
  return topic[locale];
}

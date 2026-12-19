import type { Locale } from "@/lib/i18n/config";
import type { EvidenceVerdict } from "@/lib/reports/evidence-verdict";

export type { Locale } from "@/lib/i18n/config";

export interface EvidenceCheckSource {
  citation: string;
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
        citation:
          "Shih-Hao Wu, Kuan-Lin Chen, Chin Hsu, Hang-Cheng Chen, Jianyu Chen, Sheng-Yan Yu, Yi-Jie Shiu (2022). Creatine Supplementation for Muscle Growth: A Scoping Review of Randomized Clinical Trials from 2012 to 2021. Nutrients.",
        sourceUrl: "https://doi.org/10.3390/nu14061255",
      },
      {
        citation:
          "Huang H, Zhang H, Fan M, Wang L, Li Y (2027). Exercise combined with creatine supplementation for skeletal muscle hypertrophy: mechanistic basis, nutritional context, and applications. Critical Reviews in Food Science and Nutrition.",
        sourceUrl: "https://doi.org/10.1080/10408398.2026.2742761",
      },
      {
        citation:
          "D. G. Burke, Darren Glenn Candow, Philip David Chilibeck, Lauren MacNeil, Brian D. Roy, Mark Andrew Tarnopolsky, Tim N. Ziegenfuss (2008). Effect of Creatine Supplementation and Resistance-Exercise Training on Muscle Insulin-Like Growth Factor in Young Adults. International Journal of Sport Nutrition and Exercise Metabolism.",
        sourceUrl: "https://doi.org/10.1123/ijsnem.18.4.389",
      },
    ],
    de: {
      question: "Hilft Kreatin beim Muskelaufbau?",
      shortAnswer:
        "Mehrere kontrollierte Studien und eine systematische Übersichtsarbeit zeigen, dass Kreatin in Kombination mit Krafttraining den Muskelaufbau bei gesunden, trainierenden Erwachsenen unterstützen kann – unter anderem über eine Zunahme muskelbezogener Wachstumsfaktoren. Die Wirkung fällt jedoch nicht bei allen Personen gleich aus. Die hier zitierten Quellen stammen aus Studien an trainierenden Erwachsenen; für andere Bevölkerungsgruppen trifft dieser Eintrag keine eigene Aussage.",
      keyLimitation:
        "Das Ausmass der Wirkung unterscheidet sich zwischen Personen und hängt unter anderem vom Trainingsreiz ab – nicht jede Person profitiert im gleichen Mass. Mehrere der eingeschlossenen Studien sind älter oder messen primär biochemische Marker statt direkt gemessenen Muskelzuwachs.",
    },
    en: {
      question: "Does creatine help with muscle growth?",
      shortAnswer:
        "Several controlled studies and a systematic review show that creatine, combined with resistance training, can support muscle growth in healthy, training adults — partly through increases in muscle-related growth factors. The effect is not the same for everyone, though. The sources cited here come from studies on training adults; this entry makes no claim for other population groups.",
      keyLimitation:
        "The size of the effect differs between individuals and depends, among other things, on the training stimulus — not everyone benefits to the same degree. Several of the included studies are older or primarily measure biochemical markers rather than directly measured muscle growth.",
    },
    fr: {
      question: "La créatine aide-t-elle à la prise de masse musculaire ?",
      shortAnswer:
        "Plusieurs études contrôlées et une revue systématique montrent que la créatine, associée à un entraînement en résistance, peut favoriser la prise de masse musculaire chez des adultes en bonne santé qui s'entraînent — notamment via une augmentation de facteurs de croissance liés au muscle. L'effet n'est toutefois pas le même pour tout le monde. Les sources citées ici proviennent d'études menées chez des adultes qui s'entraînent ; cet article ne fait aucune affirmation pour d'autres groupes de population.",
      keyLimitation:
        "L'ampleur de l'effet varie d'une personne à l'autre et dépend notamment du stimulus d'entraînement — tout le monde n'en profite pas dans la même mesure. Plusieurs des études incluses sont plus anciennes ou mesurent surtout des marqueurs biochimiques plutôt que la croissance musculaire mesurée directement.",
    },
  },
];

export function getEvidenceCheck(slug: string): EvidenceCheck | undefined {
  return evidenceChecks.find((check) => check.slug === slug);
}

export function evidenceCheckCopy(check: EvidenceCheck, locale: Locale): EvidenceCheckCopy {
  return check[locale];
}

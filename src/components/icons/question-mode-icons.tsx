import { IconBase, type IconProps } from "./icon-base";

/**
 * One icon per QuestionModeSelector tab — same shared line-icon language as
 * process-step-icons.tsx (methodology page), kept as its own small set
 * since these mean something different in this context (an entry mode, not
 * a pipeline stage) even where a shape might otherwise overlap.
 */

/** "Eigene Frage stellen" — a speech bubble with a question mark. */
export function OwnQuestionIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 5.5h16a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1H9l-4.5 4V16H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z" />
      <path d="M9.8 9.3a2.2 2.2 0 1 1 3.1 2c-.8.4-1.4 1-1.4 1.9" />
      <circle cx="11.5" cy="15.7" r="0.1" fill="currentColor" stroke="currentColor" strokeWidth={1.8} />
    </IconBase>
  );
}

/** "Frage per Formular bauen" — two labeled fields stacked, like a short form. */
export function TemplateFormIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.5" y="4.5" width="17" height="6" rx="1.5" />
      <rect x="3.5" y="13.5" width="17" height="6" rx="1.5" />
      <path d="M7 7.5h4M7 16.5h6" />
    </IconBase>
  );
}

/** "Hast du schon eine Studie?" — a document with a magnifying glass. */
export function StudyLookupIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 3.5h8l4 4V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" />
      <path d="M14 3.5V7.5h4" />
      <circle cx="10.5" cy="13.5" r="2.5" />
      <line x1="12.3" y1="15.3" x2="14.5" y2="17.5" />
    </IconBase>
  );
}

/** "Aussage prüfen" — a shield with a checkmark (verification). */
export function ClaimAuditIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </IconBase>
  );
}

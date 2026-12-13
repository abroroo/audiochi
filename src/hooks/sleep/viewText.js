/**
 * The pure view layer, re-exported for components: they import only from src/hooks/sleep
 * (10, "Dependency rules"), and these are plain functions and words, no engine state.
 */
export {
  CLASS_META,
  CLIP_FILTERS,
  CLIP_PAGE,
  BAND_ORDER,
  BAND_LABELS,
  DISCLAIMER,
  PLATFORM_HELP,
  RETENTION_CHOICES,
  DELETE_WORD,
  PERSON_INPUT_MAX,
  RELATION_CHOICES,
  VERDICT_TEXT,
  confirmsDelete,
  featureName,
  holdLabel,
  progress as onboardingProgress,
} from "../../sleep/view";

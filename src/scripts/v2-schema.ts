export type V2FunctionalImpact =
  | "No impact"
  | "Managed with extra effort"
  | "Reduced or postponed activities"
  | "Unable to manage essential activities"
  | "";

export type V2ImmediateEffect =
  | "Noticeably better"
  | "Slightly better"
  | "No noticeable change"
  | "Felt worse"
  | "Not sure"
  | "";

export interface V2Meal {
  id: string;
  time: string;
  note: string;
  ingredients: string;
  portions: string;
  calories: number | "";
  proteinGrams: number | "";
  carbohydrateGrams: number | "";
  fatGrams: number | "";
  confidence: string;
  confirmedAt: string;
}

export type V2BioLightDuration = 10 | 20 | 30 | 40 | 60 | "";

export interface V2DailyEntry {
  schemaVersion: 1;
  date: string;
  entryStatus: "draft" | "complete";
  physicalFatigue: number | "";
  cognitiveDifficulty: number | "";
  functionalImpact: V2FunctionalImpact;
  notes: string;
  bioLightFullSpectrum: boolean;
  bioLightBrightness: string;
  /** First BioLight session; older records have no start time or second session. */
  bioLightDurationMinutes: V2BioLightDuration;
  bioLightTime: string;
  bioLightInfrared: boolean;
  bioLightEffect: V2ImmediateEffect;
  bioLightSecondFullSpectrum: boolean;
  bioLightSecondInfrared: boolean;
  bioLightSecondTime: string;
  bioLightSecondDurationMinutes: V2BioLightDuration;
  bioLightSecondEffect: V2ImmediateEffect;
  vagustimDaytime: boolean;
  vagustimDaytimeEffect: V2ImmediateEffect;
  vagustimEvening: boolean;
  /** QUVIVIQ 25 mg taken on this evening; absent in older records means unknown. */
  quviviqTaken?: boolean;
  quviviqTime: string;
  /** Preserve the earlier checkbox if present; false never establishes company. */
  spentEveningAlone?: boolean;
  eveningCompany: "" | "Spent the evening alone" | "Spent the evening with Keith" | "Spent the evening with someone else";
  eveningForMyself: "" | "Meditation" | "Journaling" | "Relaxing music and doing nothing" | "Reading" | "Using Sensate" | "Other";
  eveningExperience: "" | "Calm" | "Enjoyable / connected" | "Triggered" | "Argument / conflict" | "Anxious" | "Restless" | "Draining" | "Mixed" | "Other";
  eveningNotes: string;
  meals: V2Meal[];
  updatedAt: string;
}

export const functionalImpactOptions: V2FunctionalImpact[] = [
  "No impact",
  "Managed with extra effort",
  "Reduced or postponed activities",
  "Unable to manage essential activities"
];

export const immediateEffectOptions: V2ImmediateEffect[] = [
  "Noticeably better",
  "Slightly better",
  "No noticeable change",
  "Felt worse",
  "Not sure"
];

export function createEmptyV2Entry(date: string): V2DailyEntry {
  return {
    schemaVersion: 1,
    date,
    entryStatus: "draft",
    physicalFatigue: "",
    cognitiveDifficulty: "",
    functionalImpact: "",
    notes: "",
    bioLightFullSpectrum: false,
    bioLightBrightness: "",
    bioLightDurationMinutes: "",
    bioLightTime: "",
    bioLightInfrared: false,
    bioLightEffect: "",
    bioLightSecondFullSpectrum: false,
    bioLightSecondInfrared: false,
    bioLightSecondTime: "",
    bioLightSecondDurationMinutes: "",
    bioLightSecondEffect: "",
    vagustimDaytime: false,
    vagustimDaytimeEffect: "",
    vagustimEvening: false,
    quviviqTime: "",
    eveningCompany: "",
    eveningForMyself: "",
    eveningExperience: "",
    eveningNotes: "",
    meals: [],
    updatedAt: ""
  };
}

export function normaliseV2Entry(value: Partial<V2DailyEntry> & Pick<V2DailyEntry, "date">): V2DailyEntry {
  return {
    ...createEmptyV2Entry(value.date), ...value, schemaVersion: 1,
    eveningCompany: value.eveningCompany ?? (value.spentEveningAlone === true ? "Spent the evening alone" : "")
  };
}


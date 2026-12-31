import { getV2Entry, saveV2Entry } from "./db";
import { createEmptyV2Entry, normaliseV2Entry, moodSummary, type V2DailyEntry, type V2BioLightDuration } from "./v2-schema";
import { DraftJournal } from "./v2-journal";
import { initMealPhotos } from "./meal-photos";
import { refreshOptionalFields } from "./capacity-ui";

const form = document.querySelector<HTMLFormElement>("#v2-entry-form")!;
const status = document.querySelector<HTMLElement>("#v2-autosave-status")!;
const localToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
let entry = createEmptyV2Entry(localToday());
let loading = true;
let timer: number | undefined;
const journal = new DraftJournal(localStorage, saveV2Entry, "pos-v2-draft:", entry => entry.date);
try {
  const legacyKey = "personal-operating-system-v2-pending-draft";
  const legacy = localStorage.getItem(legacyKey);
  if (legacy) {
    const draft = normaliseV2Entry(JSON.parse(legacy));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) throw new Error("Invalid legacy draft date");
    if (!journal.read(draft.date)) journal.stage(draft);
    localStorage.removeItem(legacyKey);
  }
} catch { /* Preserve unreadable older drafts for manual recovery. */ }
const setStatus = (text: string) => { status.textContent = text; };
const photos = initMealPhotos();
export const hasPendingV2 = () => journal.hasPending();

const isChecked = (name: string) => form.querySelector<HTMLInputElement>('[name="' + name + '"]')?.checked === true;
const anyChecked = (names: string | undefined) => (names ?? "").split(" ").filter(Boolean).some(isChecked);

function effects() {
  form.querySelectorAll<HTMLElement>("[data-show-for-any]").forEach(field => {
    field.hidden = !anyChecked(field.dataset.showForAny);
  });
  form.querySelectorAll<HTMLElement>("[data-effect-for-any]").forEach(field => {
    const checked = anyChecked(field.dataset.effectForAny);
    field.hidden = !checked;
    if (!checked) field.querySelector<HTMLSelectElement>("select")!.value = "";
  });
  form.querySelectorAll<HTMLElement>("[data-show-for]").forEach(field => {
    field.hidden = !form.querySelector<HTMLInputElement>('[name="' + field.dataset.showFor + '"]')?.checked;
  });
  form.querySelectorAll<HTMLElement>("[data-effect-for]").forEach(field => {
    const checked = form.querySelector<HTMLInputElement>('[name="' + field.dataset.effectFor + '"]')?.checked;
    field.hidden = !checked;
    if (!checked) field.querySelector<HTMLSelectElement>("select")!.value = "";
  });
}
function updateMoodSummary(value: V2DailyEntry) {
  const summary = moodSummary(value);
  const display = form.querySelector<HTMLElement>("#v2-mood-average")!;
  display.textContent = summary.count
    ? `Mood average: ${Number(summary.average).toFixed(1)}/10 (from ${summary.count} of 3 ratings)`
    : "Mood average: not recorded";
}

function collect(): V2DailyEntry {
  const result = structuredClone(entry);
  for (const field of form.elements) {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) continue;
    const key = field.name as keyof V2DailyEntry;
    if (!key || key === "date") continue;
    if (field instanceof HTMLInputElement && field.type === "checkbox") (result[key] as boolean) = field.checked;
    else if (key === "bioLightDurationMinutes" || key === "bioLightSecondDurationMinutes") {
      const minutes = Number(field.value);
      result[key] = [10, 20, 30, 40, 60].includes(minutes) ? minutes as V2BioLightDuration : "";
    } else if (key === "physicalFatigue" || key === "cognitiveDifficulty" || key === "moodMorning" || key === "moodAfternoon" || key === "moodEvening") {
      result[key] = field.value === "" ? "" : Number(field.value);
    } else (result[key] as string) = field.value;
  }
  if (!result.quviviqTaken) result.quviviqTime = "";
  result.updatedAt = new Date().toISOString();
  return normaliseV2Entry(result);
}
export async function flushV2() {
  window.clearTimeout(timer);
  if (!journal.hasPending()) return;
  try {
    await journal.flush();
    setStatus("Saved");
  } catch {
    setStatus("Save needs retrying. This browser keeps a recovery draft.");
    throw new Error("Unable to finish saving yet.");
  }
}
export async function loadV2(date: string) {
  loading = true;
  form.inert = true;
  try {
    const stored = await getV2Entry(date);
    entry = normaliseV2Entry(journal.read(date) ?? stored ?? createEmptyV2Entry(date));
    for (const field of form.elements) {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) continue;
      const key = field.name as keyof V2DailyEntry;
      if (!key || key === "date") continue;
      if (field instanceof HTMLInputElement && field.type === "checkbox") field.checked = entry[key] === true;
      else field.value = String(entry[key] ?? "");
    }
    effects();
    updateMoodSummary(entry);
    const second = form.querySelector<HTMLDetailsElement>("#v2-biolight-second");
    if (second) second.open = Boolean(entry.bioLightSecondFullSpectrum || entry.bioLightSecondInfrared || entry.bioLightSecondTime || entry.bioLightSecondDurationMinutes);
    setStatus(stored ? "Saved" : "Autosaves as I go");
    photos.showDate(date);
    refreshOptionalFields();
  } finally {
    loading = false;
    form.inert = false;
  }
}
function changed(event: Event) {
  if (loading) return;
  const target = event.target;
  // Clear timing only when the final mode checkbox for that session is explicitly unticked.
  const clearTiming = (names: string[], time: string, duration: string) => {
    if (target instanceof HTMLInputElement && names.includes(target.name) && !names.some(isChecked)) {
      for (const name of [time, duration]) {
        const field = form.elements.namedItem(name);
        if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = "";
      }
    }
  };
  clearTiming(["bioLightFullSpectrum", "bioLightInfrared"], "bioLightTime", "bioLightDurationMinutes");
  clearTiming(["bioLightSecondFullSpectrum", "bioLightSecondInfrared"], "bioLightSecondTime", "bioLightSecondDurationMinutes");
  effects();
  entry = collect();
  updateMoodSummary(entry);
  // Autosave is not a declaration that every protocol has been answered.
  // Keep unchecked sessions unknown instead of automatically calling them missed.
  entry.entryStatus = "draft";
  try { journal.stage(entry); } catch { setStatus("Browser recovery storage is full. Keep this page open while saving."); }
  window.clearTimeout(timer);
  setStatus("Saving...");
  timer = window.setTimeout(() => { void flushV2().catch(() => {}); }, 450);
}
form.addEventListener("input", changed);
form.addEventListener("change", changed);
form.addEventListener("submit", event => event.preventDefault());


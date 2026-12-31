import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyV2Entry, functionalImpactOptions, immediateEffectOptions, moodSummary, normaliseV2Entry } from "../src/scripts/v2-schema.ts";

test("V2 entries start unanswered rather than implying no intervention", () => {
  const entry = createEmptyV2Entry("2026-11-04");

  assert.equal(entry.physicalFatigue, "");
  assert.equal(entry.cognitiveDifficulty, "");
  assert.equal(entry.functionalImpact, "");
  assert.equal(entry.entryStatus, "draft");
  assert.equal(entry.bioLightFullSpectrum, false);
  assert.equal(entry.bioLightEffect, "");
  assert.equal(entry.bioLightDurationMinutes, "");
  assert.equal(entry.vagustimDaytimeEffect, "");
});

test("short BioLight sessions retain their actual duration without inventing old durations", () => {
  const older = normaliseV2Entry({date: "2026-11-04", bioLightFullSpectrum: true, bioLightBrightness: "8", entryStatus: "complete"});
  assert.equal(older.bioLightDurationMinutes, "");
  assert.equal(older.bioLightBrightness, "8");
  assert.equal(older.entryStatus, "complete");
  for (const minutes of [10, 20, 30, 40, 60] as const) {
    const saved = normaliseV2Entry({...older, bioLightDurationMinutes: minutes});
    assert.equal(normaliseV2Entry(JSON.parse(JSON.stringify(saved))).bioLightDurationMinutes, minutes);
    assert.equal(saved.bioLightBrightness, "8");
  }
});

test("V2 normalisation preserves explicit zero scores and unchecked protocol states", () => {
  const entry = normaliseV2Entry({
    date: "2026-11-04",
    physicalFatigue: 0,
    cognitiveDifficulty: 0,
    functionalImpact: "No impact",
    entryStatus: "complete",
    bioLightFullSpectrum: false,
    vagustimDaytime: true,
    vagustimDaytimeEffect: "No noticeable change"
  });

  assert.equal(entry.physicalFatigue, 0);
  assert.equal(entry.cognitiveDifficulty, 0);
  assert.equal(entry.bioLightFullSpectrum, false);
  assert.equal(entry.entryStatus, "complete");
  assert.equal(entry.vagustimDaytime, true);
  assert.equal(entry.vagustimDaytimeEffect, "No noticeable change");
});

test("evening observations survive storage and leave historical activities unanswered", () => {
  const older = normaliseV2Entry({date: "2026-11-04", notes: "Existing note"});
  assert.equal(older.eveningForMyself, "");
  assert.equal(older.eveningCompany, "");
  assert.equal(older.eveningNotes, "");
  assert.equal(older.eveningExperience, "");
  // An activity is independent of being alone: company must not erase self-care.
  const saved = normaliseV2Entry(JSON.parse(JSON.stringify({
    ...older, eveningCompany: "Spent the evening with Keith", eveningForMyself: "Using Sensate", eveningNotes: "A quiet evening"
  })));
  assert.equal(saved.eveningForMyself, "Using Sensate");
  assert.equal(saved.notes, "Existing note");
  assert.equal(saved.eveningCompany, "Spent the evening with Keith");
  assert.equal(saved.eveningNotes, "A quiet evening");
  assert.equal(normaliseV2Entry({date: older.date, spentEveningAlone: true}).eveningCompany, "Spent the evening alone");
  assert.equal(normaliseV2Entry({date: older.date, spentEveningAlone: false}).eveningCompany, "");
  assert.equal(normaliseV2Entry({...saved, spentEveningAlone: true}).eveningCompany, "Spent the evening with Keith");
});

test("evening experience is optional and retained without company or activity answers", () => {
  for (const eveningExperience of ["Calm", "Enjoyable / connected", "Triggered", "Argument / conflict", "Anxious", "Restless", "Draining", "Mixed", "Other"] as const) {
    const entry = normaliseV2Entry(JSON.parse(JSON.stringify({date: "2026-11-14", eveningExperience})));
    assert.equal(entry.eveningExperience, eveningExperience);
    assert.equal(entry.eveningCompany, "");
    assert.equal(entry.eveningForMyself, "");
  }
});

test("V2 option lists match the agreed low-burden questionnaire", () => {
  assert.deepEqual(functionalImpactOptions, [
    "No impact",
    "Managed with extra effort",
    "Reduced or postponed activities",
    "Unable to manage essential activities"
  ]);
  assert.deepEqual(immediateEffectOptions, [
    "Noticeably better",
    "Slightly better",
    "No noticeable change",
    "Felt worse",
    "Not sure"
  ]);
});


test("sleep medication preserves unknown history and recorded use with its evening time", () => {
  const old = normaliseV2Entry({ date: "2026-11-26" });
  assert.equal(old.quviviqTaken, undefined);
  assert.equal(old.quviviqTime, "");
  const taken = normaliseV2Entry(JSON.parse(JSON.stringify({
    ...createEmptyV2Entry("2026-12-03"), quviviqTaken: true, quviviqTime: "21:30"
  })));
  assert.equal(taken.date, "2026-12-03");
  assert.equal(taken.quviviqTaken, true);
  assert.equal(taken.quviviqTime, "21:30");
  const notTaken = normaliseV2Entry({ date: "2026-12-04", quviviqTaken: false });
  assert.equal(notTaken.quviviqTaken, false);
  assert.equal(notTaken.quviviqTime, "");
});

test("two independent BioLight sessions preserve recorded times, durations and effects", () => {
  const legacy = normaliseV2Entry({ date: "2026-11-04", bioLightFullSpectrum: true, bioLightDurationMinutes: 20, bioLightInfrared: true });
  assert.equal(legacy.bioLightTime, "");
  assert.equal(legacy.bioLightSecondFullSpectrum, false);
  assert.equal(legacy.bioLightSecondInfrared, false);
  assert.equal(legacy.bioLightSecondTime, "");
  assert.equal(legacy.bioLightSecondDurationMinutes, "");
  assert.equal(legacy.bioLightDurationMinutes, 20);
  const saved = normaliseV2Entry(JSON.parse(JSON.stringify({
    ...legacy, bioLightTime: "07:10", bioLightDurationMinutes: 30, bioLightEffect: "Slightly better",
    bioLightSecondFullSpectrum: false, bioLightSecondInfrared: true,
    bioLightSecondTime: "17:45", bioLightSecondDurationMinutes: 30, bioLightSecondEffect: "No noticeable change"
  })));
  assert.equal(saved.bioLightTime, "07:10");
  assert.equal(saved.bioLightDurationMinutes, 30);
  assert.equal(saved.bioLightEffect, "Slightly better");
  assert.equal(saved.bioLightSecondInfrared, true);
  assert.equal(saved.bioLightSecondTime, "17:45");
  assert.equal(saved.bioLightSecondDurationMinutes, 30);
  assert.equal(saved.bioLightSecondEffect, "No noticeable change");
});

test("mood ratings start blank on new and historical entries", () => {
  for (const entry of [createEmptyV2Entry("2026-12-31"), normaliseV2Entry({ date: "2026-11-04", physicalFatigue: 5 })]) {
    assert.equal(entry.moodMorning, "");
    assert.equal(entry.moodAfternoon, "");
    assert.equal(entry.moodEvening, "");
    assert.equal(entry.moodAverage, "");
    assert.deepEqual(moodSummary(entry), { average: "", count: 0 });
  }
});

test("mood average preserves zero and excludes missing periods", () => {
  const morning = normaliseV2Entry({ date: "2026-12-31", moodMorning: 0 });
  assert.deepEqual(moodSummary(morning), { average: 0, count: 1 });
  const afternoon = normaliseV2Entry({ ...morning, moodAfternoon: 9 });
  assert.equal(afternoon.moodAverage, 4.5);
  assert.deepEqual(moodSummary(afternoon), { average: 4.5, count: 2 });
  const saved = normaliseV2Entry(JSON.parse(JSON.stringify({ ...afternoon, moodEvening: 8 })));
  assert.equal(saved.moodMorning, 0);
  assert.equal(saved.moodAfternoon, 9);
  assert.equal(saved.moodEvening, 8);
  assert.equal(saved.moodAverage, 5.7);
  const cleared = normaliseV2Entry({ ...saved, moodAfternoon: "" });
  assert.deepEqual(moodSummary(cleared), { average: 4, count: 2 });
  assert.equal(cleared.moodAverage, 4);
});

test("mood normalization recomputes derived values and rejects invalid scores", () => {
  const entry = normaliseV2Entry({ date: "2026-12-31", moodMorning: -1, moodAfternoon: 11, moodEvening: 5.5, moodAverage: 7, physicalFatigue: 6, notes: "Existing note" });
  assert.equal(entry.moodMorning, "");
  assert.equal(entry.moodAfternoon, "");
  assert.equal(entry.moodEvening, "");
  assert.equal(entry.moodAverage, "");
  assert.equal(entry.physicalFatigue, 6);
  assert.equal(entry.notes, "Existing note");
});

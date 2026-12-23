import assert from "node:assert/strict";
import { test } from "node:test";
import { daysBetween, formatHours, parseHours, weekStart } from "../src/lib/dates.ts";
import { can, mayDecide, mayManage, seesAllProjects, TEAM_IDS, type TeamId } from "../src/lib/teams.ts";

const person = (...teams: TeamId[]) => ({ id: 1, teams });

test("only the right teams see money and staff records", () => {
  const see = (area: Parameters<typeof can>[1]) => TEAM_IDS.filter((t) => can(person(t), area));
  assert.deepEqual(see("money"), ["leadership", "finance"]);
  assert.deepEqual(see("people"), ["leadership", "people"]);
  assert.deepEqual(see("company"), ["leadership"]);
  assert.deepEqual(see("prices"), ["leadership", "sales", "projects", "finance"]);
  assert.equal(seesAllProjects(person("engineering", "design", "quality")), false);
});

test("two teams add up", () => {
  assert.equal(can(person("engineering", "sales"), "leads"), true);
  assert.equal(can(person("engineering", "sales"), "money"), false);
});

test("the People team can't give itself or others access to money or leadership", () => {
  const hr = person("people");
  assert.equal(mayManage(hr, ["engineering", "sales"]), true);
  for (const team of ["leadership", "finance", "people"] as const) assert.equal(mayManage(hr, ["design", team]), false);
  assert.equal(mayManage(person("finance"), ["design"]), false);
  assert.equal(mayManage(person("leadership"), ["leadership"]), true);
});

test("nobody approves their own request, except Leadership", () => {
  assert.equal(mayDecide(person("finance"), "money", 1), false);
  assert.equal(mayDecide(person("finance"), "money", 2), true);
  assert.equal(mayDecide(person("finance"), "people", 2), false);
  assert.equal(mayDecide(person("leadership"), "money", 1), true);
});

test("hours are read as people write them", () => {
  assert.deepEqual(["2", "1.5", "1,5", "1:30", "0:05"].map(parseHours), [120, 90, 90, 90, 5]);
  assert.deepEqual(["", "0", "-1", "25", "1:75", "two"].map(parseHours), [null, null, null, null, null, null]);
  assert.deepEqual([90, 60, 5, 0].map(formatHours), ["1h 30m", "1h", "5m", "0h"]);
});

test("weeks start on Monday and day counts include both ends", () => {
  assert.equal(weekStart("2026-12-23"), "2026-12-21");
  assert.equal(weekStart("2026-12-27"), "2026-12-21");
  assert.equal(weekStart("2026-12-21"), "2026-12-21");
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 2);
});

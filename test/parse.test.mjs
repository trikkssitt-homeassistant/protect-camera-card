// Tests for event parsing and time formatting.
// Run with: node --test test/
//
// The fixtures mirror titles produced by the UniFi Protect integration's media source.
// If the integration changes its title format, these tests document what the card expects.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadCard() {
  const src = readFileSync(new URL("../dist/protect-camera-card.js", import.meta.url), "utf8");
  const registry = new Map();
  const ctx = {
    HTMLElement: class {},
    customElements: {
      get: (n) => registry.get(n),
      define: (n, c) => registry.set(n, c),
    },
    console: { info() {}, warn() {}, log() {} },
    Date,
    Intl,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return {
    ...registry.get("protect-camera-card")._internals,
    events: registry.get("protect-events-card")?._internals,
  };
}

const { parseEvent, fmtTime, pickLang, I18N, events } = loadCard();

// 0x67300000 = 1731198976 s
const ID = "67300000aaaaaaaaaaaaaaaa";
const item = (title) => ({
  media_content_id: `media-source://unifiprotect/nvr1:event:${ID}`,
  title,
  thumbnail: "/api/thumb",
});

test("timestamp is read from the ObjectId", () => {
  assert.equal(parseEvent(item("Motion Event")).ts, 0x67300000 * 1000);
});

test("ring event", () => {
  const ev = parseEvent(item("13:05:10 3s Ring Event"), I18N.en);
  assert.equal(ev.kind, "ring");
  assert.equal(ev.label, "Doorbell");
  assert.equal(ev.recognized, true);
});

test("motion event", () => {
  const ev = parseEvent(item("13:05:10 12s Motion Event"), I18N.nb);
  assert.equal(ev.kind, "motion");
  assert.equal(ev.label, "Bevegelse");
  assert.equal(ev.duration, "12s");
  assert.equal(ev.clock, "13:05");
});

test("object detection, several objects, first decides kind", () => {
  const ev = parseEvent(item("13:05:10 1m 4s Object Detection - vehicle, license plate"), I18N.nb);
  assert.equal(ev.kind, "vehicle");
  assert.equal(ev.label, "Kjøretøy, Skilt");
  assert.equal(ev.duration, "1m 4s");
});

test("object detection in English capitalises raw names", () => {
  const ev = parseEvent(item("Object Detection - person"), I18N.en);
  assert.equal(ev.kind, "person");
  assert.equal(ev.label, "Person");
});

test("audio detection", () => {
  const ev = parseEvent(item("Audio Detection - smoke, baby cry"), I18N.nb);
  assert.equal(ev.kind, "audio");
  assert.equal(ev.label, "Lyd: Røykvarsler, Babygråt");
});

test("unknown title is flagged as not recognized", () => {
  const ev = parseEvent(item("Something new from Protect"), I18N.en);
  assert.equal(ev.kind, "other");
  assert.equal(ev.recognized, false);
});

test("non-ObjectId id gives no timestamp", () => {
  const ev = parseEvent({ media_content_id: "x:abc", title: "Motion Event" });
  assert.equal(ev.ts, null);
});

test("fmtTime: today, yesterday, older", () => {
  const now = new Date(2026, 10, 12, 10, 0);
  const at = (d, h) => ({ ts: new Date(2026, 10, d, h, 30).getTime() });
  assert.match(fmtTime(at(12, 8), I18N.en, "en-GB", now), /^08:30$/);
  assert.match(fmtTime(at(11, 23), I18N.nb, "nb-NO", now), /^i går 23:30$/);
  assert.doesNotMatch(fmtTime(at(9, 8), I18N.en, "en-GB", now), /yesterday/);
});

test("pickLang", () => {
  assert.equal(pickLang({}, { locale: { language: "nb" } }), "nb");
  assert.equal(pickLang({}, { locale: { language: "nn" } }), "nb");
  assert.equal(pickLang({}, { locale: { language: "de" } }), "en");
  assert.equal(pickLang({ language: "en" }, { locale: { language: "nb" } }), "en");
  assert.equal(pickLang({}, undefined), "en");
});

const { startView, KIND_ICONS } = loadCard();
const cams = [
  { key: "c0", entity: "camera.driveway_medium", live_entity: "camera.driveway_medium" },
  { key: "c1", entity: "camera.frontdoor_medium", live_entity: "camera.frontdoor_high" },
];

test("startView: overview by default", () => {
  assert.deepEqual({ ...startView({}, cams) }, { name: "overview" });
});

test("startView: start_camera alone opens that camera live", () => {
  assert.equal(startView({ start_camera: "camera.frontdoor_medium" }, cams).key, "c1");
  assert.equal(startView({ start_camera: "camera.frontdoor_medium", start_view: "live" }, cams).name, "camera");
});

test("startView: start_camera also matches live_entity", () => {
  assert.equal(startView({ start_camera: "camera.frontdoor_high" }, cams).key, "c1");
});

test("startView: live without start_camera uses the first camera", () => {
  assert.equal(startView({ start_view: "live" }, cams).key, "c0");
});

test("startView: explicit overview wins over start_camera", () => {
  assert.equal(startView({ start_view: "overview", start_camera: "camera.frontdoor_medium" }, cams).name, "overview");
});

test("startView: unknown camera or view throws", () => {
  assert.throws(() => startView({ start_camera: "camera.nope" }, cams), /camera\.nope/);
  assert.throws(() => startView({ start_view: "grid" }, cams), /grid/);
});

test("every event kind has an icon", () => {
  for (const k of Object.keys(I18N.en.kinds)) assert.match(KIND_ICONS[k], /^mdi:/);
});

const { cameraFromVideoUrl } = loadCard();

test("cameraFromVideoUrl: camera id from a resolved event clip URL", () => {
  assert.equal(
    cameraFromVideoUrl("/api/unifiprotect/video/nvr1/cam42/2026-11-18T10:00:00+01:00/2026-11-18T10:00:12+01:00?authSig=x"),
    "cam42"
  );
});

test("cameraFromVideoUrl: event proxy URL and junk give null", () => {
  assert.equal(cameraFromVideoUrl("/api/unifiprotect/video/nvr1/67300000aaaaaaaaaaaaaaaa"), null);
  assert.equal(cameraFromVideoUrl(undefined), null);
});

// protect-events-card

test("events card is registered", () => {
  assert.ok(events, "protect-events-card should be defined");
  assert.equal(events.EVENTS_DEFAULTS.count, 3);
});

const evs = (...kinds) => kinds.map((kind, i) => ({ id: `e${i}`, kind }));

test("pickRecent keeps order and stops at count", () => {
  const out = events.pickRecent(evs("person", "motion", "ring", "vehicle"), { count: 2 });
  assert.deepEqual(Array.from(out, (e) => e.id), ["e0", "e1"]);
});

test("pickRecent drops excluded kinds", () => {
  const out = events.pickRecent(evs("audio", "person", "audio", "ring"), { count: 3, exclude: ["audio"] });
  assert.deepEqual(Array.from(out, (e) => e.id), ["e1", "e3"]);
});

test("pickRecent filters by camera, keeps events whose camera is still unknown", () => {
  const cams = { e0: "camA", e1: "camB", e2: null, e3: undefined, e4: "camA" };
  const out = events.pickRecent(evs("person", "person", "person", "person", "person"), {
    count: 5,
    allowed: new Set(["camA"]),
    cameraOf: (id) => cams[id],
  });
  assert.deepEqual(Array.from(out, (e) => e.id), ["e0", "e3", "e4"]);
});

test("pickRecent handles missing input", () => {
  assert.deepEqual(Array.from(events.pickRecent(null)), []);
});

// The list layout shows more rows than the thumbnail row by default; an explicit count wins.
test("eventsConfig: list shows 10 rows by default, thumbnails 3, count overrides", () => {
  assert.equal(events.eventsConfig({}).count, 3);
  assert.equal(events.eventsConfig({ layout: "list" }).count, 10);
  assert.equal(events.eventsConfig({ layout: "list", count: 5 }).count, 5);
  assert.equal(events.eventsConfig({ layout: "thumbnails", count: 4 }).count, 4);
});

test("eventsConfig: rejects an unknown layout", () => {
  assert.throws(() => events.eventsConfig({ layout: "grid" }), /layout must be thumbnails or list/);
});

// The time column widens only when a row says "yesterday", so today's list stays compact.
test("timeColumn: wide only for times longer than HH:MM", () => {
  assert.equal(events.timeColumn(["12:52", "09:01"]), "3.5em");
  assert.equal(events.timeColumn(["12:52", "i går 23:10"]), "7.5em");
  assert.equal(events.timeColumn([]), "3.5em");
});

// The two cards named the same setting differently; each now accepts the other's name.
test("eventsConfig: accepts events_layout as an alias for layout", () => {
  const c = events.eventsConfig({ events_layout: "list" });
  assert.equal(c.layout, "list");
  assert.equal(c.count, 10);
  assert.equal("events_layout" in c, false);
});

test("withLayout: own key wins over the alias, bad values are rejected", () => {
  assert.equal(events.withLayout({ layout: "thumbnails", events_layout: "list" }, "layout").layout, "thumbnails");
  assert.equal(events.withLayout({ layout: "list" }, "events_layout").events_layout, "list");
  assert.throws(() => events.withLayout({ events_layout: "grid" }, "layout"), /events_layout must be/);
});

test("unknownKeys: reports misspelt options, not keys Home Assistant adds", () => {
  const cfg = { type: "custom:protect-events-card", grid_options: {}, visibility: [], count: 4, cuont: 4 };
  assert.deepEqual(Array.from(events.unknownKeys(cfg, events.EVENTS_CARD_KEYS)), ["cuont"]);
});

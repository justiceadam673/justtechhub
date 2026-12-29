import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { INDUSTRIES, SERVICES } from "../src/lib/offer.ts";
import { lines, pictureType, STARTER_WORK, WORK_REFRESH } from "../src/lib/work.ts";

const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

test("a picture is known by what is in the file", () => {
  assert.equal(pictureType(bytes("\xff\xd8\xff\xe0")), "image/jpeg");
  assert.equal(pictureType(bytes("\x89PNG\r\n\x1a\n....")), "image/png");
  assert.equal(pictureType(bytes("RIFF\x00\x00\x00\x00WEBPVP8 ")), "image/webp");
  assert.equal(pictureType(bytes("<svg onload=alert(1)>")), null);
  assert.equal(pictureType(bytes("<!DOCTYPE html>")), null);
  assert.equal(pictureType(new Uint8Array()), null);
});

test("empty lines are not things a project does", () => {
  assert.deepEqual(lines(" Sells phones \r\n\n  \nTakes payment"), ["Sells phones", "Takes payment"]);
});

test("every example on the services and industries pages is a starter project", () => {
  const slugs = STARTER_WORK.map((w) => w.slug);
  for (const { example } of [...SERVICES, ...INDUSTRIES]) assert.ok(slugs.includes(example), example);
});

test("the picture refresh leads to the pictures and words the starters have", () => {
  const pictures = STARTER_WORK.flatMap((w) => w.pictures.map((p) => p.src));
  assert.deepEqual(WORK_REFRESH.pictures.map(([, to]) => to), pictures);
  for (const src of pictures) assert.ok(existsSync(`public${src}`), src);
  for (const [slug, column, , to] of WORK_REFRESH.words) assert.ok(STARTER_WORK.find((w) => w.slug === slug)![column].includes(to), to);
});

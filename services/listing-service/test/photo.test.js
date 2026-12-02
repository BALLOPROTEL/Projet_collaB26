import test from "node:test";
import assert from "node:assert/strict";
import { decodeListingPhoto } from "../src/photo.js";

const fixture = "UklGRjQAAABXRUJQVlA4ICgAAACwAQCdASoQAAwAAgA2JaACdLoABGaAAP7yIl67xaUa/ztbDEE8AAAA";

test("accepte une image WebP bornée", () => {
  assert.deepEqual(decodeListingPhoto(fixture), Buffer.from(fixture, "base64"));
});

test("rejette les entrées absentes, non canoniques, non WebP ou trop volumineuses", () => {
  assert.equal(decodeListingPhoto(null), null);
  assert.equal(decodeListingPhoto("not an image"), null);
  assert.equal(decodeListingPhoto(Buffer.from("<html>").toString("base64")), null);
  assert.equal(decodeListingPhoto("A".repeat(87384)), null);
  const bytes = Buffer.from(fixture, "base64");
  bytes.writeUInt16LE(641, 26);
  assert.equal(decodeListingPhoto(bytes.toString("base64")), null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { auditVersionHygiene } from "../../scripts/check-version-hygiene.mjs";

test("src/ contains zero version-number markers, zero runtime function overrides, and zero cross-file catalog patches", async () => {
  const violations = await auditVersionHygiene(process.cwd());
  assert.deepEqual(
    violations,
    [],
    "Version-hygiene & anti-override violations:\n" + violations.join("\n"),
  );
});

# Version-Tag Hygiene & Monkey-Patch Override Removal

All 46 runtime function override chains, 5 orphaned patches, and 7 cross-file global table mutation chains have been consolidated into single-owner canonical declarations, and all version-suffix identifiers, DOM IDs, CSS ID selectors, `<script id>` markers, and version banner comments have been replaced with semantic names.

## Retired Patch-Only Scripts

- `runtime/competition/batch-all-in-guard.js` → consolidated into `runtime/classroom/roster-settings-actions.js` (`batchToggleAllIn`).
- `runtime/items/flower-copy-and-limits.js` → consolidated into `runtime/items/definitions-and-state.js`, `runtime/items/encyclopedia-effects.js`, `runtime/items/group-encyclopedia.js`, `runtime/items/encyclopedia-rules.js`, and `runtime/items/encyclopedia-copy.js`.

## Permanent Automated Enforcement

Enforced on every `npm run check` (`scripts/check-version-hygiene.mjs`) and `npm test` (`tests/unit/version-hygiene.test.mjs`):

1. No top-level function may be declared more than once or reassigned/wrapped in another script block.
2. Canonical global item/FX lookup tables must not be patched across files via `Object.assign`.
3. No version-number markers (`V<digits>`, `v<digits>`, `V2.x`, etc.) may appear in JS identifiers, property keys, DOM IDs, CSS selectors, `<script id>` attributes, or source comments outside the minimal technical/storage allowlist.

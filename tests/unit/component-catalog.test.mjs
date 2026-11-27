import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { createComponentInventory } from "../../scripts/component-inventory.mjs";
test("component catalog includes every shipped CSS class, token and animation with source owners", async () => {
  const generated = await createComponentInventory();
  const shipped = vm.runInNewContext(
    readFileSync("src/ui/component-catalog.js", "utf8") +
      "\nGodPowerComponentCatalog",
  );
  assert.deepEqual(JSON.parse(JSON.stringify(shipped)), generated);
  // A raw minimum count rewards retaining dead CSS. Instead account for every
  // original class, and require per-owner deletion evidence for every retirement.
  const proof = JSON.parse(
    readFileSync(
      "artifacts/css-consolidation-3.0.66/class-removals.json",
      "utf8",
    ),
  );
  const baseline = vm.runInNewContext(
    execFileSync(
      "git",
      ["show", proof.baseline + ":src/ui/component-catalog.js"],
      { encoding: "utf8", maxBuffer: 2e6 },
    ) + "\nGodPowerComponentCatalog",
  );
  const preAnimalIsland = vm.runInNewContext(
    execFileSync("git", ["show", "5484d18:src/ui/component-catalog.js"], {
      encoding: "utf8",
      maxBuffer: 2e6,
    }) + "\nGodPowerComponentCatalog",
  );
  const retirements = JSON.parse(
    readFileSync("src/source-retirements.json", "utf8"),
  );
  const relocations = JSON.parse(
    readFileSync("src/source-relocations.json", "utf8"),
  );
  const resolveRelocated = (path) => {
    let next = path.slice(4);
    const seen = new Set();
    while (relocations[next]) {
      assert.ok(!seen.has(next));
      seen.add(next);
      next = relocations[next];
    }
    return next;
  };
  const isRetiredByReceipt = (item) =>
    item.sources.every((path) => {
      const next = resolveRelocated(path);
      const receipt = retirements[next];
      return (
        receipt &&
        receipt.owners.every((owner) => readFileSync("src/" + owner).length) &&
        readFileSync(receipt.evidence).length
      );
    });
  const missingAt5484 = baseline.classes.filter(
    (item) =>
      !preAnimalIsland.classes.some((current) => current.name === item.name),
  );
  const laterRetiredAt5484 = Array.from(missingAt5484).filter(
    isRetiredByReceipt,
  );
  // All group scores now share the capsule; its pale-only predecessor is retired.
  const previousScoreStyle = execFileSync(
    "git",
    ["show", "e50dabe:src/styles/components/application-surfaces.css"],
    { encoding: "utf8" },
  );
  assert.ok(
    previousScoreStyle.includes("#groupList .row-score.row-score-light"),
  );
  const currentScoreStyle = readFileSync(
    "src/styles/components/application-surfaces.css",
    "utf8",
  );
  assert.ok(currentScoreStyle.includes(".score-capsule {"));
  assert.ok(!currentScoreStyle.includes("row-score-light"));
  assert.ok(
    !readFileSync("src/ui/battle-card-view.js", "utf8").includes(
      "row-score-light",
    ),
  );
  const redesignRetirements = JSON.parse(
    readFileSync(
      "artifacts/classroom-hotfix-3.0.72/class-retirements.json",
      "utf8",
    ),
  );
  for (const row of redesignRetirements) {
    const old = execFileSync("git", ["show", row.baseline + ":" + row.path], {
      encoding: "utf8",
    });
    assert.ok(old.includes("." + row.name));
    assert.ok(
      readFileSync(row.replacementOwner, "utf8").includes(row.replacement),
    );
    assert.ok(
      !readFileSync(row.producer, "utf8").includes('class="' + row.name + '"'),
    );
    assert.ok(!preAnimalIsland.classes.some((item) => item.name === row.name));
    assert.ok(!generated.classes.some((item) => item.name === row.name));
  }
  assert.deepEqual(
    Array.from(missingAt5484, (item) => item.name).sort(),
    [
      ...new Set([
        ...proof.removed.map((item) => item.name),
        "row-score-light",
        ...redesignRetirements.map((row) => row.name),
        ...laterRetiredAt5484.map((item) => item.name),
      ]),
    ].sort(),
  );
  // Animal Island migration retirements must be documented and all historically
  // retired classes remain strictly forbidden from reintroduction.
  const migrationDoc = readFileSync(
    "docs/reports/ANIMAL_ISLAND_UI_MIGRATION.md",
    "utf8",
  );
  assert.ok(
    migrationDoc.length > 0 && migrationDoc.includes("modern-flat"),
    "ANIMAL_ISLAND_UI_MIGRATION.md must document retired Animal Island migration classes",
  );
  const liveClassNames = new Set(generated.classes.map((item) => item.name));
  assert.ok(
    !liveClassNames.has("modern-flat"),
    "retired modern-flat class must not reappear in shipped CSS",
  );
  assert.ok(
    !liveClassNames.has("row-score-light"),
    "retired row-score-light class must not reappear in shipped CSS",
  );
  for (const item of proof.removed)
    assert.ok(
      !liveClassNames.has(item.name),
      `retired 3.0.66 class must not reappear: ${item.name}`,
    );
  const retiredContract = JSON.parse(
    readFileSync("scripts/retired-style-contract.json", "utf8"),
  );
  for (const name of Object.values(retiredContract).flatMap((r) => r.classes))
    assert.ok(
      !liveClassNames.has(name),
      `retired style-contract class must not reappear: ${name}`,
    );
  const removedSince5484 = preAnimalIsland.classes.filter(
    (item) => !liveClassNames.has(item.name),
  );
  for (const item of removedSince5484) {
    assert.ok(
      item.name === "modern-flat" || isRetiredByReceipt(item),
      `class removed since 5484d18 must have migration evidence or source-retirement receipt: ${item.name}`,
    );
  }
  const currentOwner = (path) => "src/" + resolveRelocated(path);
  for (const item of proof.removed)
    for (const path of item.sources) {
      const owner = item.proof.find(
        (row) => currentOwner(row.path) === currentOwner(path),
      );
      assert.ok(owner && owner.selectors.length, item.name + " in " + path);
      assert.ok(
        owner.selectors.every((selector) =>
          new RegExp("\\." + item.name + "(?![\\w-])").test(selector),
        ),
      );
    }
  assert.ok(generated.tokens.length > 150);
  assert.ok(generated.animations.length > 50);
  for (const list of [
    generated.classes,
    generated.tokens,
    generated.animations,
  ])
    for (const item of list) {
      assert.ok(item.sources.length);
      for (const path of item.sources) assert.ok(readFileSync(path).length);
    }
});
test("component reference has no direct command, persistence or native authority", () => {
  const source = readFileSync("src/ui/component-library.js", "utf8");
  for (const forbidden of [
    "localStorage.",
    "indexedDB.",
    "runClassroomCommand(",
    "useItem(",
    "saveState(",
    "globalItemDraw(",
    "itemVisual(",
    "godpowerDesktop.",
    "fetch(",
    "eval(",
  ])
    assert.ok(!source.includes(forbidden), forbidden);
  assert.match(source, /mode: "closed"/);
  assert.match(source, /tree\.inert = true/);
});

test("preview scoping preserves var shorthand declarations and only rewrites root selectors", () => {
  const model = vm.runInNewContext(
    readFileSync("src/ui/component-preview-style.js", "utf8") +
      "\nComponentPreviewStyle",
  );
  const input =
    '/* :root */ :root,body{--x:root;content:":root"} @media (width > 1px){:root .x{background:var(--c,red)!important;background-image:none!important}}';
  const result = model.scope(input);
  assert.equal(
    result,
    '/* :root */ :host,body{--x:root;content:":root"} @media (width > 1px){:host .x{background:var(--c,red)!important;background-image:none!important}}',
  );
});

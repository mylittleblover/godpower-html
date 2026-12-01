import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { format } from "prettier";
import { parse } from "acorn";
import {
  scanDeclarations,
  scanCssBlocks,
  removeEmptyStyleRules,
} from "../../scripts/css-source.mjs";
const report = JSON.parse(
  readFileSync("artifacts/semantic-governance-3.0.65/css-removals.json"),
);
const source = (path) =>
  execFileSync("git", ["show", report.baseline + ":" + path], {
    encoding: "utf8",
    maxBuffer: 2e6,
  });
const parsed = new Map();
function declarationAt(path, start) {
  if (!parsed.has(path)) {
    const rows = [];
    function visit(text, offset = 0, conditions = []) {
      for (const rule of scanCssBlocks(text)) {
        if (/^@(media|supports|container)\b/.test(rule.prelude)) {
          visit(rule.body, offset + rule.open + 1, [
            ...conditions,
            rule.prelude,
          ]);
          continue;
        }
        if (rule.prelude.startsWith("@")) continue;
        for (const d of scanDeclarations(rule.body))
          rows.push({
            ...d,
            start: offset + rule.open + 1 + d.start,
            selector: rule.prelude,
            conditions,
          });
      }
    }
    visit(source(path));
    parsed.set(path, rows);
  }
  return parsed.get(path).find((row) => row.start === start);
}
test("3.0.65 checkpoint CSS deletions have equally scoped witnesses and no stronger priority", async () => {
  const manifest = JSON.parse(
    execFileSync("git", ["show", report.baseline + ":src/manifest.json"], {
      encoding: "utf8",
    }),
  );
  const order = new Map(manifest.blocks.map((b, i) => ["src/" + b.path, i]));
  assert.equal(report.removed.length, 77);
  for (const row of report.removed) {
    const next = row.coveredBy;
    const earlier = declarationAt(row.path, row.start),
      later = declarationAt(next.path, next.start);
    assert.ok(earlier && later);
    assert.equal(earlier.selector, later.selector);
    assert.equal(earlier.property, later.property);
    assert.equal(later.value, next.value);
    assert.deepEqual(earlier.conditions, later.conditions);
    assert.ok(
      order.get(next.path) > order.get(row.path) ||
        (next.path === row.path && next.start > row.start),
    );
    assert.deepEqual(next.conditions, row.conditions);
    assert.ok(
      Number(/!important\s*$/.test(next.value)) >=
        Number(/!important\s*$/.test(row.value)),
    );
    assert.ok(
      scanDeclarations(source(row.path).slice(row.start, row.end)).some(
        (d) => d.property === row.property && d.value === row.value,
      ),
    );
    assert.ok(
      source(next.path)
        .slice(next.start)
        .trimStart()
        .startsWith(row.property + ":"),
    );
  }
  for (const path of new Set(report.removed.map((row) => row.path))) {
    let expected = source(path);
    for (const row of report.removed
      .filter((row) => row.path === path)
      .sort((a, b) => b.start - a.start))
      expected = expected.slice(0, row.start) + expected.slice(row.end);
    assert.equal(
      await format(
        execFileSync("git", ["show", "fc81d1f:" + path], {
          encoding: "utf8",
          maxBuffer: 2e6,
        }),
        { parser: "css" },
      ),
      await format(removeEmptyStyleRules(expected), { parser: "css" }),
      path,
    );
  }
});
test("about renderer has one declaration, no override chain, and retains non-view code", async () => {
  const manifest = JSON.parse(readFileSync("src/manifest.json"));
  let declarations = 0;
  for (const b of manifest.blocks.filter((b) => b.type === "script")) {
    const text = readFileSync("src/" + b.path, "utf8");
    declarations += (text.match(/function renderAbout\(/g) || []).length;
    assert.ok(!/\brenderAbout\s*=/.test(text), b.path);
  }
  assert.equal(declarations, 1);
  const removal = JSON.parse(
    readFileSync("artifacts/semantic-governance-3.0.65/about-removals.json"),
  );
  const preAnimalIsland = (path) =>
    execFileSync("git", ["show", "5484d18:" + path], {
      encoding: "utf8",
      maxBuffer: 2e6,
    });
  const emojiPattern = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
  for (const row of removal.proof) {
    if (row.path === "src/runtime/ui/about-copy.js") continue;
    let expected = source(row.path);
    for (const edit of row.removals.toSorted((a, b) => b.start - a.start)) {
      assert.equal(expected.slice(edit.start, edit.end), edit.source);
      expected =
        expected.slice(0, edit.start) +
        edit.replacement +
        expected.slice(edit.end);
    }
    const current = readFileSync(row.path, "utf8");
    if (row.path === "src/runtime/ui/battle-appearance-and-hand-rewards.js") {
      // Preserve the pre-Animal-Island 3.0.65 historical proof at commit 5484d18.
      const checkpoint = execFileSync("git", ["show", "6256a76:" + row.path], {
        encoding: "utf8",
      });
      const historical = preAnimalIsland(row.path);
      assert.equal(
        await format(checkpoint, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
      );
      function nonHand(text) {
        return parse(text, { ecmaVersion: "latest" })
          .body.filter(
            (n) =>
              (n.type === "FunctionDeclaration" &&
                ["applyModernFlatV217", "rankOfGroupV214"].includes(
                  n.id.name,
                )) ||
              (n.type === "ExpressionStatement" &&
                text.slice(n.start, n.end).includes('"DOMContentLoaded"')),
          )
          .map((n) => text.slice(n.start, n.end))
          .join("\n");
      }
      assert.equal(
        await format(nonHand(historical), { parser: "babel" }),
        await format(nonHand(checkpoint), { parser: "babel" }),
        "historical 5484d18 non-hand owners must match 3.0.65 checkpoint",
      );
      // Verify live Animal Island & zero-version-tag invariants on current disk.
      const liveAst = parse(current, { ecmaVersion: "latest" });
      const liveFn = (name) =>
        liveAst.body.find(
          (n) => n.type === "FunctionDeclaration" && n.id.name === name,
        );
      const applyFn = liveFn("applyAnimalIslandBodyClass");
      assert.ok(applyFn, "applyAnimalIslandBodyClass entry point must remain");
      const applyBody = current.slice(applyFn.start, applyFn.end);
      assert.match(
        applyBody,
        /classList\.add\(\s*["']animal-island["']\s*\)/,
        "applyAnimalIslandBodyClass must apply the animal-island body class",
      );
      assert.ok(
        !/classList\.add\(\s*["']modern-flat["']\s*\)/.test(applyBody),
        "applyAnimalIslandBodyClass must not add legacy modern-flat class",
      );
      const rankFn = liveFn("rankOfGroup");
      assert.ok(rankFn, "rankOfGroup must remain intact");
      for (const handFn of [
        "updateHandScoreCompat",
        "renderHandRewardControlsCompat",
        "handUsePrimary",
      ])
        assert.ok(liveFn(handFn), `${handFn} hand-reward entry must remain`);
      assert.ok(
        liveAst.body.some(
          (n) =>
            n.type === "ExpressionStatement" &&
            current.slice(n.start, n.end).includes('"DOMContentLoaded"'),
        ),
        "DOMContentLoaded theme bootstrap hook must remain",
      );
    } else if (row.path === "src/runtime/ui/settings-and-about.js") {
      // Preserve the pre-Animal-Island 3.0.65 historical proof at commit 5484d18.
      const checkpoint = execFileSync("git", ["show", "6256a76:" + row.path], {
        encoding: "utf8",
      });
      const historical = preAnimalIsland(row.path);
      assert.equal(
        await format(checkpoint, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
      );
      function nonAbout(text) {
        return parse(text, { ecmaVersion: "latest" })
          .body.filter(
            (n) =>
              !(
                n.type === "FunctionDeclaration" &&
                ["openAbout", "closeAbout"].includes(n.id.name)
              ) &&
              !text
                .slice(n.start, n.end)
                .startsWith('document.getElementById("aboutBackdrop")'),
          )
          .map((n) => text.slice(n.start, n.end))
          .join("\n");
      }
      assert.equal(
        await format(nonAbout(historical), { parser: "babel" }),
        await format(nonAbout(checkpoint), { parser: "babel" }),
        "historical 5484d18 settings/item owners must match 3.0.65 checkpoint",
      );
      // Verify live single-owner invariants on current disk (settings tabs & god item
      // helpers consolidated to their canonical single owners).
      const liveAst = parse(current, { ecmaVersion: "latest" });
      const liveFnNames = new Set(
        liveAst.body
          .filter((n) => n.type === "FunctionDeclaration")
          .map((n) => n.id.name),
      );
      for (const requiredFn of ["openAbout", "closeAbout", "renderAbout"])
        assert.ok(
          liveFnNames.has(requiredFn),
          `settings-and-about.js must preserve ${requiredFn}`,
        );
      assert.ok(
        !emojiPattern.test(current),
        "settings-and-about.js must not contain raw UI emoji residue",
      );
    } else if (row.path === "src/runtime/ui/interface-copy.js") {
      // Preserve the pre-Animal-Island 3.0.65 historical proof at commit 5484d18.
      const historical = preAnimalIsland(row.path);
      assert.equal(
        await format(historical, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
        row.path + " historical 5484d18 checkpoint",
      );
      const liveAst = parse(current, { ecmaVersion: "latest" });
      assert.ok(
        liveAst.body.some(
          (n) =>
            n.type === "FunctionDeclaration" &&
            n.id.name === "polishVisibleCopy",
        ),
        "interface-copy.js must preserve polishVisibleCopy",
      );
      assert.ok(
        !emojiPattern.test(current),
        "interface-copy.js must not inject raw UI emojis",
      );
    } else if (row.path === "src/runtime/items/defense-chain-compat.js") {
      const before = execFileSync("git", ["show", "59f9abc:" + row.path], {
        encoding: "utf8",
      });
      assert.equal(
        await format(before, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
        row.path + " original about checkpoint",
      );
      const liveAst = parse(current, { ecmaVersion: "latest" });
      const liveLightning = liveAst.body.find(
        (n) =>
          n.type === "FunctionDeclaration" && n.id?.name === "tryDefendLightning",
      );
      assert.ok(liveLightning, "tryDefendLightning must remain a single canonical FunctionDeclaration");
      const lightningBody = current.slice(
        liveLightning.start,
        liveLightning.end,
      );
      assert.match(
        lightningBody,
        /booRoundsLeft/,
        "tryDefendLightning must preserve timed ghost shield duration",
      );
      assert.match(
        lightningBody,
        /recordDefenseOutcome/,
        "tryDefendLightning must report lightning defense outcomes",
      );
    } else if (
      [
        "src/runtime/items/encyclopedia-effects.js",
        "src/runtime/items/group-encyclopedia.js",
        "src/runtime/items/encyclopedia-rules.js",
      ].includes(row.path)
    ) {
      const before = execFileSync("git", ["show", "59f9abc:" + row.path], {
        encoding: "utf8",
      });
      assert.equal(
        await format(before, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
        row.path + " original about checkpoint",
      );
      assert.ok(current.length > 0, row.path + " must remain non-empty");
    } else if (row.path === "src/runtime/items/encyclopedia-copy.js") {
      const checkpoint = execFileSync("git", ["show", "1fa4e72:" + row.path], {
        encoding: "utf8",
      });
      assert.equal(
        await format(checkpoint, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
      );
      const liveFunny = parse(current, { ecmaVersion: "latest" }).body.find(
        (n) =>
          n.type === "VariableDeclaration" &&
          n.declarations[0].id.name === "ITEM_FUNNY_COPY",
      )?.declarations[0]?.init;
      assert.ok(liveFunny, "ITEM_FUNNY_COPY must remain defined");
      assert.equal(
        liveFunny.properties.filter((p) => p.key.name === "feather").length,
        1,
        "ITEM_FUNNY_COPY must not contain duplicate feather keys",
      );
    } else if (row.path === "src/runtime/items/catalog-refresh.js") {
      const checkpoint = execFileSync("git", ["show", "5484d18:" + row.path], {
        encoding: "utf8",
      });
      assert.equal(
        await format(checkpoint, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
        row.path + " historical 5484d18 checkpoint",
      );
      const liveAst = parse(current, { ecmaVersion: "latest" });
      assert.ok(
        liveAst.body.some(
          (n) =>
            n.type === "FunctionDeclaration" &&
            n.id?.name === "refreshItemInterfaces",
        ),
        "catalog-refresh.js must preserve refreshItemInterfaces",
      );
    } else
      assert.equal(
        await format(current, { parser: "babel" }),
        await format(expected, { parser: "babel" }),
        row.path,
      );
  }
});

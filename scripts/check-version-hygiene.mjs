/* Permanent automated hygiene gate:
 * 1. Forbids version-number markers ("V<digits>" / "v<digits>") in JS, CSS, HTML, and comments.
 * 2. Forbids duplicate top-level function declarations and runtime monkey-patch override assignments.
 * 3. Forbids cross-file Object.assign mutations on canonical item/FX catalogs.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parse } from "acorn";

// Strictly minimal technical/storage allowlist (no app patch-version markers allowed!).
const ALLOWED_VERSION_TOKENS = new Set([
  // Random event IDs EV01..EV16
  ...Array.from({ length: 16 }, (_, i) => `EV${String(i + 1).padStart(2, "0")}`),
  "EV01-EV16",
  "EV01-EV16.",
  // External AI model identifier
  "deepseek-v4.1-flash",
  // WebAudio linear-ramp helper parameter names
  "v0",
  "v1",
  // SVG path vertical lineto commands in inline icon SVGs
  "V12",
  "V24",
  // Cross-repo SaveSchema v2 serialization contract
  "validateV2",
  "assertV2",
  // Persisted browser localStorage / IndexedDB storage keys (must remain stable to avoid user data loss)
  "classroom-envelope-v1-to-v2",
  "godpower-domain-v1",
  "godpower_active_classroom_context_v1",
  "godpower_appearance_v1",
  "godpower_classroom_roster_v1",
  "godpower_home_layout_v1",
  "godpower_item_modules_v1",
  "godpower_migration_v2_receipt",
  "godpower_recovery_before_import_v2",
  "godpower_save_library_v2",
  "godpower_score_feedback_v1",
  "godpower_state_v1",
  "godpower_state_v2",
  "godpower_teaching_resources_v1",
  "godpower_teaching_schedule_v1",
  "godpower_ui_bank_v1",
  "godpower_ui_preferences_v1",
  "politics_audio_migration_v2",
  "politics_history_stack_v26",
  "politics_history_v26",
  "politics_random_event_config_v1",
  "politics_ui_icons_v26",
  "PoliticsScoreSoundDB_v3",
]);

const CANONICAL_SINGLE_OWNER_TABLES = new Set([
  "ITEM_DEFS",
  "CARD_ITEM_FX_CLASS",
  "CARD_HIT_COLOR",
  "ITEM_ENCYCLOPEDIA_EFFECTS",
  "GROUP_ITEM_DESCRIPTIONS",
  "ITEM_FUNNY_COPY",
  "ITEM_TACTICAL_TIPS",
  "ITEM_TIPS_OVERRIDES",
]);

function walkAst(node, visit) {
  if (!node || typeof node !== "object") return;
  visit(node);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((child) => walkAst(child, visit));
    else if (value?.type) walkAst(value, visit);
  }
}

export async function auditVersionHygiene(rootDir = process.cwd()) {
  const violations = [];
  const srcRoot = path.join(rootDir, "src");

  // 1. Scan all source files (JS, CSS, HTML, manifest, source-retirements) for version-number markers.
  const entries = await readdir(srcRoot, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const absPath = path.join(entry.parentPath || entry.path, entry.name);
    const relPath = path.relative(rootDir, absPath).replace(/\\/g, "/");
    if (
      relPath.startsWith("src/resources/") ||
      relPath === "src/ui/component-catalog.js" ||
      relPath === "src/source-relocations.json"
    )
      continue;
    if (!/\.(?:js|mjs|cjs|css|html|json)$/.test(relPath)) continue;
    const text = await readFile(absPath, "utf8");
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const matches = line.match(/[A-Za-z0-9_$-]*[Vv][0-9][A-Za-z0-9_.-]*/g);
      if (!matches) continue;
      for (const token of matches) {
        if (ALLOWED_VERSION_TOKENS.has(token)) continue;
        // Allow SVG vertical-line commands inside path d="..." attributes (e.g. M4 2V12)
        if (/^V\d+$/.test(token) && /\bd=/.test(line)) continue;
        violations.push(
          `${relPath}:${i + 1}: forbidden version-number marker "${token}"`,
        );
      }
    }
  }

  // 2. AST-audit all shipped <script> blocks for duplicate declarations, monkey-patch overrides,
  //    and cross-file Object.assign mutations on canonical global tables.
  const manifest = JSON.parse(
    await readFile(path.join(srcRoot, "manifest.json"), "utf8"),
  );
  const declaredFunctions = new Map();
  const parsedBlocks = [];

  for (const block of manifest.blocks) {
    if (block.type !== "script") continue;
    const relPath = "src/" + block.path;
    const code = await readFile(path.join(rootDir, relPath), "utf8");
    const ast = parse(code, { ecmaVersion: "latest", locations: true });
    parsedBlocks.push({ relPath, ast });

    for (const node of ast.body) {
      if (node.type === "FunctionDeclaration" && node.id?.name) {
        const name = node.id.name;
        if (declaredFunctions.has(name)) {
          violations.push(
            `${relPath}:${node.loc.start.line}: duplicate top-level function "${name}" (already declared at ${declaredFunctions.get(name)})`,
          );
        } else {
          declaredFunctions.set(name, `${relPath}:${node.loc.start.line}`);
        }
      }
    }
  }

  const tableOwners = new Map();
  for (const { relPath, ast } of parsedBlocks) {
    for (const node of ast.body) {
      if (node.type === "VariableDeclaration") {
        for (const decl of node.declarations) {
          if (
            decl.id?.type === "Identifier" &&
            CANONICAL_SINGLE_OWNER_TABLES.has(decl.id.name)
          ) {
            tableOwners.set(decl.id.name, relPath);
          }
        }
      }
    }
  }

  for (const { relPath, ast } of parsedBlocks) {
    walkAst(ast, (node) => {
      // Ban runtime function override assignments (monkey-patching)
      if (node.type === "AssignmentExpression") {
        let targetName = null;
        let isGlobalProp = false;
        if (node.left.type === "Identifier") {
          targetName = node.left.name;
        } else if (
          node.left.type === "MemberExpression" &&
          !node.left.computed &&
          node.left.object?.type === "Identifier" &&
          (node.left.object.name === "window" ||
            node.left.object.name === "globalThis") &&
          node.left.property?.type === "Identifier"
        ) {
          targetName = node.left.property.name;
          isGlobalProp = true;
        }
        if (targetName && declaredFunctions.has(targetName)) {
          const ownerFile = declaredFunctions.get(targetName).split(":")[0];
          const isSameFileIdentityExport =
            isGlobalProp &&
            ownerFile === relPath &&
            node.right.type === "Identifier" &&
            node.right.name === targetName;
          if (!isSameFileIdentityExport) {
            violations.push(
              `${relPath}:${node.loc.start.line}: forbidden runtime override of function "${targetName}" (canonical owner: ${declaredFunctions.get(targetName)})`,
            );
          }
        }
      }

      // Ban cross-file Object.assign(CANONICAL_TABLE, ...) mutations
      if (
        node.type === "CallExpression" &&
        node.callee?.type === "MemberExpression" &&
        !node.callee.computed &&
        node.callee.object?.name === "Object" &&
        node.callee.property?.name === "assign" &&
        node.arguments[0]?.type === "Identifier" &&
        CANONICAL_SINGLE_OWNER_TABLES.has(node.arguments[0].name)
      ) {
        const table = node.arguments[0].name;
        const owner = tableOwners.get(table);
        if (owner && owner !== relPath) {
          violations.push(
            `${relPath}:${node.loc.start.line}: forbidden cross-file Object.assign mutation of "${table}" (canonical owner: ${owner})`,
          );
        }
      }
    });
  }

  return violations;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname)
) {
  const violations = await auditVersionHygiene();
  if (violations.length) {
    throw Error(
      `Version hygiene & anti-override gate failed (${violations.length} violation(s)):\n` +
        violations.join("\n"),
    );
  }
  console.log(
    "Version hygiene & anti-override gate passed (0 version markers, 0 function overrides, 0 cross-file catalog mutations)",
  );
}

import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inventoryPath = path.resolve(projectRoot, "..", "lamalama-component-inventory.md");
const inventoryWorkbookPath = path.resolve(
  projectRoot,
  "..",
  "lamalama-component-inventory.xlsx",
);
const catalogPath = path.join(
  projectRoot,
  "src",
  "component-browser",
  "catalog.generated.json",
);
const bindingsPath = path.join(
  projectRoot,
  "src",
  "component-browser",
  "bindings.generated.json",
);

const EXPECTED_GROUP_COUNTS = {
  G: 50,
  H: 38,
  W: 6,
  C: 13,
  S: 34,
  A: 28,
  T: 17,
  L: 4,
  P: 14,
};

const EXPECTED_LEVEL_COUNTS = {
  "Atom / primitive": 100,
  Molecule: 56,
  Organism: 48,
};

const EXPECTED_SOURCE_FAMILY_GROUP_COUNTS = {
  blocks: 11,
  parts: 7,
  sections: 7,
};

const WORKBOOK_COLUMNS = [
  { heading: "ID", field: "id", kind: "text" },
  { heading: "Human-friendly name", field: "name", kind: "text" },
  { heading: "Category", field: "groupLabel", kind: "text" },
  { heading: "Level", field: "level", kind: "text" },
  { heading: "Purpose", field: "purpose", kind: "text" },
  { heading: "Interaction / states", field: "interactions", kind: "text" },
  { heading: "Observed templates", field: "observedTemplates", kind: "list" },
  { heading: "Exact project class(es)", field: "projectClasses", kind: "list" },
  { heading: "Exact utility class(es)", field: "utilityClasses", kind: "list" },
  { heading: "Class evidence status", field: "classEvidenceStatus", kind: "text" },
  { heading: "Confidence", field: "confidence", kind: "text" },
  { heading: "Representative URL", field: "representativeUrl", kind: "text" },
  { heading: "Notes", field: "notes", kind: "text" },
];

const execFile = promisify(execFileCallback);

function countBy(values, keyFor) {
  const counts = {};
  for (const value of values) {
    const key = keyFor(value);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([left], [right]) =>
    left.localeCompare(right),
  ));
}

function duplicates(values) {
  const seen = new Set();
  const repeated = new Set();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated].sort();
}

function parseInventory(markdown) {
  const entries = [];
  for (const match of markdown.matchAll(
    /^\| ([A-Z]\d{2}) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|/gm,
  )) {
    entries.push({
      id: match[1],
      name: match[2].trim(),
      level: match[3].trim(),
      purpose: match[4].trim(),
    });
  }
  return entries;
}

function decodeXml(value) {
  return value
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_match, code) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function columnIndex(cellReference) {
  const letters = /^[A-Z]+/.exec(cellReference)?.[0] ?? "A";
  return [...letters].reduce(
    (value, letter) => value * 26 + letter.charCodeAt(0) - 64,
    0,
  ) - 1;
}

function parseWorkbookRow(rowXml, width = WORKBOOK_COLUMNS.length) {
  const cells = Array(width).fill("");
  for (const cellMatch of rowXml.matchAll(
    /<x:c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/x:c>)/g,
  )) {
    const reference = /\br="([A-Z]+\d+)"/.exec(cellMatch[1])?.[1];
    if (!reference) continue;
    const raw = /<x:v>([\s\S]*?)<\/x:v>/.exec(cellMatch[2] ?? "")?.[1]
      ?? /<x:t[^>]*>([\s\S]*?)<\/x:t>/.exec(cellMatch[2] ?? "")?.[1]
      ?? "";
    const index = columnIndex(reference);
    if (index < cells.length) cells[index] = decodeXml(raw).trim();
  }
  return cells;
}

async function parseWorkbookInventory() {
  const { stdout: worksheetXml } = await execFile(
    "unzip",
    ["-p", inventoryWorkbookPath, "xl/worksheets/sheet2.xml"],
    { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
  );
  const rows = new Map();
  let headings = [];
  for (const rowMatch of worksheetXml.matchAll(
    /<x:row\b[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/x:row>/g,
  )) {
    const rowNumber = Number(rowMatch[1]);
    const cells = parseWorkbookRow(rowMatch[2]);
    if (rowNumber === 4) headings = cells;
    if (/^[A-Z]\d{2}$/.test(cells[0])) rows.set(cells[0], cells);
  }
  return { headings, rows };
}

function workbookList(value) {
  if (!value || value === "—") return [];
  return value
    .split(";")
    .map((item) => item.replaceAll("`", "").trim())
    .filter(Boolean);
}

function sourceFilePath(value) {
  assert.equal(typeof value, "string", "source-page paths must be strings");
  const normalized = normalizeSourceFile(value);
  const relative = normalized.startsWith("source-pages/")
    ? normalized
    : path.join("source-pages", normalized);
  return path.join(projectRoot, "public", relative);
}

function assertEnglishSourceFile(value, context) {
  assert.equal(typeof value, "string", `${context} has no source page`);
  const normalized = normalizeSourceFile(value);
  const basename = normalized.split("/").at(-1) ?? "";
  assert.ok(
    !basename.toLowerCase().startsWith("nl--"),
    `${context} must use an English source page, received ${value}`,
  );
}

function normalizeSourceFile(value) {
  return value
    .replaceAll("\\", "/")
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/+/, "")
    .replace(/^source-pages\//, "");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function familyOccurrenceCount(html, family) {
  return [
    ...html.matchAll(
      new RegExp(
        `data-component\\s*=\\s*(["'])${escapeRegExp(family)}\\1`,
        "gi",
      ),
    ),
  ].length;
}

function exactTriples(entries) {
  return entries
    .map(({ id, name, level }) => ({ id, name, level }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

const [inventoryMarkdown, catalogJson, bindingsJson, workbook] = await Promise.all([
  readFile(inventoryPath, "utf8"),
  readFile(catalogPath, "utf8"),
  readFile(bindingsPath, "utf8"),
  parseWorkbookInventory(),
]);
const inventoryEntries = parseInventory(inventoryMarkdown);
const catalog = JSON.parse(catalogJson);
const bindingCatalog = JSON.parse(bindingsJson);
const browserInventory = catalog.entries ?? catalog.inventory;
const sourceFamilies = catalog.sourceFamilies ?? catalog.families;

test("component-browser catalog preserves every one of the workbook's 13 fields", () => {
  assert.deepEqual(
    workbook.headings,
    WORKBOOK_COLUMNS.map(({ heading }) => heading),
    "the authoritative workbook schema changed",
  );
  assert.equal(workbook.rows.size, 204);
  assert.equal(browserInventory.length, workbook.rows.size);

  const catalogById = new Map(browserInventory.map((entry) => [entry.id, entry]));
  assert.equal(catalogById.size, workbook.rows.size);
  for (const [id, cells] of workbook.rows) {
    const entry = catalogById.get(id);
    assert.ok(entry, `catalog is missing workbook entry ${id}`);
    for (const [columnIndex, column] of WORKBOOK_COLUMNS.entries()) {
      assert.ok(
        Object.hasOwn(entry, column.field),
        `${id} silently omits workbook field ${column.heading} (${column.field})`,
      );
      const expected = column.kind === "list"
        ? workbookList(cells[columnIndex])
        : cells[columnIndex];
      assert.deepEqual(
        entry[column.field],
        expected,
        `${id} does not preserve workbook column ${column.heading}`,
      );
    }
    assert.ok(
      Array.isArray(entry.runtimeFamilies),
      `${id} silently omits runtimeFamilies`,
    );
  }
});

test("component-browser catalog exactly mirrors the 204-entry written inventory", () => {
  assert.equal(catalog.version, 1);
  assert.equal(catalog.inventoryCount, 204);
  assert.ok(Array.isArray(browserInventory), "catalog inventory must be an array");
  assert.equal(inventoryEntries.length, 204, "the authoritative Markdown inventory changed");
  assert.equal(browserInventory.length, 204);

  assert.deepEqual(duplicates(inventoryEntries.map(({ id }) => id)), []);
  assert.deepEqual(duplicates(browserInventory.map(({ id }) => id)), []);
  assert.deepEqual(exactTriples(browserInventory), exactTriples(inventoryEntries));

  assert.deepEqual(
    countBy(browserInventory, ({ id }) => id[0]),
    EXPECTED_GROUP_COUNTS,
  );
  assert.deepEqual(
    countBy(browserInventory, ({ level }) => level),
    EXPECTED_LEVEL_COUNTS,
  );

  for (const entry of browserInventory) {
    assert.match(entry.id, /^[A-Z]\d{2}$/);
    assert.equal(typeof entry.name, "string", `${entry.id} is missing a name`);
    assert.ok(entry.name.length > 0, `${entry.id} has an empty name`);
    const category = entry.category ?? entry.groupLabel ?? entry.group;
    assert.equal(typeof category, "string", `${entry.id} is missing a category`);
    assert.ok(category.length > 0, `${entry.id} has an empty category`);
    assert.equal(typeof entry.purpose, "string", `${entry.id} is missing a purpose`);
    assert.ok(entry.purpose.length > 0, `${entry.id} has an empty purpose`);
  }
});

test("component-browser source catalog exposes all 25 families through English fixtures", async () => {
  assert.equal(catalog.sourceFamilyCount ?? catalog.familyCount, 25);
  assert.ok(Array.isArray(sourceFamilies), "catalog source families must be an array");
  assert.equal(sourceFamilies.length, 25);
  assert.deepEqual(
    duplicates(sourceFamilies.map(({ component }) => component)),
    [],
  );
  assert.deepEqual(
    countBy(sourceFamilies, ({ group }) => group),
    EXPECTED_SOURCE_FAMILY_GROUP_COUNTS,
  );

  for (const family of sourceFamilies) {
    assert.match(family.component, /^(?:blocks|parts|sections)\/[a-z0-9_/-]+$/);
    assert.equal(
      family.group,
      family.component.split("/")[0],
      `${family.component} has an inconsistent group`,
    );
    assert.ok(family.occurrences > 0, `${family.component} has no captured occurrences`);
    assert.ok(family.sourcePageCount > 0, `${family.component} has no captured pages`);
    assert.ok(Array.isArray(family.pages), `${family.component}.pages must be an array`);
    assert.ok(family.pages.length > 0, `${family.component} has no English page fixture`);
    for (const page of family.pages) {
      const pageFile = typeof page === "string" ? page : page.file ?? page.url;
      assertEnglishSourceFile(pageFile, family.component);
      const filePath = sourceFilePath(pageFile);
      await access(filePath);
      const html = await readFile(filePath, "utf8");
      assert.ok(
        html.includes(`data-component="${family.component}"`) ||
          html.includes(`data-component='${family.component}'`),
        `${pageFile} does not contain ${family.component}`,
      );
    }
  }
});

test("every semantic inventory entry has one concrete, non-fallback render binding", async () => {
  assert.equal(bindingCatalog.version, 1);
  assert.ok(Array.isArray(bindingCatalog.bindings), "bindings.bindings must be an array");
  assert.equal(bindingCatalog.bindings.length, 204);

  const expectedIds = inventoryEntries.map(({ id }) => id).sort();
  const actualIds = bindingCatalog.bindings
    .map((binding) => binding.inventoryId ?? binding.id)
    .sort();
  assert.deepEqual(duplicates(actualIds), []);
  assert.deepEqual(actualIds, expectedIds);

  const sourceFamilyByName = new Map(
    (catalog.sourceFamilies ?? catalog.families).map((family) => [family.component, family]),
  );
  const allowedKinds = new Set([
    "demo",
    "family",
    "page",
    "shell-state",
    "source",
    "source-selector",
  ]);

  for (const binding of bindingCatalog.bindings) {
    const bindingId = binding.inventoryId ?? binding.id;
    const bindingKind = binding.kind ?? binding.type;
    const context = `binding ${bindingId}`;
    assert.ok(allowedKinds.has(bindingKind), `${context} uses fallback kind ${bindingKind}`);
    assert.notEqual(binding.renderable, false, `${context} is not renderable`);
    assert.ok(
      !binding.fallbackReason,
      `${context} silently falls back: ${binding.fallbackReason}`,
    );
    assert.ok(Array.isArray(binding.families), `${context}.families must be an array`);
    for (const family of binding.families) {
      assert.ok(sourceFamilyByName.has(family), `${context} references unknown family ${family}`);
    }

    const inventoryEntry = browserInventory.find((entry) => entry.id === bindingId);
    assert.ok(inventoryEntry, `${context} has no semantic inventory entry`);
    assert.deepEqual(
      inventoryEntry.runtimeFamilies,
      binding.families,
      `${context} and catalog runtimeFamilies disagree`,
    );

    if (bindingKind === "family") {
      assert.ok(binding.families.length > 0, `${context} has no source family`);
    }
    if (bindingKind === "source") {
      assert.equal(typeof binding.family, "string", `${context} has no source family`);
      assert.ok(sourceFamilyByName.has(binding.family), `${context} references unknown ${binding.family}`);
      assert.ok(binding.families.includes(binding.family), `${context}.families omits its primary family`);
      assert.equal(typeof binding.sourceFile, "string", `${context} has no explicit sourceFile`);
      assert.ok(binding.sourceFile.trim().length > 0, `${context} has an empty sourceFile`);
      assertEnglishSourceFile(binding.sourceFile, context);
      assert.ok(
        Number.isInteger(binding.occurrence) && binding.occurrence >= 0,
        `${context} has no explicit non-negative occurrence`,
      );

      const familyEntry = sourceFamilyByName.get(binding.family);
      const normalizedFile = normalizeSourceFile(binding.sourceFile);
      const familyPage = familyEntry.pages.find((page) =>
        normalizeSourceFile(typeof page === "string" ? page : page.file ?? page.url) === normalizedFile,
      );
      assert.ok(
        familyPage,
        `${context} selects ${normalizedFile}, which is not an English page for ${binding.family}`,
      );
      const declaredCount = typeof familyPage === "string" ? null : familyPage.count;
      if (declaredCount !== null && declaredCount !== undefined) {
        assert.ok(
          binding.occurrence < declaredCount,
          `${context} occurrence ${binding.occurrence} exceeds catalog count ${declaredCount}`,
        );
      }

      const sourceHtml = await readFile(sourceFilePath(binding.sourceFile), "utf8");
      const observedCount = familyOccurrenceCount(sourceHtml, binding.family);
      assert.ok(observedCount > 0, `${context} source file does not contain ${binding.family}`);
      assert.ok(
        binding.occurrence < observedCount,
        `${context} occurrence ${binding.occurrence} exceeds observed count ${observedCount}`,
      );

      if (Object.hasOwn(binding, "selector")) {
        assert.equal(typeof binding.selector, "string", `${context} selector must be a string`);
        assert.ok(binding.selector.trim().length > 0, `${context} has an empty selector`);
        assert.ok(
          Number.isInteger(binding.selectorOccurrence) && binding.selectorOccurrence >= 0,
          `${context} selector requires an explicit non-negative selectorOccurrence`,
        );
      } else {
        assert.ok(
          !Object.hasOwn(binding, "selectorOccurrence"),
          `${context} has selectorOccurrence without a selector`,
        );
      }
      if (Object.hasOwn(binding, "highlightSelector")) {
        assert.equal(
          typeof binding.highlightSelector,
          "string",
          `${context} highlightSelector must be a string`,
        );
        assert.ok(
          binding.highlightSelector.trim().length > 0,
          `${context} has an empty highlightSelector`,
        );
      }
    }
    if (bindingKind === "source-selector") {
      assert.equal(typeof binding.sourceFile, "string", `${context} has no sourceFile`);
      assert.equal(typeof binding.selector, "string", `${context} has no selector`);
      assert.ok(binding.selector.trim().length > 0, `${context} has an empty selector`);
    }
    if (bindingKind === "page") {
      assert.equal(typeof binding.sourceFile, "string", `${context} has no sourceFile`);
      assert.equal(typeof binding.selector, "string", `${context} has no selector`);
      assert.ok(binding.selector.trim().length > 0, `${context} has an empty selector`);
      assert.ok(
        Number.isInteger(binding.selectorOccurrence) && binding.selectorOccurrence >= 0,
        `${context} selector requires an explicit non-negative selectorOccurrence`,
      );
    }
    if (bindingKind === "shell-state") {
      assert.equal(typeof binding.state, "string", `${context} has no state fixture`);
      assert.ok(binding.state.trim().length > 0, `${context} has an empty state fixture`);
    }
    if (bindingKind === "demo") {
      assert.equal(typeof binding.demo, "string", `${context} has no demo fixture`);
      assert.equal(typeof binding.preset, "string", `${context} has no demo preset`);
      assert.ok(binding.demo.trim().length > 0, `${context} has an empty demo fixture`);
      assert.ok(binding.preset.trim().length > 0, `${context} has an empty demo preset`);
    }

    if (binding.sourceFile) {
      assertEnglishSourceFile(binding.sourceFile, context);
      await access(sourceFilePath(binding.sourceFile));
    }
  }
});

test("critical semantic entries resolve to their correct English templates and specimens", () => {
  const bindingById = new Map(
    bindingCatalog.bindings.map((binding) => [binding.inventoryId ?? binding.id, binding]),
  );
  const requireSource = (id) => {
    const binding = bindingById.get(id);
    assert.ok(binding, `${id} has no preview binding`);
    assert.equal(binding.type ?? binding.kind, "source", `${id} must use a captured source specimen`);
    return binding;
  };
  const requirePage = (id) => {
    const binding = bindingById.get(id);
    assert.ok(binding, `${id} has no preview binding`);
    assert.equal(binding.type ?? binding.kind, "page", `${id} must use a full source-page specimen`);
    return binding;
  };
  const assertFile = (binding, expected) => {
    assert.equal(
      typeof binding.sourceFile,
      "string",
      `${binding.id ?? binding.inventoryId} requires an explicit English sourceFile`,
    );
    const file = normalizeSourceFile(binding.sourceFile);
    if (expected instanceof RegExp) assert.match(file, expected);
    else assert.equal(file, expected);
  };
  const assertSelector = (binding, expected, id) => {
    assert.equal(typeof binding.selector, "string", `${id} requires an individualized selector`);
    assert.match(binding.selector, expected, `${id} selector targets the wrong semantic node`);
  };

  const homeHero = requireSource("H01");
  assert.equal(homeHero.family, "sections/hero_extended");
  assertFile(homeHero, "home.html");
  assert.equal(homeHero.occurrence, 0);

  const homeMedia = requireSource("H05");
  assert.equal(homeMedia.family, "sections/hero_extended");
  assertFile(homeMedia, "home.html");
  assertSelector(homeMedia, /video|backdrop/i, "H05");

  const serviceShell = requirePage("S01");
  assertFile(serviceShell, /^services--[^/]+\.html$/);
  assertSelector(serviceShell, /#page/i, "S01");

  const caseHero = requirePage("C03");
  assertFile(caseHero, /^cases--[^/]+\.html$/);
  assertSelector(caseHero, /hero_case/i, "C03");

  const contact = requireSource("T01");
  assert.equal(contact.family, "sections/contact");
  assertFile(contact, "contact.html");
  assert.equal(contact.occurrence, 0);
  for (let index = 1; index <= 10; index += 1) {
    const id = `T${String(index).padStart(2, "0")}`;
    const binding = bindingById.get(id);
    assert.ok(binding, `${id} has no preview binding`);
    assert.ok(["source", "page"].includes(binding.type ?? binding.kind), `${id} must use captured contact markup`);
    assertFile(binding, "contact.html");
  }

  const talkVideo = requireSource("A04");
  assert.equal(talkVideo.family, "blocks/backdrop_theme");
  assertFile(talkVideo, "about-us.html");
  assertSelector(talkVideo, /showreel|video/i, "A04");

  const portrait = requirePage("A26");
  assertFile(portrait, "about-us.html");
  assertSelector(portrait, /member|portrait|image|img|video/i, "A26");
});

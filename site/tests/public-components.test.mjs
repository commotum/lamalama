import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { reference, reactName } from "../src/component-browser/kitchen/reference.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const names = Object.keys(reference).map(reactName).sort();

test("the package exports exactly the reusable Gallery types, with no aliases", async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ["src/components/index.ts"], bundle: true,
    external: ["react", "next/*"], write: false, format: "esm", metafile: true,
  });
  const api = Object.values(result.metafile.outputs).find(output => output.entryPoint);
  assert.deepEqual(api.exports.sort(), names);
  assert.equal(reactName("Text Area"), "TextArea");
  assert.equal(reactName("Multi-step Form"), "MultiStepForm");
  assert.equal(reactName("Global Header"), "GlobalHeader");
});

test("each React example imports its own export and only published companion components", async () => {
  const result = await build({
    absWorkingDir: root, entryPoints: ["src/component-browser/snippets.ts"],
    bundle: true, write: false, format: "esm", platform: "node",
  });
  const { componentCode } = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].contents).toString("base64"));
  const guide = await readFile(new URL("../src/component-browser/sections/REFERENCE.md", import.meta.url), "utf8");
  for (const type of Object.keys(reference)) {
    const example = componentCode(type);
    const name = reactName(type);
    const imports = example.match(/import \{ ([\w, ]+) \} from "@\/src\/components"/)?.[1].split(", ");
    assert.ok(imports?.includes(name), type);
    for (const item of imports) assert.ok(names.includes(item), type + " uses an unpublished component " + item);
    assert.ok(guide.includes("[`" + name + "`]("), type + " lacks a React reference");
  }
  assert.match(componentCode("Field", "project-details-textarea"), /<TextArea /);
});

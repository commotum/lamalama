import catalogData from "./catalog.generated.json";
import bindingsData from "./bindings.generated.json";

export type InventoryLevel = "atom" | "molecule" | "organism";
export type SourceFamilyGroup = "blocks" | "parts" | "sections";
export type BrowserView = "inventory" | "source";
export type PreviewTheme = "dark" | "light";

export type InventoryEntry = {
  id: string;
  name: string;
  level: string;
  levelKey: InventoryLevel;
  group: string;
  groupLabel: string;
  purpose: string;
  interactions: string;
  observedTemplates: string[];
  projectClasses: string[];
  utilityClasses: string[];
  classEvidenceStatus: string;
  confidence: string;
  representativeUrl: string;
  notes: string;
  runtimeFamilies: string[];
};

export type SourceFamilyPage = {
  file: string;
  url: string;
  route: string;
  label: string;
  count: number;
};

export type SourceFamily = {
  component: string;
  group: SourceFamilyGroup;
  wrapperExport: string;
  occurrences: number;
  sourcePageCount: number;
  exampleFile: string;
  inventoryIds: string[];
  pages: SourceFamilyPage[];
};

export type SourcePreviewBinding = {
  id: string;
  type: "source";
  family: string;
  families: string[];
  sourceFile: string;
  occurrence: number;
  selector?: string;
  selectorOccurrence?: number;
};

export type DemoPreviewBinding = {
  id: string;
  type: "demo";
  demo: string;
  preset: string;
  families: string[];
};

export type PagePreviewBinding = {
  id: string;
  type: "page";
  families: string[];
  sourceFile: string;
  selector?: string;
  selectorOccurrence?: number;
  state?: "visible" | "hover" | "media-visible" | "expanded";
  viewport?: "desktop" | "tablet" | "mobile";
};

export type PreviewBinding = SourcePreviewBinding | DemoPreviewBinding | PagePreviewBinding;

export const inventoryEntries = catalogData.inventory as InventoryEntry[];
export const sourceFamilies = catalogData.families as SourceFamily[];
export const previewBindings = bindingsData.bindings as PreviewBinding[];

export const inventoryById = new Map(inventoryEntries.map((entry) => [entry.id, entry]));
export const sourceFamilyByName = new Map(sourceFamilies.map((family) => [family.component, family]));
export const previewBindingById = new Map(previewBindings.map((binding) => [binding.id, binding]));

export const inventoryGroups = Object.entries(
  inventoryEntries.reduce<Record<string, { label: string; count: number }>>((groups, entry) => {
    const current = groups[entry.group] ?? { label: entry.groupLabel, count: 0 };
    current.count += 1;
    groups[entry.group] = current;
    return groups;
  }, {}),
).map(([key, value]) => ({ key, ...value }));

export function getPreviewBinding(id: string) {
  return previewBindingById.get(id);
}

export function getSourceFamily(component: string | undefined) {
  return component ? sourceFamilyByName.get(component) : undefined;
}

export function getDefaultSourcePage(component: string | undefined) {
  return getSourceFamily(component)?.pages[0];
}

export const componentBrowserStats = {
  inventoryCount: catalogData.inventoryCount,
  familyCount: catalogData.familyCount,
  sourcePageFileCount: catalogData.sourcePageFileCount,
};

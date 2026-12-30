import type { StoryKey } from "./stories";

// The same section can have different selectors on different page templates.
type Region = { key: StoryKey | "next-service"; label: string; selector: string };
function region(key: Region["key"], label: string, name: string): Region {
  return { key, label, selector: ".ll-section--" + name };
}
const cases = region("project-list", "Related Projects", "other_cases_services");
const clients = region("clients", "Clients", "logos");

export function pageRegions(id: string): Region[] {
  if (id === "page-contact") return [region("contact-section", "Contact", "contact")];
  const sections = id === "page-work" ? [region("work", "Work Index", "case_overview")] :
    id === "page-home" ? [
      region("project-list", "Selected Work", "case_highlighted"), region("services", "Services", "services"),
      clients, region("culture", "Culture", "culture"),
    ] : id === "page-about-us" ? [
      region("about-intro", "Introduction", "introduction_about"), region("values", "Values", "values"),
      region("awards", "Awards", "awards"), region("team-list", "Team", "team"), region("culture-gallery", "Gallery", "gallery"),
    ] : id.startsWith("page-services--") ? [
      region("next-service", "Next Service", "introduction_service"), region("benefits", "Benefits", "usps"), clients,
      region("features", "Features", "dual_content"), region("process", "Process", "process"),
      region("platforms", "Capabilities", "split_content"), cases,
    ] : id.startsWith("page-cases--") ? [region("case-detail", "Case Detail", "case_detail"), cases] : [];
  const hero = id === "page-home" ? "Landing" : id === "page-about-us" ? "Studio" : "Introduction";
  return [{ key: "hero", label: hero, selector: "#page" }, ...sections, { key: "footer", label: "Page Footer", selector: "footer" }];
}

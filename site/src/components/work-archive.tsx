"use client";

import { useMemo, useState } from "react";
import type { Project } from "@/src/data/site";
import { WorkSequence } from "./work";

const archiveFilters = [
  { label: "All", tag: null, count: 37 },
  { label: "Branding", tag: "Branding", count: 27 },
  { label: "Corporate", tag: "Corporate", count: 18 },
  { label: "Experience", tag: "Experience", count: 17 },
  { label: "Portfolio", tag: "Portfolio", count: 13 },
  { label: "Campaign", tag: "Campaign", count: 9 },
  { label: "E-commerce", tag: "Ecommerce", count: 6 },
] as const;

type ArchiveFilter = (typeof archiveFilters)[number]["label"];

export function WorkArchive({ items }: { items: Project[] }) {
  const [activeFilter, setActiveFilter] = useState<ArchiveFilter>("All");
  const activeDefinition = archiveFilters.find((filter) => filter.label === activeFilter) ?? archiveFilters[0];
  const visibleItems = useMemo(
    () => activeDefinition.tag ? items.filter((project) => project.tags.includes(activeDefinition.tag)) : items,
    [activeDefinition.tag, items],
  );

  return (
    <div className="work-archive__inner">
      <div className="work-archive__toolbar">
        <p className="work-archive__label">Filter work</p>
        <div className="work-filters" aria-label="Filter projects">
          {archiveFilters.map((filter) => (
            <button
              className={filter.label === activeFilter ? "is-active" : undefined}
              key={filter.label}
              type="button"
              aria-pressed={filter.label === activeFilter}
              onClick={() => setActiveFilter(filter.label)}
            >
              <span>{filter.label}</span>
              <sup>{filter.count}</sup>
            </button>
          ))}
        </div>
        <p className="work-archive__result" aria-live="polite">
          {visibleItems.length} {visibleItems.length === 1 ? "project" : "projects"}
        </p>
      </div>
      <WorkSequence items={visibleItems} />
    </div>
  );
}

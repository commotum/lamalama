"use client";

import { useState } from "react";
import { services } from "@/src/data/site";

export function ServiceTabs() {
  const [active, setActive] = useState(0);
  const service = services[active];

  return (
    <div className={`service-tabs theme-${service.theme}`}>
      <div className="service-tabs__nav" role="tablist" aria-label="Services">
        {services.map((item, index) => (
          <button
            key={item.slug}
            className={active === index ? "is-active" : ""}
            onClick={() => setActive(index)}
            role="tab"
            aria-selected={active === index}
            aria-controls={`service-panel-${item.slug}`}
            type="button"
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
            {item.slug === "websites" ? "Digital" : item.slug}
            <span aria-hidden="true">{active === index ? "−" : "+"}</span>
          </button>
        ))}
      </div>
      <div className="service-tabs__panel" role="tabpanel" id={`service-panel-${service.slug}`}>
        <div className="service-tabs__copy">
          <span className="eyebrow">[ {service.eyebrow} ]</span>
          <h3>{service.title}</h3>
          <p>{service.intro}</p>
          <a className="text-link" href={`/services/${service.slug}/`}>
            <span className="text-link__label">Explore service</span>
            <span aria-hidden="true" className="text-link__arrow">↗</span>
          </a>
        </div>
        <div className="service-tabs__capabilities">
          <span className="eyebrow">[ Capabilities ]</span>
          <ul>
            {service.process.flatMap((step) => step.capabilities).slice(0, 8).map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <img src={service.hero} alt="" />
      </div>
    </div>
  );
}

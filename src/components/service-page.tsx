import type { Service } from "@/src/data/site";
import { SourcePage } from "./source-page";

export function ServicePageTemplate({ service, dutch = false }: { service: Service; dutch?: boolean }) {
  return <SourcePage route={`${dutch ? "/nl" : ""}/services/${service.slug}/`} />;
}

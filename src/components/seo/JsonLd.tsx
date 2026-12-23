import { serializeJsonLd, type JsonLdNode } from "@/lib/seo/jsonLd";

/** One JSON-LD block. The body is escaped by `serializeJsonLd`, so no value can break out of the script. */
export function JsonLd({ data }: { data: JsonLdNode | JsonLdNode[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}

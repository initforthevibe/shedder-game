import type { MetadataRoute } from "next";
import { robotsConfig } from "@/lib/seo/robotsRules";

export default function robots(): MetadataRoute.Robots {
  return robotsConfig();
}

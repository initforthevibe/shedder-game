import { STORY_OG_ALT, renderStoryOgCard } from "./storyOgCard";

export const alt = STORY_OG_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return renderStoryOgCard();
}

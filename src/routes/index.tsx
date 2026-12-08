import { createFileRoute } from "@tanstack/react-router";
import { FrangoApp } from "@/components/frangometro/app";
import { HOME_DESCRIPTION, HOME_TITLE, shareMeta } from "@/lib/share-meta";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: HOME_TITLE },
      { name: "description", content: HOME_DESCRIPTION },
      { property: "og:title", content: HOME_TITLE },
      { property: "og:description", content: HOME_DESCRIPTION },
      { property: "og:type", content: "website" },
      ...shareMeta,
    ],
  }),
  component: Index,
});
function Index() {
  return <FrangoApp page="hoje" />;
}

import { createFileRoute } from "@tanstack/react-router";
import { RekaofelaApp } from "@/components/rekaofela-app";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { adminMealSearch?: string; payment?: string } => ({
    ...(typeof search["adminMealSearch"] === "string" ? { adminMealSearch: search["adminMealSearch"] } : {}),
    ...(typeof search["payment"] === "string" ? { payment: search["payment"] } : {}),
  }),
  component: Index,
  head: () => ({
    meta: [
      { title: "Rekaofela African Cuisine | Order online" },
      { name: "description", content: "Order South African favourites from Rekaofela African Cuisine." },
      { property: "og:title", content: "Rekaofela African Cuisine" },
      { property: "og:description", content: "Order South African favourites from Rekaofela African Cuisine." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Index() {
  return <RekaofelaApp />;
}

import { createServerFn } from "@tanstack/react-start";
import { signVisibleMenuImages } from "./menu-images.server";

// Public on purpose: it returns only time-limited links to pictures of meals on the public menu.
export const getMenuImageUrls = createServerFn({ method: "GET" }).handler(async () => signVisibleMenuImages());

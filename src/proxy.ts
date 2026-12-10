import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Proxy (у Next 16 так називається колишній middleware): адресу без мови
// перенаправляє на мовну версію, напр. / → /pl
export default createMiddleware(routing);

export const config = {
  // Усі адреси, крім /api, /_next, /_vercel і файлів із крапкою (favicon.ico тощо)
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};

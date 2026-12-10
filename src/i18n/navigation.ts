import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Обгортки над навігацією Next.js, які самі додають мову до адреси (/pl/..., /uk/...)
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);

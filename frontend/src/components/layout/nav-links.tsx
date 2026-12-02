"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-1 flex-col gap-1 px-2">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname.startsWith(item.href);
        const content = (
          <span
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              item.enabled
                ? active
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                : "cursor-not-allowed text-muted-foreground/40",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
            {!item.enabled && <span className="ml-auto text-[10px]">soon</span>}
          </span>
        );

        return item.enabled ? (
          <Link key={item.href} href={item.href} onClick={onNavigate}>
            {content}
          </Link>
        ) : (
          <div key={item.href}>{content}</div>
        );
      })}
    </nav>
  );
}

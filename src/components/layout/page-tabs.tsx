import { createContext, useContext, type ReactNode } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * URL-backed page tabs (`?view=<id>`). A long page is split into a few
 * focused sub-pages without restructuring its cards: wrap each existing
 * block in <TabPanel id="…"> where it already sits. A TabPanel rendered
 * outside a PageTabs (e.g. the same card reused on another page) always
 * renders, so wrapping is safe everywhere.
 */

export interface PageTabDef {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** Short hint shown under the tab bar for the active tab. */
  hint?: string;
  badge?: string | number | null;
}

const ActiveTabContext = createContext<string | null>(null);

export function PageTabs({
  tabs,
  children,
  className,
}: {
  tabs: PageTabDef[];
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const { pathname, searchStr } = useRouterState({
    select: (s) => ({ pathname: s.location.pathname, searchStr: s.location.searchStr }),
  });
  const params = new URLSearchParams(searchStr);
  const requested = params.get("view");
  const active = tabs.find((t) => t.id === requested)?.id ?? tabs[0]!.id;
  const activeDef = tabs.find((t) => t.id === active);

  const go = (id: string) => {
    const next = new URLSearchParams(searchStr);
    if (id === tabs[0]!.id) next.delete("view");
    else next.set("view", id);
    const qs = next.toString();
    router.history.push(`${pathname}${qs ? `?${qs}` : ""}`);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <ActiveTabContext.Provider value={active}>
      <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5", className)}>
        <div className="sticky top-14 z-20 -mx-1 border-b border-border/70 bg-background/95 px-1 backdrop-blur print:hidden">
          <div
            role="tablist"
            aria-label="Page sections"
            className="flex gap-1 overflow-x-auto [scrollbar-width:none]"
          >
            {tabs.map((t) => {
              const selected = t.id === active;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${t.id}`}
                  onClick={() => go(t.id)}
                  className={cn(
                    "relative inline-flex shrink-0 items-center gap-2 px-3.5 py-3 text-sm font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-t-md",
                    selected ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {Icon && <Icon className="size-4" />}
                  {t.label}
                  {t.badge !== undefined && t.badge !== null && t.badge !== "" && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                        selected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {t.badge}
                    </span>
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-2 -bottom-px h-0.5 rounded-full transition-colors",
                      selected ? "bg-primary" : "bg-transparent",
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>
        {activeDef?.hint && (
          <p className="-mt-2 text-xs text-muted-foreground print:hidden">{activeDef.hint}</p>
        )}
        <div
          role="tabpanel"
          id={`panel-${active}`}
          aria-labelledby={`tab-${active}`}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5"
        >
          {children}
        </div>
      </div>
    </ActiveTabContext.Provider>
  );
}

/** Renders its children only on the listed tab(s); always renders outside PageTabs. */
export function TabPanel({ id, children }: { id: string | string[]; children: ReactNode }) {
  const active = useContext(ActiveTabContext);
  if (active === null) return <>{children}</>;
  const ids = Array.isArray(id) ? id : [id];
  return ids.includes(active) ? <>{children}</> : null;
}

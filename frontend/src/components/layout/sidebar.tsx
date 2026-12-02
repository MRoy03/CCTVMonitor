import { NavLinks } from "./nav-links";

export function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 border-r bg-background md:flex md:flex-col">
      <div className="px-4 py-5 text-lg font-semibold">CIP</div>
      <NavLinks />
    </aside>
  );
}

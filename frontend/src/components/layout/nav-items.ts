import {
  LayoutDashboard,
  Video,
  Zap,
  ClipboardList,
  FileText,
  Bell,
  ThumbsUp,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  enabled: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, enabled: true },
  { href: "/sources", label: "Sources", icon: Video, enabled: true },
  { href: "/rules", label: "Rules", icon: Zap, enabled: true },
  { href: "/profiles", label: "Monitoring Profiles", icon: ClipboardList, enabled: false },
  { href: "/reports", label: "Reports", icon: FileText, enabled: true },
  { href: "/alerts", label: "Alerts", icon: Bell, enabled: false },
  { href: "/feedback", label: "Feedback", icon: ThumbsUp, enabled: true },
  { href: "/settings", label: "Settings", icon: Settings, enabled: false },
];

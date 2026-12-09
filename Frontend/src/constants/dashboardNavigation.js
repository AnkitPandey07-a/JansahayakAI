import {
  Bell,
  Bot,
  Bookmark,
  ClipboardCheck,
  FolderOpen,
  Home,
  LayoutDashboard,
  Search,
  Settings,
  UserRound,
} from "lucide-react";

export const dashboardNavigation = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Explore Schemes",
    path: "/schemes",
    icon: Search,
  },
  {
    label: "Recommended Schemes",
    path: "/recommended-schemes",
    icon: Bookmark,
  },
  {
    label: "Check Eligibility",
    path: "/eligibility-checker",
    icon: ClipboardCheck,
  },
  {
    label: "AI Assistant",
    path: "/chat",
    icon: Bot,
  },
  {
    label: "My Documents",
    path: "/documents",
    icon: FolderOpen,
  },
  {
    label: "Notifications",
    path: "/notifications",
    icon: Bell,
  },
  {
    label: "Saved Schemes",
    path: "/saved-schemes",
    icon: Bookmark,
  },
  {
    label: "Profile & Settings",
    path: "/profile",
    icon: Settings,
  },
];

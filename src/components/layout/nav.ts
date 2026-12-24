import type { Role } from "@/lib/constants";

export type NavItem = { href: string; label: string; labelEn: string; icon: string; exact?: boolean };
export type NavGroup = { title?: string; titleEn?: string; items: NavItem[] };

/** Navigation per role. Icons are lucide names resolved in Sidebar. */
export const NAV: Record<Role, NavGroup[]> = {
  BENEFICIARY: [
    {
      items: [
        { href: "/beneficiary", label: "الرئيسية", labelEn: "Home", icon: "home", exact: true },
        { href: "/beneficiary/complaints/new", label: "تقديم شكوى", labelEn: "Submit a complaint", icon: "filePlus" },
        { href: "/beneficiary/complaints", label: "شكاواي", labelEn: "My complaints", icon: "files" },
        { href: "/user-guide", label: "دليل استخدام المنصة", labelEn: "User Guide", icon: "guide" },
      ],
    },
  ],
  ADMIN: [
    {
      items: [
        { href: "/admin", label: "لوحة المتابعة", labelEn: "Dashboard", icon: "dashboard", exact: true },
        { href: "/admin/complaints", label: "الشكاوى", labelEn: "Complaints", icon: "files" },
        { href: "/admin/early-warning", label: "الإنذار المبكر", labelEn: "Early warning", icon: "alert" },
        { href: "/admin/workload", label: "توزيع العمل", labelEn: "Workload", icon: "users" },
        { href: "/admin/reports", label: "التقارير", labelEn: "Reports", icon: "chart" },
      ],
    },
    {
      title: "الإدارة", titleEn: "Administration",
      items: [
        { href: "/admin/users", label: "المستخدمون والصلاحيات", labelEn: "Users and permissions", icon: "shield" },
        { href: "/admin/settings", label: "البيانات المرجعية", labelEn: "Reference data", icon: "settings" },
        { href: "/admin/audit", label: "سجل التدقيق", labelEn: "Audit log", icon: "history" },
        { href: "/admin/outbox", label: "الرسائل المحاكاة", labelEn: "Simulated messages", icon: "mail" },
      ],
    },
  ],
  RESEARCHER: [
    {
      items: [
        { href: "/researcher", label: "مساحة العمل", labelEn: "Workspace", icon: "dashboard", exact: true },
        { href: "/researcher/complaints", label: "الشكاوى المسندة", labelEn: "Assigned complaints", icon: "files" },
      ],
    },
  ],
  DEPARTMENT_REP: [
    {
      items: [{ href: "/department", label: "طلبات الإفادة", labelEn: "Response requests", icon: "inbox", exact: false }],
    },
  ],
  PROVIDER_REP: [
    {
      items: [
        { href: "/provider", label: "الرئيسية", labelEn: "Home", icon: "dashboard", exact: true },
        { href: "/provider/requests", label: "طلبات الإفادة", labelEn: "Response requests", icon: "inbox" },
        { href: "/provider/decisions", label: "القرارات والتنفيذ", labelEn: "Decisions and implementation", icon: "gavel" },
      ],
    },
  ],
  COMMITTEE_MEMBER: [
    {
      items: [
        { href: "/committee", label: "الشكاوى المعروضة", labelEn: "Complaints under review", icon: "gavel", exact: true },
        { href: "/committee/decisions", label: "القرارات الصادرة", labelEn: "Issued decisions", icon: "archive" },
      ],
    },
  ],
};

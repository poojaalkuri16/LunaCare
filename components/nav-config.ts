import {
  CalendarDays,
  ChartLine,
  FileText,
  HeartPulse,
  House,
  Salad,
  Settings,
  Sparkles,
  Activity,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  mobileLabel: string
  icon: LucideIcon
  description: string
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/home', label: 'Home', mobileLabel: 'Home', icon: House, description: 'Today at a glance' },
  { href: '/food', label: 'Food & Nutrition', mobileLabel: 'Food', icon: Salad, description: 'Meals, ratings and ideas' },
  { href: '/periods', label: 'Period Tracker', mobileLabel: 'Periods', icon: CalendarDays, description: 'Cycles, calendar and moon' },
  { href: '/symptoms', label: 'Symptoms', mobileLabel: 'Symptoms', icon: Activity, description: 'Daily symptom journal' },
  { href: '/lifestyle', label: 'Lifestyle', mobileLabel: 'Lifestyle', icon: HeartPulse, description: 'Habits, sleep, water, journal' },
  { href: '/patterns', label: 'My Body Patterns', mobileLabel: 'Patterns', icon: Sparkles, description: 'Gentle correlations' },
  { href: '/insights', label: 'Insights & Progress', mobileLabel: 'Insights', icon: ChartLine, description: 'Weekly report and trends' },
  { href: '/report', label: 'Health Report', mobileLabel: 'Report', icon: FileText, description: 'Doctor visit preparation' },
  { href: '/settings', label: 'Profile & Settings', mobileLabel: 'Profile', icon: Settings, description: 'Your preferences and data' },
]

export const MOBILE_PRIMARY_HREFS = ['/home', '/food', '/periods', '/symptoms', '/settings']

export const MOBILE_PRIMARY_ITEMS = MOBILE_PRIMARY_HREFS.map(
  (href) => NAV_ITEMS.find((item) => item.href === href) as NavItem,
)

export const MORE_ITEMS = NAV_ITEMS.filter((item) => !MOBILE_PRIMARY_HREFS.includes(item.href))

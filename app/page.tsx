import type { Metadata } from 'next'
import { LandingPage, type LandingPreview } from '@/components/landing'
import { getDailyFoodScore } from '@/lib/nutrition'
import { getDailyWellness, getCycleInfo, PHASE_META } from '@/lib/health'
import { getSession, prepareDatabase } from '@/lib/auth'
import { todayKey } from '@/lib/date'
import { loadWellnessData } from '@/lib/wellness'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'LunaCare — Understand your body. Embrace your rhythm.',
  description:
    'A gentle, private PCOS wellness space to understand your cycles, nourish your body with Indian food, notice your symptoms and prepare for doctor visits.',
}

const GUEST_PREVIEW: LandingPreview = {
  cycleDay: 12,
  cycleSummary: 'Example cycle day · your cycle details appear here after you start tracking.',
  wellnessScore: 76,
  wellnessIsExample: true,
  wellnessRating: 'Example snapshot',
  wellnessNote: 'Your personal wellness summary begins when you log your first check-in.',
  proteinPercent: 68,
  fibrePercent: 54,
  nutritionIsExample: true,
}

function targetPercent(amount: number, target: number, hasData: boolean): number | null {
  if (!hasData) return null
  return Math.min(100, Math.round((amount / Math.max(1, target)) * 100))
}

async function getAccountPreview(userId: string, userName: string): Promise<LandingPreview> {
  const data = await loadWellnessData(userId, userName)
  const today = todayKey()
  const cycle = getCycleInfo(data, today)
  const wellness = getDailyWellness(data, today)
  const food = getDailyFoodScore(data, today)
  const phase = cycle.phase ? PHASE_META[cycle.phase].label.toLowerCase() : 'cycle'
  const cycleSummary = !cycle.hasData
    ? 'Example cycle day · log a period start in your account to see your cycle estimate.'
    : cycle.daysRemaining === 0
      ? `Estimated ${phase} phase · next period expected today`
      : cycle.daysRemaining !== undefined
        ? `Estimated ${phase} phase · next period in about ${cycle.daysRemaining} day${cycle.daysRemaining === 1 ? '' : 's'}`
        : `Estimated ${phase} phase · next period estimate is ${cycle.daysDelayed} day${cycle.daysDelayed === 1 ? '' : 's'} past`

  return {
    cycleDay: cycle.hasData ? cycle.cycleDay ?? null : 12,
    cycleSummary,
    wellnessScore: wellness.hasAny ? wellness.score : 76,
    wellnessIsExample: !wellness.hasAny,
    wellnessRating: wellness.hasAny ? wellness.rating : 'Example snapshot',
    wellnessNote: wellness.hasAny
      ? wellness.ratingNote
      : 'Example score · log a meal or daily check-in to see your personal wellness summary.',
    proteinPercent: food.hasData ? targetPercent(food.totals.protein, data.profile.proteinTarget, true) : 68,
    fibrePercent: food.hasData ? targetPercent(food.totals.fibre, data.profile.fibreTarget, true) : 54,
    nutritionIsExample: !food.hasData,
  }
}

export default async function Page() {
  await prepareDatabase()
  const session = await getSession()
  const preview = session?.user ? await getAccountPreview(session.user.id, session.user.name) : GUEST_PREVIEW

  return <LandingPage preview={preview} />
}

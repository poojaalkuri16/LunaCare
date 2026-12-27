import type { Metadata } from 'next'
import { NutritionTracker } from '@/components/food/nutrition-tracker'

export const metadata: Metadata = {
  title: 'Food & Nutrition',
  description: 'An Indian-food-friendly meal diary with gentle ratings, a food library and daily suggestions.',
}

export default function FoodPage() {
  return <NutritionTracker />
}

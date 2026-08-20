import type { FoodDefinition } from '../types/domain'

function normalizeFoodName(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('zh-CN')
    .replace(/[\s·・._\-（）()]+/g, '')
}

function isSubsequence(query: string, candidate: string): boolean {
  let queryIndex = 0
  for (const character of candidate) {
    if (character === query[queryIndex]) queryIndex += 1
    if (queryIndex === query.length) return true
  }
  return false
}

function matchRank(name: string, query: string): number | null {
  if (name === query) return 0
  if (name.startsWith(query)) return 1
  if (name.includes(query)) return 2
  if (isSubsequence(query, name)) return 3
  return null
}

export function searchFoodsByName<T extends Pick<FoodDefinition, 'name'>>(
  foods: readonly T[],
  rawQuery: string,
  limit = 6,
): T[] {
  const query = normalizeFoodName(rawQuery)
  if (!query || limit <= 0) return []
  return foods
    .map((food, index) => {
      const name = normalizeFoodName(food.name)
      return { food, index, name, rank: matchRank(name, query) }
    })
    .filter((entry): entry is typeof entry & { rank: number } => entry.rank !== null)
    .sort((left, right) => left.rank - right.rank || left.name.length - right.name.length || left.index - right.index)
    .slice(0, limit)
    .map((entry) => entry.food)
}

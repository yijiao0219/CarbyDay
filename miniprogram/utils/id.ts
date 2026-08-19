let sequence = 0

export function createId(prefix: string, now = Date.now()): string {
  sequence = (sequence + 1) % 1_000_000
  const random = Math.floor(Math.random() * 1_000_000)
  return `${prefix}_${now.toString(36)}_${sequence.toString(36)}_${random.toString(36)}`
}

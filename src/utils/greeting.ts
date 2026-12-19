export function greeting(d = new Date()): { title: string; line: string } {
  const h = d.getHours()
  if (h >= 5 && h < 12) return { title: 'Good morning.', line: 'Take a moment for yourself.' }
  if (h >= 12 && h < 17) return { title: 'Good afternoon.', line: 'Your space is waiting.' }
  if (h >= 17 && h < 22) return { title: 'Good evening.', line: 'Let your thoughts settle.' }
  return { title: 'It is late.', line: 'Be gentle with yourself tonight.' }
}

// Daily reflections. Most are written for Alone Space. The attributed lines are
// from public-domain works: Thoreau, "Walden" (1854), and Emerson, "Self-Reliance" (1841).
export interface Quote {
  text: string
  by?: string
}

export const QUOTES: Quote[] = [
  { text: 'Being alone is not always loneliness. Sometimes, it is a space to reconnect with yourself.' },
  { text: 'I never found the companion that was so companionable as solitude.', by: 'Henry David Thoreau, Walden' },
  { text: 'Nothing can bring you peace but yourself.', by: 'Ralph Waldo Emerson, Self-Reliance' },
  { text: 'I have a great deal of company in my house; especially in the morning, when nobody calls.', by: 'Henry David Thoreau, Walden' },
  { text: 'You do not have to fill every quiet moment. Some of them are already full.' },
  { text: 'Rest is not a reward for finishing. It is part of how you keep going.' },
  { text: 'A thought written down is a thought you no longer have to carry.' },
  { text: 'The world can wait a few minutes. You are allowed to come first.' },
  { text: 'Quiet is not empty. It is room.' },
  { text: 'Notice what you feel without needing to fix it right away.' },
  { text: 'Some days, simply showing up for yourself is enough.' },
  { text: 'You can step back from the noise without stepping away from your life.' },
  { text: 'Protecting your peace is not selfish. It is maintenance.' },
  { text: 'Let today be lighter than you expected.' },
  { text: 'Not every question needs an answer tonight.' },
  { text: 'Slow is also a direction.' },
  { text: 'The more you listen to yourself, the clearer your own voice becomes.' },
  { text: 'You are allowed to change your mind, your pace, and your plans.' },
  { text: 'A few deep breaths can be the longest pause in a busy day.' },
  { text: 'Your attention is precious. Spend some of it on yourself.' },
  { text: 'Solitude is where you meet the person you are when no one is watching.' },
  { text: 'You do not owe the world constant availability.' },
  { text: 'Small rituals make a quiet life feel full.' },
  { text: 'It is fine to leave a thought unfinished and come back to it later.' },
  { text: 'Peace often arrives quietly, in ordinary moments.' },
  { text: 'Let the day settle before you judge it.' },
  { text: 'A closed door can be an act of care.' },
  { text: 'You are not behind. You are on your own path, at your own pace.' },
  { text: 'Write it down, set it aside, and breathe.' },
  { text: 'There is strength in knowing what you need.' },
  { text: 'Be curious about your feelings rather than afraid of them.' },
  { text: 'The quiet you create today is a gift to tomorrow.' },
  { text: 'Kindness toward yourself is still kindness.' },
  { text: 'Every return to stillness counts, no matter how many times you drift.' },
  { text: 'You can be gentle and still be strong.' },
  { text: 'Time alone is time well spent when it brings you back to yourself.' },
  { text: 'Let go of one small thing today.' },
  { text: 'Your thoughts are visitors. You do not have to host all of them.' },
  { text: 'Some of the best conversations are with yourself.' },
  { text: 'Today, choose one thing that makes your space feel like yours.' },
]

/** Same quote all day, a different one each day. */
export function quoteForDay(iso: string): Quote {
  let h = 0
  for (const c of iso) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return QUOTES[h % QUOTES.length]
}

import type { ContentLink } from '@/lib/content/types'

/** Live tools, listed on /tools and in the sitemap. Add the next one here when it ships. */
export const TOOLS: ContentLink[] = [
  {
    label: 'Google Maps Rank Checker',
    href: '/tools/google-maps-rank-checker',
    description: 'See where your Dubai business ranks on Google Maps from 25 points around it, and which competitors hold the top three.',
  },
  {
    label: 'Website Cost Calculator',
    href: '/tools/website-cost-calculator',
    description: 'Estimate the cost of a new website or redesign in Dubai and the UAE, then request an exact proposal.',
  },
  {
    label: 'AI Profit Calculator',
    href: '/tools/ai-profit-calculator',
    description: 'See what answering missed enquiries, following up quotes and automating admin could earn, and how fast AI would pay for itself.',
  },
]

/** In progress, named on /tools without a link. */
export const UPCOMING_TOOLS = ['Website Brief Generator', 'Website Grader']

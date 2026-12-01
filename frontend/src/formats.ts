export type FormatId = 'A' | 'B' | 'C' | 'D' | 'E'

export interface FormatTemplate {
  id: FormatId
  name: string
  label: string
  width: number
  height: number
  ratio: string
  primaryUse: string
}

export const FORMAT_TEMPLATES: FormatTemplate[] = [
  {
    id: 'A',
    name: 'Square',
    label: 'A — Square',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    primaryUse: 'General posts, carousels, product images',
  },
  {
    id: 'B',
    name: 'Portrait',
    label: 'B — Portrait',
    width: 1080,
    height: 1350,
    ratio: '4:5',
    primaryUse: 'Infographics, professional posts, storytelling',
  },
  {
    id: 'C',
    name: 'Landscape',
    label: 'C — Landscape',
    width: 1920,
    height: 1080,
    ratio: '16:9',
    primaryUse: 'Videos, presentations, promotional material',
  },
  {
    id: 'D',
    name: 'Vertical',
    label: 'D — Vertical',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    primaryUse: 'Reels, Stories, short-form videos',
  },
  {
    id: 'E',
    name: 'Wide',
    label: 'E — Wide',
    width: 1200,
    height: 628,
    ratio: '1.91:1',
    primaryUse: 'Link previews, professional announcements',
  },
]

export const DEFAULT_FORMAT_ID: FormatId = 'D'

export function getFormatTemplate(id: string | null | undefined): FormatTemplate {
  return FORMAT_TEMPLATES.find((f) => f.id === id) ?? FORMAT_TEMPLATES[3]
}

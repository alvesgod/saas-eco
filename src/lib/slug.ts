import { isValidSlug } from './tenant'

/** "Moda Fitness da Gabi!" -> "moda-fitness-da-gabi" */
export function slugify(text: string, max = 40): string {
  return text
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '')
}

export { isValidSlug }

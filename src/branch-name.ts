export const branchTypeOptions = ['feature', 'bugfix', 'hotfix'] as const
export type BranchType = typeof branchTypeOptions[number]

const branchTypes = new Set<string>(branchTypeOptions)

export function slugify(value: string): string {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function createBranchName(type: string, taskId: string | number, title: string): string {
  const id = String(taskId).trim()
  const slug = slugify(title)
  if (!branchTypes.has(type) || !/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(id) || !slug) return ''
  return `${type}/${id}-${slug}`
}

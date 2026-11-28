import * as allure from 'allure-js-commons'

export type SeverityLevel = 'blocker' | 'critical' | 'normal' | 'minor' | 'trivial'

export interface AllureCaseMeta {
  readonly epic: string
  readonly feature: string
  readonly story?: string
  readonly severity?: SeverityLevel
  readonly owner?: string
  readonly tags?: readonly string[]
}

/**
 * Standard Allure metadata helper so every spec follows the same taxonomy
 * before and after repository splitting.
 */
export async function applyAllureMeta(meta: AllureCaseMeta): Promise<void> {
  await allure.epic(meta.epic)
  await allure.feature(meta.feature)
  if (meta.story) await allure.story(meta.story)
  if (meta.severity) await allure.severity(meta.severity)
  if (meta.owner) await allure.owner(meta.owner)
  if (meta.tags?.length) {
    await allure.tags(...meta.tags)
  }
}

export async function step<T>(name: string, body: () => Promise<T>): Promise<T> {
  return allure.step(name, body)
}

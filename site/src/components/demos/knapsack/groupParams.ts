import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'
import type { Group } from './groupSolver.ts'

export interface GroupParams {
  groups: Group[]
  cap: number
}

export type GroupExample = ConsoleExample<GroupParams>

export const randomGroups = (): GroupParams => ({
  groups: list(between(2, 3), () => list(between(1, 3), () => ({ w: between(1, 5), v: between(1, 9) }))),
  cap: between(5, 10),
})

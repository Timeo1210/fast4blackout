//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'

const ignores = [
  '**/routeTree.gen.ts',
  'dist/**',
  'node_modules/**',
  'src/hooks/useUserDeviceMobile.ts',
  'src/components/ui/*',
  'src/lib/types.gen.ts',
]

export default [
  ...tanstackConfig,
  {
    // ignore generated files and common build output to avoid noisy linting
    ignores,
  },
]

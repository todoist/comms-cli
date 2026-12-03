import { defineConfig } from 'vitest/config'

// The agent tooling's tests: `npm run test:agents`. They check the tooling in `.agents/`, not the
// package, so `npm test` (and the publish that runs it) leaves them out.
export default defineConfig({
    test: {
        include: ['.agents/scripts/**/*.test.ts'],
    },
})

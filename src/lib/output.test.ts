import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BaseCliError } from './errors.js'
import { isAccessible, resetGlobalArgs } from './global-args.js'
import {
    filterEntityFields,
    formatError,
    formatErrorJson,
    formatJson,
    formatNdjson,
    formatPaginatedJson,
} from './output.js'

vi.mock('chalk')

describe('isAccessible', () => {
    const originalArgv = [...process.argv]

    beforeEach(() => {
        resetGlobalArgs()
        process.argv = ['node', 'tdc']
    })

    afterEach(() => {
        delete process.env.TDC_ACCESSIBLE
        process.argv = originalArgv
        resetGlobalArgs()
    })

    it('returns false by default', () => {
        expect(isAccessible()).toBe(false)
    })

    it('returns true when TDC_ACCESSIBLE=1', () => {
        process.env.TDC_ACCESSIBLE = '1'
        expect(isAccessible()).toBe(true)
    })

    it('returns false when TDC_ACCESSIBLE is set to other values', () => {
        process.env.TDC_ACCESSIBLE = '0'
        expect(isAccessible()).toBe(false)
        process.env.TDC_ACCESSIBLE = 'true'
        expect(isAccessible()).toBe(false)
    })

    it('returns true when --accessible is in argv', () => {
        process.argv = ['node', 'tdc', '--accessible']
        resetGlobalArgs()
        expect(isAccessible()).toBe(true)
    })
})

describe('formatError with BaseCliError', () => {
    it('formats a cli-core CliError instance (code, message, hints)', () => {
        const err = new BaseCliError('FILE_READ_ERROR', 'Could not read changelog file', {
            hints: ['Check the file path'],
        })
        const result = formatError(err)
        expect(result).toContain('Error: FILE_READ_ERROR')
        expect(result).toContain('Could not read changelog file')
        expect(result).toContain('Check the file path')
    })
})

describe('formatErrorJson with BaseCliError', () => {
    it('serializes a cli-core CliError instance', () => {
        const err = new BaseCliError('INVALID_TYPE', 'Count must be a positive integer')
        const parsed = JSON.parse(formatErrorJson(err))
        expect(parsed).toEqual({
            error: {
                code: 'INVALID_TYPE',
                message: 'Count must be a positive integer',
                hints: undefined,
            },
        })
    })
})

describe('user credential redaction', () => {
    const user = {
        id: 1,
        fullName: 'Jane',
        lang: 'en',
        token: 'SECRET-SESSION-TOKEN',
        cometChannel: 'SECRET-COMET-CHANNEL',
    }

    // Each case returns the first serialised user so the omission itself is pinned,
    // not just the absence of the secret strings (a placeholder would pass the latter).
    it.each([
        ['formatJson', () => JSON.parse(formatJson(user, 'user', true))],
        ['formatJson array', () => JSON.parse(formatJson([user], 'user', true))[0]],
        ['formatNdjson', () => JSON.parse(formatNdjson([user], 'user', true))],
        [
            'formatPaginatedJson',
            () =>
                JSON.parse(formatPaginatedJson({ results: [user], nextCursor: null }, 'user', true))
                    .results[0],
        ],
        ['filterEntityFields', () => filterEntityFields(user, 'user', true)],
    ])('%s omits credentials but keeps other full fields', (_name, run) => {
        const out = run()
        expect(out).not.toHaveProperty('token')
        expect(out).not.toHaveProperty('cometChannel')
        expect(out).toHaveProperty('lang', 'en')
    })

    it('leaves other entity types untouched', () => {
        const out = formatJson({ id: 'c1', token: 'keep' }, 'channel', true)
        expect(out).toContain('keep')
    })

    it('returns the input untouched for entity types without secrets', () => {
        const channels = [{ id: 'c1' }]
        expect(filterEntityFields(channels, 'channel', true)).toBe(channels)
    })
})

import { captureConsole, createTestProgram } from '@todoist/cli-core/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const refsMocks = vi.hoisted(() => ({
    resolveWorkspaceRef: vi.fn(),
    resolveUserRefs: vi.fn(),
    resolveChannelId: vi.fn(),
    resolveConversationId: vi.fn(),
}))

const searchApiMocks = vi.hoisted(() => ({
    extendedSearch: vi.fn(),
}))

vi.mock('../lib/api.js', () => ({
    getCurrentWorkspaceId: vi.fn().mockResolvedValue(1),
}))

vi.mock('../lib/refs.js', () => refsMocks)

vi.mock('../lib/global-args.js', async (importOriginal) => ({
    ...(await importOriginal()),
    includePrivateChannels: vi.fn().mockReturnValue(true),
}))

vi.mock('../lib/public-channels.js', () => ({
    getPublicChannelIds: vi.fn(),
}))

vi.mock('../lib/search-api.js', () => searchApiMocks)

vi.mock('chalk')

import { includePrivateChannels } from '../lib/global-args.js'
import { getPublicChannelIds } from '../lib/public-channels.js'
import { registerSearchCommand } from './search.js'

const createProgram = () => createTestProgram(registerSearchCommand)

describe('search --workspace conflict', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        refsMocks.resolveWorkspaceRef.mockResolvedValue({ id: 1, name: 'Doist' })
        searchApiMocks.extendedSearch.mockResolvedValue({
            items: [],
            hasMore: false,
            isPlanRestricted: false,
        })
    })

    it('errors when both positional and --workspace are provided', async () => {
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'search', 'query', 'Doist', '--workspace', 'Other']),
        ).rejects.toThrow('Cannot specify workspace both as argument and --workspace flag')
    })

    it('parses channel and conversation refs using resolvers', async () => {
        refsMocks.resolveChannelId.mockImplementation((ref: string) => {
            if (ref === 'id:10') return 10
            if (ref === 'https://comms.todoist.com/a/1/ch/20') return 20
            throw new Error('Unexpected channel ref')
        })
        refsMocks.resolveConversationId.mockImplementation((ref: string) => {
            if (ref === 'id:30') return 30
            if (ref === 'https://comms.todoist.com/a/1/msg/40') return 40
            throw new Error('Unexpected conversation ref')
        })

        const program = createProgram()
        captureConsole('log')
        await program.parseAsync([
            'node',
            'tdc',
            'search',
            'query',
            '--channel',
            'id:10,https://comms.todoist.com/a/1/ch/20',
            '--conversation',
            'id:30,https://comms.todoist.com/a/1/msg/40',
        ])

        expect(searchApiMocks.extendedSearch).toHaveBeenCalledWith(
            expect.objectContaining({
                channelIds: [10, 20],
                conversationIds: [30, 40],
            }),
        )
    })

    it('fetches every page when --all is set', async () => {
        searchApiMocks.extendedSearch
            .mockResolvedValueOnce({
                items: [],
                hasMore: true,
                nextCursorMark: 'cursor-1',
                isPlanRestricted: false,
            })
            .mockResolvedValueOnce({
                items: [],
                hasMore: false,
                isPlanRestricted: false,
            })

        const program = createProgram()
        captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'query', '--all'])

        expect(searchApiMocks.extendedSearch).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({
                query: 'query',
                cursor: undefined,
            }),
        )
        expect(searchApiMocks.extendedSearch).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                query: 'query',
                cursor: 'cursor-1',
            }),
        )
    })
})

describe('search filters', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        refsMocks.resolveWorkspaceRef.mockResolvedValue({ id: 1, name: 'Doist' })
        searchApiMocks.extendedSearch.mockResolvedValue({
            items: [],
            hasMore: false,
            isPlanRestricted: false,
        })
    })

    const search = (...args: string[]) => {
        captureConsole('log')
        return createProgram().parseAsync(['node', 'tdc', 'search', 'query', ...args])
    }

    it('sends --since and --until dates as whole UTC days, in any time zone', async () => {
        const originalTz = process.env.TZ
        process.env.TZ = 'America/New_York'
        try {
            await search('--since', '2026-11-13', '--until', '2026-12-04')
        } finally {
            if (originalTz === undefined) delete process.env.TZ
            else process.env.TZ = originalTz
        }

        expect(searchApiMocks.extendedSearch).toHaveBeenCalledWith(
            expect.objectContaining({ afterTs: 1794528000, beforeTs: 1796428799 }),
        )
    })

    it('reads a date and time as given, to the second', async () => {
        await search('--until', '2026-12-07T04:05:06.789+02:00')

        expect(searchApiMocks.extendedSearch).toHaveBeenCalledWith(
            expect.objectContaining({ beforeTs: 1796609106 }),
        )
    })

    it.each([
        ['--since', 'next week'],
        ['--since', '2026-12-7'],
        ['--until', '2026-02-30'],
        ['--until', '2026-02-30T12:00:00Z'],
        ['--until', ''],
    ])('rejects %s "%s" before any lookup', async (flag, value) => {
        await expect(search('--workspace', 'Doist', flag, value)).rejects.toMatchObject({
            code: 'INVALID_DATE',
        })

        expect(refsMocks.resolveWorkspaceRef).not.toHaveBeenCalled()
        expect(searchApiMocks.extendedSearch).not.toHaveBeenCalled()
    })

    it.each(['--author', '--to'])('rejects a second %s user before any lookup', async (flag) => {
        await expect(search('--workspace', 'Doist', flag, 'Ada,Grace')).rejects.toMatchObject({
            code: 'INVALID_REF',
        })

        expect(refsMocks.resolveWorkspaceRef).not.toHaveBeenCalled()
        expect(refsMocks.resolveUserRefs).not.toHaveBeenCalled()
    })

    it('sends one --author and one --to user', async () => {
        refsMocks.resolveUserRefs.mockResolvedValueOnce([7]).mockResolvedValueOnce([9])

        await search('--author', 'Ada', '--to', 'Grace')

        expect(searchApiMocks.extendedSearch).toHaveBeenCalledWith(
            expect.objectContaining({ authorId: 7, toUserId: 9 }),
        )
    })
})

describe('search result URLs', () => {
    const conversationResult = {
        id: 'conversation_BY2ETq2pEneE5MxErhvx5',
        type: 'conversation',
        title: "Jack's Outcasts",
        snippet: "Jack's Outcasts",
        snippetCreatorId: 23910351,
        snippetLastUpdated: new Date('2026-11-04T00:00:00Z'),
        conversationId: 'BY2ETq2pEneE5MxErhvx5',
    }

    async function searchForUrl(result: Record<string, unknown>): Promise<string> {
        searchApiMocks.extendedSearch.mockResolvedValue({
            items: [result],
            hasMore: false,
            isPlanRestricted: false,
        })
        const program = createProgram()
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'Outcasts', '--json'])

        return JSON.parse(logSpy.mock.calls[0][0]).results[0].url
    }

    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('links a chat with no messageId to the conversation', async () => {
        await expect(searchForUrl(conversationResult)).resolves.toMatch(
            /\/1\/msg\/BY2ETq2pEneE5MxErhvx5\/$/,
        )
    })

    it('links a message hit to the message in its conversation', async () => {
        await expect(
            searchForUrl({ ...conversationResult, messageId: 'Cgim4JfqR97yE3PoxUYrj' }),
        ).resolves.toMatch(/\/1\/msg\/BY2ETq2pEneE5MxErhvx5\/m\/Cgim4JfqR97yE3PoxUYrj\/?$/)
    })
})

describe('search result links', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(includePrivateChannels).mockReturnValue(true)
    })

    function mockThreadHit(commentId?: string, closed?: boolean) {
        searchApiMocks.extendedSearch.mockResolvedValue({
            items: [
                {
                    id: 'thread_thread-1',
                    type: 'thread',
                    title: 'Release',
                    snippet: 'Release',
                    snippetLastUpdated: new Date('2026-01-01T00:00:00Z'),
                    threadId: 'thread-1',
                    channelId: 'channel-1',
                    commentId,
                    closed,
                },
            ],
            hasMore: false,
            isPlanRestricted: false,
        })
    }

    it('links a comment hit to the comment', async () => {
        mockThreadHit('comment-1')
        const program = createProgram()
        const log = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'Release'])

        expect(log).toHaveBeenCalledWith(
            expect.stringContaining('/ch/channel-1/t/thread-1/c/comment-1'),
        )
    })

    it.each([
        { closed: true, line: '[thread] Release (closed)' },
        { closed: false, line: '[thread] Release' },
        { closed: undefined, line: '[thread] Release' },
    ])('titles a thread hit with closed: $closed as "$line"', async ({ closed, line }) => {
        mockThreadHit(undefined, closed)
        const program = createProgram()
        const log = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'Release'])

        expect(log).toHaveBeenCalledWith(line)
    })

    it('links a thread hit to the thread', async () => {
        mockThreadHit()
        const program = createProgram()
        const log = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'Release'])

        expect(log).toHaveBeenCalledWith(expect.stringMatching(/\/ch\/channel-1\/t\/thread-1\/?$/))
    })
})

describe('search --type conversations', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(includePrivateChannels).mockReturnValue(true)
        searchApiMocks.extendedSearch.mockResolvedValue({
            items: [],
            hasMore: false,
            isPlanRestricted: false,
        })
    })

    it('requests the conversations type', async () => {
        const program = createProgram()
        captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'Outcasts', '--type', 'conversations'])

        expect(searchApiMocks.extendedSearch).toHaveBeenCalledWith(
            expect.objectContaining({ query: 'Outcasts', type: 'conversations' }),
        )
    })

    it.each([
        ['--to', ['--to', 'id:1']],
        ['--channel', ['--channel', 'id:1']],
        ['--mention-me', ['--mention-me']],
    ])('rejects %s', async (_flag, flagArgs) => {
        const program = createProgram()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'search',
                'Outcasts',
                '--type',
                'conversations',
                ...flagArgs,
            ]),
        ).rejects.toThrow(
            '--to, --channel and --mention-me cannot be used with --type conversations',
        )
        expect(searchApiMocks.extendedSearch).not.toHaveBeenCalled()
    })

    it('ignores case when rejecting a flag', async () => {
        const program = createProgram()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'search',
                'Outcasts',
                '--type',
                'CONVERSATIONS',
                '--mention-me',
            ]),
        ).rejects.toThrow('cannot be used with --type conversations')
    })

    it('skips the channel lookup when no result has a channel', async () => {
        vi.mocked(includePrivateChannels).mockReturnValue(false)
        searchApiMocks.extendedSearch.mockResolvedValue({
            items: [
                {
                    id: 'conversation_chat-1',
                    type: 'conversation',
                    title: 'Outcasts',
                    snippet: 'Outcasts',
                    snippetLastUpdated: new Date('2026-01-01T00:00:00Z'),
                    conversationId: 'chat-1',
                },
            ],
            hasMore: false,
            isPlanRestricted: false,
        })
        const program = createProgram()
        const log = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'Outcasts', '--type', 'conversations'])

        expect(getPublicChannelIds).not.toHaveBeenCalled()
        expect(log).toHaveBeenCalledWith(expect.stringContaining('Outcasts'))
    })

    it('still filters results that have a channel', async () => {
        vi.mocked(includePrivateChannels).mockReturnValue(false)
        vi.mocked(getPublicChannelIds).mockResolvedValue(new Set(['public-channel']))
        searchApiMocks.extendedSearch.mockResolvedValue({
            items: [
                {
                    id: 'thread_private',
                    type: 'thread',
                    title: 'Private thread',
                    snippet: 'Private thread',
                    snippetLastUpdated: new Date('2026-01-01T00:00:00Z'),
                    threadId: 'private',
                    channelId: 'private-channel',
                },
            ],
            hasMore: false,
            isPlanRestricted: false,
        })
        const program = createProgram()
        const log = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'search', 'thread'])

        expect(getPublicChannelIds).toHaveBeenCalledTimes(1)
        expect(log).not.toHaveBeenCalledWith(expect.stringContaining('Private thread'))
    })
})

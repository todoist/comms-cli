import { captureConsole, createTestProgram, mockStdin } from '@todoist/cli-core/testing'
import { CommsApi } from '@todoist/comms-sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockJsonFetch } from '../../lib/__fixtures__/custom-fetch.js'

const apiMocks = vi.hoisted(() => ({
    getCommsClient: vi.fn(),
}))

vi.mock('../../lib/public-channels.js', () => ({
    assertChannelIsPublic: vi.fn(),
}))

vi.mock('../../lib/api.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../lib/api.js')>()),
    getCommsClient: apiMocks.getCommsClient,
}))

vi.mock('../../lib/input.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../lib/input.js')>()),
    openEditor: vi.fn().mockResolvedValue(''),
}))

vi.mock('../../lib/markdown.js', () => ({
    renderMarkdown: vi.fn((text: string) => Promise.resolve(text)),
}))

vi.mock('chalk')

import { registerCommentCommand } from './index.js'

function createCommentFixture(id: string, creator = 1) {
    return {
        id,
        content: `Comment ${id}`,
        creator,
        threadId: 'TH500',
        channelId: 'CH100',
        workspaceId: 10,
        posted: new Date('2026-03-02T00:00:00.000Z'),
        reactions: [],
        url: `https://comms.todoist.com/a/10/ch/CH100/t/TH500/c/${id}`,
    }
}

function createClient({ commentCreator = 1, sessionUserId = 1 } = {}) {
    return {
        comments: {
            getComment: vi.fn(async (id: string) => createCommentFixture(id, commentCreator)),
            updateComment: vi.fn(async (args: { id: string; content: string }) => ({
                ...createCommentFixture(args.id, commentCreator),
                content: args.content,
            })),
            deleteComment: vi.fn(async () => undefined),
            pinComment: vi.fn(async (id: string) => ({
                ...createCommentFixture(id),
                pinnedDate: new Date('2026-11-26T15:00:00.000Z'),
                pinnedBy: 1,
            })),
            unpinComment: vi.fn(async (id: string) => createCommentFixture(id)),
        },
        users: {
            getSessionUser: vi.fn(async () => ({ id: sessionUserId, fullName: 'Me' })),
        },
        workspaceUsers: {
            getUserById: vi.fn(async () => ({ id: commentCreator, fullName: 'Bob' })),
        },
    }
}

const createProgram = () => createTestProgram(registerCommentCommand)

describe('comment implicit view', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        apiMocks.getCommsClient.mockRejectedValue(new Error('MOCK_API_REACHED'))
    })

    it('tdc comment <ref> routes to view (not unknown command)', async () => {
        const program = createProgram()
        captureConsole('log')

        await expect(program.parseAsync(['node', 'tdc', 'comment', '300'])).rejects.toThrow(
            'MOCK_API_REACHED',
        )
    })
})

describe('comment view', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('views a comment', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'view', '300'])

        expect(client.comments.getComment).toHaveBeenCalledWith('300')
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Comment 300'))
    })

    it('marks a pinned comment, and --json carries pinnedDate and pinnedBy', async () => {
        const client = createClient()
        const pinned = {
            ...createCommentFixture('300'),
            pinnedDate: new Date('2026-11-27T09:00:00.000Z'),
            pinnedBy: 1,
        }
        client.comments.getComment.mockResolvedValue(pinned)
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'comment', 'view', '300'])
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('(pinned)'))

        consoleSpy.mockClear()
        await createProgram().parseAsync(['node', 'tdc', 'comment', 'view', '300', '--json'])
        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toMatchObject({
            pinnedDate: '2026-11-27T09:00:00.000Z',
            pinnedBy: 1,
        })
    })

    it('marks a deleted comment, and --json drops its placeholder content', async () => {
        const client = createClient()
        // The API keeps a deleted comment, with "-" as its content.
        const deleted = {
            ...createCommentFixture('300'),
            content: '-',
            deleted: true,
            deletedBy: 1,
        }
        client.comments.getComment.mockResolvedValue(deleted)
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'comment', 'view', '300'])
        const lines = consoleSpy.mock.calls.map((call) => String(call[0]))
        expect(lines[0]).toContain('(deleted)')
        expect(lines).toContain('This comment was deleted.')
        expect(lines).not.toContain('-')

        consoleSpy.mockClear()
        for (const flags of [['--json'], ['--json', '--full'], ['--ndjson']]) {
            consoleSpy.mockClear()
            await createProgram().parseAsync(['node', 'tdc', 'comment', 'view', '300', ...flags])
            expect(JSON.parse(consoleSpy.mock.calls[0][0])).toMatchObject({
                content: null,
                deleted: true,
                deletedBy: 1,
            })
        }
    })

    it('outputs JSON with --json', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'view', '300', '--json'])

        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput.id).toBe('300')
        expect(jsonOutput.content).toBe('Comment 300')
    })

    it('outputs NDJSON with --ndjson', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'view', '300', '--ndjson'])

        const line = consoleSpy.mock.calls[0][0]
        expect(line).not.toContain('\n')
        const parsed = JSON.parse(line)
        expect(parsed.id).toBe('300')
        expect(parsed.content).toBe('Comment 300')
    })

    it('includes creatorName in --json --full output', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'view', '300', '--json', '--full'])

        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput.id).toBe('300')
        expect(jsonOutput.creatorName).toBe('Bob')
    })
})

describe('comment update', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('updates a comment with positional content', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'update', '300', 'Updated content'])

        expect(client.comments.updateComment).toHaveBeenCalledWith({
            id: '300',
            content: 'Updated content',
        })
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Comment updated:'))
    })

    it('shows dry run output', async () => {
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'comment',
            'update',
            '300',
            'New content',
            '--dry-run',
        ])

        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Would update comment'))
        expect(consoleSpy).toHaveBeenCalledWith('  Comment: 300')
        expect(consoleSpy).toHaveBeenCalledWith('  Content: New content')
    })

    it('outputs JSON with --json', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'update', '300', 'Updated', '--json'])

        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput.id).toBe('300')
        expect(jsonOutput.content).toBe('Updated')
    })

    it('reads content from stdin', async () => {
        mockStdin('Content from stdin')
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'update', '300', '--stdin'])

        expect(client.comments.updateComment).toHaveBeenCalledWith({
            id: '300',
            content: 'Content from stdin',
        })
    })

    it('errors when no content is provided', async () => {
        const program = createProgram()
        captureConsole('log')

        await expect(
            program.parseAsync(['node', 'tdc', 'comment', 'update', '300']),
        ).rejects.toHaveProperty('code', 'MISSING_CONTENT')
    })
})

describe('comment delete', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('deletes a comment with --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--yes'])

        expect(client.comments.deleteComment).toHaveBeenCalledWith('300')
        expect(consoleSpy).toHaveBeenCalledWith('Comment 300 deleted.')
    })

    it('succeeds when the API answers the delete with the deleted comment', async () => {
        const deleted = {
            id: '300',
            thread_id: 'TH500',
            channel_id: 'CH100',
            workspace_id: 10,
            creator: 1,
            content: '-',
            posted_ts: 1772409600,
            deleted: true,
            deleted_by: 1,
            version: 1,
            reactions: {},
        }
        const customFetch = mockJsonFetch(deleted)
        const client = new CommsApi('test-token', { customFetch })
        vi.spyOn(client.comments, 'getComment').mockResolvedValue(
            createCommentFixture('300') as never,
        )
        vi.spyOn(client.users, 'getSessionUser').mockResolvedValue({ id: 1 } as never)
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--yes'])

        expect(customFetch).toHaveBeenCalledTimes(1)
        expect(consoleSpy).toHaveBeenCalledWith('Comment 300 deleted.')
    })

    it('prompts for confirmation without --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'delete', '300'])

        expect(consoleSpy).toHaveBeenCalledWith('Would delete comment 300')
        expect(consoleSpy).toHaveBeenCalledWith('Use --yes to confirm.')
        expect(client.comments.deleteComment).not.toHaveBeenCalled()
    })

    it('shows dry run output', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--dry-run'])

        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Would delete comment'))
        expect(consoleSpy).toHaveBeenCalledWith('  Comment: 300')
        expect(consoleSpy).toHaveBeenCalledWith('  Thread: TH500')
        expect(client.comments.deleteComment).not.toHaveBeenCalled()
    })

    it('rejects non-creator with NOT_CREATOR in dry-run', async () => {
        const client = createClient({ commentCreator: 99, sessionUserId: 1 })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--dry-run']),
        ).rejects.toHaveProperty('code', 'NOT_CREATOR')
        expect(client.comments.deleteComment).not.toHaveBeenCalled()
    })

    it('rejects when assertChannelIsPublic throws in dry-run', async () => {
        const { assertChannelIsPublic } = await import('../../lib/public-channels.js')
        vi.mocked(assertChannelIsPublic).mockRejectedValueOnce(new Error('channel is private'))

        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--dry-run']),
        ).rejects.toThrow('channel is private')
        expect(client.comments.deleteComment).not.toHaveBeenCalled()
    })

    it('outputs JSON with --json --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--json', '--yes'])

        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput).toEqual({ id: '300', deleted: true })
    })

    it('errors when --json is used without --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--json']),
        ).rejects.toMatchObject({
            code: 'CONFIRMATION_REQUIRED',
            message: 'Pass --yes to execute tdc comment delete, or --dry-run to preview it.',
        })

        expect(client.comments.getComment).not.toHaveBeenCalled()
        expect(client.comments.deleteComment).not.toHaveBeenCalled()
    })

    it('prints a JSON preview with --dry-run --json', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'delete', '300', '--dry-run', '--json'])

        expect(client.comments.deleteComment).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledTimes(1)
        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual({
            status: 'preview',
            command: 'tdc comment delete',
            messages: ['Would delete comment 300'],
        })
    })
})

describe('comment pin and unpin', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it.each([
        ['pin', 'pinComment', 'pinned'],
        ['unpin', 'unpinComment', 'unpinned'],
    ] as const)('%s calls comments.%s', async (verb, method, done) => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', verb, '300'])

        expect(client.comments[method]).toHaveBeenCalledWith('300')
        expect(consoleSpy).toHaveBeenCalledWith(`Comment 300 ${done}.`)
    })

    it.each([
        ['pin', '2026-11-26T15:00:00.000Z', 1],
        ['unpin', null, null],
    ] as const)(
        '%s --json prints id, pinnedDate and pinnedBy',
        async (verb, pinnedDate, pinnedBy) => {
            const client = createClient()
            apiMocks.getCommsClient.mockResolvedValue(client)
            const program = createProgram()
            const consoleSpy = captureConsole('log')

            await program.parseAsync(['node', 'tdc', 'comment', verb, '300', '--json'])

            expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual({
                id: '300',
                pinnedDate,
                pinnedBy,
            })
        },
    )

    it('pin --json --full prints the whole comment', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'comment', 'pin', '300', '--json', '--full'])

        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual(
            expect.objectContaining({
                id: '300',
                content: 'Comment 300',
                pinnedDate: '2026-11-26T15:00:00.000Z',
            }),
        )
    })

    it.each(['pin', 'unpin'] as const)(
        '%s --dry-run previews without calling the API',
        async (verb) => {
            const client = createClient()
            apiMocks.getCommsClient.mockResolvedValue(client)
            const program = createProgram()
            const consoleSpy = captureConsole('log')

            await program.parseAsync(['node', 'tdc', 'comment', verb, '300', '--dry-run'])

            expect(consoleSpy).toHaveBeenCalledWith(
                expect.stringContaining(`Would ${verb} comment`),
            )
            expect(client.comments.pinComment).not.toHaveBeenCalled()
            expect(client.comments.unpinComment).not.toHaveBeenCalled()
        },
    )

    it.each(['pin', 'unpin', 'pin --dry-run'])(
        'refuses a comment in a private channel: %s',
        async (command) => {
            const { assertChannelIsPublic } = await import('../../lib/public-channels.js')
            vi.mocked(assertChannelIsPublic).mockRejectedValueOnce(new Error('channel is private'))
            const client = createClient()
            apiMocks.getCommsClient.mockResolvedValue(client)
            const program = createProgram()
            const consoleSpy = captureConsole('log')
            const [verb, ...flags] = command.split(' ')

            await expect(
                program.parseAsync(['node', 'tdc', 'comment', verb, '300', ...flags]),
            ).rejects.toThrow('channel is private')
            expect(client.comments.pinComment).not.toHaveBeenCalled()
            expect(client.comments.unpinComment).not.toHaveBeenCalled()
            expect(consoleSpy).not.toHaveBeenCalled()
        },
    )
})

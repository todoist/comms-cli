import { captureConsole, createTestProgram, mockStdin } from '@todoist/cli-core/testing'
import { CommsApi } from '@todoist/comms-sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockJsonFetch } from '../../lib/__fixtures__/custom-fetch.js'

const apiMocks = vi.hoisted(() => ({
    getCommsClient: vi.fn(),
}))

vi.mock('../../lib/api.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../lib/api.js')>()),
    getCommsClient: apiMocks.getCommsClient,
}))

vi.mock('../../lib/refs.js', () => ({
    resolveMessageId: vi.fn().mockReturnValue('200'),
}))

vi.mock('../../lib/input.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../lib/input.js')>()),
    openEditor: vi.fn().mockResolvedValue(''),
}))

vi.mock('../../lib/markdown.js', () => ({
    renderMarkdown: vi.fn((text: string) => Promise.resolve(text)),
}))

vi.mock('chalk')

import { registerMsgCommand } from './index.js'

function createMessageFixture(id: string, creator = 1) {
    return {
        id,
        content: `Message ${id} body`,
        creator,
        conversationId: 'CV42',
        workspaceId: 10,
        posted: new Date('2026-03-08T00:00:00.000Z'),
        url: `https://comms.todoist.com/a/10/msg/CV42/m/${id}`,
    }
}

function createClient({ messageCreator = 1, sessionUserId = 1 } = {}) {
    return {
        conversationMessages: {
            getMessage: vi.fn(async (id: string) => createMessageFixture(id, messageCreator)),
            deleteMessage: vi.fn(async () => undefined),
            pinMessage: vi.fn(async (id: string) => ({
                ...createMessageFixture(id),
                pinnedDate: new Date('2026-11-26T15:00:00.000Z'),
                pinnedBy: 1,
            })),
            unpinMessage: vi.fn(async (id: string) => createMessageFixture(id)),
            updateMessage: vi.fn(async (args: { id: string; content: string }) => ({
                ...createMessageFixture(args.id, messageCreator),
                content: args.content,
            })),
        },
        users: {
            getSessionUser: vi.fn(async () => ({ id: sessionUserId, fullName: 'Me' })),
        },
        workspaceUsers: {
            getUserById: vi.fn(async () => ({ id: messageCreator, fullName: 'Sender' })),
        },
    }
}

const createProgram = () => createTestProgram(registerMsgCommand)

describe('msg implicit view', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        apiMocks.getCommsClient.mockRejectedValue(new Error('MOCK_API_REACHED'))
    })

    it('tdc msg <ref> routes to view (not unknown command)', async () => {
        const program = createProgram()
        captureConsole('log')

        await expect(program.parseAsync(['node', 'tdc', 'msg', '200'])).rejects.toThrow(
            'MOCK_API_REACHED',
        )
    })
})

describe('msg view', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('marks a pinned message, and --json carries pinnedDate and pinnedBy', async () => {
        const client = createClient()
        const pinned = {
            ...createMessageFixture('200'),
            pinnedDate: new Date('2026-11-27T09:00:00.000Z'),
            pinnedBy: 1,
        }
        client.conversationMessages.getMessage.mockResolvedValue(pinned)
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'msg', 'view', '200'])
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('(pinned)'))

        consoleSpy.mockClear()
        await createProgram().parseAsync(['node', 'tdc', 'msg', 'view', '200', '--json'])
        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toMatchObject({
            pinnedDate: '2026-11-27T09:00:00.000Z',
            pinnedBy: 1,
        })
    })
})

describe('msg view with a deleted message', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('marks the message deleted, and machine output drops its placeholder content', async () => {
        const client = createClient()
        // The API keeps a deleted message, with "-" as its content.
        const deleted = { ...createMessageFixture('200'), content: '-', deleted: true }
        client.conversationMessages.getMessage.mockResolvedValue(deleted)
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'msg', 'view', '200'])
        const lines = consoleSpy.mock.calls.map((call) => String(call[0]))
        expect(lines[0]).toContain('(deleted)')
        expect(lines).toContain('This message was deleted.')
        expect(lines).not.toContain('-')

        for (const flags of [['--json'], ['--json', '--full'], ['--ndjson']]) {
            consoleSpy.mockClear()
            await createProgram().parseAsync(['node', 'tdc', 'msg', 'view', '200', ...flags])
            expect(JSON.parse(consoleSpy.mock.calls[0][0])).toMatchObject({
                content: null,
                deleted: true,
            })
        }
    })
})

describe('msg delete', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('deletes a message with --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'msg', 'delete', '200', '--yes'])

        expect(client.conversationMessages.deleteMessage).toHaveBeenCalledWith('200')
        expect(consoleSpy).toHaveBeenCalledWith('Message 200 deleted.')
    })

    it('succeeds when the API answers the delete with the deleted message', async () => {
        const deleted = {
            id: '200',
            conversation_id: 'CV42',
            workspace_id: 10,
            creator: 1,
            content: '-',
            posted_ts: 1772409600,
            deleted: true,
            deleted_by: 1,
            version: 1,
        }
        const customFetch = mockJsonFetch(deleted)
        const client = new CommsApi('test-token', { customFetch })
        vi.spyOn(client.conversationMessages, 'getMessage').mockResolvedValue(
            createMessageFixture('200') as never,
        )
        vi.spyOn(client.users, 'getSessionUser').mockResolvedValue({ id: 1 } as never)
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'msg', 'delete', '200', '--yes'])

        expect(customFetch).toHaveBeenCalledTimes(1)
        expect(consoleSpy).toHaveBeenCalledWith('Message 200 deleted.')
    })

    it('prompts for confirmation without --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'msg', 'delete', '200'])

        expect(consoleSpy).toHaveBeenCalledWith('Would delete message 200')
        expect(consoleSpy).toHaveBeenCalledWith('Use --yes to confirm.')
        expect(client.conversationMessages.deleteMessage).not.toHaveBeenCalled()
    })

    it('shows dry run output', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'msg', 'delete', '200', '--dry-run'])

        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Would delete message'))
        expect(consoleSpy).toHaveBeenCalledWith('  Message: 200')
        expect(consoleSpy).toHaveBeenCalledWith('  Conversation: CV42')
        expect(client.conversationMessages.deleteMessage).not.toHaveBeenCalled()
    })

    it('rejects non-creator with NOT_CREATOR in dry-run', async () => {
        const client = createClient({ messageCreator: 99, sessionUserId: 1 })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'msg', 'delete', '200', '--dry-run']),
        ).rejects.toHaveProperty('code', 'NOT_CREATOR')
        expect(client.conversationMessages.deleteMessage).not.toHaveBeenCalled()
    })

    it('outputs JSON with --json --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'msg', 'delete', '200', '--json', '--yes'])

        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput).toEqual({ id: '200', deleted: true })
    })

    it('errors when --json is used without --yes', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'msg', 'delete', '200', '--json']),
        ).rejects.toMatchObject({
            code: 'CONFIRMATION_REQUIRED',
            message: 'Pass --yes to execute tdc msg delete, or --dry-run to preview it.',
        })

        expect(client.conversationMessages.getMessage).not.toHaveBeenCalled()
        expect(client.conversationMessages.deleteMessage).not.toHaveBeenCalled()
    })

    it('prints a JSON preview with --dry-run --json', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'msg', 'delete', '200', '--dry-run', '--json'])

        expect(client.conversationMessages.deleteMessage).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledTimes(1)
        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual({
            status: 'preview',
            command: 'tdc msg delete',
            messages: ['Would delete message 200'],
        })
    })
})

describe('msg update', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('reads content from stdin with --stdin', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        captureConsole('log')
        mockStdin('Piped message\n')

        await createProgram().parseAsync(['node', 'tdc', 'msg', 'update', '200', '--stdin'])

        expect(client.conversationMessages.updateMessage).toHaveBeenCalledWith({
            id: '200',
            content: 'Piped message',
        })
    })

    it('ignores piped stdin without --stdin and uses the argument', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        captureConsole('log')
        mockStdin('Piped message\n')

        await createProgram().parseAsync([
            'node',
            'tdc',
            'msg',
            'update',
            '200',
            'Argument message',
        ])

        expect(client.conversationMessages.updateMessage).toHaveBeenCalledWith({
            id: '200',
            content: 'Argument message',
        })
    })
})

describe('msg pin and unpin', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it.each([
        ['pin', 'pinMessage', 'pinned'],
        ['unpin', 'unpinMessage', 'unpinned'],
    ] as const)('%s calls conversationMessages.%s', async (verb, method, done) => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'msg', verb, '200'])

        expect(client.conversationMessages[method]).toHaveBeenCalledWith('200')
        expect(consoleSpy).toHaveBeenCalledWith(`Message 200 ${done}.`)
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

            await program.parseAsync(['node', 'tdc', 'msg', verb, '200', '--json'])

            expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual({
                id: '200',
                pinnedDate,
                pinnedBy,
            })
        },
    )

    it('pin --json --full prints the whole message', async () => {
        const client = createClient()
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'msg', 'pin', '200', '--json', '--full'])

        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual(
            expect.objectContaining({
                id: '200',
                content: 'Message 200 body',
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

            await program.parseAsync(['node', 'tdc', 'msg', verb, '200', '--dry-run'])

            expect(consoleSpy).toHaveBeenCalledWith(
                expect.stringContaining(`Would ${verb} message`),
            )
            expect(client.conversationMessages.pinMessage).not.toHaveBeenCalled()
            expect(client.conversationMessages.unpinMessage).not.toHaveBeenCalled()
        },
    )
})

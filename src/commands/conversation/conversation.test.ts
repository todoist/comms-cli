import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
    captureConsole,
    captureStream,
    createTestProgram,
    describeEmptyMachineOutput,
    mockStdin,
} from '@todoist/cli-core/testing'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearWorkspaceUserCache } from '../../lib/api.js'
import { CliError } from '../../lib/errors.js'

const apiMocks = vi.hoisted(() => ({
    getCommsClient: vi.fn(),
    getCurrentWorkspaceId: vi.fn().mockResolvedValue(1),
    getSessionUser: vi.fn().mockResolvedValue({ id: 1, fullName: 'Me' }),
}))

const refsMocks = vi.hoisted(() => ({
    resolveConversationId: vi.fn((ref: string) => ref),
    resolveMessageId: vi.fn((ref: string) => ref),
    resolveWorkspaceRef: vi.fn(),
    resolveUserRefs: vi.fn(),
}))

vi.mock('../../lib/api.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../lib/api.js')>()),
    ...apiMocks,
}))

vi.mock('../../lib/refs.js', () => refsMocks)

vi.mock('../../lib/markdown.js', () => ({
    renderMarkdown: vi.fn((text: string) => Promise.resolve(text)),
}))

vi.mock('chalk')

vi.mock('../../lib/input.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../lib/input.js')>()),
    openEditor: vi.fn().mockResolvedValue(''),
}))

import { openEditor } from '../../lib/input.js'
import { registerConversationCommand } from './index.js'

type TestConversation = {
    id: string
    workspaceId: number
    userIds: number[]
    title: string | null
    messageCount: number
    lastActive: Date
    archived: boolean
    created: Date
    creator: number
    lastObjIndex: number
    snippet: string
    snippetCreators: number[]
    url: string
    lastMessage: null
}

function createConversation(
    id: number | string,
    userIds: number[],
    lastActive: string,
): TestConversation {
    const sid = String(id)
    return {
        id: sid,
        workspaceId: 1,
        userIds,
        title: null,
        messageCount: 1,
        lastActive: new Date(lastActive),
        archived: false,
        created: new Date('2026-03-01T00:00:00.000Z'),
        creator: userIds[0],
        lastObjIndex: 1,
        snippet: `Snippet ${sid}`,
        snippetCreators: [userIds[0]],
        url: `https://comms.todoist.com/a/1/msg/${sid}`,
        lastMessage: null,
    }
}

function createClient({
    activeConversations = [],
    archivedConversations = [],
    messagesByConversation = {},
    pinnedByConversation = {},
    users = {},
    messagesById = {},
}: {
    activeConversations?: TestConversation[]
    archivedConversations?: TestConversation[]
    messagesByConversation?: Record<string, Array<Record<string, unknown>>>
    pinnedByConversation?: Record<string, Array<Record<string, unknown>>>
    users?: Record<number, { id: number; fullName: string }>
    messagesById?: Record<string, { id: string; conversationId: string; objIndex?: number }>
}) {
    const conversationsById = new Map(
        [...activeConversations, ...archivedConversations].map((conversation) => [
            conversation.id,
            conversation,
        ]),
    )

    return {
        conversations: {
            getConversations: vi.fn(async ({ archived }: { archived?: boolean }) =>
                archived === undefined
                    ? [...activeConversations, ...archivedConversations]
                    : archived
                      ? archivedConversations
                      : activeConversations,
            ),
            getUnread: vi.fn().mockResolvedValue({ data: [], version: 1 }),
            getConversation: vi.fn(async (id: string) => conversationsById.get(id)),
            archiveConversation: vi.fn(),
            unarchiveConversation: vi.fn(),
            muteConversation: vi.fn(async ({ id, minutes }: { id: string; minutes: number }) => ({
                ...conversationsById.get(id),
                mutedUntil: new Date(Date.now() + minutes * 60000),
            })),
            unmuteConversation: vi.fn(async (id: string) => ({
                ...conversationsById.get(id),
                mutedUntil: null,
            })),
            markRead: vi.fn(async (_args: { id: string; messageId: string }) => ({
                status: 'ok',
            })),
            markUnread: vi.fn(async (_args: { id: string; objIndex: number }) => ({
                status: 'ok',
            })),
        },
        conversationMessages: {
            getMessage: vi.fn(async (id: string) => messagesById[id]),
            getPinnedMessages: vi.fn(
                async (conversationId: string) => pinnedByConversation[conversationId] ?? [],
            ),
            getMessages: vi.fn(
                async ({
                    conversationId,
                }: {
                    conversationId: string
                    limit?: number
                    newerThan?: Date
                    olderThan?: Date
                }) => messagesByConversation[conversationId] ?? [],
            ),
            createMessage: vi.fn(
                async (args: {
                    conversationId: string
                    content: string
                    attachments?: Array<{ fileName?: string | null }>
                }) => ({
                    id: '999',
                    conversationId: args.conversationId,
                    content: args.content,
                    url: 'https://comms.todoist.com/a/1/msg/999',
                }),
            ),
        },
        attachments: {
            upload: vi.fn(async (args: { file: Blob; fileName: string }) => ({
                attachmentId: `att-${args.fileName}`,
                urlType: 'file',
                fileName: args.fileName,
            })),
        },
        workspaceUsers: {
            getUserById: vi.fn(
                async ({ userId }: { workspaceId: number; userId: number }) => users[userId],
            ),
            getUsersByIds: vi.fn(async ({ userIds }: { workspaceId: number; userIds: number[] }) =>
                Object.fromEntries(userIds.map((id) => [id, users[id] ?? null])),
            ),
            getWorkspaceUsers: vi.fn(async () => Object.values(users)),
        },
    }
}

const createProgram = () => createTestProgram(registerConversationCommand)

// Shared setup for the --file suite: a fresh mock client wired into getCommsClient
// plus a program. Tests asserting on output call captureConsole('log') themselves.
function setupFileTest() {
    const client = createClient({
        activeConversations: [createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')],
    })
    apiMocks.getCommsClient.mockResolvedValue(client)
    return { client, program: createProgram() }
}

// Registers a temp dir with two files for a --file suite, cleaned up afterwards.
function useFileFixtures(prefix: string, png: string, pdf: string) {
    const paths = { dir: '', png: '', pdf: '' }
    beforeAll(async () => {
        paths.dir = await mkdtemp(join(tmpdir(), prefix))
        paths.png = join(paths.dir, png)
        paths.pdf = join(paths.dir, pdf)
        await writeFile(paths.png, 'png-bytes')
        await writeFile(paths.pdf, 'pdf-bytes')
    })
    afterAll(async () => {
        await rm(paths.dir, { recursive: true, force: true })
    })
    return paths
}

// Cache lives in api.ts module scope, so reset between tests.
beforeEach(() => {
    clearWorkspaceUserCache()
})

describe('conversation implicit view', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        apiMocks.getCommsClient.mockRejectedValue(new Error('MOCK_API_REACHED'))
    })

    it('tdc conversation <ref> routes to view (not unknown command)', async () => {
        const program = createProgram()
        captureConsole('log')

        await expect(program.parseAsync(['node', 'tdc', 'conversation', '100'])).rejects.toThrow(
            'MOCK_API_REACHED',
        )
    })
})

describe('conversation unread --workspace conflict', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('errors when both positional and --workspace are provided', async () => {
        const program = createProgram()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'conversation',
                'unread',
                'Doist',
                '--workspace',
                'Other',
            ]),
        ).rejects.toThrow('Cannot specify workspace both as argument and --workspace flag')
    })
})

describe('conversation unread --ids-only', () => {
    it('outputs IDs without fetching or enriching full conversations', async () => {
        const client = createClient({})
        client.conversations.getUnread.mockResolvedValue({
            data: [{ conversationId: '42' }, { conversationId: '43' }],
            version: 1,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'conversation', 'unread', '--ids-only'])

        expect(consoleSpy).toHaveBeenCalledWith('42\n43')
        expect(client.conversations.getConversation).not.toHaveBeenCalled()
        expect(client.workspaceUsers.getWorkspaceUsers).not.toHaveBeenCalled()
    })
})

describeEmptyMachineOutput('conversation unread empty output', {
    setup: () => {
        vi.clearAllMocks()
        const client = createClient({})
        apiMocks.getCommsClient.mockResolvedValue(client)
    },
    run: async (extraArgs) => {
        const program = createProgram()
        await program.parseAsync(['node', 'tdc', 'conversation', 'unread', ...extraArgs])
    },
    humanMessage: 'No unread conversations.',
    idsOnly: true,
})

describe('conversation with', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        refsMocks.resolveUserRefs.mockResolvedValue([2])
    })

    it('rejects conflicting output modes before resolving refs or making API calls', async () => {
        await expect(
            createProgram().parseAsync([
                'node',
                'tdc',
                'conversation',
                'with',
                'Alice',
                '--json',
                '--ndjson',
            ]),
        ).rejects.toThrow('Options --json, --ndjson are mutually exclusive.')

        expect(apiMocks.getCurrentWorkspaceId).not.toHaveBeenCalled()
        expect(refsMocks.resolveUserRefs).not.toHaveBeenCalled()
        expect(apiMocks.getCommsClient).not.toHaveBeenCalled()
    })

    it('prints the exact 1:1 conversation for a user', async () => {
        const directConversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const groupConversation = createConversation(43, [1, 2, 3], '2026-03-09T10:00:00.000Z')
        const client = createClient({
            activeConversations: [directConversation, groupConversation],
            users: {
                1: { id: 1, fullName: 'Me' },
                2: { id: 2, fullName: 'Alice Example' },
                3: { id: 3, fullName: 'Bob Example' },
            },
        })

        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'with', 'Alice'])

        expect(refsMocks.resolveUserRefs).toHaveBeenCalledWith('Alice', 1)
        expect(refsMocks.resolveConversationId).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledWith('Conversation with Me, Alice Example')
        expect(client.conversations.getConversations).toHaveBeenCalledWith({
            workspaceId: 1,
            limit: 500,
            archived: false,
        })
    })

    it('searches archived conversations when no active 1:1 is found', async () => {
        const archivedConversation = createConversation(42, [1, 2], '2024-05-31T12:52:09.000Z')
        const client = createClient({
            activeConversations: [createConversation(43, [1, 3], '2026-03-08T10:00:00.000Z')],
            archivedConversations: [archivedConversation],
            users: {
                1: { id: 1, fullName: 'Me' },
                2: { id: 2, fullName: 'Alice Example' },
                3: { id: 3, fullName: 'Bob Example' },
            },
        })

        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'with', 'Alice'])

        expect(client.conversations.getConversations).toHaveBeenCalledWith({
            workspaceId: 1,
            limit: 500,
            archived: false,
        })
        expect(client.conversations.getConversations).toHaveBeenCalledWith({
            workspaceId: 1,
            limit: 500,
            archived: true,
        })
    })

    it('lists matching group conversations when --include-groups is set', async () => {
        const directConversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const groupConversation = createConversation(43, [1, 2, 3], '2026-03-09T10:00:00.000Z')
        const client = createClient({
            activeConversations: [directConversation, groupConversation],
            users: {
                1: { id: 1, fullName: 'Me' },
                2: { id: 2, fullName: 'Alice Example' },
                3: { id: 3, fullName: 'Bob Example' },
            },
        })

        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'with',
            'Alice',
            '--include-groups',
            '--json',
        ])

        expect(refsMocks.resolveConversationId).not.toHaveBeenCalled()
        expect(
            JSON.parse(consoleSpy.mock.calls[0][0]).map(
                (conversation: { id: string }) => conversation.id,
            ),
        ).toEqual(['43', '42'])
    })

    it('finds the self-conversation when looking up yourself', async () => {
        refsMocks.resolveUserRefs.mockResolvedValue([1])
        const selfConversation = createConversation(10, [1], '2026-03-10T10:00:00.000Z')
        const client = createClient({
            activeConversations: [selfConversation],
            users: { 1: { id: 1, fullName: 'Me' } },
        })

        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'with', 'Me'])

        expect(consoleSpy).toHaveBeenCalledWith('Conversation with Me')
    })

    it('emits empty JSON array when no 1:1 conversation is found with --json', async () => {
        const client = createClient({
            activeConversations: [],
            users: {
                1: { id: 1, fullName: 'Me' },
                2: { id: 2, fullName: 'Alice Example' },
            },
        })

        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'with', 'Alice', '--json'])

        expect(consoleSpy).toHaveBeenCalledTimes(1)
        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual([])
    })

    it('prints a clean error and exits non-zero for ambiguous user refs', async () => {
        refsMocks.resolveUserRefs.mockRejectedValue(
            new CliError(
                'AMBIGUOUS_USER',
                'Multiple users match "Alex":\n  1  Alex <alex@example.com>\n\nUse numeric ID to specify.',
            ),
        )

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'with', 'Alex']),
        ).rejects.toHaveProperty('code', 'AMBIGUOUS_USER')
    })
})

describe('conversation list', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        refsMocks.resolveUserRefs.mockResolvedValue([2])
    })

    const standardUsers = {
        1: { id: 1, fullName: 'Me' },
        2: { id: 2, fullName: 'Alice Example' },
        3: { id: 3, fullName: 'Bob Example' },
    }

    function titled(
        id: number,
        userIds: number[],
        lastActive: string,
        title: string,
    ): TestConversation {
        return { ...createConversation(id, userIds, lastActive), title }
    }

    it('lists active conversations sorted by last activity', async () => {
        const client = createClient({
            activeConversations: [
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Older direct'),
                titled(43, [1, 2, 3], '2026-03-09T10:00:00.000Z', 'Newer group'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'list'])

        const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n')
        // Newest first.
        expect(output.indexOf('Newer group')).toBeLessThan(output.indexOf('Older direct'))
        expect(output).toContain('id:43')
        expect(output).toContain('id:42')
        // Active-only default never touches the archived fetch.
        expect(client.conversations.getConversations).toHaveBeenCalledWith({
            workspaceId: 1,
            limit: 500,
            archived: false,
        })
        expect(client.conversations.getConversations).not.toHaveBeenCalledWith(
            expect.objectContaining({ archived: true }),
        )
    })

    it('outputs one stable conversation ID per line without user enrichment', async () => {
        const client = createClient({
            activeConversations: [
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Older direct'),
                titled(43, [1, 2, 3], '2026-03-09T10:00:00.000Z', 'Newer group'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'conversation', 'list', '--ids-only'])

        expect(consoleSpy).toHaveBeenCalledWith('43\n42')
        expect(client.workspaceUsers.getWorkspaceUsers).not.toHaveBeenCalled()
    })

    it('filters to conversations that include a given participant', async () => {
        const client = createClient({
            activeConversations: [
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'With Alice'),
                titled(43, [1, 3], '2026-03-09T10:00:00.000Z', 'With Bob'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'list',
            '--participant',
            'Alice',
            '--json',
        ])

        // Resolve against the full roster so a participant who has left the
        // workspace still matches (renderer shows removed participants).
        expect(refsMocks.resolveUserRefs).toHaveBeenCalledWith('Alice', 1, { includeRemoved: true })
        expect(JSON.parse(consoleSpy.mock.calls[0][0]).map((c: { id: string }) => c.id)).toEqual([
            '42',
        ])
    })

    it('requires ALL given participants to be present', async () => {
        refsMocks.resolveUserRefs.mockResolvedValue([2, 3])
        const client = createClient({
            activeConversations: [
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Just Alice'),
                titled(43, [1, 2, 3], '2026-03-09T10:00:00.000Z', 'Alice and Bob'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'list',
            '--participant',
            'Alice,Bob',
            '--json',
        ])

        expect(JSON.parse(consoleSpy.mock.calls[0][0]).map((c: { id: string }) => c.id)).toEqual([
            '43',
        ])
    })

    it('filters by case-insensitive title substring with --name', async () => {
        const client = createClient({
            activeConversations: [
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Release planning'),
                titled(43, [1, 3], '2026-03-09T10:00:00.000Z', 'Lunch plans'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'list',
            '--name',
            'release',
            '--json',
        ])

        expect(JSON.parse(consoleSpy.mock.calls[0][0]).map((c: { id: string }) => c.id)).toEqual([
            '42',
        ])
    })

    it('lists only group conversations with --kind group', async () => {
        const client = createClient({
            activeConversations: [
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Direct'),
                titled(43, [1, 2, 3], '2026-03-09T10:00:00.000Z', 'Group'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'list',
            '--kind',
            'group',
            '--json',
        ])

        expect(JSON.parse(consoleSpy.mock.calls[0][0]).map((c: { id: string }) => c.id)).toEqual([
            '43',
        ])
    })

    it('lists only 1:1s (and the self-conversation) with --kind direct', async () => {
        const client = createClient({
            activeConversations: [
                titled(10, [1], '2026-03-10T10:00:00.000Z', 'Self'),
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Direct'),
                titled(43, [1, 2, 3], '2026-03-09T10:00:00.000Z', 'Group'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'list',
            '--kind',
            'direct',
            '--json',
        ])

        expect(
            JSON.parse(consoleSpy.mock.calls[0][0])
                .map((c: { id: string }) => c.id)
                .sort(),
        ).toEqual(['10', '42'])
    })

    it('rejects an invalid --kind value via Commander choices', async () => {
        const client = createClient({ activeConversations: [], users: standardUsers })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'list', '--kind', 'nope']),
        ).rejects.toThrow(/Allowed choices are group, direct/)
    })

    it('fetches only archived conversations with --state archived', async () => {
        const client = createClient({
            activeConversations: [titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Active')],
            archivedConversations: [titled(43, [1, 3], '2026-03-09T10:00:00.000Z', 'Archived')],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'list',
            '--state',
            'archived',
            '--json',
        ])

        expect(client.conversations.getConversations).toHaveBeenCalledWith({
            workspaceId: 1,
            limit: 500,
            archived: true,
        })
        expect(client.conversations.getConversations).not.toHaveBeenCalledWith(
            expect.objectContaining({ archived: false }),
        )
        expect(JSON.parse(consoleSpy.mock.calls[0][0]).map((c: { id: string }) => c.id)).toEqual([
            '43',
        ])
    })

    it('includes archived conversations with --state all', async () => {
        const client = createClient({
            activeConversations: [titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Active')],
            archivedConversations: [titled(43, [1, 3], '2026-03-09T10:00:00.000Z', 'Archived')],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'list',
            '--state',
            'all',
            '--json',
        ])

        expect(
            JSON.parse(consoleSpy.mock.calls[0][0])
                .map((c: { id: string }) => c.id)
                .sort(),
        ).toEqual(['42', '43'])
    })

    it('caps the number of rows with --limit', async () => {
        const client = createClient({
            activeConversations: [
                titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'One'),
                titled(43, [1, 3], '2026-03-09T10:00:00.000Z', 'Two'),
                titled(44, [1, 2, 3], '2026-03-10T10:00:00.000Z', 'Three'),
            ],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'list', '--limit', '2', '--json'])

        // Newest-first, capped at 2.
        expect(JSON.parse(consoleSpy.mock.calls[0][0]).map((c: { id: string }) => c.id)).toEqual([
            '44',
            '43',
        ])
    })

    it('rejects a non-positive --limit value', async () => {
        const client = createClient({ activeConversations: [], users: standardUsers })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'list', '--limit', '0']),
        ).rejects.toHaveProperty('code', 'INVALID_LIMIT')
    })

    it('filters JSON fields unless --full is set', async () => {
        const client = createClient({
            activeConversations: [titled(42, [1, 2], '2026-03-08T10:00:00.000Z', 'Release')],
            users: standardUsers,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'list', '--json'])

        const item = JSON.parse(consoleSpy.mock.calls[0][0])[0]
        expect(Object.keys(item).sort()).toEqual([
            'archived',
            'id',
            'lastActive',
            'messageCount',
            'title',
            'userIds',
            'workspaceId',
        ])
        expect(item.participantNames).toBeUndefined()
        expect(item.snippet).toBeUndefined()
        // Machine output without --full must not pay for the workspace user map.
        expect(client.workspaceUsers.getWorkspaceUsers).not.toHaveBeenCalled()

        consoleSpy.mockClear()

        await program.parseAsync(['node', 'tdc', 'conversation', 'list', '--json', '--full'])

        const fullItem = JSON.parse(consoleSpy.mock.calls[0][0])[0]
        expect(fullItem.participantNames).toEqual(['Me', 'Alice Example'])
        expect(fullItem.snippet).toBe('Snippet 42')
        expect(fullItem.url).toBeTruthy()
        // --full needs names, so the map fetch happens here.
        expect(client.workspaceUsers.getWorkspaceUsers).toHaveBeenCalled()
    })

    it('prints the empty message when nothing matches', async () => {
        const client = createClient({ activeConversations: [], users: standardUsers })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'list'])

        expect(consoleSpy).toHaveBeenCalledWith('No matching conversations found.')
    })

    it('errors when both positional and --workspace are provided', async () => {
        const program = createProgram()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'conversation',
                'list',
                'Doist',
                '--workspace',
                'Other',
            ]),
        ).rejects.toThrow('Cannot specify workspace both as argument and --workspace flag')
    })
})

describe('conversation view machine output', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('filters conversation and message fields unless --full is set', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({
            activeConversations: [conversation],
            messagesByConversation: {
                '42': [
                    {
                        id: '99',
                        content: '**hello**',
                        creator: 2,
                        conversationId: '42',
                        workspaceId: 1,
                        posted: new Date('2026-03-08T10:05:00.000Z'),
                        reactions: [],
                        extra: 'message-extra',
                    },
                ],
            },
            users: {
                1: { id: 1, fullName: 'Me' },
                2: { id: 2, fullName: 'Alice Example' },
            },
        })

        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--json'])

        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput.conversation).toEqual({
            id: '42',
            workspaceId: 1,
            userIds: [1, 2],
            title: null,
            messageCount: 1,
            lastActive: '2026-03-08T10:00:00.000Z',
            archived: false,
        })
        expect(jsonOutput.messages).toEqual([
            {
                id: '99',
                content: '**hello**',
                creator: 2,
                conversationId: '42',
                posted: '2026-03-08T10:05:00.000Z',
                reactions: [],
            },
        ])

        consoleSpy.mockClear()

        await program.parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--ndjson'])

        expect(consoleSpy.mock.calls.map((call) => JSON.parse(call[0]))).toEqual([
            {
                type: 'conversation',
                id: '42',
                workspaceId: 1,
                userIds: [1, 2],
                title: null,
                messageCount: 1,
                lastActive: '2026-03-08T10:00:00.000Z',
                archived: false,
            },
            {
                type: 'message',
                id: '99',
                content: '**hello**',
                creator: 2,
                conversationId: '42',
                posted: '2026-03-08T10:05:00.000Z',
                reactions: [],
            },
        ])

        consoleSpy.mockClear()

        await program.parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--json', '--full'])

        const fullJsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(fullJsonOutput.conversation.participantNames).toEqual(['Me', 'Alice Example'])
        expect(fullJsonOutput.messages[0].creatorName).toBe('Alice Example')
        expect(fullJsonOutput.messages[0].extra).toBe('message-extra')
    })
})

describe('conversation view date filters', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('maps --since and --until to getMessages date filters', async () => {
        const conversation = createConversation(42, [1], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'view',
            '42',
            '--since',
            '2026-06-26',
            '--until',
            '2026-06-30',
            '--json',
        ])

        expect(client.conversationMessages.getMessages).toHaveBeenCalledWith(
            expect.objectContaining({
                conversationId: '42',
                newerThan: new Date('2026-06-26'),
                olderThan: new Date('2026-06-30'),
                limit: 50,
            }),
        )
    })
})

describe('conversation view error propagation', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('surfaces the API error when conversation fetch fails', async () => {
        const client = createClient({})
        client.conversations.getConversation.mockRejectedValueOnce(
            new Error('Conversation not found'),
        )
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'view', '42']),
        ).rejects.toThrow('Conversation not found')
    })

    it('renders user:N when participant name lookups all fail', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({
            activeConversations: [conversation],
            messagesByConversation: { '42': [] },
        })
        client.workspaceUsers.getUsersByIds.mockRejectedValue(new Error('User lookup failed'))
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        // view.ts swallows a failed user lookup and falls back to `user:${id}` —
        // the conversation itself still renders.
        await program.parseAsync(['node', 'tdc', 'conversation', 'view', '42'])

        const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n')
        expect(output).toContain('user:1')
        expect(output).toContain('user:2')
    })
})

describe('conversation mute', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('mutes a conversation with default 60 minutes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mute', '42'])

        expect(client.conversations.muteConversation).toHaveBeenCalledWith({
            id: '42',
            minutes: 60,
        })
        expect(consoleSpy).toHaveBeenCalledWith('Conversation 42 muted for 60 minutes.')
    })

    it('mutes a conversation with custom minutes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mute', '42', '--minutes', '480'])

        expect(client.conversations.muteConversation).toHaveBeenCalledWith({
            id: '42',
            minutes: 480,
        })
        expect(consoleSpy).toHaveBeenCalledWith('Conversation 42 muted for 480 minutes.')
    })

    it('shows dry run output', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mute', '42', '--dry-run'])

        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Would mute conversation'))
        expect(consoleSpy).toHaveBeenCalledWith('  Conversation: conversation 42')
        expect(consoleSpy).toHaveBeenCalledWith('  Duration: 60 minutes')
        expect(client.conversations.muteConversation).not.toHaveBeenCalled()
    })

    it('runs validation in dry-run mode', async () => {
        const client = createClient({ activeConversations: [] })
        client.conversations.getConversation.mockRejectedValueOnce(
            new Error('conversation not found'),
        )
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'mute', '42', '--dry-run']),
        ).rejects.toThrow('conversation not found')
        expect(client.conversations.muteConversation).not.toHaveBeenCalled()
    })

    it('rejects non-integer --minutes value', async () => {
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'mute', '42', '--minutes', 'foo']),
        ).rejects.toHaveProperty('code', 'INVALID_MINUTES')
    })
})

describe('conversation unmute', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('unmutes a conversation', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'unmute', '42'])

        expect(client.conversations.unmuteConversation).toHaveBeenCalledWith('42')
        expect(consoleSpy).toHaveBeenCalledWith('Conversation 42 unmuted.')
    })

    it('shows dry run output', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'unmute', '42', '--dry-run'])

        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringContaining('Would unmute conversation'),
        )
        expect(consoleSpy).toHaveBeenCalledWith('  Conversation: conversation 42')
        expect(client.conversations.unmuteConversation).not.toHaveBeenCalled()
    })

    it('runs validation in dry-run mode', async () => {
        const client = createClient({ activeConversations: [] })
        client.conversations.getConversation.mockRejectedValueOnce(
            new Error('conversation not found'),
        )
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'unmute', '42', '--dry-run']),
        ).rejects.toThrow('conversation not found')
        expect(client.conversations.unmuteConversation).not.toHaveBeenCalled()
    })
})

describe('conversation done', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('archives a conversation with --yes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'done', '42', '--yes'])

        expect(client.conversations.archiveConversation).toHaveBeenCalledWith('42')
        expect(consoleSpy).toHaveBeenCalledWith('Conversation 42 archived.')
    })

    it('prompts for confirmation without --yes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'done', '42'])

        expect(consoleSpy).toHaveBeenCalledWith('Would archive: conversation 42')
        expect(consoleSpy).toHaveBeenCalledWith('Use --yes to confirm.')
        expect(client.conversations.archiveConversation).not.toHaveBeenCalled()
    })

    it('outputs JSON with --json --yes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'done', '42', '--json', '--yes'])

        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput).toEqual({ id: '42', archived: true })
    })

    it('errors when --json is used without --yes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'done', '42', '--json']),
        ).rejects.toMatchObject({
            code: 'CONFIRMATION_REQUIRED',
            message: 'Pass --yes to execute tdc conversation done, or --dry-run to preview it.',
        })

        expect(client.conversations.getConversation).not.toHaveBeenCalled()
        expect(client.conversations.archiveConversation).not.toHaveBeenCalled()
    })

    it('prints a JSON preview with --dry-run --json', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'done',
            '42',
            '--dry-run',
            '--json',
        ])

        expect(client.conversations.archiveConversation).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledTimes(1)
        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual({
            status: 'preview',
            command: 'tdc conversation done',
            messages: ['Would archive: conversation 42'],
        })
    })

    it('shows dry run output', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'done', '42', '--dry-run'])

        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringContaining('Would archive conversation'),
        )
        expect(consoleSpy).toHaveBeenCalledWith('  Conversation: conversation 42')
        expect(client.conversations.archiveConversation).not.toHaveBeenCalled()
    })

    it('runs validation in dry-run mode', async () => {
        const client = createClient({ activeConversations: [] })
        client.conversations.getConversation.mockRejectedValueOnce(
            new Error('conversation not found'),
        )
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'done', '42', '--dry-run']),
        ).rejects.toThrow('conversation not found')
        expect(client.conversations.archiveConversation).not.toHaveBeenCalled()
    })
})

describe('conversation undone', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('unarchives a conversation with --yes', async () => {
        const conversation = {
            ...createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z'),
            archived: true,
        }
        const client = createClient({ archivedConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42', '--yes'])

        expect(client.conversations.unarchiveConversation).toHaveBeenCalledWith('42')
        expect(client.conversations.archiveConversation).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledWith('Conversation 42 unarchived.')
    })

    it('skips the write when the conversation is not archived', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42', '--yes'])

        expect(client.conversations.unarchiveConversation).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledWith(
            'Conversation 42 unarchived (already in target state).',
        )
    })

    it('prompts for confirmation without --yes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ archivedConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42'])

        expect(consoleSpy).toHaveBeenCalledWith('Would unarchive: conversation 42')
        expect(consoleSpy).toHaveBeenCalledWith('Use --yes to confirm.')
        expect(client.conversations.unarchiveConversation).not.toHaveBeenCalled()
    })

    it('outputs JSON with --json --yes', async () => {
        const conversation = {
            ...createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z'),
            archived: true,
        }
        const client = createClient({ archivedConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42', '--json', '--yes'])

        expect(client.conversations.unarchiveConversation).toHaveBeenCalledWith('42')
        const jsonOutput = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(jsonOutput).toEqual({ id: '42', archived: false })
    })

    it('errors when --json is used without --yes', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ archivedConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42', '--json']),
        ).rejects.toMatchObject({
            code: 'CONFIRMATION_REQUIRED',
            message: 'Pass --yes to execute tdc conversation undone, or --dry-run to preview it.',
        })

        expect(client.conversations.getConversation).not.toHaveBeenCalled()
        expect(client.conversations.unarchiveConversation).not.toHaveBeenCalled()
    })

    it('prints a JSON preview with --dry-run --json', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'undone',
            '42',
            '--dry-run',
            '--json',
        ])

        expect(consoleSpy).toHaveBeenCalledTimes(1)
        expect(JSON.parse(consoleSpy.mock.calls[0][0])).toEqual({
            status: 'preview',
            command: 'tdc conversation undone',
            messages: ['Would unarchive: conversation 42'],
        })
    })

    it('shows dry run output for an archived conversation without a status line', async () => {
        const conversation = {
            ...createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z'),
            archived: true,
        }
        const client = createClient({ archivedConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42', '--dry-run'])

        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringContaining('Would unarchive conversation'),
        )
        expect(consoleSpy).toHaveBeenCalledWith('  Conversation: conversation 42')
        expect(consoleSpy).not.toHaveBeenCalledWith(expect.stringContaining('Status:'))
        expect(client.conversations.unarchiveConversation).not.toHaveBeenCalled()
    })

    it('shows dry run output and flags a conversation that is not archived', async () => {
        const conversation = createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z')
        const client = createClient({ activeConversations: [conversation] })
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42', '--dry-run'])

        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringContaining('Would unarchive conversation'),
        )
        expect(consoleSpy).toHaveBeenCalledWith('  Conversation: conversation 42')
        expect(consoleSpy).toHaveBeenCalledWith('  Status: not archived')
        expect(client.conversations.unarchiveConversation).not.toHaveBeenCalled()
    })

    it('runs validation in dry-run mode', async () => {
        const client = createClient({ activeConversations: [] })
        client.conversations.getConversation.mockRejectedValueOnce(
            new Error('conversation not found'),
        )
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'undone', '42', '--dry-run']),
        ).rejects.toThrow('conversation not found')
        expect(client.conversations.unarchiveConversation).not.toHaveBeenCalled()
    })
})

describe('conversation reply --stdin', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('reads the message from stdin with --stdin', async () => {
        const { client, program } = setupFileTest()
        captureConsole('log')
        mockStdin('Piped message\n')

        await program.parseAsync(['node', 'tdc', 'conversation', 'reply', '42', '--stdin'])

        expect(client.conversationMessages.createMessage).toHaveBeenCalledWith(
            expect.objectContaining({ conversationId: '42', content: 'Piped message' }),
        )
    })
})

describe('conversation reply --file', () => {
    const files = useFileFixtures('tdc-convo-reply-', 'photo.png', 'doc.pdf')

    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('uploads the file and attaches it to the message', async () => {
        const { client, program } = setupFileTest()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'reply',
            '42',
            'See attached',
            '--file',
            files.png,
        ])

        expect(client.attachments.upload).toHaveBeenCalledTimes(1)
        expect(client.attachments.upload).toHaveBeenCalledWith(
            expect.objectContaining({ fileName: 'photo.png', workspaceId: 1 }),
        )
        expect(client.conversationMessages.createMessage).toHaveBeenCalledWith(
            expect.objectContaining({
                conversationId: '42',
                content: 'See attached',
                attachments: [expect.objectContaining({ fileName: 'photo.png' })],
            }),
        )
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Attached: photo.png'))
    })

    it('attaches multiple repeated --file values', async () => {
        const { client, program } = setupFileTest()

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'reply',
            '42',
            'two files',
            '--file',
            files.png,
            '--file',
            files.pdf,
        ])

        expect(client.attachments.upload).toHaveBeenCalledTimes(2)
        const args = client.conversationMessages.createMessage.mock.calls[0][0] as {
            attachments: Array<{ fileName?: string }>
        }
        expect(args.attachments.map((a) => a.fileName)).toEqual(['photo.png', 'doc.pdf'])
    })

    it('allows a file-only message with no text content', async () => {
        const { client, program } = setupFileTest()

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'reply',
            '42',
            '--file',
            files.png,
        ])

        expect(client.conversationMessages.createMessage).toHaveBeenCalledWith(
            expect.objectContaining({ content: '', attachments: expect.any(Array) }),
        )
        // A file-only message must not block on the editor.
        expect(openEditor).not.toHaveBeenCalled()
    })

    it('errors with FILE_NOT_FOUND for a missing path and does not send', async () => {
        const { client, program } = setupFileTest()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'conversation',
                'reply',
                '42',
                'x',
                '--file',
                join(files.dir, 'missing.png'),
            ]),
        ).rejects.toMatchObject({ code: 'FILE_NOT_FOUND' })

        expect(client.attachments.upload).not.toHaveBeenCalled()
        expect(client.conversationMessages.createMessage).not.toHaveBeenCalled()
    })

    it('skips the upload when the conversation preflight fails (no orphaned upload)', async () => {
        const { client, program } = setupFileTest()
        client.conversations.getConversation.mockRejectedValueOnce(
            new CliError('NOT_FOUND', 'Conversation not found'),
        )

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'conversation',
                'reply',
                '42',
                'See attached',
                '--file',
                files.png,
            ]),
        ).rejects.toMatchObject({ code: 'NOT_FOUND' })

        expect(client.attachments.upload).not.toHaveBeenCalled()
        expect(client.conversationMessages.createMessage).not.toHaveBeenCalled()
    })

    it('does not upload during --dry-run but lists the attachment', async () => {
        const { client, program } = setupFileTest()
        const consoleSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'reply',
            '42',
            'preview',
            '--file',
            files.png,
            '--dry-run',
        ])

        expect(client.attachments.upload).not.toHaveBeenCalled()
        expect(client.conversationMessages.createMessage).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining(files.png))
    })
})

describe('conversation pagination', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        refsMocks.resolveUserRefs.mockResolvedValue([2])
    })

    const paginationUsers = {
        1: { id: 1, fullName: 'Me' },
        2: { id: 2, fullName: 'Alice Example' },
        3: { id: 3, fullName: 'Bob Example' },
    }

    function descendingConversations(count: number, userIds: number[] = [1, 2, 3]) {
        // Distinct, strictly descending lastActive so page boundaries are unambiguous.
        return Array.from({ length: count }, (_, index) =>
            createConversation(
                1000 + index,
                userIds,
                new Date(Date.UTC(2026, 0, 20, 0, 0, 0) - index * 60_000).toISOString(),
            ),
        )
    }

    /** Client whose getConversations honors limit + the strict compound cursor. */
    function paginatedClient(conversations: TestConversation[]) {
        const client = createClient({ users: paginationUsers })
        const sorted = [...conversations].sort(
            (a, b) => b.lastActive.getTime() - a.lastActive.getTime(),
        )
        client.conversations.getConversations = vi.fn(
            async ({
                archived,
                limit = 20,
                olderThan,
                beforeId,
            }: {
                workspaceId: number
                archived?: boolean
                limit?: number
                olderThan?: Date
                beforeId?: string
            }) => {
                let rows = sorted.filter(
                    (conversation) => archived === undefined || conversation.archived === archived,
                )
                if (olderThan && beforeId) {
                    rows = rows.filter(
                        (conversation) =>
                            conversation.lastActive.getTime() < olderThan.getTime() ||
                            (conversation.lastActive.getTime() === olderThan.getTime() &&
                                conversation.id < beforeId),
                    )
                }
                return rows.slice(0, limit)
            },
        ) as never
        return client
    }

    it('pages past the 500-row server limit to find quiet conversations', async () => {
        const conversations = descendingConversations(501)
        const needle = conversations[conversations.length - 1] as TestConversation
        needle.title = 'Backend Leads'
        const client = paginatedClient(conversations)
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'list', '--name', 'backend'])

        const output = consoleSpy.mock.calls.map((call) => call[0]).join('\n')
        expect(output).toContain('Backend Leads')

        expect(client.conversations.getConversations).toHaveBeenCalledTimes(2)
        const boundary = conversations[499] as TestConversation
        expect(client.conversations.getConversations).toHaveBeenLastCalledWith({
            workspaceId: 1,
            limit: 500,
            archived: false,
            olderThan: boundary.lastActive,
            beforeId: boundary.id,
        })
    })

    it('dedupes boundary rows repeated by a legacy inclusive server', async () => {
        const conversations = descendingConversations(501)
        const client = createClient({ users: paginationUsers })
        const sorted = [...conversations].sort(
            (a, b) => b.lastActive.getTime() - a.lastActive.getTime(),
        )
        // Legacy server: ignores beforeId, repeats the boundary row (<=).
        client.conversations.getConversations = vi.fn(
            async ({ limit = 20, olderThan }: { limit?: number; olderThan?: Date }) => {
                const rows = olderThan
                    ? sorted.filter(
                          (conversation) =>
                              conversation.lastActive.getTime() <= olderThan.getTime(),
                      )
                    : sorted
                return rows.slice(0, limit)
            },
        ) as never
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'list', '--json', '--full'])

        const ids = JSON.parse(consoleSpy.mock.calls[0][0]).map(
            (conversation: { id: string }) => conversation.id,
        )
        expect(ids).toHaveLength(501)
        expect(new Set(ids).size).toBe(501)
    })

    it('fails loudly when the server never advances the page', async () => {
        const stuckPage = descendingConversations(500)
        const client = createClient({ users: paginationUsers })
        client.conversations.getConversations = vi.fn(async () => stuckPage) as never
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'list']),
        ).rejects.toHaveProperty('code', 'PAGINATION_STALLED')
    })

    it('does not double-count a boundary group repeated by a legacy inclusive server', async () => {
        // 501 groups with Alice, no 1:1. The legacy server repeats the page
        // boundary; the suggestion must still count each group once.
        const groups = descendingConversations(501)
        const client = createClient({ users: paginationUsers })
        const sorted = [...groups].sort((a, b) => b.lastActive.getTime() - a.lastActive.getTime())
        client.conversations.getConversations = vi.fn(
            async ({
                archived,
                limit = 20,
                olderThan,
            }: {
                archived?: boolean
                limit?: number
                olderThan?: Date
            }) => {
                let rows = sorted.filter(
                    (conversation) => archived === undefined || conversation.archived === archived,
                )
                if (olderThan) {
                    rows = rows.filter(
                        (conversation) => conversation.lastActive.getTime() <= olderThan.getTime(),
                    )
                }
                return rows.slice(0, limit)
            },
        ) as never
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'with', 'Alice'])

        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('501 group conversations'))
    })

    it('finds a 1:1 conversation beyond the first page with `conversation with`', async () => {
        const groups = descendingConversations(500)
        const direct = createConversation(9999, [1, 2], '2020-01-01T00:00:00.000Z')
        const client = paginatedClient([...groups, direct])
        apiMocks.getCommsClient.mockResolvedValue(client)

        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'with', 'Alice'])

        expect(consoleSpy).toHaveBeenCalledWith('Conversation with Me, Alice Example')
        expect(client.conversations.getConversations).toHaveBeenCalledTimes(2)
    })
})

describe('conversation view with a deleted message', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('marks the deleted message in place, and machine output drops its placeholder content', async () => {
        const conversation = createConversation(42, [1], '2026-03-08T10:00:00.000Z')
        const base = {
            creator: 1,
            conversationId: '42',
            workspaceId: 1,
            posted: new Date('2026-03-08T10:05:00.000Z'),
        }
        // The API keeps a deleted message, with "-" as its content.
        const client = createClient({
            activeConversations: [conversation],
            messagesByConversation: {
                '42': [
                    { ...base, id: '98', content: '-', deleted: true },
                    { ...base, id: '99', content: 'Still here', deleted: false },
                ],
            },
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'conversation', 'view', '42'])

        const lines = consoleSpy.mock.calls.map((call) => String(call[0]))
        const deletedHeaders = lines.filter((line) => line.includes('(deleted)'))
        expect(deletedHeaders).toHaveLength(1)
        expect(deletedHeaders[0]).toContain('id:98')
        expect(lines).toContain('This message was deleted.')
        expect(lines).not.toContain('-')
        expect(lines).toContain('Still here')

        for (const flags of [['--json'], ['--json', '--full']]) {
            consoleSpy.mockClear()
            await createProgram().parseAsync([
                'node',
                'tdc',
                'conversation',
                'view',
                '42',
                ...flags,
            ])
            const { messages } = JSON.parse(consoleSpy.mock.calls[0][0])
            expect(
                messages.map((m: { id: string; content: string | null; deleted: boolean }) => [
                    m.id,
                    m.content,
                    m.deleted,
                ]),
            ).toEqual([
                ['98', null, true],
                ['99', 'Still here', false],
            ])
        }

        consoleSpy.mockClear()
        await createProgram().parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--ndjson'])
        const ndjsonMessage = consoleSpy.mock.calls
            .map((call) => JSON.parse(String(call[0])))
            .find((line) => line.id === '98')
        expect(ndjsonMessage).toMatchObject({ type: 'message', content: null, deleted: true })
    })
})

describe('conversation view --pinned', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    const message = (id: string, content: string) => ({
        id,
        content,
        creator: 1,
        conversationId: '42',
        workspaceId: 1,
        posted: new Date('2026-03-08T10:05:00.000Z'),
    })

    it('shows the pinned messages instead of the latest ones', async () => {
        const conversation = createConversation(42, [1], '2026-03-08T10:00:00.000Z')
        const client = createClient({
            activeConversations: [conversation],
            messagesByConversation: {
                '42': [message('98', 'Latest'), message('99', 'Pinned plan')],
            },
            pinnedByConversation: { '42': [message('99', 'Pinned plan')] },
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--pinned'])

        expect(client.conversationMessages.getPinnedMessages).toHaveBeenCalledWith('42')
        expect(client.conversationMessages.getMessages).not.toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledWith('Pinned plan')
        expect(consoleSpy).not.toHaveBeenCalledWith('Latest')
    })

    it('says when nothing is pinned', async () => {
        const conversation = createConversation(42, [1], '2026-03-08T10:00:00.000Z')
        const client = createClient({
            activeConversations: [conversation],
            messagesByConversation: { '42': [message('98', 'Latest')] },
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()
        const consoleSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--pinned'])

        expect(consoleSpy).toHaveBeenCalledWith('No pinned messages.')
    })

    it.each([
        ['--since', '2026-06-26'],
        ['--until', '2026-06-26'],
        ['--limit', '5'],
    ])('refuses --pinned with %s', async (...flag: string[]) => {
        const client = createClient({})
        apiMocks.getCommsClient.mockResolvedValue(client)
        const program = createProgram()

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--pinned', ...flag]),
        ).rejects.toHaveProperty('code', 'CONFLICTING_OPTIONS')
        expect(client.conversationMessages.getPinnedMessages).not.toHaveBeenCalled()
    })

    it('marks pinned messages in the normal view and in --json', async () => {
        const conversation = createConversation(42, [1], '2026-03-08T10:00:00.000Z')
        const pinned = {
            ...message('99', 'Pinned plan'),
            pinnedDate: new Date('2026-11-27T09:00:00.000Z'),
            pinnedBy: 1,
        }
        const unpinned = { ...message('98', 'Latest'), pinnedDate: null, pinnedBy: null }
        const client = createClient({
            activeConversations: [conversation],
            messagesByConversation: { '42': [unpinned, pinned] },
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        const consoleSpy = captureConsole('log')

        await createProgram().parseAsync(['node', 'tdc', 'conversation', 'view', '42'])

        const pinnedLines = consoleSpy.mock.calls
            .map((call) => String(call[0]))
            .filter((line) => line.includes('(pinned)'))
        expect(pinnedLines).toHaveLength(1)
        expect(pinnedLines[0]).toContain('id:99')

        consoleSpy.mockClear()
        await createProgram().parseAsync(['node', 'tdc', 'conversation', 'view', '42', '--json'])

        const { messages } = JSON.parse(consoleSpy.mock.calls[0][0])
        expect(
            messages.map((m: { pinnedDate: string | null; pinnedBy: number | null }) => [
                m.pinnedDate,
                m.pinnedBy,
            ]),
        ).toEqual([
            [null, null],
            ['2026-11-27T09:00:00.000Z', 1],
        ])
    })
})

// Comms never moves the poster's own read position when they post, so a reply to an unread
// conversation left it unread until a separate mark-read.
describe('conversation reply marks the conversation read', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('marks the conversation read through the sent message', async () => {
        const { client, program } = setupFileTest()
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'reply', '42', 'On it'])

        expect(client.conversations.markRead).toHaveBeenCalledWith({ id: '42', messageId: '999' })
        expect(logSpy).toHaveBeenCalledWith('Message sent: https://comms.todoist.com/a/1/msg/999')
    })

    it('leaves the conversation unread with --no-mark-read', async () => {
        const { client, program } = setupFileTest()
        captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'reply',
            '42',
            'On it',
            '--no-mark-read',
        ])

        expect(client.conversationMessages.createMessage).toHaveBeenCalledWith(
            expect.objectContaining({ conversationId: '42', content: 'On it' }),
        )
        expect(client.conversations.markRead).not.toHaveBeenCalled()
    })

    it.each([
        [[], 'yes'],
        [['--no-mark-read'], 'no'],
    ])('marks nothing read on a dry run, and says whether it would (%j)', async (flags, shown) => {
        const { client, program } = setupFileTest()
        const logSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'reply',
            '42',
            'On it',
            '--dry-run',
            ...flags,
        ])

        expect(client.conversations.markRead).not.toHaveBeenCalled()
        expect(logSpy).toHaveBeenCalledWith(`  Mark read: ${shown}`)
    })

    it('marks nothing read when the message fails to send', async () => {
        const { client, program } = setupFileTest()
        client.conversationMessages.createMessage.mockRejectedValue(
            new Error('Service unavailable'),
        )

        await expect(
            program.parseAsync(['node', 'tdc', 'conversation', 'reply', '42', 'On it']),
        ).rejects.toThrow('Service unavailable')
        expect(client.conversations.markRead).not.toHaveBeenCalled()
    })

    it('still reports the sent message, with a warning, when marking it read fails', async () => {
        const { client, program } = setupFileTest()
        client.conversations.markRead.mockRejectedValue(new Error('Service unavailable'))
        const logSpy = captureConsole('log')
        const errorSpy = captureConsole('error')

        await program.parseAsync(['node', 'tdc', 'conversation', 'reply', '42', 'On it'])

        expect(logSpy).toHaveBeenCalledWith('Message sent: https://comms.todoist.com/a/1/msg/999')
        expect(errorSpy).toHaveBeenCalledWith(
            'Warning: sent the message but failed to mark the conversation read (Service unavailable). Run `tdc conversation mark-read id:42` to mark it read.',
        )
    })
})

describe('conversation mark-read', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    function setupMarkRead(unreadIds: string[]) {
        const client = createClient({
            activeConversations: [
                { ...createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z'), lastObjIndex: 7 },
                {
                    ...createConversation(43, [1, 2, 3], '2026-03-08T11:00:00.000Z'),
                    title: 'Design sync',
                    lastObjIndex: 4,
                },
            ],
        })
        client.conversations.getUnread.mockResolvedValue({
            data: unreadIds.map((conversationId) => ({
                conversationId,
                objIndex: 1,
                directMention: false,
            })),
            version: 1,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        return { client, program: createProgram() }
    }

    it('marks one unread conversation read through its latest message, without --yes', async () => {
        const { client, program } = setupMarkRead(['42'])
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read', '42'])

        expect(client.conversations.getUnread).toHaveBeenCalledWith(1)
        expect(client.conversations.markRead).toHaveBeenCalledWith({ id: '42', objIndex: 7 })
        expect(logSpy).toHaveBeenCalledWith('Conversation 42 marked read.')
    })

    it('names a titled conversation by its title', async () => {
        const { program } = setupMarkRead(['43'])
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read', '43'])

        expect(logSpy).toHaveBeenCalledWith('Conversation Design sync (43) marked read.')
    })

    it('leaves a conversation that is already read unchanged', async () => {
        const { client, program } = setupMarkRead([])
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read', '42'])

        expect(client.conversations.markRead).not.toHaveBeenCalled()
        expect(logSpy).toHaveBeenCalledWith('Conversation 42 is already read.')
    })

    it('shows what it would do on a dry run', async () => {
        const { client, program } = setupMarkRead(['42'])
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read', '42', '--dry-run'])

        expect(client.conversations.markRead).not.toHaveBeenCalled()
        expect(logSpy).toHaveBeenCalledWith('Dry run: would mark read conversation 42.')
    })

    it('previews several conversations without --yes', async () => {
        const { client, program } = setupMarkRead(['42', '43'])
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read', '42', '43'])

        expect(client.conversations.markRead).not.toHaveBeenCalled()
        expect(logSpy).toHaveBeenCalledWith('Would mark read conversation 42.')
        expect(logSpy).toHaveBeenCalledWith('Would mark read conversation Design sync (43).')
        expect(logSpy).toHaveBeenCalledWith('Use --yes to confirm.')
    })

    it('marks several conversations read with --yes, fetching the unread list once', async () => {
        const { client, program } = setupMarkRead(['42'])
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read', '42', '43', '--yes'])

        expect(client.conversations.getUnread).toHaveBeenCalledTimes(1)
        expect(client.conversations.markRead).toHaveBeenCalledTimes(1)
        expect(client.conversations.markRead).toHaveBeenCalledWith({ id: '42', objIndex: 7 })
        expect(logSpy).toHaveBeenCalledWith('Conversation Design sync (43) is already read.')
        expect(logSpy).toHaveBeenCalledWith(
            'Summary: 1 changed conversation, 1 unchanged conversation',
        )
    })

    it('reads conversation refs from stdin with --stdin', async () => {
        const { client, program } = setupMarkRead(['42', '43'])
        captureConsole('log')
        mockStdin('42\n# skipped\n43\n')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read', '--stdin', '--yes'])

        expect(client.conversations.markRead).toHaveBeenCalledWith({ id: '42', objIndex: 7 })
        expect(client.conversations.markRead).toHaveBeenCalledWith({ id: '43', objIndex: 4 })
    })

    it('shows help instead of reading piped refs when given no refs', async () => {
        const { client, program } = setupMarkRead(['42'])
        const stdout = captureStream('stdout')
        mockStdin('42\n')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-read']).catch(() => {})

        expect(stdout.mock.calls.map((args) => String(args[0])).join('')).toContain(
            'Usage: tdc conversation mark-read',
        )
        expect(client.conversations.markRead).not.toHaveBeenCalled()
    })

    it('prints a row per conversation with --json', async () => {
        const { program } = setupMarkRead(['42'])
        const logSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'mark-read',
            '42',
            '43',
            '--yes',
            '--json',
        ])

        expect(JSON.parse(String(logSpy.mock.calls.at(-1)?.[0]))).toEqual([
            { id: '42', isRead: true },
            { id: '43', isRead: true },
        ])
    })
})

describe('conversation mark-unread', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    // Conversation 42 runs to message index 7; M5 is its message at index 5, M0 one with no
    // index, and M9 belongs elsewhere.
    function setupMarkUnread(unread: Array<{ conversationId: string; objIndex: number }> = []) {
        const client = createClient({
            activeConversations: [
                { ...createConversation(42, [1, 2], '2026-03-08T10:00:00.000Z'), lastObjIndex: 7 },
                { ...createConversation(43, [1, 3], '2026-03-08T11:00:00.000Z'), lastObjIndex: 2 },
            ],
            messagesById: {
                M5: { id: 'M5', conversationId: '42', objIndex: 5 },
                M9: { id: 'M9', conversationId: '99', objIndex: 9 },
                M0: { id: 'M0', conversationId: '42' },
            },
        })
        client.conversations.getUnread.mockResolvedValue({
            data: unread.map((entry) => ({ ...entry, directMention: false })),
            version: 1,
        })
        apiMocks.getCommsClient.mockResolvedValue(client)
        return { client, program: createProgram() }
    }

    it('marks the latest message unread by default, as the Comms app does', async () => {
        const { client, program } = setupMarkUnread()
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-unread', '42'])

        expect(client.conversations.markUnread).toHaveBeenCalledWith({ id: '42', objIndex: 7 })
        expect(logSpy).toHaveBeenCalledWith(
            'Conversation 42 marked unread from its latest message.',
        )
    })

    it('marks unread from the message given with --from', async () => {
        const { client, program } = setupMarkUnread()
        const logSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'mark-unread',
            '42',
            '--from',
            'M5',
        ])

        expect(client.conversationMessages.getMessage).toHaveBeenCalledWith('M5')
        expect(client.conversations.markUnread).toHaveBeenCalledWith({ id: '42', objIndex: 5 })
        expect(logSpy).toHaveBeenCalledWith('Conversation 42 marked unread from message M5.')
    })

    it('reports the last message still read in --json', async () => {
        const { program } = setupMarkUnread()
        const logSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'mark-unread',
            '42',
            '--from',
            'M5',
            '--json',
        ])

        expect(JSON.parse(String(logSpy.mock.calls.at(-1)?.[0]))).toEqual([
            { id: '42', isRead: false, lastReadObjIndex: 4 },
        ])
    })

    it('leaves a conversation already unread from an earlier message unchanged', async () => {
        const { client, program } = setupMarkUnread([{ conversationId: '42', objIndex: 3 }])
        const logSpy = captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'mark-unread',
            '42',
            '--from',
            'M5',
            '--json',
        ])

        expect(client.conversations.markUnread).not.toHaveBeenCalled()
        expect(JSON.parse(String(logSpy.mock.calls.at(-1)?.[0]))).toEqual([
            { id: '42', isRead: false, lastReadObjIndex: 2 },
        ])
    })

    it('says so when the latest message is already unread', async () => {
        const { client, program } = setupMarkUnread([{ conversationId: '42', objIndex: 7 }])
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-unread', '42'])

        expect(client.conversations.markUnread).not.toHaveBeenCalled()
        expect(logSpy).toHaveBeenCalledWith(
            'Conversation 42 is already unread from its latest message.',
        )
    })

    it('moves the marker back when it sits after the --from message', async () => {
        const { client, program } = setupMarkUnread([{ conversationId: '42', objIndex: 6 }])
        captureConsole('log')

        await program.parseAsync([
            'node',
            'tdc',
            'conversation',
            'mark-unread',
            '42',
            '--from',
            'M5',
        ])

        expect(client.conversations.markUnread).toHaveBeenCalledWith({ id: '42', objIndex: 5 })
    })

    it('shows help instead of reading piped refs when given no refs', async () => {
        const { client, program } = setupMarkUnread()
        const stdout = captureStream('stdout')
        mockStdin('42\n')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-unread']).catch(() => {})

        expect(stdout.mock.calls.map((args) => String(args[0])).join('')).toContain(
            'Usage: tdc conversation mark-unread',
        )
        expect(client.conversations.markUnread).not.toHaveBeenCalled()
    })

    it('refuses --from with more than one conversation', async () => {
        const { client, program } = setupMarkUnread()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'conversation',
                'mark-unread',
                '42',
                '43',
                '--from',
                'M5',
                '--yes',
            ]),
        ).rejects.toMatchObject({
            code: 'CONFLICTING_OPTIONS',
            message:
                '--from applies to a single conversation; pass one conversation ref when using it.',
        })
        expect(client.conversations.markUnread).not.toHaveBeenCalled()
    })

    it('refuses a --from message from another conversation', async () => {
        const { client, program } = setupMarkUnread()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'conversation',
                'mark-unread',
                '42',
                '--from',
                'M9',
            ]),
        ).rejects.toMatchObject({
            code: 'INVALID_REF',
            message: 'Message M9 belongs to conversation 99, not 42.',
        })
        expect(client.conversations.markUnread).not.toHaveBeenCalled()
    })

    it('refuses a --from message that has no object index', async () => {
        const { client, program } = setupMarkUnread()

        await expect(
            program.parseAsync([
                'node',
                'tdc',
                'conversation',
                'mark-unread',
                '42',
                '--from',
                'M0',
            ]),
        ).rejects.toMatchObject({
            code: 'INVALID_REF',
            message: 'Message M0 has no object index; cannot mark unread from it.',
        })
        expect(client.conversations.markUnread).not.toHaveBeenCalled()
    })

    it('previews several conversations without --yes and marks them with it', async () => {
        const { client, program } = setupMarkUnread()
        const logSpy = captureConsole('log')

        await program.parseAsync(['node', 'tdc', 'conversation', 'mark-unread', '42', '43'])

        expect(client.conversations.markUnread).not.toHaveBeenCalled()
        expect(logSpy).toHaveBeenCalledWith(
            'Would mark unread conversation 42 from its latest message.',
        )
        expect(logSpy).toHaveBeenCalledWith('Use --yes to confirm.')

        await createProgram().parseAsync([
            'node',
            'tdc',
            'conversation',
            'mark-unread',
            '42',
            '43',
            '--yes',
        ])

        expect(client.conversations.markUnread).toHaveBeenCalledWith({ id: '42', objIndex: 7 })
        expect(client.conversations.markUnread).toHaveBeenCalledWith({ id: '43', objIndex: 2 })
    })
})

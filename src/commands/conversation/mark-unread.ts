import type { CommsApi, Conversation } from '@todoist/comms-sdk'
import { CliError } from '../../lib/errors.js'
import type { MutationOptions, StdinOptions } from '../../lib/options.js'
import { type ReadState, runReadStateMutation } from '../../lib/read-state.js'
import { resolveMessageId } from '../../lib/refs.js'
import { CONVERSATION_READ_STATE } from './helpers.js'

export type MarkConversationUnreadOptions = MutationOptions & StdinOptions & { from?: string }

type MarkUnreadStatus = {
    id: string
    isRead: false
    /** Object index of the last message still read; `-1` when every message is unread. */
    lastReadObjIndex: number
}

/**
 * A conversation's unread marker is the index of its first unread message: marking
 * unread from message N makes N and everything after it unread. Without --from this
 * marks the latest message unread, as "Mark unread" on a conversation does in the
 * Comms app, rather than sending the reader back to the start of its history.
 */
export async function markConversationUnread(
    refs: string[],
    options: MarkConversationUnreadOptions,
): Promise<void> {
    const from = options.from

    await runReadStateMutation<Conversation, MarkUnreadStatus>(
        CONVERSATION_READ_STATE,
        refs,
        options,
        {
            verb: 'unread',
            validateRefs: (rawRefs) => {
                if (from !== undefined && rawRefs.length > 1) {
                    throw new CliError(
                        'CONFLICTING_OPTIONS',
                        '--from applies to a single conversation; pass one conversation ref when using it.',
                    )
                }
            },
            plan: async (client, conversationId) => {
                const fromObjIndex =
                    from === undefined
                        ? undefined
                        : await resolveFromObjIndex(client, conversationId, from)
                function firstUnread(state: ReadState<Conversation>): number {
                    return fromObjIndex ?? state.item.lastObjIndex
                }
                return {
                    scope:
                        from === undefined ? ' from its latest message' : ` from message ${from}`,
                    // Already unread from that message or an earlier one: nothing to move.
                    isUnchanged: (state) =>
                        state.unreadObjIndex !== null && state.unreadObjIndex <= firstUnread(state),
                    status: (state, outcome) => ({
                        id: conversationId,
                        isRead: false,
                        lastReadObjIndex:
                            (outcome === 'unchanged'
                                ? (state.unreadObjIndex ?? firstUnread(state))
                                : firstUnread(state)) - 1,
                    }),
                    apply: async (client, state) => {
                        const objIndex = firstUnread(state)
                        await client.conversations.markUnread({ id: conversationId, objIndex })
                        return objIndex
                    },
                }
            },
        },
    )
}

/** Turns a message ref into its `objIndex`, checking it belongs to the conversation. */
async function resolveFromObjIndex(
    client: CommsApi,
    conversationId: string,
    messageRef: string,
): Promise<number> {
    const messageId = resolveMessageId(messageRef)
    const message = await client.conversationMessages.getMessage(messageId)

    if (message.conversationId !== conversationId) {
        throw new CliError(
            'INVALID_REF',
            `Message ${messageId} belongs to conversation ${message.conversationId}, not ${conversationId}.`,
        )
    }
    if (typeof message.objIndex !== 'number') {
        throw new CliError(
            'INVALID_REF',
            `Message ${messageId} has no object index; cannot mark unread from it.`,
        )
    }

    return message.objIndex
}

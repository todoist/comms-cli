import type { Conversation } from '@todoist/comms-sdk'
import type { MutationOptions, StdinOptions } from '../../lib/options.js'
import { runReadStateMutation } from '../../lib/read-state.js'
import { CONVERSATION_READ_STATE } from './helpers.js'

export type MarkConversationReadOptions = MutationOptions & StdinOptions

type MarkReadStatus = {
    id: string
    isRead: true
}

export async function markConversationRead(
    refs: string[],
    options: MarkConversationReadOptions,
): Promise<void> {
    await runReadStateMutation<Conversation, MarkReadStatus>(
        CONVERSATION_READ_STATE,
        refs,
        options,
        {
            verb: 'read',
            plan: async (_client, conversationId) => ({
                scope: '',
                isUnchanged: (state) => state.lastReadObjIndex === null,
                status: () => ({ id: conversationId, isRead: true }),
                apply: async (client, state) => {
                    // The exact latest position: one past it would also clear the
                    // unread, but reads ahead of what the conversation holds.
                    await client.conversations.markRead({
                        id: conversationId,
                        objIndex: state.item.lastObjIndex,
                    })
                    return null
                },
            }),
        },
    )
}

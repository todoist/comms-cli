import type { Thread } from '@todoist/comms-sdk'
import type { MutationOptions, StdinOptions } from '../../lib/options.js'
import { runReadStateMutation } from '../../lib/read-state.js'
import { THREAD_READ_STATE } from './helpers.js'

export type MarkThreadReadOptions = MutationOptions & StdinOptions

type MarkReadStatus = {
    id: string
    isRead: true
}

export async function markThreadRead(
    refs: string[],
    options: MarkThreadReadOptions,
): Promise<void> {
    await runReadStateMutation<Thread, MarkReadStatus>(THREAD_READ_STATE, refs, options, {
        verb: 'read',
        plan: async (_client, threadId) => ({
            scope: '',
            isUnchanged: (state) => state.lastReadObjIndex === null,
            status: () => ({ id: threadId, isRead: true }),
            apply: async (client, state) => {
                await client.threads.markRead({
                    id: threadId,
                    objIndex: getLatestObjIndex(state.item),
                })
                return null
            },
        }),
    })
}

function getLatestObjIndex(thread: Thread): number {
    return Math.max(
        ...[thread.lastComment?.objIndex, thread.lastObjIndex, thread.commentCount, 0]
            .filter((value): value is number => typeof value === 'number')
            .map((value) => Math.max(value, 0)),
    )
}

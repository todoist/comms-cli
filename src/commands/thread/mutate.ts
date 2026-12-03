import { previewUnlessConfirmed, requireConfirmation } from '@todoist/cli-core'
import { getCommsClient } from '../../lib/api.js'
import type { MutationOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { assertChannelIsPublic } from '../../lib/public-channels.js'
import { resolveThreadId } from '../../lib/refs.js'
import { threadLabel } from './helpers.js'

async function setThreadArchiveState(
    ref: string,
    options: MutationOptions,
    archive: boolean,
): Promise<void> {
    const action = archive ? 'archive' : 'unarchive'
    const command = `tdc thread ${archive ? 'done' : 'undone'}`
    const threadId = resolveThreadId(ref)
    requireConfirmation(options, { command })

    const client = await getCommsClient()
    const thread = await client.threads.getThread(threadId)
    await assertChannelIsPublic(thread.channelId, thread.workspaceId)

    const noop = thread.isArchived === archive

    if (
        previewUnlessConfirmed(options, {
            command,
            action: `${action} thread`,
            summary: `Would ${action}: ${threadLabel(thread)}`,
            details: {
                Thread: threadLabel(thread),
                Status: noop ? (archive ? 'already archived' : 'already in inbox') : undefined,
            },
        })
    ) {
        return
    }

    if (!noop) {
        if (archive) {
            await client.inbox.archiveThread(threadId)
        } else {
            await client.inbox.unarchiveThread(threadId)
        }
    }

    if (options.json) {
        console.log(formatJson({ id: threadId, isArchived: archive }))
        return
    }

    console.log(`Thread ${threadId} ${action}d${noop ? ' (already in target state)' : ''}.`)
}

export async function markThreadDone(ref: string, options: MutationOptions): Promise<void> {
    await setThreadArchiveState(ref, options, true)
}

export async function markThreadUndone(ref: string, options: MutationOptions): Promise<void> {
    await setThreadArchiveState(ref, options, false)
}

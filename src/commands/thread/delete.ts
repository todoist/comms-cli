import { previewUnlessConfirmed, requireConfirmation } from '@todoist/cli-core'
import { getCommsClient } from '../../lib/api.js'
import { CliError } from '../../lib/errors.js'
import type { MutationOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { assertChannelIsPublic } from '../../lib/public-channels.js'
import { resolveThreadId } from '../../lib/refs.js'

const COMMAND = 'tdc thread delete'

export async function deleteThread(ref: string, options: MutationOptions): Promise<void> {
    const threadId = resolveThreadId(ref)
    requireConfirmation(options, { command: COMMAND })

    const client = await getCommsClient()
    const [thread, user] = await Promise.all([
        client.threads.getThread(threadId),
        client.users.getSessionUser(),
    ])

    await assertChannelIsPublic(thread.channelId, thread.workspaceId)

    if (thread.creator !== user.id) {
        throw new CliError('NOT_CREATOR', 'You can only delete threads that you created.')
    }

    if (
        previewUnlessConfirmed(options, {
            command: COMMAND,
            action: 'delete thread',
            summary: `Would delete: ${thread.title}`,
            details: { Thread: `${thread.title} (${threadId})` },
        })
    ) {
        return
    }

    await client.threads.deleteThread(threadId)

    if (options.json) {
        console.log(formatJson({ id: threadId, deleted: true }))
        return
    }

    console.log(`Thread ${thread.title} (${threadId}) deleted.`)
}

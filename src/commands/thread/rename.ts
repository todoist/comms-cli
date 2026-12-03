import { printDryRun } from '@todoist/cli-core'
import { getCommsClient } from '../../lib/api.js'
import type { MutationOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { assertChannelIsPublic } from '../../lib/public-channels.js'
import { resolveThreadId } from '../../lib/refs.js'

type RenameOptions = MutationOptions & { silent?: boolean }

export async function renameThread(
    ref: string,
    title: string,
    options: RenameOptions,
): Promise<void> {
    const threadId = resolveThreadId(ref)

    const client = await getCommsClient()
    const thread = await client.threads.getThread(threadId)
    await assertChannelIsPublic(thread.channelId, thread.workspaceId)

    if (options.dryRun) {
        printDryRun('rename thread', {
            Thread: `${thread.title} (${threadId})`,
            'New title': title,
            'Title comment': options.silent ? 'skipped (--silent)' : undefined,
        })
        return
    }

    const updated = await client.threads.updateThread({
        id: threadId,
        title,
        silent: options.silent,
    })

    if (options.json) {
        if (options.full) {
            console.log(formatJson(updated, 'thread', true))
        } else {
            console.log(formatJson({ id: updated.id, title: updated.title }))
        }
        return
    }

    console.log(`Thread ${threadId} renamed to "${updated.title}".`)
}

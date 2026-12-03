import { previewUnlessConfirmed, requireConfirmation } from '@todoist/cli-core'
import { getCommsClient } from '../../lib/api.js'
import { formatJson } from '../../lib/output.js'
import { resolveConversationId } from '../../lib/refs.js'
import { conversationLabel, type DoneOptions } from './helpers.js'

async function setConversationArchiveState(
    ref: string,
    options: DoneOptions,
    archive: boolean,
): Promise<void> {
    const action = archive ? 'archive' : 'unarchive'
    const command = `tdc conversation ${archive ? 'done' : 'undone'}`
    const conversationId = resolveConversationId(ref)
    requireConfirmation(options, { command })

    const client = await getCommsClient()
    const conversation = await client.conversations.getConversation(conversationId)

    const noop = conversation.archived === archive

    if (
        previewUnlessConfirmed(options, {
            command,
            action: `${action} conversation`,
            summary: `Would ${action}: ${conversationLabel(conversation)}`,
            details: {
                Conversation: conversationLabel(conversation),
                Status: noop ? (archive ? 'already archived' : 'not archived') : undefined,
            },
        })
    ) {
        return
    }

    if (!noop) {
        if (archive) {
            await client.conversations.archiveConversation(conversationId)
        } else {
            await client.conversations.unarchiveConversation(conversationId)
        }
    }

    if (options.json) {
        console.log(formatJson({ id: conversationId, archived: archive }))
        return
    }

    console.log(
        `Conversation ${conversationId} ${action}d${noop ? ' (already in target state)' : ''}.`,
    )
}

export async function markConversationDone(ref: string, options: DoneOptions): Promise<void> {
    await setConversationArchiveState(ref, options, true)
}

export async function markConversationUndone(ref: string, options: DoneOptions): Promise<void> {
    await setConversationArchiveState(ref, options, false)
}

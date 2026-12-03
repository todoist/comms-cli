import { previewUnlessConfirmed, requireConfirmation } from '@todoist/cli-core'
import { getCommsClient } from '../../lib/api.js'
import { CliError } from '../../lib/errors.js'
import type { MutationOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { resolveMessageId } from '../../lib/refs.js'

const COMMAND = 'tdc msg delete'

export async function deleteMessage(ref: string, options: MutationOptions): Promise<void> {
    const messageId = resolveMessageId(ref)
    requireConfirmation(options, { command: COMMAND })

    const client = await getCommsClient()
    const [message, user] = await Promise.all([
        client.conversationMessages.getMessage(messageId),
        client.users.getSessionUser(),
    ])

    if (message.creator !== user.id) {
        throw new CliError('NOT_CREATOR', 'You can only delete messages that you created.')
    }

    const contentPreview =
        message.content.length > 200 ? `${message.content.slice(0, 200)}...` : message.content
    if (
        previewUnlessConfirmed(options, {
            command: COMMAND,
            action: 'delete message',
            summary: `Would delete message ${messageId}`,
            details: {
                Message: messageId,
                Conversation: message.conversationId,
                Content: contentPreview,
            },
        })
    ) {
        return
    }

    await client.conversationMessages.deleteMessage(messageId)

    if (options.json) {
        console.log(formatJson({ id: messageId, deleted: true }))
        return
    }

    console.log(`Message ${messageId} deleted.`)
}

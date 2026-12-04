import { printDryRun } from '@todoist/cli-core'
import chalk from 'chalk'
import { getCommsClient } from '../../lib/api.js'
import { uploadAttachments, validateAttachmentFiles } from '../../lib/attachments.js'
import { CliError } from '../../lib/errors.js'
import { openEditor, readContent } from '../../lib/input.js'
import { formatJson } from '../../lib/output.js'
import { resolveConversationId } from '../../lib/refs.js'
import type { ReplyOptions } from './helpers.js'

export async function replyToConversation(
    ref: string,
    content: string | undefined,
    options: ReplyOptions,
): Promise<void> {
    const conversationId = resolveConversationId(ref)

    const files = options.file ?? []
    const hasFiles = files.length > 0

    let replyContent = await readContent(content, options)
    // A file-only message is allowed: skip the editor prompt and the empty-content guard.
    if (!replyContent && !hasFiles) {
        replyContent = await openEditor()
    }
    if ((!replyContent || replyContent.trim() === '') && !hasFiles) {
        throw new CliError(
            'MISSING_CONTENT',
            'No content provided. Pass content as an argument, pipe it in with --stdin, or attach a file.',
        )
    }
    const messageContent = replyContent ?? ''

    if (options.dryRun) {
        // Validate attachment paths so the preview fails on a bad path exactly
        // as a real run would (no upload happens in dry-run).
        if (hasFiles) {
            await validateAttachmentFiles(files)
        }
        const preview =
            messageContent.length > 200 ? `${messageContent.slice(0, 200)}...` : messageContent
        printDryRun('send message to conversation', {
            Conversation: String(conversationId),
            Attach: hasFiles ? files.join(', ') : undefined,
            'Mark read': options.markRead === false ? 'no' : 'yes',
            Content: preview || undefined,
        })
        return
    }

    const client = await getCommsClient()

    // Fetch the target before uploading: an invalid or forbidden conversation
    // fails fast instead of leaving an orphaned upload behind, and the upload
    // goes to the conversation's own workspace.
    const attachments = hasFiles
        ? await uploadAttachments(
              files,
              (await client.conversations.getConversation(conversationId)).workspaceId,
          )
        : undefined
    const message = await client.conversationMessages.createMessage({
        conversationId,
        content: messageContent,
        attachments,
    })

    // Comms leaves the poster's own unread marker where it was, so a reply to an unread
    // conversation would otherwise stay unread. Marking through the reply, not the latest
    // message, keeps anything sent after it unread. The message is already sent, so a failure
    // warns rather than fails the command, which a script would read as a reason to send again.
    if (options.markRead !== false) {
        try {
            await client.conversations.markRead({ id: conversationId, messageId: message.id })
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error)
            console.error(
                `Warning: sent the message but failed to mark the conversation read (${detail}). Run \`tdc conversation mark-read id:${conversationId}\` to mark it read.`,
            )
        }
    }

    if (options.json) {
        console.log(formatJson(message, 'message', options.full))
        return
    }

    console.log(`Message sent: ${message.url}`)
    if (attachments && attachments.length > 0) {
        const names = attachments.map((a) => a.fileName ?? 'file').join(', ')
        console.log(chalk.dim(`Attached: ${names}`))
    }
}

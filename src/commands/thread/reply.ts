import { printDryRun } from '@todoist/cli-core'
import type { ThreadAction } from '@todoist/comms-sdk'
import chalk from 'chalk'
import { getCommsClient } from '../../lib/api.js'
import { uploadAttachments, validateAttachmentFiles } from '../../lib/attachments.js'
import { CliError } from '../../lib/errors.js'
import { openEditor, readContent } from '../../lib/input.js'
import type { MutationOptions, StdinOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { assertChannelIsPublic } from '../../lib/public-channels.js'
import { parseNotifyIdRefs, resolveThreadId } from '../../lib/refs.js'
import { type ResolvedNotify, formatNotifyLabel, resolveNotifyIds } from './helpers.js'

type ReplyOptions = MutationOptions &
    StdinOptions & {
        notify?: string
        close?: boolean
        reopen?: boolean
        file?: string[]
        markRead?: boolean
    }

/**
 * Comms refuses a comment on a closed thread, closing a closed thread and reopening an open
 * one, each with a 403 that reads as a permissions problem. Checking the state first names the
 * problem and the fix, and stops a --dry-run preview of a reply that would fail. A thread whose
 * state is unknown is left for Comms to judge.
 */
function assertThreadTakesReply(
    threadId: string,
    closed: boolean | null | undefined,
    action: ThreadAction | undefined,
): void {
    if (typeof closed !== 'boolean') return
    const reopenCommand = `\`tdc thread reply id:${threadId} "<content>" --reopen\``
    if (action === undefined && closed) {
        throw new CliError(
            'FORBIDDEN',
            `Thread ${threadId} is closed, so it does not take new comments.`,
            [`Run ${reopenCommand} to reopen it for everyone and post the reply`],
        )
    }
    if (action === 'close' && closed) {
        throw new CliError('FORBIDDEN', `Thread ${threadId} is already closed.`, [
            `To comment on it, run ${reopenCommand} to reopen it for everyone`,
        ])
    }
    if (action === 'reopen' && !closed) {
        throw new CliError('FORBIDDEN', `Thread ${threadId} is already open.`, [
            `Run \`tdc thread reply id:${threadId} "<content>"\` without --reopen to post the reply`,
        ])
    }
}

export async function replyToThread(
    ref: string,
    content: string | undefined,
    options: ReplyOptions,
): Promise<void> {
    const threadId = resolveThreadId(ref)

    if (options.close && options.reopen) {
        throw new CliError('CONFLICTING_OPTIONS', 'Cannot use --close and --reopen together.')
    }

    const files = options.file ?? []
    const hasFiles = files.length > 0

    if (hasFiles && (options.close || options.reopen)) {
        throw new CliError(
            'CONFLICTING_OPTIONS',
            'Cannot attach files with --close or --reopen. Post the attachment separately.',
        )
    }

    // Before reading content, so a reply the thread would refuse fails without opening the editor.
    const client = await getCommsClient()
    const thread = await client.threads.getThread(threadId)
    await assertChannelIsPublic(thread.channelId, thread.workspaceId)

    const action = options.close ? 'close' : options.reopen ? 'reopen' : undefined
    assertThreadTakesReply(threadId, thread.closed, action)

    let replyContent = await readContent(content, options)
    // A file-only reply is allowed: skip the editor prompt and the empty-content guard.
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

    const notifyValue = options.notify ?? 'EVERYONE_IN_THREAD'
    const notifyNone = notifyValue === 'NONE'
    const isSpecialRecipient = notifyValue === 'EVERYONE' || notifyValue === 'EVERYONE_IN_THREAD'

    let recipients: string | number[] | undefined
    let resolved: ResolvedNotify | undefined
    if (notifyNone) {
        recipients = []
    } else if (isSpecialRecipient) {
        recipients = notifyValue
    } else {
        const allIds = parseNotifyIdRefs(notifyValue)
        resolved = await resolveNotifyIds(allIds, thread.workspaceId)
        recipients = resolved.recipients
    }

    const actionLabel = action === 'close' ? 'close' : action === 'reopen' ? 'reopen' : undefined

    if (options.dryRun) {
        // Validate attachment paths so the preview fails on a bad path exactly
        // as a real run would (no upload happens in dry-run).
        if (hasFiles) {
            await validateAttachmentFiles(files)
        }
        const actionSuffix = actionLabel ? ` and ${actionLabel} it` : ''
        const preview =
            messageContent.length > 200 ? `${messageContent.slice(0, 200)}...` : messageContent
        printDryRun(`post comment to thread${actionSuffix}`, {
            Thread: `${thread.title} (${threadId})`,
            Notify: isSpecialRecipient || notifyNone ? notifyValue : undefined,
            'Notify users':
                !isSpecialRecipient && resolved && resolved.notified.users.length > 0
                    ? formatNotifyLabel(resolved.notified.users)
                    : undefined,
            'Notify groups':
                !isSpecialRecipient && resolved && resolved.notified.groups.length > 0
                    ? formatNotifyLabel(resolved.notified.groups)
                    : undefined,
            Attach: hasFiles ? files.join(', ') : undefined,
            'Mark read': options.markRead === false ? 'no' : 'yes',
            Content: preview || undefined,
        })
        return
    }

    const attachments = hasFiles ? await uploadAttachments(files, thread.workspaceId) : undefined
    const notificationFields = notifyNone
        ? { groups: [], directMentions: [], directGroupMentions: [] }
        : resolved?.groups
          ? { groups: resolved.groups }
          : {}

    // Type-checked against the SDK contract — notably `attachments`. Only `recipients`
    // needs the assertion below: it carries the EVERYONE / EVERYONE_IN_THREAD sentinels
    // the SDK type doesn't model.
    const createCommentArgs = {
        threadId,
        content: messageContent,
        ...notificationFields,
        ...(attachments ? { attachments } : {}),
    } satisfies Parameters<typeof client.comments.createComment>[0]

    const comment =
        action === 'close'
            ? await client.threads.closeThread({
                  id: threadId,
                  content: messageContent,
                  recipients,
                  ...notificationFields,
              } as Parameters<typeof client.threads.closeThread>[0])
            : action === 'reopen'
              ? await client.threads.reopenThread({
                    id: threadId,
                    content: messageContent,
                    recipients,
                    ...notificationFields,
                } as Parameters<typeof client.threads.reopenThread>[0])
              : await client.comments.createComment({
                    ...createCommentArgs,
                    recipients,
                } as Parameters<typeof client.comments.createComment>[0])

    // Comms leaves the poster's own unread marker where it was, so a reply to an unread thread
    // would otherwise stay unread. Marking through the reply, not the thread's latest comment,
    // keeps anything posted after it unread. The comment is already posted, so a failure warns
    // rather than fails the command, which a script would read as a reason to post again.
    if (options.markRead !== false) {
        try {
            if (typeof comment.objIndex !== 'number') {
                throw new Error('Comms returned the comment without its position in the thread')
            }
            await client.threads.markRead({ id: threadId, objIndex: comment.objIndex })
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error)
            console.error(
                `Warning: posted the comment but failed to mark the thread read (${detail}). Run \`tdc thread mark-read id:${threadId}\` to mark it read.`,
            )
        }
    }

    if (options.json) {
        const output = resolved ? { ...comment, notified: resolved.notified } : comment
        console.log(formatJson(output, 'comment', options.full))
        return
    }

    const suffix = actionLabel ? ` (thread ${actionLabel === 'close' ? 'closed' : 'reopened'})` : ''
    console.log(`Comment posted${suffix}: ${comment.url}`)
    if (attachments && attachments.length > 0) {
        const names = attachments.map((a) => a.fileName ?? 'file').join(', ')
        console.log(chalk.dim(`Attached: ${names}`))
    }
}

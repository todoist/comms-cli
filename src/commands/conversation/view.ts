import type { CommsApi, VisibleWorkspaceUser } from '@todoist/comms-sdk'
import chalk from 'chalk'
import { getCommsClient } from '../../lib/api.js'
import { formatRelativeDate } from '../../lib/dates.js'
import { CliError } from '../../lib/errors.js'
import { toDate } from '../../lib/options.js'
import {
    clearDeletedContent,
    colors,
    deletedBadge,
    filterEntityFields,
    pinnedBadge,
    renderEntryBody,
} from '../../lib/output.js'
import { resolveConversationId } from '../../lib/refs.js'
import { buildConversationTitle, type ConversationViewOptions } from './helpers.js'

/** By-ID batch — avoids a workspace-wide fetch for a single conversation. */
async function fetchUserNamesByIds(
    client: CommsApi,
    workspaceId: number,
    userIds: readonly number[],
): Promise<Map<number, string>> {
    const users = await client.workspaceUsers
        .getUsersByIds({ workspaceId, userIds: [...userIds] })
        .catch((): Record<number, VisibleWorkspaceUser | null> => ({}))
    const names = new Map<number, string>()
    for (const [id, user] of Object.entries(users)) {
        if (user) names.set(Number(id), user.fullName)
    }
    return names
}

export async function viewConversation(
    ref: string,
    options: ConversationViewOptions,
): Promise<void> {
    if (options.pinned && (options.since || options.until || options.limit)) {
        throw new CliError(
            'CONFLICTING_OPTIONS',
            '--pinned lists every pinned message, so it cannot be used with --since, --until or --limit',
        )
    }
    const conversationId = resolveConversationId(ref)
    const client = await getCommsClient()
    const limit = options.limit ? parseInt(options.limit, 10) : 50

    const [conversation, messages] = await Promise.all([
        client.conversations.getConversation(conversationId),
        options.pinned
            ? client.conversationMessages.getPinnedMessages(conversationId)
            : client.conversationMessages.getMessages({
                  conversationId,
                  newerThan: toDate(options.since),
                  olderThan: toDate(options.until),
                  limit,
              }),
    ])

    const userMap = await fetchUserNamesByIds(client, conversation.workspaceId, [
        ...conversation.userIds,
        ...messages.map((m) => m.creator),
    ])

    const conversationOutput = {
        ...conversation,
        participantNames: conversation.userIds.map((id) => userMap.get(id)),
    }
    const messageOutput = messages.map((m) => ({
        ...clearDeletedContent(m),
        creatorName: userMap.get(m.creator),
    }))

    if (options.json) {
        const output = {
            conversation: filterEntityFields(conversationOutput, 'conversation', options.full),
            messages: filterEntityFields(messageOutput, 'message', options.full),
        }
        console.log(JSON.stringify(output, null, 2))
        return
    }

    if (options.ndjson) {
        console.log(
            JSON.stringify({
                type: 'conversation',
                ...filterEntityFields(conversationOutput, 'conversation', options.full),
            }),
        )
        const formattedMessages = filterEntityFields(messageOutput, 'message', options.full)
        for (const message of formattedMessages) {
            console.log(JSON.stringify({ type: 'message', ...message }))
        }
        return
    }

    const title = buildConversationTitle(conversation, userMap)

    console.log(chalk.bold(title))
    console.log(colors.timestamp(`id:${conversation.id}`))
    console.log('')

    if (messages.length === 0) {
        console.log(options.pinned ? 'No pinned messages.' : 'No messages.')
        return
    }

    for (const message of messages) {
        const author = colors.author(userMap.get(message.creator) || `user:${message.creator}`)
        const time = colors.timestamp(formatRelativeDate(message.posted))
        console.log(
            `${author}  ${time}${pinnedBadge(message.pinnedDate)}${deletedBadge(message.deleted)}  ${colors.timestamp(`id:${message.id}`)}`,
        )
        console.log(await renderEntryBody(message, 'message', options.raw ?? false))
        console.log('')
    }
}

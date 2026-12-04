import type { Thread } from '@todoist/comms-sdk'
import chalk from 'chalk'
import { getWorkspaceGroups, getWorkspaceUsers } from '../../lib/api.js'
import { formatRelativeDate } from '../../lib/dates.js'
import { isAccessible } from '../../lib/global-args.js'
import { renderMarkdown } from '../../lib/markdown.js'
import { colors, DELETED_COMMENT_TEXT, deletedBadge, pinnedBadge } from '../../lib/output.js'
import { assertChannelIsPublic } from '../../lib/public-channels.js'
import type { ReadStateEntity } from '../../lib/read-state.js'
import { partitionNotifyIds, resolveThreadId } from '../../lib/refs.js'
import { fetchUnreadThreads } from '../../lib/threads.js'

export function printSeparator(label: string): void {
    const totalWidth = 60
    const labelWithPadding = ` ${label} `
    const remainingWidth = totalWidth - labelWithPadding.length
    const leftWidth = Math.floor(remainingWidth / 2)
    const rightWidth = remainingWidth - leftWidth
    const dashChar = isAccessible() ? '-' : '─'
    const line = chalk.dim(
        dashChar.repeat(leftWidth) + labelWithPadding + dashChar.repeat(rightWidth),
    )
    console.log('')
    console.log(line)
    console.log('')
}

export interface CommentLike {
    id: string
    creator: number
    posted: Date
    content: string
    pinnedDate?: Date | null
    deleted?: boolean | null
}

export async function printComment(
    comment: CommentLike,
    userMap: Map<number, string>,
    raw: boolean,
): Promise<void> {
    const author = colors.author(userMap.get(comment.creator) || `user:${comment.creator}`)
    const time = colors.timestamp(formatRelativeDate(comment.posted))
    console.log(
        `${author}  ${time}${pinnedBadge(comment.pinnedDate)}${deletedBadge(comment.deleted)}  ${colors.timestamp(`id:${comment.id}`)}`,
    )
    if (comment.deleted) {
        console.log(chalk.dim(DELETED_COMMENT_TEXT))
    } else {
        console.log(raw ? comment.content : await renderMarkdown(comment.content))
    }
    console.log('')
}

export type NamedEntity = { id: number | string; name: string }

export interface NotifiedInfo {
    users: NamedEntity[]
    groups: NamedEntity[]
}

export interface ResolvedNotify {
    recipients: number[] | undefined
    groups: string[] | undefined
    notified: NotifiedInfo
}

export async function resolveNotifyIds(
    ids: string[],
    workspaceId: number,
): Promise<ResolvedNotify> {
    const workspaceGroups = await getWorkspaceGroups(workspaceId)
    const groupIdSet = new Set(workspaceGroups.map((g) => g.id))
    const partitioned = partitionNotifyIds(ids, groupIdSet)
    const recipients = partitioned.userIds.length > 0 ? partitioned.userIds : undefined
    const groups = partitioned.groupIds.length > 0 ? partitioned.groupIds : undefined
    const workspaceUserList = await getWorkspaceUsers(workspaceId)
    const userMap = new Map(workspaceUserList.map((u) => [u.id, u.fullName]))
    const groupMap = new Map(workspaceGroups.map((g) => [g.id, g.name]))
    const notified: NotifiedInfo = {
        users: (recipients ?? []).map((id) => ({ id, name: userMap.get(id) ?? `user:${id}` })),
        groups: (groups ?? []).map((id) => ({ id, name: groupMap.get(id) ?? `group:${id}` })),
    }
    return { recipients, groups, notified }
}

export function formatNotifyLabel(items: NamedEntity[]): string {
    return items.map((i) => `${i.name} (${i.id})`).join(', ')
}

/** Threads for the shared `mark-read` / `mark-unread` runner in `src/lib/read-state.ts`. */
export const THREAD_READ_STATE: ReadStateEntity<Thread> = {
    noun: 'thread',
    command: 'thread',
    resolveId: resolveThreadId,
    load: async (client, threadId) => {
        const thread = await client.threads.getThread(threadId)
        await assertChannelIsPublic(thread.channelId, thread.workspaceId)
        return thread
    },
    workspaceId: (thread) => thread.workspaceId,
    loadUnread: async (client, workspaceId) => {
        const unread = await fetchUnreadThreads(client, workspaceId)
        return new Map([...unread].map(([threadId, { objIndex }]) => [threadId, objIndex]))
    },
    label: threadLabel,
}

export function threadLabel(thread: Pick<Thread, 'id' | 'title'>): string {
    return `${thread.title} (${thread.id})`
}

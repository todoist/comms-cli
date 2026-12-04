import { formatJson as formatJsonCore, formatNdjson as formatNdjsonCore } from '@todoist/cli-core'
import chalk from 'chalk'
import type { BaseCliError } from './errors.js'
import { renderMarkdown } from './markdown.js'

type AnyCliError = BaseCliError<string>

export const colors = {
    author: chalk.cyan,
    timestamp: chalk.dim,
    channel: chalk.blue,
    unread: chalk.bold,
    url: chalk.dim,
    error: chalk.red,
}

/**
 * Marks a closed thread after its title in human output. Plain text, so it reads the
 * same with --accessible.
 */
export function closedThreadBadge(closed: boolean | null | undefined): string {
    return closed ? chalk.dim(' (closed)') : ''
}

export function pinnedBadge(pinnedDate: Date | null | undefined): string {
    return pinnedDate ? chalk.dim(' (pinned)') : ''
}

// The API keeps a deleted comment or message in place, with "-" as its content and
// `deleted: true`. These helpers keep that placeholder out of every output.
type DeletableEntry = { content: string; deleted?: boolean | null }

/** Marks a deleted comment or message after its header in human output. */
export function deletedBadge(deleted: boolean | null | undefined): string {
    return deleted ? chalk.dim(' (deleted)') : ''
}

/** The body of a comment or message in human output: a note in place of a deleted one's "-". */
export async function renderEntryBody(
    entry: DeletableEntry,
    kind: 'comment' | 'message',
    raw: boolean,
): Promise<string> {
    if (entry.deleted) return chalk.dim(`This ${kind} was deleted.`)
    return raw ? entry.content : renderMarkdown(entry.content)
}

/** Nulls a deleted entry's "-" content for JSON output; null says there is no content left. */
export function clearDeletedContent<T extends DeletableEntry>(
    entry: T,
): Omit<T, 'content'> & { content: string | null } {
    return entry.deleted ? { ...entry, content: null } : entry
}

const THREAD_ESSENTIAL_FIELDS = [
    'id',
    'title',
    'channelId',
    'workspaceId',
    'creator',
    'posted',
    'lastUpdated',
    'commentCount',
    'isArchived',
    'closed',
    'isUnread',
    'hasUnreadMention',
    'url',
    'reactions',
] as const

const COMMENT_ESSENTIAL_FIELDS = [
    'id',
    'content',
    'creator',
    'threadId',
    'posted',
    'reactions',
    'pinnedDate',
    'pinnedBy',
    'deleted',
    'deletedBy',
] as const

const CONVERSATION_ESSENTIAL_FIELDS = [
    'id',
    'workspaceId',
    'userIds',
    'title',
    'messageCount',
    'lastActive',
    'archived',
] as const

const MESSAGE_ESSENTIAL_FIELDS = [
    'id',
    'content',
    'creator',
    'conversationId',
    'posted',
    'reactions',
    'pinnedDate',
    'pinnedBy',
    'deleted',
] as const

const WORKSPACE_ESSENTIAL_FIELDS = ['id', 'name', 'creator', 'plan'] as const

const USER_ESSENTIAL_FIELDS = [
    'id',
    'fullName',
    'email',
    'timezone',
    'userType',
    'removed',
    'status',
] as const

const CHANNEL_ESSENTIAL_FIELDS = [
    'id',
    'name',
    'description',
    'workspaceId',
    'public',
    'archived',
    'url',
] as const

const GROUP_ESSENTIAL_FIELDS = ['id', 'name', 'workspaceId', 'userIds'] as const

export type EntityType =
    | 'thread'
    | 'comment'
    | 'conversation'
    | 'message'
    | 'workspace'
    | 'user'
    | 'channel'
    | 'group'

function getEssentialFields(type: EntityType): readonly string[] {
    switch (type) {
        case 'thread':
            return THREAD_ESSENTIAL_FIELDS
        case 'comment':
            return COMMENT_ESSENTIAL_FIELDS
        case 'conversation':
            return CONVERSATION_ESSENTIAL_FIELDS
        case 'message':
            return MESSAGE_ESSENTIAL_FIELDS
        case 'workspace':
            return WORKSPACE_ESSENTIAL_FIELDS
        case 'user':
            return USER_ESSENTIAL_FIELDS
        case 'channel':
            return CHANNEL_ESSENTIAL_FIELDS
        case 'group':
            return GROUP_ESSENTIAL_FIELDS
    }
}

// Credentials the API attaches to the session user (session-type bearers only).
// Dropped for the top-level `user` entity on both the curated and --full paths.
// Shallow: a user nested inside another object is not redacted.
const SECRET_FIELDS: Partial<Record<EntityType, readonly string[]>> = {
    user: ['token', 'cometChannel'],
}

function omitSecrets<T extends object>(item: T, secrets: readonly string[]): T | Partial<T> {
    if (!secrets.some((field) => field in item)) return item
    const copy = { ...item } as Record<string, unknown>
    for (const field of secrets) delete copy[field]
    return copy as Partial<T>
}

function pickFields<T extends object>(item: T, fields: readonly string[]): Partial<T> {
    const result: Partial<T> = {}
    for (const field of fields) {
        if (field in item) {
            ;(result as Record<string, unknown>)[field] = (item as Record<string, unknown>)[field]
        }
    }
    return result
}

export function filterEntityFields<T extends object>(
    data: T,
    type: EntityType,
    full?: boolean,
): T | Partial<T>
export function filterEntityFields<T extends object>(
    data: T[],
    type: EntityType,
    full?: boolean,
): Array<T | Partial<T>>
export function filterEntityFields<T extends object>(
    data: T | T[],
    type: EntityType,
    full = false,
): T | Partial<T> | Array<T | Partial<T>> {
    if (full) {
        const secrets = SECRET_FIELDS[type]
        if (!secrets) return data
        return Array.isArray(data)
            ? data.map((item) => omitSecrets(item, secrets))
            : omitSecrets(data, secrets)
    }

    const fields = getEssentialFields(type)
    if (Array.isArray(data)) {
        return data.map((item) => pickFields(item, fields))
    }

    return pickFields(data, fields)
}

export function formatJson<T extends object>(
    data: T | T[],
    type?: EntityType,
    full = false,
): string {
    if (!type) return formatJsonCore(data)
    return formatJsonCore(filterEntityFields(data, type, full))
}

export function formatNdjson<T extends object>(
    items: T[],
    type?: EntityType,
    full = false,
): string {
    if (!type) return formatNdjsonCore(items)
    return formatNdjsonCore(filterEntityFields(items, type, full))
}

export interface PaginatedOutput<T> {
    results: T[]
    nextCursor: string | null
}

export function formatPaginatedJson<T extends object>(
    data: PaginatedOutput<T>,
    type?: EntityType,
    full = false,
): string {
    const results = type ? filterEntityFields(data.results, type, full) : data.results
    return formatJson({ results, nextCursor: data.nextCursor })
}

export function formatPaginatedNdjson<T extends object>(
    data: PaginatedOutput<T>,
    type?: EntityType,
    full = false,
): string {
    if (!data.nextCursor) return formatNdjson(data.results, type, full)
    // Build the trailer with a string concat (not an array spread) so a
    // 10k-row page doesn't pay an O(n) copy just to add one meta line.
    const body = formatNdjson(data.results, type, full)
    const trailer = JSON.stringify({ _meta: true, nextCursor: data.nextCursor })
    return body ? `${body}\n${trailer}` : trailer
}

export function formatError(error: AnyCliError): string
export function formatError(message: string): string
export function formatError(messageOrError: string | AnyCliError): string {
    if (typeof messageOrError === 'string') {
        return colors.error(messageOrError)
    }
    const color = messageOrError.type === 'info' ? chalk.yellow : chalk.red
    const lines =
        messageOrError.type === 'info'
            ? [messageOrError.message]
            : [`Error: ${messageOrError.code}`, messageOrError.message]
    if (messageOrError.hints && messageOrError.hints.length > 0) {
        lines.push('')
        for (const hint of messageOrError.hints) {
            lines.push(`  - ${hint}`)
        }
    }
    return color(lines.join('\n'))
}

export function formatErrorJson(error: AnyCliError): string
export function formatErrorJson(code: string, message: string, hints?: string[]): string
export function formatErrorJson(
    codeOrError: string | AnyCliError,
    message?: string,
    hints?: string[],
): string {
    if (typeof codeOrError === 'string') {
        return JSON.stringify({ error: { code: codeOrError, message, hints } })
    }
    return JSON.stringify({
        error: { code: codeOrError.code, message: codeOrError.message, hints: codeOrError.hints },
    })
}

export function printError(message: string): void {
    console.error(formatError(message))
}

export function printJson<T extends object>(data: T | T[], type?: EntityType, full = false): void {
    console.log(formatJson(data, type, full))
}

export function printNdjson<T extends object>(items: T[], type?: EntityType, full = false): void {
    console.log(formatNdjson(items, type, full))
}

export function pluralize(count: number, singular: string): string {
    return count === 1 ? singular : `${singular}s`
}

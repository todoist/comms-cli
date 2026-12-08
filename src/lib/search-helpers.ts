import { getFullCommsURL, type SearchResult } from '@todoist/comms-sdk'
import { Command, Option } from 'commander'
import { getCurrentWorkspaceId } from './api.js'
import { withCaseInsensitiveChoices } from './completion.js'
import { formatRelativeDate, parseLocalDate } from './dates.js'
import { CliError } from './errors.js'
import { includePrivateChannels } from './global-args.js'
import type { PaginatedViewOptions } from './options.js'
import { closedThreadBadge, colors, formatJson } from './output.js'
import { getPublicChannelIds } from './public-channels.js'
import {
    resolveChannelId,
    resolveConversationId,
    resolveUserRefs,
    resolveWorkspaceRef,
} from './refs.js'
import {
    extendedSearch,
    type ExtendedSearchParams,
    type ExtendedSearchResponse,
    type SearchType,
} from './search-api.js'

function resolveStringRefs(
    refs: string | undefined,
    entityType: string,
    resolver: (ref: string) => string,
): string[] | undefined {
    if (!refs) return undefined
    return refs.split(',').map((raw) => {
        const ref = raw.trim()
        if (!ref) {
            throw new CliError(
                'INVALID_REF',
                `Invalid ${entityType} reference list: found empty value`,
            )
        }
        return resolver(ref)
    })
}

export type SharedSearchOptions = PaginatedViewOptions & {
    workspace?: string
    channel?: string
    author?: string
    to?: string
    type?: SearchType
    conversation?: string
    cursor?: string
    all?: boolean
}

type SearchRequestOptions = SharedSearchOptions & {
    query?: string
    title?: string
    mentionSelf?: boolean
}

interface SearchRunResult {
    workspaceId: number
    response: ExtendedSearchResponse
}

type SharedSearchOptionConfig = {
    addUniqueFilters?: (command: Command) => void
    limitDescription?: string
    typeChoices?: SearchType[]
    typeDescription?: string
}

export function addSharedSearchOptions<T extends Command>(
    command: T,
    config: SharedSearchOptionConfig = {},
): T {
    const limitDescription = config.limitDescription ?? 'Max results (default: 50)'
    const typeChoices = config.typeChoices ?? ['threads', 'messages', 'all']
    const typeDescription = config.typeDescription ?? 'Filter: threads, messages, or all'

    command
        .option('--workspace <ref>', 'Workspace ID or name')
        .option('--channel <channel-refs>', 'Filter by channels (comma-separated refs)')
        .option('--author <user-ref>', 'Filter by author')
        .option('--to <user-ref>', 'Messages sent to user')
        .addOption(
            withCaseInsensitiveChoices(new Option('--type <type>', typeDescription), typeChoices),
        )

    config.addUniqueFilters?.(command)

    return command
        .option('--conversation <refs>', 'Limit to conversations (comma-separated refs)')
        .option('--since <date>', 'Content posted since date (YYYY-MM-DD is a UTC day)')
        .option('--until <date>', 'Content posted until date, inclusive (YYYY-MM-DD is a UTC day)')
        .option('--limit <n>', limitDescription)
        .option('--cursor <cursor>', 'Pagination cursor')
        .option('--all', 'Fetch all pages of results')
        .option('--json', 'Output as JSON')
        .option('--ndjson', 'Output as newline-delimited JSON')
        .option('--full', 'Include all fields in JSON output')
}

async function resolveWorkspaceId(
    workspaceRef: string | undefined,
    workspaceOption: string | undefined,
): Promise<number> {
    if (workspaceRef && workspaceOption) {
        throw new CliError(
            'CONFLICTING_OPTIONS',
            'Cannot specify workspace both as argument and --workspace flag',
        )
    }

    const ref = workspaceRef || workspaceOption
    if (!ref) {
        return getCurrentWorkspaceId()
    }

    const workspace = await resolveWorkspaceRef(ref)
    return workspace.id
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const SECONDS_PER_DAY = 86_400

/**
 * Unix seconds for a --since or --until value. A bare date is that whole UTC day, so --until
 * includes it; a date and time is read the way `parseLocalDate` reads it.
 */
function searchTimestamp(flag: '--since' | '--until', value: string): number {
    const trimmed = value.trim()
    const date = parseLocalDate(trimmed)
    if (!date) {
        throw new CliError('INVALID_DATE', `Invalid ${flag} date "${value}".`, [
            'Use YYYY-MM-DD for a UTC day, or an ISO date and time such as 2026-04-01T09:00:00Z.',
        ])
    }
    if (!DATE_ONLY.test(trimmed)) return Math.floor(date.getTime() / 1000)
    const dayStart = Date.parse(`${trimmed}T00:00:00Z`) / 1000
    return flag === '--until' ? dayStart + SECONDS_PER_DAY - 1 : dayStart
}

/** Comms search filters by one user per field; a second one would be silently dropped. */
function checkSingleUser(flag: '--author' | '--to', refs: string | undefined): void {
    const count = refs?.split(',').length ?? 0
    if (count > 1) {
        throw new CliError('INVALID_REF', `Comms search takes one ${flag} user, got ${count}.`, [
            `Pass a single user to ${flag}.`,
        ])
    }
}

type SearchTimestamps = Pick<ExtendedSearchParams, 'afterTs' | 'beforeTs'>

/** Checks the filters that need no lookup, so a typo fails before any request. */
function checkSearchFilters(options: SearchRequestOptions): SearchTimestamps {
    checkSingleUser('--author', options.author)
    checkSingleUser('--to', options.to)
    return {
        afterTs:
            options.since === undefined ? undefined : searchTimestamp('--since', options.since),
        beforeTs:
            options.until === undefined ? undefined : searchTimestamp('--until', options.until),
    }
}

async function resolveSearchUser(
    ref: string | undefined,
    workspaceId: number,
): Promise<number | undefined> {
    return ref === undefined ? undefined : (await resolveUserRefs(ref, workspaceId))[0]
}

async function buildSearchParams(
    workspaceId: number,
    options: SearchRequestOptions,
    timestamps: SearchTimestamps,
): Promise<ExtendedSearchParams> {
    const limit = options.limit ? parseInt(options.limit, 10) : 50

    const channelIds = resolveStringRefs(options.channel, 'channel', resolveChannelId)
    const authorId = await resolveSearchUser(options.author, workspaceId)
    const toUserId = await resolveSearchUser(options.to, workspaceId)
    const conversationIds = resolveStringRefs(
        options.conversation,
        'conversation',
        resolveConversationId,
    )

    return {
        workspaceId,
        query: options.query,
        title: options.title,
        type: options.type,
        channelIds,
        conversationIds,
        authorId,
        toUserId,
        mentionSelf: options.mentionSelf,
        ...timestamps,
        limit,
        cursor: options.cursor,
    }
}

async function fetchSearchPages(
    params: ExtendedSearchParams,
    all = false,
): Promise<ExtendedSearchResponse> {
    if (!all) {
        return extendedSearch(params)
    }

    const items: SearchResult[] = []
    let cursor = params.cursor
    let hasMore = false
    let isPlanRestricted = false

    do {
        const response = await extendedSearch({ ...params, cursor })
        items.push(...response.items)
        cursor = response.nextCursorMark
        hasMore = response.hasMore
        isPlanRestricted = isPlanRestricted || response.isPlanRestricted
    } while (hasMore && cursor)

    return {
        items,
        hasMore: false,
        isPlanRestricted,
    }
}

async function filterVisibleSearchResults(
    workspaceId: number,
    response: ExtendedSearchResponse,
): Promise<ExtendedSearchResponse> {
    if (includePrivateChannels() || !response.items.some((item) => item.channelId)) {
        return response
    }

    const publicIds = await getPublicChannelIds(workspaceId)
    return {
        ...response,
        items: response.items.filter((item) => !item.channelId || publicIds.has(item.channelId)),
    }
}

export async function runSearch(
    workspaceRef: string | undefined,
    options: SearchRequestOptions,
): Promise<SearchRunResult> {
    const timestamps = checkSearchFilters(options)
    const workspaceId = await resolveWorkspaceId(workspaceRef, options.workspace)
    const params = await buildSearchParams(workspaceId, options, timestamps)
    const response = await fetchSearchPages(params, options.all)
    return {
        workspaceId,
        response: await filterVisibleSearchResults(workspaceId, response),
    }
}

function buildSearchResultUrl(
    workspaceId: number,
    result: {
        type: string
        threadId?: string | null
        channelId?: string | null
        conversationId?: string | null
        commentId?: string | null
        messageId?: string | null
    },
): string {
    if (result.type === 'thread' && result.threadId && result.channelId) {
        return getFullCommsURL({
            workspaceId,
            channelId: result.channelId,
            threadId: result.threadId,
            commentId: result.commentId ?? undefined,
        })
    }
    if (result.type === 'conversation' && result.conversationId) {
        return getFullCommsURL({
            workspaceId,
            conversationId: result.conversationId,
            messageId: result.messageId ?? undefined,
        })
    }
    return getFullCommsURL({ workspaceId })
}

type SearchOutputOptions = Pick<SharedSearchOptions, 'all' | 'json' | 'ndjson' | 'full'>

export function printSearchResults(
    workspaceId: number,
    response: ExtendedSearchResponse,
    options: SearchOutputOptions,
): void {
    const resultsWithUrls = response.items.map((result) => ({
        ...result,
        url: buildSearchResultUrl(workspaceId, result),
    }))

    if (options.json) {
        console.log(
            formatJson(
                {
                    results: resultsWithUrls,
                    nextCursor: response.nextCursorMark || null,
                },
                undefined,
                options.full,
            ),
        )
        return
    }

    if (options.ndjson) {
        for (const result of resultsWithUrls) {
            console.log(JSON.stringify(result))
        }
        if (resultsWithUrls.length === 0 || response.nextCursorMark) {
            console.log(
                JSON.stringify({ _meta: true, nextCursor: response.nextCursorMark || null }),
            )
        }
        return
    }

    if (resultsWithUrls.length === 0) {
        if (!options.all && response.hasMore && response.nextCursorMark) {
            console.log('No public results on this page.')
            console.log(
                colors.timestamp(`More results available. Use --cursor ${response.nextCursorMark}`),
            )
        } else {
            console.log('No results found.')
        }
        return
    }

    for (const result of resultsWithUrls) {
        const type = colors.channel(`[${result.type}]`)
        const title = result.title || result.snippet.slice(0, 50)
        const time = colors.timestamp(formatRelativeDate(result.snippetLastUpdated))

        const closed = result.type === 'thread' ? closedThreadBadge(result.closed) : ''
        console.log(`${type} ${title}${closed}`)
        console.log(`  ${colors.timestamp(result.snippet.slice(0, 100))}`)
        console.log(`  ${time}  ${colors.url(result.url)}`)
        console.log('')
    }

    if (!options.all && response.hasMore) {
        console.log(
            colors.timestamp(`More results available. Use --cursor ${response.nextCursorMark}`),
        )
    }
}

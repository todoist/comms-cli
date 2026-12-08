import { DEFAULT_API_VERSION, type SearchResult } from '@todoist/comms-sdk'
import { getApiTokenSnapshot } from './auth.js'
import { CliError } from './errors.js'
import { usageTracking } from './usage-tracking.js'

function getBaseUrl(authResource?: string): string {
    const override = process.env.COMMS_BASE_URL
    if (override) {
        const trimmed = override.endsWith('/') ? override.slice(0, -1) : override
        return `${trimmed}/api/${DEFAULT_API_VERSION}`
    }
    if (authResource && authResource !== 'https://comms.todoist.com') {
        const trimmed = authResource.endsWith('/') ? authResource.slice(0, -1) : authResource
        return `${trimmed}/api/${DEFAULT_API_VERSION}`
    }
    return `https://api.comms.todoist.com/api/${DEFAULT_API_VERSION}`
}

export type SearchType = 'threads' | 'messages' | 'conversations' | 'all'

export interface ExtendedSearchParams {
    workspaceId: number
    query?: string
    title?: string
    type?: SearchType
    channelIds?: string[]
    conversationIds?: string[]
    authorId?: number
    toUserId?: number
    mentionSelf?: boolean
    /** Unix seconds; the API includes both ends. */
    afterTs?: number
    beforeTs?: number
    limit?: number
    cursor?: string
}

export interface ExtendedSearchResponse {
    items: SearchResult[]
    nextCursorMark?: string
    hasMore: boolean
    isPlanRestricted: boolean
}

function toCamelCase(str: string): string {
    return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
}

function camelCaseKeys<T>(obj: T): unknown {
    if (Array.isArray(obj)) {
        return obj.map((item) => camelCaseKeys(item))
    }
    if (obj !== null && typeof obj === 'object') {
        const result: Record<string, unknown> = {}
        for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
            const camelKey = toCamelCase(key)
            result[camelKey] = camelCaseKeys(value)
        }
        return result
    }
    return obj
}

function transformSearchResult(item: Record<string, unknown>): SearchResult {
    const result = camelCaseKeys(item) as Record<string, unknown>
    if (typeof result.snippetLastUpdatedTs === 'number') {
        result.snippetLastUpdated = new Date(result.snippetLastUpdatedTs * 1000)
        delete result.snippetLastUpdatedTs
    }
    return result as unknown as SearchResult
}

export async function extendedSearch(
    params: ExtendedSearchParams,
): Promise<ExtendedSearchResponse> {
    const { token, account } = await getApiTokenSnapshot()

    const apiParams: Record<string, string | number | boolean> = {
        workspace_id: params.workspaceId,
    }

    if (params.query) apiParams.query = params.query
    if (params.title) {
        apiParams.title = params.title
        if (!params.query) apiParams.query = params.title
    }
    if (params.type) apiParams.type = params.type
    if (params.channelIds) apiParams.channel_ids = JSON.stringify(params.channelIds)
    if (params.conversationIds) apiParams.conversation_ids = JSON.stringify(params.conversationIds)
    if (params.authorId !== undefined) apiParams.from_user_id = params.authorId
    if (params.toUserId !== undefined) apiParams.to_user_id = params.toUserId
    if (params.mentionSelf) apiParams.mention_self = params.mentionSelf
    if (params.afterTs !== undefined) apiParams.after_ts = params.afterTs
    if (params.beforeTs !== undefined) apiParams.before_ts = params.beforeTs
    if (params.limit) apiParams.limit = params.limit
    if (params.cursor) apiParams.cursor_mark = params.cursor

    const searchParams = new URLSearchParams()
    for (const [key, value] of Object.entries(apiParams)) {
        searchParams.append(key, String(value))
    }

    const url = `${getBaseUrl(account.authResource)}/search?${searchParams.toString()}`

    const response = await fetch(url, {
        method: 'GET',
        headers: usageTracking.mergeHeaders({
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        }),
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new CliError('API_ERROR', `Search API error (${response.status}): ${errorText}`)
    }

    const data = await response.json()
    const items = (data.items || []).map((item: Record<string, unknown>) =>
        transformSearchResult(item),
    )
    return {
        items,
        nextCursorMark: data.next_cursor_mark,
        hasMore: data.has_more ?? false,
        isPlanRestricted: data.is_plan_restricted ?? false,
    }
}

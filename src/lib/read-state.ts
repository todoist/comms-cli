import { requireConfirmation } from '@todoist/cli-core'
import type { CommsApi } from '@todoist/comms-sdk'
import { getCommsClient } from './api.js'
import { CliError } from './errors.js'
import { readStdinLines } from './input.js'
import type { MutationOptions, StdinOptions } from './options.js'
import { formatJson, pluralize } from './output.js'

// Shared by the `mark-read` and `mark-unread` commands: the bulk-ref loop, the
// per-workspace unread lookup, confirmation, and output. Each entity says how to
// load one item and its workspace's unread list; each verb supplies a per-item plan.

export type ReadStateTextStatus = 'changed' | 'preview' | 'unchanged'

/** What the runner needs to know about one kind of item, such as a thread. */
export type ReadStateEntity<Item> = {
    /** Lower-case singular noun for messages, e.g. `'thread'`. */
    noun: string
    /** The command group, e.g. `'thread'` for `tdc thread mark-read`. */
    command: string
    resolveId(ref: string): string
    /** Loads the item, refusing one the CLI may not act on. */
    load(client: CommsApi, id: string): Promise<Item>
    workspaceId(item: Item): number
    /** The workspace's unread items, each id mapped to its unread `objIndex`. */
    loadUnread(client: CommsApi, workspaceId: number): Promise<Map<string, number>>
    label(item: Item): string
}

export type ReadState<Item> = {
    item: Item
    /**
     * Object index of the last comment or message the user has read, or `null`
     * when the item is fully read (absent from the workspace's unread list).
     * `-1` means nothing has been read.
     */
    lastReadObjIndex: number | null
}

export type ReadStatePlan<Item, Status> = {
    /** Appended to messages, e.g. `' from comment X'`; empty for the whole item. */
    scope: string
    isUnchanged(state: ReadState<Item>): boolean
    /** JSON row; `outcome` is `'unchanged'` when nothing needs to move. */
    status(state: ReadState<Item>, outcome: 'planned' | 'unchanged'): Status
    /** Performs the mutation and returns the item's new `lastReadObjIndex`. */
    apply(client: CommsApi, state: ReadState<Item>): Promise<number | null>
}

export type ReadStateMutation<Item, Status> = {
    verb: 'read' | 'unread'
    /** Runs on the full ref list (positional plus `--stdin`) before anything is loaded. */
    validateRefs?(rawRefs: string[]): void
    /**
     * Builds the per-item plan. Runs before the unread lookup so an invalid
     * option (a bad `--from` ref) fails without a workspace-wide request.
     */
    plan(client: CommsApi, id: string): Promise<ReadStatePlan<Item, Status>>
}

export async function runReadStateMutation<
    Item extends { id: string },
    Status extends { id: string },
>(
    entity: ReadStateEntity<Item>,
    refs: string[],
    options: MutationOptions & StdinOptions,
    mutation: ReadStateMutation<Item, Status>,
): Promise<void> {
    const rawRefs = await collectRefs(refs, options)
    if (rawRefs.length === 0) {
        throw new CliError(
            'INVALID_REF',
            `No ${entity.noun} references provided. Pass refs as arguments, or pipe them in with --stdin.`,
        )
    }
    mutation.validateRefs?.(rawRefs)

    // One item runs without --yes; a bulk run needs it. The dry-run and
    // preview output stays per item, so only the guard is shared.
    const needsConfirmation = rawRefs.length > 1 && !options.yes && !options.dryRun
    if (needsConfirmation) {
        requireConfirmation(options, { command: `tdc ${entity.command} mark-${mutation.verb}` })
    }

    const client = await getCommsClient()
    const unreadCache = new Map<number, Map<string, number>>()
    const jsonStatuses: Status[] = []
    const textStatuses: ReadStateTextStatus[] = []
    const Noun = capitalize(entity.noun)

    for (const rawRef of rawRefs) {
        const id = entity.resolveId(rawRef)
        const plan = await mutation.plan(client, id)
        const state = await loadReadState(entity, client, unreadCache, id)
        const label = entity.label(state.item)

        if (plan.isUnchanged(state)) {
            jsonStatuses.push(plan.status(state, 'unchanged'))
            textStatuses.push('unchanged')
            if (!options.json) {
                console.log(`${Noun} ${label} is already ${mutation.verb}${plan.scope}.`)
            }
            continue
        }

        if (needsConfirmation || options.dryRun) {
            jsonStatuses.push(plan.status(state, 'planned'))
            textStatuses.push('preview')
            if (!options.json) {
                const prefix = options.dryRun ? 'Dry run: would' : 'Would'
                console.log(`${prefix} mark ${mutation.verb} ${entity.noun} ${label}${plan.scope}.`)
            }
            continue
        }

        const lastReadObjIndex = await plan.apply(client, state)
        const unreadById = unreadCache.get(entity.workspaceId(state.item))
        if (lastReadObjIndex === null) {
            unreadById?.delete(id)
        } else {
            unreadById?.set(id, lastReadObjIndex)
        }

        jsonStatuses.push(plan.status(state, 'planned'))
        textStatuses.push('changed')
        if (!options.json) {
            console.log(`${Noun} ${label} marked ${mutation.verb}${plan.scope}.`)
        }
    }

    if (options.json) {
        console.log(
            formatJson(
                options.dryRun
                    ? jsonStatuses.map((status) => ({ ...status, dryRun: true }))
                    : jsonStatuses,
            ),
        )
        return
    }

    if (rawRefs.length > 1) {
        printReadStateSummary(entity.noun, textStatuses)
    }

    if (needsConfirmation) {
        console.log('Use --yes to confirm.')
    }
}

async function collectRefs(refs: string[], options: StdinOptions): Promise<string[]> {
    const inlineRefs = refs.map((ref) => ref.trim()).filter(Boolean)
    if (!options.stdin) return inlineRefs
    return [...inlineRefs, ...(await readStdinLines())]
}

/**
 * Loads an item and its unread position. `unreadCache` maps a workspace id to
 * its unread items (id -> last read `objIndex`) so bulk runs fetch the unread
 * list once per workspace.
 */
async function loadReadState<Item extends { id: string }>(
    entity: ReadStateEntity<Item>,
    client: CommsApi,
    unreadCache: Map<number, Map<string, number>>,
    id: string,
): Promise<ReadState<Item>> {
    const item = await entity.load(client, id)
    const workspaceId = entity.workspaceId(item)

    let unreadById = unreadCache.get(workspaceId)
    if (!unreadById) {
        unreadById = await entity.loadUnread(client, workspaceId)
        unreadCache.set(workspaceId, unreadById)
    }

    return { item, lastReadObjIndex: unreadById.get(item.id) ?? null }
}

function capitalize(word: string): string {
    return word.charAt(0).toUpperCase() + word.slice(1)
}

function printReadStateSummary(noun: string, statuses: ReadStateTextStatus[]): void {
    const summary = [
        summarizeStatus(noun, statuses, 'changed'),
        summarizeStatus(noun, statuses, 'unchanged'),
        summarizeStatus(noun, statuses, 'preview'),
    ].filter(Boolean)

    console.log('')
    console.log(`Summary: ${summary.join(', ')}`)
}

function summarizeStatus(
    noun: string,
    statuses: ReadStateTextStatus[],
    status: ReadStateTextStatus,
): string | null {
    const count = statuses.filter((value) => value === status).length
    if (count === 0) {
        return null
    }

    const label = status === 'preview' ? pluralize(count, 'preview') : pluralize(count, noun)
    return status === 'preview' ? `${count} ${label}` : `${count} ${status} ${label}`
}

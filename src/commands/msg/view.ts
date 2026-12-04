import { getCommsClient } from '../../lib/api.js'
import { formatRelativeDate } from '../../lib/dates.js'
import type { ViewOptions } from '../../lib/options.js'
import {
    clearDeletedContent,
    colors,
    deletedBadge,
    formatJson,
    formatNdjson,
    pinnedBadge,
    renderEntryBody,
} from '../../lib/output.js'
import { resolveMessageId } from '../../lib/refs.js'

export async function viewMessage(ref: string, options: ViewOptions): Promise<void> {
    const messageId = resolveMessageId(ref)
    const client = await getCommsClient()
    const message = await client.conversationMessages.getMessage(messageId)

    const userResponse = await client.workspaceUsers.getUserById({
        workspaceId: message.workspaceId,
        userId: message.creator,
    })
    const creatorName = userResponse.fullName

    if (options.json) {
        const output = { ...clearDeletedContent(message), creatorName }
        console.log(formatJson(output, options.full ? undefined : 'message', options.full))
        return
    }

    if (options.ndjson) {
        const output = { ...clearDeletedContent(message), creatorName }
        console.log(formatNdjson([output], options.full ? undefined : 'message', options.full))
        return
    }

    const author = colors.author(creatorName)
    const time = colors.timestamp(formatRelativeDate(message.posted))
    console.log(
        `${author}  ${time}${pinnedBadge(message.pinnedDate)}${deletedBadge(message.deleted)}  ${colors.timestamp(`id:${message.id}`)}`,
    )
    console.log(await renderEntryBody(message, 'message', options.raw ?? false))
    console.log('')
}

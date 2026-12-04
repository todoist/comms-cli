import chalk from 'chalk'
import { getCommsClient } from '../../lib/api.js'
import { formatRelativeDate } from '../../lib/dates.js'
import { renderMarkdown } from '../../lib/markdown.js'
import type { ViewOptions } from '../../lib/options.js'
import {
    clearDeletedContent,
    colors,
    DELETED_COMMENT_TEXT,
    deletedBadge,
    formatJson,
    formatNdjson,
    pinnedBadge,
} from '../../lib/output.js'
import { resolveCommentId } from '../../lib/refs.js'

export async function viewComment(ref: string, options: ViewOptions): Promise<void> {
    const commentId = resolveCommentId(ref)
    const client = await getCommsClient()
    const comment = await client.comments.getComment(commentId)

    const userResponse = await client.workspaceUsers.getUserById({
        workspaceId: comment.workspaceId,
        userId: comment.creator,
    })
    const creatorName = userResponse.fullName

    if (options.json) {
        const output = { ...clearDeletedContent(comment), creatorName }
        console.log(formatJson(output, options.full ? undefined : 'comment', options.full))
        return
    }

    if (options.ndjson) {
        const output = { ...clearDeletedContent(comment), creatorName }
        console.log(formatNdjson([output], options.full ? undefined : 'comment', options.full))
        return
    }

    const author = colors.author(creatorName)
    const time = colors.timestamp(formatRelativeDate(comment.posted))
    console.log(
        `${author}  ${time}${pinnedBadge(comment.pinnedDate)}${deletedBadge(comment.deleted)}  ${colors.timestamp(`id:${comment.id}`)}`,
    )
    if (comment.deleted) {
        console.log(chalk.dim(DELETED_COMMENT_TEXT))
    } else {
        console.log(options.raw ? comment.content : await renderMarkdown(comment.content))
    }
    console.log('')
}

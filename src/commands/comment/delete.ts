import { previewUnlessConfirmed, requireConfirmation } from '@todoist/cli-core'
import { getCommsClient } from '../../lib/api.js'
import { CliError } from '../../lib/errors.js'
import type { MutationOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { assertChannelIsPublic } from '../../lib/public-channels.js'
import { resolveCommentId } from '../../lib/refs.js'

const COMMAND = 'tdc comment delete'

export async function deleteComment(ref: string, options: MutationOptions): Promise<void> {
    const commentId = resolveCommentId(ref)
    requireConfirmation(options, { command: COMMAND })

    const client = await getCommsClient()
    const [comment, user] = await Promise.all([
        client.comments.getComment(commentId),
        client.users.getSessionUser(),
    ])

    await assertChannelIsPublic(comment.channelId, comment.workspaceId)

    if (comment.creator !== user.id) {
        throw new CliError('NOT_CREATOR', 'You can only delete comments that you created.')
    }

    const contentPreview =
        comment.content.length > 200 ? `${comment.content.slice(0, 200)}...` : comment.content
    if (
        previewUnlessConfirmed(options, {
            command: COMMAND,
            action: 'delete comment',
            summary: `Would delete comment ${commentId}`,
            details: { Comment: commentId, Thread: comment.threadId, Content: contentPreview },
        })
    ) {
        return
    }

    await client.comments.deleteComment(commentId)

    if (options.json) {
        console.log(formatJson({ id: commentId, deleted: true }))
        return
    }

    console.log(`Comment ${commentId} deleted.`)
}

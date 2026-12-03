import { previewUnlessConfirmed, requireConfirmation } from '@todoist/cli-core'
import { deleteGroup, getCurrentWorkspaceId } from '../../lib/api.js'
import type { MutationOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { resolveGroupRef } from '../../lib/refs.js'

type DeleteGroupOptions = MutationOptions & { yes?: boolean }

const COMMAND = 'tdc groups delete'

export async function deleteGroupCommand(ref: string, options: DeleteGroupOptions): Promise<void> {
    requireConfirmation(options, { command: COMMAND })

    const workspaceId = await getCurrentWorkspaceId()
    const group = await resolveGroupRef(ref, workspaceId)

    if (
        previewUnlessConfirmed(options, {
            command: COMMAND,
            action: 'delete group',
            summary: `Would delete: ${group.name} (id:${group.id}, ${group.userIds.length} members)`,
            details: {
                Group: `${group.name} (id:${group.id})`,
                Members: `${group.userIds.length}`,
            },
        })
    ) {
        return
    }

    await deleteGroup(group.id, workspaceId)

    if (options.json) {
        console.log(formatJson({ id: group.id, deleted: true }))
        return
    }

    console.log(`Group "${group.name}" (id:${group.id}) deleted.`)
}

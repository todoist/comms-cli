import { previewUnlessConfirmed, requireConfirmation } from '@todoist/cli-core'
import { getCommsClient } from '../../lib/api.js'
import { CliError } from '../../lib/errors.js'
import type { MutationOptions } from '../../lib/options.js'
import { formatJson } from '../../lib/output.js'
import { ensureWriteAllowed } from '../../lib/permissions.js'
import { resolveChannelByRef } from './helpers.js'

type DeleteChannelOptions = MutationOptions & { yes?: boolean; workspace?: string }

const COMMAND = 'tdc channel delete'

export async function deleteChannel(ref: string, options: DeleteChannelOptions): Promise<void> {
    requireConfirmation(options, { command: COMMAND })

    const channel = await resolveChannelByRef(ref, options.workspace)

    // Comms only deletes an archived channel, and refuses an active one with a 403.
    if (!channel.archived) {
        // Archiving needs write access as well, so a read-only login is told that first.
        await ensureWriteAllowed()
        throw new CliError(
            'CHANNEL_NOT_ARCHIVED',
            `Channel "${channel.name}" (id:${channel.id}) is active, and only an archived channel can be deleted.`,
            [`Archive it first with \`tdc channel archive id:${channel.id}\`, then delete it`],
        )
    }

    if (
        previewUnlessConfirmed(options, {
            command: COMMAND,
            action: 'delete channel',
            summary: `Would delete: ${channel.name} (id:${channel.id})`,
            details: {
                Channel: `${channel.name} (id:${channel.id})`,
                Visibility: channel.public ? 'public' : 'private',
            },
        })
    ) {
        return
    }

    const client = await getCommsClient()
    await client.channels.deleteChannel(channel.id)

    if (options.json) {
        console.log(formatJson({ id: channel.id, deleted: true }))
        return
    }

    console.log(`Channel "${channel.name}" (id:${channel.id}) deleted.`)
}

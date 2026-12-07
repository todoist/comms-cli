import { Command, Option } from 'commander'
import { withCaseInsensitiveChoices } from '../../lib/completion.js'
import { addChannelMembers } from './add.js'
import { archiveChannel, unarchiveChannel } from './archive.js'
import { createChannel } from './create.js'
import { deleteChannel } from './delete.js'
import { listChannels } from './list.js'
import { listChannelMembers } from './members.js'
import { removeChannelMembers } from './remove.js'
import { setChannelMembers } from './set.js'
import { showChannelThreads } from './threads.js'
import { updateChannel } from './update.js'

export function registerChannelCommand(program: Command): void {
    const channel = program
        .command('channel')
        .alias('channels')
        .description('Channel operations (list, create, update, threads, members)')

    channel
        .command('list [workspace-ref]', { isDefault: true })
        .description('List joined channels or discoverable public channels in a workspace')
        .option('--workspace <ref>', 'Workspace ID or name')
        .option(
            '--scope <scope>',
            'Channel set to list: joined, public, or discoverable (default: joined)',
        )
        .option(
            '--state <state>',
            'Channel state to list: active, all, or archived (default: active)',
        )
        .option('--json', 'Output as JSON')
        .option('--ndjson', 'Output as newline-delimited JSON')
        .option('--ids-only', 'Output only channel IDs, one per line')
        .option('--full', 'Include all fields in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channels
  tdc channels --state all
  tdc channels --scope discoverable
  tdc channels --scope public --state archived
  tdc channels --scope public --state all --json
  tdc channels --json
  tdc channels "My Workspace" --scope discoverable --json

Notes:
  Defaults to active channels that you have joined.
  joined        Channels you have joined (private channels require --include-private-channels)
  public        Public channels visible in the workspace, whether joined or not
  discoverable  Public channels visible in the workspace that you have not joined
  active        Non-archived channels only
  all           Both active and archived channels
  archived      Archived channels only

  Comms does not expose unjoined private channels, so public/discoverable scopes never include them.`,
        )
        .action(listChannels)

    channel
        .command('create <name>')
        .description('Create a channel')
        .option('--workspace <ref>', 'Workspace ID or name')
        .option('--description <text>', 'Channel description')
        .option('--users <refs>', 'Comma-separated user references to add (id:N, email, or name)')
        .option('--public', 'Create a public channel')
        .option('--private', 'Create a private channel')
        .option('--dry-run', 'Show what would be created without creating')
        .option('--json', 'Output created channel as JSON')
        .option('--full', 'Include all fields in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel create "Engineering"
  tdc channel create "Leadership Team" --private --users id:10,id:20
  tdc channel create "Product" --workspace "Doist" --description "Product discussions" --json`,
        )
        .action(createChannel)

    channel
        .command('update <channel-ref> [name]')
        .description('Update channel metadata')
        .option('--workspace <ref>', 'Workspace ID or name')
        .option('--name <name>', 'New channel name')
        .option('--description <text>', 'New channel description')
        .option('--clear-description', 'Clear the channel description')
        .option('--public', 'Make the channel public')
        .option('--private', 'Make the channel private')
        .option('--dry-run', 'Show what would be updated without updating')
        .option('--json', 'Output updated channel as JSON')
        .option('--full', 'Include all fields in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel update "Engineering" "Platform Engineering"
  tdc channel update id:abc123 --description "Team discussions"
  tdc channel update "Leadership" --private --json`,
        )
        .action(updateChannel)

    channel
        .command('delete <channel-ref>')
        .description('Permanently delete an archived channel')
        .option('--workspace <ref>', 'Workspace ID or name')
        .option('--yes', 'Confirm deletion')
        .option('--dry-run', 'Show what would happen without executing')
        .option('--json', 'Output result as JSON')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel delete "Engineering" --dry-run
  tdc channel delete "Engineering" --yes
  tdc channel delete id:abc123 --yes --json

Notes:
  Only an archived channel can be deleted: run \`tdc channel archive\` first.
  Channel deletion is typically restricted to workspace admins.`,
        )
        .action(deleteChannel)

    channel
        .command('archive <channel-ref>')
        .description('Archive a channel')
        .option('--workspace <ref>', 'Workspace ID or name')
        .option('--dry-run', 'Show what would happen without executing')
        .option('--json', 'Output result as JSON')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel archive "Engineering"
  tdc channel archive id:abc123 --json

Notes:
  No-op if the channel is already archived.
  Archived channels can be listed with: tdc channels --state archived`,
        )
        .action(archiveChannel)

    channel
        .command('unarchive <channel-ref>')
        .description('Unarchive a channel')
        .option('--workspace <ref>', 'Workspace ID or name')
        .option('--dry-run', 'Show what would happen without executing')
        .option('--json', 'Output result as JSON')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel unarchive id:abc123
  tdc channel unarchive id:abc123 --json

Notes:
  Name-ref resolution only finds active channels — pass an id: ref for archived channels.`,
        )
        .action(unarchiveChannel)

    channel
        .command('threads <channel-ref> [workspace-ref]')
        .description('List threads in a channel with pagination and filtering')
        .option('--workspace <ref>', 'Workspace ID or name')
        .option('--unread', 'Only show unread threads')
        .addOption(
            withCaseInsensitiveChoices(
                new Option(
                    '--archive-filter <filter>',
                    'Show active, archived, or all threads (default: active)',
                ),
                ['active', 'archived', 'all'],
            ),
        )
        .option('--since <date>', 'Threads updated on/after this date (ISO format)')
        .option('--until <date>', 'Threads updated before this date (ISO format)')
        .option('--limit <n>', 'Max threads per page (default: 50)')
        .option('--cursor <cursor>', 'Pagination cursor from a previous response')
        .option('--json', 'Output as JSON')
        .option('--ndjson', 'Output as newline-delimited JSON')
        .option('--ids-only', 'Output only thread IDs, one per line')
        .option('--full', 'Include all fields in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel threads id:CbC8n2Kp4Qx6Rz9Lm3Va
  tdc channel threads "general"
  tdc channel threads id:CbC8n2Kp4Qx6Rz9Lm3Va --unread
  tdc channel threads id:CbC8n2Kp4Qx6Rz9Lm3Va --archive-filter all --since 2026-01-01
  tdc channel threads id:CbC8n2Kp4Qx6Rz9Lm3Va --limit 20 --json
  tdc channel threads id:CbC8n2Kp4Qx6Rz9Lm3Va --limit 20 --cursor <cursor-from-previous>

Notes:
  Sorted newest-first by last activity. Pages back through the whole channel
  until the page is full. --since and --until are applied server-side,
  --unread client-side.`,
        )
        .action(showChannelThreads)

    const members = channel
        .command('members')
        .description('Channel membership operations (list, add, remove, set)')

    members
        .command('list <channel-ref>', { isDefault: true })
        .description("List a channel's members and groups fully present in the channel")
        .option('--json', 'Output as JSON')
        .option('--ndjson', 'Output as newline-delimited JSON')
        .option('--ids-only', 'Output only member user IDs, one per line')
        .option('--full', 'Include all fields in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel members id:CbC8n2Kp4Qx6Rz9Lm3Va
  tdc channel members "general" --json
  tdc channel members add id:CbC8n2Kp4Qx6Rz9Lm3Va alice group:Design
  tdc channel members remove id:CbC8n2Kp4Qx6Rz9Lm3Va alice
  tdc channel members set id:CbC8n2Kp4Qx6Rz9Lm3Va group:Squad --apply

Notes:
  "Groups fully in channel" lists groups whose entire current membership is
  already in the channel — a hint, not a persistent link.`,
        )
        .action(listChannelMembers)

    members
        .command('add <channel-ref> [refs...]')
        .description('Add users and/or groups to a channel')
        .option('--dry-run', 'Show what would change without changing')
        .option('--json', 'Output result as JSON')
        .option('--full', 'Include the full updated channel in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel members add id:CbC8n2Kp4Qx6Rz9Lm3Va alice@doist.com bob@doist.com
  tdc channel members add "general" group:Frontend
  tdc channel members add id:CbC8n2Kp4Qx6Rz9Lm3Va alice group:Design id:789 --json

Notes:
  Refs accept user identifiers (id:N, email, name) or "group:<ref>" to expand
  a group to its current members. Group expansion is one-shot — users added
  later to the group will not auto-join the channel.`,
        )
        .action(addChannelMembers)

    members
        .command('remove <channel-ref> [refs...]')
        .description('Remove users and/or groups from a channel')
        .option('--dry-run', 'Show what would change without changing')
        .option('--json', 'Output result as JSON')
        .option('--full', 'Include the full updated channel in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel members remove id:CbC8n2Kp4Qx6Rz9Lm3Va alice@doist.com
  tdc channel members remove "general" group:Frontend

Notes:
  Refs accept user identifiers (id:N, email, name) or "group:<ref>" to expand
  a group to its current members.`,
        )
        .action(removeChannelMembers)

    members
        .command('set <channel-ref> [refs...]')
        .description('Replace channel membership with the resolved set of refs')
        .option('--apply', 'Actually mutate (otherwise dry-run)')
        .option('--include-self', 'Allow set to remove the acting user')
        .option('--dry-run', 'Force dry-run (default behaviour)')
        .option('--json', 'Output result as JSON')
        .option('--full', 'Include the full updated channel in JSON output')
        .addHelpText(
            'after',
            `
Examples:
  tdc channel members set id:CbC8n2Kp4Qx6Rz9Lm3Va group:Frontend group:Design
  tdc channel members set "general" alice bob carol --apply
  tdc channel members set id:CbC8n2Kp4Qx6Rz9Lm3Va group:Squad --apply --include-self

Notes:
  Dry-run by default. Pass --apply to mutate.
  Refuses to remove the acting user unless --include-self is also passed.
  Group expansion is one-shot — users added later to a referenced group will
  not auto-join the channel.`,
        )
        .action(setChannelMembers)
}

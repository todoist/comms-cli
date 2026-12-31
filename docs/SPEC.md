# comms-cli Specification

A command-line interface for Comms, following the architecture and patterns established by `todoist-cli`.

## Tech Stack

- **Runtime**: Node.js ≥ 18
- **Language**: TypeScript 5.x (strict mode)
- **CLI Framework**: Commander.js
- **Terminal Styling**: chalk
- **API Client**: `@todoist/comms-sdk`
- **Testing**: vitest
- **Formatting**: prettier
- **Git Hooks**: lefthook

## Project Structure

```
src/
├── index.ts                 # Entry point, command registration
├── commands/                # Command implementations
│   ├── inbox.ts            # Inbox threads
│   ├── thread.ts           # Thread view, reply, done
│   ├── conversation.ts     # Conversations (DMs/group messages)
│   ├── msg.ts              # Conversation message operations
│   ├── workspace.ts        # Workspace listing and selection
│   ├── user.ts             # User info/listing
│   ├── search.ts           # Content search
│   ├── channel.ts          # Channel listing
│   └── react.ts            # Emoji reactions
└── lib/                     # Shared utilities
    ├── api.ts              # API client wrapper, caching
    ├── auth.ts             # Token management
    ├── config.ts           # Config file management (current workspace)
    ├── output.ts           # Formatting (colors, JSON, markdown)
    ├── refs.ts             # Reference resolution (ID/URL parsing)
    ├── pagination.ts       # Timestamp-based pagination
    └── dates.ts            # Relative date formatting

__tests__/                   # Test suite
```

## Package & Binary

- **Package name**: `@todoist/comms-cli`
- **Binary**: `tdc`

## Authentication

Token resolution (priority order):

1. Environment variable: `COMMS_API_TOKEN`
2. System credential manager (Keychain, Credential Manager, or Secret Service)
3. Plaintext config fallback when the OS credential store is unavailable

## Workspace Scoping

Commands that require a workspace context use this resolution order:

1. `--workspace <ref>` flag (if provided)
2. Config-stored current workspace (`tdc workspace use <ref>`)
3. User's default workspace from API (auto-stored to config on first use)

---

## Commands

### Workspace Commands

#### `tdc workspaces`

List all workspaces the user belongs to.

Options:

- `--json` / `--ndjson` - Machine-readable output

#### `tdc workspace use <workspace-ref>`

Set the current workspace for subsequent commands.

Arguments:

- `workspace-ref` - Workspace ID or name

---

### User Commands

#### `tdc user`

Display current user info (name, email, timezone, language, default workspace).

#### `tdc users [workspace-ref]`

List users in a workspace.

Arguments:

- `workspace-ref` - Workspace ID or name (uses current workspace if omitted)

Options:

- `--search <text>` - Filter by name/email
- `--json` / `--ndjson` - Machine-readable output

---

### Channel Commands

#### `tdc channels [workspace-ref]`

List channels in a workspace.

Arguments:

- `workspace-ref` - Workspace ID or name (uses current workspace if omitted)

Options:

- `--json` / `--ndjson` - Machine-readable output

---

### Inbox Commands

#### `tdc inbox [workspace-ref]`

Show inbox threads (mirrors Comms UI inbox - threads only, not DMs).

Arguments:

- `workspace-ref` - Workspace ID or name (uses current workspace if omitted)

Options:

- `--unread` - Only show unread threads
- `--mentions` - Only show unread threads where you were mentioned (implies `--unread`)
- `--since <date>` - Filter by date (ISO format)
- `--until <date>` - Filter by date
- `--limit <n>` - Max items (default: 50)
- `--json` / `--ndjson` - Machine-readable output

Output format (human-readable):

- Title, channel name, timestamp (relative), unread indicator, mention indicator (`@` / `(mention)`)
- URL on second line for each entry
- Content truncated in list view

---

### Thread Commands

#### `tdc thread view <thread-ref>`

Display a thread with its comments.

Arguments:

- `thread-ref` - Thread ID or Comms URL

Options:

- `--limit <n>` - Max comments to show (default: 50)
- `--since <date>` - Comments newer than
- `--until <date>` - Comments older than
- `--raw` - Show raw markdown instead of rendered
- `--json` / `--ndjson` - Machine-readable output

Output:

- Full thread content with markdown rendered (unless `--raw`)
- Comments with full content (detail view = no truncation)

#### `tdc thread reply <thread-ref> [content]`

Post a comment to a thread.

Arguments:

- `thread-ref` - Thread ID or Comms URL
- `content` - Comment content (optional if using `--stdin` or the editor)

Content input:

1. Argument (if provided)
2. Stdin, only with `--stdin` (`echo "text" | tdc thread reply id:CbT8n2Kp4Qx6Rz9Lm3Va --stdin`). Passing both an argument and `--stdin` is an error
3. Opens `$EDITOR` (if neither an argument nor `--stdin`)

Options:

- `--stdin` - Read content from stdin
- `--dry-run` - Show what would be posted without posting
- `--no-mark-read` - Leave the thread unread. By default the reply marks it read for you, up to and including the reply; if that fails, the comment stays posted and a warning goes to stderr

Output:

- Minimal confirmation with comment-specific URL

#### `tdc thread done <thread-ref>`

Archive a thread (mark as done).

Arguments:

- `thread-ref` - Thread ID or Comms URL

Options:

- `--yes` - Confirm archive (required to execute)
- `--dry-run` - Show what would happen without executing

---

### Conversation Commands

Alias: `convo`. Conversations are DM/group containers.

#### `tdc conversation unread [workspace-ref]`

List unread conversations.

Arguments:

- `workspace-ref` - Workspace ID or name (uses current workspace if omitted)

Options:

- `--json` / `--ndjson` - Machine-readable output

Output format:

- Participants + unread count (e.g., "Conversation with John, Jane (3 unread)")
- URL on second line
- No message preview (privacy)

#### `tdc conversation view <conversation-ref>`

Display a conversation with its messages.

Arguments:

- `conversation-ref` - Conversation ID or Comms URL

Options:

- `--limit <n>` - Max messages to show (default: 50)
- `--since <date>` - Messages newer than
- `--until <date>` - Messages older than
- `--raw` - Show raw markdown instead of rendered
- `--json` / `--ndjson` - Machine-readable output

#### `tdc conversation reply <conversation-ref> [content]`

Send a message in a conversation.

Arguments:

- `conversation-ref` - Conversation ID or Comms URL
- `content` - Message content (optional if using `--stdin` or the editor)

Content input: Same as `tdc thread reply` (arg or `--stdin`, else $EDITOR)

Options:

- `--stdin` - Read content from stdin
- `--dry-run` - Show what would be sent without sending
- `--no-mark-read` - Leave the conversation unread. By default the reply marks it read for you, up to and including the reply; if that fails, the message stays sent and a warning goes to stderr

Output:

- Minimal confirmation with message-specific URL

#### `tdc conversation done <conversation-ref>`

Archive a conversation.

Arguments:

- `conversation-ref` - Conversation ID or Comms URL

Options:

- `--yes` - Confirm archive (required to execute)
- `--dry-run` - Show what would happen without executing

#### `tdc conversation mark-read [conversation-refs...]`

Mark conversations read for the current user, through their latest message. Conversations that are already read are reported and left alone.

Arguments:

- `conversation-refs` - Conversation IDs or Comms URLs

Options:

- `--yes` - Confirm a bulk run (required to execute more than one conversation)
- `--stdin` - Read conversation refs from stdin, one per line (`#` lines are skipped)
- `--dry-run` - Show what would happen without executing
- `--json` - One `{ id, isRead }` row per conversation

#### `tdc conversation mark-unread [conversation-refs...]`

Mark conversations unread for the current user. By default this marks the latest message unread, as "Mark unread" on a conversation does in the Comms app; `--from` marks unread from an earlier message onward. Conversations already unread from that message or an earlier one are reported and left alone.

Arguments:

- `conversation-refs` - Conversation IDs or Comms URLs

Options:

- `--from <message-ref>` - Mark unread from this message onward (single conversation only)
- `--yes` - Confirm a bulk run (required to execute more than one conversation)
- `--stdin` - Read conversation refs from stdin, one per line (`#` lines are skipped)
- `--dry-run` - Show what would happen without executing
- `--json` - One `{ id, isRead, lastReadObjIndex }` row per conversation, where `lastReadObjIndex` is the last message still read (`-1` when every message is unread)

---

### Conversation Message Commands

Alias: `message`. Operations on individual messages within conversations.

#### `tdc msg view <message-ref>`

View a single conversation message.

Arguments:

- `message-ref` - Message ID or Comms URL

Options:

- `--raw` - Show raw markdown instead of rendered
- `--json` / `--ndjson` - Machine-readable output

#### `tdc msg update <message-ref> [content]`

Edit a conversation message.

Arguments:

- `message-ref` - Message ID or Comms URL
- `content` - New message content (optional if using `--stdin` or the editor)

Content input: Same as `tdc thread reply` (arg or `--stdin`, else $EDITOR)

Options:

- `--stdin` - Read content from stdin
- `--dry-run` - Show what would be updated without updating

#### `tdc msg delete <message-ref>`

Delete a conversation message.

Arguments:

- `message-ref` - Message ID or Comms URL

Options:

- `--yes` - Confirm deletion (required to execute)
- `--dry-run` - Show what would happen without executing

---

### Search Commands

#### `tdc search <query> [workspace-ref]`

Search content across a workspace.

Arguments:

- `query` - Search query
- `workspace-ref` - Workspace ID or name (uses current workspace if omitted)

Options:

- `--channel <channel-refs>` - Filter by channels (comma-separated IDs)
- `--author <user-ref>` - Filter by author (one user)
- `--to <user-ref>` - Messages sent to user (one user)
- `--mention-me` - Only results mentioning current user
- `--since <date>` - Content posted since date: YYYY-MM-DD is a UTC day, or an ISO date and time
- `--until <date>` - Content posted until date, inclusive: YYYY-MM-DD is a UTC day, or an ISO date and time
- `--limit <n>` - Max results (default: 50)
- `--cursor <cursor>` - Pagination cursor
- `--json` / `--ndjson` - Machine-readable output

---

### Reaction Commands

#### `tdc react <target-type> <target-ref> <emoji>`

Add an emoji reaction.

Arguments:

- `target-type` - One of: `thread`, `comment`, `message`
- `target-ref` - Target ID
- `emoji` - Emoji shortcode (`+1`, `heart`) or actual emoji (`👍`)

Options:

- `--dry-run` - Show what would happen without executing

Output displays actual emoji character.

#### `tdc unreact <target-type> <target-ref> <emoji>`

Remove an emoji reaction.

Arguments:

- Same as `tdc react`

Options:

- `--dry-run` - Show what would happen without executing

---

## Reference Resolution

Commands support these reference formats:

- `id:CbT8n2Kp4Qx6Rz9Lm3Va` - Direct ID lookup
- `CbT8n2Kp4Qx6Rz9Lm3Va` - Bare ID (when unambiguous context)
- Full Comms URLs - Parsed to extract IDs
- `"Workspace Name"` - Name matching for workspaces only (case-insensitive)

Threads, comments, messages, and conversations: **ID or URL only** (no name lookup).

---

## Output Formatting

### Human-Readable (Default)

**Timestamps**: Relative format ("2 hours ago", "yesterday", "Jan 5")

**Content rendering**:

- Full markdown rendering by default (bold, code blocks, etc.)
- `--raw` flag shows raw markdown
- Markdown library choice deferred - start with raw, add rendering later

**Truncation**:

- List views (inbox, search): Truncate long content
- Detail views (thread view, msg view): Show full content

**Colors**:

- Unread: bold
- Creator/author: cyan
- Timestamps: dim
- Channel names: blue

### Machine-Readable

- `--json` - Pretty-printed JSON with metadata
- `--ndjson` - Newline-delimited JSON (one object per line)
- `--full` - Include all fields (default shows essential fields); session credentials (`token`, `cometChannel`) on users are never printed

### Essential Fields by Entity

**Thread**: id, title, channelId, channelName, workspaceId, creator, posted, commentCount, isArchived, inInbox, isUnread, url

**Comment**: id, content, creator, threadId, posted, url

**Conversation**: id, workspaceId, userIds, participantNames, title, messageCount, lastActive, archived, url

**Message**: id, content, creator, conversationId, posted, url

**Workspace**: id, name, creator, plan

**User**: id, name, email, timezone, userType

**Channel**: id, name, workspaceId

---

## Pagination

Timestamp-based pagination for threads, comments, messages:

- `--since <date>` / `--until <date>` - Filter by time range
- `--limit <n>` - Max items per request

Cursor-based pagination for search:

- `--cursor <cursor>` - Resume from cursor
- Output includes `nextCursor` when more results available

---

## Error Handling

- Clear error messages without hints (minimal)
- Exit codes: 0=success, 1=error
- Errors written to stderr

---

## Config File

Location: `~/.config/comms-cli/config.json`

```json
{
    "currentWorkspace": 12345
}
```

`token` may appear temporarily in legacy installs before migration, or as a fallback when the system credential manager is unavailable.

---

## Examples

```bash
# Set current workspace
tdc workspace use "My Team"

# View inbox
tdc inbox
tdc inbox --unread
tdc inbox --mentions

# View a thread
tdc thread view id:CbT8n2Kp4Qx6Rz9Lm3Va
tdc thread view https://comms.todoist.com/a/12345/ch/CbC8n2Kp4Qx6Rz9Lm3Va/t/CbT8n2Kp4Qx6Rz9Lm3Va

# Reply to a thread
tdc thread reply id:CbT8n2Kp4Qx6Rz9Lm3Va "Great idea!"
echo "Multiline\nreply" | tdc thread reply id:CbT8n2Kp4Qx6Rz9Lm3Va --stdin
tdc thread reply id:CbT8n2Kp4Qx6Rz9Lm3Va  # opens $EDITOR

# Mark thread as done
tdc thread done id:CbT8n2Kp4Qx6Rz9Lm3Va --yes

# List unread conversations
tdc conversation unread

# View and reply to a conversation
tdc conversation view id:CbV8n2Kp4Qx6Rz9Lm3Va
tdc conversation reply id:CbV8n2Kp4Qx6Rz9Lm3Va "Thanks!"

# Search
tdc search "quarterly report"
tdc search "bug fix" --author id:123 --since 2024-01-01

# React to content
tdc react thread id:CbT8n2Kp4Qx6Rz9Lm3Va +1
tdc react comment id:CbM8n2Kp4Qx6Rz9Lm3Va 👍
tdc unreact message id:CbS8n2Kp4Qx6Rz9Lm3Va heart

# List channels and users
tdc channels
tdc users --search "john"

# Dry run before mutating
tdc thread reply id:CbT8n2Kp4Qx6Rz9Lm3Va "test" --dry-run
tdc thread done id:CbT8n2Kp4Qx6Rz9Lm3Va --dry-run

# JSON output for scripting
tdc inbox --json
tdc search "project" --ndjson
```

---

## Not in MVP (Future Considerations)

- `tdc conversation start` - Start new conversations
- `tdc thread done --all` - Bulk archive
- `tdc link` command - URLs shown in output instead
- `tdc open` - Open in browser
- `tdc star` / `tdc mute` - Star/mute content
- `tdc unread` - Unified unread view (threads + messages)

---

## Implementation Notes

1. **API Client Singleton**: Lazy-initialize `CommsClient` on first use

2. **Workspace Caching**: Cache current workspace in config, auto-fetch from API default if not set

3. **URL Parsing**: Support full Comms URLs, extract workspace/channel/thread/comment/conversation/message IDs

4. **Batch Operations**: Use `client.batch()` for parallel API calls when fetching related data (channels, users for display)

5. **Content Input**: For reply commands, take the arg or, with `--stdin`, piped stdin (never both), else spawn $EDITOR

6. **Markdown Rendering**: Defer library choice. Start with raw markdown, add terminal rendering later based on real usage

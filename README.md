<p align="center">
  <img src="icons/comms-cli.png" alt="Comms CLI" width="150" height="150" />
</p>

# Comms CLI

A command-line interface for Comms.

## Installation

> ```bash
> npm install -g @todoist/comms-cli
> ```

Previously published as `@doist/comms-cli`. Both packages install the `tdc` binary, so uninstall the old one first: `npm uninstall -g @doist/comms-cli`.

### Agent Skills

Install skills for your coding agent:

```bash
tdc skill install claude-code
tdc skill install codex
tdc skill install cursor
tdc skill install gemini
tdc skill install pi
tdc skill install universal
```

Skills are installed to `~/<agent-dir>/skills/comms-cli/SKILL.md` (e.g. `~/.claude/` for claude-code, `~/.agents/` for universal, etc.). When updating the CLI, installed skills are updated automatically. The `universal` agent is compatible with Amp, OpenCode, and other agents that read from `~/.agents/`.

```bash
tdc skill list
tdc skill uninstall <agent>
```

## Uninstallation

First, remove any installed agent skills:

```bash
tdc skill uninstall <agent>
```

Then uninstall the CLI:

```bash
npm uninstall -g @todoist/comms-cli
```

## Local Setup

```bash
git clone https://github.com/todoist/comms-cli.git
cd comms-cli
npm install
npm run build
npm link
```

This makes the `tdc` command available globally.

## Setup

```bash
tdc auth login
```

This opens Todoist OAuth in your browser. The default grant can read Comms data and create/update content and messages. It does not include delete, channel management, or user/workspace write scopes; use `--read-only` for read-only access or `--full-access` when needed.

All group management — `groups create`, `rename`, `delete`, `add-user`, `remove-user` — needs the `workspaces:write` scope, so it requires `tdc auth login --full-access`. Group reads (`groups`, `groups view`) work on a default login.

Setting or clearing your status (`status set`, `status clear`) needs the `user:write` scope, so it also requires `tdc auth login --full-access`. `tdc status` works on a default login.

`--pause-notifications` holds back Comms notifications only for now: each app has to read the status and hold its own notifications back, and Todoist does not yet. Held notifications are not sent later.

By default, the CLI stores the token in your OS credential manager:

- macOS: Keychain
- Windows: Credential Manager
- Linux: Secret Service/libsecret

If secure storage is unavailable, the CLI warns and falls back to `~/.config/comms-cli/config.json`. Use `--credential-store system` to fail instead of writing plaintext, or `--credential-store plaintext` to choose config-file storage explicitly. Both `tdc auth login` and `tdc auth token` support this option. Non-secret settings such as the current workspace remain in the config file.

### Alternative methods

**Manual token:**

```bash
tdc auth token
```

The CLI prompts for the token without echoing it. Do **not** pass the token as a positional argument — it would be visible in `ps` / shell history.

**Environment variable:**

```bash
export COMMS_API_TOKEN="your-token"
```

`COMMS_API_TOKEN` always takes priority over the stored token.

### Staging / alternate hosts

Point the CLI at a non-production Comms instance with `COMMS_BASE_URL`:

```bash
export COMMS_BASE_URL=https://comms.staging.todoist.com
tdc auth login
tdc user
```

The base URL is used for OAuth, the SDK, and search. OAuth login supports `comms.todoist.com`, `comms.staging.todoist.com`, and `comms.local.todoist.com`; staging uses `https://staging.todoist.com` as the Todoist OAuth host. For custom Comms hosts, use `COMMS_API_TOKEN`.

### Auth commands

```bash
tdc auth status   # check if authenticated
tdc auth logout   # remove saved token
tdc auth token view           # print the stored access token (refreshes an expiring OAuth token first)
tdc auth refresh-token view   # print the stored OAuth refresh token
```

## Usage

```bash
tdc inbox                           # inbox threads
tdc inbox --unread                  # unread threads only
tdc inbox --mentions                # unread threads where you were mentioned
tdc mentions                        # content mentioning you
tdc mentions --since 2026-04-01 --all --json
tdc thread view <ref>               # view thread with comments
tdc thread view <ref> --pinned      # only the pinned comments
tdc thread view <ref> --comment id:CbM8n2Kp4Qx6Rz9Lm3Va # view a specific comment
tdc thread reply <ref>              # reply to a thread
tdc thread reply <ref> "Update" --notify NONE # reply without notifying anyone
tdc thread rename <ref> "New title" # rename a thread
tdc thread rename <ref> "New title" --silent # rename without the "changed the title" comment
tdc thread update <ref> "New body"  # edit a thread's body (first post)
tdc thread done <ref> --yes         # archive a thread (mark done)
tdc thread undone <ref> --yes       # move it back to your inbox
tdc thread mark-read <ref>          # mark a thread read
tdc thread mark-unread <ref>        # mark it unread again (--from <comment-ref> for part of it)
tdc conversation unread             # list unread conversations
tdc conversation list               # list conversations (--kind, --participant, --name, --state)
tdc conversation view <ref>         # view conversation messages
tdc conversation view <ref> --pinned  # only the pinned messages
tdc conversation done <ref> --yes   # archive a conversation
tdc conversation undone <ref> --yes # unarchive it
tdc conversation mark-read <ref>    # mark a conversation read
tdc conversation mark-unread <ref>  # mark its latest message unread again (--from <message-ref> for more)
tdc msg view <ref>                  # view a conversation message
tdc msg pin <ref>                   # pin a message for everyone in the chat (unpin to undo)
tdc comment pin <ref>               # pin a comment for everyone in the thread (unpin to undo)
tdc search "keyword"                # search across workspace
tdc search "keyword" --all          # fetch all result pages
tdc search "name" --type conversations  # find a titled group chat (whole words)
tdc conversation list --name "part" # match part of a title; use --participant for chats without a title
tdc react thread <ref> 👍          # add reaction
tdc status                          # show your status
tdc status set "Deep work" --emoji 🎯 --for 2h --pause-notifications  # set it (--until <iso> for a date)
tdc status clear                    # clear your status
tdc groups                          # list groups in a workspace
tdc groups view <ref>               # show a group with members
tdc groups create "Frontend"        # create a group
tdc groups create "FE" --users alice@doist.com,bob@doist.com
tdc groups rename <ref> "New name"  # rename a group
tdc groups delete <ref> --yes       # delete a group
tdc groups add-user <ref> alice@doist.com bob@doist.com
tdc groups remove-user <ref> id:123,id:456
```

References accept IDs (`id:<id>`; bare IDs when unambiguous), Comms URLs, or fuzzy names (for workspaces/users/channels/groups). Workspace and user IDs are numeric; threads, channels, comments, messages, conversations, and groups use opaque string IDs.

Run `tdc --help` or `tdc <command> --help` for more options.

## Shell Completions

Tab completion is available for bash, zsh, and fish:

```bash
tdc completion install        # prompts for shell
tdc completion install bash   # or: zsh, fish
```

Restart your shell or source your config file to activate. To remove:

```bash
tdc completion uninstall
```

## Machine-readable output

List and view commands support `--json` and `--ndjson` for scripting. List commands with one clear entity ID also support `--ids-only`; check command help for the exact surface.

```bash
tdc inbox --json                    # JSON array
tdc inbox --ndjson                  # newline-delimited JSON
tdc inbox --ids-only                # one thread ID per line
tdc inbox --json --full             # include all fields
```

## Development

```bash
npm install
npm run build       # compile
npm run dev         # watch mode
npm run type-check  # type check
npm run format      # format code
npm test            # run tests
```

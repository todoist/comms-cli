<!--
Write this for a teammate who has never worked on this part of the Comms CLI.
Explain it the way you would if they sat next to you: plain words, short
sentences, and any project term explained the first time you use it.

The diff already shows how the code changed, so don't repeat it. In TL;DR, Why
and What changes, don't name files, functions, types or modules. Explain why the
PR exists and what changes in behavior: what the commands, their flags and their
output do for the people, scripts and agents that run them. Commands, flags,
`--json` fields and error codes are what they see, so name them when they help.
A refactor may name the symbol it moves or renames when that is the point of the PR.

If the description doesn't fit on one screen, cut it or link to the issue.
Omit sections that don't apply, with their headings and placeholders.
Remove all instructional HTML comments from the final PR description.
-->

<!--
The PR title becomes the squash commit and sets the release: `feat:`, `fix:` and
`perf:` release, other types don't, and `!` marks a breaking change to a command,
flag, `--json` field or error code. See CONTRIBUTING.md.
-->

## ⚡ TL;DR

<!-- One or two sentences a reviewer can read in a few seconds. Don't repeat them in Why. -->

## 🤔 Why

<!--
What problem does this solve, or which feature is it part of? What happens today
without it? Ground it in the issue, the request or a measurement; don't invent a
problem. If a number helps, show it, and say how you measured it.
-->

## 🛠 What changes

<!--
Describe what changes in behavior, not in the code. A before/after example of
the command and its output often says more than paragraphs. For a change to a
flow, a Mermaid diagram.

Add only if relevant, one sentence each: a trade-off, a known gap, and any detail
reviewers should keep in mind.

If the PR is part of a stack, describe only what it adds on top of the PR below it.
-->

## 🔗 Reference

<!-- Closes #..., and any related issue or pull request. -->

## 🧪 Test plan

<!--
Steps a reviewer can run on a test workspace after `npm run build`, with
checkboxes for what to check. Don't list `npm run verify` or other commands CI runs.

Example:
1. Run `node dist/index.js thread view <ref>`.
    - [ ] The new behavior shows in the output.
2. Run it again with `--json`.
    - [ ] The output has the new field, and the existing fields are unchanged.

End with "Not verified:" and what you could not check, such as the real Comms
API or output in a real terminal. If no manual step applies, replace the steps
with a brief reason, e.g. "Not applicable: this PR only changes tests."
-->

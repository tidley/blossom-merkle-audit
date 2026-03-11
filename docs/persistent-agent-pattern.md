# Persistent Project Agent Pattern (NIP-17)

This project now includes a persistent NIP-17 agent process so replies continue after kickoff.

## Why
One-shot subagents can send an initial DM but cannot keep replying. This process keeps a project identity online.

## Files
- `scripts/project-agent-nip17.mjs`
- `.agent-nip17-state.json` (created on first run; contains project SK/npub)

## Run
```bash
npm install
NIP17_RELAY=wss://nip17.tomdwyer.uk \
OWNER_PUBKEY=<tom_hex_pubkey> \
npm run agent:nip17
```

## Behavior
- Sends `agent_online` DM to owner at startup.
- Subscribes for incoming NIP-17 messages to project pubkey.
- Sends `agent_reply` acknowledgment to owner messages.
- Reconnects automatically on disconnect.

## Operational notes
- Keep this process supervised (`tmux`, `systemd`, or container).
- If rotating identity, delete `.agent-nip17-state.json` and restart.
- Propagate decisions back to main agent memory from project logs/summaries.

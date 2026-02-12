# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

An MCP (Model Context Protocol) server that exposes IMAP/SMTP email operations as tools. It registers 16 tools for mailbox management, email CRUD, sending via SMTP, and attachment downloads. Designed to run as a stdio-based MCP server for use with Claude Desktop, Cowork, or similar MCP clients.

## Commands

```bash
npm run build          # tsc — compile TypeScript to dist/
npm run dev            # tsx watch src/index.ts — live reload during development
npm start              # node dist/index.js — run compiled server
npm run clean          # rm -rf dist
npm run test           # vitest run — run all tests
npm run test:watch     # vitest — run tests in watch mode
npm run test:coverage  # vitest run --coverage — run tests with v8 coverage
npm run lint           # eslint src/ — lint source files
npm run lint:fix       # eslint src/ --fix — auto-fix lint issues
npm run check          # tsc + eslint + vitest — full CI check
```

## Architecture

**Entry point**: `src/index.ts` — creates the `McpServer`, registers all 16 tools (wiring schemas to handlers), and starts the stdio transport.

**Handlers** (`src/handlers.ts`): All 16 tool handler functions as named exports. Each handler calls into the service layer and returns JSON text results.

**Helpers** (`src/helpers.ts`): Shared pure functions — `errorResult`, `textResult`, `truncateIfNeeded`, `requireAccount`, `formatAddress`, `formatAddresses`, `extractAttachmentInfo`.

**Service layer** (`src/services/`):
- `config.ts` — Loads email accounts from env vars at startup into an in-memory `Map<string, AccountConfig>`. Supports three env var formats: MCP-style (`MCP_EMAIL_SERVER_*`), simple (`IMAP_*`/`SMTP_*`), and JSON (`IMAP_ACCOUNTS`). Priority: MCP-style > simple > JSON (first match wins per account name).
- `imap-client.ts` — All IMAP operations via `imapflow`. Uses a `withImapClient()` pattern that creates a fresh connection per operation and disconnects afterward (no connection pooling). Operations that read/write messages acquire a mailbox lock via `client.getMailboxLock()`.
- `smtp-client.ts` — Email sending via `nodemailer`. Creates a transporter per send call and closes it after.

**Schemas** (`src/schemas/index.ts`): Zod schemas for every tool's input, passed directly to `server.registerTool()`. All schemas use `.strict()`.

**Types** (`src/types.ts`): Core interfaces — `AccountConfig`, `MailboxInfo`, `EmailMetadata`, `EmailContent`, `AttachmentInfo`.

**Constants** (`src/constants.ts`): Shared limits (25K char response truncation, 30s timeouts, pagination bounds).

## Key Patterns

- ESM throughout (`"type": "module"` in package.json). All local imports use `.js` extensions.
- TypeScript strict mode, target ES2022, module Node16.
- Tool responses are always `{ content: [{ type: "text", text: ... }] }` via `textResult()`/`errorResult()` helpers.
- Long responses are truncated at `CHARACTER_LIMIT` (25,000 chars) with a pagination hint.
- Every tool that takes `account_name` resolves it through `requireAccount()` which throws if not found.

## Configuration

The server requires email account credentials via environment variables. At least one account must be configured. See README.md for the three supported env var formats.

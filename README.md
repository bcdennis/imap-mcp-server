# imap-mcp-server

A full-featured MCP (Model Context Protocol) server for IMAP/SMTP email management. Built with TypeScript, imapflow, and nodemailer.

## Features

### Mailbox Management (missing from most IMAP MCP servers)
- **imap_list_mailboxes** — List all folders with message counts
- **imap_get_mailbox_status** — Get message/unseen/recent counts
- **imap_create_mailbox** — Create new folders (supports nested paths)
- **imap_rename_mailbox** — Rename or move folders
- **imap_delete_mailbox** — Delete folders

### Email Operations
- **imap_list_emails** — List with filtering (seen, flagged, date range, sender, subject) and pagination
- **imap_get_email** — Full email content including body, attachments, threading headers
- **imap_move_emails** — Move emails between folders
- **imap_copy_emails** — Copy emails between folders
- **imap_flag_emails** — Set/add/remove flags (Seen, Flagged, Answered, Deleted, Draft)
- **imap_mark_read** — Convenience tool to mark read/unread
- **imap_delete_emails** — Delete emails

### Sending
- **imap_send_email** — Send via SMTP with CC/BCC, HTML support, and reply threading

### Other
- **imap_list_accounts** — List configured accounts
- **imap_download_attachment** — Download and save attachments

## Configuration

Set environment variables for your email account. Three formats supported:

### Format 1: MCP-style (compatible with existing IMAP MCP servers)

```
MCP_EMAIL_SERVER_ACCOUNT_NAME=personal
MCP_EMAIL_SERVER_FULL_NAME=Brad Dennis
MCP_EMAIL_SERVER_EMAIL_ADDRESS=brad@example.com
MCP_EMAIL_SERVER_USER_NAME=brad@example.com
MCP_EMAIL_SERVER_PASSWORD=your-password
MCP_EMAIL_SERVER_IMAP_HOST=mail.example.com
MCP_EMAIL_SERVER_IMAP_PORT=993
MCP_EMAIL_SERVER_SMTP_HOST=mail.example.com
MCP_EMAIL_SERVER_SMTP_PORT=465
```

### Format 2: Simple env vars

```
IMAP_ACCOUNT_NAME=personal
IMAP_FULL_NAME=Brad Dennis
IMAP_EMAIL=brad@example.com
IMAP_USER=brad@example.com
IMAP_PASS=your-password
IMAP_HOST=mail.example.com
IMAP_PORT=993
SMTP_HOST=mail.example.com
SMTP_PORT=465
```

### Format 3: JSON (multiple accounts)

```
IMAP_ACCOUNTS='[{"name":"personal","email":"brad@example.com","imapHost":"mail.example.com","user":"brad@example.com","pass":"password"}]'
```

## Setup

```bash
npm install
npm run build
```

## Usage

### With Claude Desktop / Cowork

Add to your MCP config:

```json
{
  "mcpServers": {
    "imap": {
      "command": "node",
      "args": ["path/to/imap-mcp-server/dist/index.js"],
      "env": {
        "MCP_EMAIL_SERVER_ACCOUNT_NAME": "personal",
        "MCP_EMAIL_SERVER_FULL_NAME": "Your Name",
        "MCP_EMAIL_SERVER_EMAIL_ADDRESS": "you@example.com",
        "MCP_EMAIL_SERVER_USER_NAME": "you@example.com",
        "MCP_EMAIL_SERVER_PASSWORD": "your-password",
        "MCP_EMAIL_SERVER_IMAP_HOST": "mail.example.com",
        "MCP_EMAIL_SERVER_IMAP_PORT": "993",
        "MCP_EMAIL_SERVER_SMTP_HOST": "mail.example.com",
        "MCP_EMAIL_SERVER_SMTP_PORT": "465"
      }
    }
  }
}
```

### Direct

```bash
node dist/index.js
```

## Development

```bash
npm run dev    # Watch mode with tsx
npm run build  # Compile TypeScript
npm start      # Run compiled server
```

## Architecture

```
src/
  index.ts              # Server setup + all 16 tool registrations
  types.ts              # TypeScript interfaces
  constants.ts          # Shared constants
  schemas/index.ts      # Zod validation schemas
  services/
    config.ts           # Account configuration loader
    imap-client.ts      # IMAP operations via imapflow
    smtp-client.ts      # SMTP sending via nodemailer
```

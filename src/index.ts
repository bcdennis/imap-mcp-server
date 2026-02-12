#!/usr/bin/env node
/**
 * IMAP MCP Server - Full-featured IMAP/SMTP email management.
 *
 * Provides tools for:
 * - Account management
 * - Mailbox (folder) management: list, create, rename, delete
 * - Email listing with filtering and pagination
 * - Email reading (full content)
 * - Email operations: move, copy, flag, mark read/unread, delete
 * - Email sending with reply threading
 * - Attachment downloads
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { SERVER_NAME, SERVER_VERSION } from "./constants.js";
import { loadAccounts } from "./services/config.js";
import {
  ListAccountsSchema,
  ListMailboxesSchema,
  GetMailboxStatusSchema,
  CreateMailboxSchema,
  RenameMailboxSchema,
  DeleteMailboxSchema,
  ListEmailsSchema,
  GetEmailContentSchema,
  MoveEmailsSchema,
  CopyEmailsSchema,
  FlagEmailsSchema,
  DeleteEmailsSchema,
  MarkReadSchema,
  SendEmailSchema,
  DownloadAttachmentSchema,
} from "./schemas/index.js";
import {
  handleListAccounts,
  handleListMailboxes,
  handleGetMailboxStatus,
  handleCreateMailbox,
  handleRenameMailbox,
  handleDeleteMailbox,
  handleListEmails,
  handleGetEmail,
  handleMoveEmails,
  handleCopyEmails,
  handleFlagEmails,
  handleMarkRead,
  handleDeleteEmails,
  handleSendEmail,
  handleDownloadAttachment,
} from "./handlers.js";

// ─── Server Setup ───────────────────────────────────────────────

const server = new McpServer({
  name: SERVER_NAME,
  version: SERVER_VERSION,
});

// ─── Account Tools ──────────────────────────────────────────────

server.registerTool(
  "imap_list_accounts",
  {
    title: "List Email Accounts",
    description: `List all configured email accounts with their names and email addresses.

Returns:
  Array of account objects with name, email, and fullName fields.

Examples:
  - Use when: "What email accounts do I have?" or "Show my accounts"`,
    inputSchema: ListAccountsSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  handleListAccounts
);

// ─── Mailbox Tools ──────────────────────────────────────────────

server.registerTool(
  "imap_list_mailboxes",
  {
    title: "List Mailboxes",
    description: `List all mailboxes (folders) for an email account, including folder hierarchy, special-use flags, and message counts.

Args:
  - account_name (string): The email account name

Returns:
  Array of mailbox objects with path, name, delimiter, specialUse, messages count, and unseen count.

Examples:
  - "Show me all my folders" -> imap_list_mailboxes with account_name
  - "What mailboxes do I have?" -> imap_list_mailboxes`,
    inputSchema: ListMailboxesSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleListMailboxes
);

server.registerTool(
  "imap_get_mailbox_status",
  {
    title: "Get Mailbox Status",
    description: `Get the status of a specific mailbox including total message count, unseen count, and recent count.

Args:
  - account_name (string): The email account name
  - mailbox (string): Mailbox path (e.g. "INBOX", "Sent", "Archive")

Returns:
  Object with messages, unseen, and recent counts.`,
    inputSchema: GetMailboxStatusSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleGetMailboxStatus
);

server.registerTool(
  "imap_create_mailbox",
  {
    title: "Create Mailbox",
    description: `Create a new mailbox (folder) in the email account.

Args:
  - account_name (string): The email account name
  - path (string): Path for the new mailbox. Use '/' as delimiter for nested folders (e.g. "Work/Projects", "Archive/2025")

Returns:
  Confirmation that the mailbox was created.

Examples:
  - "Create a folder called Archive" -> path="Archive"
  - "Create a nested folder Work/Invoices" -> path="Work/Invoices"`,
    inputSchema: CreateMailboxSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleCreateMailbox
);

server.registerTool(
  "imap_rename_mailbox",
  {
    title: "Rename Mailbox",
    description: `Rename an existing mailbox (folder). Can also be used to move a folder by changing its path.

Args:
  - account_name (string): The email account name
  - old_path (string): Current mailbox path
  - new_path (string): New mailbox path

Examples:
  - "Rename 'Old' to 'Archive'" -> old_path="Old", new_path="Archive"`,
    inputSchema: RenameMailboxSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  handleRenameMailbox
);

server.registerTool(
  "imap_delete_mailbox",
  {
    title: "Delete Mailbox",
    description: `Delete a mailbox (folder) and all emails within it. This is a destructive operation.

Args:
  - account_name (string): The email account name
  - path (string): Mailbox path to delete

WARNING: This permanently deletes the folder and all emails in it.`,
    inputSchema: DeleteMailboxSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  handleDeleteMailbox
);

// ─── Email Listing / Reading ────────────────────────────────────

server.registerTool(
  "imap_list_emails",
  {
    title: "List Emails",
    description: `List email metadata (subject, sender, date, flags) from a mailbox with optional filtering and pagination. Does NOT return email body content—use imap_get_email for that.

Args:
  - account_name (string): The email account name
  - mailbox (string): Mailbox path (default "INBOX")
  - limit (number): Max results, 1-100 (default 20)
  - offset (number): Skip N results for pagination (default 0)
  - sort (string): "date_desc" (newest first, default) or "date_asc"
  - seen (boolean, optional): true=read only, false=unread only
  - flagged (boolean, optional): true=flagged only, false=unflagged only
  - since (string, optional): ISO date, only emails after this date
  - before (string, optional): ISO date, only emails before this date
  - from (string, optional): Filter by sender (partial match)
  - subject (string, optional): Filter by subject (partial match)

Returns:
  Object with total count, paginated email metadata array, and pagination info.

Examples:
  - "Show my unread emails" -> seen=false
  - "Emails from john@example.com" -> from="john@example.com"
  - "Flagged emails in Sent folder" -> mailbox="Sent", flagged=true`,
    inputSchema: ListEmailsSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleListEmails
);

server.registerTool(
  "imap_get_email",
  {
    title: "Get Email Content",
    description: `Get the full content of a single email by its UID, including body text, HTML, headers, and attachment list.

Args:
  - account_name (string): The email account name
  - mailbox (string): Mailbox path (default "INBOX")
  - uid (number): The email's UID (from imap_list_emails results)

Returns:
  Full email object including subject, from, to, cc, date, flags, textBody, htmlBody, attachments, messageId, inReplyTo, references.`,
    inputSchema: GetEmailContentSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleGetEmail
);

// ─── Email Operations ───────────────────────────────────────────

server.registerTool(
  "imap_move_emails",
  {
    title: "Move Emails",
    description: `Move one or more emails from one mailbox to another. The emails are removed from the source mailbox.

Args:
  - account_name (string): The email account name
  - source_mailbox (string): Mailbox containing the emails
  - uids (number[]): Array of email UIDs to move
  - destination_mailbox (string): Target mailbox

Examples:
  - "Move these emails to Archive" -> destination_mailbox="Archive"
  - "Move to trash" -> destination_mailbox="Trash"`,
    inputSchema: MoveEmailsSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  handleMoveEmails
);

server.registerTool(
  "imap_copy_emails",
  {
    title: "Copy Emails",
    description: `Copy one or more emails from one mailbox to another. Originals remain in the source mailbox.

Args:
  - account_name (string): The email account name
  - source_mailbox (string): Mailbox containing the emails
  - uids (number[]): Array of email UIDs to copy
  - destination_mailbox (string): Target mailbox`,
    inputSchema: CopyEmailsSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleCopyEmails
);

server.registerTool(
  "imap_flag_emails",
  {
    title: "Flag Emails",
    description: `Set, add, or remove flags on one or more emails. Common flags: \\Seen (read), \\Flagged (starred), \\Answered, \\Deleted, \\Draft.

Args:
  - account_name (string): The email account name
  - mailbox (string): Mailbox path
  - uids (number[]): Email UIDs to update
  - flags (string[]): Flags to set/add/remove
  - action (string): "add", "remove", or "set" (replace all flags)

Examples:
  - "Star these emails" -> flags=["\\Flagged"], action="add"
  - "Remove star" -> flags=["\\Flagged"], action="remove"
  - "Mark as answered" -> flags=["\\Answered"], action="add"`,
    inputSchema: FlagEmailsSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleFlagEmails
);

server.registerTool(
  "imap_mark_read",
  {
    title: "Mark Emails Read/Unread",
    description: `Mark one or more emails as read or unread. Convenience wrapper around flag operations.

Args:
  - account_name (string): The email account name
  - mailbox (string): Mailbox path
  - uids (number[]): Email UIDs to update
  - read (boolean): true=mark as read, false=mark as unread (default true)`,
    inputSchema: MarkReadSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleMarkRead
);

server.registerTool(
  "imap_delete_emails",
  {
    title: "Delete Emails",
    description: `Delete one or more emails by UID. Behavior depends on server configuration—typically moves to Trash or marks with \\Deleted flag.

Args:
  - account_name (string): The email account name
  - mailbox (string): Mailbox containing the emails
  - uids (number[]): Email UIDs to delete

WARNING: This operation may be permanent depending on server configuration.`,
    inputSchema: DeleteEmailsSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  handleDeleteEmails
);

// ─── Send / Reply ───────────────────────────────────────────────

server.registerTool(
  "imap_send_email",
  {
    title: "Send Email",
    description: `Send an email via SMTP. Supports plain text and HTML bodies, CC/BCC, and reply threading via in_reply_to and references headers.

Args:
  - account_name (string): The email account name (determines sender)
  - to (string[]): Recipient email addresses
  - cc (string[], optional): CC addresses
  - bcc (string[], optional): BCC addresses
  - subject (string): Subject line
  - body (string): Email body (plain text or HTML)
  - html (boolean): If true, body is HTML (default false)
  - in_reply_to (string, optional): Message-ID of email being replied to
  - references (string, optional): Space-separated Message-IDs for thread chain

Returns:
  Object with messageId, accepted recipients, and rejected recipients.

Examples:
  - Reply to a thread: set in_reply_to to the original message's Message-ID
  - HTML email: set html=true and provide HTML in body`,
    inputSchema: SendEmailSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  handleSendEmail
);

// ─── Attachment ─────────────────────────────────────────────────

server.registerTool(
  "imap_download_attachment",
  {
    title: "Download Attachment",
    description: `Download an email attachment and save it to a file. Use imap_get_email first to see available attachments and their part IDs.

Args:
  - account_name (string): The email account name
  - mailbox (string): Mailbox path
  - uid (number): Email UID containing the attachment
  - part_id (string): Attachment part ID (from the attachments list in imap_get_email)
  - save_path (string): Absolute file path to save the attachment

Returns:
  Confirmation with filename, content type, and size.`,
    inputSchema: DownloadAttachmentSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  handleDownloadAttachment
);

// ─── Main ───────────────────────────────────────────────────────

async function main(): Promise<void> {
  // Load accounts from environment
  loadAccounts();

  // Connect via stdio transport
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`${SERVER_NAME} v${SERVER_VERSION} running via stdio`);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});

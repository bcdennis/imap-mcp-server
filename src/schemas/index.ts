/**
 * Zod schemas for all IMAP MCP Server tools.
 */

import { z } from "zod";

// ─── Common Schemas ─────────────────────────────────────────────

export const AccountNameSchema = z
  .string()
  .min(1, "Account name is required")
  .describe("The name of the email account to use");

export const MailboxPathSchema = z
  .string()
  .min(1, "Mailbox path is required")
  .default("INBOX")
  .describe("Mailbox (folder) path, e.g. 'INBOX', 'Sent', 'Archive', or nested like 'Work/Projects'");

export const UidSchema = z
  .number()
  .int()
  .positive("UID must be a positive integer")
  .describe("Email UID (unique identifier within the mailbox)");

export const UidsSchema = z
  .array(z.number().int().positive())
  .min(1, "At least one UID is required")
  .describe("Array of email UIDs to operate on");

// ─── Account Tools ──────────────────────────────────────────────

export const ListAccountsSchema = z.object({}).strict();

// ─── Mailbox Tools ──────────────────────────────────────────────

export const ListMailboxesSchema = z
  .object({
    account_name: AccountNameSchema,
  })
  .strict();

export const GetMailboxStatusSchema = z
  .object({
    account_name: AccountNameSchema,
    mailbox: z.string().min(1).describe("Mailbox path to get status for"),
  })
  .strict();

export const CreateMailboxSchema = z
  .object({
    account_name: AccountNameSchema,
    path: z
      .string()
      .min(1, "Mailbox path is required")
      .describe("Path for the new mailbox, e.g. 'Archive' or 'Work/Projects'. Use '/' as delimiter for nested folders."),
  })
  .strict();

export const RenameMailboxSchema = z
  .object({
    account_name: AccountNameSchema,
    old_path: z.string().min(1).describe("Current mailbox path"),
    new_path: z.string().min(1).describe("New mailbox path"),
  })
  .strict();

export const DeleteMailboxSchema = z
  .object({
    account_name: AccountNameSchema,
    path: z.string().min(1).describe("Mailbox path to delete. WARNING: This will delete the folder and all emails in it."),
  })
  .strict();

// ─── Email Listing / Reading ────────────────────────────────────

export const ListEmailsSchema = z
  .object({
    account_name: AccountNameSchema,
    mailbox: MailboxPathSchema,
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20)
      .describe("Maximum number of emails to return (1-100, default 20)"),
    offset: z
      .number()
      .int()
      .min(0)
      .default(0)
      .describe("Number of emails to skip for pagination (default 0)"),
    sort: z
      .enum(["date_asc", "date_desc"])
      .default("date_desc")
      .describe("Sort order: 'date_desc' (newest first) or 'date_asc' (oldest first)"),
    seen: z
      .boolean()
      .optional()
      .describe("Filter by read status: true=read only, false=unread only, omit=all"),
    flagged: z
      .boolean()
      .optional()
      .describe("Filter by flagged/starred status: true=flagged, false=unflagged, omit=all"),
    since: z
      .string()
      .optional()
      .describe("Only emails after this date (ISO 8601 format, e.g. '2025-01-01')"),
    before: z
      .string()
      .optional()
      .describe("Only emails before this date (ISO 8601 format, e.g. '2025-12-31')"),
    from: z
      .string()
      .optional()
      .describe("Filter by sender address (partial match)"),
    subject: z
      .string()
      .optional()
      .describe("Filter by subject (partial match)"),
  })
  .strict();

export const GetEmailContentSchema = z
  .object({
    account_name: AccountNameSchema,
    mailbox: MailboxPathSchema,
    uid: UidSchema,
  })
  .strict();

// ─── Email Operations ───────────────────────────────────────────

export const MoveEmailsSchema = z
  .object({
    account_name: AccountNameSchema,
    source_mailbox: z.string().min(1).describe("Source mailbox containing the emails"),
    uids: UidsSchema,
    destination_mailbox: z.string().min(1).describe("Destination mailbox to move emails to"),
  })
  .strict();

export const CopyEmailsSchema = z
  .object({
    account_name: AccountNameSchema,
    source_mailbox: z.string().min(1).describe("Source mailbox containing the emails"),
    uids: UidsSchema,
    destination_mailbox: z.string().min(1).describe("Destination mailbox to copy emails to"),
  })
  .strict();

export const FlagEmailsSchema = z
  .object({
    account_name: AccountNameSchema,
    mailbox: MailboxPathSchema,
    uids: UidsSchema,
    flags: z
      .array(
        z.enum(["\\Seen", "\\Flagged", "\\Answered", "\\Deleted", "\\Draft"])
      )
      .min(1, "At least one flag is required")
      .describe("Flags to set/remove: '\\Seen' (read), '\\Flagged' (starred), '\\Answered', '\\Deleted', '\\Draft'"),
    action: z
      .enum(["add", "remove", "set"])
      .default("add")
      .describe("'add' to add flags, 'remove' to remove flags, 'set' to replace all flags"),
  })
  .strict();

export const DeleteEmailsSchema = z
  .object({
    account_name: AccountNameSchema,
    mailbox: MailboxPathSchema,
    uids: UidsSchema,
  })
  .strict();

export const MarkReadSchema = z
  .object({
    account_name: AccountNameSchema,
    mailbox: MailboxPathSchema,
    uids: UidsSchema,
    read: z
      .boolean()
      .default(true)
      .describe("true to mark as read, false to mark as unread"),
  })
  .strict();

// ─── Send / Reply ───────────────────────────────────────────────

export const SendEmailSchema = z
  .object({
    account_name: AccountNameSchema,
    to: z.array(z.string().email()).min(1, "At least one recipient is required").describe("Recipient email addresses"),
    cc: z.array(z.string().email()).optional().describe("CC email addresses"),
    bcc: z.array(z.string().email()).optional().describe("BCC email addresses"),
    subject: z.string().min(1, "Subject is required").describe("Email subject line"),
    body: z.string().min(1, "Body is required").describe("Email body text (plain text)"),
    html: z.boolean().default(false).describe("If true, body is treated as HTML"),
    in_reply_to: z.string().optional().describe("Message-ID of the email being replied to (for threading)"),
    references: z.string().optional().describe("Space-separated Message-IDs for the thread chain"),
  })
  .strict();

// ─── Attachment ─────────────────────────────────────────────────

export const DownloadAttachmentSchema = z
  .object({
    account_name: AccountNameSchema,
    mailbox: MailboxPathSchema,
    uid: UidSchema,
    part_id: z.string().min(1).describe("Attachment part ID (from the email's attachment list)"),
    save_path: z.string().min(1).describe("Absolute file path where the attachment should be saved"),
  })
  .strict();

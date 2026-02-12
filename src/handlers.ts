/**
 * Tool handler functions extracted from index.ts for testability.
 * Each handler corresponds to one MCP tool registration.
 */

import { writeFile } from "fs/promises";
import { errorResult, textResult, truncateIfNeeded, requireAccount } from "./helpers.js";
import { listAccounts as getAccounts } from "./services/config.js";
import * as imap from "./services/imap-client.js";
import { sendEmail as smtpSend } from "./services/smtp-client.js";

// ─── Account Tools ──────────────────────────────────────────────

export function handleListAccounts() {
  const accounts = getAccounts();
  if (accounts.length === 0) {
    return errorResult(
      "No email accounts configured. Set MCP_EMAIL_SERVER_* or IMAP_* environment variables."
    );
  }
  return textResult(JSON.stringify(accounts, null, 2));
}

// ─── Mailbox Tools ──────────────────────────────────────────────

export async function handleListMailboxes(params: { account_name: string }) {
  try {
    const account = requireAccount(params.account_name);
    const mailboxes = await imap.listMailboxes(account);
    return textResult(JSON.stringify(mailboxes, null, 2));
  } catch (error) {
    return errorResult(`Error listing mailboxes: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleGetMailboxStatus(params: { account_name: string; mailbox: string }) {
  try {
    const account = requireAccount(params.account_name);
    const status = await imap.getMailboxStatus(account, params.mailbox);
    return textResult(JSON.stringify(status, null, 2));
  } catch (error) {
    return errorResult(`Error getting mailbox status: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleCreateMailbox(params: { account_name: string; path: string }) {
  try {
    const account = requireAccount(params.account_name);
    await imap.createMailbox(account, params.path);
    return textResult(`Mailbox '${params.path}' created successfully.`);
  } catch (error) {
    return errorResult(`Error creating mailbox: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleRenameMailbox(params: { account_name: string; old_path: string; new_path: string }) {
  try {
    const account = requireAccount(params.account_name);
    await imap.renameMailbox(account, params.old_path, params.new_path);
    return textResult(`Mailbox renamed from '${params.old_path}' to '${params.new_path}'.`);
  } catch (error) {
    return errorResult(`Error renaming mailbox: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleDeleteMailbox(params: { account_name: string; path: string }) {
  try {
    const account = requireAccount(params.account_name);
    await imap.deleteMailbox(account, params.path);
    return textResult(`Mailbox '${params.path}' deleted.`);
  } catch (error) {
    return errorResult(`Error deleting mailbox: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Email Listing / Reading ────────────────────────────────────

export async function handleListEmails(params: {
  account_name: string;
  mailbox: string;
  limit: number;
  offset: number;
  sort: "date_asc" | "date_desc";
  seen?: boolean;
  flagged?: boolean;
  since?: string;
  before?: string;
  from?: string;
  subject?: string;
}) {
  try {
    const account = requireAccount(params.account_name);
    const result = await imap.listEmails(account, params.mailbox, {
      limit: params.limit,
      offset: params.offset,
      sort: params.sort,
      seen: params.seen,
      flagged: params.flagged,
      since: params.since ? new Date(params.since) : undefined,
      before: params.before ? new Date(params.before) : undefined,
      from: params.from,
      subject: params.subject,
    });

    const output = {
      total: result.total,
      count: result.emails.length,
      offset: params.offset,
      emails: result.emails,
      hasMore: result.total > params.offset + result.emails.length,
      ...(result.total > params.offset + result.emails.length
        ? { nextOffset: params.offset + result.emails.length }
        : {}),
    };

    return textResult(truncateIfNeeded(JSON.stringify(output, null, 2)));
  } catch (error) {
    return errorResult(`Error listing emails: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleGetEmail(params: { account_name: string; mailbox: string; uid: number }) {
  try {
    const account = requireAccount(params.account_name);
    const email = await imap.getEmailContent(account, params.mailbox, params.uid);
    return textResult(truncateIfNeeded(JSON.stringify(email, null, 2)));
  } catch (error) {
    return errorResult(`Error getting email: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Email Operations ───────────────────────────────────────────

export async function handleMoveEmails(params: {
  account_name: string;
  source_mailbox: string;
  uids: number[];
  destination_mailbox: string;
}) {
  try {
    const account = requireAccount(params.account_name);
    const result = await imap.moveEmails(
      account,
      params.source_mailbox,
      params.uids,
      params.destination_mailbox
    );
    return textResult(
      `Moved ${result.moved} email(s) from '${params.source_mailbox}' to '${params.destination_mailbox}'.`
    );
  } catch (error) {
    return errorResult(`Error moving emails: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleCopyEmails(params: {
  account_name: string;
  source_mailbox: string;
  uids: number[];
  destination_mailbox: string;
}) {
  try {
    const account = requireAccount(params.account_name);
    const result = await imap.copyEmails(
      account,
      params.source_mailbox,
      params.uids,
      params.destination_mailbox
    );
    return textResult(
      `Copied ${result.copied} email(s) from '${params.source_mailbox}' to '${params.destination_mailbox}'.`
    );
  } catch (error) {
    return errorResult(`Error copying emails: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleFlagEmails(params: {
  account_name: string;
  mailbox: string;
  uids: number[];
  flags: string[];
  action: "add" | "remove" | "set";
}) {
  try {
    const account = requireAccount(params.account_name);
    const result = await imap.setEmailFlags(
      account,
      params.mailbox,
      params.uids,
      params.flags,
      params.action
    );
    return textResult(
      `Updated flags on ${result.updated} email(s). Action: ${params.action}, Flags: ${params.flags.join(", ")}`
    );
  } catch (error) {
    return errorResult(`Error updating flags: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleMarkRead(params: {
  account_name: string;
  mailbox: string;
  uids: number[];
  read: boolean;
}) {
  try {
    const account = requireAccount(params.account_name);
    const action = params.read ? "add" : "remove";
    const result = await imap.setEmailFlags(
      account,
      params.mailbox,
      params.uids,
      ["\\Seen"],
      action
    );
    return textResult(
      `Marked ${result.updated} email(s) as ${params.read ? "read" : "unread"}.`
    );
  } catch (error) {
    return errorResult(`Error marking emails: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleDeleteEmails(params: {
  account_name: string;
  mailbox: string;
  uids: number[];
}) {
  try {
    const account = requireAccount(params.account_name);
    const result = await imap.deleteEmails(account, params.mailbox, params.uids);
    return textResult(`Deleted ${result.deleted} email(s) from '${params.mailbox}'.`);
  } catch (error) {
    return errorResult(`Error deleting emails: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Send / Reply ───────────────────────────────────────────────

export async function handleSendEmail(params: {
  account_name: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  html: boolean;
  in_reply_to?: string;
  references?: string;
}) {
  try {
    const account = requireAccount(params.account_name);
    const result = await smtpSend(account, {
      to: params.to,
      cc: params.cc,
      bcc: params.bcc,
      subject: params.subject,
      text: params.html ? undefined : params.body,
      html: params.html ? params.body : undefined,
      inReplyTo: params.in_reply_to,
      references: params.references,
    });
    return textResult(JSON.stringify(result, null, 2));
  } catch (error) {
    return errorResult(`Error sending email: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Attachment ─────────────────────────────────────────────────

export async function handleDownloadAttachment(params: {
  account_name: string;
  mailbox: string;
  uid: number;
  part_id: string;
  save_path: string;
}) {
  try {
    const account = requireAccount(params.account_name);
    const result = await imap.downloadAttachment(
      account,
      params.mailbox,
      params.uid,
      params.part_id
    );
    await writeFile(params.save_path, result.content);
    return textResult(
      `Attachment saved: ${result.filename} (${result.contentType}, ${result.content.length} bytes) -> ${params.save_path}`
    );
  } catch (error) {
    return errorResult(`Error downloading attachment: ${error instanceof Error ? error.message : String(error)}`);
  }
}

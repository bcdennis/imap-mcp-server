/**
 * IMAP client service using imapflow.
 * Manages connections and provides high-level IMAP operations.
 */

import { ImapFlow, type ImapFlowOptions } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import { IMAP_TIMEOUT } from "../constants.js";
import type {
  AccountConfig,
  MailboxInfo,
  EmailMetadata,
  EmailContent,
  AttachmentInfo,
} from "../types.js";

/**
 * Creates a connected ImapFlow client for an account.
 */
async function createClient(account: AccountConfig): Promise<ImapFlow> {
  const config: ImapFlowOptions = {
    host: account.imap.host,
    port: account.imap.port,
    secure: account.imap.secure,
    auth: {
      user: account.imap.user,
      pass: account.imap.pass,
    },
    logger: false,
    emitLogs: false,
  };

  const client = new ImapFlow(config);
  await client.connect();
  return client;
}

/**
 * Execute an operation with a temporary IMAP connection.
 * Automatically connects and disconnects.
 */
export async function withImapClient<T>(
  account: AccountConfig,
  operation: (client: ImapFlow) => Promise<T>
): Promise<T> {
  const client = await createClient(account);
  try {
    return await operation(client);
  } finally {
    await client.logout().catch(() => {});
  }
}

/**
 * List all mailboxes (folders) for an account.
 */
export async function listMailboxes(account: AccountConfig): Promise<MailboxInfo[]> {
  return withImapClient(account, async (client) => {
    const mailboxes = await client.list();
    return mailboxes.map((mb) => ({
      path: mb.path,
      name: mb.name,
      delimiter: mb.delimiter,
      listed: mb.listed,
      subscribed: mb.subscribed,
      specialUse: mb.specialUse || undefined,
      messages: mb.status?.messages,
      unseen: mb.status?.unseen,
    }));
  });
}

/**
 * Get mailbox status (message count, unseen, etc.).
 */
export async function getMailboxStatus(
  account: AccountConfig,
  mailbox: string
): Promise<{ messages: number; unseen: number; recent: number }> {
  return withImapClient(account, async (client) => {
    const status = await client.status(mailbox, {
      messages: true,
      unseen: true,
      recent: true,
    });
    return {
      messages: status.messages ?? 0,
      unseen: status.unseen ?? 0,
      recent: status.recent ?? 0,
    };
  });
}

/**
 * Create a new mailbox (folder).
 */
export async function createMailbox(
  account: AccountConfig,
  path: string
): Promise<boolean> {
  return withImapClient(account, async (client) => {
    const result = await client.mailboxCreate(path);
    return !!result;
  });
}

/**
 * Rename a mailbox (folder).
 */
export async function renameMailbox(
  account: AccountConfig,
  oldPath: string,
  newPath: string
): Promise<boolean> {
  return withImapClient(account, async (client) => {
    const result = await client.mailboxRename(oldPath, newPath);
    return !!result;
  });
}

/**
 * Delete a mailbox (folder).
 */
export async function deleteMailbox(
  account: AccountConfig,
  path: string
): Promise<boolean> {
  return withImapClient(account, async (client) => {
    const result = await client.mailboxDelete(path);
    return !!result;
  });
}

/**
 * Format an address object to a display string.
 */
function formatAddress(addr: { name?: string; address?: string }): string {
  if (addr.name && addr.address) {
    return `${addr.name} <${addr.address}>`;
  }
  return addr.address || addr.name || "";
}

/**
 * Format an array of address objects.
 */
function formatAddresses(addrs: Array<{ name?: string; address?: string }> | undefined): string[] {
  if (!addrs) return [];
  return addrs.map(formatAddress);
}

/**
 * List emails in a mailbox with optional filtering and pagination.
 */
export async function listEmails(
  account: AccountConfig,
  mailbox: string,
  options: {
    limit: number;
    offset: number;
    sort?: "date_asc" | "date_desc";
    seen?: boolean;
    flagged?: boolean;
    since?: Date;
    before?: Date;
    from?: string;
    subject?: string;
  }
): Promise<{ total: number; emails: EmailMetadata[] }> {
  return withImapClient(account, async (client) => {
    const lock = await client.getMailboxLock(mailbox);
    try {
      // Build search query
      const searchQuery: Record<string, unknown> = {};
      if (options.seen === true) searchQuery.seen = true;
      if (options.seen === false) searchQuery.unseen = true;
      if (options.flagged === true) searchQuery.flagged = true;
      if (options.flagged === false) searchQuery.unflagged = true;
      if (options.since) searchQuery.since = options.since;
      if (options.before) searchQuery.before = options.before;
      if (options.from) searchQuery.from = options.from;
      if (options.subject) searchQuery.subject = options.subject;

      // Default to all messages if no filters specified
      if (Object.keys(searchQuery).length === 0) {
        searchQuery.all = true;
      }

      // Search for matching UIDs
      const searchResult = await client.search(searchQuery, { uid: true });
      // search() can return false if no results, or number[]
      const uids: number[] = Array.isArray(searchResult) ? searchResult : [];
      const total = uids.length;

      if (total === 0) {
        return { total: 0, emails: [] };
      }

      // Sort UIDs (default newest first)
      const sortedUids =
        options.sort === "date_asc" ? uids.sort((a: number, b: number) => a - b) : uids.sort((a: number, b: number) => b - a);

      // Apply pagination
      const pagedUids = sortedUids.slice(options.offset, options.offset + options.limit);

      if (pagedUids.length === 0) {
        return { total, emails: [] };
      }

      // Fetch message metadata
      const emails: EmailMetadata[] = [];
      const uidSet = pagedUids.join(",");

      for await (const msg of client.fetch(uidSet, {
        envelope: true,
        flags: true,
        size: true,
        bodyStructure: true,
      }, { uid: true })) {
        const attachments = extractAttachmentInfo(msg.bodyStructure);

        emails.push({
          uid: msg.uid,
          messageId: msg.envelope?.messageId || null,
          subject: msg.envelope?.subject || "(no subject)",
          from: msg.envelope?.from?.[0]
            ? formatAddress(msg.envelope.from[0])
            : "(unknown)",
          to: formatAddresses(msg.envelope?.to),
          cc: formatAddresses(msg.envelope?.cc),
          bcc: formatAddresses(msg.envelope?.bcc),
          date: msg.envelope?.date?.toISOString() || "",
          flags: Array.from(msg.flags || []),
          size: msg.size || 0,
          hasAttachments: attachments.length > 0,
          attachments,
        });
      }

      return { total, emails };
    } finally {
      lock.release();
    }
  });
}

/**
 * Extract attachment info from body structure.
 */
function extractAttachmentInfo(bodyStructure: unknown): AttachmentInfo[] {
  const attachments: AttachmentInfo[] = [];
  if (!bodyStructure) return attachments;

  function walk(part: Record<string, unknown>, partId: string = "1"): void {
    if (!part) return;
    const childNodes = part.childNodes as Record<string, unknown>[] | undefined;
    if (childNodes && Array.isArray(childNodes)) {
      childNodes.forEach((child, i) => walk(child, `${partId}.${i + 1}`));
      return;
    }
    const disposition = part.disposition as string | undefined;
    const type = part.type as string | undefined;
    if (
      disposition === "attachment" ||
      disposition === "inline" ||
      (type && !type.startsWith("text/") && !type.startsWith("multipart/"))
    ) {
      const params = part.dispositionParameters as Record<string, string> | undefined;
      const filename =
        params?.filename ||
        (part.parameters as Record<string, string> | undefined)?.name ||
        `attachment_${partId}`;
      attachments.push({
        filename: filename as string,
        contentType: (type as string) || "application/octet-stream",
        size: (part.size as number) || 0,
        partId: (part.part as string) || partId,
      });
    }
  }

  walk(bodyStructure as Record<string, unknown>);
  return attachments;
}

/**
 * Get full email content by UID.
 */
export async function getEmailContent(
  account: AccountConfig,
  mailbox: string,
  uid: number
): Promise<EmailContent> {
  return withImapClient(account, async (client) => {
    const lock = await client.getMailboxLock(mailbox);
    try {
      const msg = await client.fetchOne(String(uid), {
        envelope: true,
        flags: true,
        size: true,
        bodyStructure: true,
        source: true,
      }, { uid: true });

      if (!msg) {
        throw new Error(`Email with UID ${uid} not found`);
      }

      // Parse the full message source
      if (!msg.source) {
        throw new Error(`Could not fetch source for email UID ${uid}`);
      }
      const parsed = await simpleParser(msg.source) as ParsedMail;
      const attachments = extractAttachmentInfo(msg.bodyStructure);

      return {
        uid: msg.uid,
        messageId: msg.envelope?.messageId || null,
        subject: msg.envelope?.subject || "(no subject)",
        from: msg.envelope?.from?.[0]
          ? formatAddress(msg.envelope.from[0])
          : "(unknown)",
        to: formatAddresses(msg.envelope?.to),
        cc: formatAddresses(msg.envelope?.cc),
        bcc: formatAddresses(msg.envelope?.bcc),
        date: msg.envelope?.date?.toISOString() || "",
        flags: Array.from(msg.flags || []),
        size: msg.size || 0,
        hasAttachments: attachments.length > 0,
        attachments,
        textBody: parsed.text || null,
        htmlBody: parsed.html || null,
        references:
          typeof parsed.references === "string"
            ? parsed.references
            : Array.isArray(parsed.references)
              ? parsed.references.join(" ")
              : null,
        inReplyTo: parsed.inReplyTo || null,
      };
    } finally {
      lock.release();
    }
  });
}

/**
 * Move emails to a different mailbox.
 */
export async function moveEmails(
  account: AccountConfig,
  sourceMailbox: string,
  uids: number[],
  destinationMailbox: string
): Promise<{ moved: number }> {
  return withImapClient(account, async (client) => {
    const lock = await client.getMailboxLock(sourceMailbox);
    try {
      const uidSet = uids.join(",");
      const result = await client.messageMove(uidSet, destinationMailbox, { uid: true });
      return { moved: result && typeof result === "object" && "uidMap" in result ? uids.length : 0 };
    } finally {
      lock.release();
    }
  });
}

/**
 * Copy emails to a different mailbox.
 */
export async function copyEmails(
  account: AccountConfig,
  sourceMailbox: string,
  uids: number[],
  destinationMailbox: string
): Promise<{ copied: number }> {
  return withImapClient(account, async (client) => {
    const lock = await client.getMailboxLock(sourceMailbox);
    try {
      const uidSet = uids.join(",");
      const result = await client.messageCopy(uidSet, destinationMailbox, { uid: true });
      return { copied: result && typeof result === "object" && "uidMap" in result ? uids.length : 0 };
    } finally {
      lock.release();
    }
  });
}

/**
 * Set or remove flags on emails.
 */
export async function setEmailFlags(
  account: AccountConfig,
  mailbox: string,
  uids: number[],
  flags: string[],
  action: "add" | "remove" | "set"
): Promise<{ updated: number }> {
  return withImapClient(account, async (client) => {
    const lock = await client.getMailboxLock(mailbox);
    try {
      const uidSet = uids.join(",");

      if (action === "add") {
        await client.messageFlagsAdd(uidSet, flags, { uid: true });
      } else if (action === "remove") {
        await client.messageFlagsRemove(uidSet, flags, { uid: true });
      } else {
        await client.messageFlagsSet(uidSet, flags, { uid: true });
      }

      return { updated: uids.length };
    } finally {
      lock.release();
    }
  });
}

/**
 * Delete emails (move to Trash or mark as deleted).
 */
export async function deleteEmails(
  account: AccountConfig,
  mailbox: string,
  uids: number[]
): Promise<{ deleted: number }> {
  return withImapClient(account, async (client) => {
    const lock = await client.getMailboxLock(mailbox);
    try {
      const uidSet = uids.join(",");
      await client.messageDelete(uidSet, { uid: true });
      return { deleted: uids.length };
    } finally {
      lock.release();
    }
  });
}

/**
 * Download an attachment by UID and part ID.
 */
export async function downloadAttachment(
  account: AccountConfig,
  mailbox: string,
  uid: number,
  partId: string
): Promise<{ content: Buffer; filename: string; contentType: string }> {
  return withImapClient(account, async (client) => {
    const lock = await client.getMailboxLock(mailbox);
    try {
      const { content, meta } = await client.download(String(uid), partId, { uid: true });

      const chunks: Buffer[] = [];
      for await (const chunk of content) {
        chunks.push(Buffer.from(chunk));
      }

      return {
        content: Buffer.concat(chunks),
        filename: meta.filename || `attachment_${partId}`,
        contentType: meta.contentType || "application/octet-stream",
      };
    } finally {
      lock.release();
    }
  });
}

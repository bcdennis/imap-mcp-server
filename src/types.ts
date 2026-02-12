/**
 * Type definitions for the IMAP MCP Server.
 */

export interface AccountConfig {
  name: string;
  fullName: string;
  email: string;
  imap: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
  };
}

export interface MailboxInfo {
  path: string;
  name: string;
  delimiter: string;
  listed: boolean;
  subscribed: boolean;
  specialUse?: string;
  messages?: number;
  unseen?: number;
}

export interface EmailMetadata {
  uid: number;
  messageId: string | null;
  subject: string;
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  date: string;
  flags: string[];
  size: number;
  hasAttachments: boolean;
  attachments: AttachmentInfo[];
}

export interface AttachmentInfo {
  filename: string;
  contentType: string;
  size: number;
  partId: string;
}

export interface EmailContent extends EmailMetadata {
  textBody: string | null;
  htmlBody: string | null;
  references: string | null;
  inReplyTo: string | null;
}

export interface PaginatedResult<T> {
  total: number;
  count: number;
  offset: number;
  items: T[];
  hasMore: boolean;
  nextOffset?: number;
}

export enum ResponseFormat {
  MARKDOWN = "markdown",
  JSON = "json",
}

export enum EmailFlag {
  SEEN = "\\Seen",
  FLAGGED = "\\Flagged",
  ANSWERED = "\\Answered",
  DELETED = "\\Deleted",
  DRAFT = "\\Draft",
}

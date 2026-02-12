import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AccountConfig } from "./types.js";

const mockAccount: AccountConfig = {
  name: "test",
  fullName: "Test User",
  email: "test@example.com",
  imap: { host: "imap.example.com", port: 993, secure: true, user: "test", pass: "pass" },
  smtp: { host: "smtp.example.com", port: 465, secure: true, user: "test", pass: "pass" },
};

// Mock dependencies
vi.mock("./helpers.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./helpers.js")>();
  return {
    ...actual,
    requireAccount: vi.fn(),
  };
});

vi.mock("./services/config.js", () => ({
  listAccounts: vi.fn(),
  getAccount: vi.fn(),
}));

vi.mock("./services/imap-client.js", () => ({
  listMailboxes: vi.fn(),
  getMailboxStatus: vi.fn(),
  createMailbox: vi.fn(),
  renameMailbox: vi.fn(),
  deleteMailbox: vi.fn(),
  listEmails: vi.fn(),
  getEmailContent: vi.fn(),
  moveEmails: vi.fn(),
  copyEmails: vi.fn(),
  setEmailFlags: vi.fn(),
  deleteEmails: vi.fn(),
  downloadAttachment: vi.fn(),
}));

vi.mock("./services/smtp-client.js", () => ({
  sendEmail: vi.fn(),
}));

vi.mock("fs/promises", () => ({
  writeFile: vi.fn(),
}));

import { requireAccount } from "./helpers.js";
import { listAccounts } from "./services/config.js";
import * as imap from "./services/imap-client.js";
import { sendEmail as smtpSend } from "./services/smtp-client.js";
import { writeFile } from "fs/promises";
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

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireAccount).mockReturnValue(mockAccount);
});

// ─── Account Handlers ───────────────────────────────────────────

describe("handleListAccounts", () => {
  it("returns account list as JSON", async () => {
    vi.mocked(listAccounts).mockReturnValue([
      { name: "test", email: "test@example.com", fullName: "Test User" },
    ]);

    const result = await handleListAccounts();
    expect(result).not.toHaveProperty("isError");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].name).toBe("test");
  });

  it("returns error when no accounts", async () => {
    vi.mocked(listAccounts).mockReturnValue([]);

    const result = await handleListAccounts();
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("No email accounts configured");
  });
});

// ─── Mailbox Handlers ───────────────────────────────────────────

describe("handleListMailboxes", () => {
  it("returns mailbox list", async () => {
    vi.mocked(imap.listMailboxes).mockResolvedValue([
      { path: "INBOX", name: "INBOX", delimiter: "/", listed: true, subscribed: true },
    ]);

    const result = await handleListMailboxes({ account_name: "test" });
    expect(result).not.toHaveProperty("isError");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed[0].path).toBe("INBOX");
  });

  it("returns error when account not found", async () => {
    vi.mocked(requireAccount).mockImplementation(() => {
      throw new Error("Account 'bad' not found. Available accounts: test");
    });

    const result = await handleListMailboxes({ account_name: "bad" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Account 'bad' not found");
  });
});

describe("handleGetMailboxStatus", () => {
  it("returns status", async () => {
    vi.mocked(imap.getMailboxStatus).mockResolvedValue({ messages: 10, unseen: 3, recent: 1 });

    const result = await handleGetMailboxStatus({ account_name: "test", mailbox: "INBOX" });
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.messages).toBe(10);
  });
});

describe("handleCreateMailbox", () => {
  it("returns success message", async () => {
    vi.mocked(imap.createMailbox).mockResolvedValue(true);

    const result = await handleCreateMailbox({ account_name: "test", path: "Archive" });
    expect(result.content[0].text).toContain("created successfully");
  });
});

describe("handleRenameMailbox", () => {
  it("returns success message", async () => {
    vi.mocked(imap.renameMailbox).mockResolvedValue(true);

    const result = await handleRenameMailbox({
      account_name: "test",
      old_path: "Old",
      new_path: "New",
    });
    expect(result.content[0].text).toContain("renamed from 'Old' to 'New'");
  });
});

describe("handleDeleteMailbox", () => {
  it("returns success message", async () => {
    vi.mocked(imap.deleteMailbox).mockResolvedValue(true);

    const result = await handleDeleteMailbox({ account_name: "test", path: "Trash" });
    expect(result.content[0].text).toContain("deleted");
  });
});

// ─── Email Listing Handlers ─────────────────────────────────────

describe("handleListEmails", () => {
  it("converts date strings to Date objects", async () => {
    vi.mocked(imap.listEmails).mockResolvedValue({ total: 0, emails: [] });

    await handleListEmails({
      account_name: "test",
      mailbox: "INBOX",
      limit: 20,
      offset: 0,
      sort: "date_desc",
      since: "2025-01-01",
      before: "2025-12-31",
    });

    expect(imap.listEmails).toHaveBeenCalledWith(
      mockAccount,
      "INBOX",
      expect.objectContaining({
        since: expect.any(Date),
        before: expect.any(Date),
      })
    );
  });

  it("includes hasMore and nextOffset in output", async () => {
    vi.mocked(imap.listEmails).mockResolvedValue({
      total: 50,
      emails: [{ uid: 1 } as any],
    });

    const result = await handleListEmails({
      account_name: "test",
      mailbox: "INBOX",
      limit: 1,
      offset: 0,
      sort: "date_desc",
    });

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.hasMore).toBe(true);
    expect(parsed.nextOffset).toBe(1);
  });

  it("omits nextOffset when no more results", async () => {
    vi.mocked(imap.listEmails).mockResolvedValue({
      total: 1,
      emails: [{ uid: 1 } as any],
    });

    const result = await handleListEmails({
      account_name: "test",
      mailbox: "INBOX",
      limit: 20,
      offset: 0,
      sort: "date_desc",
    });

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.hasMore).toBe(false);
    expect(parsed.nextOffset).toBeUndefined();
  });

  it("returns error on service failure", async () => {
    vi.mocked(imap.listEmails).mockRejectedValue(new Error("connection failed"));

    const result = await handleListEmails({
      account_name: "test",
      mailbox: "INBOX",
      limit: 20,
      offset: 0,
      sort: "date_desc",
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("connection failed");
  });
});

describe("handleGetEmail", () => {
  it("returns email content", async () => {
    vi.mocked(imap.getEmailContent).mockResolvedValue({
      uid: 42,
      subject: "Test",
      textBody: "Hello",
    } as any);

    const result = await handleGetEmail({ account_name: "test", mailbox: "INBOX", uid: 42 });
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.uid).toBe(42);
  });
});

// ─── Email Operation Handlers ───────────────────────────────────

describe("handleMoveEmails", () => {
  it("returns move count", async () => {
    vi.mocked(imap.moveEmails).mockResolvedValue({ moved: 3 });

    const result = await handleMoveEmails({
      account_name: "test",
      source_mailbox: "INBOX",
      uids: [1, 2, 3],
      destination_mailbox: "Archive",
    });

    expect(result.content[0].text).toContain("Moved 3 email(s)");
  });
});

describe("handleCopyEmails", () => {
  it("returns copy count", async () => {
    vi.mocked(imap.copyEmails).mockResolvedValue({ copied: 2 });

    const result = await handleCopyEmails({
      account_name: "test",
      source_mailbox: "INBOX",
      uids: [1, 2],
      destination_mailbox: "Backup",
    });

    expect(result.content[0].text).toContain("Copied 2 email(s)");
  });
});

describe("handleFlagEmails", () => {
  it("returns update count", async () => {
    vi.mocked(imap.setEmailFlags).mockResolvedValue({ updated: 1 });

    const result = await handleFlagEmails({
      account_name: "test",
      mailbox: "INBOX",
      uids: [1],
      flags: ["\\Seen"],
      action: "add",
    });

    expect(result.content[0].text).toContain("Updated flags on 1 email(s)");
  });
});

describe("handleMarkRead", () => {
  it("marks as read", async () => {
    vi.mocked(imap.setEmailFlags).mockResolvedValue({ updated: 2 });

    const result = await handleMarkRead({
      account_name: "test",
      mailbox: "INBOX",
      uids: [1, 2],
      read: true,
    });

    expect(result.content[0].text).toContain("Marked 2 email(s) as read");
    expect(imap.setEmailFlags).toHaveBeenCalledWith(
      mockAccount,
      "INBOX",
      [1, 2],
      ["\\Seen"],
      "add"
    );
  });

  it("marks as unread", async () => {
    vi.mocked(imap.setEmailFlags).mockResolvedValue({ updated: 1 });

    const result = await handleMarkRead({
      account_name: "test",
      mailbox: "INBOX",
      uids: [1],
      read: false,
    });

    expect(result.content[0].text).toContain("as unread");
    expect(imap.setEmailFlags).toHaveBeenCalledWith(
      mockAccount,
      "INBOX",
      [1],
      ["\\Seen"],
      "remove"
    );
  });
});

describe("handleDeleteEmails", () => {
  it("returns delete count", async () => {
    vi.mocked(imap.deleteEmails).mockResolvedValue({ deleted: 5 });

    const result = await handleDeleteEmails({
      account_name: "test",
      mailbox: "INBOX",
      uids: [1, 2, 3, 4, 5],
    });

    expect(result.content[0].text).toContain("Deleted 5 email(s)");
  });
});

// ─── Send Handler ───────────────────────────────────────────────

describe("handleSendEmail", () => {
  it("routes plain text body to text field", async () => {
    vi.mocked(smtpSend).mockResolvedValue({
      messageId: "<msg@test>",
      accepted: ["user@example.com"],
      rejected: [],
    });

    await handleSendEmail({
      account_name: "test",
      to: ["user@example.com"],
      subject: "Test",
      body: "Hello",
      html: false,
    });

    expect(smtpSend).toHaveBeenCalledWith(
      mockAccount,
      expect.objectContaining({
        text: "Hello",
        html: undefined,
      })
    );
  });

  it("routes HTML body to html field", async () => {
    vi.mocked(smtpSend).mockResolvedValue({
      messageId: "<msg@test>",
      accepted: [],
      rejected: [],
    });

    await handleSendEmail({
      account_name: "test",
      to: ["user@example.com"],
      subject: "Test",
      body: "<p>HTML</p>",
      html: true,
    });

    expect(smtpSend).toHaveBeenCalledWith(
      mockAccount,
      expect.objectContaining({
        text: undefined,
        html: "<p>HTML</p>",
      })
    );
  });

  it("returns error on send failure", async () => {
    vi.mocked(smtpSend).mockRejectedValue(new Error("SMTP failed"));

    const result = await handleSendEmail({
      account_name: "test",
      to: ["user@example.com"],
      subject: "Test",
      body: "Hello",
      html: false,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("SMTP failed");
  });
});

// ─── Attachment Handler ─────────────────────────────────────────

describe("handleDownloadAttachment", () => {
  it("downloads and writes file", async () => {
    vi.mocked(imap.downloadAttachment).mockResolvedValue({
      content: Buffer.from("data"),
      filename: "test.txt",
      contentType: "text/plain",
    });

    const result = await handleDownloadAttachment({
      account_name: "test",
      mailbox: "INBOX",
      uid: 1,
      part_id: "2",
      save_path: "/tmp/test.txt",
    });

    expect(writeFile).toHaveBeenCalledWith("/tmp/test.txt", Buffer.from("data"));
    expect(result.content[0].text).toContain("test.txt");
    expect(result.content[0].text).toContain("text/plain");
    expect(result.content[0].text).toContain("4 bytes");
  });

  it("returns error on download failure", async () => {
    vi.mocked(imap.downloadAttachment).mockRejectedValue(new Error("not found"));

    const result = await handleDownloadAttachment({
      account_name: "test",
      mailbox: "INBOX",
      uid: 1,
      part_id: "2",
      save_path: "/tmp/test.txt",
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("not found");
  });
});

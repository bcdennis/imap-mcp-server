import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AccountConfig } from "../types.js";

// Create mock client at module level
const mockClient = {
  connect: vi.fn(),
  logout: vi.fn(),
  list: vi.fn(),
  status: vi.fn(),
  mailboxCreate: vi.fn(),
  mailboxRename: vi.fn(),
  mailboxDelete: vi.fn(),
  getMailboxLock: vi.fn(),
  search: vi.fn(),
  fetch: vi.fn(),
  fetchOne: vi.fn(),
  messageMove: vi.fn(),
  messageCopy: vi.fn(),
  messageFlagsAdd: vi.fn(),
  messageFlagsRemove: vi.fn(),
  messageFlagsSet: vi.fn(),
  messageDelete: vi.fn(),
  download: vi.fn(),
};

// Mock imapflow
vi.mock("imapflow", () => ({
  ImapFlow: vi.fn(() => mockClient),
}));

// Mock mailparser
vi.mock("mailparser", () => ({
  simpleParser: vi.fn(),
}));

import {
  withImapClient,
  listMailboxes,
  getMailboxStatus,
  createMailbox,
  renameMailbox,
  deleteMailbox,
  listEmails,
  getEmailContent,
  moveEmails,
  copyEmails,
  setEmailFlags,
  deleteEmails,
  downloadAttachment,
} from "./imap-client.js";
import { simpleParser } from "mailparser";

const testAccount: AccountConfig = {
  name: "test",
  fullName: "Test User",
  email: "test@example.com",
  imap: {
    host: "imap.example.com",
    port: 993,
    secure: true,
    user: "test",
    pass: "secret",
  },
  smtp: {
    host: "smtp.example.com",
    port: 465,
    secure: true,
    user: "test",
    pass: "secret",
  },
};

const mockLock = { release: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  mockClient.connect.mockResolvedValue(undefined);
  mockClient.logout.mockResolvedValue(undefined);
  mockClient.getMailboxLock.mockResolvedValue(mockLock);
});

describe("withImapClient", () => {
  it("connects, runs operation, and logs out", async () => {
    const result = await withImapClient(testAccount, async () => "result");
    expect(mockClient.connect).toHaveBeenCalled();
    expect(mockClient.logout).toHaveBeenCalled();
    expect(result).toBe("result");
  });

  it("logs out even when operation throws", async () => {
    await expect(
      withImapClient(testAccount, async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");
    expect(mockClient.logout).toHaveBeenCalled();
  });
});

describe("listMailboxes", () => {
  it("maps mailbox list results", async () => {
    mockClient.list.mockResolvedValue([
      {
        path: "INBOX",
        name: "INBOX",
        delimiter: "/",
        listed: true,
        subscribed: true,
        specialUse: "\\Inbox",
        status: { messages: 10, unseen: 3 },
      },
      {
        path: "Sent",
        name: "Sent",
        delimiter: "/",
        listed: true,
        subscribed: false,
        specialUse: "",
        status: null,
      },
    ]);

    const result = await listMailboxes(testAccount);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      path: "INBOX",
      name: "INBOX",
      delimiter: "/",
      listed: true,
      subscribed: true,
      specialUse: "\\Inbox",
      messages: 10,
      unseen: 3,
    });
    expect(result[1].specialUse).toBeUndefined();
    expect(result[1].messages).toBeUndefined();
  });
});

describe("getMailboxStatus", () => {
  it("returns status with defaults for null values", async () => {
    mockClient.status.mockResolvedValue({
      messages: 5,
      unseen: null,
      recent: null,
    });

    const result = await getMailboxStatus(testAccount, "INBOX");
    expect(result).toEqual({ messages: 5, unseen: 0, recent: 0 });
    expect(mockClient.status).toHaveBeenCalledWith("INBOX", {
      messages: true,
      unseen: true,
      recent: true,
    });
  });
});

describe("createMailbox", () => {
  it("creates mailbox and returns true", async () => {
    mockClient.mailboxCreate.mockResolvedValue({ path: "Archive" });

    const result = await createMailbox(testAccount, "Archive");
    expect(result).toBe(true);
    expect(mockClient.mailboxCreate).toHaveBeenCalledWith("Archive");
  });
});

describe("renameMailbox", () => {
  it("renames mailbox", async () => {
    mockClient.mailboxRename.mockResolvedValue({ path: "New" });

    const result = await renameMailbox(testAccount, "Old", "New");
    expect(result).toBe(true);
    expect(mockClient.mailboxRename).toHaveBeenCalledWith("Old", "New");
  });
});

describe("deleteMailbox", () => {
  it("deletes mailbox", async () => {
    mockClient.mailboxDelete.mockResolvedValue({ path: "Trash" });

    const result = await deleteMailbox(testAccount, "Trash");
    expect(result).toBe(true);
    expect(mockClient.mailboxDelete).toHaveBeenCalledWith("Trash");
  });
});

describe("listEmails", () => {
  it("returns empty result for no matching UIDs", async () => {
    mockClient.search.mockResolvedValue([]);

    const result = await listEmails(testAccount, "INBOX", {
      limit: 20,
      offset: 0,
    });
    expect(result).toEqual({ total: 0, emails: [] });
  });

  it("builds search query from options", async () => {
    mockClient.search.mockResolvedValue([]);

    const since = new Date("2025-01-01");
    const before = new Date("2025-12-31");

    await listEmails(testAccount, "INBOX", {
      limit: 20,
      offset: 0,
      seen: true,
      flagged: false,
      since,
      before,
      from: "john@example.com",
      subject: "test",
    });

    expect(mockClient.search).toHaveBeenCalledWith(
      {
        seen: true,
        unflagged: true,
        since,
        before,
        from: "john@example.com",
        subject: "test",
      },
      { uid: true }
    );
  });

  it("uses {all: true} when no filters specified", async () => {
    mockClient.search.mockResolvedValue([]);

    await listEmails(testAccount, "INBOX", { limit: 20, offset: 0 });

    expect(mockClient.search).toHaveBeenCalledWith({ all: true }, { uid: true });
  });

  it("sorts UIDs descending by default and paginates", async () => {
    mockClient.search.mockResolvedValue([1, 2, 3, 4, 5]);

    const messages = [
      {
        uid: 5,
        envelope: {
          messageId: "<5@test>",
          subject: "Email 5",
          from: [{ name: "Sender", address: "sender@test.com" }],
          to: [{ address: "me@test.com" }],
          cc: [],
          bcc: [],
          date: new Date("2025-06-01"),
        },
        flags: new Set(["\\Seen"]),
        size: 1000,
        bodyStructure: null,
      },
      {
        uid: 4,
        envelope: {
          messageId: "<4@test>",
          subject: "Email 4",
          from: [{ address: "other@test.com" }],
          to: [],
          cc: undefined,
          bcc: undefined,
          date: new Date("2025-05-01"),
        },
        flags: new Set(),
        size: 500,
        bodyStructure: null,
      },
    ];

    mockClient.fetch.mockReturnValue({
      [Symbol.asyncIterator]: () => {
        let i = 0;
        return {
          next: () => {
            if (i < messages.length) {
              return Promise.resolve({ value: messages[i++], done: false });
            }
            return Promise.resolve({ value: undefined, done: true });
          },
        };
      },
    });

    const result = await listEmails(testAccount, "INBOX", {
      limit: 2,
      offset: 0,
    });

    expect(result.total).toBe(5);
    expect(result.emails).toHaveLength(2);
    expect(mockClient.fetch).toHaveBeenCalledWith(
      "5,4",
      expect.objectContaining({ envelope: true, flags: true }),
      { uid: true }
    );
  });

  it("sorts ascending when specified", async () => {
    mockClient.search.mockResolvedValue([3, 1, 2]);
    mockClient.fetch.mockReturnValue({
      [Symbol.asyncIterator]: () => ({
        next: () => Promise.resolve({ value: undefined, done: true }),
      }),
    });

    await listEmails(testAccount, "INBOX", {
      limit: 10,
      offset: 0,
      sort: "date_asc",
    });

    expect(mockClient.fetch).toHaveBeenCalledWith(
      "1,2,3",
      expect.any(Object),
      { uid: true }
    );
  });

  it("returns empty emails when offset exceeds total", async () => {
    mockClient.search.mockResolvedValue([1, 2, 3]);

    const result = await listEmails(testAccount, "INBOX", {
      limit: 20,
      offset: 100,
    });

    expect(result.total).toBe(3);
    expect(result.emails).toEqual([]);
  });

  it("releases lock even on error", async () => {
    mockClient.search.mockRejectedValue(new Error("search failed"));

    await expect(
      listEmails(testAccount, "INBOX", { limit: 20, offset: 0 })
    ).rejects.toThrow("search failed");

    expect(mockLock.release).toHaveBeenCalled();
  });
});

describe("getEmailContent", () => {
  it("fetches and parses email content", async () => {
    const mockSource = Buffer.from("raw email");
    mockClient.fetchOne.mockResolvedValue({
      uid: 42,
      envelope: {
        messageId: "<42@test>",
        subject: "Test Subject",
        from: [{ name: "Sender", address: "sender@test.com" }],
        to: [{ address: "me@test.com" }],
        cc: [],
        bcc: [],
        date: new Date("2025-06-15"),
      },
      flags: new Set(["\\Seen"]),
      size: 2000,
      bodyStructure: null,
      source: mockSource,
    });

    vi.mocked(simpleParser).mockResolvedValue({
      text: "Hello World",
      html: "<p>Hello World</p>",
      references: "<ref1@test>",
      inReplyTo: "<reply@test>",
    } as any);

    const result = await getEmailContent(testAccount, "INBOX", 42);
    expect(result.uid).toBe(42);
    expect(result.subject).toBe("Test Subject");
    expect(result.textBody).toBe("Hello World");
    expect(result.htmlBody).toBe("<p>Hello World</p>");
    expect(result.references).toBe("<ref1@test>");
    expect(result.inReplyTo).toBe("<reply@test>");
    expect(simpleParser).toHaveBeenCalledWith(mockSource);
  });

  it("joins array references with space", async () => {
    mockClient.fetchOne.mockResolvedValue({
      uid: 1,
      envelope: { from: [], to: [], cc: [], bcc: [], date: new Date() },
      flags: new Set(),
      size: 100,
      bodyStructure: null,
      source: Buffer.from("raw"),
    });

    vi.mocked(simpleParser).mockResolvedValue({
      text: "",
      html: false,
      references: ["<ref1@test>", "<ref2@test>"],
      inReplyTo: "",
    } as any);

    const result = await getEmailContent(testAccount, "INBOX", 1);
    expect(result.references).toBe("<ref1@test> <ref2@test>");
  });

  it("throws when message not found", async () => {
    mockClient.fetchOne.mockResolvedValue(null);

    await expect(
      getEmailContent(testAccount, "INBOX", 999)
    ).rejects.toThrow("Email with UID 999 not found");
  });

  it("throws when source is missing", async () => {
    mockClient.fetchOne.mockResolvedValue({
      uid: 1,
      envelope: {},
      flags: new Set(),
      size: 100,
      bodyStructure: null,
      source: null,
    });

    await expect(
      getEmailContent(testAccount, "INBOX", 1)
    ).rejects.toThrow("Could not fetch source for email UID 1");
  });
});

describe("moveEmails", () => {
  it("moves emails and returns count", async () => {
    mockClient.messageMove.mockResolvedValue({ uidMap: new Map() });

    const result = await moveEmails(testAccount, "INBOX", [1, 2, 3], "Archive");
    expect(result.moved).toBe(3);
    expect(mockClient.messageMove).toHaveBeenCalledWith("1,2,3", "Archive", { uid: true });
  });

  it("returns 0 when result has no uidMap", async () => {
    mockClient.messageMove.mockResolvedValue(false);

    const result = await moveEmails(testAccount, "INBOX", [1], "Archive");
    expect(result.moved).toBe(0);
  });
});

describe("copyEmails", () => {
  it("copies emails and returns count", async () => {
    mockClient.messageCopy.mockResolvedValue({ uidMap: new Map() });

    const result = await copyEmails(testAccount, "INBOX", [5, 6], "Backup");
    expect(result.copied).toBe(2);
    expect(mockClient.messageCopy).toHaveBeenCalledWith("5,6", "Backup", { uid: true });
  });
});

describe("setEmailFlags", () => {
  it("adds flags", async () => {
    const result = await setEmailFlags(testAccount, "INBOX", [1], ["\\Seen"], "add");
    expect(result.updated).toBe(1);
    expect(mockClient.messageFlagsAdd).toHaveBeenCalledWith("1", ["\\Seen"], { uid: true });
  });

  it("removes flags", async () => {
    await setEmailFlags(testAccount, "INBOX", [1, 2], ["\\Flagged"], "remove");
    expect(mockClient.messageFlagsRemove).toHaveBeenCalledWith("1,2", ["\\Flagged"], { uid: true });
  });

  it("sets flags (replaces)", async () => {
    await setEmailFlags(testAccount, "INBOX", [3], ["\\Seen", "\\Flagged"], "set");
    expect(mockClient.messageFlagsSet).toHaveBeenCalledWith("3", ["\\Seen", "\\Flagged"], { uid: true });
  });
});

describe("deleteEmails", () => {
  it("deletes emails and returns count", async () => {
    const result = await deleteEmails(testAccount, "INBOX", [10, 20]);
    expect(result.deleted).toBe(2);
    expect(mockClient.messageDelete).toHaveBeenCalledWith("10,20", { uid: true });
  });
});

describe("downloadAttachment", () => {
  it("downloads and returns buffer with metadata", async () => {
    const chunks = [Buffer.from("hello"), Buffer.from(" world")];
    const readable = {
      [Symbol.asyncIterator]: () => {
        let i = 0;
        return {
          next: () => {
            if (i < chunks.length) {
              return Promise.resolve({ value: chunks[i++], done: false });
            }
            return Promise.resolve({ value: undefined, done: true });
          },
        };
      },
    };

    mockClient.download.mockResolvedValue({
      content: readable,
      meta: {
        filename: "test.txt",
        contentType: "text/plain",
      },
    });

    const result = await downloadAttachment(testAccount, "INBOX", 1, "2");
    expect(result.filename).toBe("test.txt");
    expect(result.contentType).toBe("text/plain");
    expect(result.content.toString()).toBe("hello world");
    expect(mockClient.download).toHaveBeenCalledWith("1", "2", { uid: true });
  });

  it("uses fallback filename and contentType", async () => {
    mockClient.download.mockResolvedValue({
      content: {
        [Symbol.asyncIterator]: () => ({
          next: () => Promise.resolve({ value: undefined, done: true }),
        }),
      },
      meta: {
        filename: "",
        contentType: "",
      },
    });

    const result = await downloadAttachment(testAccount, "INBOX", 1, "3");
    expect(result.filename).toBe("attachment_3");
    expect(result.contentType).toBe("application/octet-stream");
  });
});

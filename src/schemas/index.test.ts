import { describe, it, expect } from "vitest";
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
  AccountNameSchema,
  MailboxPathSchema,
  UidSchema,
  UidsSchema,
} from "./index.js";

// ─── Common Schemas ─────────────────────────────────────────────

describe("AccountNameSchema", () => {
  it("accepts valid account name", () => {
    expect(AccountNameSchema.parse("personal")).toBe("personal");
  });

  it("rejects empty string", () => {
    expect(() => AccountNameSchema.parse("")).toThrow();
  });
});

describe("MailboxPathSchema", () => {
  it("accepts valid path", () => {
    expect(MailboxPathSchema.parse("INBOX")).toBe("INBOX");
  });

  it("defaults to INBOX", () => {
    expect(MailboxPathSchema.parse(undefined)).toBe("INBOX");
  });
});

describe("UidSchema", () => {
  it("accepts positive integer", () => {
    expect(UidSchema.parse(1)).toBe(1);
  });

  it("rejects zero", () => {
    expect(() => UidSchema.parse(0)).toThrow();
  });

  it("rejects negative", () => {
    expect(() => UidSchema.parse(-1)).toThrow();
  });

  it("rejects float", () => {
    expect(() => UidSchema.parse(1.5)).toThrow();
  });
});

describe("UidsSchema", () => {
  it("accepts array of positive integers", () => {
    expect(UidsSchema.parse([1, 2, 3])).toEqual([1, 2, 3]);
  });

  it("rejects empty array", () => {
    expect(() => UidsSchema.parse([])).toThrow();
  });
});

// ─── Tool Schemas ───────────────────────────────────────────────

describe("ListAccountsSchema", () => {
  it("accepts empty object", () => {
    expect(ListAccountsSchema.parse({})).toEqual({});
  });

  it("rejects extra keys (strict)", () => {
    expect(() => ListAccountsSchema.parse({ extra: true })).toThrow();
  });
});

describe("ListMailboxesSchema", () => {
  it("accepts valid input", () => {
    const result = ListMailboxesSchema.parse({ account_name: "test" });
    expect(result).toEqual({ account_name: "test" });
  });

  it("rejects missing account_name", () => {
    expect(() => ListMailboxesSchema.parse({})).toThrow();
  });

  it("rejects extra keys", () => {
    expect(() => ListMailboxesSchema.parse({ account_name: "test", extra: true })).toThrow();
  });
});

describe("GetMailboxStatusSchema", () => {
  it("accepts valid input", () => {
    const result = GetMailboxStatusSchema.parse({ account_name: "test", mailbox: "INBOX" });
    expect(result).toEqual({ account_name: "test", mailbox: "INBOX" });
  });

  it("rejects empty mailbox", () => {
    expect(() => GetMailboxStatusSchema.parse({ account_name: "test", mailbox: "" })).toThrow();
  });
});

describe("CreateMailboxSchema", () => {
  it("accepts valid input", () => {
    const result = CreateMailboxSchema.parse({ account_name: "test", path: "Archive" });
    expect(result).toEqual({ account_name: "test", path: "Archive" });
  });

  it("rejects empty path", () => {
    expect(() => CreateMailboxSchema.parse({ account_name: "test", path: "" })).toThrow();
  });
});

describe("RenameMailboxSchema", () => {
  it("accepts valid input", () => {
    const result = RenameMailboxSchema.parse({
      account_name: "test",
      old_path: "Old",
      new_path: "New",
    });
    expect(result).toEqual({ account_name: "test", old_path: "Old", new_path: "New" });
  });
});

describe("DeleteMailboxSchema", () => {
  it("accepts valid input", () => {
    const result = DeleteMailboxSchema.parse({ account_name: "test", path: "Trash" });
    expect(result).toEqual({ account_name: "test", path: "Trash" });
  });
});

describe("ListEmailsSchema", () => {
  it("accepts minimal input with defaults", () => {
    const result = ListEmailsSchema.parse({ account_name: "test" });
    expect(result).toEqual({
      account_name: "test",
      mailbox: "INBOX",
      limit: 20,
      offset: 0,
      sort: "date_desc",
    });
  });

  it("accepts full input", () => {
    const result = ListEmailsSchema.parse({
      account_name: "test",
      mailbox: "Sent",
      limit: 50,
      offset: 10,
      sort: "date_asc",
      seen: true,
      flagged: false,
      since: "2025-01-01",
      before: "2025-12-31",
      from: "john@example.com",
      subject: "hello",
    });
    expect(result.mailbox).toBe("Sent");
    expect(result.limit).toBe(50);
    expect(result.sort).toBe("date_asc");
    expect(result.seen).toBe(true);
    expect(result.flagged).toBe(false);
  });

  it("rejects limit below 1", () => {
    expect(() => ListEmailsSchema.parse({ account_name: "test", limit: 0 })).toThrow();
  });

  it("rejects limit above 100", () => {
    expect(() => ListEmailsSchema.parse({ account_name: "test", limit: 101 })).toThrow();
  });

  it("rejects invalid sort value", () => {
    expect(() => ListEmailsSchema.parse({ account_name: "test", sort: "invalid" })).toThrow();
  });

  it("rejects negative offset", () => {
    expect(() => ListEmailsSchema.parse({ account_name: "test", offset: -1 })).toThrow();
  });

  it("rejects extra keys", () => {
    expect(() => ListEmailsSchema.parse({ account_name: "test", extra: true })).toThrow();
  });
});

describe("GetEmailContentSchema", () => {
  it("accepts valid input with default mailbox", () => {
    const result = GetEmailContentSchema.parse({ account_name: "test", uid: 42 });
    expect(result).toEqual({ account_name: "test", mailbox: "INBOX", uid: 42 });
  });
});

describe("MoveEmailsSchema", () => {
  it("accepts valid input", () => {
    const result = MoveEmailsSchema.parse({
      account_name: "test",
      source_mailbox: "INBOX",
      uids: [1, 2],
      destination_mailbox: "Archive",
    });
    expect(result.uids).toEqual([1, 2]);
  });

  it("rejects extra keys", () => {
    expect(() =>
      MoveEmailsSchema.parse({
        account_name: "test",
        source_mailbox: "INBOX",
        uids: [1],
        destination_mailbox: "Archive",
        extra: true,
      })
    ).toThrow();
  });
});

describe("CopyEmailsSchema", () => {
  it("accepts valid input", () => {
    const result = CopyEmailsSchema.parse({
      account_name: "test",
      source_mailbox: "INBOX",
      uids: [5],
      destination_mailbox: "Backup",
    });
    expect(result.destination_mailbox).toBe("Backup");
  });
});

describe("FlagEmailsSchema", () => {
  it("accepts valid input with defaults", () => {
    const result = FlagEmailsSchema.parse({
      account_name: "test",
      uids: [1],
      flags: ["\\Seen"],
    });
    expect(result.action).toBe("add");
    expect(result.mailbox).toBe("INBOX");
  });

  it("accepts all flag values", () => {
    const flags = ["\\Seen", "\\Flagged", "\\Answered", "\\Deleted", "\\Draft"] as const;
    const result = FlagEmailsSchema.parse({
      account_name: "test",
      uids: [1],
      flags: [...flags],
      action: "set",
    });
    expect(result.flags).toHaveLength(5);
  });

  it("rejects invalid flag", () => {
    expect(() =>
      FlagEmailsSchema.parse({
        account_name: "test",
        uids: [1],
        flags: ["\\Invalid"],
      })
    ).toThrow();
  });

  it("rejects invalid action", () => {
    expect(() =>
      FlagEmailsSchema.parse({
        account_name: "test",
        uids: [1],
        flags: ["\\Seen"],
        action: "invalid",
      })
    ).toThrow();
  });

  it("rejects empty flags array", () => {
    expect(() =>
      FlagEmailsSchema.parse({
        account_name: "test",
        uids: [1],
        flags: [],
      })
    ).toThrow();
  });
});

describe("DeleteEmailsSchema", () => {
  it("accepts valid input", () => {
    const result = DeleteEmailsSchema.parse({
      account_name: "test",
      uids: [10, 20],
    });
    expect(result.mailbox).toBe("INBOX");
  });
});

describe("MarkReadSchema", () => {
  it("accepts valid input with default read=true", () => {
    const result = MarkReadSchema.parse({
      account_name: "test",
      uids: [1],
    });
    expect(result.read).toBe(true);
  });

  it("accepts read=false", () => {
    const result = MarkReadSchema.parse({
      account_name: "test",
      uids: [1],
      read: false,
    });
    expect(result.read).toBe(false);
  });
});

describe("SendEmailSchema", () => {
  it("accepts valid minimal input", () => {
    const result = SendEmailSchema.parse({
      account_name: "test",
      to: ["user@example.com"],
      subject: "Hello",
      body: "World",
    });
    expect(result.html).toBe(false);
    expect(result.cc).toBeUndefined();
    expect(result.bcc).toBeUndefined();
  });

  it("accepts full input", () => {
    const result = SendEmailSchema.parse({
      account_name: "test",
      to: ["a@example.com"],
      cc: ["b@example.com"],
      bcc: ["c@example.com"],
      subject: "Re: Thread",
      body: "<p>HTML</p>",
      html: true,
      in_reply_to: "<msg-id@example.com>",
      references: "<ref1@example.com> <ref2@example.com>",
    });
    expect(result.html).toBe(true);
    expect(result.in_reply_to).toBe("<msg-id@example.com>");
  });

  it("validates email addresses", () => {
    expect(() =>
      SendEmailSchema.parse({
        account_name: "test",
        to: ["not-an-email"],
        subject: "test",
        body: "test",
      })
    ).toThrow();
  });

  it("rejects empty to array", () => {
    expect(() =>
      SendEmailSchema.parse({
        account_name: "test",
        to: [],
        subject: "test",
        body: "test",
      })
    ).toThrow();
  });

  it("rejects empty subject", () => {
    expect(() =>
      SendEmailSchema.parse({
        account_name: "test",
        to: ["user@example.com"],
        subject: "",
        body: "test",
      })
    ).toThrow();
  });

  it("rejects empty body", () => {
    expect(() =>
      SendEmailSchema.parse({
        account_name: "test",
        to: ["user@example.com"],
        subject: "test",
        body: "",
      })
    ).toThrow();
  });

  it("rejects extra keys", () => {
    expect(() =>
      SendEmailSchema.parse({
        account_name: "test",
        to: ["user@example.com"],
        subject: "test",
        body: "test",
        extra: true,
      })
    ).toThrow();
  });
});

describe("DownloadAttachmentSchema", () => {
  it("accepts valid input", () => {
    const result = DownloadAttachmentSchema.parse({
      account_name: "test",
      uid: 1,
      part_id: "2",
      save_path: "/tmp/file.pdf",
    });
    expect(result.mailbox).toBe("INBOX");
    expect(result.part_id).toBe("2");
  });

  it("rejects empty part_id", () => {
    expect(() =>
      DownloadAttachmentSchema.parse({
        account_name: "test",
        uid: 1,
        part_id: "",
        save_path: "/tmp/file.pdf",
      })
    ).toThrow();
  });

  it("rejects empty save_path", () => {
    expect(() =>
      DownloadAttachmentSchema.parse({
        account_name: "test",
        uid: 1,
        part_id: "2",
        save_path: "",
      })
    ).toThrow();
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { CHARACTER_LIMIT } from "./constants.js";

// Mock config module before importing helpers
vi.mock("./services/config.js", () => ({
  getAccount: vi.fn(),
  listAccounts: vi.fn(),
}));

import {
  errorResult,
  textResult,
  truncateIfNeeded,
  requireAccount,
  formatAddress,
  formatAddresses,
  extractAttachmentInfo,
} from "./helpers.js";
import { getAccount, listAccounts } from "./services/config.js";

describe("errorResult", () => {
  it("returns isError true with text content", () => {
    const result = errorResult("something went wrong");
    expect(result).toEqual({
      isError: true,
      content: [{ type: "text", text: "something went wrong" }],
    });
  });

  it("content is a single-element array", () => {
    const result = errorResult("err");
    expect(result.content).toHaveLength(1);
  });
});

describe("textResult", () => {
  it("returns content with text type", () => {
    const result = textResult("hello");
    expect(result).toEqual({
      content: [{ type: "text", text: "hello" }],
    });
  });

  it("does not include isError", () => {
    const result = textResult("ok");
    expect(result).not.toHaveProperty("isError");
  });
});

describe("truncateIfNeeded", () => {
  it("returns text unchanged when under limit", () => {
    const text = "short text";
    expect(truncateIfNeeded(text)).toBe(text);
  });

  it("returns text unchanged when exactly at limit", () => {
    const text = "x".repeat(CHARACTER_LIMIT);
    expect(truncateIfNeeded(text)).toBe(text);
  });

  it("truncates text over limit with pagination hint", () => {
    const text = "x".repeat(CHARACTER_LIMIT + 100);
    const result = truncateIfNeeded(text);
    expect(result.length).toBeLessThan(text.length);
    expect(result).toContain("... [Response truncated.");
    expect(result.startsWith("x".repeat(CHARACTER_LIMIT))).toBe(true);
  });

  it("handles empty string", () => {
    expect(truncateIfNeeded("")).toBe("");
  });
});

describe("requireAccount", () => {
  beforeEach(() => {
    vi.mocked(getAccount).mockReset();
    vi.mocked(listAccounts).mockReset();
  });

  it("returns account when found", () => {
    const account = {
      name: "test",
      fullName: "Test User",
      email: "test@example.com",
      imap: { host: "imap.example.com", port: 993, secure: true, user: "test", pass: "pass" },
      smtp: { host: "smtp.example.com", port: 465, secure: true, user: "test", pass: "pass" },
    };
    vi.mocked(getAccount).mockReturnValue(account);
    expect(requireAccount("test")).toBe(account);
  });

  it("throws when account not found, listing available accounts", () => {
    vi.mocked(getAccount).mockReturnValue(undefined);
    vi.mocked(listAccounts).mockReturnValue([
      { name: "personal", email: "me@example.com", fullName: "Me" },
      { name: "work", email: "work@corp.com", fullName: "Work" },
    ]);
    expect(() => requireAccount("missing")).toThrow(
      "Account 'missing' not found. Available accounts: personal, work"
    );
  });

  it("throws with empty available list when no accounts configured", () => {
    vi.mocked(getAccount).mockReturnValue(undefined);
    vi.mocked(listAccounts).mockReturnValue([]);
    expect(() => requireAccount("any")).toThrow(
      "Account 'any' not found. Available accounts: "
    );
  });
});

describe("formatAddress", () => {
  it("formats name and address", () => {
    expect(formatAddress({ name: "John", address: "john@example.com" })).toBe(
      "John <john@example.com>"
    );
  });

  it("returns address when only address present", () => {
    expect(formatAddress({ address: "john@example.com" })).toBe("john@example.com");
  });

  it("returns name when only name present", () => {
    expect(formatAddress({ name: "John" })).toBe("John");
  });

  it("returns empty string for empty object", () => {
    expect(formatAddress({})).toBe("");
  });
});

describe("formatAddresses", () => {
  it("formats an array of addresses", () => {
    const addrs = [
      { name: "Alice", address: "alice@example.com" },
      { address: "bob@example.com" },
    ];
    expect(formatAddresses(addrs)).toEqual([
      "Alice <alice@example.com>",
      "bob@example.com",
    ]);
  });

  it("returns empty array for undefined", () => {
    expect(formatAddresses(undefined)).toEqual([]);
  });

  it("returns empty array for empty array", () => {
    expect(formatAddresses([])).toEqual([]);
  });
});

describe("extractAttachmentInfo", () => {
  it("returns empty array for null/undefined input", () => {
    expect(extractAttachmentInfo(null)).toEqual([]);
    expect(extractAttachmentInfo(undefined)).toEqual([]);
  });

  it("extracts a single attachment", () => {
    const bodyStructure = {
      disposition: "attachment",
      type: "application/pdf",
      size: 1234,
      part: "2",
      dispositionParameters: { filename: "doc.pdf" },
    };
    const result = extractAttachmentInfo(bodyStructure);
    expect(result).toEqual([
      {
        filename: "doc.pdf",
        contentType: "application/pdf",
        size: 1234,
        partId: "2",
      },
    ]);
  });

  it("walks nested childNodes", () => {
    const bodyStructure = {
      childNodes: [
        { type: "text/plain", size: 100 },
        {
          disposition: "attachment",
          type: "image/png",
          size: 5000,
          part: "1.2",
          dispositionParameters: { filename: "image.png" },
        },
      ],
    };
    const result = extractAttachmentInfo(bodyStructure);
    expect(result).toHaveLength(1);
    expect(result[0].filename).toBe("image.png");
    expect(result[0].partId).toBe("1.2");
  });

  it("excludes text/* and multipart/* without disposition", () => {
    const bodyStructure = {
      childNodes: [
        { type: "text/plain", size: 100 },
        { type: "text/html", size: 200 },
        { type: "multipart/mixed" },
      ],
    };
    expect(extractAttachmentInfo(bodyStructure)).toEqual([]);
  });

  it("includes inline disposition", () => {
    const bodyStructure = {
      disposition: "inline",
      type: "image/jpeg",
      size: 3000,
      part: "1.1",
      dispositionParameters: { filename: "photo.jpg" },
    };
    const result = extractAttachmentInfo(bodyStructure);
    expect(result).toHaveLength(1);
    expect(result[0].filename).toBe("photo.jpg");
  });

  it("falls back to parameters.name for filename", () => {
    const bodyStructure = {
      disposition: "attachment",
      type: "application/zip",
      size: 999,
      part: "3",
      parameters: { name: "archive.zip" },
    };
    const result = extractAttachmentInfo(bodyStructure);
    expect(result[0].filename).toBe("archive.zip");
  });

  it("falls back to attachment_partId for filename", () => {
    const bodyStructure = {
      disposition: "attachment",
      type: "application/octet-stream",
      size: 100,
      part: "4",
    };
    const result = extractAttachmentInfo(bodyStructure);
    // Filename fallback uses walk's partId parameter ("1" for root), not part.part
    expect(result[0].filename).toBe("attachment_1");
    // But partId in result uses part.part
    expect(result[0].partId).toBe("4");
  });

  it("uses partId fallback from walk when part is missing", () => {
    const bodyStructure = {
      disposition: "attachment",
      type: "application/octet-stream",
      size: 50,
    };
    const result = extractAttachmentInfo(bodyStructure);
    // Default partId from walk is "1"
    expect(result[0].partId).toBe("1");
  });

  it("defaults contentType to application/octet-stream", () => {
    const bodyStructure = {
      disposition: "attachment",
      size: 10,
    };
    const result = extractAttachmentInfo(bodyStructure);
    expect(result[0].contentType).toBe("application/octet-stream");
  });

  it("includes non-text/non-multipart types without disposition", () => {
    const bodyStructure = {
      type: "application/pdf",
      size: 500,
      part: "2",
      parameters: { name: "file.pdf" },
    };
    const result = extractAttachmentInfo(bodyStructure);
    expect(result).toHaveLength(1);
    expect(result[0].filename).toBe("file.pdf");
  });
});

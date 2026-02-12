import { describe, it, expect } from "vitest";
import {
  CHARACTER_LIMIT,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  IMAP_TIMEOUT,
  SMTP_TIMEOUT,
  SERVER_NAME,
  SERVER_VERSION,
} from "./constants.js";

describe("constants", () => {
  it("CHARACTER_LIMIT is 25000", () => {
    expect(CHARACTER_LIMIT).toBe(25000);
  });

  it("DEFAULT_PAGE_SIZE is 20", () => {
    expect(DEFAULT_PAGE_SIZE).toBe(20);
  });

  it("MAX_PAGE_SIZE is 100", () => {
    expect(MAX_PAGE_SIZE).toBe(100);
  });

  it("IMAP_TIMEOUT is 30000", () => {
    expect(IMAP_TIMEOUT).toBe(30000);
  });

  it("SMTP_TIMEOUT is 30000", () => {
    expect(SMTP_TIMEOUT).toBe(30000);
  });

  it("SERVER_NAME is imap-mcp-server", () => {
    expect(SERVER_NAME).toBe("imap-mcp-server");
  });

  it("SERVER_VERSION is 1.0.0", () => {
    expect(SERVER_VERSION).toBe("1.0.0");
  });
});

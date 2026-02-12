import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  loadFromMcpEnv,
  loadFromSimpleEnv,
  loadFromJson,
  loadAccounts,
  getAccount,
  listAccounts,
} from "./config.js";

describe("loadFromMcpEnv", () => {
  beforeEach(() => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "");
    vi.stubEnv("MCP_EMAIL_SERVER_FULL_NAME", "");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_PORT", "");
    vi.stubEnv("MCP_EMAIL_SERVER_SMTP_HOST", "");
    vi.stubEnv("MCP_EMAIL_SERVER_SMTP_PORT", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when required vars are missing", () => {
    expect(loadFromMcpEnv()).toBeNull();
  });

  it("returns account when all required vars are present", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "work");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "work@corp.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "worker");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "secret");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.corp.com");

    const result = loadFromMcpEnv();
    expect(result).not.toBeNull();
    expect(result!.name).toBe("work");
    expect(result!.email).toBe("work@corp.com");
    expect(result!.imap.host).toBe("imap.corp.com");
    expect(result!.imap.port).toBe(993);
    expect(result!.imap.secure).toBe(true);
  });

  it("defaults fullName to name", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "test");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "test@example.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "tester");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.example.com");

    const result = loadFromMcpEnv();
    expect(result!.fullName).toBe("test");
  });

  it("uses explicit fullName when provided", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "test");
    vi.stubEnv("MCP_EMAIL_SERVER_FULL_NAME", "Test User");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "test@example.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "tester");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.example.com");

    const result = loadFromMcpEnv();
    expect(result!.fullName).toBe("Test User");
  });

  it("defaults ports and sets secure based on port number", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "test");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "test@example.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "tester");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.example.com");

    const result = loadFromMcpEnv();
    expect(result!.imap.port).toBe(993);
    expect(result!.imap.secure).toBe(true);
    expect(result!.smtp.port).toBe(465);
    expect(result!.smtp.secure).toBe(true);
  });

  it("sets secure false for non-standard ports", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "test");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "test@example.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "tester");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.example.com");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_PORT", "143");
    vi.stubEnv("MCP_EMAIL_SERVER_SMTP_PORT", "587");

    const result = loadFromMcpEnv();
    expect(result!.imap.port).toBe(143);
    expect(result!.imap.secure).toBe(false);
    expect(result!.smtp.port).toBe(587);
    expect(result!.smtp.secure).toBe(false);
  });

  it("defaults smtp host to imap host", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "test");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "test@example.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "tester");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "mail.example.com");

    const result = loadFromMcpEnv();
    expect(result!.smtp.host).toBe("mail.example.com");
  });
});

describe("loadFromSimpleEnv", () => {
  beforeEach(() => {
    vi.stubEnv("IMAP_ACCOUNT_NAME", "");
    vi.stubEnv("IMAP_FULL_NAME", "");
    vi.stubEnv("IMAP_EMAIL", "");
    vi.stubEnv("IMAP_USER", "");
    vi.stubEnv("IMAP_PASS", "");
    vi.stubEnv("IMAP_HOST", "");
    vi.stubEnv("IMAP_PORT", "");
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("SMTP_PORT", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when required vars are missing", () => {
    expect(loadFromSimpleEnv()).toBeNull();
  });

  it("returns account with defaults", () => {
    vi.stubEnv("IMAP_EMAIL", "user@example.com");
    vi.stubEnv("IMAP_USER", "user");
    vi.stubEnv("IMAP_PASS", "pass");
    vi.stubEnv("IMAP_HOST", "imap.example.com");

    const result = loadFromSimpleEnv();
    expect(result).not.toBeNull();
    expect(result!.name).toBe("default");
    expect(result!.fullName).toBe("User");
  });

  it("uses explicit account name", () => {
    vi.stubEnv("IMAP_ACCOUNT_NAME", "personal");
    vi.stubEnv("IMAP_EMAIL", "me@example.com");
    vi.stubEnv("IMAP_USER", "me");
    vi.stubEnv("IMAP_PASS", "pass");
    vi.stubEnv("IMAP_HOST", "imap.example.com");

    const result = loadFromSimpleEnv();
    expect(result!.name).toBe("personal");
    expect(result!.fullName).toBe("personal");
  });
});

describe("loadFromJson", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns empty array when env var is not set", () => {
    vi.stubEnv("IMAP_ACCOUNTS", "");
    expect(loadFromJson()).toEqual([]);
  });

  it("parses valid JSON array", () => {
    const accounts = [
      {
        name: "test",
        email: "test@example.com",
        imapHost: "imap.example.com",
        user: "test",
        pass: "pass",
      },
    ];
    vi.stubEnv("IMAP_ACCOUNTS", JSON.stringify(accounts));

    const result = loadFromJson();
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("test");
    expect(result[0].imap.host).toBe("imap.example.com");
    expect(result[0].imap.port).toBe(993);
    expect(result[0].smtp.host).toBe("imap.example.com"); // falls back to imapHost
  });

  it("returns empty array for malformed JSON", () => {
    vi.stubEnv("IMAP_ACCOUNTS", "not json");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = loadFromJson();
    expect(result).toEqual([]);
    spy.mockRestore();
  });

  it("applies custom ports and hosts", () => {
    const accounts = [
      {
        name: "custom",
        email: "custom@example.com",
        imapHost: "imap.custom.com",
        imapPort: 143,
        smtpHost: "smtp.custom.com",
        smtpPort: 587,
        user: "custom",
        pass: "pass",
      },
    ];
    vi.stubEnv("IMAP_ACCOUNTS", JSON.stringify(accounts));

    const result = loadFromJson();
    expect(result[0].imap.port).toBe(143);
    expect(result[0].imap.secure).toBe(false);
    expect(result[0].smtp.host).toBe("smtp.custom.com");
    expect(result[0].smtp.port).toBe(587);
    expect(result[0].smtp.secure).toBe(false);
  });
});

describe("loadAccounts integration", () => {
  beforeEach(() => {
    // Clear all relevant env vars
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "");
    vi.stubEnv("MCP_EMAIL_SERVER_FULL_NAME", "");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_PORT", "");
    vi.stubEnv("MCP_EMAIL_SERVER_SMTP_HOST", "");
    vi.stubEnv("MCP_EMAIL_SERVER_SMTP_PORT", "");
    vi.stubEnv("IMAP_ACCOUNT_NAME", "");
    vi.stubEnv("IMAP_FULL_NAME", "");
    vi.stubEnv("IMAP_EMAIL", "");
    vi.stubEnv("IMAP_USER", "");
    vi.stubEnv("IMAP_PASS", "");
    vi.stubEnv("IMAP_HOST", "");
    vi.stubEnv("IMAP_PORT", "");
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("SMTP_PORT", "");
    vi.stubEnv("IMAP_ACCOUNTS", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("warns when no accounts configured", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    loadAccounts();
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining("WARNING: No email accounts configured")
    );
    spy.mockRestore();
  });

  it("MCP env takes priority over simple env with same name", () => {
    // Set up MCP env
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "primary");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "mcp@corp.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "mcp");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.mcp.com");

    // Set up simple env with same name
    vi.stubEnv("IMAP_ACCOUNT_NAME", "primary");
    vi.stubEnv("IMAP_EMAIL", "simple@example.com");
    vi.stubEnv("IMAP_USER", "simple");
    vi.stubEnv("IMAP_PASS", "pass");
    vi.stubEnv("IMAP_HOST", "imap.simple.com");

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    loadAccounts();
    spy.mockRestore();

    const account = getAccount("primary");
    expect(account).toBeDefined();
    expect(account!.email).toBe("mcp@corp.com"); // MCP wins
  });

  it("loads from multiple sources when names differ", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "mcp-account");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "mcp@corp.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "mcp");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.mcp.com");

    vi.stubEnv("IMAP_ACCOUNT_NAME", "simple-account");
    vi.stubEnv("IMAP_EMAIL", "simple@example.com");
    vi.stubEnv("IMAP_USER", "simple");
    vi.stubEnv("IMAP_PASS", "pass");
    vi.stubEnv("IMAP_HOST", "imap.simple.com");

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    loadAccounts();
    spy.mockRestore();

    expect(listAccounts()).toHaveLength(2);
  });

  it("JSON accounts don't override existing names", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "shared");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "mcp@corp.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "mcp");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.mcp.com");

    const jsonAccounts = [
      {
        name: "shared",
        email: "json@example.com",
        imapHost: "imap.json.com",
        user: "json",
        pass: "pass",
      },
    ];
    vi.stubEnv("IMAP_ACCOUNTS", JSON.stringify(jsonAccounts));

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    loadAccounts();
    spy.mockRestore();

    const account = getAccount("shared");
    expect(account!.email).toBe("mcp@corp.com"); // MCP wins
  });
});

describe("getAccount", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns undefined for unknown account", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "");
    vi.stubEnv("IMAP_EMAIL", "");
    vi.stubEnv("IMAP_ACCOUNTS", "");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    loadAccounts();
    spy.mockRestore();
    expect(getAccount("nonexistent")).toBeUndefined();
  });
});

describe("listAccounts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns name, email, fullName for each account", () => {
    vi.stubEnv("MCP_EMAIL_SERVER_ACCOUNT_NAME", "test");
    vi.stubEnv("MCP_EMAIL_SERVER_FULL_NAME", "Test User");
    vi.stubEnv("MCP_EMAIL_SERVER_EMAIL_ADDRESS", "test@example.com");
    vi.stubEnv("MCP_EMAIL_SERVER_USER_NAME", "test");
    vi.stubEnv("MCP_EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("MCP_EMAIL_SERVER_IMAP_HOST", "imap.example.com");

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    loadAccounts();
    spy.mockRestore();

    const accounts = listAccounts();
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toEqual({
      name: "test",
      email: "test@example.com",
      fullName: "Test User",
    });
  });
});

/**
 * Account configuration loader.
 * Reads account configs from environment variables.
 *
 * Supports two formats:
 *
 * 1. Single account via individual env vars:
 *    IMAP_ACCOUNT_NAME, IMAP_FULL_NAME, IMAP_EMAIL, IMAP_USER,
 *    IMAP_PASS, IMAP_HOST, IMAP_PORT, SMTP_HOST, SMTP_PORT
 *
 * 2. Multiple accounts via JSON:
 *    IMAP_ACCOUNTS='[{"name":"personal","fullName":"Brad","email":"brad@example.com",...}]'
 *
 * 3. MCP-style env vars (compatible with existing IMAP MCP):
 *    MCP_EMAIL_SERVER_ACCOUNT_NAME, MCP_EMAIL_SERVER_FULL_NAME,
 *    MCP_EMAIL_SERVER_EMAIL_ADDRESS, MCP_EMAIL_SERVER_USER_NAME,
 *    MCP_EMAIL_SERVER_PASSWORD, MCP_EMAIL_SERVER_IMAP_HOST,
 *    MCP_EMAIL_SERVER_IMAP_PORT, MCP_EMAIL_SERVER_SMTP_HOST,
 *    MCP_EMAIL_SERVER_SMTP_PORT
 */

import type { AccountConfig } from "../types.js";

const accounts: Map<string, AccountConfig> = new Map();

export function loadFromMcpEnv(): AccountConfig | null {
  const name = process.env.MCP_EMAIL_SERVER_ACCOUNT_NAME;
  const fullName = process.env.MCP_EMAIL_SERVER_FULL_NAME;
  const email = process.env.MCP_EMAIL_SERVER_EMAIL_ADDRESS;
  const user = process.env.MCP_EMAIL_SERVER_USER_NAME;
  const pass = process.env.MCP_EMAIL_SERVER_PASSWORD;
  const imapHost = process.env.MCP_EMAIL_SERVER_IMAP_HOST;
  const imapPort = process.env.MCP_EMAIL_SERVER_IMAP_PORT;
  const smtpHost = process.env.MCP_EMAIL_SERVER_SMTP_HOST;
  const smtpPort = process.env.MCP_EMAIL_SERVER_SMTP_PORT;

  if (!name || !email || !user || !pass || !imapHost) {
    return null;
  }

  const imapPortNum = parseInt(imapPort || "993", 10);
  const smtpPortNum = parseInt(smtpPort || "465", 10);

  return {
    name,
    fullName: fullName || name,
    email,
    imap: {
      host: imapHost,
      port: imapPortNum,
      secure: imapPortNum === 993,
      user,
      pass,
    },
    smtp: {
      host: smtpHost || imapHost,
      port: smtpPortNum,
      secure: smtpPortNum === 465,
      user,
      pass,
    },
  };
}

export function loadFromSimpleEnv(): AccountConfig | null {
  const name = process.env.IMAP_ACCOUNT_NAME;
  const fullName = process.env.IMAP_FULL_NAME;
  const email = process.env.IMAP_EMAIL;
  const user = process.env.IMAP_USER;
  const pass = process.env.IMAP_PASS;
  const imapHost = process.env.IMAP_HOST;
  const imapPort = process.env.IMAP_PORT;
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT;

  if (!email || !user || !pass || !imapHost) {
    return null;
  }

  const imapPortNum = parseInt(imapPort || "993", 10);
  const smtpPortNum = parseInt(smtpPort || "465", 10);

  return {
    name: name || "default",
    fullName: fullName || name || "User",
    email,
    imap: {
      host: imapHost,
      port: imapPortNum,
      secure: imapPortNum === 993,
      user,
      pass,
    },
    smtp: {
      host: smtpHost || imapHost,
      port: smtpPortNum,
      secure: smtpPortNum === 465,
      user,
      pass,
    },
  };
}

export function loadFromJson(): AccountConfig[] {
  const json = process.env.IMAP_ACCOUNTS;
  if (!json) return [];

  try {
    const configs = JSON.parse(json) as Array<{
      name: string;
      fullName?: string;
      email: string;
      imapHost: string;
      imapPort?: number;
      smtpHost?: string;
      smtpPort?: number;
      user: string;
      pass: string;
    }>;

    return configs.map((c) => ({
      name: c.name,
      fullName: c.fullName || c.name,
      email: c.email,
      imap: {
        host: c.imapHost,
        port: c.imapPort || 993,
        secure: (c.imapPort || 993) === 993,
        user: c.user,
        pass: c.pass,
      },
      smtp: {
        host: c.smtpHost || c.imapHost,
        port: c.smtpPort || 465,
        secure: (c.smtpPort || 465) === 465,
        user: c.user,
        pass: c.pass,
      },
    }));
  } catch {
    console.error("Failed to parse IMAP_ACCOUNTS JSON");
    return [];
  }
}

/**
 * Initialize accounts from environment variables.
 */
export function loadAccounts(): void {
  accounts.clear();

  // Try MCP-style env vars first (backward compatible)
  const mcpAccount = loadFromMcpEnv();
  if (mcpAccount) {
    accounts.set(mcpAccount.name, mcpAccount);
  }

  // Try simple env vars
  const simpleAccount = loadFromSimpleEnv();
  if (simpleAccount && !accounts.has(simpleAccount.name)) {
    accounts.set(simpleAccount.name, simpleAccount);
  }

  // Try JSON config
  const jsonAccounts = loadFromJson();
  for (const acct of jsonAccounts) {
    if (!accounts.has(acct.name)) {
      accounts.set(acct.name, acct);
    }
  }

  if (accounts.size === 0) {
    console.error(
      "WARNING: No email accounts configured. Set MCP_EMAIL_SERVER_* or IMAP_* environment variables."
    );
  } else {
    console.error(`Loaded ${accounts.size} email account(s): ${Array.from(accounts.keys()).join(", ")}`);
  }
}

/**
 * Get an account by name.
 */
export function getAccount(name: string): AccountConfig | undefined {
  return accounts.get(name);
}

/**
 * List all configured account names.
 */
export function listAccounts(): Array<{ name: string; email: string; fullName: string }> {
  return Array.from(accounts.values()).map((a) => ({
    name: a.name,
    email: a.email,
    fullName: a.fullName,
  }));
}

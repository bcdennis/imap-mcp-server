/**
 * Shared helper functions extracted for testability.
 */

import { CHARACTER_LIMIT } from "./constants.js";
import { getAccount, listAccounts } from "./services/config.js";
import type { AccountConfig, AttachmentInfo } from "./types.js";

// ─── MCP Result Helpers ─────────────────────────────────────────

export function errorResult(message: string) {
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: message }],
  };
}

export function textResult(text: string) {
  return {
    content: [{ type: "text" as const, text }],
  };
}

export function truncateIfNeeded(text: string): string {
  if (text.length > CHARACTER_LIMIT) {
    return (
      text.slice(0, CHARACTER_LIMIT) +
      "\n\n... [Response truncated. Use pagination or filters to narrow results.]"
    );
  }
  return text;
}

export function requireAccount(name: string): AccountConfig {
  const account = getAccount(name);
  if (!account) {
    throw new Error(
      `Account '${name}' not found. Available accounts: ${listAccounts()
        .map((a) => a.name)
        .join(", ")}`
    );
  }
  return account;
}

// ─── Address Formatting ─────────────────────────────────────────

export function formatAddress(addr: { name?: string; address?: string }): string {
  if (addr.name && addr.address) {
    return `${addr.name} <${addr.address}>`;
  }
  return addr.address || addr.name || "";
}

export function formatAddresses(addrs: Array<{ name?: string; address?: string }> | undefined): string[] {
  if (!addrs) return [];
  return addrs.map(formatAddress);
}

// ─── Attachment Extraction ──────────────────────────────────────

export function extractAttachmentInfo(bodyStructure: unknown): AttachmentInfo[] {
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
        filename: filename,
        contentType: (type as string) || "application/octet-stream",
        size: (part.size as number) || 0,
        partId: (part.part as string) || partId,
      });
    }
  }

  walk(bodyStructure as Record<string, unknown>);
  return attachments;
}

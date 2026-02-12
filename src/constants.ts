/**
 * Shared constants for the IMAP MCP Server.
 */

/** Maximum response size in characters before truncation */
export const CHARACTER_LIMIT = 25000;

/** Default page size for listing operations */
export const DEFAULT_PAGE_SIZE = 20;

/** Maximum page size for listing operations */
export const MAX_PAGE_SIZE = 100;

/** IMAP connection timeout in milliseconds */
export const IMAP_TIMEOUT = 30000;

/** SMTP send timeout in milliseconds */
export const SMTP_TIMEOUT = 30000;

/** Server name */
export const SERVER_NAME = "imap-mcp-server";

/** Server version */
export const SERVER_VERSION = "1.0.0";

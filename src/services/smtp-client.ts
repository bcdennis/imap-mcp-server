/**
 * SMTP client service using nodemailer.
 * Handles email sending and reply threading.
 */

import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport/index.js";
import { SMTP_TIMEOUT } from "../constants.js";
import type { AccountConfig } from "../types.js";

export interface SendEmailOptions {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  text?: string;
  html?: string;
  inReplyTo?: string;
  references?: string;
  attachments?: Array<{
    filename: string;
    path: string;
  }>;
}

export interface SendResult {
  messageId: string;
  accepted: string[];
  rejected: string[];
}

/**
 * Create a nodemailer transporter for an account.
 */
export function createTransporter(account: AccountConfig): Transporter<SMTPTransport.SentMessageInfo> {
  return nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: {
      user: account.smtp.user,
      pass: account.smtp.pass,
    },
    connectionTimeout: SMTP_TIMEOUT,
    greetingTimeout: SMTP_TIMEOUT,
    socketTimeout: SMTP_TIMEOUT,
  });
}

/**
 * Send an email using the account's SMTP configuration.
 */
export async function sendEmail(
  account: AccountConfig,
  options: SendEmailOptions
): Promise<SendResult> {
  const transporter = createTransporter(account);

  try {
    const info = await transporter.sendMail({
      from: `"${account.fullName}" <${account.email}>`,
      to: options.to.join(", "),
      cc: options.cc?.join(", "),
      bcc: options.bcc?.join(", "),
      subject: options.subject,
      text: options.text,
      html: options.html,
      inReplyTo: options.inReplyTo,
      references: options.references,
      attachments: options.attachments?.map((a) => ({
        filename: a.filename,
        path: a.path,
      })),
    });

    return {
      messageId: info.messageId,
      accepted: Array.isArray(info.accepted)
        ? info.accepted.map(String)
        : [],
      rejected: Array.isArray(info.rejected)
        ? info.rejected.map(String)
        : [],
    };
  } finally {
    transporter.close();
  }
}

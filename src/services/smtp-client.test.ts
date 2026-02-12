import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AccountConfig } from "../types.js";

// Mock nodemailer
vi.mock("nodemailer", () => {
  const mockTransporter = {
    sendMail: vi.fn(),
    close: vi.fn(),
  };
  return {
    default: {
      createTransport: vi.fn(() => mockTransporter),
    },
    __mockTransporter: mockTransporter,
  };
});

import { createTransporter, sendEmail } from "./smtp-client.js";
import nodemailer from "nodemailer";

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

async function getMockTransporter() {
  const mod = (await import("nodemailer")) as any;
  return mod.__mockTransporter;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createTransporter", () => {
  it("creates transporter with correct config", () => {
    createTransporter(testAccount);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.example.com",
        port: 465,
        secure: true,
        auth: {
          user: "test",
          pass: "secret",
        },
      })
    );
  });

  it("passes timeout settings", () => {
    createTransporter(testAccount);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionTimeout: 30000,
        greetingTimeout: 30000,
        socketTimeout: 30000,
      })
    );
  });
});

describe("sendEmail", () => {
  it("sends plain text email", async () => {
    const transporter = await getMockTransporter();
    transporter.sendMail.mockResolvedValue({
      messageId: "<msg-1@test>",
      accepted: ["recipient@example.com"],
      rejected: [],
    });

    const result = await sendEmail(testAccount, {
      to: ["recipient@example.com"],
      subject: "Hello",
      text: "World",
    });

    expect(result.messageId).toBe("<msg-1@test>");
    expect(result.accepted).toEqual(["recipient@example.com"]);
    expect(result.rejected).toEqual([]);
    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: '"Test User" <test@example.com>',
        to: "recipient@example.com",
        subject: "Hello",
        text: "World",
        html: undefined,
      })
    );
  });

  it("sends HTML email", async () => {
    const transporter = await getMockTransporter();
    transporter.sendMail.mockResolvedValue({
      messageId: "<msg-2@test>",
      accepted: [],
      rejected: [],
    });

    await sendEmail(testAccount, {
      to: ["user@example.com"],
      subject: "HTML",
      html: "<p>Content</p>",
    });

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        html: "<p>Content</p>",
        text: undefined,
      })
    );
  });

  it("joins multiple recipients with commas", async () => {
    const transporter = await getMockTransporter();
    transporter.sendMail.mockResolvedValue({
      messageId: "<msg-3@test>",
      accepted: [],
      rejected: [],
    });

    await sendEmail(testAccount, {
      to: ["a@example.com", "b@example.com"],
      cc: ["c@example.com"],
      bcc: ["d@example.com"],
      subject: "Multi",
      text: "body",
    });

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "a@example.com, b@example.com",
        cc: "c@example.com",
        bcc: "d@example.com",
      })
    );
  });

  it("passes threading headers", async () => {
    const transporter = await getMockTransporter();
    transporter.sendMail.mockResolvedValue({
      messageId: "<msg-4@test>",
      accepted: [],
      rejected: [],
    });

    await sendEmail(testAccount, {
      to: ["user@example.com"],
      subject: "Re: Thread",
      text: "reply",
      inReplyTo: "<original@test>",
      references: "<original@test> <prev@test>",
    });

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        inReplyTo: "<original@test>",
        references: "<original@test> <prev@test>",
      })
    );
  });

  it("closes transporter after sending", async () => {
    const transporter = await getMockTransporter();
    transporter.sendMail.mockResolvedValue({
      messageId: "<msg-5@test>",
      accepted: [],
      rejected: [],
    });

    await sendEmail(testAccount, {
      to: ["user@example.com"],
      subject: "test",
      text: "body",
    });

    expect(transporter.close).toHaveBeenCalled();
  });

  it("closes transporter even on error", async () => {
    const transporter = await getMockTransporter();
    transporter.sendMail.mockRejectedValue(new Error("SMTP error"));

    await expect(
      sendEmail(testAccount, {
        to: ["user@example.com"],
        subject: "test",
        text: "body",
      })
    ).rejects.toThrow("SMTP error");

    expect(transporter.close).toHaveBeenCalled();
  });

  it("handles non-array accepted/rejected", async () => {
    const transporter = await getMockTransporter();
    transporter.sendMail.mockResolvedValue({
      messageId: "<msg-6@test>",
      accepted: "user@example.com",
      rejected: null,
    });

    const result = await sendEmail(testAccount, {
      to: ["user@example.com"],
      subject: "test",
      text: "body",
    });

    expect(result.accepted).toEqual([]);
    expect(result.rejected).toEqual([]);
  });
});

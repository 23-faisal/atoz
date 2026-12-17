import { describe, expect, it, vi } from "vitest";

import { RESEND_API_URL } from "../src/config/email.js";
import {
  sendEmail,
  sendOrderConfirmationEmail,
  sendOrderStatusEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "../src/services/email.service.js";
import {
  buildOrderConfirmationEmail,
  buildOrderStatusEmail,
  buildPasswordResetEmail,
  buildVerificationEmail,
} from "../src/services/emailTemplates.js";

const enabledConfig = {
  enabled: true,
  apiKey: "re_test_key",
  from: "AtoZ <no-reply@example.com>",
  replyTo: "support@example.com",
  appUrl: "https://shop.example.com",
};

const disabledLogger = () => ({ warn: vi.fn() });

const jsonResponse = (body, { ok = true, status = 200 } = {}) => ({
  ok,
  status,
  json: vi.fn(async () => body),
});

describe("sendEmail", () => {
  it("skips delivery and logs a secret-free warning when disabled", async () => {
    const fetchImpl = vi.fn();
    const logger = disabledLogger();

    const result = await sendEmail(
      { to: "customer@example.com", subject: "Hello", text: "Body" },
      { config: { enabled: false }, fetchImpl, logger }
    );

    expect(result).toEqual({ id: null, skipped: true });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      JSON.stringify({
        level: "warn",
        event: "email_skipped",
        reason: "email_not_configured",
      })
    );
  });

  it("sends a Resend request with the expected payload and auth header", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ id: "email-123" }));

    const result = await sendEmail(
      {
        to: " Customer@Example.com ",
        subject: "Order update",
        html: "<p>Hello</p>",
        text: "Hello",
        tags: [{ name: "type", value: "test" }],
      },
      { config: enabledConfig, fetchImpl }
    );

    expect(result).toEqual({ id: "email-123", skipped: false });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(RESEND_API_URL);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: "Bearer re_test_key",
      "Content-Type": "application/json",
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body)).toEqual({
      from: "AtoZ <no-reply@example.com>",
      to: ["Customer@Example.com"],
      subject: "Order update",
      html: "<p>Hello</p>",
      text: "Hello",
      reply_to: "support@example.com",
      tags: [{ name: "type", value: "test" }],
    });
  });

  it("accepts recipient arrays and a reply-to override", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ id: "email-2" }));

    await sendEmail(
      {
        to: ["one@example.com", "two@example.com"],
        subject: "Hi",
        text: "Body",
        replyTo: "override@example.com",
      },
      { config: enabledConfig, fetchImpl }
    );

    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toMatchObject({
      to: ["one@example.com", "two@example.com"],
      reply_to: "override@example.com",
    });
  });

  it("validates recipients, subject, content, and reply-to", async () => {
    const fetchImpl = vi.fn();

    await expect(
      sendEmail(
        { subject: "Hi", text: "Body" },
        { config: enabledConfig, fetchImpl }
      )
    ).rejects.toThrow("Email recipient is required");
    await expect(
      sendEmail(
        { to: "not-an-email", subject: "Hi", text: "Body" },
        { config: enabledConfig, fetchImpl }
      )
    ).rejects.toThrow("Email recipient is invalid");
    await expect(
      sendEmail(
        {
          to: "user@example.com",
          subject: "Hi\nBcc: x@example.com",
          text: "Body",
        },
        { config: enabledConfig, fetchImpl }
      )
    ).rejects.toThrow("Email subject is required");
    await expect(
      sendEmail(
        { to: "user@example.com", subject: "Hi" },
        { config: enabledConfig, fetchImpl }
      )
    ).rejects.toThrow("Email content is required");
    await expect(
      sendEmail(
        {
          to: "user@example.com",
          subject: "Hi",
          text: "Body",
          replyTo: "bad-reply",
        },
        { config: enabledConfig, fetchImpl }
      )
    ).rejects.toThrow("Email reply-to address is invalid");

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("maps network, provider, and malformed responses to a 502", async () => {
    const base = {
      to: "user@example.com",
      subject: "Hi",
      text: "Body",
    };

    await expect(
      sendEmail(base, {
        config: enabledConfig,
        fetchImpl: vi.fn(async () => {
          throw new Error("network down");
        }),
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      message: "Could not send email",
    });

    await expect(
      sendEmail(base, {
        config: enabledConfig,
        fetchImpl: vi.fn(async () =>
          jsonResponse({ message: "invalid key" }, { ok: false, status: 401 })
        ),
      })
    ).rejects.toMatchObject({ statusCode: 502 });

    await expect(
      sendEmail(base, {
        config: enabledConfig,
        fetchImpl: vi.fn(async () => jsonResponse({ id: null })),
      })
    ).rejects.toMatchObject({ statusCode: 502 });
  });

  it("fails clearly when fetch is unavailable", async () => {
    await expect(
      sendEmail(
        { to: "user@example.com", subject: "Hi", text: "Body" },
        { config: enabledConfig, fetchImpl: null }
      )
    ).rejects.toMatchObject({
      statusCode: 500,
      message: "Email provider is unavailable",
    });
  });
});

describe("email templates", () => {
  it("builds verification and password reset emails with escaped names", () => {
    const verification = buildVerificationEmail({
      name: "Ayesha <script>",
      verificationUrl: "https://shop.example.com/verify?token=abc",
      expiresInHours: 1,
    });

    expect(verification.subject).toBe("Verify your AtoZ email address");
    expect(verification.html).toContain("Ayesha &lt;script&gt;");
    expect(verification.html).not.toContain("<script>");
    expect(verification.html).toContain(
      "https://shop.example.com/verify?token=abc"
    );
    expect(verification.text).toContain("expires in 1 hour.");
    expect(verification.html).toContain("expires in 1 hour.");

    const reset = buildPasswordResetEmail({
      name: "Ayesha",
      resetUrl: "https://shop.example.com/reset?token=xyz",
      expiresInMinutes: 15,
    });

    expect(reset.subject).toBe("Reset your AtoZ password");
    expect(reset.html).toContain("Ayesha");
    expect(reset.text).toContain("expires in 15 minutes");
  });

  it("rejects missing or non-http links", () => {
    expect(() =>
      buildVerificationEmail({ verificationUrl: "javascript:alert(1)" })
    ).toThrow("verificationUrl must be a valid URL");
    expect(() => buildPasswordResetEmail({ resetUrl: "/relative" })).toThrow(
      "resetUrl must be a valid URL"
    );
    expect(() =>
      buildOrderConfirmationEmail({ order: { _id: "o1" } })
    ).toThrow("orderUrl must be a valid URL");
  });

  it("builds an order confirmation with escaped item names and total", () => {
    const email = buildOrderConfirmationEmail({
      name: "Ayesha",
      order: {
        _id: "order-1",
        items: [
          { name: "Cotton <Kurta>", quantity: 2, price: 1200 },
          { name: "Scarf", quantity: 1, price: 450 },
        ],
        totalPrice: 2850,
      },
      orderUrl: "https://shop.example.com/orders/order-1",
    });

    expect(email.subject).toBe("Your AtoZ order #order-1 is confirmed");
    expect(email.html).toContain("Cotton &lt;Kurta&gt;");
    expect(email.html).not.toContain("<Kurta>");
    expect(email.html).toContain("BDT 2400.00");
    expect(email.html).toContain("BDT 2850.00");
    expect(email.text).toContain("2 x Cotton <Kurta> - BDT 2400.00");
    expect(email.text).toContain("Total: BDT 2850.00");
  });

  it("builds status updates for supported order states only", () => {
    const order = { _id: "order-2", status: "shipped" };
    const email = buildOrderStatusEmail({
      name: "Ayesha",
      order,
      orderUrl: "https://shop.example.com/orders/order-2",
    });

    expect(email.subject).toBe("AtoZ order #order-2 update: Shipped");
    expect(email.html).toContain("is now <strong>shipped</strong>");
    expect(email.text).toContain("is now shipped.");

    expect(() =>
      buildOrderStatusEmail({
        order: { _id: "order-2" },
        status: "teleported",
        orderUrl: "https://shop.example.com/orders/order-2",
      })
    ).toThrow("Unsupported order status");
  });
});

describe("high-level email senders", () => {
  const fetchImpl = () => vi.fn(async () => jsonResponse({ id: "id-1" }));

  it("sends rendered templates with Resend type tags", async () => {
    const fetch = fetchImpl();
    const options = { config: enabledConfig, fetchImpl: fetch };
    const order = { _id: "order-1", status: "delivered", items: [] };

    await sendVerificationEmail(
      {
        to: "a@example.com",
        name: "Ayesha",
        verificationUrl: "https://shop.example.com/verify?token=1",
      },
      options
    );
    await sendPasswordResetEmail(
      {
        to: "a@example.com",
        name: "Ayesha",
        resetUrl: "https://shop.example.com/reset?token=2",
      },
      options
    );
    await sendOrderConfirmationEmail(
      {
        to: "a@example.com",
        name: "Ayesha",
        order,
        orderUrl: "https://shop.example.com/orders/order-1",
      },
      options
    );
    await sendOrderStatusEmail(
      {
        to: "a@example.com",
        name: "Ayesha",
        order,
        status: "delivered",
        orderUrl: "https://shop.example.com/orders/order-1",
      },
      options
    );

    expect(fetch).toHaveBeenCalledTimes(4);
    const payloads = fetch.mock.calls.map(([, init]) => JSON.parse(init.body));

    expect(payloads.map((payload) => payload.tags)).toEqual([
      [{ name: "type", value: "email_verification" }],
      [{ name: "type", value: "password_reset" }],
      [{ name: "type", value: "order_confirmation" }],
      [{ name: "type", value: "order_status" }],
    ]);
    expect(payloads[0].subject).toBe("Verify your AtoZ email address");
    expect(payloads[1].subject).toBe("Reset your AtoZ password");
    expect(payloads[2].subject).toBe(
      "Your AtoZ order #order-1 is confirmed"
    );
    expect(payloads[3].subject).toBe("AtoZ order #order-1 update: Delivered");
  });
});

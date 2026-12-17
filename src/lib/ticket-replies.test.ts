import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { findMockAmazonOrder } from "./mock-amazon-orders.ts";
import {
  appendTicketReply,
  buildTicketReplyDraft,
  completeTicketWithoutReply,
  getTicketReplyStatus,
  getTicketMessages,
  getTicketDisplayBody,
  getTicketReceivedAt,
  getTicketReceiptCountdown,
  getTicketSender,
  initialSupportTickets,
  isAmazonPlatformEmail,
  markTicketProcessing,
  retryFailedTicketEmail,
  sendTicketEmail,
  validateTicketAttachmentSize,
} from "./ticket-replies.ts";
import type { SupportTicket } from "./ticket-replies.ts";

const baseTicket: SupportTicket = {
  id: "TK-WEB-20260511-0001",
  issueType: "logistics",
  title: "订单迟迟未发货",
  description: "订单已经 3 天没有物流更新，希望客服帮忙确认。",
  contact: "jane@example.com",
  attachments: [{ id: "att-1", name: "order.png", sizeLabel: "240 KB", mimeType: "image/png" }],
  status: "new",
  priority: "high",
  source: "web_widget",
  customerName: "Jane Cooper",
  submittedAt: "2026-05-11 09:42",
  lastUpdatedAt: "2026-05-11 09:42",
  replies: [],
};

describe("ticket receipt countdown", () => {
  it("uses the latest inbound date even after a reply has been sent", () => {
    const [firstMessage] = getTicketMessages(baseTicket);
    const latestInbound = { ...firstMessage, id: "second-inbound", sentAt: "2026-05-11 10:00" };
    const updated = sendTicketEmail(
      { ...baseTicket, messages: [firstMessage, latestInbound] },
      { to: baseTicket.contact, subject: "Reply", body: "Hello" },
      "2026-05-11 10:30",
    );

    assert.equal(getTicketReceivedAt(baseTicket), baseTicket.submittedAt);
    assert.equal(getTicketReceivedAt(updated), latestInbound.sentAt);
    assert.deepEqual(
      getTicketReceiptCountdown(
        getTicketReceivedAt(updated),
        new Date("2026-05-11T10:30").getTime(),
      ),
      { label: "23:30:00", remainingHours: 23 },
    );
  });

  it("rounds remaining hours down and expires at the 24-hour deadline", () => {
    const receivedAt = "2026-05-11T09:42:00+08:00";
    const receivedTime = Date.parse(receivedAt);
    const deadline = receivedTime + 24 * 60 * 60 * 1000;

    assert.deepEqual(getTicketReceiptCountdown(receivedAt, receivedTime), {
      label: "24:00:00",
      remainingHours: 24,
    });
    assert.deepEqual(getTicketReceiptCountdown(receivedAt, deadline - 1), {
      label: "00:00:01",
      remainingHours: 0,
    });
    assert.deepEqual(getTicketReceiptCountdown(receivedAt, deadline), {
      label: "逾期",
      remainingHours: null,
    });
    assert.equal(getTicketReceiptCountdown("invalid", receivedTime), null);
  });
});

describe("Amazon sender filtering", () => {
  it("matches platform notices and keeps buyer messages from the marketplace subdomain", () => {
    const notices = initialSupportTickets.filter(isAmazonPlatformEmail);
    assert.ok(notices.length >= 3);
    assert.ok(notices.some((ticket) => getTicketSender(ticket).endsWith("@AMAZON.COM")));

    const buyer = initialSupportTickets.find(
      (ticket) => ticket.relatedOrderId === "999-0000000-0000014" && ticket.replies.length > 0,
    )!;
    assert.ok(getTicketSender(buyer).endsWith("@marketplace.amazon.com"));
    assert.equal(isAmazonPlatformEmail(buyer), false);
  });

  it("uses the latest inbound sender and matches only the exact domain on Amazon cases", () => {
    const ticket = { ...baseTicket, source: "amazon_email" as const };
    const [inbound] = getTicketMessages(ticket);
    const notification = { ...inbound, id: "platform", from: "Amazon <notice@AMAZON.COM>" };
    const outbound = {
      ...inbound,
      id: "reply",
      direction: "outbound" as const,
      from: "service@example.com",
    };
    const caseWithNotification = { ...ticket, messages: [inbound, notification, outbound] };
    assert.equal(getTicketSender(caseWithNotification), notification.from);
    assert.equal(isAmazonPlatformEmail(caseWithNotification), true);
    assert.equal(isAmazonPlatformEmail({ ...caseWithNotification, source: "email" }), false);
    assert.equal(
      isAmazonPlatformEmail({ ...ticket, contact: "notice@amazon.com.example.org" }),
      false,
    );
  });
});

describe("ticket email replies", () => {
  it("provides a complete product card for every Amazon mock email's order", () => {
    const amazonTickets = initialSupportTickets.filter(
      (ticket) => ticket.source === "amazon_email",
    );
    assert.ok(amazonTickets.length > 0);

    for (const ticket of amazonTickets) {
      assert.ok(ticket.relatedOrderId, ticket.id);
      const order = findMockAmazonOrder(ticket.relatedOrderId);
      assert.ok(order?.products.length, ticket.relatedOrderId);
      for (const product of order.products) {
        assert.ok(product.name.trim());
        assert.match(product.asin, /^[A-Z0-9]{10}$/);
        assert.ok(product.imageUrl.startsWith("/mock-products/"));
        assert.equal(new URL(product.url).protocol, "https:");
      }
    }
  });

  it("keeps each Amazon buyer message separate in the original email preview", () => {
    const ticket = initialSupportTickets.find((item) => item.title === "Following up on my monitor");
    assert.ok(ticket);
    const buyerMessages = getTicketMessages(ticket).filter((message) => message.direction === "inbound");
    assert.equal(buyerMessages.length, 2);

    for (const message of buyerMessages) {
      const html = message.originalHtml ?? "";
      assert.match(html, /Product Name/);
      assert.match(html, /999-0000000-0000014/);
      assert.match(html, /B0DJY3JJZV/);
      assert.match(html, /Resolve Case/);
      assert.match(html, /Was this email helpful\?/);
      assert.ok(html.includes(message.body.split("\n\n")[0]));
    }
    assert.ok(!buyerMessages[0].originalHtml?.includes(buyerMessages[1].body));
    assert.ok(!buyerMessages[1].originalHtml?.includes("My F700 monitor displays No Signal"));

    const notice = initialSupportTickets.find(isAmazonPlatformEmail);
    assert.ok(notice);
    assert.doesNotMatch(getTicketMessages(notice)[0].originalHtml ?? "", /Resolve Case/);
  });

  it("limits Amazon attachment totals to 10 MB across multiple uploads and at send time", () => {
    const attachment = {
      id: "size-test",
      name: "test.pdf",
      sizeLabel: "10 MB",
      mimeType: "application/pdf",
      sizeBytes: 10 * 1024 * 1024,
    };
    assert.doesNotThrow(() => validateTicketAttachmentSize("amazon_email", [attachment]));
    const half = { ...attachment, sizeBytes: 5 * 1024 * 1024 };
    assert.doesNotThrow(() => validateTicketAttachmentSize("amazon_email", [half, half]));
    assert.throws(
      () =>
        validateTicketAttachmentSize("amazon_email", [
          half,
          { ...half, sizeBytes: half.sizeBytes + 1 },
        ]),
      /10 MB/,
    );
    assert.doesNotThrow(() => validateTicketAttachmentSize("email", [attachment, attachment]));
    assert.throws(
      () =>
        sendTicketEmail(
          { ...baseTicket, source: "amazon_email" },
          {
            to: "buyer@example.com",
            subject: "Reply",
            body: "Hello",
            attachments: [attachment, attachment],
          },
        ),
      /10 MB/,
    );
  });

  it("enforces the attachment limit when retrying an older failed Amazon reply", () => {
    const ticket = initialSupportTickets.find(
      (item) => item.source === "amazon_email" && getTicketReplyStatus(item) === "failed",
    );
    assert.ok(ticket);
    const messages = getTicketMessages(ticket);
    const failed = messages.find((message) => message.deliveryStatus === "failed");
    assert.ok(failed);
    const oversized = {
      ...failed,
      attachments: [
        {
          id: "legacy-attachment",
          name: "legacy.pdf",
          sizeLabel: "15 MB",
          sizeBytes: 15 * 1024 * 1024,
          mimeType: "application/pdf",
        },
      ],
    };
    const legacyTicket = {
      ...ticket,
      messages: messages.map((message) => (message.id === failed.id ? oversized : message)),
    };
    assert.throws(() => retryFailedTicketEmail(legacyTicket, failed.id), /10 MB/);
    const retried = retryFailedTicketEmail(legacyTicket, failed.id, undefined, {
      to: failed.to,
      subject: failed.subject,
      body: failed.body,
      attachments: [],
    });
    assert.equal(getTicketReplyStatus(retried), "sent");
  });

  it("hides only the fixed outgoing signature without changing the stored mail", () => {
    const messages = initialSupportTickets.flatMap(getTicketMessages);
    const signed = messages.find(
      (message) => message.direction === "outbound" && message.body.includes("Brand Logo"),
    )!;
    const original = signed.body;
    const displayed = getTicketDisplayBody(signed);
    assert.ok(displayed.includes("Cordialement,"));
    assert.ok(!displayed.includes("Brand Logo"));
    assert.ok(!displayed.includes("Website www.neewer.com"));
    assert.equal(signed.body, original);
    assert.equal(getTicketDisplayBody({ ...signed, direction: "inbound" }), original);
    assert.equal(
      getTicketDisplayBody({ ...signed, body: "Please contact Customer Service for help." }),
      "Please contact Customer Service for help.",
    );
  });
  it("builds an email reply draft from customer-submitted ticket details", () => {
    const draft = buildTicketReplyDraft(baseTicket);

    assert.equal(draft.to, "jane@example.com");
    assert.equal(draft.subject, "Re: 订单迟迟未发货");
    assert.match(draft.body, /订单已经 3 天没有物流更新/);
    assert.match(draft.body, /TK-WEB-20260511-0001/);
  });

  it("appends an agent email reply and marks the ticket as replied", () => {
    const updated = appendTicketReply(
      baseTicket,
      "您好，我们已经联系仓库加急核实，今天内会通过邮件同步最新结果。",
      "客服小美",
      "2026-05-11 10:15",
    );

    assert.equal(updated.status, "replied");
    assert.equal(updated.lastUpdatedAt, "2026-05-11 10:15");
    assert.equal(updated.replies.length, 1);
    assert.deepEqual(updated.replies[0], {
      id: "reply-202605111015",
      channel: "email",
      from: "客服小美",
      to: "jane@example.com",
      subject: "Re: 订单迟迟未发货",
      body: "您好，我们已经联系仓库加急核实，今天内会通过邮件同步最新结果。",
      sentAt: "2026-05-11 10:15",
    });
  });

  it("sends to the edited email and appends the outgoing mail to the thread", () => {
    const updated = sendTicketEmail(
      baseTicket,
      {
        to: "buyer@example.com",
        subject: "Re: 订单迟迟未发货",
        body: "您好，仓库已完成复核，订单将在今天发出。",
        bodyHtml: "<h2><strong>处理结果</strong></h2><p>订单将在今天发出。</p>",
        attachments: [
          {
            id: "att-reply",
            name: "tracking.pdf",
            sizeLabel: "80 KB",
            mimeType: "application/pdf",
          },
        ],
      },
      "2026-05-11 10:30",
    );

    const thread = getTicketMessages(updated);
    assert.equal(updated.contact, "buyer@example.com");
    assert.equal(updated.status, "replied");
    assert.equal(updated.source, "web_widget");
    assert.equal(thread.length, 2);
    assert.equal(thread[1].direction, "outbound");
    assert.equal(thread[1].bodyHtml, "<h2><strong>处理结果</strong></h2><p>订单将在今天发出。</p>");
    assert.equal(thread[1].includeSignature, true);
    assert.equal(thread[1].attachments[0].name, "tracking.pdf");
  });

  it("allows replies to platform notices with a legacy closed status", () => {
    const notice = initialSupportTickets.find(isAmazonPlatformEmail);
    assert.ok(notice);
    const draft = { to: notice.contact, subject: "", body: "Thanks for the update." };
    const updated = sendTicketEmail({ ...notice, status: "closed" }, draft);
    assert.equal(getTicketReplyStatus(updated), "sent");

    const buyer = { ...baseTicket, source: "amazon_email", status: "closed" } as const;
    assert.throws(() => sendTicketEmail(buyer, draft), /已关闭工单/);
  });

  it("sends replies with empty or whitespace-only subjects without adding a fallback", () => {
    for (const source of ["email", "amazon_email", "web_widget"] as const) {
      for (const subject of ["", "   "]) {
        const updated = sendTicketEmail(
          { ...baseTicket, source },
          { to: baseTicket.contact, subject, body: "Thank you for your message." },
        );
        assert.equal(updated.replies.at(-1)?.subject, "");
        assert.equal(getTicketMessages(updated).at(-1)?.subject, "");
        assert.equal(getTicketReplyStatus(updated), "sent");
      }
    }
    assert.throws(
      () => sendTicketEmail(baseTicket, { to: baseTicket.contact, subject: "", body: " " }),
      /邮件正文不能为空/,
    );
  });

  it("rejects an invalid recipient email", () => {
    assert.throws(
      () =>
        sendTicketEmail(baseTicket, {
          to: "invalid-email",
          subject: "Re: 订单迟迟未发货",
          body: "测试回复",
        }),
      /有效的收件邮箱/,
    );
  });

  it("sends cc recipients while keeping the ticket in progress", () => {
    const updated = sendTicketEmail(
      baseTicket,
      {
        to: "buyer@example.com",
        cc: ["warehouse@example.com"],
        subject: "Re: 订单迟迟未发货",
        body: "订单已发出，本次处理完毕。",
      },
      "2026-05-11 11:00",
    );

    const latestMessage = getTicketMessages(updated).at(-1);
    assert.equal(updated.status, "replied");
    assert.deepEqual(latestMessage?.cc, ["warehouse@example.com"]);
    assert.equal(getTicketReplyStatus(updated), "sent");
  });

  it("reopens a completed ticket as processing without sending an email", () => {
    const completed = completeTicketWithoutReply(baseTicket, "2026-05-11 11:00");
    const reopened = markTicketProcessing(completed, "2026-05-11 11:15");

    assert.equal(reopened.status, "processing");
    assert.equal(reopened.lastUpdatedAt, "2026-05-11 11:15");
    assert.equal(getTicketMessages(reopened).length, getTicketMessages(completed).length);
  });

  it("identifies a failed email and supports a direct retry", () => {
    const failedTicket: SupportTicket = {
      ...baseTicket,
      status: "processing",
      messages: [
        {
          id: "mail-inbound",
          direction: "inbound",
          source: "email",
          from: "jane@example.com",
          to: "service@neewer.com",
          subject: "订单迟迟未发货",
          body: "请协助确认订单状态。",
          sentAt: "2026-05-11 09:42",
          attachments: [],
        },
        {
          id: "mail-failed",
          direction: "outbound",
          source: "agent",
          from: "service@neewer.com",
          to: "jane@example.com",
          subject: "Re: 订单迟迟未发货",
          body: "仓库正在核实。",
          sentAt: "2026-05-11 10:00",
          attachments: [],
          deliveryStatus: "failed",
        },
      ],
    };

    assert.equal(getTicketReplyStatus(failedTicket), "failed");
    const retried = retryFailedTicketEmail(failedTicket, "mail-failed", "2026-05-11 10:05");
    assert.equal(getTicketReplyStatus(retried), "sent");
    assert.equal(getTicketMessages(retried).at(-1)?.deliveryStatus, "sent");
    assert.equal(retried.lastUpdatedAt, "2026-05-11 10:05");
  });

  it("provides several failed-send cases that can be resent in each inbox", () => {
    for (const source of ["email", "web_widget", "amazon_email"] as const) {
      const tickets = initialSupportTickets.filter(
        (ticket) => ticket.source === source && getTicketReplyStatus(ticket) === "failed",
      );
      assert.ok(tickets.length >= 3, source);
      const ticket = tickets[0];
      const messages = getTicketMessages(ticket);
      const failed = messages.find((message) => message.deliveryStatus === "failed");
      assert.ok(failed, source);

      const retried = retryFailedTicketEmail(ticket, failed.id);
      assert.equal(getTicketReplyStatus(retried), "sent");
      assert.equal(retried.messages?.length, messages.length);
      assert.equal(retried.messages?.at(-1)?.id, failed.id);
      assert.throws(() => retryFailedTicketEmail(retried, failed.id), /未找到可重新发送/);
    }
  });

  it("resends an edited failed reply in the same thread after a customer follow-up", () => {
    const ticket = initialSupportTickets.find(
      (item) => item.source === "amazon_email" && getTicketReplyStatus(item) === "failed",
    );
    assert.ok(ticket);
    const [inbound, failed] = getTicketMessages(ticket);
    const followUp = { ...inbound, id: "follow-up", sentAt: "2027-01-01 10:00" };
    const thread = { ...ticket, messages: [inbound, failed, followUp] };
    assert.equal(getTicketReplyStatus(thread), "failed");

    const retried = retryFailedTicketEmail(thread, failed.id, "2027-01-01 10:05", {
      to: "corrected@example.com",
      subject: failed.subject,
      body: " Updated reply ",
      bodyHtml: "<p>Updated reply</p>",
      attachments: [],
    });
    assert.deepEqual(
      getTicketMessages(retried).map((message) => message.id),
      [inbound.id, followUp.id, failed.id],
    );
    assert.equal(getTicketReplyStatus(retried), "sent");
    assert.equal(retried.replies.at(-1)?.body, "Updated reply");
    assert.equal(retried.contact, "corrected@example.com");
    assert.equal(retried.messages?.at(-1)?.bodyHtml, "<p>Updated reply</p>");
  });

  it("forwards an email without replacing the buyer email or reply status", () => {
    const forwarded = sendTicketEmail(
      baseTicket,
      {
        to: "supervisor@neewer.com",
        subject: "Fwd: 订单迟迟未发货",
        body: "转发原邮件内容",
        action: "forward",
      },
      "2026-05-11 10:20",
    );

    const latestMessage = getTicketMessages(forwarded).at(-1);
    assert.equal(forwarded.contact, "jane@example.com");
    assert.equal(forwarded.status, "processing");
    assert.equal(latestMessage?.action, "forward");
    assert.equal(latestMessage?.to, "supervisor@neewer.com");
    assert.equal(getTicketReplyStatus(forwarded), "unsent");
  });

  it("completes a ticket without creating or sending a reply", () => {
    const completed = completeTicketWithoutReply(baseTicket, "2026-05-11 10:25");

    assert.equal(completed.status, "closed");
    assert.equal(completed.unread, false);
    assert.equal(completed.lastUpdatedAt, "2026-05-11 10:25");
    assert.equal(completed.replies.length, 0);
    assert.equal(getTicketMessages(completed).length, 1);
    assert.equal(getTicketReplyStatus(completed), "unsent");
  });
});

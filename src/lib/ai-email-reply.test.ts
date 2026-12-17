import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aiEmailReplyRequestSchema,
  buildAiEmailReplyRequest,
  buildMockEmailReply,
  generateMockEmailReply,
  needsHumanReview,
  requestAiEmailReply,
} from "./ai-email-reply.ts";
import {
  getTicketMessages,
  initialSupportTickets,
  isAmazonPlatformEmail,
  type SupportTicket,
} from "./ticket-replies.ts";

describe("mock AI email reply", () => {
  it("generates invoice content from the latest email without changing the ticket", () => {
    const ticket = structuredClone(initialSupportTickets[0]);
    const before = structuredClone(ticket);
    const body = buildMockEmailReply(buildAiEmailReplyRequest(ticket));
    assert.match(body, /Bonjour/);
    assert.match(body, /facture/);
    assert.deepEqual(ticket, before);
  });

  it("supports customer ticket content and related order numbers", () => {
    const ticket = initialSupportTickets.find((item) => item.source === "web_widget")!;
    const body = buildMockEmailReply(
      buildAiEmailReplyRequest({
        ...ticket,
        status: "new",
        issueType: "logistics",
        title: "物流查询",
        relatedOrderId: "TEST-1001",
      }),
    );
    assert.match(body, /TEST-1001/);
    assert.match(body, /物流/);
    assert.match(body, /NEEWER/);
  });

  it("posts every Amazon case message to the shared reply endpoint", async (t) => {
    const seed = initialSupportTickets.find((ticket) => ticket.source === "amazon_email")!;
    const [inbound] = getTicketMessages(seed);
    const ticket: SupportTicket = {
      ...seed,
      title: "Assistance client",
      messages: [
        {
          ...inbound,
          id: "first",
          subject: "Assistance client",
          body: "Bonjour, je demande une facture.",
        },
        {
          ...inbound,
          id: "reply",
          direction: "outbound",
          source: "agent",
          subject: "Re: Assistance client",
          body: "Merci. Nous étudions votre demande.",
          action: "reply",
          deliveryStatus: "sent",
        },
        {
          ...inbound,
          id: "follow-up",
          subject: "Re: Assistance client",
          body: "Bonjour, avez-vous des nouvelles ?",
        },
      ],
    };
    const signal = new AbortController().signal;
    const fetchMock = t.mock.method(
      globalThis,
      "fetch",
      async (url: RequestInfo | URL, options?: RequestInit) => {
        assert.equal(url, "/api/ai-email-reply");
        assert.ok(typeof options?.body === "string");
        assert.equal(options.method, "POST");
        assert.equal(options.signal, signal);
        const request = aiEmailReplyRequestSchema.parse(JSON.parse(options.body));
        assert.equal(request.caseId, ticket.id);
        assert.equal(request.threadId, ticket.threadId);
        assert.equal(request.source, "amazon_email");
        assert.deepEqual(
          request.messages.map(({ id, direction, body }) => [id, direction, body]),
          [
            ["first", "inbound", "Bonjour, je demande une facture."],
            ["reply", "outbound", "Merci. Nous étudions votre demande."],
            ["follow-up", "inbound", "Bonjour, avez-vous des nouvelles ?"],
          ],
        );
        return Response.json({ body: buildMockEmailReply(request), requiresHumanReview: true });
      },
    );

    const reply = await requestAiEmailReply(ticket, signal);
    assert.equal(fetchMock.mock.callCount(), 1);
    assert.match(reply.body, /demande de facture/);
    assert.equal(reply.requiresHumanReview, true);
  });

  it("uses earlier conversation details for each Amazon multi-turn fixture", () => {
    const examples = [
      { number: "999-0000000-0000013", expected: /demande de facture/ },
      { number: "999-0000000-0000014", expected: /different HDMI cable and a 1080p output/ },
      { number: "999-0000000-0000015", expected: /return was delivered on December 10/ },
    ];

    for (const example of examples) {
      const ticket = initialSupportTickets.find(
        (item) => item.relatedOrderId === example.number && item.replies.length > 0,
      );
      assert.ok(ticket, example.number);
      const request = buildAiEmailReplyRequest(ticket);
      assert.deepEqual(
        request.messages.map(({ direction }) => direction),
        ["inbound", "outbound", "inbound"],
      );
      assert.match(buildMockEmailReply(request), example.expected);
      assert.doesNotMatch(
        buildMockEmailReply({ ...request, messages: request.messages.slice(-1) }),
        example.expected,
      );
    }
  });

  it("rejects generation for completed tickets", () => {
    assert.throws(
      () => buildAiEmailReplyRequest({ ...initialSupportTickets[0], status: "closed" }),
      /当前邮件不支持 AI 回复/,
    );
  });

  it("rejects generation for Amazon platform notices", () => {
    const notice = initialSupportTickets.find(isAmazonPlatformEmail);
    assert.ok(notice);
    assert.throws(() => buildAiEmailReplyRequest(notice), /当前邮件不支持 AI 回复/);
  });

  it("cancels pending generation when navigating away", async () => {
    const controller = new AbortController();
    const result = generateMockEmailReply(
      buildAiEmailReplyRequest(initialSupportTickets[0]),
      controller.signal,
    );
    controller.abort();
    await assert.rejects(result, { name: "AbortError" });
  });

  it("blocks flagged replies until human review is completed", () => {
    assert.equal(needsHumanReview({}), false);
    assert.equal(needsHumanReview({ requiresHumanReview: true }), true);
    assert.equal(
      needsHumanReview({ requiresHumanReview: true, humanReviewCompleted: true }),
      false,
    );
    assert.equal(
      needsHumanReview({ requiresHumanReview: true, humanReviewCompleted: false }),
      true,
    );
  });

  it("returns the human review flag with the generated body", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const ticket = initialSupportTickets.find((item) => item.id === "TK-MAIL-20260817-0096")!;
    const result = generateMockEmailReply(
      buildAiEmailReplyRequest(ticket),
      new AbortController().signal,
    );
    t.mock.timers.tick(3000);
    const reply = await result;
    assert.equal(reply.requiresHumanReview, true);
    assert.ok(reply.body.trim());
  });

  it("reports a failed demo generation and allows a successful retry", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const ticket = initialSupportTickets.find((item) => item.id === "TK-MAIL-20260818-0038")!;
    const request = buildAiEmailReplyRequest(ticket);
    const first = generateMockEmailReply(request, new AbortController().signal);
    const failure = assert.rejects(first, { message: "AI 回复生成失败，请重试。" });
    t.mock.timers.tick(3000);
    await failure;
    const retry = generateMockEmailReply(request, new AbortController().signal);
    t.mock.timers.tick(3000);
    assert.equal((await retry).requiresHumanReview, false);
  });
});

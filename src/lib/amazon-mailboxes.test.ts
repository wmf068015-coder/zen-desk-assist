import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyAmazonMailboxState,
  emptyAmazonMailboxState,
  listAmazonMailboxes,
  readAmazonMailboxState,
  saveAmazonMailboxOwner,
  saveAmazonTicketProgress,
} from "./amazon-mailboxes.ts";
import { getTicketMessages, type SupportTicket } from "./ticket-replies.ts";

const buyerCase: SupportTicket = {
  id: "amazon-test",
  issueType: "order",
  title: "Where is my order?",
  description: "Please check the delivery date.",
  contact: "buyer@marketplace.amazon.com",
  attachments: [],
  status: "new",
  priority: "normal",
  source: "amazon_email",
  customerName: "Buyer",
  submittedAt: "2026-12-16 10:00",
  lastUpdatedAt: "2026-12-16 10:00",
  mailbox: " Store-One@Example.com ",
  replies: [],
};

describe("Amazon mailbox assignments", () => {
  it("assigns buyer cases by mailbox and lists both registered and received shop addresses", () => {
    const records: SupportTicket[] = [
      buyerCase,
      { ...buyerCase, id: "next-case", mailbox: "store-one@example.com" },
      {
        ...buyerCase,
        id: "notice",
        contact: "Amazon <notification@AMAZON.COM>",
        assignee: "Flora",
      },
      { ...buyerCase, id: "new-shop", mailbox: "Store-Three@Example.com" },
      { ...buyerCase, id: "erp", source: "email", mailbox: "erp@example.com", assignee: "Flora" },
    ];
    const state = {
      ...emptyAmazonMailboxState,
      owners: { "store-one@example.com": "Kevin", "store-two@example.com": "Kevin" },
    };
    assert.deepEqual(
      applyAmazonMailboxState(records, state).map(({ assignee }) => assignee),
      ["Kevin", "Kevin", undefined, undefined, "Flora"],
    );
    assert.deepEqual(listAmazonMailboxes(records, state.owners), [
      { email: "store-one@example.com", owner: "Kevin" },
      { email: "store-two@example.com", owner: "Kevin" },
      { email: "store-three@example.com", owner: null },
    ]);
  });

  it("preserves case progress on transfer and accepts a new buyer follow-up", () => {
    const values = new Map<string, string>();
    const browser = Object.assign(new EventTarget(), {
      localStorage: {
        get length() {
          return values.size;
        },
        key: (index: number) => [...values.keys()][index] ?? null,
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });
    Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
    try {
      saveAmazonMailboxOwner(buyerCase.mailbox!, "Kevin");
      const closed = { ...buyerCase, status: "closed" as const, lastUpdatedAt: "2026-12-16 11:00" };
      saveAmazonTicketProgress(closed, undefined);
      saveAmazonMailboxOwner(buyerCase.mailbox!, "Flora");

      const transferred = readAmazonMailboxState();
      const [assigned] = applyAmazonMailboxState([buyerCase], transferred);
      assert.equal(assigned.assignee, "Flora");
      assert.equal(assigned.status, "closed");
      assert.throws(() => saveAmazonTicketProgress(closed, undefined), /其他标签页更新/);

      const [first] = getTicketMessages(buyerCase);
      const followUp = { ...first, id: "follow-up", sentAt: "2026-12-16 12:00" };
      const updatedCase = { ...buyerCase, messages: [first, followUp], unread: true };
      const [reopened] = applyAmazonMailboxState([updatedCase], transferred);
      assert.equal(reopened.status, "new");
      assert.equal(reopened.assignee, "Flora");
      assert.equal(reopened.messages?.at(-1)?.id, followUp.id);
    } finally {
      Reflect.deleteProperty(globalThis, "window");
    }
  });
});

import {
  getTicketMessages,
  isAmazonPlatformEmail,
  parseTicketDate,
  type SupportTicket,
} from "./ticket-replies.ts";

interface AmazonProgress {
  ticket: SupportTicket;
}

export interface AmazonMailboxState {
  owners: Record<string, string | null>;
  progress: Record<string, AmazonProgress>;
}

export const emptyAmazonMailboxState: AmazonMailboxState = { owners: {}, progress: {} };

const mailboxKey = "zen-desk-assist.amazon-mailbox.v1:";
const progressKey = "zen-desk-assist.amazon-progress.v1:";
const changeEvent = "amazon-mailbox-changed";

export function normalizeAmazonMailbox(mailbox: string) {
  return mailbox.trim().toLowerCase();
}

export function isValidAmazonMailbox(mailbox: string) {
  return /^[^\s<>@]+@[^\s<>@.]+(?:\.[^\s<>@.]+)+$/.test(mailbox);
}

function readStoredValue(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return undefined;
  }
}

function isAmazonProgress(value: unknown, id: string): value is AmazonProgress {
  if (typeof value !== "object" || value === null || !("ticket" in value)) return false;
  const ticket = value.ticket as Partial<SupportTicket> | null;
  return ticket?.id === id && ticket.source === "amazon_email" && Array.isArray(ticket.replies);
}

export function readAmazonMailboxState(): AmazonMailboxState {
  if (typeof window === "undefined") return emptyAmazonMailboxState;
  const owners: AmazonMailboxState["owners"] = {};
  const progress: AmazonMailboxState["progress"] = {};
  try {
    for (let index = 0; index < window.localStorage.length; index++) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(mailboxKey)) {
        const mailbox = key.slice(mailboxKey.length);
        const owner = readStoredValue(key);
        if (isValidAmazonMailbox(mailbox) && (owner === null || typeof owner === "string")) {
          owners[mailbox] = owner;
        }
      } else if (key?.startsWith(progressKey)) {
        const id = key.slice(progressKey.length);
        const value = readStoredValue(key);
        if (isAmazonProgress(value, id)) progress[id] = value;
      }
    }
  } catch {
    return emptyAmazonMailboxState;
  }
  return { owners, progress };
}

export function subscribeAmazonMailboxState(listener: (state: AmazonMailboxState) => void) {
  if (typeof window === "undefined") return () => undefined;
  const notify = () => listener(readAmazonMailboxState());
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(mailboxKey) || event.key.startsWith(progressKey))
      notify();
  };
  window.addEventListener(changeEvent, notify);
  window.addEventListener("storage", onStorage);
  notify();
  return () => {
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener("storage", onStorage);
  };
}

export function saveAmazonMailboxOwner(mailbox: string, owner: string | null) {
  const email = normalizeAmazonMailbox(mailbox);
  if (!isValidAmazonMailbox(email)) throw new Error("请输入有效的店铺邮箱");
  window.localStorage.setItem(`${mailboxKey}${email}`, JSON.stringify(owner));
  window.dispatchEvent(new Event(changeEvent));
}

export function saveAmazonTicketProgress(
  ticket: SupportTicket,
  expected: SupportTicket | undefined,
) {
  const key = `${progressKey}${ticket.id}`;
  const value = readStoredValue(key);
  const stored = isAmazonProgress(value, ticket.id) ? value : undefined;
  if (JSON.stringify(stored?.ticket) !== JSON.stringify(expected)) {
    throw new Error("该会话已在其他标签页更新，请重试");
  }
  window.localStorage.setItem(key, JSON.stringify({ ...stored, ticket }));
  window.dispatchEvent(new Event(changeEvent));
}

export function applyAmazonMailboxState(tickets: SupportTicket[], state: AmazonMailboxState) {
  return tickets.map((ticket) => {
    if (ticket.source !== "amazon_email") return ticket;
    const mailbox = normalizeAmazonMailbox(ticket.mailbox ?? "");
    const snapshot = getAmazonTicketSnapshot(ticket, state.progress[ticket.id]);
    return {
      ...snapshot,
      mailbox: ticket.mailbox,
      assignee: isAmazonPlatformEmail(snapshot) ? undefined : (state.owners[mailbox] ?? undefined),
    };
  });
}

function getAmazonTicketSnapshot(original: SupportTicket, progress?: AmazonProgress) {
  if (!progress) return original;
  const saved = progress.ticket;
  const history = getTicketMessages(saved);
  const seen = new Set(history.map(({ id }) => id));
  const incoming = getTicketMessages(original).filter(
    ({ id, direction }) => direction === "inbound" && !seen.has(id),
  );
  if (incoming.length === 0) return saved;

  const messages = [...history, ...incoming].sort(
    (a, b) => parseTicketDate(a.sentAt).getTime() - parseTicketDate(b.sentAt).getTime(),
  );
  const latest = messages.at(-1);
  return {
    ...saved,
    messages,
    ...(latest &&
      incoming.includes(latest) && {
        status: original.status,
        unread: original.unread,
        lastUpdatedAt: latest.sentAt,
      }),
  };
}

export function listAmazonMailboxes(
  tickets: SupportTicket[],
  owners: AmazonMailboxState["owners"],
) {
  const mailboxes = new Map(Object.entries(owners));
  for (const ticket of tickets) {
    if (ticket.source !== "amazon_email" || !ticket.mailbox) continue;
    const email = normalizeAmazonMailbox(ticket.mailbox);
    if (isValidAmazonMailbox(email) && !mailboxes.has(email)) mailboxes.set(email, null);
  }
  return Array.from(mailboxes, ([email, owner]) => ({ email, owner }));
}

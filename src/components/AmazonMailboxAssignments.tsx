import { useState, type FormEvent } from "react";
import { Mail, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  isValidAmazonMailbox,
  listAmazonMailboxes,
  normalizeAmazonMailbox,
  saveAmazonMailboxOwner,
  type AmazonMailboxState,
} from "@/lib/amazon-mailboxes";
import type { SupportAccount } from "@/lib/support-accounts";
import type { SupportTicket } from "@/lib/ticket-replies";

const fieldClass =
  "h-9 rounded-md border bg-background px-2.5 text-xs outline-none focus:border-primary";
const primaryButtonClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90";

export function AmazonMailboxAssignments({
  accounts,
  tickets,
  owners,
}: {
  accounts: SupportAccount[];
  tickets: SupportTicket[];
  owners: AmazonMailboxState["owners"];
}) {
  const [query, setQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [newMailbox, setNewMailbox] = useState("");
  const [newOwner, setNewOwner] = useState("");
  const [formError, setFormError] = useState("");
  const mailboxes = listAmazonMailboxes(tickets, owners).sort(
    (a, b) => Number(Boolean(a.owner)) - Number(Boolean(b.owner)) || a.email.localeCompare(b.email),
  );
  const keyword = normalizeAmazonMailbox(query);
  const visibleMailboxes = mailboxes.filter(({ email, owner }) => {
    const matchesOwner = ownerFilter === "all" || (owner ?? "") === ownerFilter;
    return matchesOwner && email.includes(keyword);
  });

  const setOwner = (email: string, assignee: string) => {
    try {
      saveAmazonMailboxOwner(email, assignee || null);
      toast.success(assignee ? `店铺已分配给 ${assignee}` : "店铺已设为未分配");
    } catch {
      toast.error("店铺分配未保存，请重试");
    }
  };

  const addMailbox = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = normalizeAmazonMailbox(newMailbox);
    if (!isValidAmazonMailbox(email)) {
      setFormError("请输入有效的店铺邮箱");
      return;
    }
    if (mailboxes.some((mailbox) => mailbox.email === email)) {
      setFormError("该店铺邮箱已存在，请在店铺列表中调整负责人");
      return;
    }
    try {
      saveAmazonMailboxOwner(email, newOwner || null);
      setQuery("");
      setOwnerFilter("all");
      setAddOpen(false);
      toast.success("已添加店铺邮箱");
    } catch {
      setFormError("店铺邮箱未保存，请重试");
    }
  };

  const ownerOptions = accounts.map(({ id, name }) => (
    <option key={id} value={name}>
      {name}
    </option>
  ));

  return (
    <div>
      <section>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">店铺邮箱分配</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              每个邮箱由一位客服负责，每位客服可负责多个店铺。
            </p>
          </div>
          <button
            type="button"
            className={primaryButtonClass}
            onClick={() => {
              setNewMailbox("");
              setNewOwner("");
              setFormError("");
              setAddOpen(true);
            }}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            添加店铺邮箱
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2">
          <div className="relative min-w-40 flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="搜索店铺邮箱"
              placeholder="搜索店铺邮箱"
              className={`${fieldClass} w-full pl-8`}
            />
          </div>
          <select
            value={ownerFilter}
            onChange={(event) => setOwnerFilter(event.target.value)}
            aria-label="按店铺负责人筛选"
            className={fieldClass}
          >
            <option value="all">全部负责人</option>
            <option value="">未分配</option>
            {ownerOptions}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-left text-xs">
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  店铺邮箱
                </th>
                <th scope="col" className="w-[35%] px-4 py-2.5 font-medium">
                  负责人
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visibleMailboxes.map(({ email, owner }) => (
                <tr key={email} className="hover:bg-muted/25">
                  <th
                    scope="row"
                    className="max-w-56 px-4 py-3 font-medium [overflow-wrap:anywhere]"
                  >
                    {email}
                  </th>
                  <td className="px-4 py-2">
                    <select
                      value={owner ?? ""}
                      onChange={(event) => setOwner(email, event.target.value)}
                      aria-label={`设置 ${email} 的负责人`}
                      className={`${fieldClass} w-full min-w-20 sm:max-w-44`}
                    >
                      <option value="">未分配</option>
                      {ownerOptions}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visibleMailboxes.length === 0 && (
          <p className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
            <Mail className="size-4" aria-hidden="true" />
            当前条件下没有店铺邮箱
          </p>
        )}
        <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
          显示 {visibleMailboxes.length} / {mailboxes.length} 个店铺邮箱
        </p>
      </section>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>添加店铺邮箱</DialogTitle>
            <DialogDescription>填写店铺收件邮箱，可同时指定负责人。</DialogDescription>
          </DialogHeader>
          <form onSubmit={addMailbox} className="space-y-3">
            <label className="grid gap-1.5 text-xs font-medium">
              店铺邮箱
              <input
                type="email"
                value={newMailbox}
                onChange={(event) => {
                  setNewMailbox(event.target.value);
                  setFormError("");
                }}
                required
                className={fieldClass}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              负责人
              <select
                value={newOwner}
                onChange={(event) => setNewOwner(event.target.value)}
                className={fieldClass}
              >
                <option value="">暂不分配</option>
                {ownerOptions}
              </select>
            </label>
            {formError && (
              <p role="alert" className="text-xs text-destructive">
                {formError}
              </p>
            )}
            <DialogFooter>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className={`${fieldClass} hover:bg-muted`}
              >
                取消
              </button>
              <button type="submit" className={primaryButtonClass}>
                保存店铺邮箱
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

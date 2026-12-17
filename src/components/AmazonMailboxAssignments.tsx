import { Mail } from "lucide-react";
import { toast } from "sonner";
import {
  listAmazonMailboxes,
  saveAmazonMailboxOwner,
  type AmazonMailboxState,
} from "@/lib/amazon-mailboxes";
import type { SupportAccount } from "@/lib/support-accounts";
import type { SupportTicket } from "@/lib/ticket-replies";

export function AmazonMailboxAssignments({
  accounts,
  tickets,
  owners,
}: {
  accounts: SupportAccount[];
  tickets: SupportTicket[];
  owners: AmazonMailboxState["owners"];
}) {
  const mailboxes = listAmazonMailboxes(tickets, owners).sort(
    (a, b) => Number(Boolean(a.owner)) - Number(Boolean(b.owner)) || a.email.localeCompare(b.email),
  );

  const setOwner = (email: string, assignee: string) => {
    try {
      saveAmazonMailboxOwner(email, assignee || null);
      toast.success(assignee ? `店铺已分配给 ${assignee}` : "店铺已设为未分配");
    } catch {
      toast.error("店铺分配未保存，请重试");
    }
  };

  const ownerOptions = accounts.map(({ id, name }) => (
    <option key={id} value={name}>
      {name}
    </option>
  ));

  return (
    <section>
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">店铺邮箱分配</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          每个邮箱由一位客服负责，每位客服可负责多个店铺。
        </p>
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
            {mailboxes.map(({ email, owner }) => (
              <tr key={email} className="hover:bg-muted/25">
                <th scope="row" className="max-w-56 px-4 py-3 font-medium [overflow-wrap:anywhere]">
                  {email}
                </th>
                <td className="px-4 py-2">
                  <select
                    value={owner ?? ""}
                    onChange={(event) => setOwner(email, event.target.value)}
                    aria-label={`设置 ${email} 的负责人`}
                    className="h-9 w-full min-w-20 rounded-md border bg-background px-2.5 text-xs outline-none focus:border-primary sm:max-w-44"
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
      {mailboxes.length === 0 && (
        <p className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
          <Mail className="size-4" aria-hidden="true" />
          暂无店铺邮箱
        </p>
      )}
      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        共 {mailboxes.length} 个店铺邮箱
      </p>
    </section>
  );
}

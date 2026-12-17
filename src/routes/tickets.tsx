import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppSidebar } from "@/components/AppSidebar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination";
import {
  applyAmazonMailboxState,
  emptyAmazonMailboxState,
  normalizeAmazonMailbox,
  saveAmazonTicketProgress,
  subscribeAmazonMailboxState,
} from "@/lib/amazon-mailboxes";
import {
  AMAZON_ATTACHMENT_LIMIT_MB,
  buildTicketReplyDraft,
  completeTicketWithoutReply,
  formatDateTime,
  getTicketReplyStatus,
  getTicketMessages,
  getTicketDisplayBody,
  getTicketReceivedAt,
  getTicketReceiptCountdown,
  getTicketSender,
  initialSupportTickets,
  isAmazonPlatformEmail,
  isAmazonPlatformSender,
  isTicketClosed,
  markTicketProcessing,
  parseTicketDate,
  retryFailedTicketEmail,
  sendTicketEmail,
  validateTicketAttachmentSize,
  TICKET_STATUS_LABELS,
  TICKET_SOURCE_LABELS,
  type SupportTicket,
  type TicketAttachment,
  type TicketIssueType,
  type TicketOrigin,
  type TicketReplyStatus,
  type TicketThreadMessage,
} from "@/lib/ticket-replies";
import {
  applyTicketAssignments,
  readTicketAssignments,
  subscribeTicketAssignments,
} from "@/lib/ticket-assignments";
import { findMockAmazonOrder } from "@/lib/mock-amazon-orders";
import { cn } from "@/lib/utils";
import {
  needsHumanReview,
  requestAiEmailReply,
  type AiReplyReviewState,
} from "@/lib/ai-email-reply";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertCircle,
  Bold,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  ExternalLink,
  FileText,
  Filter,
  Forward,
  Inbox,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Mail,
  MailOpen,
  Maximize2,
  Minimize2,
  Paperclip,
  Package,
  PencilLine,
  Plus,
  Redo2,
  Reply,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Underline,
  Undo2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/tickets")({
  head: () => ({
    meta: [
      { title: "邮件工单 — 智能客服系统" },
      {
        name: "description",
        content: "统一查看访客工单留言和客服邮箱来信，并通过邮件回复链持续处理。",
      },
    ],
  }),
  component: TicketsPage,
});

type TicketWorkflowStatus = "read" | "unread" | "processing" | "closed";
type TicketFilter = TicketWorkflowStatus | "failed";
type TimeRange = "7" | "30" | "90" | "180" | "custom";
type ForwardMode = "saved" | "new";

interface ReplyDraftState extends AiReplyReviewState {
  to: string;
  subject: string;
  body: string;
  bodyHtml: string;
  attachments: TicketAttachment[];
  retryMessageId?: string;
}

const initialForwardAddresses = [
  "product-support@neewer.com",
  "warehouse@neewer.com",
  "supervisor@neewer.com",
];

const statusFilters: Array<{ value: TicketFilter; label: string }> = [
  { value: "read", label: "已读" },
  { value: "unread", label: "未读" },
  { value: "processing", label: "持续处理" },
  { value: "closed", label: "处理完毕" },
  { value: "failed", label: "发送失败" },
];

const amazonMessageFilters = {
  buyer: { label: "只看买家消息", buttonLabel: "只看买家" },
  nonBuyer: { label: "只看非买家消息", buttonLabel: "只看非买家" },
} as const;

type AmazonMessageFilter = keyof typeof amazonMessageFilters;

function toggleTicketStatusFilter(current: TicketFilter[], value: TicketFilter): TicketFilter[] {
  if (current.includes(value)) return current.filter((filter) => filter !== value);
  if (value === "failed") return ["failed"];
  return [...current.filter((filter) => filter !== "failed"), value];
}

function TicketsPage() {
  const [ticketRecords, setTickets] = useState(initialSupportTickets);
  const [amazonMailboxState, setAmazonMailboxState] = useState(emptyAmazonMailboxState);
  const tickets = useMemo(
    () => applyAmazonMailboxState(ticketRecords, amazonMailboxState),
    [ticketRecords, amazonMailboxState],
  );
  const [activeId, setActiveId] = useState(initialSupportTickets[0]?.id ?? "");
  const [statusFiltersSelected, setStatusFiltersSelected] = useState<TicketFilter[]>([]);
  const [page, setPage] = useState(1);
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState<TicketOrigin>("email");
  const [mailboxFilter, setMailboxFilter] = useState("all");
  const [timeRange, setTimeRange] = useState<TimeRange>("90");
  const [customStartDate, setCustomStartDate] = useState("2026-05-18");
  const [customEndDate, setCustomEndDate] = useState("2026-08-18");
  const [query, setQuery] = useState("");
  const [amazonMessageFilter, setAmazonMessageFilter] = useState<AmazonMessageFilter>("buyer");
  const [replyExpanded, setReplyExpanded] = useState(false);
  const [orderDetailsOpen, setOrderDetailsOpen] = useState(false);
  const [amazonResolveReminderOpen, setAmazonResolveReminderOpen] = useState(false);
  const [processingSelections, setProcessingSelections] = useState<Record<string, boolean>>({});
  const [forwardDialogOpen, setForwardDialogOpen] = useState(false);
  const [forwardMode, setForwardMode] = useState<ForwardMode>("saved");
  const [forwardAddress, setForwardAddress] = useState(initialForwardAddresses[0]);
  const [newForwardAddress, setNewForwardAddress] = useState("");
  const [savedForwardAddresses, setSavedForwardAddresses] = useState(initialForwardAddresses);
  const [previewAttachment, setPreviewAttachment] = useState<TicketAttachment | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, ReplyDraftState>>({});
  const [aiGeneratingId, setAiGeneratingId] = useState<string | null>(null);
  const [aiReplaceDialogOpen, setAiReplaceDialogOpen] = useState(false);
  const aiRequestRef = useRef<AbortController | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const replySectionRef = useRef<HTMLElement>(null);
  const importedTicketIdsRef = useRef(new Set<string>());

  useEffect(() => {
    let disposed = false;

    const loadVisitorTickets = async () => {
      try {
        const response = await fetch("http://127.0.0.1:5174/api/demo-ticket-submissions");
        if (!response.ok) return;
        const payload = (await response.json()) as { submissions?: DemoTicketSubmission[] };
        const submissions = (payload.submissions ?? []).filter(
          (submission) => !importedTicketIdsRef.current.has(submission.id),
        );
        if (disposed || submissions.length === 0) return;

        submissions.forEach((submission) => importedTicketIdsRef.current.add(submission.id));
        const incomingTickets = applyTicketAssignments(
          submissions.map(ticketFromSubmission),
          readTicketAssignments(),
        );
        setTickets((current) => [
          ...incomingTickets.filter(
            (incoming) => !current.some((ticket) => ticket.id === incoming.id),
          ),
          ...current,
        ]);
        toast.info(`收到 ${incomingTickets.length} 条访客工单留言`, {
          description: incomingTickets[0]?.contact,
        });
      } catch {
        // The workbench remains usable when the visitor demo is not running.
      }
    };

    void loadVisitorTickets();
    const timer = window.setInterval(loadVisitorTickets, 2000);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const syncAssignments = (assignments = readTicketAssignments()) => {
      setTickets((current) => applyTicketAssignments(current, assignments));
    };
    syncAssignments();
    return subscribeTicketAssignments(syncAssignments);
  }, []);

  useEffect(() => subscribeAmazonMailboxState(setAmazonMailboxState), []);

  useEffect(() => {
    if (!replyExpanded) return;

    const collapseReplyOnOutsideClick = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || replySectionRef.current?.contains(target)) return;
      if (
        target.closest('[role="dialog"], button, a, input, select, textarea, [contenteditable]')
      ) {
        return;
      }
      setReplyExpanded(false);
    };

    document.addEventListener("pointerdown", collapseReplyOnOutsideClick);
    return () => document.removeEventListener("pointerdown", collapseReplyOnOutsideClick);
  }, [replyExpanded]);

  const latestReceivedTimestamp = useMemo(
    () =>
      Math.max(
        ...tickets
          .filter((ticket) => ticket.source === sourceFilter)
          .map((ticket) => parseTicketDate(getTicketReceivedAt(ticket)).getTime()),
      ),
    [sourceFilter, tickets],
  );
  const customRangeError =
    timeRange !== "custom"
      ? ""
      : !customStartDate || !customEndDate
        ? "请选择完整的开始和结束日期"
        : customStartDate > customEndDate
          ? "开始日期不能晚于结束日期"
          : "";
  const assigneeOptions = useMemo(
    () =>
      Array.from(
        new Set(
          tickets.map((ticket) => ticket.assignee).filter((value): value is string => !!value),
        ),
      ).sort(),
    [tickets],
  );
  const mailboxOptions = useMemo(
    () =>
      Array.from(
        new Set(
          tickets
            .filter((ticket) => ticket.source === sourceFilter && isEmailOrigin(ticket.source))
            .map((ticket) => ticket.mailbox)
            .filter((mailbox): mailbox is string => Boolean(mailbox))
            .map((mailbox) =>
              sourceFilter === "amazon_email" ? normalizeAmazonMailbox(mailbox) : mailbox,
            ),
        ),
      ).sort(),
    [sourceFilter, tickets],
  );
  const showTicketFilters = sourceFilter !== "amazon_email" || amazonMessageFilter !== "nonBuyer";
  const failedOnly = showTicketFilters && statusFiltersSelected.includes("failed");
  const filterByWorkflowStatus =
    showTicketFilters && !failedOnly && statusFiltersSelected.length > 0;
  const filterByAssignee = showTicketFilters && assigneeFilter !== "all";
  const filteredTickets = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const customStart = new Date(`${customStartDate}T00:00:00`).getTime();
    const customEnd = new Date(`${customEndDate}T23:59:59`).getTime();
    const customRangeValid = !customRangeError;
    const cutoff =
      timeRange === "custom"
        ? customStart
        : latestReceivedTimestamp - Number(timeRange) * 24 * 60 * 60 * 1000;

    return tickets
      .filter((ticket) => {
        if (ticket.source !== sourceFilter) return false;
        if (
          ticket.source === "amazon_email" &&
          isAmazonPlatformEmail(ticket) !== (amazonMessageFilter === "nonBuyer")
        ) {
          return false;
        }
        const updatedAt = parseTicketDate(ticket.lastUpdatedAt).getTime();
        if (timeRange === "custom") {
          if (!customRangeValid || updatedAt < customStart || updatedAt > customEnd) return false;
        } else if (updatedAt < cutoff) {
          return false;
        }
        if (
          failedOnly
            ? getTicketReplyStatus(ticket) !== "failed"
            : filterByWorkflowStatus &&
              !statusFiltersSelected.includes(getPrimaryTicketStatus(ticket))
        ) {
          return false;
        }
        if (filterByAssignee && (ticket.assignee || "unassigned") !== assigneeFilter) {
          return false;
        }
        const mailbox =
          sourceFilter === "amazon_email"
            ? normalizeAmazonMailbox(ticket.mailbox ?? "")
            : ticket.mailbox;
        if (
          isEmailOrigin(sourceFilter) &&
          mailboxFilter !== "all" &&
          mailbox !== mailboxFilter
        ) {
          return false;
        }
        if (!keyword) return true;
        return [
          ticket.id,
          ticket.title,
          ticket.contact,
          ticket.source === "amazon_email" ? getTicketSender(ticket) : "",
          ticket.customerName,
          ticket.relatedOrderId ?? "",
          ...getTicketMessages(ticket).map((message) => message.body),
        ]
          .join(" ")
          .toLowerCase()
          .includes(keyword);
      })
      .sort(
        (a, b) =>
          parseTicketDate(b.lastUpdatedAt).getTime() - parseTicketDate(a.lastUpdatedAt).getTime(),
      );
  }, [
    customEndDate,
    customRangeError,
    customStartDate,
    assigneeFilter,
    amazonMessageFilter,
    failedOnly,
    filterByAssignee,
    filterByWorkflowStatus,
    latestReceivedTimestamp,
    query,
    sourceFilter,
    mailboxFilter,
    statusFiltersSelected,
    tickets,
    timeRange,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredTickets.length / 20));
  const currentPage = Math.min(page, pageCount);
  const visibleTickets = filteredTickets.slice((currentPage - 1) * 20, currentPage * 20);
  useEffect(() => {
    setPage((current) => Math.min(current, pageCount));
  }, [pageCount]);
  useEffect(() => {
    setPage(1);
  }, [
    assigneeFilter,
    customEndDate,
    customStartDate,
    amazonMessageFilter,
    mailboxFilter,
    query,
    sourceFilter,
    statusFiltersSelected,
    timeRange,
  ]);
  useEffect(() => {
    if (visibleTickets.length > 0 && !visibleTickets.some((ticket) => ticket.id === activeId)) {
      setActiveId(visibleTickets[0].id);
    }
  }, [activeId, visibleTickets]);

  const activeTicket =
    visibleTickets.find((ticket) => ticket.id === activeId) ?? visibleTickets[0] ?? null;
  const isPlatformNotice = Boolean(activeTicket && isAmazonPlatformEmail(activeTicket));
  const isAmazonBuyerEmail = activeTicket?.source === "amazon_email" && !isPlatformNotice;
  const isClosed = activeTicket ? isTicketClosed(activeTicket) : false;
  const activeMessages = activeTicket ? getTicketMessages(activeTicket) : [];
  const aiGenerating = !isPlatformNotice && aiGeneratingId === activeTicket?.id;
  useEffect(() => {
    setAiGeneratingId(null);
    setAiReplaceDialogOpen(false);
    return () => {
      aiRequestRef.current?.abort();
      aiRequestRef.current = null;
    };
  }, [activeTicket?.id, activeTicket?.status, isPlatformNotice]);
  const forwardSourceMessage = activeMessages.at(-1);
  const defaultDraft = activeTicket ? buildTicketReplyDraft(activeTicket) : null;
  const activeDraft = activeTicket
    ? (replyDrafts[activeTicket.id] ?? {
        to: defaultDraft?.to ?? "",
        subject: defaultDraft?.subject ?? "",
        body: "",
        bodyHtml: "",
        attachments: [],
      })
    : null;
  const threadAttachments = activeMessages.flatMap((message) =>
    message.attachments.map((attachment) => ({ attachment, message })),
  );
  const updateTicket = (
    ticketId: string,
    updater: (ticket: SupportTicket) => SupportTicket,
  ) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (ticket?.source === "amazon_email") {
      try {
        saveAmazonTicketProgress(
          updater(ticket),
          amazonMailboxState.progress[ticketId]?.ticket,
        );
        return true;
      } catch (error) {
        toast.error("邮件处理结果未保存", {
          description: error instanceof Error ? error.message : undefined,
        });
        return false;
      }
    }
    setTickets((current) =>
      current.map((ticket) => (ticket.id === ticketId ? updater(ticket) : ticket)),
    );
    return true;
  };

  const selectTicket = (ticketId: string) => {
    setAmazonResolveReminderOpen(false);
    setActiveId(ticketId);
    const selected = tickets.find((ticket) => ticket.id === ticketId);
    if (selected?.unread && !isAmazonPlatformEmail(selected)) {
      updateTicket(ticketId, (ticket) => ({ ...ticket, unread: false }));
    }
  };

  const updateDraft = (patch: Partial<ReplyDraftState>) => {
    if (!activeTicket || !activeDraft) return;
    setReplyDrafts((current) => ({
      ...current,
      [activeTicket.id]: {
        ...activeDraft,
        ...patch,
        ...(activeDraft.requiresHumanReview &&
        ((patch.body !== undefined && patch.body !== activeDraft.body) ||
          (patch.bodyHtml !== undefined && patch.bodyHtml !== activeDraft.bodyHtml))
          ? { humanReviewCompleted: false }
          : {}),
      },
    }));
  };

  const generateAiReply = async () => {
    if (!activeTicket || !activeDraft || isPlatformNotice || isClosed || aiRequestRef.current) {
      return;
    }
    setAiReplaceDialogOpen(false);
    const controller = new AbortController();
    aiRequestRef.current = controller;
    setAiGeneratingId(activeTicket.id);
    try {
      const result = await requestAiEmailReply(activeTicket, controller.signal);
      if (controller.signal.aborted) return;
      setReplyDrafts((current) => ({
        ...current,
        [activeTicket.id]: {
          ...(current[activeTicket.id] ?? activeDraft),
          body: result.body,
          bodyHtml: textToHtml(result.body),
          requiresHumanReview: result.requiresHumanReview,
          humanReviewCompleted: false,
        },
      }));
      if (result.requiresHumanReview) toast.info("AI 回复需要人工审核，审核完毕后才可发送");
      else toast.success("AI 回复已填入正文，请确认后发送");
    } catch {
      if (!controller.signal.aborted) {
        toast.error("AI 回复生成失败，请重试。");
      }
    } finally {
      if (aiRequestRef.current === controller) {
        aiRequestRef.current = null;
        setAiGeneratingId(null);
      }
    }
  };

  const addReplyAttachments = (files: FileList | null) => {
    if (!files || !activeDraft || !activeTicket) return;
    const selectedFiles = Array.from(files);
    if (attachmentInputRef.current) attachmentInputRef.current.value = "";
    try {
      validateTicketAttachmentSize(activeTicket.source, [
        ...activeDraft.attachments,
        ...selectedFiles.map((file) => ({
          id: file.name,
          name: file.name,
          sizeLabel: "",
          sizeBytes: file.size,
          mimeType: file.type,
        })),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "附件添加失败");
      return;
    }
    const attachments = selectedFiles.map((file, index) => ({
      id: `reply-att-${Date.now()}-${index}`,
      name: file.name,
      sizeLabel: formatFileSize(file.size),
      sizeBytes: file.size,
      mimeType: file.type || "application/octet-stream",
      url: URL.createObjectURL(file),
    }));
    const combined = [...activeDraft.attachments, ...attachments];
    updateDraft({
      attachments: activeTicket.source === "amazon_email" ? combined : combined.slice(0, 5),
    });
  };

  const sendReply = () => {
    if (!activeTicket || !activeDraft || isClosed) return;
    if (aiRequestRef.current) return;
    if (needsHumanReview(activeDraft)) {
      toast.info("请先完成人工审核");
      return;
    }
    try {
      const sentAt = formatDateTime(new Date());
      const input = {
        to: activeDraft.to,
        subject: activeDraft.subject,
        body: activeDraft.body,
        bodyHtml: sanitizeRichTextHtml(activeDraft.bodyHtml),
        attachments: activeDraft.attachments,
      };
      const updated = activeDraft.retryMessageId
        ? retryFailedTicketEmail(activeTicket, activeDraft.retryMessageId, sentAt, input)
        : sendTicketEmail(activeTicket, input, sentAt);
      const forwarded = updated.replies.at(-1)?.action === "forward";
      const updateWorkflow = !forwarded && !isPlatformNotice;
      const keepProcessing = processingSelections[activeTicket.id];
      const saved = updateTicket(activeTicket.id, () =>
        updateWorkflow ? { ...updated, status: keepProcessing ? "processing" : "closed" } : updated,
      );
      if (!saved) return;
      setReplyDrafts((current) => ({
        ...current,
        [activeTicket.id]: {
          ...activeDraft,
          body: "",
          bodyHtml: "",
          attachments: [],
          retryMessageId: undefined,
          requiresHumanReview: false,
          humanReviewCompleted: false,
        },
      }));
      setReplyExpanded(false);
      toast.success(activeDraft.retryMessageId ? "邮件已重新发送" : "邮件已发送", {
        description: updateWorkflow
          ? `已发送至 ${updated.contact}，${keepProcessing ? "保留持续处理状态" : "已标记处理完毕"}`
          : `已发送至 ${input.to.trim()}`,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "邮件发送失败，请重试");
    }
  };

  const toggleProcessing = (checked: boolean) => {
    if (!activeTicket || isPlatformNotice) return;
    const saved = updateTicket(activeTicket.id, (ticket) =>
      checked
        ? markTicketProcessing(ticket)
        : { ...ticket, status: ticket.replies.length > 0 ? "replied" : "new" },
    );
    if (!saved) return;
    setProcessingSelections((current) => ({ ...current, [activeTicket.id]: checked }));
    toast.success(checked ? "已标记为持续处理" : "已取消持续处理标记");
  };

  const markAsCompleted = () => {
    if (!activeTicket || isPlatformNotice || aiRequestRef.current) return;
    if (isClosed) {
      toast.info("当前工单已处理完毕");
      return;
    }
    const updated = completeTicketWithoutReply(activeTicket);
    if (!updateTicket(activeTicket.id, () => updated)) return;
    setProcessingSelections((current) => ({ ...current, [activeTicket.id]: false }));
    setReplyExpanded(false);
    if (activeTicket.source === "amazon_email") {
      setAmazonResolveReminderOpen(true);
      return;
    }
    toast.success("工单已处理完毕", {
      description: "未发送邮件，当前草稿和原回复状态保持不变",
    });
  };

  const openForwardDialog = () => {
    if (!activeTicket || activeTicket.source === "amazon_email") return;
    if (activeTicket.status === "closed") {
      toast.error("已处理完毕的工单不能转发邮件");
      return;
    }
    setForwardMode("saved");
    setNewForwardAddress("");
    setForwardAddress(savedForwardAddresses[0] ?? "");
    setForwardDialogOpen(true);
  };

  const closeForwardDialog = () => {
    setForwardDialogOpen(false);
    setForwardMode("saved");
    setNewForwardAddress("");
  };

  const forwardLatestMessage = () => {
    if (!activeTicket || activeTicket.source === "amazon_email") return;
    const address =
      forwardMode === "new" ? newForwardAddress.trim().toLowerCase() : forwardAddress.trim();
    if (!isEmailAddress(address)) {
      toast.error(forwardMode === "new" ? "请输入有效的新增转发邮箱" : "请选择有效的转发邮箱");
      return;
    }
    const message = forwardSourceMessage;
    if (!message) {
      toast.error("请选择要转发的邮件");
      return;
    }
    const forwarded = buildForwardedMessage(message);
    try {
      const updated = sendTicketEmail(activeTicket, {
        to: address,
        subject: `Fwd: ${message.subject.replace(/^(?:Re|Fwd):\s*/i, "")}`,
        body: forwarded.text,
        bodyHtml: forwarded.html,
        attachments: message.attachments,
        action: "forward",
      });
      updateTicket(activeTicket.id, () => updated);
      closeForwardDialog();
      toast.success("邮件已转发", { description: `已转发至 ${address}` });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "邮件转发失败");
    }
  };

  const quickRetryFailedMessage = (message: TicketThreadMessage) => {
    if (!activeTicket || aiRequestRef.current) return;
    try {
      const updated = retryFailedTicketEmail(activeTicket, message.id);
      if (!updateTicket(activeTicket.id, () => updated)) return;
      setReplyDrafts((current) => {
        const draft = current[activeTicket.id];
        if (draft?.retryMessageId !== message.id) return current;
        return { ...current, [activeTicket.id]: { ...draft, retryMessageId: undefined } };
      });
      toast.success("邮件已重新发送", { description: `已发送至 ${message.to}` });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "重新发送失败");
    }
  };

  const editFailedMessage = (message: TicketThreadMessage) => {
    if (!activeTicket || activeTicket.status === "closed" || aiRequestRef.current) return;
    setReplyDrafts((current) => ({
      ...current,
      [activeTicket.id]: {
        to: message.to,
        subject: message.subject,
        body: message.body,
        bodyHtml: message.bodyHtml ?? textToHtml(message.body),
        attachments: message.attachments,
        retryMessageId: message.id,
      },
    }));
    setReplyExpanded(true);
    toast.info("失败邮件已载入回复框，可修改后重新发送");
  };

  return (
    <div className="fixed inset-0 flex h-dvh overflow-clip overscroll-none bg-background [contain:layout_paint]">
      <AppSidebar />

      <section
        className={cn(
          "flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r bg-card",
          sourceFilter === "amazon_email" ? "w-[320px] xl:w-[340px]" : "w-[420px]",
        )}
      >
        <header className="shrink-0 border-b px-4 pb-3 pt-4">
          <div className="flex items-start gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold">邮件工单</h1>
              </div>
            </div>
          </div>

          <div
            className="mt-3 grid grid-cols-3 border-b"
            role="group"
            aria-label="ERP邮件、客服工单与Amazon邮件"
          >
            {(
              [
                { value: "email", label: "ERP邮件", icon: Mail },
                { value: "web_widget", label: "客服工单", icon: Inbox },
                { value: "amazon_email", label: "Amazon邮件", icon: Mail },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={sourceFilter === value}
                onClick={() => {
                  setSourceFilter(value);
                  setMailboxFilter("all");
                  setPage(1);
                  setReplyExpanded(false);
                  setAmazonResolveReminderOpen(false);
                }}
                className={cn(
                  "inline-flex h-10 items-center justify-center gap-1.5 border-b-2 text-xs font-medium transition-colors",
                  sourceFilter === value
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div
            className={cn(
              "mt-3 grid gap-1.5",
              isEmailOrigin(sourceFilter) && showTicketFilters ? "grid-cols-3" : "grid-cols-2",
            )}
          >
            <select
              value={timeRange}
              onChange={(event) => setTimeRange(event.target.value as TimeRange)}
              aria-label="时间范围"
              className="h-9 min-w-0 rounded-md border bg-background px-2 text-[11px] outline-none focus:border-primary"
            >
              <option value="7">近 7 天</option>
              <option value="30">近 1 个月</option>
              <option value="90">近 3 个月</option>
              <option value="180">近 6 个月</option>
              <option value="custom">自定义时间</option>
            </select>
            {isEmailOrigin(sourceFilter) && (
              <select
                value={mailboxFilter}
                onChange={(event) => setMailboxFilter(event.target.value)}
                aria-label="邮件来源邮箱"
                className="h-9 min-w-0 rounded-md border bg-background px-2 text-[11px] outline-none focus:border-primary"
              >
                <option value="all">全部来源邮箱</option>
                {mailboxOptions.map((mailbox) => (
                  <option key={mailbox} value={mailbox}>
                    {mailbox}
                  </option>
                ))}
              </select>
            )}
            {showTicketFilters && (
              <select
                value={assigneeFilter}
                onChange={(event) => setAssigneeFilter(event.target.value)}
                aria-label="处理人"
                className="h-9 min-w-0 rounded-md border bg-background px-2 text-[11px] outline-none focus:border-primary"
              >
                <option value="all">全部处理人</option>
                <option value="unassigned">未分配</option>
                {assigneeOptions.map((assignee) => (
                  <option key={assignee} value={assignee}>
                    {assignee}
                  </option>
                ))}
              </select>
            )}
          </div>

          {timeRange === "custom" && (
            <div className="mt-2">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(event) => setCustomStartDate(event.target.value)}
                  aria-label="开始日期"
                  aria-invalid={Boolean(customRangeError)}
                  className="h-8 min-w-0 rounded-md border bg-background px-2 text-[11px] outline-none focus:border-primary"
                />
                <span className="text-[10px] text-muted-foreground">至</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(event) => setCustomEndDate(event.target.value)}
                  aria-label="结束日期"
                  aria-invalid={Boolean(customRangeError)}
                  className="h-8 min-w-0 rounded-md border bg-background px-2 text-[11px] outline-none focus:border-primary"
                />
              </div>
              {customRangeError && (
                <p className="mt-1 text-[10px] text-destructive">{customRangeError}</p>
              )}
            </div>
          )}

          <div className="mt-2 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="搜索客户邮箱、主题、正文或订单号"
                placeholder={
                  sourceFilter === "amazon_email" ? "搜索邮件" : "搜索客户邮箱、主题、正文或订单号"
                }
                className="h-9 w-full rounded-md border bg-background pl-8 pr-8 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted"
                  aria-label="清空搜索"
                  title="清空"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {sourceFilter === "amazon_email" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`筛选邮件来源，当前为${amazonMessageFilters[amazonMessageFilter].label}`}
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border bg-background px-2.5 text-xs font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40",
                      amazonMessageFilter === "nonBuyer" &&
                        "border-primary/25 bg-primary/10 text-primary",
                    )}
                  >
                    <Filter className="size-3.5" aria-hidden="true" />
                    {amazonMessageFilters[amazonMessageFilter].buttonLabel}
                    <ChevronDown className="size-3" aria-hidden="true" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuRadioGroup
                    value={amazonMessageFilter}
                    onValueChange={(value) => setAmazonMessageFilter(value as AmazonMessageFilter)}
                  >
                    {Object.entries(amazonMessageFilters).map(([value, { label }]) => (
                      <DropdownMenuRadioItem key={value} value={value} className="text-xs">
                        {label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {showTicketFilters && (
            <div className="mt-2 flex flex-wrap gap-1 pb-1" role="group" aria-label="邮件状态">
              <button
                type="button"
                aria-pressed={statusFiltersSelected.length === 0}
                onClick={() => {
                  setStatusFiltersSelected([]);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                  statusFiltersSelected.length === 0
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                全部
              </button>
              {statusFilters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={statusFiltersSelected.includes(filter.value)}
                  onClick={() => {
                    setStatusFiltersSelected((current) =>
                      toggleTicketStatusFilter(current, filter.value),
                    );
                    setPage(1);
                  }}
                  className={cn(
                    "shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                    statusFiltersSelected.includes(filter.value)
                      ? filter.value === "failed"
                        ? "bg-destructive text-destructive-foreground"
                        : "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          )}
        </header>

        <TicketInboxList
          key={currentPage}
          tickets={visibleTickets}
          activeTicketId={activeTicket?.id}
          source={sourceFilter}
          onSelect={selectTicket}
        />
        {filteredTickets.length > 0 && (
          <footer className="shrink-0 border-t px-2 py-2">
            <TicketInboxPagination
              page={currentPage}
              pageCount={pageCount}
              onPageChange={setPage}
            />
          </footer>
        )}
      </section>

      {activeTicket && activeDraft ? (
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-muted/15">
          <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b bg-card px-5 py-3">
            <div className="min-w-0 flex-[1_1_240px]">
              <div className="flex flex-wrap items-center gap-1.5">
                {!isPlatformNotice && (
                  <>
                    <PrimaryTicketStatusPill ticket={activeTicket} />
                    <ReplyStatusPill status={getTicketReplyStatus(activeTicket)} />
                  </>
                )}
                <SourcePill source={activeTicket.source} />
                {isEmailOrigin(activeTicket.source) && (
                  <span className="text-[10px] text-muted-foreground">
                    来源邮箱：{activeTicket.mailbox ?? "未提供"}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-base font-semibold [overflow-wrap:anywhere]">
                {activeTicket.title}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                {activeTicket.contact}
                {!isPlatformNotice && activeTicket.relatedOrderId
                  ? ` · 订单 ${activeTicket.relatedOrderId}`
                  : ""}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {isAmazonBuyerEmail && (
                <button
                  type="button"
                  onClick={() => setOrderDetailsOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-muted xl:hidden"
                >
                  <Package className="h-3.5 w-3.5" />
                  订单详情
                </button>
              )}
              {activeTicket.source !== "amazon_email" && (
                <button
                  type="button"
                  onClick={openForwardDialog}
                  disabled={activeTicket.status === "closed"}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium text-muted-foreground hover:bg-muted disabled:cursor-default disabled:opacity-60"
                  title="选择邮件转发"
                >
                  <Forward className="h-3.5 w-3.5" />
                  转发
                </button>
              )}
              {!isPlatformNotice && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={markAsCompleted}
                    disabled={isClosed || aiGenerating}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium text-success hover:bg-success/10 disabled:cursor-default disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isClosed ? "已处理完毕" : "处理完毕"}
                  </button>
                  {amazonResolveReminderOpen && (
                    <AmazonResolveReminder
                      className="right-0 top-full mt-2"
                      onDismiss={() => setAmazonResolveReminderOpen(false)}
                    />
                  )}
                </div>
              )}
            </div>
          </header>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <div className="mx-auto max-w-4xl space-y-3">
              <div className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                回复链起始于 {activeTicket.submittedAt}
                <span className="h-px flex-1 bg-border" />
              </div>
              {activeMessages.map((message) => (
                <ThreadMessage
                  key={message.id}
                  message={message}
                  ticketSource={activeTicket.source}
                  showOriginalEmail={isAmazonBuyerEmail}
                  onPreviewAttachment={setPreviewAttachment}
                  onQuickRetry={isPlatformNotice ? undefined : quickRetryFailedMessage}
                  onEditFailed={
                    activeTicket.source === "amazon_email" || activeTicket.status === "closed"
                      ? undefined
                      : editFailedMessage
                  }
                  retryDisabled={aiGenerating}
                />
              ))}
            </div>
          </div>

          <section
            ref={replySectionRef}
            hidden={isClosed}
            className={cn(
              "scrollbar-thin max-h-full shrink-0 overflow-y-auto overscroll-contain border-t bg-card px-5",
              replyExpanded ? "max-h-[520px] py-3" : "py-2",
            )}
          >
            <div className="mx-auto max-w-4xl">
              <button
                type="button"
                onClick={() => setReplyExpanded((expanded) => !expanded)}
                aria-expanded={replyExpanded}
                aria-label={replyExpanded ? "缩小邮件回复框" : "放大邮件回复框"}
                title={replyExpanded ? "缩小邮件回复框" : "放大邮件回复框"}
                className={cn(
                  "flex h-8 w-full items-center justify-between gap-3 rounded px-1 text-left hover:bg-muted/50",
                  replyExpanded && "mb-2",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Reply className="h-4 w-4 shrink-0 text-primary" />
                  <span className="shrink-0 text-sm font-semibold">邮件回复</span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    发件邮箱：{activeTicket.mailbox ?? "service@neewer.com"}
                  </span>
                </span>
                {replyExpanded ? (
                  <Minimize2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <Maximize2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </button>
              {replyExpanded && (
                <>
                  <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center border-b text-xs">
                    <label htmlFor="ticket-reply-to" className="text-muted-foreground">
                      收件人
                    </label>
                    <input
                      id="ticket-reply-to"
                      value={activeDraft.to}
                      onChange={(event) => updateDraft({ to: event.target.value })}
                      disabled={isClosed}
                      className="h-8 min-w-0 bg-transparent outline-none placeholder:text-muted-foreground disabled:opacity-50"
                      placeholder="访客邮箱"
                    />
                  </div>
                  {threadAttachments.length > 0 && (
                    <div className="border-b py-2">
                      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Paperclip className="h-3.5 w-3.5" />
                        <span>往来附件</span>
                        <span className="rounded bg-muted px-1.5 text-[9px]">
                          {threadAttachments.length}
                        </span>
                      </div>
                      <div className="scrollbar-thin flex gap-1.5 overflow-x-auto pb-0.5">
                        {threadAttachments.map(({ attachment, message }) => (
                          <button
                            key={`${message.id}-${attachment.id}`}
                            type="button"
                            onClick={() => setPreviewAttachment(attachment)}
                            className="inline-flex h-7 max-w-52 shrink-0 items-center gap-1.5 rounded-md border bg-background px-2 text-[10px] text-muted-foreground hover:border-primary/40 hover:text-primary"
                            title={`${message.sentAt} · ${attachment.name}`}
                          >
                            <FileText className="h-3 w-3 shrink-0" />
                            <span className="truncate">{attachment.name}</span>
                            <Eye className="h-3 w-3 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="relative" aria-busy={aiGenerating}>
                    <RichTextEditor
                      key={activeTicket.id}
                      value={activeDraft.bodyHtml}
                      disabled={isClosed || aiGenerating}
                      placeholder={
                        isClosed ? "工单已关闭，无法继续回复" : "输入邮件内容，Enter 换行..."
                      }
                      onChange={({ html, text }) => updateDraft({ bodyHtml: html, body: text })}
                    />
                    {aiGenerating && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-md border border-primary/20 bg-background/95 px-4 py-3 text-center"
                      >
                        <Loader2
                          aria-hidden="true"
                          className="h-6 w-6 animate-spin text-primary motion-reduce:animate-none"
                        />
                        <p className="text-sm font-medium text-primary">AI 正在生成回复，请稍候…</p>
                      </div>
                    )}
                  </div>

                  {activeDraft.attachments.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {activeDraft.attachments.map((attachment) => (
                        <span
                          key={attachment.id}
                          className="inline-flex items-center gap-1 rounded-md border bg-muted/30 px-2 py-1 text-[11px]"
                        >
                          <Paperclip className="h-3 w-3 text-muted-foreground" />
                          {attachment.name}
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft({
                                attachments: activeDraft.attachments.filter(
                                  (item) => item.id !== attachment.id,
                                ),
                              })
                            }
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={`移除附件 ${attachment.name}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isPlatformNotice && (
                        <button
                          type="button"
                          onClick={() =>
                            activeDraft.body.trim()
                              ? setAiReplaceDialogOpen(true)
                              : void generateAiReply()
                          }
                          disabled={aiGenerating || isClosed}
                          aria-busy={aiGenerating}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-2.5 text-xs font-medium text-primary hover:bg-primary/10 disabled:cursor-wait disabled:opacity-60"
                        >
                          {aiGenerating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {aiGenerating ? "生成中…" : "AI 回复"}
                        </button>
                      )}
                      <input
                        ref={attachmentInputRef}
                        type="file"
                        multiple
                        hidden
                        onChange={(event) => addReplyAttachments(event.target.files)}
                      />
                      <button
                        type="button"
                        onClick={() => attachmentInputRef.current?.click()}
                        disabled={isClosed}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        添加附件
                      </button>
                      <span className="text-[10px] text-muted-foreground">
                        {activeTicket.source === "amazon_email"
                          ? `附件合计最多 ${AMAZON_ATTACHMENT_LIMIT_MB} MB`
                          : "最多 5 个附件"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <div className="flex items-center gap-2">
                        {activeDraft.requiresHumanReview && (
                          <label className="inline-flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap px-1 text-xs font-medium">
                            <input
                              type="checkbox"
                              checked={activeDraft.humanReviewCompleted ?? false}
                              onChange={(event) =>
                                updateDraft({ humanReviewCompleted: event.target.checked })
                              }
                              disabled={aiGenerating}
                              className="h-4 w-4 cursor-pointer rounded-sm border-border accent-primary disabled:cursor-not-allowed disabled:opacity-40"
                            />
                            人工审核完毕
                          </label>
                        )}
                        {!isPlatformNotice && (
                          <label className="inline-flex h-9 cursor-pointer items-center gap-2 px-1 text-xs font-medium">
                            <input
                              type="checkbox"
                              checked={processingSelections[activeTicket.id] ?? false}
                              onChange={(event) => toggleProcessing(event.target.checked)}
                              className="h-4 w-4 cursor-pointer rounded-sm border-border accent-primary"
                            />
                            标记持续处理
                          </label>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={sendReply}
                        disabled={
                          !activeDraft.body.trim() ||
                          isClosed ||
                          aiGenerating ||
                          needsHumanReview(activeDraft)
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Send className="h-4 w-4" />
                        {activeDraft.retryMessageId ? "重新发送" : "发送邮件"}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        </main>
      ) : (
        <main className="relative flex flex-1 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
          {amazonResolveReminderOpen && (
            <AmazonResolveReminder
              className="right-5 top-5"
              onDismiss={() => setAmazonResolveReminderOpen(false)}
            />
          )}
          <MailOpen className="h-8 w-8 opacity-50" />
          请选择一封邮件工单
        </main>
      )}
      {activeTicket && isAmazonBuyerEmail && (
        <AmazonOrderPanel
          key={activeTicket.id}
          ticket={activeTicket}
          open={orderDetailsOpen}
          onOpenChange={setOrderDetailsOpen}
        />
      )}
      <Dialog open={aiReplaceDialogOpen && !isPlatformNotice} onOpenChange={setAiReplaceDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>替换当前回复正文？</DialogTitle>
            <DialogDescription>生成的 AI 回复将替换当前正文。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setAiReplaceDialogOpen(false)}
              className="h-9 rounded-md border px-4 text-sm"
            >
              保留草稿
            </button>
            <button
              type="button"
              onClick={() => void generateAiReply()}
              className="h-9 rounded-md bg-primary px-4 text-sm text-primary-foreground"
            >
              生成并替换
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AttachmentPreviewDialog
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
      <Dialog open={forwardDialogOpen} onOpenChange={(open) => !open && closeForwardDialog()}>
        <DialogContent className="max-w-md gap-0 p-0">
          <DialogHeader className="border-b px-5 py-4 pr-12">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Forward className="h-4 w-4 text-primary" />
              转发邮件
            </DialogTitle>
            <DialogDescription className="text-xs">
              默认转发当前邮件链最后一封邮件；请选择转发地址，新增邮箱仅用于本次转发。
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 px-5 py-4">
            <div
              role="tablist"
              aria-label="转发地址类型"
              className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={forwardMode === "saved"}
                onClick={() => {
                  setForwardMode("saved");
                  setNewForwardAddress("");
                }}
                className={cn(
                  "inline-flex h-8 items-center justify-center gap-1.5 rounded px-2 text-xs font-medium",
                  forwardMode === "saved"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground",
                )}
              >
                <Mail className="h-3.5 w-3.5" />
                转发至
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={forwardMode === "new"}
                onClick={() => {
                  setForwardMode("new");
                  setNewForwardAddress("");
                }}
                className={cn(
                  "inline-flex h-8 items-center justify-center gap-1.5 rounded px-2 text-xs font-medium",
                  forwardMode === "new"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground",
                )}
              >
                <Plus className="h-3.5 w-3.5" />
                新增转发地址
              </button>
            </div>

            {forwardMode === "saved" ? (
              <div>
                <label htmlFor="forward-address" className="mb-1.5 block text-xs font-medium">
                  选择已有地址
                </label>
                <select
                  id="forward-address"
                  value={forwardAddress}
                  onChange={(event) => setForwardAddress(event.target.value)}
                  className="h-9 w-full rounded-md border bg-background px-2.5 text-sm outline-none focus:border-primary"
                >
                  {savedForwardAddresses.map((address) => (
                    <option key={address} value={address}>
                      {address}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="new-forward-address" className="mb-1.5 block text-xs font-medium">
                  新增转发地址
                </label>
                <input
                  id="new-forward-address"
                  type="email"
                  value={newForwardAddress}
                  onChange={(event) => setNewForwardAddress(event.target.value)}
                  placeholder="name@example.com"
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>
            )}

            {forwardSourceMessage && (
              <div className="border-l-2 border-primary/35 bg-muted/30 px-3 py-2.5">
                <p className="truncate text-xs font-medium">{forwardSourceMessage.subject}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  来自 {forwardSourceMessage.from} · {forwardSourceMessage.sentAt}
                  {forwardSourceMessage.attachments.length
                    ? ` · ${forwardSourceMessage.attachments.length} 个附件`
                    : ""}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  本次将转发{forwardSourceMessage.direction === "inbound" ? "用户邮件" : "客服邮件"}
                  内容
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="border-t px-5 py-3">
            <button
              type="button"
              onClick={closeForwardDialog}
              className="h-9 rounded-md border px-4 text-sm font-medium hover:bg-muted"
            >
              取消转发
            </button>
            <button
              type="button"
              onClick={forwardLatestMessage}
              disabled={forwardMode === "new" ? !newForwardAddress.trim() : !forwardAddress.trim()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
            >
              <Forward className="h-4 w-4" />
              直接转发
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AmazonResolveReminder({
  className,
  onDismiss,
}: {
  className: string;
  onDismiss: () => void;
}) {
  return (
    <div
      className={cn(
        "absolute z-20 w-60 rounded-lg border bg-popover p-3 text-popover-foreground shadow-md",
        className,
      )}
    >
      <p role="status" className="text-xs leading-relaxed">
        记得去亚马逊卖家后台点击 Resolve。
      </p>
      <div className="mt-1 flex justify-end">
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
        >
          知道了
        </button>
      </div>
    </div>
  );
}

type InboxPageItem = number | "leading-ellipsis" | "trailing-ellipsis";

function getInboxPageItems(page: number, pageCount: number): InboxPageItem[] {
  if (pageCount <= 6) return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (page <= 3) return [1, 2, 3, 4, "trailing-ellipsis", pageCount];
  if (page >= pageCount - 2) {
    return [1, "leading-ellipsis", pageCount - 3, pageCount - 2, pageCount - 1, pageCount];
  }

  return [
    1,
    page === 4 ? 2 : "leading-ellipsis",
    page - 1,
    page,
    page + 1,
    page === pageCount - 3 ? pageCount - 1 : "trailing-ellipsis",
    pageCount,
  ];
}

function TicketInboxPagination({
  page,
  pageCount,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  const [pageInput, setPageInput] = useState<string | null>(null);
  const pageButtonClass =
    "inline-flex h-8 min-w-6 items-center justify-center rounded px-0.5 text-sm font-medium tabular-nums text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30";

  const goToPage = (nextPage: number) => {
    setPageInput(null);
    onPageChange(nextPage);
  };

  return (
    <Pagination aria-label="邮件分页" className="flex-wrap items-center gap-x-2.5 gap-y-1.5">
      <PaginationContent className="gap-0">
        <PaginationItem>
          <button
            type="button"
            aria-label="上一页"
            disabled={page === 1}
            onClick={() => goToPage(page - 1)}
            className={pageButtonClass}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </PaginationItem>
        {getInboxPageItems(page, pageCount).map((item) => (
          <PaginationItem key={item}>
            {typeof item === "number" ? (
              <button
                type="button"
                aria-label={`第 ${item} 页`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => goToPage(item)}
                className={cn(pageButtonClass, item === page && "font-semibold text-primary")}
              >
                {item}
              </button>
            ) : (
              <PaginationEllipsis className="h-8 w-6 text-foreground" />
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <button
            type="button"
            aria-label="下一页"
            disabled={page === pageCount}
            onClick={() => goToPage(page + 1)}
            className={pageButtonClass}
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </PaginationItem>
      </PaginationContent>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const input = pageInput?.trim() ?? "";
          const nextPage = Number(input);
          if (/^\d+$/.test(input) && nextPage >= 1 && nextPage <= pageCount) {
            goToPage(nextPage);
          } else {
            setPageInput(null);
          }
        }}
      >
        <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
          Go to
          <input
            type="text"
            inputMode="numeric"
            aria-label="跳转页码"
            title={`输入 1 到 ${pageCount} 之间的页码后按回车`}
            value={pageInput ?? String(page)}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setPageInput(event.target.value)}
            onBlur={() => setPageInput(null)}
            className="h-8 w-10 rounded-md border bg-background px-1 text-center text-sm tabular-nums text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </label>
      </form>
    </Pagination>
  );
}

function TicketInboxList({
  tickets,
  activeTicketId,
  source,
  onSelect,
}: {
  tickets: SupportTicket[];
  activeTicketId?: string;
  source: TicketOrigin;
  onSelect: (ticketId: string) => void;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (source !== "amazon_email") return;
    const refresh = () => setNow(Date.now());
    refresh();
    const interval = window.setInterval(refresh, 1000);
    return () => window.clearInterval(interval);
  }, [source]);

  return (
    <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {tickets.map((ticket) => (
        <TicketListItem
          key={ticket.id}
          ticket={ticket}
          active={ticket.id === activeTicketId}
          now={now}
          onSelect={() => onSelect(ticket.id)}
        />
      ))}
      {tickets.length === 0 && (
        <div className="flex h-48 flex-col items-center justify-center gap-2 px-8 text-center text-sm text-muted-foreground">
          <Inbox className="h-6 w-6 opacity-50" />
          当前条件下没有{isEmailOrigin(source) ? "邮件" : "工单"}
        </div>
      )}
    </div>
  );
}

function TicketListItem({
  ticket,
  active,
  now,
  onSelect,
}: {
  ticket: SupportTicket;
  active: boolean;
  now: number | null;
  onSelect: () => void;
}) {
  const isAmazon = ticket.source === "amazon_email";
  const isPlatformNotice = isAmazonPlatformEmail(ticket);
  const sender = isAmazon ? getTicketSender(ticket) : ticket.contact;
  const receivedAt = getTicketReceivedAt(ticket);
  const replyStatus = isPlatformNotice ? null : getTicketReplyStatus(ticket);
  const showCountdown = isAmazon && replyStatus !== null && replyStatus !== "sent";
  const countdown =
    showCountdown && now !== null ? getTicketReceiptCountdown(receivedAt, now) : null;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "relative w-full border-b px-4 py-3 text-left transition-colors hover:bg-muted/50",
        active && "bg-primary/5",
      )}
    >
      {active && <span className="absolute inset-y-0 left-0 w-0.5 bg-primary" />}
      <dl className="grid grid-cols-[42px_minmax(0,1fr)_52px_max-content] items-center gap-x-2 gap-y-1.5">
        <dt className="text-[10px] text-muted-foreground">来源类型</dt>
        <dd className="min-w-0">
          <SourcePill source={ticket.source} />
        </dd>
        <dt className="text-[10px] text-muted-foreground">收件日期</dt>
        <dd className="whitespace-nowrap text-[10px] text-muted-foreground">
          <time>{receivedAt}</time>
        </dd>
        {isEmailOrigin(ticket.source) && (
          <>
            <dt className="text-[10px] text-muted-foreground">来源邮箱</dt>
            <dd
              className="col-span-3 truncate text-[11px] text-muted-foreground"
              title={ticket.mailbox}
            >
              {ticket.mailbox ?? "未提供"}
            </dd>
          </>
        )}

        <dt className="text-[10px] text-muted-foreground">主题</dt>
        <dd
          className={cn(
            "col-span-3 line-clamp-2 text-xs leading-5",
            ticket.unread && !isPlatformNotice ? "font-semibold" : "font-medium",
          )}
        >
          {ticket.title}
        </dd>

        <dt className="text-[10px] text-muted-foreground">{isAmazon ? "发件地址" : "买家邮箱"}</dt>
        <dd
          className={cn(
            "min-w-0 truncate text-[11px] text-muted-foreground",
            isPlatformNotice && "col-span-3",
          )}
          title={sender}
        >
          {sender}
        </dd>
        {replyStatus !== null && (
          <>
            <dt className="text-[10px] text-muted-foreground">处理人</dt>
            <dd
              className={cn(
                "max-w-24 truncate text-[11px]",
                ticket.assignee ? "font-medium text-foreground" : "text-muted-foreground",
              )}
              title={ticket.assignee ?? "未分配"}
            >
              {ticket.assignee ?? "未分配"}
            </dd>
            <dt className="text-[10px] text-muted-foreground">状态</dt>
            <dd className="flex flex-wrap gap-1">
              <PrimaryTicketStatusPill ticket={ticket} prominent />
            </dd>
            <dt className="text-[10px] text-muted-foreground">回复状态</dt>
            <dd className={isAmazon ? "flex items-center justify-between gap-1" : undefined}>
              <ReplyStatusPill status={replyStatus} />
              {showCountdown && (
                <span
                  role="timer"
                  aria-label={
                    countdown ? `收件后 24 小时倒计时，${countdown.label}` : "收件后 24 小时倒计时"
                  }
                  title={countdown?.label}
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-destructive text-[10px] font-semibold leading-none tabular-nums text-destructive"
                >
                  {countdown?.remainingHours ?? countdown?.label ?? "—"}
                </span>
              )}
            </dd>
          </>
        )}
      </dl>
    </button>
  );
}

function AmazonOrderPanel({
  ticket,
  open,
  onOpenChange,
}: {
  ticket: SupportTicket;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const initialOrderNumber = ticket.relatedOrderId ?? "";
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [orderInput, setOrderInput] = useState(initialOrderNumber);
  const [submittedOrderNumber, setSubmittedOrderNumber] = useState(initialOrderNumber);
  const orderNumber = orderInput.trim();
  const order = findMockAmazonOrder(orderNumber);
  const showNotFound =
    Boolean(orderNumber) &&
    !order &&
    (orderNumber === submittedOrderNumber || /^\d{3}-\d{7}-\d{7}$/.test(orderNumber));
  const amount = order
    ? new Intl.NumberFormat("zh-CN", {
        style: "currency",
        currency: order.currency,
        currencyDisplay: "code",
      }).format(order.amount)
    : undefined;

  const content = (
    <div className="px-5 pb-5 pt-3">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setOrderInput(orderNumber);
          setSubmittedOrderNumber(orderNumber);
        }}
      >
        <input
          type="text"
          aria-label="订单号"
          placeholder="输入订单号"
          autoComplete="off"
          value={orderInput}
          onChange={(event) => setOrderInput(event.target.value)}
          className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
        <button
          type="submit"
          disabled={!orderNumber}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          查询
        </button>
      </form>
      <div aria-live="polite" className="mt-5">
        {showNotFound && (
          <p className="mb-4 text-xs text-muted-foreground">未查到该订单，请核对订单号后重试。</p>
        )}
        <h3 className="mb-4 text-sm font-semibold">购买商品</h3>
        <div className="space-y-4">
          {order?.products.length ? (
            order.products.map(({ name, imageUrl, url, asin }) => (
              <a
                key={asin}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-3 rounded-md outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                title={`${name}（新标签页打开）`}
              >
                <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-md border bg-white">
                  {failedImages.includes(imageUrl) ? (
                    <Package
                      className="h-6 w-6 text-muted-foreground"
                      aria-label="商品图片暂不可用"
                    />
                  ) : (
                    <img
                      src={imageUrl}
                      alt={name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                      onError={() => setFailedImages((current) => [...current, imageUrl])}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium leading-5 group-hover:text-primary group-hover:underline [overflow-wrap:anywhere]">
                    {name}
                    <ExternalLink className="ml-1 inline h-3 w-3" aria-hidden="true" />
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">ASIN: {asin}</p>
                </div>
              </a>
            ))
          ) : (
            <p className="text-xs text-muted-foreground">暂无商品信息</p>
          )}
        </div>
        <hr className="my-5 border-border" />
        <dl className="space-y-3 text-xs">
          {[
            ["订单号", order?.orderNumber ?? (showNotFound ? orderNumber : undefined)],
            ["订单日期", order?.orderDate],
            ["数量", order?.quantity],
            ["金额", amount],
            ["站点", order?.site],
            ["状态", order?.status],
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-baseline gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium leading-5 tabular-nums [overflow-wrap:anywhere]">
                {value ?? "—"}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="订单详情"
        className="scrollbar-thin hidden h-full min-h-0 w-[280px] shrink-0 overflow-y-auto overscroll-contain border-l bg-card xl:block 2xl:w-[300px]"
      >
        <h3 className="px-5 pt-5 text-sm font-semibold">订单详情</h3>
        {content}
      </aside>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto p-0">
          <DialogHeader className="border-b px-5 py-4 pr-12">
            <DialogTitle>订单详情</DialogTitle>
            <DialogDescription className="sr-only">
              按订单号查询购买商品与订单信息
            </DialogDescription>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ThreadMessage({
  message,
  ticketSource,
  showOriginalEmail,
  onPreviewAttachment,
  onQuickRetry,
  onEditFailed,
  retryDisabled,
}: {
  message: TicketThreadMessage;
  ticketSource: TicketOrigin;
  showOriginalEmail: boolean;
  onPreviewAttachment: (attachment: TicketAttachment) => void;
  onQuickRetry?: (message: TicketThreadMessage) => void;
  onEditFailed?: (message: TicketThreadMessage) => void;
  retryDisabled: boolean;
}) {
  const inbound = message.direction === "inbound";
  const isAmazon = ticketSource === "amazon_email";
  const ccRecipients = message.cc?.map((address) => address.trim()).filter(Boolean) ?? [];
  const timestamp = (
    <time
      dateTime={message.sentAt.replace(" ", "T")}
      className="whitespace-nowrap text-[11px] tabular-nums text-muted-foreground"
    >
      {message.sentAt}
    </time>
  );
  const body = message.bodyHtml ? (
    <div
      className="text-sm leading-6 text-foreground/90 [&_a]:text-primary [&_a]:underline [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: message.bodyHtml }}
    />
  ) : (
    <p className="whitespace-pre-wrap text-sm leading-6 text-foreground/90 [overflow-wrap:anywhere]">
      {getTicketDisplayBody(message)}
    </p>
  );

  return (
    <article
      className={cn(
        "rounded-md border bg-card px-4 py-3",
        inbound ? "mr-4 lg:mr-10" : "ml-4 border-primary/25 bg-primary/[0.025] lg:ml-10",
      )}
    >
      <div className="flex items-start gap-3">
        {!isAmazon && (
          <div
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
              inbound ? "bg-muted text-foreground" : "bg-primary/10 text-primary",
            )}
          >
            {message.source === "web_widget" ? (
              <User className="h-4 w-4" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {isAmazon ? (
            body
          ) : (
            <>
              <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
                <div className="flex min-w-0 flex-[1_1_200px] flex-wrap items-center gap-1.5">
                  <span className="min-w-0 select-text text-sm font-semibold [overflow-wrap:anywhere]">
                    <span className="sr-only">发件人：</span>
                    {message.from}
                  </span>
                  <MessageSourcePill message={message} />
                  {message.deliveryStatus === "sent" && (
                    <span className="inline-flex items-center gap-1 rounded bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success">
                      {message.action === "forward" ? (
                        <Forward className="h-2.5 w-2.5" />
                      ) : (
                        <Check className="h-2.5 w-2.5" />
                      )}
                      {message.action === "forward" ? "已转发" : "已发送"}
                    </span>
                  )}
                  {message.deliveryStatus === "failed" && (
                    <span className="inline-flex items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                      <AlertCircle className="h-2.5 w-2.5" />
                      发送失败
                    </span>
                  )}
                </div>
                <div className="ml-auto leading-none">{timestamp}</div>
              </div>
              <dl className="mt-1 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-1.5 gap-y-1 text-xs leading-7 text-muted-foreground">
                <dt>发送至</dt>
                <dd className="min-w-0 select-text [overflow-wrap:anywhere]">{message.to}</dd>
                {ccRecipients.length > 0 && (
                  <>
                    <dt>抄送至</dt>
                    <dd className="min-w-0">
                      <ul className="flex flex-wrap gap-x-4 gap-y-1">
                        {ccRecipients.map((address, index) => (
                          <li
                            key={`${address}-${index}`}
                            className="min-w-0 select-text [overflow-wrap:anywhere]"
                          >
                            {address}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </>
                )}
              </dl>
              <div className="mt-3 border-t pt-3">{body}</div>
            </>
          )}

          {message.attachments.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-3">
              {message.attachments.map((attachment) => (
                <button
                  key={attachment.id}
                  type="button"
                  onClick={() => onPreviewAttachment(attachment)}
                  className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-primary"
                  aria-label={`预览附件 ${attachment.name}`}
                  title={`预览 ${attachment.name}`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  {attachment.name}
                  <span className="opacity-70">{attachment.sizeLabel}</span>
                  <Eye className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          )}

          {isAmazon && (
            <footer className="mt-1.5 flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
              {timestamp}
              {inbound && showOriginalEmail && !isAmazonPlatformSender(message.from) && (
                <AmazonOriginalEmail message={message} />
              )}
            </footer>
          )}

          {message.deliveryStatus === "failed" && onQuickRetry && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-destructive/20 bg-destructive/[0.035] px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-destructive">
                <AlertCircle className="h-3.5 w-3.5" />
                邮件未送达
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onQuickRetry(message)}
                  disabled={retryDisabled}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-destructive px-2.5 text-[11px] font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  重新发送
                </button>
                {onEditFailed && (
                  <button
                    type="button"
                    onClick={() => onEditFailed(message)}
                    disabled={retryDisabled}
                    className="inline-flex h-7 items-center gap-1 rounded-md border bg-background px-2.5 text-[11px] text-foreground hover:bg-muted disabled:opacity-50"
                  >
                    <PencilLine className="h-3.5 w-3.5" />
                    重新编辑
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function AmazonOriginalEmail({ message }: { message: TicketThreadMessage }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <FileText className="h-3 w-3" aria-hidden="true" />
          原始邮件
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-2rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
          <DialogTitle className="text-sm">原始邮件</DialogTitle>
          <DialogDescription className="break-words text-xs">{message.subject}</DialogDescription>
        </DialogHeader>
        {message.originalHtml ? (
          <iframe
            title="Amazon原始邮件"
            sandbox=""
            referrerPolicy="no-referrer"
            srcDoc={`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;">${message.originalHtml}`}
            className="h-[75vh] min-h-0 w-full border-0 bg-white"
          />
        ) : (
          <div className="p-10 text-center text-sm text-muted-foreground">原始邮件暂不可用</div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AttachmentPreviewDialog({
  attachment,
  onClose,
}: {
  attachment: TicketAttachment | null;
  onClose: () => void;
}) {
  const previewUrl = attachment ? getAttachmentPreviewUrl(attachment) : undefined;
  const [downloading, setDownloading] = useState(false);

  const downloadAttachment = async () => {
    if (!attachment || !previewUrl || downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(previewUrl);
      if (!response.ok) throw new Error("附件下载失败");
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = attachment.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      toast.error("附件下载失败，请稍后重试");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={Boolean(attachment)} onOpenChange={(open) => !open && onClose()}>
      {attachment && (
        <DialogContent className="flex max-h-[88vh] max-w-4xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
            <DialogTitle className="truncate text-sm">{attachment.name}</DialogTitle>
            <DialogDescription className="text-xs">
              {attachment.sizeLabel} · {attachment.mimeType}
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/30 p-5">
            {attachment.mimeType.startsWith("image/") && previewUrl ? (
              <img
                src={previewUrl}
                alt={attachment.name}
                className="max-h-[68vh] max-w-full object-contain"
              />
            ) : attachment.mimeType.startsWith("video/") && previewUrl ? (
              <video
                src={previewUrl}
                controls
                preload="metadata"
                className="max-h-[68vh] max-w-full bg-black"
              >
                当前浏览器无法播放该视频。
              </video>
            ) : attachment.mimeType === "application/pdf" &&
              previewUrl?.startsWith("/mock-attachments/") ? (
              <img
                src={previewUrl.replace(/\.pdf$/, ".png")}
                alt={attachment.name}
                className="max-h-[68vh] max-w-full object-contain"
              />
            ) : attachment.mimeType === "application/pdf" && previewUrl ? (
              <iframe
                src={previewUrl}
                title={attachment.name}
                className="h-[68vh] w-full border bg-white"
              />
            ) : attachment.id === "att-widget-order" ? (
              <OrderStatusAttachmentPreview />
            ) : attachment.mimeType === "application/pdf" ? (
              <PdfAttachmentPreview attachment={attachment} />
            ) : (
              <GenericAttachmentPreview attachment={attachment} />
            )}
          </div>
          <DialogFooter className="shrink-0 items-center border-t px-5 py-3">
            {!previewUrl && (
              <span className="mr-auto text-xs text-muted-foreground">原文件暂不可用</span>
            )}
            <button
              type="button"
              disabled={!previewUrl || downloading}
              onClick={downloadAttachment}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? "下载中…" : "下载附件"}
            </button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

function OrderStatusAttachmentPreview() {
  return (
    <div className="w-full max-w-2xl border bg-white p-6 text-slate-900 shadow-sm">
      <div className="flex items-start justify-between border-b pb-4">
        <div>
          <p className="text-xs text-slate-500">Order status</p>
          <h3 className="mt-1 text-xl font-semibold">Order #N210948</h3>
        </div>
        <span className="rounded bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
          Warehouse processing
        </span>
      </div>
      <div className="grid grid-cols-3 gap-4 border-b py-5 text-sm">
        <div>
          <p className="text-xs text-slate-500">Order date</p>
          <p className="mt-1 font-medium">2026-08-15</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Payment</p>
          <p className="mt-1 font-medium">Paid</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Tracking number</p>
          <p className="mt-1 text-slate-400">Not available</p>
        </div>
      </div>
      <div className="space-y-4 pt-5 text-sm">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          <span className="w-36 font-medium">Payment confirmed</span>
          <span className="text-xs text-slate-500">2026-08-15 11:28</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          <span className="w-36 font-medium">Warehouse processing</span>
          <span className="text-xs text-slate-500">2026-08-18 08:56</span>
        </div>
        <div className="flex items-center gap-3 text-slate-400">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
          <span className="w-36">Shipped</span>
          <span className="text-xs">Pending</span>
        </div>
      </div>
    </div>
  );
}

function PdfAttachmentPreview({ attachment }: { attachment: TicketAttachment }) {
  const metadata =
    attachment.id === "att-invoice-nf24638"
      ? {
          eyebrow: "NEEWER CUSTOMER SERVICE",
          title: "Facture NF24638",
          reference: "Commande #NF24638",
          customerEmail: "agramakovamaria@gmail.com",
          receivedAt: "2026-09-09 20:21",
          status: "Envoyée au client",
          description: "Facture officielle jointe à la réponse envoyée à Mariia Ahramakova.",
        }
      : attachment.id === "att-mariia-order-details"
        ? {
            eyebrow: "NEEWER CUSTOMER SERVICE",
            title: "Détails des commandes",
            reference: "Commande #NF24638",
            customerEmail: "agramakovamaria@gmail.com",
            receivedAt: "2026-09-04 01:13",
            status: "Pièce jointe client",
            description:
              "Document reçu avec la demande de factures pour les deux commandes d'éclairage.",
          }
        : {
            eyebrow: "NEEWER CUSTOMER SERVICE",
            title: "Verification Document",
            reference: "Order #N210948",
            customerEmail: "odwascanio@gmail.com",
            receivedAt: "2026-08-18 09:18",
            status: "Pending review",
            description:
              "This preview represents the verification attachment received in the customer email thread.",
          };

  return (
    <div className="min-h-[520px] w-full max-w-lg bg-white p-10 text-slate-900 shadow-sm">
      <p className="text-xs font-semibold text-slate-500">{metadata.eyebrow}</p>
      <h3 className="mt-8 text-2xl font-semibold">{metadata.title}</h3>
      <p className="mt-2 text-sm text-slate-500">{metadata.reference}</p>
      <div className="mt-8 space-y-4 border-y py-6 text-sm">
        <div className="flex justify-between gap-6">
          <span className="text-slate-500">File</span>
          <span className="font-medium">{attachment.name}</span>
        </div>
        <div className="flex justify-between gap-6">
          <span className="text-slate-500">Customer email</span>
          <span className="font-medium">{metadata.customerEmail}</span>
        </div>
        <div className="flex justify-between gap-6">
          <span className="text-slate-500">Received</span>
          <span className="font-medium">{metadata.receivedAt}</span>
        </div>
        <div className="flex justify-between gap-6">
          <span className="text-slate-500">Review status</span>
          <span className="font-medium text-amber-700">{metadata.status}</span>
        </div>
      </div>
      <p className="mt-8 text-sm leading-6 text-slate-600">{metadata.description}</p>
    </div>
  );
}

function GenericAttachmentPreview({ attachment }: { attachment: TicketAttachment }) {
  return (
    <div className="flex min-h-64 w-full max-w-lg flex-col items-center justify-center border bg-white px-8 text-center shadow-sm">
      <FileText className="h-12 w-12 text-muted-foreground" />
      <p className="mt-4 max-w-full truncate text-sm font-semibold">{attachment.name}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {attachment.sizeLabel} · {attachment.mimeType}
      </p>
    </div>
  );
}

function getAttachmentPreviewUrl(attachment: TicketAttachment) {
  if (attachment.url) return attachment.url;
  const sampleFiles: Record<string, string> = {
    "att-mariia-order-details": "commandes-neewer.pdf",
    "att-invoice-nf24638": "Facture-NF24638.pdf",
    "att-verification": "verification-document.pdf",
    "att-vat-number-validation": "vat-number-validation.png",
    "att-widget-order": "order-status.png",
  };
  if (sampleFiles[attachment.id]) return `/mock-attachments/${sampleFiles[attachment.id]}`;
  if (attachment.id === "att-camera-setup") {
    return "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=1200&auto=format&fit=crop";
  }
  return undefined;
}

function RichTextEditor({
  value,
  disabled,
  placeholder,
  onChange,
}: {
  value: string;
  disabled: boolean;
  placeholder: string;
  onChange: (value: { html: string; text: string }) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [editorExpanded, setEditorExpanded] = useState(false);
  const visuallyEmpty = !value.replace(/<[^>]+>/g, "").replace(/&nbsp;|\s/g, "");

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.innerHTML !== value) editor.innerHTML = value;
  }, [value]);

  const syncValue = () => {
    const editor = editorRef.current;
    if (!editor) return;
    onChange({
      html: editor.innerHTML,
      text: editor.innerText.replace(/\u00a0/g, " ").trim(),
    });
  };

  const runCommand = (command: string, commandValue?: string) => {
    if (disabled) return;
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    syncValue();
  };

  const insertLink = () => {
    const href = window.prompt("输入链接地址", "https://");
    if (!href) return;
    runCommand("createLink", href);
  };

  return (
    <div className="mt-2 overflow-hidden rounded-md border bg-background">
      <div className="flex min-h-9 flex-wrap items-center gap-0.5 border-b bg-muted/40 px-1.5 py-1">
        <select
          defaultValue="p"
          disabled={disabled}
          onChange={(event) => runCommand("formatBlock", event.target.value)}
          aria-label="段落样式"
          className="h-7 w-20 rounded border bg-background px-1.5 text-[11px] outline-none"
        >
          <option value="p">正文</option>
          <option value="h1">标题 1</option>
          <option value="h2">标题 2</option>
          <option value="h3">标题 3</option>
        </select>
        <select
          defaultValue="system-ui"
          disabled={disabled}
          onChange={(event) => runCommand("fontName", event.target.value)}
          aria-label="字体"
          className="h-7 w-24 rounded border bg-background px-1.5 text-[11px] outline-none"
        >
          <option value="system-ui">默认字体</option>
          <option value="Arial">Arial</option>
          <option value="Georgia">Georgia</option>
          <option value="Courier New">Courier New</option>
          <option value="Times New Roman">Times New Roman</option>
        </select>
        <ToolbarDivider />
        <EditorToolbarButton
          label="加粗"
          icon={<Bold className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("bold")}
        />
        <EditorToolbarButton
          label="斜体"
          icon={<Italic className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("italic")}
        />
        <EditorToolbarButton
          label="下划线"
          icon={<Underline className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("underline")}
        />
        <ToolbarDivider />
        <EditorToolbarButton
          label="左对齐"
          icon={<AlignLeft className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("justifyLeft")}
        />
        <EditorToolbarButton
          label="居中"
          icon={<AlignCenter className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("justifyCenter")}
        />
        <EditorToolbarButton
          label="右对齐"
          icon={<AlignRight className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("justifyRight")}
        />
        <ToolbarDivider />
        <EditorToolbarButton
          label="项目符号"
          icon={<List className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("insertUnorderedList")}
        />
        <EditorToolbarButton
          label="编号列表"
          icon={<ListOrdered className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("insertOrderedList")}
        />
        <EditorToolbarButton
          label="插入链接"
          icon={<Link2 className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={insertLink}
        />
        <ToolbarDivider />
        <EditorToolbarButton
          label="撤销"
          icon={<Undo2 className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("undo")}
        />
        <EditorToolbarButton
          label="重做"
          icon={<Redo2 className="h-3.5 w-3.5" />}
          disabled={disabled}
          onAction={() => runCommand("redo")}
        />
        <span className="min-w-2 flex-1" />
        <EditorToolbarButton
          label={editorExpanded ? "收回正文输入框" : "展开正文输入框"}
          icon={
            editorExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )
          }
          disabled={disabled}
          onAction={() => setEditorExpanded((expanded) => !expanded)}
        />
      </div>
      <div className="relative" onPointerDown={() => !disabled && setEditorExpanded(true)}>
        {visuallyEmpty && (
          <span className="pointer-events-none absolute left-3 top-2 text-sm text-muted-foreground">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="textbox"
          aria-label="邮件正文"
          aria-multiline="true"
          onInput={syncValue}
          onBlur={syncValue}
          className={cn(
            "scrollbar-thin overflow-y-auto overscroll-contain px-3 py-2 text-sm leading-6 outline-none transition-[min-height,max-height] duration-200 disabled:opacity-50 [&_a]:text-primary [&_a]:underline [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
            editorExpanded ? "min-h-40 max-h-[40vh]" : "min-h-16 max-h-24",
          )}
        />
      </div>
    </div>
  );
}

function EditorToolbarButton({
  label,
  icon,
  disabled,
  onAction,
}: {
  label: string;
  icon: ReactNode;
  disabled: boolean;
  onAction: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseDown={(event) => {
        event.preventDefault();
        onAction();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onAction();
        }
      }}
      className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      aria-label={label}
      title={label}
    >
      {icon}
    </button>
  );
}

function ToolbarDivider() {
  return <span className="mx-0.5 h-5 w-px bg-border" />;
}

function ReadStatusPill({ unread, prominent = false }: { unread: boolean; prominent?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md font-semibold",
        prominent ? "px-2.5 py-1 text-[11px] shadow-sm" : "px-1.5 py-0.5 text-[9px]",
        unread
          ? prominent
            ? "bg-destructive/12 text-destructive ring-1 ring-inset ring-destructive/20"
            : "bg-primary/10 text-primary"
          : prominent
            ? "bg-muted text-foreground/70 ring-1 ring-inset ring-border"
            : "bg-muted text-muted-foreground",
      )}
      aria-label={`消息状态：${unread ? "未读" : "已读"}`}
    >
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          unread ? (prominent ? "bg-destructive" : "bg-primary") : "bg-muted-foreground/60",
        )}
        aria-hidden="true"
      />
      {unread ? "未读" : "已读"}
    </span>
  );
}

function getPrimaryTicketStatus(ticket: SupportTicket): TicketWorkflowStatus {
  if (ticket.status === "closed") return "closed";
  if (ticket.status === "processing") return "processing";
  return ticket.unread ? "unread" : "read";
}

function PrimaryTicketStatusPill({
  ticket,
  prominent = false,
}: {
  ticket: SupportTicket;
  prominent?: boolean;
}) {
  const status = getPrimaryTicketStatus(ticket);
  if (status === "read" || status === "unread") {
    return <ReadStatusPill unread={status === "unread"} prominent={prominent} />;
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded font-semibold",
        prominent ? "px-2.5 py-1 text-[11px] shadow-sm" : "px-1.5 py-0.5 text-[9px]",
        status === "closed" ? "bg-success/15 text-success" : "bg-info/10 text-info",
      )}
    >
      {status === "closed" ? (
        <CheckCircle2 className={prominent ? "h-3.5 w-3.5" : "h-2.5 w-2.5"} />
      ) : (
        <span className={cn("rounded-full bg-current", prominent ? "h-2 w-2" : "h-1.5 w-1.5")} />
      )}
      {status === "closed" ? "处理完毕" : "持续处理"}
    </span>
  );
}

function TicketStatusPill({ status }: { status: SupportTicket["status"] }) {
  const closed = status === "closed";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold",
        closed ? "bg-success/15 text-success" : "bg-info/10 text-info",
      )}
    >
      {closed ? (
        <CheckCircle2 className="h-2.5 w-2.5" />
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
      )}
      {TICKET_STATUS_LABELS[status]}
    </span>
  );
}

function ReplyStatusPill({ status }: { status: TicketReplyStatus }) {
  const label = status === "sent" ? "已发送" : status === "failed" ? "发送失败" : "未发送";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold",
        status === "sent" && "bg-success/15 text-success",
        status === "unsent" && "bg-warning/20 text-warning-foreground",
        status === "failed" && "bg-destructive/10 text-destructive",
      )}
    >
      {status === "failed" && <AlertCircle className="h-2.5 w-2.5" />}
      {label}
    </span>
  );
}

function SourcePill({ source }: { source: TicketOrigin }) {
  const isWidget = source === "web_widget";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-medium",
        isWidget ? "bg-primary/10 text-primary" : "bg-info/10 text-info",
      )}
    >
      {isWidget ? <Inbox className="h-2.5 w-2.5" /> : <Mail className="h-2.5 w-2.5" />}
      {TICKET_SOURCE_LABELS[source]}
    </span>
  );
}

function MessageSourcePill({ message }: { message: TicketThreadMessage }) {
  const isWidget = message.source === "web_widget";
  const mailbox = message.direction === "inbound" ? message.to : message.from;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-medium",
        isWidget ? "bg-primary/10 text-primary" : "bg-info/10 text-info",
      )}
    >
      {isWidget ? <Inbox className="h-2.5 w-2.5" /> : <Mail className="h-2.5 w-2.5" />}
      {isWidget ? "工单留言" : formatMailboxSource(mailbox)}
    </span>
  );
}

function formatMailboxSource(mailbox?: string) {
  const localPart = mailbox?.split("@")[0]?.trim();
  return localPart ? `${localPart} 邮箱` : "客服邮箱";
}

function isEmailOrigin(source: TicketOrigin) {
  return source === "email" || source === "amazon_email";
}

function isEmailAddress(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function textToHtml(value: string) {
  return `<p>${escapeHtml(value).replaceAll("\n", "<br>")}</p>`;
}

function buildForwardedMessage(message: TicketThreadMessage) {
  const header = [
    "---------- 转发邮件 ----------",
    `发件人：${message.from}`,
    `日期：${message.sentAt}`,
    `主题：${message.subject}`,
    `收件人：${message.to}`,
  ];
  const text = [...header, "", message.body].join("\n");
  const originalHtml = message.bodyHtml
    ? sanitizeRichTextHtml(message.bodyHtml)
    : textToHtml(message.body);
  const html = [
    "<p><br></p>",
    "<blockquote>",
    ...header.map((line) => `<p>${escapeHtml(line)}</p>`),
    originalHtml,
    "</blockquote>",
  ].join("");
  return { text, html };
}

function sanitizeRichTextHtml(html: string) {
  if (!html.trim() || typeof DOMParser === "undefined") return "";
  const documentNode = new DOMParser().parseFromString(html, "text/html");
  const allowedTags = new Set([
    "A",
    "B",
    "BLOCKQUOTE",
    "BR",
    "DIV",
    "EM",
    "FONT",
    "H1",
    "H2",
    "H3",
    "I",
    "LI",
    "OL",
    "P",
    "SPAN",
    "STRONG",
    "U",
    "UL",
  ]);
  const allowedStyles = new Set([
    "background-color",
    "color",
    "font-family",
    "font-size",
    "font-style",
    "font-weight",
    "text-align",
    "text-decoration",
  ]);

  Array.from(documentNode.body.querySelectorAll("*")).forEach((element) => {
    if (!allowedTags.has(element.tagName)) {
      element.replaceWith(...Array.from(element.childNodes));
      return;
    }

    Array.from(element.attributes).forEach((attribute) => {
      if (!["href", "style", "face", "color", "size"].includes(attribute.name)) {
        element.removeAttribute(attribute.name);
      }
    });

    if (element.tagName === "A") {
      const href = element.getAttribute("href") ?? "";
      if (!/^(https?:|mailto:)/i.test(href)) {
        element.removeAttribute("href");
      } else {
        element.setAttribute("target", "_blank");
        element.setAttribute("rel", "noreferrer noopener");
      }
    } else {
      element.removeAttribute("href");
    }

    const style = element.getAttribute("style");
    if (style) {
      const safeStyle = style
        .split(";")
        .map((rule) => rule.trim())
        .filter(Boolean)
        .filter((rule) => {
          const [property, ...parts] = rule.split(":");
          const value = parts.join(":");
          return (
            allowedStyles.has(property.trim().toLowerCase()) &&
            !/(expression|javascript:|url\s*\()/i.test(value)
          );
        })
        .join("; ");
      if (safeStyle) element.setAttribute("style", safeStyle);
      else element.removeAttribute("style");
    }
  });

  return documentNode.body.innerHTML;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface DemoTicketSubmission {
  id: string;
  createdAt: string;
  ticketId: string;
  ticket: {
    issueType: TicketIssueType;
    title: string;
    orderId: string;
    email: string;
    description: string;
    contact: string;
    attachments: TicketAttachment[];
  };
}

function ticketFromSubmission(submission: DemoTicketSubmission): SupportTicket {
  const submittedAt = formatDateTime(new Date(submission.createdAt));
  const email = submission.ticket.email.trim() || submission.ticket.contact.trim();
  return {
    id: submission.ticketId,
    issueType: submission.ticket.issueType,
    title: submission.ticket.title,
    description: submission.ticket.description,
    contact: email,
    attachments: submission.ticket.attachments,
    status: "new",
    priority: "normal",
    source: "web_widget",
    customerName: email.split("@")[0] || "网站访客",
    submittedAt,
    lastUpdatedAt: submittedAt,
    relatedOrderId: submission.ticket.orderId || undefined,
    replies: [],
    mailbox: "service@neewer.com",
    threadId: `TH-${submission.id}`,
    unread: true,
    messages: [
      {
        id: submission.id,
        direction: "inbound",
        source: "web_widget",
        from: email,
        to: "service@neewer.com",
        subject: submission.ticket.title,
        body: submission.ticket.description,
        sentAt: submittedAt,
        attachments: submission.ticket.attachments,
      },
    ],
  };
}

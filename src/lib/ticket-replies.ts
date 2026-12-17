import { amazonOriginalEmailHtml, buildMockAmazonBuyerEmailHtml } from "./amazon-email-mock.ts";
import { findMockAmazonOrder } from "./mock-amazon-orders.ts";

export type TicketIssueType = "order" | "logistics" | "refund" | "product" | "technical" | "other";
export type TicketStatus = "new" | "processing" | "replied" | "closed";
export type TicketPriority = "normal" | "high" | "urgent";
export type TicketSource = "web_widget" | "email" | "amazon_email" | "agent";
export type TicketOrigin = Exclude<TicketSource, "agent">;
export type TicketMessageDirection = "inbound" | "outbound";
export type TicketReplyStatus = "sent" | "unsent" | "failed";

export interface TicketAttachment {
  id: string;
  name: string;
  sizeLabel: string;
  sizeBytes?: number;
  mimeType: string;
  url?: string;
}

export interface TicketReply {
  id: string;
  channel: "email";
  from: string;
  to: string;
  cc?: string[];
  subject: string;
  body: string;
  sentAt: string;
  action?: "reply" | "forward";
}

export interface TicketThreadMessage {
  id: string;
  direction: TicketMessageDirection;
  source: TicketSource;
  from: string;
  to: string;
  cc?: string[];
  subject: string;
  body: string;
  bodyHtml?: string;
  originalHtml?: string;
  sentAt: string;
  attachments: TicketAttachment[];
  deliveryStatus?: "sent" | "failed";
  includeSignature?: boolean;
  action?: "reply" | "forward";
}

export interface SupportTicket {
  id: string;
  issueType: TicketIssueType;
  title: string;
  description: string;
  contact: string;
  attachments: TicketAttachment[];
  status: TicketStatus;
  priority: TicketPriority;
  source: TicketOrigin;
  customerName: string;
  submittedAt: string;
  lastUpdatedAt: string;
  sourceSessionId?: string;
  relatedOrderId?: string;
  replies: TicketReply[];
  mailbox?: string;
  threadId?: string;
  unread?: boolean;
  assignee?: string;
  messages?: TicketThreadMessage[];
}

export interface TicketEmailDraft {
  to: string;
  subject: string;
  body: string;
}

export interface SendTicketEmailInput {
  to: string;
  subject: string;
  body: string;
  bodyHtml?: string;
  attachments?: TicketAttachment[];
  from?: string;
  cc?: string[];
  action?: "reply" | "forward";
}

export const ISSUE_TYPE_LABELS: Record<TicketIssueType, string> = {
  order: "订单问题",
  logistics: "物流配送",
  refund: "退款售后",
  product: "产品咨询",
  technical: "技术问题",
  other: "其他问题",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: "持续处理",
  processing: "持续处理",
  replied: "持续处理",
  closed: "处理完毕",
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  normal: "普通",
  high: "高",
  urgent: "紧急",
};

export const TICKET_SOURCE_LABELS: Record<TicketSource, string> = {
  web_widget: "工单留言",
  email: "ERP邮件",
  amazon_email: "Amazon邮件",
  agent: "客服邮箱",
};

const supportMailbox = "service@neewer.com";
const amazonMailbox = "shiqiaoshangam@163.com";

const seededSupportTickets: SupportTicket[] = [
  {
    id: "TK-MAIL-20260909-0146",
    issueType: "order",
    title: "Re: Demande de factures pour les commandes N° NF24638",
    description:
      "Mariia Ahramakova demande les factures officielles de deux commandes de matériel d'éclairage.",
    contact: "agramakovamaria@gmail.com",
    attachments: [
      {
        id: "att-mariia-order-details",
        name: "commandes-neewer.pdf",
        sizeLabel: "286 KB",
        mimeType: "application/pdf",
      },
    ],
    status: "processing",
    priority: "normal",
    source: "email",
    customerName: "Mariia Ahramakova",
    submittedAt: "2026-09-04 01:13",
    lastUpdatedAt: "2026-09-09 22:49",
    relatedOrderId: "NF24638",
    replies: [
      {
        id: "mail-support-202609051431",
        channel: "email",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour Mariia,\n\nMerci de nous avoir contactés et de votre fidélité à NEEWER.\n\nNous avons constaté que votre numéro de TVA n'apparaît pas dans les informations de facturation de vos commandes. Souhaitez-vous qu'il figure sur les factures ?\n\nSi oui, veuillez nous communiquer votre numéro de TVA afin que nous puissions établir les factures correspondantes.\n\nNous vous remercions de votre collaboration et attendons votre réponse.\n\nCordialement,\nSuzy\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-05 14:31",
      },
      {
        id: "mail-support-202609072206",
        channel: "email",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour,\n\nMerci pour votre réponse rapide.\n\nAfin de pouvoir établir votre facture TVA officielle, nous vous serions reconnaissants de bien vouloir nous communiquer votre numéro de TVA pour notre vérification.\n\nDès réception de ces informations, nous traiterons votre demande en conséquence. Nous attendons votre réponse et nous vous aiderons dans les meilleurs délais.\n\nCordialement,\n\nEnglish version:\nHello,\n\nThank you for your prompt reply.\n\nTo proceed with issuing your official VAT invoice, we would appreciate it if you could kindly share your VAT number with us for our verification.\n\nUpon receiving this information from you, we will move forward to assist you accordingly. We look forward to your reply and will assist you promptly.\n\nBest regards,\nJasmine\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-07 22:06",
      },
      {
        id: "mail-support-202609081926",
        channel: "email",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour,\n\nMerci de contacter le service client Neewer. Nous comprenons que vous souhaitez demander une facture avec TVA pour votre commande.\n\nMalheureusement, le numéro de TVA que vous avez fourni, FR90990386419, semble invalide. Nous avons joint une capture d'écran pour votre référence.\n\nPourriez-vous vérifier à nouveau ce numéro de TVA et nous communiquer les informations correctes à votre convenance ?\nDès réception du numéro de TVA mis à jour, nous traiterons rapidement votre demande de facture.\n\nNous attendons votre retour.\n\nCordialement,\n\nHello,\n\nThanks for contacting Neewer Customer Service. We understand you wish to request a VAT invoice for your order.\n\nUnfortunately, the VAT number you provided, FR90990386419, appears to be invalid. We have attached the screenshot for your reference.\n\nCould you please double-check the VAT number and provide us with the correct information at your convenience?\n\nOnce we receive the updated VAT number, we will proceed with your invoice request promptly.\n\nWe look forward to hearing from you.\n\nBest regards,\nJasmine\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-08 19:26",
      },
      {
        id: "mail-support-202609092021",
        channel: "email",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour,\n\nMerci pour votre réponse rapide.\n\nVous trouverez en pièce jointe de cet e-mail la facture de la commande NF24638 pour votre référence.\n\nSi vous avez des questions entre-temps, n'hésitez pas à nous contacter.\n\nCordialement,\n\nHello,\n\nThanks for your prompt reply.\n\nPlease kindly find the invoice for order NF24638 attached to this email for your reference.\n\nIf you have any questions in the meantime, please don't hesitate to reach out.\n\nBest regards,\nJasmine\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-09 20:21",
      },
    ],
    mailbox: "support@neewer.com",
    threadId: "TH-AGRAMAKOVA-NF24638",
    unread: true,
    messages: [
      {
        id: "mail-customer-202609040113",
        direction: "inbound",
        source: "email",
        from: "agramakovamaria@gmail.com",
        to: "support@neewer.com",
        subject: "Demande de factures pour les commandes N° NF24638",
        body: "Bonjour,\n\nJ'ai effectué deux achats de matériel d'éclairage sur votre site, mais je n'ai pas d'option pour télécharger mes factures depuis mon espace client. Ayant besoin de ces justificatifs pour ma comptabilité / démarches administratives, pourriez-vous s'il vous plaît m'envoyer par e-mail les factures officielles (au format PDF avec TVA) pour les deux commandes suivantes :\n\n1. Commande n° #NF24638 (du 11 août 2026) :\n\nSoftbox Parabolique 90cm — 109,99 €\n\n2. Commande du 7 juillet 2026 :\n\nPied d'éclairage ST-300SS, Parapluie 130cm, Flash Q300 — 397,60 €\n\nInformations client :\n\nNom : Mariia AHRAMAKOVA\nEmail : agramakovamaria@gmail.com\nAdresse : 3 rue de la démocratie, 69200 Vénissieux\n\nJe vous remercie par avance pour votre aide rapide.\n\nBien cordialement,\n\nMariia AHRAMAKOVA",
        sentAt: "2026-09-04 01:13",
        attachments: [
          {
            id: "att-mariia-order-details",
            name: "commandes-neewer.pdf",
            sizeLabel: "286 KB",
            mimeType: "application/pdf",
          },
        ],
      },
      {
        id: "mail-support-202609051431",
        direction: "outbound",
        source: "agent",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour Mariia,\n\nMerci de nous avoir contactés et de votre fidélité à NEEWER.\n\nNous avons constaté que votre numéro de TVA n'apparaît pas dans les informations de facturation de vos commandes. Souhaitez-vous qu'il figure sur les factures ?\n\nSi oui, veuillez nous communiquer votre numéro de TVA afin que nous puissions établir les factures correspondantes.\n\nNous vous remercions de votre collaboration et attendons votre réponse.\n\nCordialement,\nSuzy\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-05 14:31",
        attachments: [],
        deliveryStatus: "sent",
      },
      {
        id: "mail-customer-202609051548",
        direction: "inbound",
        source: "email",
        from: "agramakovamaria@gmail.com",
        to: "support@neewer.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Je n'ai pas de numéro de TVA.",
        sentAt: "2026-09-05 15:48",
        attachments: [],
      },
      {
        id: "mail-support-202609072206",
        direction: "outbound",
        source: "agent",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour,\n\nMerci pour votre réponse rapide.\n\nAfin de pouvoir établir votre facture TVA officielle, nous vous serions reconnaissants de bien vouloir nous communiquer votre numéro de TVA pour notre vérification.\n\nDès réception de ces informations, nous traiterons votre demande en conséquence. Nous attendons votre réponse et nous vous aiderons dans les meilleurs délais.\n\nCordialement,\n\nEnglish version:\nHello,\n\nThank you for your prompt reply.\n\nTo proceed with issuing your official VAT invoice, we would appreciate it if you could kindly share your VAT number with us for our verification.\n\nUpon receiving this information from you, we will move forward to assist you accordingly. We look forward to your reply and will assist you promptly.\n\nBest regards,\nJasmine\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-07 22:06",
        attachments: [],
        deliveryStatus: "sent",
      },
      {
        id: "mail-customer-202609072242",
        direction: "inbound",
        source: "email",
        from: "agramakovamaria@gmail.com",
        to: "support@neewer.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "FR90990386419",
        sentAt: "2026-09-07 22:42",
        attachments: [],
      },
      {
        id: "mail-support-202609081926",
        direction: "outbound",
        source: "agent",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour,\n\nMerci de contacter le service client Neewer. Nous comprenons que vous souhaitez demander une facture avec TVA pour votre commande.\n\nMalheureusement, le numéro de TVA que vous avez fourni, FR90990386419, semble invalide. Nous avons joint une capture d'écran pour votre référence.\n\nPourriez-vous vérifier à nouveau ce numéro de TVA et nous communiquer les informations correctes à votre convenance ?\nDès réception du numéro de TVA mis à jour, nous traiterons rapidement votre demande de facture.\n\nNous attendons votre retour.\n\nCordialement,\n\nHello,\n\nThanks for contacting Neewer Customer Service. We understand you wish to request a VAT invoice for your order.\n\nUnfortunately, the VAT number you provided, FR90990386419, appears to be invalid. We have attached the screenshot for your reference.\n\nCould you please double-check the VAT number and provide us with the correct information at your convenience?\n\nOnce we receive the updated VAT number, we will proceed with your invoice request promptly.\n\nWe look forward to hearing from you.\n\nBest regards,\nJasmine\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-08 19:26",
        attachments: [
          {
            id: "att-vat-number-validation",
            name: "vat-number-validation.png",
            sizeLabel: "174 KB",
            mimeType: "image/png",
          },
        ],
        deliveryStatus: "sent",
      },
      {
        id: "mail-customer-202609082117",
        direction: "inbound",
        source: "email",
        from: "agramakovamaria@gmail.com",
        to: "support@neewer.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Je n'ai pas besoin d'une facture avec un numéro de TVA, j'ai simplement besoin d'une facture à mon nom Ahramakova Mariia",
        sentAt: "2026-09-08 21:17",
        attachments: [],
      },
      {
        id: "mail-support-202609092021",
        direction: "outbound",
        source: "agent",
        from: "support@neewer.com",
        to: "agramakovamaria@gmail.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "Bonjour,\n\nMerci pour votre réponse rapide.\n\nVous trouverez en pièce jointe de cet e-mail la facture de la commande NF24638 pour votre référence.\n\nSi vous avez des questions entre-temps, n'hésitez pas à nous contacter.\n\nCordialement,\n\nHello,\n\nThanks for your prompt reply.\n\nPlease kindly find the invoice for order NF24638 attached to this email for your reference.\n\nIf you have any questions in the meantime, please don't hesitate to reach out.\n\nBest regards,\nJasmine\n\nCustomer Service\n\nEmail support@neewer.com\nWebsite www.neewer.com\n\nBrand Logo    Follow us on Reddit TikTok Instagram YouTube Facebook Twitter",
        sentAt: "2026-09-09 20:21",
        attachments: [
          {
            id: "att-invoice-nf24638",
            name: "Facture-NF24638.pdf",
            sizeLabel: "412 KB",
            mimeType: "application/pdf",
          },
        ],
        deliveryStatus: "sent",
      },
      {
        id: "mail-customer-202609092249",
        direction: "inbound",
        source: "email",
        from: "agramakovamaria@gmail.com",
        to: "support@neewer.com",
        subject: "Re: Demande de factures pour les commandes N° NF24638",
        body: "1. Commande n° #NF24638 (du 11 août 2026) :\n\nSoftbox Parabolique 90cm — 109,99 €\n\n📌 2. Commande du 7 juillet 2026 :\n\nPied d'éclairage ST-300SS, Parapluie 130cm, Flash Q300 — 397,60 €",
        sentAt: "2026-09-09 22:49",
        attachments: [],
      },
    ],
  },
  {
    id: "TK-WEB-20260818-0042",
    issueType: "logistics",
    title: "订单迟迟未发货",
    description:
      "订单 N210948 已经三天没有物流更新，页面一直显示仓库处理中。请帮我确认预计发货时间。",
    contact: "jane.cooper@example.com",
    attachments: [
      {
        id: "att-widget-order",
        name: "order-status.png",
        sizeLabel: "428 KB",
        mimeType: "image/png",
      },
    ],
    status: "processing",
    priority: "high",
    source: "web_widget",
    customerName: "Jane Cooper",
    submittedAt: "2026-08-18 09:42",
    lastUpdatedAt: "2026-08-18 09:42",
    sourceSessionId: "S2025001",
    relatedOrderId: "N210948",
    replies: [],
    mailbox: supportMailbox,
    threadId: "TH-JANE-210948",
    unread: true,
    assignee: "Marzia",
    messages: [
      {
        id: "mail-widget-0042",
        direction: "inbound",
        source: "web_widget",
        from: "jane.cooper@example.com",
        to: supportMailbox,
        subject: "订单迟迟未发货",
        body: "订单 N210948 已经三天没有物流更新，页面一直显示仓库处理中。请帮我确认预计发货时间。",
        sentAt: "2026-08-18 09:42",
        attachments: [
          {
            id: "att-widget-order",
            name: "order-status.png",
            sizeLabel: "428 KB",
            mimeType: "image/png",
          },
        ],
      },
    ],
  },
  {
    id: "TK-MAIL-20260818-0038",
    issueType: "order",
    title: "Re: Action Required - Verification Needed for Order #N210948",
    description: "客户直接发送邮件，询问订单验证材料和预计处理时间。",
    contact: "odwascanio@gmail.com",
    attachments: [],
    status: "processing",
    priority: "urgent",
    source: "email",
    customerName: "Odw Ascanio",
    submittedAt: "2026-08-18 08:06",
    lastUpdatedAt: "2026-08-18 09:18",
    relatedOrderId: "N210948",
    replies: [
      {
        id: "reply-202608180842",
        channel: "email",
        from: supportMailbox,
        to: "odwascanio@gmail.com",
        cc: ["warehouse@neewer.com", "product-support@neewer.com"],
        subject: "Re: Action Required - Verification Needed for Order #N210948",
        body: "Hello,\n\nThanks for contacting NEEWER Customer Service. Please reply with a clear copy of the requested verification document. We will review it within one business day.",
        sentAt: "2026-08-18 08:42",
      },
    ],
    mailbox: supportMailbox,
    threadId: "TH-ODW-N210948",
    unread: true,
    assignee: "Kevin",
    messages: [
      {
        id: "mail-erp-23901",
        direction: "inbound",
        source: "email",
        from: "odwascanio@gmail.com",
        to: supportMailbox,
        cc: ["warehouse@neewer.com"],
        subject: "Action Required - Verification Needed for Order #N210948",
        body: "Hello, I received a request to verify my order. Could you confirm which document is required and whether this will delay shipment?",
        sentAt: "2026-08-18 08:06",
        attachments: [],
      },
      {
        id: "mail-erp-23908",
        direction: "outbound",
        source: "agent",
        from: supportMailbox,
        to: "odwascanio@gmail.com",
        cc: ["warehouse@neewer.com", "product-support@neewer.com"],
        subject: "Re: Action Required - Verification Needed for Order #N210948",
        body: "Hello,\n\nThanks for contacting NEEWER Customer Service. Please reply with a clear copy of the requested verification document. We will review it within one business day.",
        sentAt: "2026-08-18 08:42",
        attachments: [],
        deliveryStatus: "sent",
        includeSignature: true,
      },
      {
        id: "mail-erp-23914",
        direction: "inbound",
        source: "email",
        from: "odwascanio@gmail.com",
        to: supportMailbox,
        subject: "Re: Action Required - Verification Needed for Order #N210948",
        body: "Thanks. I have attached the verification document. Please let me know when the order can be released.",
        sentAt: "2026-08-18 09:18",
        attachments: [
          {
            id: "att-verification",
            name: "verification-document.pdf",
            sizeLabel: "1.8 MB",
            mimeType: "application/pdf",
          },
        ],
      },
    ],
  },
  {
    id: "TK-WEB-20260818-0031",
    issueType: "refund",
    title: "退款超过 7 天还没到账",
    description: "退款申请已经通过，但支付账户还没有收到退款，请确认退款流水和到账时间。",
    contact: "maria.refund@example.com",
    attachments: [],
    status: "closed",
    priority: "high",
    source: "web_widget",
    customerName: "Maria Hill",
    submittedAt: "2026-08-18 07:28",
    lastUpdatedAt: "2026-08-18 08:12",
    sourceSessionId: "S2025005",
    relatedOrderId: "ORD-1003",
    replies: [
      {
        id: "reply-202608180812",
        channel: "email",
        from: supportMailbox,
        to: "maria.refund@example.com",
        subject: "Re: 退款超过 7 天还没到账",
        body: "您好，我们已联系财务核对支付渠道流水，预计一个工作日内通过邮件同步结果。",
        sentAt: "2026-08-18 08:12",
      },
    ],
    mailbox: supportMailbox,
    threadId: "TH-MARIA-REFUND",
    unread: false,
    assignee: "吴金香",
    messages: [
      {
        id: "mail-widget-0031",
        direction: "inbound",
        source: "web_widget",
        from: "maria.refund@example.com",
        to: supportMailbox,
        subject: "退款超过 7 天还没到账",
        body: "退款申请已经通过，但支付账户还没有收到退款，请确认退款流水和到账时间。",
        sentAt: "2026-08-18 07:28",
        attachments: [],
      },
      {
        id: "mail-agent-0031",
        direction: "outbound",
        source: "agent",
        from: supportMailbox,
        to: "maria.refund@example.com",
        subject: "Re: 退款超过 7 天还没到账",
        body: "您好，我们已联系财务核对支付渠道流水，预计一个工作日内通过邮件同步结果。",
        sentAt: "2026-08-18 08:12",
        attachments: [],
        deliveryStatus: "sent",
        includeSignature: true,
      },
    ],
  },
  {
    id: "TK-MAIL-20260817-0096",
    issueType: "product",
    title: "Neewer F100 7 inch monitor compatibility",
    description: "客户直接来信咨询 F100 监视器与 Sony A7 IV 的兼容性。",
    contact: "stalal@rogers.com",
    attachments: [
      {
        id: "att-camera-setup",
        name: "camera-setup.jpg",
        sizeLabel: "864 KB",
        mimeType: "image/jpeg",
      },
    ],
    status: "processing",
    priority: "normal",
    source: "email",
    customerName: "Stan Lal",
    submittedAt: "2026-08-17 23:20",
    lastUpdatedAt: "2026-08-17 23:28",
    replies: [],
    mailbox: "support@neewer.com",
    threadId: "TH-STAN-F100",
    unread: true,
    messages: [
      {
        id: "mail-erp-23877",
        direction: "inbound",
        source: "email",
        from: "stalal@rogers.com",
        to: "support@neewer.com",
        subject: "Neewer F100 7 inch monitor compatibility",
        body: "Hi, is the Neewer F100 7 inch monitor compatible with the Sony A7 IV? I have attached a photo of my current camera setup.",
        sentAt: "2026-08-17 23:20",
        attachments: [
          {
            id: "att-camera-setup",
            name: "camera-setup.jpg",
            sizeLabel: "864 KB",
            mimeType: "image/jpeg",
          },
        ],
      },
      {
        id: "mail-agent-23879",
        direction: "outbound",
        source: "agent",
        from: "support@neewer.com",
        to: "stalal@rogers.com",
        cc: ["product-support@neewer.com"],
        subject: "Re: Neewer F100 7 inch monitor compatibility",
        body: "Hi Stan,\n\nThe F100 can receive the HDMI output from a Sony A7 IV. Please confirm the HDMI cable type shown in your attachment.",
        sentAt: "2026-08-17 23:28",
        attachments: [],
        deliveryStatus: "failed",
        includeSignature: true,
      },
    ],
  },
  {
    id: "TK-AMAZON-20260910-0001",
    issueType: "order",
    title: "Richiesta da parte di Alessandro cliente Amazon",
    description:
      "Now it never turns on at all. I can not use it so I need to change the whole light.",
    contact: "s8sf5mmp04hz5f7+c963c5c5-8500-4147-8683@marketplace.amazon.com",
    attachments: [],
    status: "processing",
    priority: "normal",
    source: "amazon_email",
    customerName: "Alessandro",
    relatedOrderId: "403-0498905-3914706",
    submittedAt: "2026-09-10 09:18",
    lastUpdatedAt: "2026-09-10 09:18",
    replies: [],
    mailbox: amazonMailbox,
    threadId: "TH-AMAZON-ALESSANDRO-0001",
    unread: true,
    messages: [
      {
        id: "mail-amazon-202609100918",
        originalHtml: amazonOriginalEmailHtml,
        direction: "inbound",
        source: "amazon_email",
        from: "s8sf5mmp04hz5f7+c963c5c5-8500-4147-8683@marketplace.amazon.com",
        to: amazonMailbox,
        subject: "Richiesta da parte di Alessandro cliente Amazon",
        body: "Now it never turns on at all.\nI can not use it so I need to change the whole light.",
        sentAt: "2026-09-10 09:18",
        attachments: [],
      },
    ],
  },
];

const MOCK_EMAIL_ISSUES: Array<{ type: TicketIssueType; label: string }> = [
  { type: "order", label: "订单信息确认" },
  { type: "logistics", label: "物流状态咨询" },
  { type: "refund", label: "退款进度咨询" },
  { type: "product", label: "产品功能咨询" },
  { type: "technical", label: "产品使用问题" },
  { type: "other", label: "售后服务咨询" },
];

const MOCK_WEB_ISSUES: Array<{ type: TicketIssueType; label: string }> = [
  { type: "order", label: "订单地址需要修改" },
  { type: "logistics", label: "包裹物流没有更新" },
  { type: "refund", label: "申请退货退款" },
  { type: "product", label: "想了解产品参数" },
  { type: "technical", label: "产品无法正常使用" },
  { type: "other", label: "需要客服协助" },
];

const MOCK_STATUSES: TicketStatus[] = ["new", "processing", "closed", "replied"];

const MOCK_AMAZON_EMAILS: Array<{
  customerName: string;
  issueType: TicketIssueType;
  title: string;
  body: string;
  hoursAgo: number;
  relatedOrderId: string;
  sender?: string;
  followUp?: { agentReply: string; customerReply: string };
  failedReply?: string;
  status?: TicketStatus;
  unread?: boolean;
}> = [
  {
    customerName: "Emily",
    issueType: "logistics",
    title: "Tracking update for my tripod order",
    body: "The tracking page still shows the package in transit. Could you check the estimated delivery date?",
    hoursAgo: 0.5,
    relatedOrderId: "999-0000000-0000001",
  },
  {
    customerName: "Lucas",
    issueType: "product",
    title: "Will this mount fit my camera?",
    body: "My camera has a standard 1/4-inch thread. Can I attach it directly to the ball head?",
    hoursAgo: 2,
    relatedOrderId: "999-0000000-0000003",
    unread: false,
  },
  {
    customerName: "Sofia",
    issueType: "refund",
    title: "Return received but refund is pending",
    body: "The return tracking shows delivery to the warehouse. When should the refund appear in my account?",
    hoursAgo: 4,
    relatedOrderId: "999-0000000-0000002",
    status: "processing",
  },
  {
    customerName: "Noah",
    issueType: "technical",
    title: "Light turns off after a few minutes",
    body: "The light powers on normally, then shuts off after about five minutes. It also happens at low brightness.",
    hoursAgo: 7,
    relatedOrderId: "999-0000000-0000004",
  },
  {
    customerName: "Mia",
    issueType: "other",
    title: "Can I get a replacement quick-release plate?",
    body: "I no longer have the plate that came with my tripod. Do you stock a spare for this model?",
    hoursAgo: 10,
    relatedOrderId: "999-0000000-0000005",
    status: "closed",
  },
  {
    customerName: "Leo",
    issueType: "order",
    title: "Request for an invoice",
    body: "I need an invoice for my expense report. Could you also let me know if my company name can be included?",
    hoursAgo: 13,
    relatedOrderId: "999-0000000-0000006",
    unread: false,
  },
  {
    customerName: "Amelia",
    issueType: "technical",
    title: "The remote will not pair with my light",
    body: "Both devices are on channel 3, but the light does not respond when I change the brightness on the remote.",
    hoursAgo: 17,
    relatedOrderId: "999-0000000-0000007",
    status: "processing",
  },
  {
    customerName: "Ethan",
    issueType: "product",
    title: "Can I power the monitor from a USB-C battery?",
    body: "I plan to use the monitor outside. What output does a portable power bank need to provide?",
    hoursAgo: 22,
    relatedOrderId: "999-0000000-0000008",
  },
  {
    customerName: "Isabella",
    issueType: "logistics",
    title: "Delivered parcel is missing",
    body: "The carrier marked the parcel as delivered, but I checked the front door and the mailroom and cannot locate it.",
    hoursAgo: 26,
    relatedOrderId: "999-0000000-0000009",
  },
  {
    customerName: "Oliver",
    issueType: "other",
    title: "Missing screws in the box",
    body: "The bracket arrived without the two screws shown in the manual. Can you send the missing parts?",
    hoursAgo: 31,
    relatedOrderId: "999-0000000-0000010",
    status: "processing",
  },
  {
    customerName: "Chloe",
    issueType: "technical",
    title: "Monitor shows no signal over HDMI",
    body: "I tried two HDMI cables and the monitor still says no signal. Which camera output setting should I use?",
    hoursAgo: 39,
    relatedOrderId: "999-0000000-0000011",
    unread: false,
  },
  {
    customerName: "Daniel",
    issueType: "refund",
    title: "Exchange for the correct adapter",
    body: "I ordered the wrong mount adapter. Is it possible to exchange it for the model made for my camera?",
    hoursAgo: 52,
    relatedOrderId: "999-0000000-0000012",
    status: "closed",
  },
  {
    customerName: "Camille",
    issueType: "order",
    title: "Assistance après réception",
    body: "Bonjour, j’ai bien reçu ma commande. J’ai besoin d’une facture au nom de mon entreprise.",
    hoursAgo: 0.75,
    relatedOrderId: "999-0000000-0000013",
    sender: "buyer-camille-demo@marketplace.amazon.com",
    followUp: {
      agentReply:
        "Bonjour Camille, nous avons bien reçu votre demande. Nous allons vérifier les informations nécessaires.",
      customerReply: "Bonjour, merci pour votre retour. Quel est le délai de traitement ?",
    },
    status: "processing",
    unread: true,
  },
  {
    customerName: "Avery",
    issueType: "technical",
    title: "Following up on my monitor",
    body: "My F700 monitor displays No Signal when connected to the camera over HDMI.",
    hoursAgo: 1.5,
    relatedOrderId: "999-0000000-0000014",
    sender: "buyer-avery-demo@marketplace.amazon.com",
    followUp: {
      agentReply: "Please try a different HDMI cable and set your camera’s HDMI output to 1080p.",
      customerReply: "I tried both steps and still see the same issue. What should I try next?",
    },
    status: "processing",
    unread: true,
  },
  {
    customerName: "Jordan",
    issueType: "refund",
    title: "Following up on my request",
    body: "I returned my RGB62 last week. The tracking shows that the return arrived, but I still haven’t seen a refund.",
    hoursAgo: 3,
    relatedOrderId: "999-0000000-0000015",
    sender: "buyer-jordan-demo@marketplace.amazon.com",
    followUp: {
      agentReply:
        "Could you confirm the date the carrier marked the return as delivered so we can look up the refund?",
      customerReply: "It was delivered on December 10. Can you check what happens next?",
    },
    status: "processing",
    unread: true,
  },
  {
    customerName: "Amazon 平台通知",
    issueType: "logistics",
    title: "Amazon shipment status notification",
    body: "The carrier has posted an update to your shipment. You can check the delivery timeline in Seller Central.",
    hoursAgo: 0.25,
    relatedOrderId: "999-0000000-0000001",
    sender: "shipment-demo@amazon.com",
  },
  {
    customerName: "Amazon 平台通知",
    issueType: "refund",
    title: "Amazon return status notification",
    body: "The return has been received. Review the order in Seller Central for the latest processing status.",
    hoursAgo: 2.5,
    relatedOrderId: "999-0000000-0000015",
    sender: "returns-demo@AMAZON.COM",
  },
  {
    customerName: "Amazon 平台通知",
    issueType: "order",
    title: "Amazon order delivery confirmation",
    body: "The carrier reported this order as delivered. This is an automated notification for your records.",
    hoursAgo: 21,
    relatedOrderId: "999-0000000-0000014",
    sender: "order-update-demo@amazon.com",
    unread: false,
  },
  {
    customerName: "Emily",
    issueType: "logistics",
    title: "Can you confirm the latest delivery estimate?",
    body: "My tripod order is in transit. Can you check whether the estimated delivery has changed?",
    hoursAgo: 2,
    relatedOrderId: "999-0000000-0000001",
    sender: "buyer-001@marketplace.example.com",
    failedReply:
      "Hi Emily, we’ll check the latest carrier update and follow up with the delivery estimate.",
  },
  {
    customerName: "Avery",
    issueType: "technical",
    title: "Can you send the monitor setup guide?",
    body: "Could you share the setup instructions for the F700 monitor?",
    hoursAgo: 6,
    relatedOrderId: "999-0000000-0000014",
    sender: "buyer-avery-demo@marketplace.amazon.com",
    failedReply:
      "Hi Avery, thanks for confirming the model. Could you tell us what camera you’re connecting to the F700 so we can point you to the relevant setup instructions?",
  },
  {
    customerName: "Jordan",
    issueType: "refund",
    title: "Checking the return status after delivery",
    body: "The return was delivered. Could you let me know where I can see the latest refund status?",
    hoursAgo: 28,
    relatedOrderId: "999-0000000-0000015",
    sender: "buyer-jordan-demo@marketplace.amazon.com",
    failedReply:
      "Hi Jordan, we’ll check the return against your order and follow up with the refund status.",
  },
];

function withMockFailedReply(ticket: SupportTicket, body: string): SupportTicket {
  const failedAt = formatDateTime(
    new Date(parseTicketDate(ticket.lastUpdatedAt).getTime() + 10 * 60 * 1000),
  );
  return {
    ...ticket,
    status: "processing",
    unread: false,
    lastUpdatedAt: failedAt,
    messages: [
      ...getTicketMessages(ticket),
      {
        id: `${ticket.id}-failed-reply`,
        direction: "outbound",
        source: "agent",
        from: ticket.mailbox ?? supportMailbox,
        to: ticket.contact,
        subject: buildTicketReplyDraft(ticket).subject,
        body,
        sentAt: failedAt,
        attachments: [],
        deliveryStatus: "failed",
        action: "reply",
      },
    ],
  };
}

function buildMockAmazonTickets(): SupportTicket[] {
  const now = Date.now();
  const hourMs = 60 * 60 * 1000;
  return MOCK_AMAZON_EMAILS.map((sample, index) => {
    const sequence = String(index + 1).padStart(3, "0");
    const id = `TK-AMAZON-MOCK-${sequence}`;
    const contact = sample.sender ?? `buyer-${sequence}@marketplace.example.com`;
    const buyerOrder = isAmazonPlatformSender(contact)
      ? undefined
      : findMockAmazonOrder(sample.relatedOrderId);
    const receivedTime = now - sample.hoursAgo * hourMs;
    const lastUpdatedAt = formatDateTime(new Date(receivedTime));
    const submittedAt = sample.followUp
      ? formatDateTime(new Date(receivedTime - 8 * hourMs))
      : lastUpdatedAt;
    const body = `${sample.body}\n\nOrder number: ${sample.relatedOrderId}`;
    const inbound = (
      suffix: string,
      subject: string,
      text: string,
      sentAt: string,
      buyerText = text,
    ): TicketThreadMessage => ({
      id: `${id}-${suffix}`,
      direction: "inbound",
      source: "amazon_email",
      from: contact,
      to: amazonMailbox,
      subject,
      body: text,
      sentAt,
      attachments: [],
      originalHtml: buyerOrder
        ? buildMockAmazonBuyerEmailHtml(buyerOrder.orderNumber, buyerOrder.products, buyerText)
        : `<h2>${subject}</h2><p>${contact} · ${sentAt}</p><p style="white-space:pre-wrap">${text}</p>`,
    });
    const messages = [inbound("message", sample.title, body, submittedAt, sample.body)];
    const replies: TicketReply[] = [];

    if (sample.followUp) {
      const reply = {
        id: `${id}-reply`,
        from: amazonMailbox,
        to: contact,
        subject: `Re: ${sample.title}`,
        body: sample.followUp.agentReply,
        sentAt: formatDateTime(new Date(receivedTime - 4 * hourMs)),
        action: "reply" as const,
      };
      replies.push({ ...reply, channel: "email" });
      messages.push(
        {
          ...reply,
          direction: "outbound",
          source: "agent",
          deliveryStatus: "sent",
          attachments: [],
        },
        inbound("follow-up", reply.subject, sample.followUp.customerReply, lastUpdatedAt),
      );
    }

    const ticket: SupportTicket = {
      id,
      issueType: sample.issueType,
      title: sample.title,
      description: body,
      contact,
      attachments: [],
      status: sample.status ?? "new",
      priority: "normal",
      source: "amazon_email",
      customerName: sample.customerName,
      submittedAt,
      lastUpdatedAt,
      relatedOrderId: sample.relatedOrderId,
      replies,
      mailbox: amazonMailbox,
      threadId: `TH-AMAZON-MOCK-${sequence}`,
      unread: sample.unread ?? sample.status === undefined,
      assignee: sample.status ? "Marzia" : undefined,
      messages,
    };
    return sample.failedReply ? withMockFailedReply(ticket, sample.failedReply) : ticket;
  });
}

function buildMockTickets(
  source: "email" | "web_widget",
  count: number,
  failedCount: number,
): SupportTicket[] {
  const issues = source === "email" ? MOCK_EMAIL_ISSUES : MOCK_WEB_ISSUES;
  const mailbox = supportMailbox;
  const assignees =
    source === "email"
      ? ["Marzia", "Kevin", "Flora", "Christiana"]
      : ["罗凤", "张海鸥", "Marzia", "Kevin"];

  return Array.from({ length: count + failedCount }, (_, index) => {
    const issue = issues[index % issues.length];
    const status = MOCK_STATUSES[index % MOCK_STATUSES.length];
    const unread = index % 4 === 1 || index % 4 === 3;
    const day = String(18 - Math.floor(index / 8)).padStart(2, "0");
    const hour = String(8 + (index % 10)).padStart(2, "0");
    const minute = String((index * 7) % 60).padStart(2, "0");
    const timestamp = `2026-08-${day} ${hour}:${minute}`;
    const idPrefix = source === "email" ? "MAIL" : "WEB";
    const id = `TK-${idPrefix}-MOCK-${String(index + 1).padStart(3, "0")}`;
    const contact =
      source === "email"
        ? `buyer${String(index + 1).padStart(2, "0")}@example.com`
        : `visitor${String(index + 1).padStart(2, "0")}@example.com`;
    const title =
      source === "email" ? `Re: ${issue.label} - NEEWER ${String(100 + index)}` : issue.label;
    const description =
      source === "email"
        ? `客户通过邮件咨询${issue.label}，请核实订单和售后处理进度。`
        : `访客提交了${issue.label}，希望客服尽快协助处理。`;
    const messageId = `${id}-message`;

    const ticket: SupportTicket = {
      id,
      issueType: issue.type,
      title,
      description,
      contact,
      attachments: [],
      status,
      priority: index % 7 === 0 ? "high" : "normal",
      source,
      customerName: source === "email" ? `Email Buyer ${index + 1}` : `访客 ${index + 1}`,
      submittedAt: timestamp,
      lastUpdatedAt: timestamp,
      sourceSessionId:
        source === "web_widget" ? `S2026MOCK${String(index + 1).padStart(3, "0")}` : undefined,
      relatedOrderId: `N${String(210900 + index)}`,
      replies: [],
      mailbox,
      threadId: `TH-MOCK-${String(index + 1).padStart(3, "0")}`,
      unread,
      assignee:
        status === "closed"
          ? assignees[index % assignees.length]
          : index % 5 === 0
            ? undefined
            : assignees[index % assignees.length],
      messages: [
        {
          id: messageId,
          direction: "inbound",
          source,
          from: contact,
          to: mailbox,
          subject: title,
          body: description,
          sentAt: timestamp,
          attachments: [],
        },
      ],
    };
    if (index < count) return ticket;
    return withMockFailedReply(
      ticket,
      `您好，已收到您关于${issue.label}的咨询。我们会核实相关记录，并通过邮件跟进处理结果。`,
    );
  });
}

export const initialSupportTickets: SupportTicket[] = [
  ...seededSupportTickets,
  ...buildMockTickets("email", 22, 3),
  ...buildMockTickets("web_widget", 22, 3),
  ...buildMockAmazonTickets(),
];

export function getTicketDisplayBody(message: TicketThreadMessage): string {
  if (message.direction !== "outbound") return message.body;
  // Older ERP samples include the fixed brand signature in the plain-text body.
  return message.body
    .replace(
      /\n\s*Customer Service\s*\n\s*Email\s+\S+\s*\n\s*Website\s+www\.neewer\.com\s*\n\s*Brand Logo\s+Follow us on Reddit TikTok Instagram YouTube Facebook Twitter\s*$/i,
      "",
    )
    .trimEnd();
}

export function getTicketMessages(ticket: SupportTicket): TicketThreadMessage[] {
  if (ticket.messages?.length) return ticket.messages;

  const initialMessage: TicketThreadMessage = {
    id: `mail-${ticket.id}`,
    direction: "inbound",
    source: ticket.source,
    from: ticket.contact,
    to: ticket.mailbox ?? supportMailbox,
    subject: ticket.title,
    body: ticket.description,
    sentAt: ticket.submittedAt,
    attachments: ticket.attachments,
  };
  return [
    initialMessage,
    ...ticket.replies.map((reply) => ({
      id: reply.id,
      direction: "outbound" as const,
      source: "agent" as const,
      from: reply.from,
      to: reply.to,
      cc: reply.cc,
      subject: reply.subject,
      body: reply.body,
      sentAt: reply.sentAt,
      attachments: [],
      deliveryStatus: "sent" as const,
      includeSignature: true,
      action: reply.action,
    })),
  ];
}

export function parseTicketDate(value: string) {
  return new Date(value.replace(" ", "T"));
}

function getLatestInboundTicketMessage(ticket: SupportTicket) {
  return [...getTicketMessages(ticket)]
    .reverse()
    .find((message) => message.direction === "inbound");
}

export function getTicketReceivedAt(ticket: SupportTicket) {
  return getLatestInboundTicketMessage(ticket)?.sentAt ?? ticket.submittedAt;
}

export function getTicketSender(ticket: SupportTicket) {
  return getLatestInboundTicketMessage(ticket)?.from ?? ticket.contact;
}

export function isAmazonPlatformSender(from: string) {
  const sender = from.trim();
  const address = sender.match(/<([^<>]+)>$/)?.[1].trim() ?? sender;
  return /^[^\s@<>]+@amazon\.com$/i.test(address);
}

export function isAmazonPlatformEmail(ticket: SupportTicket) {
  return ticket.source === "amazon_email" && isAmazonPlatformSender(getTicketSender(ticket));
}

export function isTicketClosed(ticket: SupportTicket) {
  return ticket.status === "closed" && !isAmazonPlatformEmail(ticket);
}

export function getTicketReceiptCountdown(receivedAt: string, now: number) {
  const hourMs = 60 * 60 * 1000;
  const windowMs = 24 * hourMs;
  const receivedTimestamp = parseTicketDate(receivedAt).getTime();
  if (!Number.isFinite(receivedTimestamp)) return null;

  const remainingMs = Math.min(windowMs, receivedTimestamp + windowMs - now);
  if (remainingMs <= 0) return { label: "逾期", remainingHours: null };

  const seconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const label = [hours, minutes, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return { label, remainingHours: Math.floor(remainingMs / hourMs) };
}

export function buildTicketReplyDraft(ticket: SupportTicket): TicketEmailDraft {
  return {
    to: ticket.contact,
    subject: ticket.title.startsWith("Re:") ? ticket.title : `Re: ${ticket.title}`,
    body: [
      `${ticket.customerName} 您好，`,
      "",
      `我们已经收到您提交的工单 ${ticket.id}，问题类型为「${ISSUE_TYPE_LABELS[ticket.issueType]}」。`,
      `您提交的详情：${ticket.description}`,
      "",
      "我们会继续核实并通过邮件同步处理结果。",
      "",
      "客服团队",
    ].join("\n"),
  };
}

export const AMAZON_ATTACHMENT_LIMIT_MB = 10;

export function validateTicketAttachmentSize(
  source: TicketOrigin,
  attachments: TicketAttachment[],
) {
  if (
    source === "amazon_email" &&
    attachments.reduce((total, item) => total + (item.sizeBytes ?? 0), 0) >
      AMAZON_ATTACHMENT_LIMIT_MB * 1024 * 1024
  ) {
    throw new Error(`Amazon 邮件附件总大小不能超过 ${AMAZON_ATTACHMENT_LIMIT_MB} MB`);
  }
}

function getValidatedEmailContent(source: TicketOrigin, input: SendTicketEmailInput) {
  const attachments = input.attachments ?? [];
  validateTicketAttachmentSize(source, attachments);
  const to = input.to.trim();
  const subject = input.subject.trim();
  const body = input.body.trim();
  const cc = (input.cc ?? []).map((address) => address.trim()).filter(Boolean);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error("请输入有效的收件邮箱");
  if (cc.some((address) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))) {
    throw new Error("请输入有效的抄送邮箱");
  }
  if (!body) throw new Error("邮件正文不能为空");
  return { to, subject, body, cc, bodyHtml: input.bodyHtml?.trim() || undefined, attachments };
}

export function sendTicketEmail(
  ticket: SupportTicket,
  input: SendTicketEmailInput,
  sentAt = formatDateTime(new Date()),
): SupportTicket {
  const content = getValidatedEmailContent(ticket.source, input);
  const { to, subject, body, cc } = content;
  const action = input.action ?? "reply";
  if (isTicketClosed(ticket)) throw new Error("已关闭工单不能发送邮件");

  const from = input.from ?? ticket.mailbox ?? supportMailbox;
  const id = `mail-${sentAt.replace(/\D/g, "").slice(0, 12)}-${ticket.id.slice(-4)}`;
  const reply: TicketReply = {
    id,
    channel: "email",
    from,
    to,
    cc,
    subject,
    body,
    sentAt,
    action,
  };
  const message: TicketThreadMessage = {
    id,
    direction: "outbound",
    source: "agent",
    from,
    ...content,
    sentAt,
    deliveryStatus: "sent",
    includeSignature: true,
    action,
  };

  return {
    ...ticket,
    contact: action === "forward" ? ticket.contact : to,
    status:
      action === "forward" ? (ticket.status === "new" ? "processing" : ticket.status) : "replied",
    unread: false,
    lastUpdatedAt: sentAt,
    replies: [...ticket.replies, reply],
    messages: [...getTicketMessages(ticket), message],
  };
}

export function getTicketReplyStatus(ticket: SupportTicket): TicketReplyStatus {
  const messages = getTicketMessages(ticket);
  if (
    messages.some(
      (message) => message.direction === "outbound" && message.deliveryStatus === "failed",
    )
  ) {
    return "failed";
  }
  const latestMessage = messages.filter((message) => message.action !== "forward").at(-1);
  return latestMessage?.direction === "outbound" ? "sent" : "unsent";
}

export function completeTicketWithoutReply(
  ticket: SupportTicket,
  completedAt = formatDateTime(new Date()),
): SupportTicket {
  if (ticket.status === "closed") return ticket;
  return {
    ...ticket,
    status: "closed",
    unread: false,
    lastUpdatedAt: completedAt,
  };
}

export function markTicketProcessing(
  ticket: SupportTicket,
  updatedAt = formatDateTime(new Date()),
): SupportTicket {
  if (ticket.status === "processing") return ticket;
  return {
    ...ticket,
    status: "processing",
    unread: false,
    lastUpdatedAt: updatedAt,
  };
}

export function retryFailedTicketEmail(
  ticket: SupportTicket,
  messageId: string,
  sentAt = formatDateTime(new Date()),
  edits?: Pick<SendTicketEmailInput, "to" | "subject" | "body" | "bodyHtml" | "attachments">,
): SupportTicket {
  const messages = getTicketMessages(ticket);
  const failedMessage = messages.find(
    (message) =>
      message.id === messageId &&
      message.direction === "outbound" &&
      message.deliveryStatus === "failed",
  );
  if (!failedMessage) throw new Error("未找到可重新发送的失败邮件");
  if (edits && ticket.status === "closed") throw new Error("已关闭工单不能发送邮件");
  if (!edits) validateTicketAttachmentSize(ticket.source, failedMessage.attachments);

  const content = edits
    ? getValidatedEmailContent(ticket.source, { ...edits, cc: failedMessage.cc })
    : {};
  const sentMessage: TicketThreadMessage = {
    ...failedMessage,
    ...content,
    sentAt,
    deliveryStatus: "sent",
  };
  const sentReply: TicketReply = {
    id: messageId,
    channel: "email",
    from: sentMessage.from,
    to: sentMessage.to,
    cc: sentMessage.cc,
    subject: sentMessage.subject,
    body: sentMessage.body,
    sentAt,
    action: failedMessage.action,
  };
  return {
    ...ticket,
    contact: edits && failedMessage.action !== "forward" ? sentMessage.to : ticket.contact,
    status:
      ticket.status === "closed"
        ? "closed"
        : failedMessage.action === "forward"
          ? ticket.status === "new"
            ? "processing"
            : ticket.status
          : "replied",
    unread: false,
    lastUpdatedAt: sentAt,
    replies: [...ticket.replies.filter((reply) => reply.id !== messageId), sentReply],
    messages: [...messages.filter((message) => message !== failedMessage), sentMessage],
  };
}

export function appendTicketReply(
  ticket: SupportTicket,
  body: string,
  from: string,
  sentAt = formatDateTime(new Date()),
): SupportTicket {
  const trimmedBody = body.trim();
  if (!trimmedBody) throw new Error("邮件回复内容不能为空");

  const draft = buildTicketReplyDraft(ticket);
  const reply: TicketReply = {
    id: `reply-${sentAt.replace(/\D/g, "").slice(0, 12)}`,
    channel: "email",
    from,
    to: draft.to,
    subject: draft.subject,
    body: trimmedBody,
    sentAt,
  };

  return {
    ...ticket,
    status: "replied",
    unread: false,
    lastUpdatedAt: sentAt,
    replies: [...ticket.replies, reply],
    messages: [
      ...getTicketMessages(ticket),
      {
        id: reply.id,
        direction: "outbound",
        source: "agent",
        from,
        to: reply.to,
        subject: reply.subject,
        body: reply.body,
        sentAt,
        attachments: [],
        deliveryStatus: "sent",
        includeSignature: true,
      },
    ],
  };
}

export function formatDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

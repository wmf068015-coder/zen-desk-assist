import { createFileRoute } from "@tanstack/react-router";
import { aiEmailReplyRequestSchema, generateMockEmailReply } from "@/lib/ai-email-reply";

export const Route = createFileRoute("/api/ai-email-reply")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = aiEmailReplyRequestSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return Response.json({ message: "缺少有效的工单会话" }, { status: 400 });
        }

        try {
          const result = await generateMockEmailReply(parsed.data, request.signal);
          return Response.json(result, { headers: { "Cache-Control": "no-store" } });
        } catch {
          return Response.json({ message: "AI 回复生成失败，请重试。" }, { status: 500 });
        }
      },
    },
  },
});

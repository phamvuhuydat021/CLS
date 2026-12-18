/**
 * Cloudflare Pages Advanced Mode / Cloudflare Worker Backend (_worker.js)
 * Giữ bí mật GEMINI_API_KEY ở phía Server (Environment Variable / Secret)
 * và tự động thử lại / chuyển model dự phòng khi gặp lỗi quá tải tạm thời (503/429).
 */

const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const ALLOWED_MODELS = new Set([
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite"
]);

const FALLBACK_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite"
];

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_BODY_BYTES = 20 * 1024 * 1024; // 20 MB

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildModelAttempts(primaryModel) {
  const attempts = [
    { model: primaryModel, delayBeforeMs: 0 },
    { model: primaryModel, delayBeforeMs: 900 }
  ];
  for (const candidate of FALLBACK_CHAIN) {
    if (candidate !== primaryModel) {
      attempts.push({ model: candidate, delayBeforeMs: 300 });
    }
  }
  return attempts;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // 1. Endpoint kiểm tra trạng thái cấu hình Server Key (không bao giờ tiết lộ giá trị key)
    if (url.pathname === "/api/config" && request.method === "GET") {
      const serverKeyConfigured = Boolean(
        env.GEMINI_API_KEY && String(env.GEMINI_API_KEY).trim().length > 10
      );
      return Response.json(
        { serverKeyConfigured },
        {
          headers: {
            "Cache-Control": "no-store"
          }
        }
      );
    }

    // 2. Endpoint proxy gọi Gemini Interactions API (v1/interactions) bằng Server Key
    if (url.pathname === "/api/extract") {
      if (request.method !== "POST") {
        return Response.json(
          { error: { message: "Method Not Allowed" } },
          { status: 405 }
        );
      }

      const startTime = Date.now();
      const serverKey = env.GEMINI_API_KEY ? String(env.GEMINI_API_KEY).trim() : "";
      const clientOverrideKey = (request.headers.get("x-custom-api-key") || "").trim();
      const activeApiKey = clientOverrideKey || serverKey;

      if (!activeApiKey) {
        return Response.json(
          {
            error: {
              message:
                "Máy chủ chưa được cấu hình biến môi trường GEMINI_API_KEY. Quản trị viên vui lòng thêm GEMINI_API_KEY trong mục Settings -> Variables and Secrets trên Cloudflare."
            }
          },
          { status: 503 }
        );
      }

      const contentLength = Number(request.headers.get("content-length") || "0");
      if (contentLength > MAX_BODY_BYTES) {
        return Response.json(
          {
            error: {
              message: "Tổng dung lượng ảnh vượt quá giới hạn 20MB. Vui lòng giảm số lượng ảnh mỗi lần trích xuất."
            }
          },
          { status: 413 }
        );
      }

      try {
        const body = await request.json();
        const requestedModel = typeof body?.model === "string" ? body.model : DEFAULT_MODEL;
        const safeModel = ALLOWED_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;
        const attempts = buildModelAttempts(safeModel);

        let finalResponse = null;
        let usedModel = safeModel;

        for (let i = 0; i < attempts.length; i++) {
          const { model: attemptModel, delayBeforeMs } = attempts[i];
          if (delayBeforeMs > 0) {
            await sleep(delayBeforeMs);
          }

          const upstreamPayload = JSON.stringify({
            model: attemptModel,
            system_instruction: body.system_instruction,
            input: body.input,
            store: false,
            response_format: body.response_format
          });

          const upstreamResponse = await fetch(
            "https://generativelanguage.googleapis.com/v1/interactions",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": activeApiKey
              },
              body: upstreamPayload
            }
          );

          usedModel = attemptModel;

          if (upstreamResponse.ok) {
            finalResponse = upstreamResponse;
            break;
          }

          const isLastAttempt = i === attempts.length - 1;
          if (!RETRYABLE_STATUSES.has(upstreamResponse.status) || isLastAttempt) {
            finalResponse = upstreamResponse;
            break;
          }

          // Huỷ stream lỗi tạm thời (503/429) trước khi thử lại / chuyển model dự phòng
          try {
            await upstreamResponse.body?.cancel();
          } catch {
            // ignore cancel errors
          }
        }

        ctx.waitUntil(
          Promise.resolve().then(() => {
            console.log(
              JSON.stringify({
                event: "gemini_extract_proxy",
                requestedModel: safeModel,
                usedModel,
                status: finalResponse?.status || 502,
                usedServerKey: !clientOverrideKey,
                durationMs: Date.now() - startTime
              })
            );
          })
        );

        if (!finalResponse) {
          return Response.json(
            {
              error: {
                message: "Hệ thống AI hiện đang quá tải tạm thời. Vui lòng thử lại sau vài giây."
              }
            },
            { status: 503 }
          );
        }

        return new Response(finalResponse.body, {
          status: finalResponse.status,
          headers: {
            "Content-Type": finalResponse.headers.get("Content-Type") || "application/json",
            "Cache-Control": "no-store",
            "X-Used-Model": usedModel
          }
        });
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "gemini_extract_proxy_error",
            message: err instanceof Error ? err.message : String(err)
          })
        );
        return Response.json(
          {
            error: {
              message: "Không thể kết nối tới dịch vụ AI. Vui lòng thử lại sau."
            }
          },
          { status: 502 }
        );
      }
    }

    // 3. Phục vụ toàn bộ file tĩnh (index.html, styles.css, app.js) qua binding ASSETS mặc định của Cloudflare
    return env.ASSETS.fetch(request);
  }
};

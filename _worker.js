/**
 * Cloudflare Pages Advanced Mode / Cloudflare Worker Backend (_worker.js)
 * Giữ bí mật GEMINI_API_KEY ở phía Server (Environment Variable / Secret)
 * để người dùng truy cập trang web public sử dụng ngay mà không cần nhập API Key.
 */

const ALLOWED_MODELS = new Set([
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-4-carbon",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite"
]);

const MAX_BODY_BYTES = 20 * 1024 * 1024; // 20 MB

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
        // Kiểm tra định dạng JSON hợp lệ và giới hạn model an toàn, ép buộc store: false bảo mật dữ liệu bệnh nhân
        const body = await request.json();
        const requestedModel = typeof body?.model === "string" ? body.model : "gemini-4-hydrogen";
        const safeModel = ALLOWED_MODELS.has(requestedModel) ? requestedModel : "gemini-4-hydrogen";

        const upstreamPayload = JSON.stringify({
          model: safeModel,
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

        // Structured JSON log không chứa dữ liệu y tế của bệnh nhân
        ctx.waitUntil(
          Promise.resolve().then(() => {
            console.log(
              JSON.stringify({
                event: "gemini_extract_proxy",
                model: safeModel,
                status: upstreamResponse.status,
                usedServerKey: !clientOverrideKey,
                durationMs: Date.now() - startTime
              })
            );
          })
        );

        // Stream trực tiếp response body về trình duyệt, tránh buffer thừa trong bộ nhớ Worker
        return new Response(upstreamResponse.body, {
          status: upstreamResponse.status,
          headers: {
            "Content-Type": upstreamResponse.headers.get("Content-Type") || "application/json",
            "Cache-Control": "no-store"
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (!["GET", "POST", "DELETE"].includes(method)) {
      return json({ error: "Method not allowed" }, 405);
    }

    try {
      // ===== API: UPLOAD TỆP =====
      if (path === "/api/upload" && method === "POST") {
        const formData = await request.formData();
        const file = formData.get("file");

        if (!(file instanceof File)) {
          return json({ error: "Không có tệp nào được gửi lên" }, 400);
        }

        const MAX_SIZE = 100 * 1024 * 1024; // 100MB
        if (file.size > MAX_SIZE) {
          return json({ error: "Tệp quá lớn, tối đa 100MB" }, 413);
        }

        const ext = file.name.includes(".")
          ? file.name.slice(file.name.lastIndexOf("."))
          : "";
        const key = `uploads/${Date.now()}-${crypto.randomUUID()}${ext}`;

        await env.UPLOADS.put(key, file.stream(), {
          httpMetadata: { contentType: file.type || "application/octet-stream" }
        });

        // Thay bằng domain R2 public thực tế của bạn
        const publicUrl = `https://pub-d969d59133c7499c9d85ad6279766274.r2.dev/${key}`;

        return json({ success: true, key, url: publicUrl }, 201);
      }

      // ===== API: DANH SÁCH TỆP =====
      if (path === "/api/files" && method === "GET") {
        const listed = await env.UPLOADS.list({ prefix: "uploads/" });
        const files = listed.objects.map(o => ({
          key: o.key,
          size: o.size,
          uploaded: o.uploaded,
          url: `https://pub-d969d59133c7499c9d85ad6279766274.r2.dev/${o.key}`
        }));
        return json({ files });
      }

      // ===== API: XÓA TỆP =====
      const deleteMatch = path.match(/^\/api\/files\/(.+)$/);
      if (deleteMatch && method === "DELETE") {
        const key = decodeURIComponent(deleteMatch[1]);
        await env.UPLOADS.delete(key);
        return json({ success: true });
      }

      // ===== TỆP TĨNH =====
      if (env.ASSETS) return env.ASSETS.fetch(request);

      return json({ error: "Not found" }, 404);
    } catch (error) {
      return json({ error: "Internal server error", message: error.message }, 500);
    }
  }
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
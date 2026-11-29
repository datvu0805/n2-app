// In URL Cloudflare công khai hiện tại của app (quick tunnel đổi URL mỗi lần khởi động lại).
// Dùng: node scripts/tunnel-url.mjs
// Yêu cầu: container n2-tunnel đang chạy (docker compose up -d tunnel).
import { execSync } from "node:child_process";

try {
  const logs = execSync("docker logs n2-tunnel 2>&1", { encoding: "utf8", timeout: 15000 });
  const urls = [...logs.matchAll(/https:\/\/[a-z0-9.-]*trycloudflare\.com/g)].map((m) => m[0]);
  if (!urls.length) {
    console.log("Chua thay URL trong logs n2-tunnel. Kiem tra: docker logs n2-tunnel");
    process.exit(1);
  }
  console.log(urls[urls.length - 1]);
} catch (e) {
  console.log("Loi:", e.message);
  process.exit(1);
}

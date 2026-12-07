import { getSupabaseClient } from "@/storage/database/supabase-client";
import type { SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

/**
 * 惰性获取 Supabase 客户端（单例）。
 *
 * [CRITICAL] 禁止在模块顶层直接调用 getSupabaseClient()：
 * 部署构建容器中 COZE_SUPABASE_URL / COZE_SUPABASE_ANON_KEY 等运行时
 * 环境变量不可用，顶层实例化会在 next build 的 collecting page data
 * 阶段抛错导致部署失败。必须在首次请求时才创建。
 */
export function getDb(): SupabaseClient {
  if (!cached) {
    cached = getSupabaseClient();
  }
  return cached;
}

import { redirect } from "next/navigation";

/** 旧路由：核心技能页已下线，技能内容并入工作日记，这里兜底跳转到「关于我」 */
export default function SkillsPage() {
  redirect("/contact");
}

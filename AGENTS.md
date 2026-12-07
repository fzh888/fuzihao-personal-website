# AGENTS.md

## 项目概览

付子豪（笔名 Banana）个人网站 - 求职/职业背书型个人展示站点。深色科技风（Dark Tech），多页导航结构。

## 技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI**: shadcn/ui + Tailwind CSS 4
- **动效**: Framer Motion
- **图标**: Lucide React

## 目录结构

```
src/
├── app/
│   ├── layout.tsx              # 全局布局（Navbar + Footer）
│   ├── page.tsx                # 首页（Hero 开场 + 三张入口卡（作品集/奇思妙想/简历）+ 首屏以下的作品项目横向预览）
│   ├── globals.css             # 全局样式（深色主题 + 自定义工具类）
│   ├── work-diary/page.tsx     # 工作日记页（能力标签 + 个人档案 + 工作经历 + 项目案例 + 数据成果 + 教育与证书 + 联系方式）
│   ├── timeline/page.tsx       # 作品集页（科目笔记卡片 + 作品项目卡片网格，动态数据）
│   ├── {timeline,portfolio,notes,articles,wall,contact}/layout.tsx  # 各页仅导出 metadata（title/description），页面本体为 client 组件
│   ├── portfolio/page.tsx      # 全部作品项目（卡片网格，按创建时间倒序，10 个/页）
│   ├── notes/page.tsx          # 全部科目总览（按创建时间倒序）
│   ├── notes/[id]/page.tsx     # 科目详情页（该科目全部每日笔记，可折叠时间轴 + 媒体九宫格）
│   ├── timeline/manage/        # 旧路由，重定向到 /contact/manage?tab=timeline
│   ├── articles/page.tsx       # 文章列表页（公开只读，卡片流）
│   ├── articles/[id]/page.tsx  # 文章详情页（服务端渲染，轻量 markdown）
│   ├── articles/manage/        # 旧路由，重定向到 /contact/manage?tab=articles
│   ├── wall/page.tsx           # 吐槽墙（公开只读，便签卡片流 + 图片/视频九宫格）
│   ├── contact/page.tsx        # 关于我页（个人简介 + 能力标签 + 简历入口）
│   ├── contact/manage/         # 管理中心（口令门禁，Tab 切换：奖项证书 / 学习笔记 / 作品集 / 文章 / 吐槽墙）
│   ├── experience/page.tsx     # 旧路由，重定向到 /work-diary#experience
│   ├── projects/page.tsx       # 旧路由，重定向到 /work-diary#projects
│   └── achievements/page.tsx   # 旧路由，重定向到 /work-diary#achievements
├── components/
│   ├── navbar.tsx              # 导航栏（滚动毛玻璃 + 移动端菜单）
│   ├── footer.tsx              # 页脚（GitHub / B站 / 邮箱复制图标）
│   ├── animated-counter.tsx    # 数字滚动动画组件
│   ├── fade-in.tsx             # 滚动渐入动画组件
│   ├── glitch-text.tsx         # 标题故障字效
│   ├── section-header.tsx      # 通用页面标题组件
│   ├── swarm-cursor.tsx        # 全站粒子群背景光效（WebGL2，跟随指针/点击爆散）
│   ├── swarm-cursor.module.css # 粒子群容器样式（Canvas 绝对铺满 + hideCursor 支持）
│   ├── subject-card.tsx        # 科目卡片（作品集与全部科目页共用，含倒序排序工具）
│   ├── project-timeline.tsx    # 作品项目卡片网格 / 横向轨道 + 查看弹窗（封面区 + 序号 + 类型徽标 + 摘要，含倒序排序工具）
│   ├── horizontal-rail.tsx     # 横向卡片轨道（单行不换行、一屏 4 个、两侧箭头翻页、scroll-snap 吸附）
│   ├── pagination.tsx          # 终端风分页条（作品 10/页、科目 9/页）
│   ├── iteration-section.tsx   # 迭代区块外壳（版本号 + 入场过渡）
│   ├── article-theme-toggle.tsx # 文章阅读页亮色主题开关（月亮/太阳，sessionStorage 暂存）
│   ├── admin-gate.tsx          # 管理口令门禁 + adminFetch
│   ├── markdown-renderer.tsx  # 统一 GFM 渲染器（react-markdown + remark-gfm，详情页与后台预览共用）
│   ├── markdown-preview.tsx    # 后台预览包装（复用 markdown-renderer）
│   ├── invite-code-card.tsx    # 工作日记邀请码卡片（站长）
│   ├── work-diary-nav.tsx      # 工作日记左侧折叠章节导航
│   ├── manage/                 # 管理中心七个面板（credential / note / timeline / article / wall / intro / tag manager）
│   └── ui/                     # shadcn/ui 组件库
├── hooks/
│   └── use-mobile.ts
└── lib/
    ├── admin-auth.ts           # 管理口令校验（恒定时间比较）
    ├── diary-invite.ts         # 每日邀请码 / 访问 token 派生
    ├── storage.ts              # 对象存储客户端（惰性单例）
    ├── supabase.ts             # Supabase 客户端（惰性单例）
    ├── palette.ts              # Canvas 色板
    ├── markdown-doc.ts         # Markdown 文档解析（front-matter / 标题 / 摘要 / 标签）
    ├── diff.ts                 # 行级 LCS diff（文章提交前的变更对比）
    └── utils.ts
```

## 构建与运行

```bash
pnpm dev          # 开发环境（固定 pnpm 9.15.9）
pnpm build        # 生产构建
pnpm start        # 生产启动
pnpm ts-check     # TypeScript 类型检查
pnpm lint         # ESLint 检查
pnpm validate     # TypeScript + ESLint + Stylelint + 自动化测试
```

数据库事务与约束迁移位于 `supabase/migrations/202612020001_security_constraints.sql`：
`note_entries.subject_id` 使用 `ON DELETE CASCADE`，删除科目改为单条原子 DELETE；
标签排序通过 `reorder_profile_tags(text[])` 单语句完成。部署顺序必须是先应用迁移、
再发布引用 RPC/新约束的应用代码。

## 设计规范

- **全站粒子群背景**：`SwarmCursor`（源自 React Bits，TS 化）在 `layout.tsx` 中作为 `fixed inset-0 z-0` 全局层挂载一次，跨路由常驻不重建，铺满整个视口做背景，颜色取自 `src/lib/palette.ts`（`primary.hex` / `accent.hex`），刻意不接管系统光标（`hideCursor=false`）；尊重 `prefers-reduced-motion`，容器进入视口才启动 rAF，`IntersectionObserver` + `visibilitychange` 双重暂停
- **色彩唯一事实来源**：`src/app/globals.css` 的 `:root` token（组件禁止硬编码十六进制，一律 `var(--token)`；Canvas 用 `src/lib/palette.ts`）
- 深色背景 `--background #06080f` / `--background-deep #020408`，卡片 `--card #0d1117`
- 主色 `--primary #00ff88`（终端绿，主导）；次色 `--accent #00d4ff`（电光青）；警示色 `--warn #f59e0b`；危险色 `--danger #ef4444`
- 色相纪律：只用「绿主 + 青辅」两主色相 + 琥珀/红语义色，禁止再引入紫色等第三主色相
- Glassmorphism 卡片风格（半透明 + 模糊 + 细边框）+ 霓虹边 `neon-border`
- 网格/粒子背景 + 扫描线 `scanlines` + CRT 暗角 + 微动效 + 绿→青渐变文字
- 数字/终端文字统一 `font-mono`（JetBrains Mono 已正式加载）
- 详见 DESIGN.md

## 注意事项

- 静态展示页 + 动态数据：作品集（`/timeline`）/学习笔记/奖项证书/文章/吐槽墙由 Supabase 持久化（`timeline_entries`、`note_subjects`、`note_entries`、`credentials`、`articles`、`wall_posts`、`profile_tags`、`profile_intro` 表），配套 API 位于 `src/app/api/*`。工作日记为服务端组件，邀请码通过 `src/middleware.ts` 和页面内二次校验后才查询私密数据
- **管理中心（唯一后台入口）**：`/contact/manage` 是站点唯一的写入后台，`AdminGate` 门禁 + `?tab=credentials|notes|timeline|articles|wall|intro|tags` 切换七块面板（奖项证书 / 学习笔记 / 作品集 / 文章 / 吐槽墙 / 自我介绍 / 关于我标签），逻辑分别抽到 `src/components/manage/{credential,note,timeline,article,wall,intro,tag}-manager.tsx`；旧的 `/timeline/manage`、`/articles/manage` 仅保留 307 重定向。**前台不暴露任何后台入口链接**（`/timeline`、`/articles`、`/wall` 上既无 MANAGE 按钮也无空态引导按钮）
- **学习笔记（科目 + 每日笔记，取代原「学习经历」条目）**：两张表 `note_subjects`（name / summary / sort_order / created_at）与 `note_entries`（subject_id / title / content / media jsonb / note_date / created_at / updated_at）。`GET /api/note-subjects` 公开返回科目 + `noteCount` + `latestNoteAt`；`POST /api/note-subjects` 需口令；`GET /api/note-subjects/[id]` 公开，`PUT|DELETE` 需口令（DELETE 级联删除该科目下所有笔记）。`GET /api/note-entries?subject_id=xxx` 公开（按 `note_date` 倒序），`POST /api/note-entries`、`PUT|DELETE /api/note-entries/[id]` 需 `x-admin-pass`；media 复用 `normalizeWallMedia` 白名单清洗，`note_date` 非法 POST 返回 400。前台：`/timeline` 的「学习笔记」区块只展示最新 6 个科目卡片（按 `created_at` 倒序，左上角「查看全部」跳 `/notes`），`/notes` 为全部科目总览（同样倒序，9 个/页），卡片点击进 `/notes/[id]`，`/notes/[id]` 按天折叠时间轴展示该科目全部笔记（默认展开最新一篇，含图片/视频灯箱）；写入走 `/contact/manage?tab=notes`（STEP 1 建科目 → STEP 2 传笔记，可编辑后重新发布）。上传走 `/api/upload` 并传 `folder=notes`
- **文章系统**：`/articles` 公开列表（仅 `status=published`）→ `/articles/[id]` 服务端渲染详情（`export const dynamic = 'force-dynamic'`）。正文统一由 `src/components/markdown-renderer.tsx` 渲染：**react-markdown + remark-gfm（GFM / GitHub 标准语法）**，支持标题、有序/无序列表、表格、图片、引用、分割线、代码块、任务列表、删除线、自动链接，全部映射为带 token 样式的 React 元素输出，不使用 `dangerouslySetInnerHTML`；后台预览 `markdown-preview.tsx` 复用同一渲染器，保证预览与前台一致。写入统一走 `/contact/manage?tab=articles`（`AdminGate`）：`GET /api/articles` 公开只读、`GET /api/articles?scope=all` 带口令返回含草稿、`POST /api/articles`、`PUT|DELETE /api/articles/[id]` 均需 `x-admin-pass`
- **文章提交（GitHub 风格 Markdown 工作流）**：`article-manager.tsx` 为「选 .md → 写 commit message → 看 diff → 提交」三步式，无富文本编辑器。拖拽/点击上传 `.md` / `.markdown`（≤512KB）→ `src/lib/markdown-doc.ts` 的 `parseMarkdownArticle` 自动解析：标题取 front-matter `title` → 文件内首个 `# 一级标题` → 文件名兜底；摘要取 front-matter `summary|description` → 首个非标题段落截断 120 字；标签取 front-matter `tags`；正文剥离 front-matter 与首个 H1 后原样入库（交给详情页渲染器）。`src/lib/diff.ts` 提供行级 LCS diff（`diffLines` / `diffStat`，超 3000 行降级为整段增删），新文件呈现全绿 `+N`，点列表中的「载入对比」会拉取该文章内容作为 base 呈现真实红绿 diff 并锁定为 PUT 更新（可「改为新建」解除）。`src/components/markdown-preview.tsx` 与详情页同一套渲染规则做 Preview 预览。**文章属性区**（STEP 2）自动填充解析结果并可手动修正：`title` / `summary` / `tags` / `published_at`（`datetime-local`，提交前转 ISO）/ `cover`（上传封面图走 `/api/upload` 并传 `folder=articles`，支持预览、重传、移除）。`changed` 判定同时包含「md 行差异」与「元信息差异」，因此只换封面也算有效提交。提交成功后在标记 `published`/`draft` 的同时刷新列表并 `router.refresh()` 同步前台博客列表
- **上传唯一性（管理口令）**：所有写操作（POST/PUT/DELETE，含 `/api/upload`）必须携带 `x-admin-pass` 请求头并通过 `src/lib/admin-auth.ts` 校验（先做固定长度摘要，再执行恒定时间比较）；口令来自环境变量 `ADMIN_PASSPHRASE`，长度至少 20 位，未配置或强度不足时所有管理请求返回 503，禁止回退到源码内的默认口令。管理页 `/contact/manage` 由 `AdminGate` 组件门禁保护，口令仅存 sessionStorage
- **上传策略**：`/api/upload` 只允许 `articles|credentials|notes|timeline|wall` 五个目录；图片上限 80 MiB，视频上限 1 GiB，文档上限 100 MiB。客户端把文件作为原始请求体提交，服务端按 `Content-Length` 预检并在流中二次计数，随后流式写入对象存储，不把完整文件读入内存。服务端校验扩展名、浏览器声明 MIME 与文件头，拒绝 SVG、HTML、脚本和类型不一致文件。公开媒体保存 `/api/media?key=...` 稳定代理地址，每次读取临时签发 5 分钟对象 URL；私密证书上传回执最长 10 分钟，工作日记内再次签发 5 分钟 URL
- **远程图片白名单**：`src/lib/media-url.ts` 只接受站内 `/api/media` 或 `MEDIA_ALLOWED_HOSTS` / `NEXT_PUBLIC_MEDIA_ALLOWED_HOSTS` 中列出的精确主机名；禁止通配符，并同时约束 Next Image、Markdown 图片、文章封面、作品封面与吐槽墙媒体
- 公开展示数据的 GET 接口保持只读；`GET /api/credentials` 与 `GET /api/credentials/[id]` 属于私密数据，必须携带管理口令并返回 `Cache-Control: private, no-store`
- **私密证书附件**：证书上传回执最长 10 分钟；工作日记服务端在邀请码校验通过后，从旧签名 URL 提取对象 key 并重新签发 5 分钟附件 URL，不在公开接口中返回长期签名地址
- **关于我自我介绍（PROFILE 单例）**：`/contact` 两段个人简介来自数据表 `profile_intro`（`id` 固定为 `default` 且带 check 约束锁死单行，只能改内容、不能新增第二条）。`src/lib/profile-intro.ts` 提供 `DEFAULT_PROFILE_INTRO`（兜底文案）、`splitIntroParagraphs`（空行分段）、`tokenizeIntroLine`（行内 `**文字**` → 白色加粗、`Banana` → 主色等宽）与 `MAX_INTRO_LENGTH=3000`，前台与后台预览共用同一套解析。`GET /api/profile-intro` 公开只读（无数据时 `data: null`）；`PUT /api/profile-intro` 需 `x-admin-pass`，固定 upsert `id=default`，内容超长返回 400，保存空串即前台回退默认文案。写入走 `/contact/manage?tab=intro`（`intro-manager.tsx`）：大号 textarea + 实时字数 + 右侧实时预览 + 保存（未变更时禁用）+ 导入本地 `.txt/.md`（≤512KB，只读文字不入对象存储）+ 填入默认文案 + 清空
- **关于我标签（STRENGTHS）**：`/contact` 页 PROFILE 卡片右侧的能力标签由数据表 `profile_tags`（label / sort_order / created_at）驱动，顺序即 `sort_order` 升序；`src/app/contact/page.tsx` 为服务端组件（`export const dynamic = 'force-dynamic'`）直连 Supabase 读取，查询失败或表为空时回退内置默认 6 个标签。`GET /api/profile-tags` 公开只读；`POST /api/profile-tags`（单个新增，自动追加到末尾、重复标签返回 409）、`PATCH /api/profile-tags`（`{ ids: string[] }` 批量重排，按数组顺序写回 `sort_order`）、`PUT|DELETE /api/profile-tags/[id]` 均需 `x-admin-pass`。写入走 `/contact/manage?tab=tags`（`tag-manager.tsx`）：支持逗号/中文逗号/分号/换行分隔一次录入多个、行内改名、上移/下移调序（本地先换位再整体 PATCH 持久化）、删除；单个标签 ≤ 60 字
- **吐槽墙**：`/wall` 公开只读，便签卡片流（masonry + 8 位固定序列旋转 -2.8°~2.6° + 垂直 `sm:mt-*` / 水平 `mx-*` 错落，hover 摆正；容器 `max-w-6xl`，列数 `sm:2 / lg:4`，列间距 `gap-5 sm:gap-6`、卡片间距 `mb-5 sm:mb-7`，卡片 `p-4` + 正文 13px，桌面一屏能排更多小卡片）；旋转写在内层 div、motion 只做 `opacity/y` 入场（`src/components/wall-list.tsx`）；`GET /api/wall` 公开、`POST /api/wall`、`PUT|DELETE /api/wall/[id]` 需 `x-admin-pass`；写入走 `/contact/manage?tab=wall`
- **吐槽墙媒体（说说/朋友圈式）**：每条吐槽可带最多 9 个图片/视频（`wall_posts.media` jsonb，形如 `[{ url, type: 'image'|'video', poster? }]`，服务端由 `src/lib/wall-media.ts` 的 `normalizeWallMedia` 白名单清洗，仅接受站内媒体代理或显式允许的对象存储域名）；前台由 `src/components/wall-media.tsx` 渲染 1/2/3 列九宫格，点击用 `createPortal` 弹全屏灯箱（支持 ←/→/Esc，视频带 controls）；上传走 `/api/upload` 并传 `folder=wall`
- **吐槽时间可控**：吐槽卡片不展示署名，只展示发布时间；管理表单用 `datetime-local` 编辑，`POST /api/wall` 与 `PUT /api/wall/[id]` 接受 `created_at`（非法值 POST 回退数据库默认 now、PUT 返回 400）。`wall_posts.author` 列保留但已不再写入与展示
- **网站链接项目的封面截图**：`content_type=link` 时管理面板提供可选「网站主界面截图」上传，图片存 `file_url`（`file_name` 存原文件名），前台卡片与弹窗都以该图作为主视觉；未上传则回退为光晕网格占位；弹窗正文下方提供「访问网站」外链（仅接受 http(s) 的 `link_url`）
- 简历 PDF 存放在 `public/Banana简历.pdf`
- **工作日记邀请码门禁**：`/work-diary` 受 `src/middleware.ts` 保护，需当日邀请码（公开页 `/work-diary/unlock`）。邀请码按北京时间每天 00:00 轮换，由 `src/lib/diary-invite.ts` 用 HMAC-SHA256 从日期派生（密钥环境变量 `DIARY_INVITE_SECRET`，长度至少 32 位；未配置或强度不足时拒绝生成和验证令牌，禁止使用默认密钥）；验证通过下发 HttpOnly Cookie `wd_access`（当日 token，与邀请码互相独立，次日自动失效）。站长可在 `/contact/manage` 的 `DIARY_INVITE_CODE` 卡片查看今日/明日邀请码；`GET /api/work-diary/invite` 需管理口令，`POST /api/work-diary/unlock` 公开校验（返回 cookie + `data.token`）
- **双通道放行（iframe 兼容）**：预览页常被嵌在 iframe 里，第三方上下文会拒收 `SameSite=Lax` Cookie，因此 middleware 同时接受 URL 上的 `?access=<token>`；https 环境下发的 Cookie 用 `SameSite=None; Secure`。解锁页成功后会把 token 拼到目标 URL，并缓存到 `sessionStorage`（键 `wd_token`），当日再次进入可自动放行，无需重复输码
- **首页作品项目预览**：`src/app/page.tsx` 在 Hero（`min-h-[calc(100vh-24px)]`，占满首屏）之后追加一份 `IterationSection v∞.1 PORTFOLIO // 作品项目` 区块——客户端 `fetch("/api/timeline")` + `sortProjectsLatestFirst` 取最新 8 条，用 `<ProjectTimeline layout="rail" />` 横向轨道渲染（与 `/timeline` 同一套卡片与弹窗），底部居中「查看全部」跳 `/portfolio`，空态/加载态均有占位；区块位于首屏之下，不挤占刚进入首页时的展示内容
- **服务端分页**：公开列表 API 统一支持 `page` / `pageSize`，使用 Supabase `range` + `count: exact` 返回 `meta`；作品默认 10、科目 9、文章 10、吐槽墙 24、科目笔记 10，最大 50。首页与作品集概览显式请求 8 条，浏览器不再下载完整集合
- **SEO**：`NEXT_PUBLIC_SITE_URL` 决定 canonical/sitemap 的绝对地址；全站有默认 OG 图片与 Person JSON-LD，文章和科目详情有动态 metadata/JSON-LD，后台与工作日记为 noindex，`sitemap.xml` 为动态路由
- **自动化测试**：`tests/*.test.ts` 使用 Node test runner + tsx，覆盖分页边界、上传大小/MIME、媒体域名、管理员鉴权与日记 token；`pnpm validate` 会并行执行测试
- **作品集页结构**：`/timeline` 只保留两块，顺序为「先作品项目、后科目笔记」，两块都是**横向卡片轨道**（`HorizontalRail`：单行不换行、超出容器宽度横向隐藏、左右两侧箭头按一屏步长平滑滑动、移动端手势滑 + `scroll-snap` 吸附、一屏最多 4 个（`lg:w-[calc((100%_-_3rem)/4)]`，sm 2 个、手机 1 个））——作品项目取最新 8 条、科目取最新 8 个（均倒序）。「作品项目」卡片（`timeline_entries` 中 `category=portfolio` 的条目，封面区（`file_url`：图片项目=图片、视频=静帧、网站链接=网站主界面截图）+ 序号 + 摘要 + 类型徽标，无外链按钮、整卡可点，点击打开模态弹窗（`createPortal` + 毛玻璃遮罩，图片/视频 `object-contain` 完整展示、Esc/点遮罩关闭、锁定底层滚动，不跳转也不下载源文件），底部居中「查看全部」跳 `/portfolio`（常驻，空态也显示），10 个/页）在上；「科目笔记」轨道（数据来自 `note_subjects`，计数行右侧「查看全部」跳 `/notes`）在下；`ProjectTimeline` 用 `layout="rail"` 走横向轨道、默认 `grid` 供 `/portfolio` 使用；`category=learning` 已不再作为前台入口，学习内容一律走科目笔记
- **导航结构（5 项）**：首页 / 作品集 / 文章 / 吐槽墙 / 关于我（`isActive()` 前缀匹配，`/articles/xxx` 也高亮「文章」，`routeAlias` 让 `/notes`、`/portfolio` 也高亮「作品集」）。`/work-diary` 不进主导航，入口为首页「我的个人简历」入口卡与「关于我」页 PROFILE 卡片的「简历」按钮（均受当日邀请码门禁）；首页主 CTA「查看博客」指向 `/articles`；原 `/skills` 核心技能页已下线，`src/app/skills/page.tsx` 保留 `redirect("/contact")` 兜底，技能内容并入 `/work-diary` 数据成果的能力矩阵
- **首页三张入口卡**：Hero 中部三卡（原「工业机器人现场交付 / 视觉内容全栈创作 / 技术 x 内容复合型」能力标签已移入 `/work-diary` 内容区上方）——「我的作品集 / 希望大家喜欢」点击平滑滚动到首页下方 `id="portfolio"` 的作品预览区块；「我的奇思妙想 / 记录随时冒出的灵感」跳 `/articles`；「我的个人简历 / 经历、项目与数据」跳 `/work-diary`（命中邀请码门禁）
- **工作日记顶部 Hero 副本**：`/work-diary` 内容区最上方复制了首页 Hero 的文字区（`> system.init()` / `Banana` 艺术字（用 `h2`，避免与 `SectionHeader` 的 `h1` 冲突）/ `INFINITE PROGRESS ENGINE v∞` / 主标题「有人和我一样吗？把一个事或物做出来会有种很强的爽感」/ `$ role = "我想要个和贾维斯一样的AI"`），不含首页的三张入口卡与 CTA；其下依次是 `SectionHeader 工作日记`、能力标签、锚点导航与各内容区块
- **上传防覆盖**：`/api/upload` 落库 key 为 `${folder}/${时间戳36进制}-${随机6位}-${安全化原文件名}`，同名文件不会互相覆盖；原始文件名仍通过 `file_name` 返回给前端展示
- **客户端存储兜底**：`AdminGate` 的 `getStoredPass`/`storePass`/`clearPass` 均 try/catch，iframe 第三方上下文或隐私模式禁用 storage 时不会白屏（口令退化为仅内存态）
- **性能降级**：`SwarmCursor` 在 `max-width:767px` 下把粒子数降到 55%（`effectiveCount`）；`IterationProgress` 容器 `pointer-events-none`，避免遮挡右侧内容并拦截点击
- **文章阅读页亮色主题（Paper / Blueprint）**：`/articles/[id]` 右上角 `ArticleThemeToggle` 切换 `<html data-article-theme="paper">`，CSS 覆盖全部 `:root` token（组件零改动）；亮色下隐藏 `SwarmCursor` / `CyberGridBg` / scanlines，改用 40px 网格 + 稀疏节点 + 2.4% 噪点 + 3 处 `.paper-ripple` 细线涟漪；状态可选至 `sessionStorage.article-theme`，离开文章页即复位为深色。详见 DESIGN.md
- 使用 `font-mono` 展示数字增强科技感
- 动效使用 Framer Motion 的 `whileInView` 实现滚动触发

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

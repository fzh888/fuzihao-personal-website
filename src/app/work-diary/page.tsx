import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SectionHeader } from '@/components/section-header';
import { FadeIn } from '@/components/fade-in';
import { GlitchText } from '@/components/glitch-text';
import { AnimatedCounter } from '@/components/animated-counter';
import { WorkDiaryNav } from '@/components/work-diary-nav';
import { getDb } from '@/lib/supabase';
import { DIARY_COOKIE, verifyAccessToken } from '@/lib/diary-invite';
import { signCredentialFileUrl } from '@/lib/credential-files';
import { resolveCredentialGroups } from '@/lib/credential-groups';
import {
  Briefcase,
  Calendar,
  Car,
  MapPin,
  ExternalLink,
  Mail,
  Phone,
  Clock,
  Plane,
  Trophy,
  Award,
  FileText,
  Play,
  CircuitBoard,
  Clapperboard,
  Bot,
  CheckCircle,
  Server,
  Users,
  Package,
  ThumbsUp,
  PlayCircle,
  Heart,
  Cpu,
  Film,
  Wrench,
} from 'lucide-react';

const strengths = [
  '机器人现场交付',
  'FANUC / ABB',
  'PLC 与安全联锁',
  '动力柜装配',
  '客户培训',
  'PR / AE / PS / AI',
  'Blender',
  '内容运营',
  '数据复盘',
  'AI 编程',
  '全流程交付',
];

/** 能力标签（原首页 Hero 的三张介绍卡，移入工作日记内容上方） */
const capabilityTags = [
  { icon: Cpu, label: '工业机器人现场交付', desc: 'FANUC / ABB · I/O 联锁' },
  { icon: Film, label: '视觉内容全栈创作', desc: 'PR / AE / PS / AI · Blender' },
  { icon: Wrench, label: '技术 x 内容复合型', desc: '培训 · 演示 · 产品内容' },
];

const contactMethods = [
  {
    icon: Mail,
    label: '邮箱',
    value: 'fuzihao888@qq.com',
    href: 'mailto:fuzihao888@qq.com',
    color: 'var(--accent)',
  },
  {
    icon: Phone,
    label: '电话',
    value: '19359101291',
    href: 'tel:19359101291',
    color: 'var(--primary)',
  },
];

const statusItems = [
  { icon: MapPin, label: 'location', value: '杭州 · 九堡' },
  { icon: Clock, label: 'status', value: '随时可到岗', highlight: true },
  { icon: Plane, label: 'travel', value: '可长期出差' },
  { icon: Car, label: 'license', value: '驾驶证' },
];

interface Credential {
  id: string;
  type: string;
  title: string;
  description: string | null;
  file_href: string | null;
  file_name: string | null;
  credential_date: string | null;
}

const RESUME_CREDENTIALS: Credential[] = [
  {
    id: 'resume-award-innovation-competition',
    type: 'award',
    title: '第九届中国国际“互联网+”大学生创新创业大赛',
    description: '牡丹江大学校赛三等奖',
    file_href: null,
    file_name: null,
    credential_date: null,
  },
  {
    id: 'resume-certificate-driver-license',
    type: 'certificate',
    title: '驾驶证',
    description: null,
    file_href: null,
    file_name: null,
    credential_date: null,
  },
];

const experiences = [
  {
    company: '合肥集润智能科技有限公司',
    role: '售后工程师',
    period: '2025.09 - 2026.01',
    location: '合肥',
    type: 'FULL-TIME',
    highlights: [
      {
        title: '现场交付与验收',
        desc: '5 个月内负责小型、中型机器人的现场安装、调试与保养，累计交付 10 台，覆盖 6 家工厂',
        metric: '一次性验收通过率 100%（10/10）',
      },
      {
        title: '程序适配与调试',
        desc: '面向 FANUC、ABB 新旧机型完成 2 套码垛程序适配与参数配置，根据现场工艺调整 I/O 逻辑、寄存器赋值及设备动作流程',
        metric: null,
      },
      {
        title: '电气装配与控制回路',
        desc: '独立装配动力柜约 15 台，完成微型断路器、PLC、24V 开关电源、中间继电器模组、交流接触器与端子排的安装接线',
        metric: 'PLC 输出 → 中间继电器 → 交流接触器 → 电机设备',
      },
      {
        title: '培训与售后支持',
        desc: '对工厂负责人进行操作培训，累计培训 10 人，提升客户现场自主操作与基础维护能力',
        metric: '培训后独立操作考核通过率 100%（10/10）',
      },
    ],
  },
  {
    company: '上海企帮帮文化传媒有限公司',
    role: '设计师（实习）',
    period: '2024.03 - 2024.11',
    location: '上海',
    type: 'INTERN',
    highlights: [
      {
        title: '视频与图片制作',
        desc: '根据客户需求与项目主题完成视频、图片的创意设计与制作，独立完成从构思到成品交付的全过程',
        metric: null,
      },
      {
        title: '视觉效果执行',
        desc: '确保作品在风格、节奏、信息表达与成片质量上符合客户及公司标准，参与多个商业项目',
        metric: null,
      },
      {
        title: '量化成果',
        desc: '累计交付 67 个项目/视频',
        metric: '平均交付周期 3 天，客户满意度 95%',
      },
    ],
  },
  {
    company: '上海北融境文化传媒有限公司',
    role: '设计师（实习）',
    period: '2024.06 - 2024.11',
    location: '上海',
    type: 'INTERN',
    highlights: [
      {
        title: '创意内容制作',
        desc: '承担视频与图片设计制作，围绕品牌传播目标产出视觉内容，参与公司创意项目',
        metric: null,
      },
      {
        title: '市场与客户研究',
        desc: '结合市场趋势与客户需求，兼顾创意性与实用性，提升品牌视觉表达的辨识度',
        metric: null,
      },
    ],
  },
];

const projects = [
  {
    title: '双通道码垛机器人控制系统',
    subtitle: '适配与调试',
    icon: CircuitBoard,
    tags: ['FANUC', 'PLC', 'I/O 配置', '安全联锁', '现场调试'],
    period: '2025.09 - 2026.01',
    description:
      '为双通道码垛机器人完成控制系统适配，实现 A/B 通道独立并行运行，覆盖光栅安全联锁、物料检测与袋装物料类型确认。',
    details: [
      {
        label: 'I/O 与安全联锁',
        content:
          '配置 8 路 DI 与 6 路 DO，A/B 通道各 4 路输入，覆盖光栅安全联锁、启动触发、物料检测及袋装物料类型确认；光栅触发时立即停止对应通道动作并断开执行机构输出',
      },
      {
        label: '动作流程设计',
        content:
          '实现初始化、启动检测、物料校验、抓取、双压板压实、复位及满垛提示流程；DO 控制双爪齿、双压板与 A/B 满垛指示灯',
      },
      {
        label: '程序与寄存器逻辑',
        content:
          '上电后读取 R198 工作模式及品种寄存器，加载匹配的码垛程序；处理 R199、R200 强制赋值逻辑，控制抓爪使能与满垛灯状态',
      },
      {
        label: '双通道并行控制',
        content:
          'A/B 通道独立运行，分别处理不同品种物料；通过通道级启动、检测与动作逻辑减少互相干扰，提升双线运行效率',
      },
    ],
    result: 'A/B 通道独立运行，双线效率显著提升',
  },
  {
    title: '个人网站 · 求职与内容沉淀平台',
    subtitle: '需求定义 / 全栈实现 / 内容运营',
    icon: Server,
    tags: ['Next.js', 'Supabase', '内容运营', '权限安全', 'AI 协作'],
    period: '2026 - 至今',
    description:
      '不做静态简历，做成可持续发布作品、文章、学习笔记与日常记录的网站；前台负责个人品牌展示与内容阅读，后台支持独立完成内容管理。',
    details: [
      {
        label: '产品定位与信息架构',
        content:
          '围绕求职展示和长期内容沉淀规划首页、作品集、文章、学习笔记、工作日记与互动页面，并设计后台内容管理路径',
      },
      {
        label: '技术与安全分层',
        content:
          '使用 Next.js、React、TypeScript 与 Supabase，将数据表、权限、内容 API 和前台展示分层；后台加入口令验证、HttpOnly 站主会话和上传三重校验',
      },
      {
        label: '工程能力',
        content:
          '实现响应式布局、服务端分页、SEO、Realtime 群聊与自动化测试，并持续通过构建、接口验证和页面预览检查交付质量',
      },
      {
        label: '独立交付与 AI 协作',
        content:
          '需求定义、信息架构、方案选型、验收上线由本人负责；AI 工具用于加速实现与排错，代码检查、测试与迭代由本人完成',
      },
    ],
    result: '形成可持续运营的个人内容平台，并验证从需求到上线的完整闭环',
  },
  {
    title: '互联网视频内容创作',
    subtitle: '个人项目',
    icon: Clapperboard,
    tags: ['选题策划', '剪辑', '包装', '数据复盘', 'PR', 'AE'],
    period: '2019 - 至今',
    description:
      '负责选题理解、素材整理、剪辑、字幕/包装、封面设计、发布及数据复盘，持续迭代内容表达。',
    details: [
      {
        label: '全流程制作',
        content:
          '负责选题理解、素材整理、剪辑、字幕/包装、封面设计、发布及数据复盘，持续迭代内容表达',
      },
      {
        label: '代表数据',
        content:
          'B 站累计投稿 13 条，单条最高播放 16.6 万、点赞 4,759、投币 35；高互动作品播放 7.4 万、点赞 9,108、收藏 1,650、投币 123，点赞率约 12.3%',
      },
      {
        label: '代表作品',
        content:
          'B 站《你充Q币吗》(16.6 万播放)、《就这点糖，兑水还能再喝几年》(7.4 万播放)；抖音《脸红红的，我是不是谈恋爱了》《原以为殉情只是传说》',
      },
      {
        label: '平台运营意识',
        content:
          '根据 B 站与抖音不同的内容节奏与用户偏好，调整视频长度、开头信息密度、封面表达与发布策略，并用播放、点赞、收藏、分享等指标复盘迭代',
      },
    ],
    result: '单条最高 16.6 万播放，点赞率约 12.3%',
    link: 'https://space.bilibili.com/670254935',
    linkLabel: 'B站主页',
  },
];

const achievements = [
  {
    category: '工业机器人',
    module: 'ROBOT_SYS',
    icon: Bot,
    color: 'var(--primary)',
    items: [
      {
        icon: Bot,
        label: '机器人交付量',
        value: 10,
        suffix: ' 台',
        detail: '覆盖 6 家工厂',
      },
      {
        icon: CheckCircle,
        label: '验收通过率',
        value: 100,
        suffix: '%',
        detail: '10/10 一次性通过',
      },
      {
        icon: Server,
        label: '动力柜装配',
        value: 15,
        suffix: ' 台',
        detail: '独立完成',
      },
      {
        icon: Users,
        label: '客户培训',
        value: 10,
        suffix: ' 人',
        detail: '考核通过率 100%',
      },
    ],
  },
  {
    category: '视觉内容',
    module: 'CONTENT_SYS',
    icon: PlayCircle,
    color: 'var(--accent)',
    items: [
      {
        icon: Package,
        label: '商业项目交付',
        value: 67,
        suffix: ' 个',
        detail: '平均周期 3 天',
      },
      {
        icon: ThumbsUp,
        label: '客户满意度',
        value: 95,
        suffix: '%',
        detail: '持续好评',
      },
      {
        icon: PlayCircle,
        label: 'B站最高播放',
        value: 16.6,
        suffix: ' 万',
        decimals: 1,
        detail: '单条作品',
      },
      {
        icon: Heart,
        label: 'B站最高点赞',
        value: 9108,
        suffix: '',
        detail: '高互动作品',
      },
    ],
  },
];

const anchors = [
  { href: '#profile', label: '个人档案' },
  { href: '#experience', label: '工作经历' },
  { href: '#projects', label: '项目案例' },
  { href: '#achievements', label: '数据成果' },
  { href: '#education', label: '教育与证书' },
  { href: '#contact', label: '联系方式' },
];

export const dynamic = 'force-dynamic';

interface CredentialRow {
  id: string;
  type: string;
  title: string;
  description: string | null;
  file_url: string | null;
  file_name: string | null;
  credential_date: string | null;
}

async function assertDiaryAccess(searchParams: Promise<{ access?: string | string[] }>) {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(DIARY_COOKIE)?.value;
  const params = await searchParams;
  const accessToken = Array.isArray(params.access) ? params.access[0] : params.access;

  const hasAccess =
    (await verifyAccessToken(cookieToken)) || (await verifyAccessToken(accessToken));

  if (!hasAccess) {
    redirect('/work-diary/unlock?next=%2Fwork-diary');
  }
}

async function getCredentialGroups(): Promise<{
  awards: Credential[];
  certs: Credential[];
}> {
  let items: Credential[] = [];
  let databaseFailed = false;
  try {
    const { data, error } = await getDb()
      .from('credentials')
      .select('id, type, title, description, file_url, file_name, credential_date')
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);

    items = await Promise.all(
      ((data ?? []) as CredentialRow[]).map(async (row) => ({
        id: row.id,
        type: row.type,
        title: row.title,
        description: row.description,
        file_name: row.file_name,
        credential_date: row.credential_date,
        file_href: await signCredentialFileUrl(row.file_url),
      }))
    );

  } catch (error) {
    databaseFailed = true;
    console.error('Failed to fetch credentials:', error);
  }

  return resolveCredentialGroups(items, RESUME_CREDENTIALS, databaseFailed);
}

export default async function WorkDiaryPage({
  searchParams,
}: {
  searchParams: Promise<{ access?: string | string[] }>;
}) {
  await assertDiaryAccess(searchParams);
  const { awards, certs } = await getCredentialGroups();

  return (
    <div className="min-h-screen pt-24 pb-20">
      <div className="section-container">
        {/* ===== HERO COPY：与首页首屏同款开场（仅文字区，不含入口卡） ===== */}
        <section className="relative mb-16 text-center md:mb-20">
          <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--primary)]/[0.03] blur-3xl" />
          <div className="pointer-events-none absolute left-1/3 top-1/3 -z-10 h-56 w-56 rounded-full bg-[var(--accent)]/[0.03] blur-3xl" />

          <FadeIn delay={0.1}>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--primary)]/60">
              &gt; system.init()
            </p>
          </FadeIn>

          <FadeIn delay={0.2}>
            <h2 className="mb-4 text-5xl md:text-7xl lg:text-8xl">
              <span className="art-text">Banana</span>
            </h2>
          </FadeIn>

          <FadeIn delay={0.25}>
            <p className="mb-6 font-mono text-[10px] tracking-widest text-white/20">
              INFINITE PROGRESS ENGINE v∞
            </p>
          </FadeIn>

          <FadeIn delay={0.3}>
            <GlitchText
              as="p"
              className="mx-auto mb-4 max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl"
            >
              有人和我一样吗？把一个事或物做出来会有种很强的爽感
            </GlitchText>
          </FadeIn>

          <FadeIn delay={0.4}>
            <p className="font-mono text-xs text-muted-foreground/40">
              <span className="text-[var(--primary)]/40">$</span> role = &quot;我想要个和贾维斯一样的AI&quot;
            </p>
          </FadeIn>
        </section>

        <SectionHeader
          title="工作日记"
          subtitle="经历、项目与数据——把每一段工作沉淀成可验证的记录"
          highlight="WORKLOG"
        />

        {/* 能力标签：技术 / 内容 / 复合型 */}
        <FadeIn>
          <div className="mb-10 flex flex-wrap gap-3">
            {capabilityTags.map((tag) => (
              <div
                key={tag.label}
                className="glass-card neon-border flex items-center gap-3 px-4 py-3"
              >
                <tag.icon size={18} className="shrink-0 text-[var(--primary)]" />
                <div className="text-left">
                  <div className="text-sm font-medium">{tag.label}</div>
                  <div className="text-xs text-muted-foreground">{tag.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </FadeIn>

        {/* Anchor nav — 移动端横向 chips，桌面端改为左侧悬浮折叠导航 */}
        <div className="flex flex-wrap gap-3 mb-14 -mt-4 md:hidden">
          {anchors.map((a) => (
            <a
              key={a.href}
              href={a.href}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[var(--primary)]/20 bg-[var(--primary)]/5 text-xs font-mono text-[var(--primary)] hover:bg-[var(--primary)]/10 hover:border-[var(--primary)]/40 transition-all"
            >
              <span className="text-[var(--primary)]/50">&gt;</span>
              {a.label}
            </a>
          ))}
        </div>
        <WorkDiaryNav />


        {/* ===== PROFILE ===== */}
        <section id="profile" className="scroll-mt-28 mb-20">
          <FadeIn>
            <div className="flex items-center gap-3 mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shadow-[0_0_8px_var(--primary)]" />
              <h2 className="text-2xl font-bold">
                <GlitchText>个人档案</GlitchText>
              </h2>
              <span className="text-[10px] font-mono text-white/25">{'//'} 00 PROFILE</span>
            </div>
          </FadeIn>

          <FadeIn>
            <div className="glass-card neon-border p-6 md:p-8">
              <div className="grid md:grid-cols-2 gap-10 items-start">
                <div className="space-y-6">
                  <div className="space-y-4">
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      我是 <span className="text-[var(--primary)] font-mono">付子豪</span>
                      ，计算机应用技术专业 2025 届毕业生，具备
                      <span className="text-foreground"> FANUC、ABB 新旧机型机器人</span>
                      的现场安装、调试、保养与程序适配经验。5 个月内完成 10 台机器人交付，覆盖 6
                      家工厂，一次性验收通过率 100%。
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      同时具备
                      <span className="text-foreground"> PR / AE / PS / AI 全流程视觉制作能力</span>
                      ，可以独立完成设备演示、产品宣传与培训资料的拍摄和剪辑，把复杂技术转化为更容易理解的内容。
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      习惯用数据复盘把经验沉淀成方法：做完一件事不算完，能讲清&ldquo;为什么这么做、下次怎么做得更好&rdquo;才算完。
                      相对的是过去的自己，不是别人的位置。
                    </p>
                  </div>

                  <h3 className="text-lg md:text-xl font-bold pt-2">
                    <GlitchText>
                      技术<span className="text-gradient">硬核</span>，内容
                      <span className="text-gradient">有温度</span>
                    </GlitchText>
                  </h3>
                  <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
                    <p className="flex gap-2">
                      <span className="text-[var(--primary)]/40 font-mono shrink-0">01</span>
                      计算机应用技术专业出身，深耕工业机器人现场交付与视觉内容创作两个领域。
                    </p>
                    <p className="flex gap-2">
                      <span className="text-[var(--primary)]/40 font-mono shrink-0">02</span>
                      在机器人端，5 个月内独立完成 FANUC/ABB 新旧机型的安装、调试、验收与故障排查，
                      累计交付 10 台设备覆盖 6 家工厂，一次性验收通过率 100%。
                    </p>
                    <p className="flex gap-2">
                      <span className="text-[var(--primary)]/40 font-mono shrink-0">03</span>
                      在内容端，具备从选题、素材整理、剪辑包装到数据复盘的全流程能力，B 站单条作品最高 16.6
                      万播放，高互动作品点赞率约 12.3%，商业项目累计交付 67 个，客户满意度 95%。
                    </p>
                    <p className="flex gap-2">
                      <span className="text-[var(--primary)]/40 font-mono shrink-0">04</span>
                      擅长将复杂技术转化为可理解的内容，可独立编写操作手册与培训资料，并制作设备演示、
                      产品宣传和培训视频。
                    </p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div>
                    <div className="text-[10px] font-mono text-[var(--accent)]/60 uppercase tracking-[0.2em] mb-3">
                      &gt; STRENGTHS
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {strengths.map((s) => (
                        <span
                          key={s}
                          className="px-2.5 py-1 rounded border border-[var(--primary)]/20 bg-[var(--primary)]/[0.06] text-[11px] font-mono text-[var(--primary)]/80"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-5 space-y-4">
                    <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em]">
                      &gt; system.profile
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between gap-4 border-b border-white/[0.04] pb-3">
                        <span className="text-muted-foreground font-mono text-xs">name</span>
                        <span className="text-[var(--accent)] font-mono">付子豪</span>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-white/[0.04] pb-3">
                        <span className="text-muted-foreground font-mono text-xs">education</span>
                        <span>2025 届 · 专科 · 计算机应用技术</span>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-white/[0.04] pb-3">
                        <span className="text-muted-foreground font-mono text-xs">location</span>
                        <span>杭州 · 九堡</span>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-white/[0.04] pb-3">
                        <span className="text-muted-foreground font-mono text-xs">status</span>
                        <span className="text-terminal">随时可到岗</span>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-white/[0.04] pb-3">
                        <span className="text-muted-foreground font-mono text-xs">travel</span>
                        <span>可长期出差</span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-muted-foreground font-mono text-xs">bilibili</span>
                        <a
                          href="https://space.bilibili.com/670254935"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--primary)] hover:text-[var(--accent)] transition-colors font-mono text-xs"
                        >
                          space.bilibili.com/670254935
                          <ExternalLink size={11} className="opacity-60" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </FadeIn>
        </section>

        {/* ===== EXPERIENCE ===== */}
        <section id="experience" className="scroll-mt-28 mb-20">
          <FadeIn>
            <div className="flex items-center gap-3 mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shadow-[0_0_8px_var(--primary)]" />
              <h2 className="text-2xl font-bold">
                <GlitchText>工作经历</GlitchText>
              </h2>
              <span className="text-[10px] font-mono text-white/25">{'//'} 01 EXPERIENCE</span>
            </div>
          </FadeIn>

          <div className="relative">
            <div className="absolute left-4 md:left-8 top-0 bottom-0 w-px bg-gradient-to-b from-[var(--primary)] via-[var(--accent)] to-transparent" />

            <div className="space-y-10">
              {experiences.map((exp, idx) => (
                <FadeIn key={exp.company} delay={idx * 0.1}>
                  <div className="relative pl-12 md:pl-20">
                    <div className="absolute left-2.5 md:left-6.5 top-2 w-2 h-2 rounded-full bg-[var(--primary)] shadow-[0_0_8px_var(--primary)]" />

                    <div className="glass-card neon-border p-6 md:p-8">
                      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                        <div>
                          <h3 className="text-lg font-bold flex items-center gap-2">
                            <Briefcase size={18} className="text-[var(--primary)]" />
                            <GlitchText>{exp.role}</GlitchText>
                          </h3>
                          <p className="text-sm text-muted-foreground mt-1 font-mono">
                            {exp.company}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-3 text-xs font-mono text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar size={12} />
                            {exp.period}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin size={12} />
                            {exp.location}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20">
                            {exp.type}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        {exp.highlights.map((item, i) => (
                          <div
                            key={item.title}
                            className="border-l border-[var(--primary)]/10 pl-4 hover:border-[var(--primary)]/30 transition-colors"
                          >
                            <h4 className="text-xs font-mono text-[var(--accent)]/70 mb-1">
                              <span className="text-white/20">0{i + 1}</span> {item.title}
                            </h4>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {item.desc}
                            </p>
                            {item.metric && (
                              <p className="text-xs text-terminal mt-1.5 font-mono">
                                &gt; {item.metric}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </FadeIn>
              ))}
            </div>
          </div>
        </section>

        {/* ===== PROJECTS ===== */}
        <section id="projects" className="scroll-mt-28 mb-20">
          <FadeIn>
            <div className="flex items-center gap-3 mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
              <h2 className="text-2xl font-bold">
                <GlitchText>项目案例</GlitchText>
              </h2>
              <span className="text-[10px] font-mono text-white/25">{'//'} 02 PROJECTS</span>
            </div>
          </FadeIn>

          <div className="space-y-8">
            {projects.map((project, idx) => (
              <FadeIn key={project.title} delay={idx * 0.15}>
                <div className="glass-card neon-border p-6 md:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-lg bg-[var(--primary)]/10 border border-[var(--primary)]/20 shrink-0">
                        <project.icon size={24} className="text-[var(--primary)]" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold">
                          <GlitchText>{project.title}</GlitchText>
                        </h3>
                        <p className="text-xs font-mono text-muted-foreground mt-1">
                          {project.subtitle} · {project.period}
                        </p>
                      </div>
                    </div>
                    {project.link && (
                      <a
                        href={project.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--primary)] hover:underline"
                      >
                        <Play size={12} />
                        {project.linkLabel}
                        <ExternalLink size={10} />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 mb-6">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-[var(--primary)]/5 text-[var(--primary)]/60 border border-[var(--primary)]/10"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
                    <span className="text-[var(--primary)]/30 font-mono">{'//'}</span>{' '}
                    {project.description}
                  </p>

                  <div className="space-y-4 mb-6">
                    {project.details.map((detail, i) => (
                      <div
                        key={detail.label}
                        className="border-l border-[var(--accent)]/20 pl-4 hover:border-[var(--accent)]/40 transition-colors"
                      >
                        <h4 className="text-xs font-mono text-[var(--accent)] mb-1">
                          <span className="text-white/20">0{i + 1}</span> {detail.label}
                        </h4>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {detail.content}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 px-4 py-3 rounded-md bg-[var(--primary)]/5 border border-[var(--primary)]/15">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
                    <span className="text-xs font-mono text-[var(--primary)]">
                      &gt; RESULT: {project.result}
                    </span>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </section>

        {/* ===== ACHIEVEMENTS ===== */}
        <section id="achievements" className="scroll-mt-28">
          <FadeIn>
            <div className="flex items-center gap-3 mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--warn)] shadow-[0_0_8px_var(--warn)]" />
              <h2 className="text-2xl font-bold">
                <GlitchText>数据成果</GlitchText>
              </h2>
              <span className="text-[10px] font-mono text-white/25">{'//'} 03 DATA</span>
            </div>
          </FadeIn>

          {achievements.map((group, gIdx) => (
            <div key={group.category} className={gIdx > 0 ? 'mt-12' : ''}>
              <FadeIn delay={gIdx * 0.1}>
                <div className="flex items-center gap-3 mb-6">
                  <group.icon size={20} style={{ color: group.color }} />
                  <h3 className="text-lg font-bold">{group.category}</h3>
                  <span className="text-[10px] font-mono text-white/15">
                    {group.module}
                  </span>
                </div>
              </FadeIn>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                {group.items.map((item, idx) => (
                  <FadeIn key={item.label} delay={idx * 0.1}>
                    <div className="glass-card neon-border p-5 md:p-6 text-center h-full flex flex-col justify-center">
                      <item.icon
                        size={24}
                        className="mx-auto mb-3"
                        style={{ color: group.color }}
                      />
                      <div
                        className="text-2xl md:text-3xl font-bold font-mono mb-1 data-value"
                        style={{ color: group.color }}
                      >
                        <AnimatedCounter
                          end={item.value}
                          suffix={item.suffix}
                          decimals={'decimals' in item ? item.decimals : 0}
                        />
                      </div>
                      <div className="text-xs font-medium mb-1">{item.label}</div>
                      <div className="text-[10px] font-mono text-muted-foreground">
                        {item.detail}
                      </div>
                    </div>
                  </FadeIn>
                ))}
              </div>
            </div>
          ))}

          {/* Summary */}
          <FadeIn delay={0.3}>
            <div className="mt-12 glass-card neon-border p-6 md:p-8">
              <h3 className="text-xs font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em] mb-6">
                &gt; CAPABILITY_MATRIX
              </h3>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="text-xs font-mono text-[var(--primary)]">工业控制能力</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--primary)] mt-0.5 font-mono text-xs">[+]</span>
                      独立完成机器人安装、调试、验收与故障排查
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--primary)] mt-0.5 font-mono text-xs">[+]</span>
                      FANUC / ABB 新旧机型程序适配与参数配置
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--primary)] mt-0.5 font-mono text-xs">[+]</span>
                      PLC 逻辑、数字量 I/O、寄存器赋值与安全联锁
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--primary)] mt-0.5 font-mono text-xs">[+]</span>
                      动力柜装配、控制回路接线与客户培训
                    </li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="text-xs font-mono text-[var(--accent)]">内容创作能力</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--accent)] mt-0.5 font-mono text-xs">[+]</span>
                      PR / AE / PS / AI / Blender 全流程视觉制作
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--accent)] mt-0.5 font-mono text-xs">[+]</span>
                      设备演示、产品宣传与培训资料拍摄剪辑
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--accent)] mt-0.5 font-mono text-xs">[+]</span>
                      67 个商业项目交付，平均周期 3 天，满意度 95%
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[var(--accent)] mt-0.5 font-mono text-xs">[+]</span>
                      B 站单条 16.6 万播放，具备数据驱动的内容迭代能力
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </FadeIn>
        </section>

        {/* ===== EDUCATION & CREDENTIALS ===== */}
        <section id="education" className="scroll-mt-28 mt-20">
          <FadeIn>
            <div className="flex items-center gap-3 mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
              <h2 className="text-2xl font-bold">
                <GlitchText>教育与证书</GlitchText>
              </h2>
              <span className="text-[10px] font-mono text-white/25">{'//'} 04 EDUCATION</span>
            </div>
          </FadeIn>

          <FadeIn delay={0.1}>
            <div className="glass-card neon-border p-6 md:p-8">
              <div className="grid md:grid-cols-2 gap-8">
                {/* Education */}
                <div>
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <span className="text-[var(--accent)] font-mono text-xs">[EDU]</span>
                    牡丹江大学
                  </h4>
                  <p className="text-sm text-muted-foreground font-mono">
                    计算机应用技术（专科）
                  </p>
                  <p className="text-[10px] font-mono text-white/20 mt-1">
                    2022.09 - 2025.06
                  </p>
                  <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                    相关课程：C/C++、Python、Java、JavaScript、MySQL、AutoCAD、PS、PR、AE、
                    计算机基础、Web 编程基础
                  </p>
                </div>

                {/* Awards & Certificates (Dynamic) */}
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <Trophy size={14} className="text-[var(--warn)]" />
                      <span className="text-[var(--warn)] font-mono text-xs">[AWD]</span>
                      奖项
                    </h4>
                    {awards.length === 0 ? (
                      <p className="text-sm text-muted-foreground font-mono">
                        {'// 暂无奖项，可在管理页添加'}
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {awards.map((a) => (
                          <li
                            key={a.id}
                            className="text-sm text-muted-foreground flex items-start gap-2"
                          >
                            <Award size={12} className="text-[var(--warn)] mt-0.5 shrink-0" />
                            <div>
                              <span>{a.title}</span>
                              {a.description && (
                                <span className="text-white/30 ml-1">— {a.description}</span>
                              )}
                              {a.credential_date && (
                                <span className="text-white/20 ml-1 text-[10px]">
                                  ({a.credential_date})
                                </span>
                              )}
                              {a.file_href && (
                                <a
                                  href={a.file_href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-2 inline-flex items-center gap-1 text-[10px] text-[var(--accent)] hover:underline"
                                >
                                  <FileText size={10} />
                                  附件
                                </a>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <FileText size={14} className="text-[#94a3b8]" />
                      <span className="text-[#94a3b8] font-mono text-xs">[CRT]</span>
                      证书
                    </h4>
                    {certs.length === 0 ? (
                      <p className="text-sm text-muted-foreground font-mono">
                        {'// 暂无证书，可在管理页添加'}
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {certs.map((c) => (
                          <li
                            key={c.id}
                            className="text-sm text-muted-foreground flex items-start gap-2"
                          >
                            <FileText size={12} className="text-[#94a3b8] mt-0.5 shrink-0" />
                            <div>
                              <span>{c.title}</span>
                              {c.description && (
                                <span className="text-white/30 ml-1">— {c.description}</span>
                              )}
                              {c.credential_date && (
                                <span className="text-white/20 ml-1 text-[10px]">
                                  ({c.credential_date})
                                </span>
                              )}
                              {c.file_href && (
                                <a
                                  href={c.file_href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-2 inline-flex items-center gap-1 text-[10px] text-[var(--accent)] hover:underline"
                                >
                                  <FileText size={10} />
                                  附件
                                </a>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                </div>
              </div>
            </div>
          </FadeIn>
        </section>

        {/* ===== CONTACT ===== */}
        <section id="contact" className="scroll-mt-28 mt-20">
          <FadeIn>
            <div className="flex items-center gap-3 mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shadow-[0_0_8px_var(--primary)]" />
              <h2 className="text-2xl font-bold">
                <GlitchText>联系方式</GlitchText>
              </h2>
              <span className="text-[10px] font-mono text-white/25">{'//'} 05 CONTACT</span>
            </div>
          </FadeIn>

          <div className="grid md:grid-cols-2 gap-8">
            <FadeIn delay={0.1}>
              <div className="space-y-4">
                <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em] mb-6">
                  &gt; CONTACT_CHANNELS
                </h3>
                {contactMethods.map((method) => (
                  <a
                    key={method.label}
                    href={method.href}
                    className="glass-card neon-border p-5 flex items-center gap-4 group cursor-pointer block"
                  >
                    <div
                      className="p-3 rounded-lg shrink-0 transition-all group-hover:scale-110 border"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${method.color} 8%, transparent)`,
                        borderColor: `color-mix(in srgb, ${method.color} 16%, transparent)`,
                      }}
                    >
                      <method.icon size={20} style={{ color: method.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-mono text-muted-foreground mb-0.5">
                        {method.label.toUpperCase()}
                      </div>
                      <div
                        className="text-sm font-mono truncate"
                        style={{ color: method.color }}
                      >
                        {method.value}
                      </div>
                    </div>
                    <ExternalLink
                      size={14}
                      className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    />
                  </a>
                ))}
              </div>
            </FadeIn>

            <FadeIn delay={0.2}>
              <div className="glass-card neon-border p-6">
                <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em] mb-6">
                  &gt; CURRENT_STATUS
                </h3>
                <div className="space-y-4">
                  {statusItems.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0"
                    >
                      <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
                        <item.icon size={14} />
                        {item.label}
                      </div>
                      <span
                        className={`max-w-[64%] text-sm font-mono text-right leading-snug ${
                          item.highlight ? 'text-terminal' : ''
                        }`}
                      >
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>
          </div>
        </section>
      </div>
    </div>
  );
}

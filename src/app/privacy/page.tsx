import type { Metadata } from 'next';
import { LegalDocument } from '@/components/legal-document';

export const metadata: Metadata = {
  title: '隐私说明',
  description: 'Banana 个人网站隐私说明：说明聊天室账号、消息、Cookie 与必要安全数据的处理方式。',
  alternates: { canonical: '/privacy' },
  robots: { index: true, follow: true },
};

const contactEmail = 'fuzihao888@qq.com';

export default function PrivacyPage() {
  return (
    <LegalDocument
      highlight="PRIVACY"
      title="隐私说明"
      subtitle="了解本站会处理哪些信息、为何处理，以及你可以如何行使权利"
      updatedAt="2026 年 12 月 7 日"
      intro={
        <p>
          本说明适用于 Banana 个人网站。我们尽量减少信息收集，不使用访问统计、广告或第三方分析工具。
          如对个人信息处理有疑问，可通过{' '}
          <a
            href={`mailto:${contactEmail}`}
            className="text-[var(--primary)] underline decoration-[var(--primary)]/30 underline-offset-4"
          >
            {contactEmail}
          </a>{' '}
          联系运营者。
        </p>
      }
      sections={[
        {
          title: '运营者与适用范围',
          content: (
            <>
              <p>
                本站由个人运营者 <strong className="text-foreground">Banana</strong>{' '}
                运营。本说明覆盖公开页面浏览、站内聊天室账号、评论与互动功能，以及为保障网站安全而进行的技术处理。
              </p>
              <p>
                第三方服务商可能依照其自身条款处理其基础设施层面的数据，本站仅将其用于提供网站功能所必需的服务。
              </p>
            </>
          ),
        },
        {
          title: '我们处理的信息',
          content: (
            <>
              <p className="text-foreground">公开浏览时：</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>无需注册即可阅读公开文章、作品、学习笔记和吐槽墙内容。</li>
                <li>
                  服务器会接触完成请求所必需的 IP 地址、浏览器请求信息、访问时间和错误信息；安全限流使用经过摘要处理的标识，
                  不用于广告或行为画像。
                </li>
              </ul>
              <p className="pt-2 text-foreground">使用聊天室账号时：</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  账号邮箱、经 Supabase Auth 处理的登录凭据、用户编号、显示名称，以及邮箱验证状态。
                </li>
                <li>
                  聊天室成员身份、角色、成员状态、加入时间、禁言截止时间和必要的管理记录。
                </li>
                <li>
                  聊天消息正文、发送时间、发送者标识、撤回状态和撤回时间。聊天室当前仅支持文字，不接受文件、图片、视频和网页链接。
                </li>
              </ul>
              <p>
                你主动通过邮箱联系运营者时，我们还会处理你在邮件中提供的称呼、邮箱地址和正文内容。
              </p>
            </>
          ),
        },
        {
          title: '处理目的',
          content: (
            <ul className="list-disc space-y-2 pl-5">
              <li>提供公开展示、账号注册、邮箱验证、登录、聊天和管理功能。</li>
              <li>维持聊天室成员状态、执行禁言或移除等管理操作，并处理消息撤回。</li>
              <li>防范攻击、滥用、垃圾请求和越权访问，排查故障并维护服务稳定。</li>
              <li>回复你的咨询、权利请求、版权授权请求或投诉。</li>
            </ul>
          ),
        },
        {
          title: 'Cookie、浏览器存储与登录状态',
          content: (
            <>
              <p>
                本站使用必要技术维持登录或访问状态，包括 Supabase 登录会话、聊天室站主认证 Cookie、
                工作日记访问 Cookie，以及为改善 iframe 或隐私模式兼容性而使用的会话存储。
              </p>
              <p>
                管理口令可能暂存于当前浏览器标签页的 sessionStorage，并在关闭会话或退出后清除。
                这些技术用于登录、鉴权和访问控制，不用于广告投放或跨站行为追踪。
              </p>
            </>
          ),
        },
        {
          title: '服务商与信息共享',
          content: (
            <>
              <p>
                本站使用 Supabase 提供账号验证、数据库、实时消息和对象存储能力，并使用网站托管及基础网络服务运行站点。
                服务商仅在提供相应功能所需的范围内处理数据。
              </p>
              <p>
                我们不会出售、出租个人信息，也不会接入广告平台或第三方访问分析。除取得你的同意、履行法定义务、
                响应有权机关要求或保护本站及他人合法权益外，不会主动向无关第三方披露个人信息。
              </p>
            </>
          ),
        },
        {
          title: '保存期限',
          content: (
            <>
              <p>
                聊天室用户账号、成员状态及相关管理数据会予以保留，以维持账号和聊天室功能。
                聊天消息默认保留至消息被撤回、删除、账号删除、服务停止，或不再具有提供服务和安全管理所必需的用途。
              </p>
              <p>
                撤回消息时，数据库中的正文会被替换为撤回提示。为处理争议、保障安全或履行法定义务所必需的信息，
                可能在必要范围内继续保留。你可以发送邮件申请查询、更正或删除账号及相关数据。
              </p>
            </>
          ),
        },
        {
          title: '信息安全',
          content: (
            <p>
              本站采用访问控制、服务端鉴权、请求限流、事务约束和私有存储等合理措施保护信息。
              但互联网传输和存储不存在绝对安全，请妥善保管账号密码、邮箱验证码及管理口令，不要向他人透露。
            </p>
          ),
        },
        {
          title: '你的权利',
          content: (
            <>
              <p>
                在适用法律允许的范围内，你可以请求查阅、更正或删除与账号相关的个人信息，撤回同意，
                或咨询本站的信息处理方式。请发送邮件至{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-[var(--primary)] underline decoration-[var(--primary)]/30 underline-offset-4"
                >
                  {contactEmail}
                </a>
                ，并说明请求内容。为防止冒名操作，运营者可能要求进行合理身份核验。
              </p>
              <p>
                部分信息可能因安全审计、争议处理或法定义务而在有限期限内继续保存。
              </p>
            </>
          ),
        },
        {
          title: '说明更新',
          content: (
            <p>
              功能、数据处理方式或法律要求发生变化时，本站可能更新本说明，并在页面顶部标注新的更新日期。
              对权益有重大影响的变化会通过适当方式提示。
            </p>
          ),
        },
      ]}
    />
  );
}

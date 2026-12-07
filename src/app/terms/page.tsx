import type { Metadata } from 'next';
import { LegalDocument } from '@/components/legal-document';

export const metadata: Metadata = {
  title: '网站条款',
  description: 'Banana 个人网站使用条款、聊天室规则、用户内容规范与文章转载授权说明。',
  alternates: { canonical: '/terms' },
  robots: { index: true, follow: true },
};

const contactEmail = 'fuzihao888@qq.com';

export default function TermsPage() {
  return (
    <LegalDocument
      highlight="TERMS"
      title="网站条款"
      subtitle="使用本站、注册聊天室账号或参与互动前，请阅读并遵守以下规则"
      updatedAt="2026 年 12 月 7 日"
      intro={
        <p>
          本站由 <strong className="text-foreground">Banana</strong> 个人运营。
          继续访问或使用本站，即表示你理解并同意本条款。若不同意，请停止使用相关功能。
          对条款、授权或投诉有疑问，请联系{' '}
          <a
            href={`mailto:${contactEmail}`}
            className="text-[var(--primary)] underline decoration-[var(--primary)]/30 underline-offset-4"
          >
            {contactEmail}
          </a>
          。
        </p>
      }
      sections={[
        {
          title: '网站性质',
          content: (
            <p>
              本站是 Banana 用于展示个人经历、作品、学习记录和文章的个人网站，并提供有限的内容互动功能。
              站内内容主要用于信息分享和职业展示，不构成专业建议或结果承诺。
            </p>
          ),
        },
        {
          title: '聊天室账号与登录',
          content: (
            <>
              <ul className="list-disc space-y-2 pl-5">
                <li>发言需要注册并完成邮箱验证；未登录访客可以阅读公开聊天信息，但不能参与聊天。</li>
                <li>请提供本人可正常使用且有权使用的邮箱，不应冒充他人、站主或管理人员。</li>
                <li>你应妥善保管密码和登录信息，并对通过自己的账号发生的操作负责。</li>
                <li>发现账号被未经授权使用或存在安全风险时，请及时退出登录并联系运营者。</li>
              </ul>
            </>
          ),
        },
        {
          title: '聊天室使用规则',
          content: (
            <>
              <p>聊天室目前只允许文字聊天。不得发送或试图发送文件、文档、图片、视频、网页链接或其他附件。</p>
              <p>同时禁止发布、传播或实施：</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>违法违规、侵权、欺诈、恶意软件或危害网络安全的内容。</li>
                <li>骚扰、威胁、仇恨、侮辱、歧视、恶意曝光隐私或持续干扰他人的行为。</li>
                <li>垃圾广告、刷屏、批量注册、自动化灌水或操纵聊天秩序的行为。</li>
                <li>绕过登录、禁言、撤回、限流、访问控制或其他安全机制的行为。</li>
                <li>未经授权收集、披露或利用其他用户个人信息的行为。</li>
              </ul>
            </>
          ),
        },
        {
          title: '用户发布的内容',
          content: (
            <>
              <p>
                你对发送到聊天室的合法原创内容保留权利。你同时授予运营者为提供、展示、保存、管理、
                安全保障和故障处理所必需的有限使用权；该使用权不改变内容权属，也不允许运营者将你的内容出售给广告商。
              </p>
              <p>
                你应确保发布内容不侵犯他人的著作权、隐私权、名誉权或其他权益。你对自己的发言和产生的后果负责。
              </p>
            </>
          ),
        },
        {
          title: '站主与管理权限',
          content: (
            <>
              <p>
                站主 Banana 有权维护聊天室秩序和安全，并可对违规内容采取撤回、删除、隐藏或保留证据等措施，
                对账号采取提醒、禁言、移除、限制访问或暂停聊天权限等措施。
              </p>
              <p>
                为调查滥用、保护用户安全、处理投诉或履行法律义务，站主可在必要范围内查看相关管理与互动记录。
                无正当理由时不会公开或向无关第三方披露用户信息。
              </p>
            </>
          ),
        },
        {
          title: '知识产权与转载授权',
          content: (
            <>
              <p>
                除非另有标注，本站原创文章、文字、图片、页面设计、作品展示及其他内容的权利归 Banana 或相应权利人所有。
              </p>
              <p>
                欢迎分享本站原文链接并进行合理引用。未经事先书面授权，不得擅自复制、转载、摘编、镜像、改编、
                批量抓取、用于训练数据集或用于商业用途。
              </p>
              <p>
                如需转载，请通过{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-[var(--primary)] underline decoration-[var(--primary)]/30 underline-offset-4"
                >
                  {contactEmail}
                </a>{' '}
                说明拟使用的内容、发布平台和用途。获得授权后，应按授权范围使用，并注明作者 Banana 和原文链接。
                法律明确允许的引用不因本段而受到不当限制。
              </p>
            </>
          ),
        },
        {
          title: '服务可用性与变更',
          content: (
            <p>
              本站可能因维护、升级、网络故障、第三方服务中断或安全事件而暂停、调整或终止部分功能。
              运营者会合理维护服务，但不保证网站始终不中断、无错误或永久保留任何内容。
            </p>
          ),
        },
        {
          title: '责任范围',
          content: (
            <>
              <p>
                你会自行判断站内信息是否适合你的用途，并自行承担据此作出的决定。
                对因用户违反本条款、侵犯第三方权益或实施违法行为造成的后果，由相关用户依法承担责任。
              </p>
              <p>
                对于超出运营者合理控制范围的网络中断、第三方平台故障或不可抗力，运营者将在法律允许的范围内不承担由此产生的间接损失；
                本条不排除依法不得排除或限制的责任。
              </p>
            </>
          ),
        },
        {
          title: '条款更新与联系',
          content: (
            <p>
              本站可能根据功能、管理或法律要求的变化更新本条款，并在页面顶部标注新的更新日期。
              继续使用本站即表示接受更新后的条款。有关账号、内容、版权授权、投诉或安全的联系邮箱为{' '}
              <a
                href={`mailto:${contactEmail}`}
                className="text-[var(--primary)] underline decoration-[var(--primary)]/30 underline-offset-4"
              >
                {contactEmail}
              </a>
              。
            </p>
          ),
        },
      ]}
    />
  );
}

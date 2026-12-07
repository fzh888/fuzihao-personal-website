import { ImageResponse } from 'next/og';
import { SITE_NAME } from '@/lib/site';

export const alt = 'Banana | 工业机器人工程师与视觉内容创作者';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: 'linear-gradient(135deg, #020408 0%, #07111a 60%, #05231b 100%)',
          color: '#e2e8f0',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ color: '#00ff88', fontSize: 28, letterSpacing: 8 }}>INFINITE PROGRESS</div>
        <div style={{ fontSize: 112, fontWeight: 800, marginTop: 22 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 34, color: '#94a3b8', marginTop: 24 }}>
          工业机器人工程师 · 视觉内容创作者
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 48 }}>
          {['FANUC', 'ABB', 'PLC', 'VIDEO'].map((item) => (
            <div
              key={item}
              style={{
                border: '1px solid rgba(0,255,136,.4)',
                borderRadius: 8,
                color: '#00ff88',
                fontSize: 22,
                padding: '10px 18px',
              }}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}

import type { Metadata } from 'next';
import './globals.css';

const siteUrl = 'https://shichuang-ai-video-assistant.y1255y.chatgpt.site';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: '视创 AI · 电商短视频助手',
  description: '免费生成电商短视频创意、15秒脚本、分镜与即梦提示词。',
  alternates: { canonical: '/' },
  openGraph: {
    title: '视创 AI · 电商短视频助手',
    description: '免费生成创意、分镜与即梦提示词',
    url: siteUrl,
    siteName: '视创 AI',
    locale: 'zh_CN',
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: '视创 AI · 电商短视频助手' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '视创 AI · 电商短视频助手',
    description: '免费生成创意、分镜与即梦提示词',
    images: ['/og.png'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

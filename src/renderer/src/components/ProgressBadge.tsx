import { clampProgress } from '../lib/utils';

interface Props {
  status: string;
  progress?: number;
}

export function ProgressBadge({ status, progress }: Props) {
  const pct = clampProgress(progress);
  const color = status === 'succeeded' ? '#16a34a' : status === 'failed' ? '#dc2626' : '#2563eb';
  const statusLabel: Record<string, string> = {
    idle: '未开始',
    queued: '排队中',
    running: '进行中',
    succeeded: '成功',
    failed: '失败',
    canceled: '已取消'
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ color, fontWeight: 600 }}>{statusLabel[status] || status}</span>
      <div style={{ flex: 1, minWidth: 80, background: '#e5e7eb', height: 8, borderRadius: 4 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 4 }} />
      </div>
      <span style={{ fontSize: 12 }}>{pct}%</span>
    </div>
  );
}

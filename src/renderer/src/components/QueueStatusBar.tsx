import { useEffect } from 'react';
import { useJobsStore } from '../store/jobsStore';

export function QueueStatusBar() {
  const queueStatus = useJobsStore(s => s.queueStatus);
  const refresh = useJobsStore(s => s.refreshQueueStatus);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => refresh(), 3000);
    return () => clearInterval(timer);
  }, [refresh]);

  const total = queueStatus.running + queueStatus.pending;
  const progressPercent = total === 0 ? 0 : Math.min(100, Math.round((queueStatus.running / total) * 100));

  return (
    <div style={{ padding: 8, border: '1px solid #e5e7eb', borderRadius: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
      <span style={{ fontWeight: 600 }}>队列状态</span>
      <span style={{ fontSize: 12, color: '#374151' }}>运行中：{queueStatus.running}</span>
      <span style={{ fontSize: 12, color: '#374151' }}>等待中：{queueStatus.pending}</span>
      <div style={{ flex: 1, background: '#f3f4f6', height: 8, borderRadius: 999, overflow: 'hidden' }}>
        <div
          style={{
            width: `${progressPercent}%`,
            height: '100%',
            background: '#60a5fa',
            transition: 'width 0.3s ease'
          }}
        />
      </div>
      <button onClick={refresh} style={{ padding: '4px 8px' }}>刷新</button>
    </div>
  );
}

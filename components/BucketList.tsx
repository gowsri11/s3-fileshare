'use client';

import { S3Bucket } from '@/lib/s3';

interface BucketListProps {
  buckets: S3Bucket[];
  onSelectBucket: (bucket: string) => void;
  loading: boolean;
}

export default function BucketList({ buckets, onSelectBucket, loading }: BucketListProps) {
  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <span>Loading buckets...</span>
      </div>
    );
  }

  if (buckets.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">📦</div>
        <p>No buckets available</p>
      </div>
    );
  }

  return (
    <div className="bucket-grid">
      {buckets.map((bucket) => (
        <div
          key={bucket.name}
          className="bucket-card"
          onClick={() => onSelectBucket(bucket.name)}
        >
          <div className="bucket-icon">🪣</div>
          <div className="bucket-name">{bucket.name}</div>
          <div className="bucket-date">
            Created: {new Date(bucket.creationDate).toLocaleDateString()}
          </div>
        </div>
      ))}
    </div>
  );
}

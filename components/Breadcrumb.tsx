'use client';

interface BreadcrumbProps {
  bucket: string | null;
  path: string;
  onNavigate: (bucket: string | null, path: string) => void;
}

export default function Breadcrumb({ bucket, path, onNavigate }: BreadcrumbProps) {
  const parts = path ? path.split('/').filter(Boolean) : [];

  return (
    <div className="breadcrumb">
      <span className="breadcrumb-item" onClick={() => onNavigate(null, '')}>
        Buckets
      </span>

      {bucket && (
        <>
          <span className="breadcrumb-separator">/</span>
          {parts.length === 0 ? (
            <span className="breadcrumb-current">{bucket}</span>
          ) : (
            <span className="breadcrumb-item" onClick={() => onNavigate(bucket, '')}>
              {bucket}
            </span>
          )}
        </>
      )}

      {parts.map((part, index) => (
        <span key={index}>
          <span className="breadcrumb-separator">/</span>
          {index === parts.length - 1 ? (
            <span className="breadcrumb-current">{part}</span>
          ) : (
            <span
              className="breadcrumb-item"
              onClick={() => onNavigate(bucket!, parts.slice(0, index + 1).join('/') + '/')}
            >
              {part}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

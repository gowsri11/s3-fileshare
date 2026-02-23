'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import Breadcrumb from '@/components/Breadcrumb';
import BucketList from '@/components/BucketList';
import FileExplorer from '@/components/FileExplorer';
import { UserPublic } from '@/lib/db';
import { S3Bucket, S3Object } from '@/lib/s3';

interface ExplorerClientProps {
  user: UserPublic;
}

export default function ExplorerClient({ user }: ExplorerClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Initialize state from URL params
  const [buckets, setBuckets] = useState<S3Bucket[]>([]);
  const [currentBucket, setCurrentBucket] = useState<string | null>(
    searchParams.get('bucket')
  );
  const [currentPath, setCurrentPath] = useState(
    searchParams.get('path') || ''
  );
  const [objects, setObjects] = useState<S3Object[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [csrfToken, setCsrfToken] = useState<string>('');

  // Fetch CSRF token
  const fetchCsrfToken = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/csrf');
      if (res.ok) {
        const data = await res.json();
        setCsrfToken(data.token);
      }
    } catch (err) {
      console.error('Failed to fetch CSRF token:', err);
    }
  }, []);

  // Update URL when navigation changes
  const updateUrl = useCallback((bucket: string | null, path: string) => {
    const params = new URLSearchParams();
    if (bucket) {
      params.set('bucket', bucket);
      if (path) {
        params.set('path', path);
      }
    }
    const newUrl = params.toString() ? `/?${params.toString()}` : '/';
    router.replace(newUrl, { scroll: false });
  }, [router]);

  const loadBuckets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/s3/buckets');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBuckets(data.buckets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load buckets');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadObjects = useCallback(async (search?: string) => {
    if (!currentBucket) return;
    setLoading(true);
    setError('');
    try {
      let url = `/api/s3/buckets/${currentBucket}/objects?prefix=${encodeURIComponent(currentPath)}`;
      if (search) {
        url += `&search=${encodeURIComponent(search)}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setObjects(data.objects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load objects');
    } finally {
      setLoading(false);
    }
  }, [currentBucket, currentPath]);

  useEffect(() => {
    fetchCsrfToken();
    loadBuckets();
  }, [loadBuckets, fetchCsrfToken]);

  useEffect(() => {
    if (currentBucket) {
      loadObjects(searchTerm);
    }
  }, [currentBucket, currentPath, loadObjects]);

  const handleSelectBucket = (bucketName: string) => {
    setCurrentBucket(bucketName);
    setCurrentPath('');
    setObjects([]);
    setSearchTerm('');
    updateUrl(bucketName, '');
  };

  const handleNavigate = (bucket: string | null, path: string) => {
    if (bucket === null) {
      setCurrentBucket(null);
      setCurrentPath('');
      setObjects([]);
      setSearchTerm('');
      updateUrl(null, '');
    } else {
      setCurrentBucket(bucket);
      setCurrentPath(path);
      setSearchTerm('');
      updateUrl(bucket, path);
    }
  };

  const handleRefresh = () => {
    if (currentBucket) {
      loadObjects(searchTerm);
    } else {
      loadBuckets();
    }
  };

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    if (currentBucket) {
      loadObjects(term);
    }
  };

  const handleDownload = async (bucket: string, key: string) => {
    try {
      const res = await fetch('/api/s3/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bucket, key, csrf_token: csrfToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Open in new tab
      window.open(data.url, '_blank');
      fetchCsrfToken(); // Refresh CSRF token after use
    } catch (err) {
      alert('Failed to download: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  return (
    <div>
      <Header user={user} />
      <main className="main-content">
        <Breadcrumb
          bucket={currentBucket}
          path={currentPath}
          onNavigate={handleNavigate}
        />

        {error && <div className="error-message">{error}</div>}

        {currentBucket ? (
          <FileExplorer
            objects={objects}
            bucket={currentBucket}
            onNavigate={handleNavigate}
            onDownload={handleDownload}
            onRefresh={handleRefresh}
            onSearch={handleSearch}
            loading={loading}
            searchTerm={searchTerm}
          />
        ) : (
          <BucketList
            buckets={buckets}
            onSelectBucket={handleSelectBucket}
            loading={loading}
          />
        )}
      </main>
    </div>
  );
}

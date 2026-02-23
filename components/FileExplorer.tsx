'use client';

import { useState } from 'react';
import { S3Object } from '@/lib/s3';

function formatBytes(bytes?: number): string {
  if (bytes === undefined || bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(dateString?: string): string {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleString();
}

interface FileExplorerProps {
  objects: S3Object[];
  bucket: string;
  onNavigate: (bucket: string, path: string) => void;
  onDownload: (bucket: string, key: string, name: string) => void;
  onRefresh: () => void;
  onSearch: (term: string) => void;
  loading: boolean;
  searchTerm: string;
}

export default function FileExplorer({
  objects,
  bucket,
  onNavigate,
  onDownload,
  onRefresh,
  onSearch,
  loading,
  searchTerm,
}: FileExplorerProps) {
  const [localSearch, setLocalSearch] = useState(searchTerm);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(localSearch);
  };

  const handleClearSearch = () => {
    setLocalSearch('');
    onSearch('');
  };

  return (
    <div className="explorer">
      <div className="explorer-toolbar">
        <form onSubmit={handleSearchSubmit} className="search-form">
          <input
            type="text"
            placeholder="Search files..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="search-input"
          />
          <button type="submit" className="btn btn-primary search-btn">
            Search
          </button>
          {searchTerm && (
            <button type="button" className="btn btn-secondary" onClick={handleClearSearch}>
              Clear
            </button>
          )}
        </form>
        <button className="btn btn-secondary refresh-btn" onClick={onRefresh} disabled={loading}>
          {loading ? '...' : '↻'} Refresh
        </button>
      </div>

      {searchTerm && (
        <div className="search-info">
          Showing results for: <strong>{searchTerm}</strong>
        </div>
      )}

      {loading ? (
        <div className="loading">
          <div className="spinner"></div>
          <span>Loading...</span>
        </div>
      ) : objects.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">{searchTerm ? '🔍' : '📂'}</div>
          <p>{searchTerm ? 'No files found matching your search' : 'This folder is empty'}</p>
        </div>
      ) : (
        <table className="explorer-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Size</th>
              <th>Last Modified</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {objects.map((item) => (
              <tr
                key={item.key}
                className="file-row"
                onClick={() => item.isFolder && onNavigate(bucket, item.key)}
              >
                <td>
                  <div className="file-name">
                    <span className="file-icon">{item.isFolder ? '📁' : '📄'}</span>
                    <span>{item.name}</span>
                  </div>
                </td>
                <td className="file-size">
                  {item.isFolder ? '-' : formatBytes(item.size)}
                </td>
                <td className="file-date">
                  {item.isFolder ? '-' : formatDate(item.lastModified)}
                </td>
                <td>
                  {!item.isFolder && (
                    <button
                      className="btn btn-primary download-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDownload(bucket, item.key, item.name);
                      }}
                    >
                      Download
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

import { S3Client, ListBucketsCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getConfiguredBuckets } from './db';

// Only set explicit credentials if provided, otherwise use default credential chain
// (supports IAM instance roles, ECS task roles, etc.)
const s3ClientConfig: ConstructorParameters<typeof S3Client>[0] = {
  region: process.env.AWS_REGION || 'us-east-1',
};

if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
  s3ClientConfig.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  };
}

const s3Client = new S3Client(s3ClientConfig);

function isBucketAllowed(
  bucketName: string, 
  globalAllowed: string[], 
  userAllowedBuckets: string[] | null
): boolean {
  // Check global restriction first (empty means all allowed)
  if (globalAllowed.length > 0 && !globalAllowed.includes(bucketName)) {
    return false;
  }

  // If user has specific buckets, check those
  if (userAllowedBuckets !== null && userAllowedBuckets.length > 0) {
    return userAllowedBuckets.includes(bucketName);
  }

  return true;
}

export interface S3Bucket {
  name: string;
  creationDate: string;
}

export interface S3Object {
  key: string;
  name: string;
  isFolder: boolean;
  size?: number;
  lastModified?: string;
}

export async function listBuckets(userAllowedBuckets: string[] | null): Promise<S3Bucket[]> {
  // Fetch config once, not per bucket
  const globalAllowed = await getConfiguredBuckets();
  
  const command = new ListBucketsCommand({});
  const response = await s3Client.send(command);

  const buckets: S3Bucket[] = [];
  for (const bucket of response.Buckets || []) {
    if (bucket.Name && isBucketAllowed(bucket.Name, globalAllowed, userAllowedBuckets)) {
      buckets.push({
        name: bucket.Name,
        creationDate: bucket.CreationDate?.toISOString() || '',
      });
    }
  }

  return buckets;
}

export async function listObjects(
  bucket: string,
  prefix: string = '',
  userAllowedBuckets: string[] | null
): Promise<S3Object[]> {
  const globalAllowed = await getConfiguredBuckets();
  
  if (!isBucketAllowed(bucket, globalAllowed, userAllowedBuckets)) {
    throw new Error(`Access to bucket '${bucket}' is not allowed`);
  }

  const command = new ListObjectsV2Command({
    Bucket: bucket,
    Prefix: prefix,
    Delimiter: '/',
  });

  const response = await s3Client.send(command);
  const objects: S3Object[] = [];
  const foldersSeen = new Set<string>();

  // Add folders (common prefixes)
  for (const cp of response.CommonPrefixes || []) {
    if (cp.Prefix && !foldersSeen.has(cp.Prefix)) {
      foldersSeen.add(cp.Prefix);
      const name = cp.Prefix.replace(/\/$/, '').split('/').pop() || '';
      objects.push({
        key: cp.Prefix,
        name,
        isFolder: true,
      });
    }
  }

  // Add files
  for (const obj of response.Contents || []) {
    if (!obj.Key || obj.Key === prefix) continue;
    const name = obj.Key.split('/').pop() || '';
    if (name) {
      objects.push({
        key: obj.Key,
        name,
        isFolder: false,
        size: obj.Size,
        lastModified: obj.LastModified?.toISOString(),
      });
    }
  }

  // Sort: folders first, then by name
  objects.sort((a, b) => {
    if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  });

  return objects;
}

export async function searchObjects(
  bucket: string,
  prefix: string = '',
  searchTerm: string,
  userAllowedBuckets: string[] | null
): Promise<S3Object[]> {
  const globalAllowed = await getConfiguredBuckets();
  
  if (!isBucketAllowed(bucket, globalAllowed, userAllowedBuckets)) {
    throw new Error(`Access to bucket '${bucket}' is not allowed`);
  }

  const allObjects: S3Object[] = [];
  let continuationToken: string | undefined;
  const searchLower = searchTerm.toLowerCase();

  do {
    const command = new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      ContinuationToken: continuationToken,
      MaxKeys: 1000,
    });

    const response = await s3Client.send(command);

    for (const obj of response.Contents || []) {
      if (!obj.Key) continue;
      const name = obj.Key.split('/').pop() || '';
      if (name && name.toLowerCase().includes(searchLower)) {
        allObjects.push({
          key: obj.Key,
          name,
          isFolder: false,
          size: obj.Size,
          lastModified: obj.LastModified?.toISOString(),
        });
      }
    }

    continuationToken = response.NextContinuationToken;

    // Limit search results
    if (allObjects.length >= 100) break;
  } while (continuationToken);

  return allObjects.slice(0, 100);
}

export async function getPresignedUrl(
  bucket: string,
  key: string,
  userAllowedBuckets: string[] | null,
  expiresIn: number = 300
): Promise<string> {
  const globalAllowed = await getConfiguredBuckets();
  
  if (!isBucketAllowed(bucket, globalAllowed, userAllowedBuckets)) {
    throw new Error(`Access to bucket '${bucket}' is not allowed`);
  }

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn });
}

// Get all buckets from AWS (for admin configuration)
export async function getAllAwsBuckets(): Promise<string[]> {
  const command = new ListBucketsCommand({});
  const response = await s3Client.send(command);

  const buckets: string[] = [];
  for (const bucket of response.Buckets || []) {
    if (bucket.Name) {
      buckets.push(bucket.Name);
    }
  }

  return buckets.sort();
}

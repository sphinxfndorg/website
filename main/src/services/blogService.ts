import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BLOG_ARTICLES, BlogArticle, BlogCategory } from '../data/blog';

export type PostStatus = 'draft' | 'published';

export const BLOG_CATEGORIES: BlogCategory[] = [
  'Protocol Updates',
  'Engineering',
  'Research',
  'Cryptography',
  'Ecosystem',
  'Foundation Announcements',
];

/**
 * Schema constants synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const BLOG_SCHEMA_LIMITS = {
  slugMin: 3,
  slugMax: 100,
  slugPattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  titleMin: 4,
  titleMax: 160,
  publishedLabelMin: 2,
  publishedLabelMax: 48,
  readingTimeMin: 3,
  readingTimeMax: 24,
  authorMin: 2,
  authorMax: 80,
  summaryMin: 10,
  summaryMax: 500,
  contentMin: 20,
  contentMax: 40000,
  adminLabelMin: 2,
  adminLabelMax: 80,
  emailMin: 5,
  emailMax: 160,
  emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
} as const;

export interface FirestoreBlogPost {
  slug: string;
  title: string;
  category: BlogCategory;
  publishedLabel: string;
  readingTime: string;
  author: string;
  authorUid: string;
  summary: string;
  content: string;
  status: PostStatus;
  createdAtMs: number;
  updatedAtMs: number;
  source: 'firestore';
}

export interface UnifiedBlogPost {
  slug: string;
  title: string;
  category: BlogCategory;
  publishedLabel: string;
  readingTime: string;
  author: string;
  summary: string;
  content: string;
  status: PostStatus;
  updatedAtMs: number;
  source: 'firestore' | 'baseline';
}

export interface AdminUserRecord {
  uid: string;
  label: string;
  email: string;
  addedByUid: string;
  createdAtMs: number;
}

export interface BlogPostDraftInput {
  slug: string;
  title: string;
  category: BlogCategory;
  publishedLabel: string;
  readingTime: string;
  author: string;
  summary: string;
  content: string;
  status: PostStatus;
}

export type MarkdownBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; code: string };

export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, BLOG_SCHEMA_LIMITS.slugMax);
}

export function estimateReadingTime(content: string): string {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
}

export function convertStaticArticleToMarkdown(article: BlogArticle): string {
  return article.sections
    .map((sec) => {
      const parts: string[] = [`## ${sec.heading}`, ...sec.paragraphs];
      if (sec.codeBlock) {
        parts.push('```\n' + sec.codeBlock + '\n```');
      }
      return parts.join('\n\n');
    })
    .join('\n\n');
}

export function parseArticleMarkdown(raw: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', code: codeLines.join('\n') });
      continue;
    }

    if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
      blocks.push({
        type: 'heading',
        text: trimmed.replace(/^#{2,3}\s+/, ''),
      });
      i += 1;
      continue;
    }

    const paraLines: string[] = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('## ') &&
      !lines[i].trim().startsWith('### ')
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

export function getBaselineBlogPosts(): UnifiedBlogPost[] {
  return BLOG_ARTICLES.map((article, idx) => ({
    slug: article.slug,
    title: article.title,
    category: article.category,
    publishedLabel: article.publishedLabel,
    readingTime: article.readingTime,
    author: article.author,
    summary: article.summary,
    content: convertStaticArticleToMarkdown(article),
    status: 'published',
    updatedAtMs: 1700000000000 - idx * 1000,
    source: 'baseline',
  }));
}

function toTimestampMs(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  return Date.now();
}

function mapDocToPost(data: Record<string, unknown>, id: string): FirestoreBlogPost {
  return {
    slug: typeof data.slug === 'string' ? data.slug : id,
    title: typeof data.title === 'string' ? data.title : '',
    category: (BLOG_CATEGORIES.includes(data.category as BlogCategory)
      ? data.category
      : 'Protocol Updates') as BlogCategory,
    publishedLabel:
      typeof data.publishedLabel === 'string' ? data.publishedLabel : 'Technical Briefing',
    readingTime: typeof data.readingTime === 'string' ? data.readingTime : '4 min read',
    author: typeof data.author === 'string' ? data.author : 'Sphinx Foundation',
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
    summary: typeof data.summary === 'string' ? data.summary : '',
    content: typeof data.content === 'string' ? data.content : '',
    status: data.status === 'published' ? 'published' : 'draft',
    createdAtMs: toTimestampMs(data.createdAt),
    updatedAtMs: toTimestampMs(data.updatedAt),
    source: 'firestore',
  };
}

export function validateBlogPostInput(input: BlogPostDraftInput): string | null {
  const slug = input.slug.trim();
  const title = input.title.trim();
  const publishedLabel = input.publishedLabel.trim();
  const readingTime = input.readingTime.trim();
  const author = input.author.trim();
  const summary = input.summary.trim();
  const content = input.content.trim();

  if (
    slug.length < BLOG_SCHEMA_LIMITS.slugMin ||
    slug.length > BLOG_SCHEMA_LIMITS.slugMax ||
    !BLOG_SCHEMA_LIMITS.slugPattern.test(slug)
  ) {
    return 'Slug must be 3–100 lowercase characters using only letters, numbers, and hyphens.';
  }
  if (title.length < BLOG_SCHEMA_LIMITS.titleMin || title.length > BLOG_SCHEMA_LIMITS.titleMax) {
    return `Title must be between ${BLOG_SCHEMA_LIMITS.titleMin} and ${BLOG_SCHEMA_LIMITS.titleMax} characters.`;
  }
  if (!BLOG_CATEGORIES.includes(input.category)) {
    return 'Select a valid protocol category.';
  }
  if (
    publishedLabel.length < BLOG_SCHEMA_LIMITS.publishedLabelMin ||
    publishedLabel.length > BLOG_SCHEMA_LIMITS.publishedLabelMax
  ) {
    return `Classification label must be ${BLOG_SCHEMA_LIMITS.publishedLabelMin}–${BLOG_SCHEMA_LIMITS.publishedLabelMax} characters.`;
  }
  if (
    readingTime.length < BLOG_SCHEMA_LIMITS.readingTimeMin ||
    readingTime.length > BLOG_SCHEMA_LIMITS.readingTimeMax
  ) {
    return `Reading time must be ${BLOG_SCHEMA_LIMITS.readingTimeMin}–${BLOG_SCHEMA_LIMITS.readingTimeMax} characters.`;
  }
  if (author.length < BLOG_SCHEMA_LIMITS.authorMin || author.length > BLOG_SCHEMA_LIMITS.authorMax) {
    return `Author name must be ${BLOG_SCHEMA_LIMITS.authorMin}–${BLOG_SCHEMA_LIMITS.authorMax} characters.`;
  }
  if (
    summary.length < BLOG_SCHEMA_LIMITS.summaryMin ||
    summary.length > BLOG_SCHEMA_LIMITS.summaryMax
  ) {
    return `Summary must be ${BLOG_SCHEMA_LIMITS.summaryMin}–${BLOG_SCHEMA_LIMITS.summaryMax} characters.`;
  }
  if (
    content.length < BLOG_SCHEMA_LIMITS.contentMin ||
    content.length > BLOG_SCHEMA_LIMITS.contentMax
  ) {
    return `Article body must be ${BLOG_SCHEMA_LIMITS.contentMin}–${BLOG_SCHEMA_LIMITS.contentMax} characters.`;
  }
  return null;
}

export async function fetchPublishedPosts(maxResults = 50): Promise<UnifiedBlogPost[]> {
  const path = 'posts';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(maxResults)
    );
    const snapshot = await getDocs(q);
    const firestorePosts = snapshot.docs
      .map((d) => mapDocToPost(d.data(), d.id))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);

    const bySlug = new Map<string, UnifiedBlogPost>();
    for (const post of firestorePosts) {
      bySlug.set(post.slug, post);
    }
    for (const baseline of getBaselineBlogPosts()) {
      if (!bySlug.has(baseline.slug)) {
        bySlug.set(baseline.slug, baseline);
      }
    }
    return Array.from(bySlug.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPostBySlug(slug: string): Promise<UnifiedBlogPost | null> {
  const cleanedSlug = slug.trim();
  if (!BLOG_SCHEMA_LIMITS.slugPattern.test(cleanedSlug)) {
    return null;
  }

  const path = `posts/${cleanedSlug}`;
  try {
    const snap = await getDoc(doc(db, 'posts', cleanedSlug));
    if (snap.exists()) {
      const mapped = mapDocToPost(snap.data(), snap.id);
      if (mapped.status === 'published') {
        return mapped;
      }
    }
  } catch {
    // Draft or unauthorized lookup falls back cleanly to baseline check below
  }

  return getBaselineBlogPosts().find((item) => item.slug === cleanedSlug) ?? null;
}

export async function fetchAllAdminPosts(maxResults = 100): Promise<FirestoreBlogPost[]> {
  const path = 'posts';
  try {
    const q = query(
      collection(db, path),
      orderBy('updatedAt', 'desc'),
      limit(maxResults)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => mapDocToPost(d.data(), d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveBlogPost(
  input: BlogPostDraftInput,
  mode: 'create' | 'update',
  authorUid: string
): Promise<void> {
  const validationError = validateBlogPostInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const slug = input.slug.trim();
  const path = `posts/${slug}`;
  const docRef = doc(db, 'posts', slug);

  const sanitizedBase = {
    title: input.title.trim().slice(0, BLOG_SCHEMA_LIMITS.titleMax),
    category: input.category,
    publishedLabel: input.publishedLabel.trim().slice(0, BLOG_SCHEMA_LIMITS.publishedLabelMax),
    readingTime: input.readingTime.trim().slice(0, BLOG_SCHEMA_LIMITS.readingTimeMax),
    author: input.author.trim().slice(0, BLOG_SCHEMA_LIMITS.authorMax),
    summary: input.summary.trim().slice(0, BLOG_SCHEMA_LIMITS.summaryMax),
    content: input.content.trim().slice(0, BLOG_SCHEMA_LIMITS.contentMax),
    status: input.status,
  };

  if (mode === 'create') {
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        throw new Error(`An article with slug "${slug}" already exists.`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('already exists')) {
        throw err;
      }
    }

    try {
      await setDoc(docRef, {
        slug,
        ...sanitizedBase,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    return;
  }

  try {
    await updateDoc(docRef, {
      ...sanitizedBase,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBlogPost(slug: string): Promise<void> {
  const cleanedSlug = slug.trim();
  const path = `posts/${cleanedSlug}`;
  try {
    await deleteDoc(doc(db, 'posts', cleanedSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedBaselineBriefings(authorUid: string): Promise<number> {
  const baseline = getBaselineBlogPosts();
  let createdCount = 0;

  for (const post of baseline) {
    const path = `posts/${post.slug}`;
    const ref = doc(db, 'posts', post.slug);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          slug: post.slug,
          title: post.title,
          category: post.category,
          publishedLabel: post.publishedLabel,
          readingTime: post.readingTime,
          author: post.author,
          authorUid,
          summary: post.summary,
          content: post.content,
          status: 'published',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdCount += 1;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
  return createdCount;
}

export async function fetchDelegatedAdmins(): Promise<AdminUserRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: typeof data.uid === 'string' ? data.uid : d.id,
        label: typeof data.label === 'string' ? data.label : 'Editor',
        email: typeof data.email === 'string' ? data.email : '',
        addedByUid: typeof data.addedByUid === 'string' ? data.addedByUid : '',
        createdAtMs: toTimestampMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addDelegatedAdmin(params: {
  uid: string;
  label: string;
  email: string;
  addedByUid: string;
}): Promise<void> {
  const uid = params.uid.trim();
  const label = params.label.trim();
  const email = params.email.trim().toLowerCase();

  if (!BLOG_SCHEMA_LIMITS.idPattern.test(uid) || uid.length > 128) {
    throw new Error('Firebase UID must be 1–128 alphanumeric, underscore, or hyphen characters.');
  }
  if (
    label.length < BLOG_SCHEMA_LIMITS.adminLabelMin ||
    label.length > BLOG_SCHEMA_LIMITS.adminLabelMax
  ) {
    throw new Error('Display label must be 2–80 characters.');
  }
  if (
    email.length < BLOG_SCHEMA_LIMITS.emailMin ||
    email.length > BLOG_SCHEMA_LIMITS.emailMax ||
    !BLOG_SCHEMA_LIMITS.emailPattern.test(email)
  ) {
    throw new Error('Provide a valid email address.');
  }

  const path = `admins/${uid}`;
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      label,
      email,
      addedByUid: params.addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeDelegatedAdmin(uid: string): Promise<void> {
  const cleanedUid = uid.trim();
  const path = `admins/${cleanedUid}`;
  try {
    await deleteDoc(doc(db, 'admins', cleanedUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

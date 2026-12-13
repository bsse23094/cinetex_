export interface Bookmark {
  key: string;
  mediaType: 'tv' | 'movie';
  title: string;
  movieId: string;
  season?: number;
  episode?: number;
  progress: number;
  duration: number;
  timestamp: number;
  art?: string;
}

export function readBookmark(key: string): Bookmark | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if (
      !data ||
      !/^cinetex_progress_(movie|tv)_\d+$/.test(key) ||
      key !== 'cinetex_progress_' + data.mediaType + '_' + data.movieId ||
      typeof data.title !== 'string' ||
      !Number.isFinite(data.progress) ||
      data.progress <= 30 ||
      !Number.isFinite(data.duration) ||
      data.duration < 0 ||
      (data.duration && data.progress >= data.duration)
    )
      return null;
    if (
      data.mediaType === 'tv' &&
      (!Number.isInteger(data.season) ||
        data.season < 0 ||
        !Number.isInteger(data.episode) ||
        data.episode < 1)
    )
      return null;
    return { ...data, key };
  } catch {
    return null;
  }
}

export function bookmarks(): Bookmark[] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith('cinetex_progress_'))
      .map(readBookmark)
      .filter((item): item is Bookmark => !!item)
      .sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  }
}

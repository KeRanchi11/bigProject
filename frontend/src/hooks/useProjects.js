import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

const PAGE_SIZE = 12;

// Server-side pagination, filtering, search, and sort.
export function useProjects() {
  const [projects, setProjects] = useState([]);
  const [featuredProjects, setFeaturedProjects] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [category, setCategoryState] = useState('همه');
  const [tag, setTagState] = useState('همه');
  const [sort, setSortState] = useState('new'); // new | popular
  const [q, setQState] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const reqIdRef = useRef(0);
  const limit = PAGE_SIZE;

  const loadFeatured = useCallback(async () => {
    try {
      const j = await api.projects({ featured: 1, limit: 24, sort: 'new' });
      setFeaturedProjects(j.items || j.projects || []);
    } catch { /* fallback handled by callers */ }
  }, []);

  const fetchPage = useCallback(async (targetPage, append) => {
    const id = ++reqIdRef.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError('');
    try {
      const j = await api.projects({
        page: targetPage,
        limit,
        category,
        tag: tag !== 'همه' ? tag : '',
        sort,
        q,
      });
      if (id !== reqIdRef.current) return;
      const list = j.items || j.projects || [];
      const nextTotal = Number(j.total ?? list.length);
      setProjects((prev) => {
        if (!append) return list;
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...list.filter((x) => !seen.has(x.id))];
      });
      setPage(targetPage);
      setTotal(nextTotal);
      setHasMore(typeof j.hasMore === 'boolean' ? j.hasMore : (targetPage * limit) < nextTotal);
    } catch {
      if (id !== reqIdRef.current) return;
      setError('load_failed');
    } finally {
      if (id === reqIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [limit, category, tag, sort, q]);

  useEffect(() => {
    fetchPage(1, false);
  }, [fetchPage]);

  useEffect(() => {
    loadFeatured();
  }, [loadFeatured]);

  const setCategory = useCallback((next) => {
    setCategoryState((prev) => (prev === next ? prev : next));
  }, []);

  const setTag = useCallback((next) => {
    setTagState((prev) => (prev === next ? prev : next));
  }, []);

  const setSort = useCallback((next) => {
    setSortState((prev) => (prev === next ? prev : next));
  }, []);

  const setQ = useCallback((next) => {
    setQState((prev) => (prev === next ? prev : next));
  }, []);

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    fetchPage(page + 1, true);
  }, [loading, loadingMore, hasMore, page, fetchPage]);

  const reload = useCallback(() => {
    fetchPage(1, false);
    loadFeatured();
  }, [fetchPage, loadFeatured]);

  return {
    projects,
    setProjects,
    featuredProjects,
    page,
    setPage,
    total,
    limit,
    hasMore,
    category,
    setCategory,
    tag,
    setTag,
    sort,
    setSort,
    q,
    setQ,
    loading,
    loadingMore,
    loadMore,
    error,
    reload,
  };
}

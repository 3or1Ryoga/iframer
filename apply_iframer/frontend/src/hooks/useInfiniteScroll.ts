'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';

interface UseInfiniteScrollOptions {
  initialCount?: number;
  increment?: number;
  threshold?: number;
  enabled?: boolean;
  rootMargin?: string;
}

interface UseInfiniteScrollReturn<T> {
  displayedItems: T[];
  isLoading: boolean;
  hasMore: boolean;
  loadMore: () => void;
  reset: () => void;
  observerRef: React.RefObject<HTMLDivElement | null>;
  totalCount: number;
  displayedCount: number;
}

export function useInfiniteScroll<T>(
  items: T[],
  options: UseInfiniteScrollOptions = {}
): UseInfiniteScrollReturn<T> {
  const {
    initialCount = 20,
    increment = 10,
    threshold = 0.1,
    enabled = true,
    rootMargin = '50px',
  } = options;

  const [displayedCount, setDisplayedCount] = useState(initialCount);
  const [isLoading, setIsLoading] = useState(false);
  const observerRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Calculate displayed items
  const displayedItems = useMemo(() => {
    return items.slice(0, displayedCount);
  }, [items, displayedCount]);

  // Check if there are more items to load
  const hasMore = useMemo(() => {
    return displayedCount < items.length;
  }, [displayedCount, items.length]);

  // Load more items
  const loadMore = useCallback(() => {
    if (!hasMore || isLoading || !enabled) return;

    setIsLoading(true);

    // Simulate loading delay for better UX
    timeoutRef.current = setTimeout(() => {
      setDisplayedCount(prev => Math.min(prev + increment, items.length));
      setIsLoading(false);
    }, 300);
  }, [hasMore, isLoading, enabled, increment, items.length]);

  // Reset to initial count
  const reset = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setDisplayedCount(initialCount);
    setIsLoading(false);
  }, [initialCount]);

  // Intersection Observer setup
  useEffect(() => {
    if (!enabled || !observerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && hasMore && !isLoading) {
          loadMore();
        }
      },
      {
        root: null,
        rootMargin,
        threshold,
      }
    );

    const currentRef = observerRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
      observer.disconnect();
    };
  }, [enabled, hasMore, isLoading, loadMore, rootMargin, threshold]);

  // Reset when items change (e.g., new search/filter)
  useEffect(() => {
    reset();
  }, [items, reset]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return {
    displayedItems,
    isLoading,
    hasMore,
    loadMore,
    reset,
    observerRef,
    totalCount: items.length,
    displayedCount,
  };
}

// Virtual scrolling hook for better performance with large lists
interface UseVirtualScrollOptions {
  itemHeight: number;
  containerHeight: number;
  overscan?: number;
}

interface UseVirtualScrollReturn {
  virtualItems: Array<{
    index: number;
    start: number;
    end: number;
  }>;
  totalHeight: number;
  scrollElementProps: {
    style: React.CSSProperties;
    onScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  };
  innerElementProps: {
    style: React.CSSProperties;
  };
}

export function useVirtualScroll<T>(
  items: T[],
  options: UseVirtualScrollOptions
): UseVirtualScrollReturn {
  const { itemHeight, containerHeight, overscan = 5 } = options;
  
  const [scrollTop, setScrollTop] = useState(0);

  const totalHeight = items.length * itemHeight;
  
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const endIndex = Math.min(
    items.length - 1,
    Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
  );

  const virtualItems = useMemo(() => {
    const items = [];
    for (let i = startIndex; i <= endIndex; i++) {
      items.push({
        index: i,
        start: i * itemHeight,
        end: (i + 1) * itemHeight,
      });
    }
    return items;
  }, [startIndex, endIndex, itemHeight]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  return {
    virtualItems,
    totalHeight,
    scrollElementProps: {
      style: {
        height: containerHeight,
        overflowY: 'auto' as const,
      },
      onScroll: handleScroll,
    },
    innerElementProps: {
      style: {
        height: totalHeight,
        position: 'relative' as const,
      },
    },
  };
}

// Combined hook for infinite scroll with virtual scrolling
export function useInfiniteVirtualScroll<T>(
  items: T[],
  infiniteOptions: UseInfiniteScrollOptions = {},
  virtualOptions: UseVirtualScrollOptions
) {
  const infiniteScroll = useInfiniteScroll(items, infiniteOptions);
  const virtualScroll = useVirtualScroll(infiniteScroll.displayedItems, virtualOptions);

  return {
    ...infiniteScroll,
    ...virtualScroll,
    // Override displayedItems to use virtual items
    displayedItems: virtualScroll.virtualItems.map(
      virtualItem => infiniteScroll.displayedItems[virtualItem.index]
    ),
    virtualItems: virtualScroll.virtualItems,
  };
}

export default useInfiniteScroll;
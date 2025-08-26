'use client';

import { useEffect, useCallback, useRef, useMemo } from 'react';
import { PostMessageData } from '@/types';

interface UseIframeResizeOptions {
  enabled?: boolean;
  allowedOrigins?: string[];
  maxHeight?: number;
  minHeight?: number;
  debounceMs?: number;
}

const defaultOptions: UseIframeResizeOptions = {
  enabled: true,
  allowedOrigins: ['*'],
  maxHeight: 10000,
  minHeight: 100,
  debounceMs: 100,
};

export const useIframeResize = (options: UseIframeResizeOptions = {}) => {
  const config = useMemo(() => ({ ...defaultOptions, ...options }), [options]);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const lastHeightRef = useRef<number>(0);

  const sendHeight = useCallback(
    (height: number) => {
      if (!config.enabled) return;

      // Debounce height updates
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        // Only send if height has changed significantly
        if (Math.abs(height - lastHeightRef.current) < 5) return;

        const clampedHeight = Math.max(
          config.minHeight || 100,
          Math.min(height, config.maxHeight || 10000)
        );

        const messageData: PostMessageData = {
          type: 'resize',
          payload: {
            height: clampedHeight,
          },
        };

        // Send to all allowed origins
        if (config.allowedOrigins?.includes('*')) {
          window.parent.postMessage(messageData, '*');
        } else {
          config.allowedOrigins?.forEach((origin) => {
            window.parent.postMessage(messageData, origin);
          });
        }

        lastHeightRef.current = clampedHeight;
      }, config.debounceMs);
    },
    [config]
  );

  const calculateHeight = useCallback(() => {
    // Get the full document height
    const body = document.body;
    const html = document.documentElement;

    const height = Math.max(
      body.scrollHeight,
      body.offsetHeight,
      html.clientHeight,
      html.scrollHeight,
      html.offsetHeight
    );

    return height;
  }, []);

  const updateHeight = useCallback(() => {
    if (!config.enabled) return;
    
    const height = calculateHeight();
    sendHeight(height);
  }, [calculateHeight, sendHeight, config.enabled]);

  // Initial height calculation
  useEffect(() => {
    if (!config.enabled) return;

    // Wait for DOM to be ready
    const timer = setTimeout(() => {
      updateHeight();
    }, 100);

    return () => clearTimeout(timer);
  }, [updateHeight, config.enabled]);

  // Listen for DOM changes
  useEffect(() => {
    if (!config.enabled) return;

    const observer = new ResizeObserver(() => {
      updateHeight();
    });

    const mutationObserver = new MutationObserver(() => {
      updateHeight();
    });

    // Observe the document body
    if (document.body) {
      observer.observe(document.body);
      mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
      });
    }

    // Listen for window resize
    const handleResize = () => updateHeight();
    window.addEventListener('resize', handleResize);

    // Listen for load events
    const handleLoad = () => updateHeight();
    window.addEventListener('load', handleLoad);

    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('load', handleLoad);
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [updateHeight, config.enabled]);

  // Send navigation events
  const sendNavigation = useCallback(
    (url: string) => {
      if (!config.enabled) return;

      const messageData: PostMessageData = {
        type: 'navigate',
        payload: { url },
      };

      if (config.allowedOrigins?.includes('*')) {
        window.parent.postMessage(messageData, '*');
      } else {
        config.allowedOrigins?.forEach((origin) => {
          window.parent.postMessage(messageData, origin);
        });
      }
    },
    [config]
  );

  // Send success/error messages
  const sendMessage = useCallback(
    (type: 'success' | 'error', message: string, data?: unknown) => {
      if (!config.enabled) return;

      const messageData: PostMessageData = {
        type,
        payload: { message, data },
      };

      if (config.allowedOrigins?.includes('*')) {
        window.parent.postMessage(messageData, '*');
      } else {
        config.allowedOrigins?.forEach((origin) => {
          window.parent.postMessage(messageData, origin);
        });
      }
    },
    [config]
  );

  return {
    updateHeight,
    sendHeight,
    sendNavigation,
    sendMessage,
    calculateHeight,
  };
};

export default useIframeResize;
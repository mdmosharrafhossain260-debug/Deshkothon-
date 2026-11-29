import { useEffect, useMemo, useRef, useState } from 'react';
import { useFirebase } from '../contexts/FirebaseContext';
import type { AdSlot } from '../types/news';
import { isValidScriptSrc } from '../utils/adNetworks';

interface AdNetworkEmbedProps {
  slot: AdSlot;
  className?: string;
  compact?: boolean;
  scaleToFit?: boolean;
  skipImpressionTrack?: boolean;
  onLoad?: () => void;
}

const trackedNetworkImpressions = new Set<string>();

function normalizeRawAdInput(rawCode: string): string {
  const trimmed = rawCode.trim();
  if (!trimmed) return '';
  if (
    !/</.test(trimmed) &&
    (/^(https?:)?\/\/[^\s]+$/i.test(trimmed))
  ) {
    const src = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
    if (isValidScriptSrc(src)) {
      return `<script src="${src.replace(/"/g, '&quot;')}"></script>`;
    }
  }
  return trimmed;
}

function extractFixedAdDimensions(rawCode: string): { width: number; height: number } | null {
  const widthMatch = rawCode.match(/['"]?width['"]?\s*:\s*(\d{2,4})/i);
  const heightMatch = rawCode.match(/['"]?height['"]?\s*:\s*(\d{2,4})/i);
  if (widthMatch && heightMatch) {
    const w = Number(widthMatch[1]);
    const h = Number(heightMatch[1]);
    if (w >= 120 && w <= 1200 && h >= 40 && h <= 800) {
      return { width: w, height: h };
    }
  }
  return null;
}

function sanitizeAdHtmlToSrcDoc(rawInput: string): string {
  const rawHtml = normalizeRawAdInput(rawInput);
  if (!rawHtml) return '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const styleTags: string[] = [];

  const sanitizeNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === 'meta' || tag === 'base' || tag === 'object' || tag === 'embed' || tag === 'link') {
      return '';
    }

    if (tag === 'style') {
      const cssText = (el.textContent || '').replace(/<\/style/gi, '<\\/style');
      if (cssText.trim()) {
        styleTags.push(`<style>${cssText}</style>`);
      }
      return '';
    }

    if (tag === 'script') {
      const attrs: string[] = [];
      const rawSrc = el.getAttribute('src');
      if (rawSrc) {
        if (!isValidScriptSrc(rawSrc)) return '';
        const normalizedSrc = rawSrc.trim().startsWith('//')
          ? `https:${rawSrc.trim()}`
          : rawSrc.trim();
        attrs.push(`src="${normalizedSrc.replace(/"/g, '&quot;')}"`);
      }
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (name === 'src' || name.startsWith('on')) continue;
        if (
          name === 'async' ||
          name === 'defer' ||
          name === 'type' ||
          name === 'id' ||
          name === 'class' ||
          name === 'charset' ||
          name === 'crossorigin' ||
          name === 'referrerpolicy' ||
          name.startsWith('data-')
        ) {
          const safeVal = attr.value.replace(/"/g, '&quot;');
          attrs.push(safeVal ? `${attr.name}="${safeVal}"` : attr.name);
        }
      }
      const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
      const scriptBody = !rawSrc ? (el.textContent || '').replace(/<\/script/gi, '<\\/script') : '';
      return `<script${attrStr}>${scriptBody}</script>`;
    }

    const cleanAttrs: string[] = [];
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim();
      const valLower = val.toLowerCase();
      if (name.startsWith('on')) continue;
      if (
        (name === 'href' || name === 'src') &&
        (valLower.startsWith('javascript:') || valLower.startsWith('data:text/html'))
      ) {
        continue;
      }
      const normalizedVal =
        (name === 'href' || name === 'src') && val.startsWith('//') ? `https:${val}` : val;
      cleanAttrs.push(`${attr.name}="${normalizedVal.replace(/"/g, '&quot;')}"`);
    }

    const innerHtml = Array.from(el.childNodes).map(sanitizeNode).join('');
    const attrStr = cleanAttrs.length > 0 ? ` ${cleanAttrs.join(' ')}` : '';
    const voidTags = new Set(['img', 'br', 'hr', 'input', 'source', 'area', 'col', 'wbr']);
    if (voidTags.has(tag)) {
      return `<${tag}${attrStr} />`;
    }
    return `<${tag}${attrStr}>${innerHtml}</${tag}>`;
  };

  // Place ALL executable/renderable nodes (including scripts hoisted into doc.head by DOMParser)
  // sequentially inside <body> so document.currentScript.parentNode & document.write work reliably.
  const headExecutableNodes = Array.from(doc.head.childNodes).map(sanitizeNode).join('');
  const bodyNodes = Array.from(doc.body.childNodes).map(sanitizeNode).join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<base target="_blank" />
<style>
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: transparent;
  display: block;
  text-align: center;
}
body > ins, body > div {
  margin-left: auto;
  margin-right: auto;
}
iframe, img {
  max-width: 100%;
  border: 0;
}
</style>
${styleTags.join('\n')}
</head>
<body>
${headExecutableNodes}
${bodyNodes}
</body>
</html>`;
}

export function AdNetworkEmbed({
  slot,
  className = '',
  scaleToFit = false,
  skipImpressionTrack = false,
  onLoad,
}: AdNetworkEmbedProps) {
  const { trackAnalyticsEvent } = useFirebase();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const isHoveredRef = useRef(false);
  const clickRecordedRef = useRef(0);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setContainerWidth(rect.width);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const desktopCode = (slot.desktopCode || '').trim();
  const mobileCode = (slot.mobileCode || '').trim();
  const activeCode = isMobile ? mobileCode || desktopCode : desktopCode || mobileCode;

  useEffect(() => {
    if (skipImpressionTrack || !activeCode) return;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (currentPath === '/admin') return;
    const key = `${slot.id}:${slot.adNetwork}:${currentPath}`;
    if (trackedNetworkImpressions.has(key)) return;
    trackedNetworkImpressions.add(key);
    trackAnalyticsEvent({
      eventType: 'ad_impression',
      path: currentPath,
      slotId: slot.id,
    });
  }, [skipImpressionTrack, slot.id, slot.adNetwork, activeCode, trackAnalyticsEvent]);

  useEffect(() => {
    const recordClick = () => {
      const now = Date.now();
      if (now - clickRecordedRef.current < 1200) return;
      clickRecordedRef.current = now;
      trackAnalyticsEvent({
        eventType: 'ad_click',
        path: typeof window !== 'undefined' ? window.location.pathname : '/',
        slotId: slot.id,
      });
    };

    const onWindowBlur = () => {
      if (isHoveredRef.current) {
        recordClick();
      }
    };

    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
  }, [slot.id, trackAnalyticsEvent]);

  const srcDoc = useMemo(() => {
    if (!activeCode || typeof window === 'undefined') return '';
    return sanitizeAdHtmlToSrcDoc(activeCode);
  }, [activeCode]);

  const fixedDims = useMemo(() => extractFixedAdDimensions(activeCode), [activeCode]);

  if (!activeCode || !srcDoc) return null;

  const needsScale =
    fixedDims !== null &&
    containerWidth > 0 &&
    (scaleToFit
      ? Math.abs(containerWidth - fixedDims.width) > 1
      : containerWidth < fixedDims.width);
  const scaleFactor = needsScale && fixedDims ? containerWidth / fixedDims.width : 1;

  return (
    <div
      ref={wrapperRef}
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
      onPointerDown={() => {
        const now = Date.now();
        if (now - clickRecordedRef.current < 1200) return;
        clickRecordedRef.current = now;
        trackAnalyticsEvent({
          eventType: 'ad_click',
          path: typeof window !== 'undefined' ? window.location.pathname : '/',
          slotId: slot.id,
        });
      }}
      data-ad-slot={slot.id}
      data-ad-network={slot.adNetwork || 'custom'}
      className={`relative w-full h-full overflow-hidden flex items-center justify-center ${className}`}
    >
      {needsScale && fixedDims ? (
        <div
          style={{
            width: `${fixedDims.width * scaleFactor}px`,
            height: `${fixedDims.height * scaleFactor}px`,
          }}
          className="relative overflow-hidden mx-auto"
        >
          <iframe
            title={slot.name || slot.id}
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation allow-forms"
            style={{
              width: `${fixedDims.width}px`,
              height: `${fixedDims.height}px`,
              transform: `scale(${scaleFactor})`,
              transformOrigin: 'top left',
            }}
            className="border-0 block overflow-hidden bg-transparent"
            scrolling="no"
            loading="eager"
            onLoad={onLoad}
          />
        </div>
      ) : (
        <iframe
          title={slot.name || slot.id}
          srcDoc={srcDoc}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation allow-forms"
          className="w-full h-full border-0 block overflow-hidden bg-transparent"
          scrolling="no"
          loading="eager"
          onLoad={onLoad}
        />
      )}
    </div>
  );
}

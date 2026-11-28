import { useEffect, useRef, useState } from 'react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot } from '../types/news';
import { getAdNetworkOption, isValidScriptSrc } from '../utils/adNetworks';

interface AdNetworkEmbedProps {
  slot: AdSlot;
  className?: string;
  compact?: boolean;
}

export function AdNetworkEmbed({ slot, className = '', compact = false }: AdNetworkEmbedProps) {
  const { trackAnalyticsEvent } = useFirebase();
  const { ui } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackedRef = useRef<string | null>(null);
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

  const networkMeta = getAdNetworkOption(slot.adNetwork);
  const desktopCode = (slot.desktopCode || '').trim();
  const mobileCode = (slot.mobileCode || '').trim();
  const activeCode = isMobile ? mobileCode || desktopCode : desktopCode || mobileCode;

  useEffect(() => {
    if (!activeCode || trackedRef.current === `${slot.id}:${slot.adNetwork}`) return;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (currentPath === '/admin') return;
    trackedRef.current = `${slot.id}:${slot.adNetwork}`;
    trackAnalyticsEvent({
      eventType: 'ad_impression',
      path: currentPath,
      slotId: slot.id,
    });
  }, [slot.id, slot.adNetwork, activeCode, trackAnalyticsEvent]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    host.innerHTML = '';
    if (!activeCode) return;

    const parser = new DOMParser();
    const doc = parser.parseFromString(activeCode, 'text/html');
    const nodes = [...Array.from(doc.head.childNodes), ...Array.from(doc.body.childNodes)];

    const sanitizeElement = (el: Element): Node | null => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'script') {
        const script = document.createElement('script');
        const rawSrc = el.getAttribute('src');
        if (rawSrc) {
          if (!isValidScriptSrc(rawSrc)) return null;
          script.src = rawSrc.trim();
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
            name === 'crossorigin' ||
            name === 'referrerpolicy' ||
            name.startsWith('data-')
          ) {
            script.setAttribute(attr.name, attr.value);
          }
        }
        if (!rawSrc && el.textContent) {
          script.text = el.textContent;
        }
        return script;
      }

      if (tag === 'meta' || tag === 'base' || tag === 'object' || tag === 'embed') {
        return null;
      }

      const cloned = document.createElement(tag);
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (name.startsWith('on')) continue;
        if ((name === 'href' || name === 'src') && (val.startsWith('javascript:') || val.startsWith('data:text/html'))) {
          continue;
        }
        cloned.setAttribute(attr.name, attr.value);
      }

      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          cloned.appendChild(document.createTextNode(child.textContent || ''));
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const sanitizedChild = sanitizeElement(child as Element);
          if (sanitizedChild) cloned.appendChild(sanitizedChild);
        }
      }
      return cloned;
    };

    for (const node of nodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.textContent && node.textContent.trim()) {
          host.appendChild(document.createTextNode(node.textContent));
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const sanitized = sanitizeElement(node as Element);
        if (sanitized) host.appendChild(sanitized);
      }
    }

    return () => {
      host.innerHTML = '';
    };
  }, [activeCode, slot.id, slot.adNetwork]);

  if (!activeCode) return null;

  return (
    <div
      onClick={() =>
        trackAnalyticsEvent({
          eventType: 'ad_click',
          path: typeof window !== 'undefined' ? window.location.pathname : '/',
          slotId: slot.id,
        })
      }
      className={`${compact ? 'w-full' : 'my-3 w-full'} bg-stone-50/90 dark:bg-stone-900/70 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between px-2.5 py-0.5 border-b border-stone-200/70 dark:border-stone-800/80 text-[10px] text-stone-400">
        <span>{ui('বিজ্ঞাপন', 'Advertisement')}</span>
        <span className="font-semibold text-stone-500 dark:text-stone-400">{networkMeta.shortLabel}</span>
      </div>
      <div
        ref={containerRef}
        data-ad-slot={slot.id}
        data-ad-network={slot.adNetwork || 'custom'}
        className={`w-full flex items-center justify-center overflow-x-auto ${
          compact ? 'min-h-[60px] p-1' : 'min-h-[82px] p-2'
        }`}
      />
    </div>
  );
}

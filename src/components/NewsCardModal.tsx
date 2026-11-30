import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, Megaphone, Trash2, Upload, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { Article } from '../types/news';
import { formatBnDate } from '../utils/bengali';
import { buildImageProxyUrl, resolveArticleImageUrl } from '../utils/resolveAssetUrl';
import { buildArticleSharePayload } from '../utils/socialShare';

interface NewsCardModalProps {
  article: Article | null;
  onClose: () => void;
}

type CardTemplate = 'square' | 'fb_landscape' | 'insta_portrait' | 'breaking';

export function NewsCardModal({ article, onClose }: NewsCardModalProps) {
  const { lang, ui, t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sponsorFileRef = useRef<HTMLInputElement | null>(null);

  const [template, setTemplate] = useState<CardTemplate>('square');
  const [headline, setHeadline] = useState(article?.title || '');
  const [categoryLabel, setCategoryLabel] = useState(
    article?.categoryName || ui('বাংলাদেশ', 'Bangladesh')
  );
  const [authorLabel, setAuthorLabel] = useState(
    article?.authorName || ui('সংবাদী প্রতিনিধি', 'Sangbadi Correspondent')
  );
  const [ctaText, setCtaText] = useState(ui('বিস্তারিত কমেন্টে', 'Details in Comments'));
  const [overlayOpacity, setOverlayOpacity] = useState(0.7);
  const [fontSize, setFontSize] = useState(46);

  // Bottom Sponsor Ad states
  const [sponsorEnabled, setSponsorEnabled] = useState(false);
  const [sponsorImage, setSponsorImage] = useState('');
  const [sponsorText, setSponsorText] = useState(
    ui('স্পন্সরড বিজ্ঞাপন · সংবাদী ডিজিটাল', 'Sponsored Ad · Sangbadi Digital')
  );
  const [captionCopied, setCaptionCopied] = useState(false);

  useEffect(() => {
    if (article) {
      setHeadline(t(article.title));
      setCategoryLabel(t(article.categoryName));
      setAuthorLabel(
        article.authorName
          ? t(article.authorName)
          : ui('সংবাদী প্রতিনিধি', 'Sangbadi Correspondent')
      );
      setCtaText(ui('বিস্তারিত কমেন্টে', 'Details in Comments'));
      setSponsorText(
        ui('স্পন্সরড বিজ্ঞাপন · সংবাদী ডিজিটাল', 'Sponsored Ad · Sangbadi Digital')
      );
    }
  }, [article, lang, ui, t]);

  const handleSponsorFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSponsorImage(reader.result);
        setSponsorEnabled(true);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  useEffect(() => {
    if (!article || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;

    const dims =
      template === 'fb_landscape'
        ? { width: 1200, height: 630 }
        : template === 'insta_portrait'
        ? { width: 1080, height: 1350 }
        : { width: 1080, height: 1080 };

    canvas.width = dims.width;
    canvas.height = dims.height;

    const hasSponsor = sponsorEnabled && Boolean(sponsorImage.trim() || sponsorText.trim());
    const sponsorH = hasSponsor ? (template === 'fb_landscape' ? 104 : 132) : 0;
    const ctaBarH = template === 'fb_landscape' ? 84 : 100;
    const ctaBarY = dims.height - sponsorH - ctaBarH;

    const drawSponsorStrip = (loadedSponsorImg: HTMLImageElement | null) => {
      if (!hasSponsor) return;
      const sy = dims.height - sponsorH;

      // Dark sponsor container background
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(0, sy, dims.width, sponsorH);

      // Golden top divider accent
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, sy, dims.width, 4);

      if (loadedSponsorImg) {
        // Draw sponsor banner image cleanly inside bottom slot
        const padX = 16;
        const padY = 10;
        const boxW = dims.width - padX * 2;
        const boxH = sponsorH - padY * 2;
        const imgRatio = loadedSponsorImg.width / loadedSponsorImg.height;
        const boxRatio = boxW / boxH;

        let drawW = boxW;
        let drawH = boxH;
        let dx = padX;
        let dy = sy + padY;

        if (imgRatio > boxRatio) {
          drawW = boxW;
          drawH = boxW / imgRatio;
          dy = sy + padY + (boxH - drawH) / 2;
        } else {
          drawH = boxH;
          drawW = boxH * imgRatio;
          dx = padX + (boxW - drawW) / 2;
        }
        ctx.drawImage(loadedSponsorImg, dx, dy, drawW, drawH);

        // Subtle "স্পন্সরড" badge on top-right
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(dims.width - 126, sy + 10, 110, 24);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 14px "Anek Bangla", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ui('স্পন্সরড অ্যাড', 'Sponsored Ad'), dims.width - 71, sy + 27);
        ctx.textAlign = 'left';
      } else {
        // Stylish text-only sponsor banner when no image uploaded
        const sGrad = ctx.createLinearGradient(0, sy, dims.width, sy + sponsorH);
        sGrad.addColorStop(0, '#1c1917');
        sGrad.addColorStop(0.5, '#292524');
        sGrad.addColorStop(1, '#1c1917');
        ctx.fillStyle = sGrad;
        ctx.fillRect(0, sy + 4, dims.width, sponsorH - 4);

        // Badge
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(48, sy + Math.round((sponsorH - 32) / 2), 118, 32);
        ctx.fillStyle = '#1c1917';
        ctx.font = 'bold 18px "Anek Bangla", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          ui('স্পন্সরড', 'Sponsored'),
          107,
          sy + Math.round((sponsorH - 32) / 2) + 22
        );
        ctx.textAlign = 'left';

        // Sponsor message
        ctx.fillStyle = '#fef3c7';
        ctx.font = `bold ${template === 'fb_landscape' ? 24 : 28}px "Anek Bangla", "Noto Sans Bengali", sans-serif`;
        ctx.fillText(
          sponsorText.trim() || ui('আপনার ব্র্যান্ডের বিজ্ঞাপন দিন', 'Advertise Your Brand Here'),
          184,
          sy + Math.round(sponsorH / 2) + 10
        );
      }
    };

    const drawOverlayAndText = (loadedSponsorImg: HTMLImageElement | null) => {
      if (cancelled) return;

      const grad = ctx.createLinearGradient(0, 0, 0, ctaBarY);
      if (template === 'breaking') {
        grad.addColorStop(0, 'rgba(136, 19, 55, 0.45)');
        grad.addColorStop(0.5, `rgba(15, 17, 21, ${overlayOpacity * 0.85})`);
        grad.addColorStop(1, 'rgba(15, 17, 21, 0.98)');
      } else {
        grad.addColorStop(0, 'rgba(15, 17, 21, 0.35)');
        grad.addColorStop(0.42, `rgba(15, 17, 21, ${overlayOpacity * 0.82})`);
        grad.addColorStop(1, 'rgba(15, 17, 21, 0.98)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, dims.width, dims.height);

      // Brand header emblem
      ctx.fillStyle = '#08338F';
      ctx.beginPath();
      ctx.arc(88, 76, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px "Anek Bangla", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lang !== 'bn' ? 'S' : 'স', 88, 86);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px "Anek Bangla", "Noto Sans Bengali", sans-serif';
      const brandFirst = lang !== 'bn' ? 'Sang' : 'সংবা';
      const brandSecond = lang !== 'bn' ? 'badi' : 'দী';
      ctx.fillText(brandFirst, 128, 86);
      const brandFirstW = ctx.measureText(brandFirst).width;
      ctx.fillStyle = '#E01E26';
      ctx.fillText(brandSecond, 128 + brandFirstW, 86);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '16px "Anek Bangla", "Noto Sans Bengali", sans-serif';
      ctx.fillText(
        ui('সত্যের সাথে মানুষের কথা দেশের কথা', 'Voice of the People and the Nation with Truth'),
        128,
        110
      );

      // Category / Breaking tag
      const dateStr = formatBnDate(article.publishedAt);
      if (template === 'breaking') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(60, 148, 220, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px "Anek Bangla", "Noto Sans Bengali", sans-serif';
        ctx.fillText(ui('ব্রেকিং নিউজ', 'BREAKING NEWS'), 82, 178);
      } else {
        ctx.fillStyle = '#fb7185';
        ctx.font = 'bold 24px "Anek Bangla", "Noto Sans Bengali", sans-serif';
        ctx.fillText(categoryLabel, 60, 174);
        const catW = ctx.measureText(categoryLabel).width;
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '20px "Anek Bangla", "Noto Sans Bengali", sans-serif';
        ctx.fillText(`  ·  ${dateStr}`, 60 + catW, 174);
      }

      // Pre-wrap headline lines to prevent overlap with bottom CTA bar & sponsor banner
      ctx.font = `bold ${fontSize}px "Anek Bangla", "Tiro Bangla", serif`;
      const maxWidth = dims.width - 120;
      const lineHeight = fontSize * 1.36;
      const words = headline.split(' ');
      const lines: string[] = [];
      let currentLine = '';
      for (let i = 0; i < words.length; i++) {
        const testLine = `${currentLine}${words[i]} `;
        if (ctx.measureText(testLine).width > maxWidth && i > 0) {
          lines.push(currentLine.trim());
          currentLine = `${words[i]} `;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }

      const authorGap = authorLabel ? 56 : 16;
      const totalTextBlockH = lines.length * lineHeight + authorGap;
      const preferredStartY = ctaBarY * 0.56;
      const maxAllowedStartY = ctaBarY - totalTextBlockH - 18;
      const startY = Math.max(225, Math.min(preferredStartY, maxAllowedStartY));

      ctx.fillStyle = '#ffffff';
      let y = startY;
      for (const l of lines) {
        ctx.fillText(l, 60, y);
        y += lineHeight;
      }

      if (authorLabel) {
        ctx.fillStyle = '#d6d3d1';
        ctx.font = '500 22px "Anek Bangla", "Noto Sans Bengali", sans-serif';
        ctx.fillText(`${ui('প্রতিবেদক:', 'Reporter:')} ${authorLabel}`, 60, y + 16);
      }

      // Prominent large CTA ribbon
      ctx.fillStyle = '#881337';
      ctx.fillRect(0, ctaBarY, dims.width, ctaBarH);

      // Left bright amber accent stripe
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, ctaBarY, 16, ctaBarH);

      // Large & bold CTA text
      const mainCta =
        ctaText.trim() || ui('বিস্তারিত কমেন্টে', 'Details in Comments');
      const ctaFontSize = template === 'fb_landscape' ? 36 : 42;
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${ctaFontSize}px "Anek Bangla", "Noto Sans Bengali", sans-serif`;
      ctx.fillText(mainCta, 48, ctaBarY + Math.round(ctaBarH / 2) + Math.round(ctaFontSize * 0.34));

      // Subtle domain watermark on right side of CTA bar
      ctx.fillStyle = '#fecdd3';
      ctx.font = '600 20px "Anek Bangla", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('sangbadi.com', dims.width - 48, ctaBarY + Math.round(ctaBarH / 2) + 8);
      ctx.textAlign = 'left';

      // Bottom Sponsor Ad Banner (below "বিস্তারিত কমেন্টে")
      drawSponsorStrip(loadedSponsorImg);
    };

    const loadSponsorAndDraw = () => {
      if (hasSponsor && sponsorImage.trim()) {
        const sImg = new Image();
        if (!sponsorImage.startsWith('data:')) {
          sImg.crossOrigin = 'anonymous';
        }
        sImg.onload = () => drawOverlayAndText(sImg);
        sImg.onerror = () => drawOverlayAndText(null);
        sImg.src = sponsorImage.trim();
      } else {
        drawOverlayAndText(null);
      }
    };

    const img = new Image();
    if (!(article.featuredImage || '').startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (cancelled) return;
      const imgRatio = img.width / img.height;
      const canvasRatio = dims.width / dims.height;
      let drawW = dims.width;
      let drawH = dims.height;
      let dx = 0;
      let dy = 0;
      if (imgRatio > canvasRatio) {
        drawW = dims.height * imgRatio;
        dx = (dims.width - drawW) / 2;
      } else {
        drawH = dims.width / imgRatio;
        dy = (dims.height - drawH) / 2;
      }
      ctx.drawImage(img, dx, dy, drawW, drawH);
      loadSponsorAndDraw();
    };
    const resolvedImgSrc = resolveArticleImageUrl(article.featuredImage);
    const canvasImgSrc = /^https?:\/\//i.test(resolvedImgSrc)
      ? buildImageProxyUrl(resolvedImgSrc)
      : resolvedImgSrc;
    let triedDirectFallback = false;
    img.onerror = () => {
      if (cancelled) return;
      if (!triedDirectFallback && canvasImgSrc !== resolvedImgSrc) {
        triedDirectFallback = true;
        img.src = resolvedImgSrc;
        return;
      }
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, dims.width, dims.height);
      loadSponsorAndDraw();
    };
    img.src = canvasImgSrc;

    return () => {
      cancelled = true;
    };
  }, [
    article,
    template,
    headline,
    categoryLabel,
    authorLabel,
    ctaText,
    overlayOpacity,
    fontSize,
    sponsorEnabled,
    sponsorImage,
    sponsorText,
    lang,
    ui,
  ]);

  if (!article) return null;

  const sharePayload = buildArticleSharePayload(article, undefined, lang);

  const handleCopyCaption = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(sharePayload.cardCaption).catch(() => {});
    }
    setCaptionCopied(true);
    setTimeout(() => setCaptionCopied(false), 2400);
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    try {
      const link = document.createElement('a');
      link.download = `sangbadi-card-${article.slug.slice(0, 24)}.png`;
      link.href = canvasRef.current.toDataURL('image/png');
      link.click();
    } catch {
      // Fallback if external sponsor URL blocked CORS canvas export
      setSponsorImage('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div className="relative w-full max-w-5xl max-h-[92vh] bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-rose-800" />
            <h3 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100">
              {ui('ফটোকার্ড ও নিউজ কার্ড জেনারেটর', 'Photocard & News Card Generator')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 overflow-y-auto">
          <div className="lg:col-span-7 flex items-center justify-center bg-stone-100 dark:bg-stone-950 p-4 rounded-xs border border-stone-200 dark:border-stone-800">
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[64vh] w-auto h-auto rounded shadow-md"
            />
          </div>

          <div className="lg:col-span-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-300 block">
                {ui('কার্ড ফরম্যাট', 'Card Format')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['square', ui('স্কয়ার (১০৮০×১০৮০)', 'Square (1080×1080)')],
                    ['fb_landscape', ui('ফেসবুক (১২০০×৬৩০)', 'Facebook (1200×630)')],
                    ['insta_portrait', ui('পোর্ট্রেট (১০৮০×১৩৫০)', 'Portrait (1080×1350)')],
                    ['breaking', ui('ব্রেকিং নিউজ কার্ড', 'Breaking News Card')],
                  ] as [CardTemplate, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTemplate(key)}
                    className={`px-3 py-2 rounded border text-left font-medium transition-colors cursor-pointer ${
                      template === key
                        ? 'bg-rose-900 text-white border-rose-900'
                        : 'bg-stone-50 dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-stone-700 dark:text-stone-300 block">
                {ui('শিরোনাম', 'Headline')}
              </label>
              <textarea
                rows={3}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  {ui('বিভাগ', 'Category')}
                </label>
                <input
                  type="text"
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  {ui('প্রতিবেদক', 'Reporter')}
                </label>
                <input
                  type="text"
                  value={authorLabel}
                  onChange={(e) => setAuthorLabel(e.target.value)}
                  className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-stone-700 dark:text-stone-300 block">
                {ui('নিচের বোল্ড লেখা', 'Bottom CTA Text')}
              </label>
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder={ui('বিস্তারিত কমেন্টে', 'Details in Comments')}
                className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-bold text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  {ui('ফন্ট সাইজ', 'Font Size')} ({fontSize}px)
                </label>
                <input
                  type="range"
                  min={32}
                  max={64}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-rose-800"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  {ui('ওভারলে ডার্কনেস', 'Overlay Darkness')}
                </label>
                <input
                  type="range"
                  min={0.3}
                  max={0.95}
                  step={0.05}
                  value={overlayOpacity}
                  onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                  className="w-full accent-rose-800"
                />
              </div>
            </div>

            {/* Bottom Sponsor Ad Controls */}
            <div className="p-3 bg-amber-50/70 dark:bg-stone-800/70 border border-amber-300/70 dark:border-stone-700 rounded-xs space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-1.5 font-bold text-stone-800 dark:text-stone-100">
                  <Megaphone className="w-3.5 h-3.5 text-amber-600" />
                  <span>{ui('নিউজ কার্ডের নিচে স্পন্সর অ্যাড', 'Sponsor Ad Below Card')}</span>
                </span>
                <input
                  type="checkbox"
                  checked={sponsorEnabled}
                  onChange={(e) => setSponsorEnabled(e.target.checked)}
                  className="w-4 h-4 accent-rose-800 cursor-pointer"
                />
              </label>

              {sponsorEnabled && (
                <div className="space-y-2 pt-1 border-t border-amber-200 dark:border-stone-700">
                  <div className="flex items-center gap-2">
                    <input
                      ref={sponsorFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleSponsorFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => sponsorFileRef.current?.click()}
                      className="flex-1 py-1.5 px-2.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-600 hover:border-rose-800 rounded font-semibold flex items-center justify-center gap-1.5 text-stone-800 dark:text-stone-200 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-rose-800" />
                      <span>{ui('স্পন্সর ব্যানার আপলোড', 'Upload Sponsor Banner')}</span>
                    </button>
                    {sponsorImage && (
                      <button
                        type="button"
                        onClick={() => setSponsorImage('')}
                        title={ui('ছবি সরান', 'Remove image')}
                        className="p-1.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <input
                    type="url"
                    value={sponsorImage.startsWith('data:') ? '' : sponsorImage}
                    onChange={(e) => setSponsorImage(e.target.value)}
                    placeholder={ui(
                      'অথবা স্পন্সর ব্যানার ইমেজ URL দিন',
                      'Or enter Sponsor Banner Image URL'
                    )}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                  />

                  {!sponsorImage && (
                    <input
                      type="text"
                      value={sponsorText}
                      onChange={(e) => setSponsorText(e.target.value)}
                      placeholder={ui('স্পন্সরড বিজ্ঞাপন লেখা', 'Sponsored Ad Text')}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Ready-to-post caption & SEO hashtags preview */}
            <div className="p-2.5 bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 rounded-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-700 dark:text-stone-300">
                  {ui('প্রস্তুত সোশ্যাল ক্যাপশন ও হ্যাশট্যাগ', 'Ready Caption & Ranking Hashtags')}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className={`px-2 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    captionCopied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-stone-900 dark:bg-stone-700 text-white hover:bg-rose-800'
                  }`}
                >
                  {captionCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{captionCopied ? ui('কপি হয়েছে ✓', 'Copied ✓') : ui('ক্যাপশন কপি', 'Copy Caption')}</span>
                </button>
              </div>
              <p className="text-[11px] text-stone-600 dark:text-stone-300 whitespace-pre-line line-clamp-4 leading-relaxed">
                {sharePayload.cardCaption}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyCaption}
                className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-stone-700 dark:hover:bg-stone-600 text-white font-bold rounded flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {captionCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{captionCopied ? ui('ক্যাপশন কপি হয়েছে', 'Caption Copied') : ui('পোস্ট ও হ্যাশট্যাগ কপি', 'Copy Post & Tags')}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{ui('কার্ড ডাউনলোড (PNG)', 'Download Card (PNG)')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

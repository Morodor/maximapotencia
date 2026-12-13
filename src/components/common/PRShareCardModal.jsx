import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserAvatar, AVATAR_PRESETS } from './UserAvatar';
import { parseLocalDate } from '../../utils/dateUtils';
import { X, Download, Share2, MessageCircle, Trophy, Loader2, Check, Calendar } from 'lucide-react';

const loadImageSafe = (src) => {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new window.Image();
    if (!String(src).startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
};

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const drawWrappedCenteredText = (ctx, text, cx, startY, maxWidth, lineHeight, maxLines = 2) => {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, idx) => {
    ctx.fillText(l, cx, startY + idx * lineHeight);
  });
  return lines.length;
};

export const PRShareCardModal = ({ isOpen, onClose, prData }) => {
  const { activeGymId, registeredGyms, profile, showNotification } = useApp();
  const [isExporting, setIsExporting] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  if (!isOpen || !prData) return null;

  const {
    athlete = null,
    athleteName = athlete?.name || 'Atleta',
    exercise = 'Levantamiento',
    value = 0,
    unit = 'kg',
    date = null
  } = prData;

  const activeGymObj = registeredGyms?.find(g => g.id === activeGymId);
  const currentGymName = activeGymObj?.name || profile?.gymName || 'Máxima Potencia Club';

  const formattedDate = (() => {
    try {
      if (!date) return new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
      const d = parseLocalDate(date);
      if (Number.isNaN(d.getTime()) || d.getTime() === 0) return String(date);
      return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return new Date().toLocaleDateString('es-ES');
    }
  })();

  const numericValue = parseFloat(value);
  const athleteBodyWeight = parseFloat(athlete?.weight);
  const relativeStrength =
    unit === 'kg' && numericValue > 0 && athleteBodyWeight > 0
      ? (numericValue / athleteBodyWeight).toFixed(2)
      : null;

  const safeSlug = (str) =>
    String(str || 'pr')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'pr';

  // Renderizado nativo en Canvas 2D HD (900x1060): inmune a errores oklch() de Tailwind v4 y CORS
  const renderCardBlob = async () => {
    const W = 900;
    const H = 1060;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas no disponible');

    // 1. Fondo principal con degradado oscuro
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#090d16');
    bgGrad.addColorStop(0.55, '#111827');
    bgGrad.addColorStop(1, '#1f1116');
    drawRoundedRect(ctx, 0, 0, W, H, 56);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, 0, 0, W, H, 56);
    ctx.clip();

    // Brillos radiales decorativos
    const glowTop = ctx.createRadialGradient(W - 60, 40, 10, W - 60, 40, 340);
    glowTop.addColorStop(0, 'rgba(220, 38, 38, 0.30)');
    glowTop.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = glowTop;
    ctx.fillRect(0, 0, W, H);

    const glowBot = ctx.createRadialGradient(80, H - 50, 10, 80, H - 50, 360);
    glowBot.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    glowBot.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glowBot;
    ctx.fillRect(0, 0, W, H);

    // Borde sutil de la tarjeta
    drawRoundedRect(ctx, 2, 2, W - 4, H - 4, 54);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 2. Cabecera: Logo + Marca + Gimnasio + Insignia NUEVO PR
    const [logoImg, avatarImg] = await Promise.all([
      loadImageSafe('/favicon.png'),
      loadImageSafe(
        athlete?.avatarType === 'photo' || !athlete?.avatarType
          ? (athlete?.avatarUrl || athlete?.photoURL || athlete?.photoUrl || '')
          : ''
      )
    ]);

    const logoX = 64;
    const logoY = 64;
    const logoSize = 86;
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (logoImg) {
      ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
    } else {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(logoX, logoY, logoSize, logoSize);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText('MÁXIMA POTENCIA', logoX + logoSize + 22, logoY + 14);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif';
    const gymText = currentGymName.length > 34 ? currentGymName.slice(0, 33) + '…' : currentGymName;
    ctx.fillText(gymText, logoX + logoSize + 22, logoY + 48);

    // Píldora NUEVO PR
    const badgeW = 200;
    const badgeH = 48;
    const badgeX = W - 64 - badgeW;
    const badgeY = logoY + 18;
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 24);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 20px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ NUEVO PR', badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

    // 3. Avatar circular grande del atleta
    const avCx = W / 2;
    const avCy = 315;
    const avR = 96;

    // Anillo dorado exterior
    ctx.beginPath();
    ctx.arc(avCx, avCy, avR + 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (avatarImg) {
      // Recorte cuadrado centrado (object-cover)
      const minSide = Math.min(avatarImg.width, avatarImg.height);
      const sx = Math.max(0, (avatarImg.width - minSide) / 2);
      const sy = Math.max(0, (avatarImg.height - minSide) / 2);
      ctx.drawImage(avatarImg, sx, sy, minSide, minSide, avCx - avR, avCy - avR, avR * 2, avR * 2);
    } else {
      const preset = athlete?.avatarType === 'preset' && athlete?.avatarPreset
        ? AVATAR_PRESETS.find(p => p.id === athlete.avatarPreset)
        : null;
      ctx.fillStyle = athlete?.color || '#3b82f6';
      ctx.fillRect(avCx - avR, avCy - avR, avR * 2, avR * 2);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (preset) {
        ctx.font = '72px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.fillText(preset.emoji, avCx, avCy + 4);
      } else {
        const initials = String(athleteName || 'AT')
          .trim()
          .split(/\s+/)
          .map(p => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() || 'AT';
        ctx.font = '900 64px Inter, system-ui, sans-serif';
        ctx.fillText(initials, avCx, avCy + 4);
      }
    }
    ctx.restore();

    // Nombre y apodo
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(athleteName, W / 2, 448);

    if (athlete?.nickname) {
      ctx.fillStyle = '#f87171';
      ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(`"${athlete.nickname}"`, W / 2, 504);
    }

    // 4. Caja central de la marca destacada
    const boxX = 64;
    const boxY = athlete?.nickname ? 565 : 540;
    const boxW = W - 128;
    const boxH = relativeStrength ? 320 : 270;

    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 34);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 26px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const exLines = drawWrappedCenteredText(ctx, String(exercise).toUpperCase(), W / 2, boxY + 38, boxW - 60, 34, 2);

    // Valor + Unidad
    const valY = boxY + 50 + exLines * 36 + 10;
    const valStr = String(value);
    const unitStr = ` ${String(unit).toUpperCase()}`;
    ctx.font = '900 112px ui-monospace, SFMono-Regular, Menlo, monospace';
    const valW = ctx.measureText(valStr).width;
    ctx.font = '900 42px Inter, system-ui, sans-serif';
    const unitW = ctx.measureText(unitStr).width;
    const totalW = valW + unitW;
    const startX = W / 2 - totalW / 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 112px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(valStr, startX, valY + 95);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 42px Inter, system-ui, sans-serif';
    ctx.fillText(unitStr, startX + valW, valY + 95);

    // Píldora de Fuerza Relativa
    if (relativeStrength) {
      const pillText = `${relativeStrength}x Peso Corporal`;
      ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
      const pillW = ctx.measureText(pillText).width + 54;
      const pillH = 46;
      const pillX = W / 2 - pillW / 2;
      const pillY = boxY + boxH - 72;

      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 23);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.40)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#34d399';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, W / 2, pillY + pillH / 2 + 1);
    }

    // 5. Pie de tarjeta
    const footerY = H - 84;
    ctx.beginPath();
    ctx.moveTo(64, footerY - 26);
    ctx.lineTo(W - 64, footerY - 26);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(formattedDate, 64, footerY + 12);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 22px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText('Máxima Potencia Pro', W - 64, footerY + 12);

    ctx.restore();

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo codificar el PNG'))), 'image/png');
    });
    return blob;
  };

  const triggerDownloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const copyBlobToClipboard = async (blob) => {
    try {
      if (navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
        return true;
      }
    } catch {}
    return false;
  };

  const buildShareText = () => {
    const relLine = relativeStrength ? `\nFuerza Relativa: ${relativeStrength}x Peso Corporal` : '';
    return (
      `*NUEVO RÉCORD PERSONAL (PR)*\n` +
      `Atleta: ${athleteName}${athlete?.nickname ? ` ("${athlete.nickname}")` : ''}\n` +
      `Ejercicio: ${exercise}\n` +
      `Marca: ${value} ${unit}${relLine}\n` +
      `Fecha: ${formattedDate}\n` +
      `Club: ${currentGymName}\n\n` +
      `Registrado con Máxima Potencia Pro`
    );
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      const blob = await renderCardBlob();
      const filename = `PR_${safeSlug(athleteName)}_${safeSlug(exercise)}.png`;
      triggerDownloadBlob(blob, filename);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2200);
      showNotification?.('Tarjeta de PR descargada en PNG.');
    } catch (err) {
      console.error('Error al exportar tarjeta PR:', err);
      showNotification?.('No se pudo generar la imagen PNG.', true);
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareNative = async () => {
    setIsExporting(true);
    try {
      const blob = await renderCardBlob();
      const filename = `PR_${safeSlug(athleteName)}_${safeSlug(exercise)}.png`;
      const shareText = buildShareText();

      if (typeof File !== 'undefined' && navigator.share) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `Nuevo PR • ${athleteName}`,
            text: shareText
          });
          return;
        }
      }

      const copied = await copyBlobToClipboard(blob);
      triggerDownloadBlob(blob, filename);
      showNotification?.(
        copied
          ? 'Tarjeta PNG copiada al portapapeles y descargada para compartir.'
          : 'Tarjeta PNG descargada para compartir.'
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('Error al compartir PR:', err);
        showNotification?.('No se pudo compartir la tarjeta.', true);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareWhatsApp = async () => {
    setIsExporting(true);
    try {
      const blob = await renderCardBlob();
      const filename = `PR_${safeSlug(athleteName)}_${safeSlug(exercise)}.png`;
      const msg = buildShareText();

      // En móvil/navegadores compatibles: compartir nativamente CON la imagen PNG adjunta (permite elegir WhatsApp directo)
      if (typeof File !== 'undefined' && navigator.share) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `Nuevo PR • ${athleteName}`,
            text: msg
          });
          return;
        }
      }

      // En escritorio: copiar imagen al portapapeles + descargar PNG + abrir WhatsApp con el texto
      const copied = await copyBlobToClipboard(blob);
      triggerDownloadBlob(blob, filename);
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
      showNotification?.(
        copied
          ? 'Imagen copiada y descargada: pega (Ctrl+V) o adjunta el PNG en WhatsApp.'
          : 'Imagen PNG descargada: adjúntala en el chat de WhatsApp.'
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('Error al enviar PR por WhatsApp:', err);
        showNotification?.('No se pudo preparar la tarjeta para WhatsApp.', true);
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in-95 duration-150 my-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">
              Tarjeta Compartible de PR
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Vista previa de la Tarjeta */}
        <div
          className="rounded-3xl p-6 flex flex-col justify-between relative overflow-hidden select-none"
          style={{
            background: 'linear-gradient(145deg, #090d16 0%, #111827 55%, #1f1116 100%)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            color: '#ffffff',
            minHeight: '390px',
            boxShadow: '0 20px 45px rgba(0, 0, 0, 0.55)'
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '-60px',
              right: '-60px',
              width: '180px',
              height: '180px',
              borderRadius: '9999px',
              background: 'radial-gradient(circle, rgba(220,38,38,0.28) 0%, rgba(220,38,38,0) 70%)',
              pointerEvents: 'none'
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '-70px',
              left: '-50px',
              width: '190px',
              height: '190px',
              borderRadius: '9999px',
              background: 'radial-gradient(circle, rgba(245,158,11,0.2) 0%, rgba(245,158,11,0) 70%)',
              pointerEvents: 'none'
            }}
          />

          {/* Cabecera Marca + Insignia PR */}
          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/favicon.png"
                alt="Máxima Potencia"
                className="w-10 h-10 rounded-full object-cover shrink-0 shadow-md"
                style={{ border: '1px solid rgba(255,255,255,0.2)' }}
              />
              <div className="min-w-0">
                <p
                  className="text-[11px] font-black tracking-widest uppercase truncate"
                  style={{ color: '#f8fafc' }}
                >
                  MÁXIMA POTENCIA
                </p>
                <p className="text-[10px] font-semibold truncate" style={{ color: '#94a3b8' }}>
                  {currentGymName}
                </p>
              </div>
            </div>

            <span
              className="px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase shrink-0"
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.16)',
                color: '#fbbf24',
                border: '1px solid rgba(245, 158, 11, 0.45)'
              }}
            >
              ★ NUEVO PR
            </span>
          </div>

          {/* Bloque Atleta */}
          <div className="flex flex-col items-center text-center my-5 relative z-10">
            <div
              className="p-1 rounded-full mb-3"
              style={{
                border: '2px solid rgba(245, 158, 11, 0.55)',
                backgroundColor: 'rgba(15, 23, 42, 0.9)'
              }}
            >
              <UserAvatar
                profile={athlete}
                name={athleteName}
                size="xl"
                className="rounded-full"
              />
            </div>

            <h4 className="text-xl font-black tracking-tight" style={{ color: '#ffffff' }}>
              {athleteName}
            </h4>
            {athlete?.nickname && (
              <p className="text-xs font-bold mt-0.5" style={{ color: '#f87171' }}>
                "{athlete.nickname}"
              </p>
            )}
          </div>

          {/* Bloque Marca Destacada */}
          <div
            className="rounded-2xl p-4 text-center relative z-10"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.82)',
              border: '1px solid rgba(255, 255, 255, 0.12)'
            }}
          >
            <p
              className="text-xs font-bold uppercase tracking-wider mb-1"
              style={{ color: '#cbd5e1' }}
            >
              {exercise}
            </p>
            <div className="flex items-baseline justify-center gap-1.5">
              <span
                className="text-4xl sm:text-5xl font-black font-mono tracking-tight"
                style={{ color: '#fbbf24' }}
              >
                {value}
              </span>
              <span className="text-lg font-extrabold uppercase" style={{ color: '#f8fafc' }}>
                {unit}
              </span>
            </div>

            {relativeStrength && (
              <div className="mt-2 flex justify-center">
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full font-mono"
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.15)',
                    color: '#34d399',
                    border: '1px solid rgba(16, 185, 129, 0.35)'
                  }}
                >
                  {relativeStrength}x Peso Corporal
                </span>
              </div>
            )}
          </div>

          {/* Pie de Tarjeta */}
          <div
            className="flex items-center justify-between pt-4 mt-4 text-[10px] font-semibold relative z-10"
            style={{
              borderTop: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#94a3b8'
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3 h-3 text-slate-400" />
              <span>{formattedDate}</span>
            </span>
            <span style={{ color: '#cbd5e1' }}>Máxima Potencia Pro</span>
          </div>
        </div>

        {/* Botones de Acción */}
        <div className="grid grid-cols-3 gap-2.5 mt-4">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isExporting}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-lg transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : downloaded ? (
              <Check className="w-4 h-4" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{downloaded ? 'Listo' : 'PNG'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareNative}
            disabled={isExporting}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-lg transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Compartir</span>
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            disabled={isExporting}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};

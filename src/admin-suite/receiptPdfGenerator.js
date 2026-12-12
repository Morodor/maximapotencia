import { jsPDF } from 'jspdf';

const loadImageAsDataUrl = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 192;
        canvas.height = img.naturalHeight || 192;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (_) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

const fmtMoney = (amount = 0, currency = 'CLP') => {
  const n = Number(amount) || 0;
  if (currency === 'USD') return `US$${n.toLocaleString('es-CL', { maximumFractionDigits: 2 })}`;
  return `$${Math.round(n).toLocaleString('es-CL')} CLP`;
};

/**
 * Genera y descarga (o comparte vía Web Share API si share=true) un Comprobante Oficial PDF foliado
 */
export const generatePaymentReceiptPDF = async (receipt, { share = false } = {}) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const pageW = doc.internal.pageSize.getWidth(); // 148 mm
  const margin = 12;

  // Cabecera oscura elegante
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setFillColor(220, 38, 38);
  doc.rect(0, 38, pageW, 1.5, 'F');

  const logoData = await loadImageAsDataUrl('/favicon.png');
  if (logoData) {
    doc.addImage(logoData, 'PNG', margin, 8, 22, 22);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('MÁXIMA POTENCIA', margin + 26, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text('COMPROBANTE OFICIAL DE PAGO', margin + 26, 23);
  doc.text(receipt.gymName || 'Gimnasio Principal', margin + 26, 28);

  // Folio a la derecha
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(251, 191, 36);
  doc.text(receipt.folio || 'MP-RECIBO', pageW - margin, 17, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Fecha: ${receipt.date || new Date().toISOString().slice(0, 10)}`, pageW - margin, 23, { align: 'right' });

  // Cuerpo
  let y = 50;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DATOS DEL CLIENTE', margin, y);
  y += 6;

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y - 2, pageW - margin * 2, 26, 3, 3, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Nombre: ${receipt.userName || 'Cliente'}`, margin + 4, y + 4);
  doc.text(`Correo: ${receipt.userEmail || 'No registrado'}`, margin + 4, y + 10);
  doc.text(`RUT / DNI: ${receipt.userRut || 'No registrado'}`, margin + 4, y + 16);
  doc.text(`Sede: ${receipt.gymName || 'Gimnasio Principal'}`, margin + 4, y + 22);

  y += 34;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DETALLE DEL PAGO', margin, y);
  y += 6;

  const rows = [
    ['Concepto / Plan', receipt.planName || 'Mensualidad Estándar'],
    ['Tipo de Registro', receipt.isPartial ? 'Abono Parcial' : 'Pago Completo'],
    ['Medio de Pago', receipt.method || 'Transferencia'],
    ['Próximo Vencimiento', receipt.nextDueDate || 'Por definir'],
    ['Observación', receipt.note || '-']
  ];

  doc.setFontSize(9);
  rows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(k, margin + 2, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(v).slice(0, 48), pageW - margin - 2, y, { align: 'right' });
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + 2.5, pageW - margin, y + 2.5);
    y += 8;
  });

  // Caja de Total Pagado
  y += 4;
  doc.setFillColor(16, 185, 129);
  doc.roundedRect(margin, y, pageW - margin * 2, 18, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('TOTAL PAGADO', margin + 5, y + 11);
  doc.setFontSize(14);
  doc.text(fmtMoney(receipt.amount, receipt.currency || 'CLP'), pageW - margin - 5, y + 11.5, { align: 'right' });

  y += 24;
  if (Number(receipt.pendingAfter) > 0) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(245, 158, 11);
    doc.roundedRect(margin, y, pageW - margin * 2, 12, 2.5, 2.5, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`Saldo pendiente por abonar: ${fmtMoney(receipt.pendingAfter, receipt.currency || 'CLP')}`, pageW / 2, y + 7.5, { align: 'center' });
    y += 18;
  }

  // Pie de página
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Emitido por: ${receipt.recordedBy || 'Administración Máxima Potencia'}`, margin, 192);
  doc.text('Documento interno de control de membresía • maximapotencia.web.app', pageW / 2, 198, { align: 'center' });

  const fileName = `Comprobante_${(receipt.folio || 'MP').replace(/[^a-zA-Z0-9_-]/g, '_')}_${(receipt.userName || 'Cliente').replace(/\s+/g, '_').slice(0, 20)}.pdf`;

  if (share && typeof navigator !== 'undefined' && navigator.canShare) {
    try {
      const pdfBlob = doc.output('blob');
      const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Comprobante ${receipt.folio}`,
          text: `Comprobante de pago Máxima Potencia (${receipt.folio})`,
          files: [file]
        });
        return true;
      }
    } catch (_) {
      // Fallback a descarga directa
    }
  }

  doc.save(fileName);
  return true;
};

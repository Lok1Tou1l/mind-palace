import { jsPDF } from 'jspdf';
import { resolveImageToDataUrl } from './localImages';
import { type BookBundle, type ExportOptions } from '../types/models';

function slugifyFilename(title: string): string {
  return (title || 'book-notes')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'book-notes';
}

export function buildMarkdown(bundle: BookBundle, options: ExportOptions): string {
  const { book, world, characters, plot, scenes, references } = bundle;
  const totalWords = scenes.reduce((sum, s) => sum + (s.wordCount || 0), 0);
  const lines: string[] = [];

  lines.push(`# ${book.title}`);
  if (book.subtitle) lines.push(`*${book.subtitle}*`);
  lines.push('');

  const meta: string[] = [];
  if (book.genre) meta.push(book.genre);
  meta.push(`Status: ${book.status}`);
  meta.push(`Drafted Words: ${totalWords.toLocaleString()}`);
  if (book.targetWords > 0) meta.push(`Target: ${book.targetWords.toLocaleString()}`);
  lines.push(meta.join(' · '));
  lines.push('');
  lines.push('---');
  lines.push('');

  if (options.includeOverview) {
    lines.push('## Overview');
    lines.push('');
    if (book.logline) {
      lines.push('### Logline');
      lines.push(book.logline);
      lines.push('');
    }
    if (book.themes) {
      lines.push('### Themes');
      lines.push(book.themes);
      lines.push('');
    }
    if (options.includeImages && book.coverUrl && !book.coverUrl.startsWith('local://')) {
      lines.push(`![Cover — ${book.title}](${book.coverUrl})`);
      lines.push('');
    }
  }

  if (options.includeWorld && world.length > 0) {
    lines.push('## World Building');
    lines.push('');
    for (const entry of world) {
      lines.push(`### ${entry.title}`);
      lines.push(`*Category: ${entry.category}*`);
      lines.push('');
      if (entry.summary) {
        lines.push(entry.summary);
        lines.push('');
      }
      if (entry.details) {
        lines.push('**Key Details**');
        lines.push('');
        lines.push(entry.details);
        lines.push('');
      }
      if (entry.notes) {
        lines.push(entry.notes);
        lines.push('');
      }
      if (options.includeImages && entry.imageUrls.length > 0) {
        for (const img of entry.imageUrls) {
          lines.push(img.startsWith('local://') ? `> Local image attached (${img})` : `![${entry.title}](${img})`);
        }
        lines.push('');
      }
      const linkedRefs = references.filter((r) => r.targetSection === 'World' && r.targetId === entry.id);
      if (options.includeReferences && linkedRefs.length > 0) {
        lines.push('**References**');
        for (const r of linkedRefs) {
          const urlPart = r.url ? ` — [Source](${r.url})` : '';
          lines.push(`- **${r.title}** (${r.refType})${urlPart}${r.notes ? `: ${r.notes}` : ''}`);
        }
        lines.push('');
      }
    }
  }

  if (options.includeCharacters && characters.length > 0) {
    lines.push('## Character Profiles');
    lines.push('');
    for (const c of characters) {
      lines.push(`### ${c.name}`);
      const cMeta: string[] = [c.role];
      if (c.ageOrigin) cMeta.push(c.ageOrigin);
      if (c.archetype) cMeta.push(c.archetype);
      lines.push(`*${cMeta.join(' · ')}*`);
      lines.push('');
      if (options.includeImages && c.portraitUrl) {
        lines.push(c.portraitUrl.startsWith('local://') ? `> Local portrait attached (${c.portraitUrl})` : `![${c.name}](${c.portraitUrl})`);
        lines.push('');
      }
      if (c.goal) lines.push(`- **Goal:** ${c.goal}`);
      if (c.flaw) lines.push(`- **Core Flaw:** ${c.flaw}`);
      if (c.goal || c.flaw) lines.push('');
      if (c.appearance) {
        lines.push('**Appearance**');
        lines.push(c.appearance);
        lines.push('');
      }
      if (c.backstory) {
        lines.push('**Backstory**');
        lines.push(c.backstory);
        lines.push('');
      }
      if (c.relationships) {
        lines.push('**Relationships**');
        lines.push(c.relationships);
        lines.push('');
      }
      if (options.includeImages && c.imageUrls.length > 0) {
        for (const img of c.imageUrls) {
          lines.push(img.startsWith('local://') ? `> Local image attached (${img})` : `![${c.name}](${img})`);
        }
        lines.push('');
      }
    }
  }

  if (options.includePlot && plot.length > 0) {
    lines.push('## Plot Outline');
    lines.push('');
    const acts = ['Act I', 'Act II', 'Act III', 'Epilogue', 'Subplot'];
    for (const act of acts) {
      const beats = plot.filter((b) => b.act === act);
      if (beats.length === 0) continue;
      lines.push(`### ${act}`);
      lines.push('');
      beats.forEach((beat, idx) => {
        lines.push(`#### ${idx + 1}. ${beat.title}`);
        lines.push(`*${beat.beatType} · ${beat.status}*`);
        lines.push('');
        if (beat.summary) {
          lines.push(beat.summary);
          lines.push('');
        }
        if (beat.notes) {
          lines.push(beat.notes);
          lines.push('');
        }
        if (options.includeImages && beat.imageUrls.length > 0) {
          for (const img of beat.imageUrls) {
            lines.push(img.startsWith('local://') ? `> Local image attached (${img})` : `![${beat.title}](${img})`);
          }
          lines.push('');
        }
      });
    }
  }

  if (options.includeScenes && scenes.length > 0) {
    lines.push('## Scenes');
    lines.push('');
    scenes.forEach((scene, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      lines.push(`### ${num}. ${scene.title}`);
      const sMeta = [scene.chapter || 'Unassigned', scene.status, `${scene.wordCount.toLocaleString()} words`];
      if (scene.povName) sMeta.push(`POV: ${scene.povName}`);
      if (scene.setting) sMeta.push(scene.setting);
      lines.push(`*${sMeta.join(' · ')}*`);
      lines.push('');
      if (scene.synopsis) {
        lines.push(`> ${scene.synopsis}`);
        lines.push('');
      }
      if (scene.content) {
        lines.push(scene.content);
        lines.push('');
      }
      if (options.includeImages && scene.imageUrls.length > 0) {
        for (const img of scene.imageUrls) {
          lines.push(img.startsWith('local://') ? `> Local image attached (${img})` : `![${scene.title}](${img})`);
        }
        lines.push('');
      }
    });
  }

  if (options.includeReferences && references.length > 0) {
    lines.push('## References & Research');
    lines.push('');
    for (const ref of references) {
      const urlText = ref.url ? ` — ${ref.url}` : '';
      lines.push(`- **${ref.title}** · ${ref.refType} · ${ref.targetSection}${urlText}`);
      if (ref.notes) {
        lines.push(`  ${ref.notes}`);
      }
    }
    lines.push('');
  }

  lines.push('---');
  lines.push(`*Exported from Writer's Mind Palace on ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}*`);
  return lines.join('\n');
}

export function downloadMarkdown(bundle: BookBundle, options: ExportOptions): void {
  const md = buildMarkdown(bundle, options);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(bundle.book.title)}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportToPdf(bundle: BookBundle, options: ExportOptions): Promise<void> {
  const { book, world, characters, plot, scenes, references } = bundle;
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 56;
  const marginTop = 64;
  const marginBottom = 60;
  const maxWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const ink = [24, 23, 21] as const;
  const muted = [100, 98, 93] as const;
  const rule = [226, 223, 217] as const;

  const addRunningHeaderFooter = (pageNum: number) => {
    if (pageNum === 1) return;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...muted);
    pdf.text(book.title, marginX, 34);
    pdf.text(`Page ${pageNum}`, pageWidth - marginX, pageHeight - 30, { align: 'right' });
    pdf.setDrawColor(...rule);
    pdf.setLineWidth(0.5);
    pdf.line(marginX, 42, pageWidth - marginX, 42);
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - marginBottom) {
      pdf.addPage();
      y = marginTop;
    }
  };

  const drawText = (
    text: string,
    opts: {
      font?: 'times' | 'helvetica' | 'courier';
      style?: 'normal' | 'bold' | 'italic';
      size?: number;
      color?: readonly [number, number, number];
      lineHeight?: number;
      spaceAfter?: number;
    } = {}
  ) => {
    const clean = (text ?? '').trim();
    if (!clean) return;
    const size = opts.size ?? 10.5;
    const lh = opts.lineHeight ?? size * 1.48;
    pdf.setFont(opts.font ?? 'helvetica', opts.style ?? 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(...(opts.color ?? ink));
    const lines = pdf.splitTextToSize(clean, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(lh + 2);
      pdf.text(line, marginX, y);
      y += lh;
    }
    y += opts.spaceAfter ?? 6;
  };

  const drawDivider = (spaceBefore = 8, spaceAfter = 14) => {
    y += spaceBefore;
    ensureSpace(spaceAfter + 4);
    pdf.setDrawColor(...rule);
    pdf.setLineWidth(0.75);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += spaceAfter;
  };

  const drawSectionHeading = (title: string) => {
    pdf.addPage();
    y = marginTop + 8;
    drawText(title, { font: 'times', style: 'bold', size: 22, spaceAfter: 4 });
    drawDivider(2, 16);
  };

  const tryDrawImage = async (rawUrl: string, targetW: number, targetH: number) => {
    if (!options.includeImages || !rawUrl) return;
    try {
      const dataUrl = await resolveImageToDataUrl(rawUrl);
      if (!dataUrl) return;
      ensureSpace(targetH + 14);
      const format = dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      const imgProps = pdf.getImageProperties(dataUrl);
      const scale = Math.min(targetW / imgProps.width, targetH / imgProps.height);
      const w = imgProps.width * scale;
      const h = imgProps.height * scale;
      pdf.addImage(dataUrl, format, marginX, y, w, h);
      y += h + 14;
    } catch {
      // Skip images that cannot be embedded cleanly
    }
  };

  // --- Cover Page ---
  y = 140;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(...muted);
  pdf.text("WRITER'S MIND PALACE · BOOK BIBLE", marginX, y);
  y += 28;

  drawText(book.title, { font: 'times', style: 'bold', size: 36, lineHeight: 42, spaceAfter: 10 });
  if (book.subtitle) {
    drawText(book.subtitle, { font: 'times', style: 'italic', size: 16, color: muted, lineHeight: 22, spaceAfter: 18 });
  }
  drawDivider(4, 18);

  const totalWords = scenes.reduce((sum, s) => sum + (s.wordCount || 0), 0);
  const coverMeta = [book.genre || 'Fiction', book.status, `${totalWords.toLocaleString()} words drafted`].join('  ·  ');
  drawText(coverMeta, { size: 10, color: muted, spaceAfter: 20 });

  if (options.includeImages && book.coverUrl) {
    await tryDrawImage(book.coverUrl, 210, 280);
  }

  if (options.includeOverview) {
    if (book.logline) {
      drawText('Logline', { size: 9, style: 'bold', color: muted, spaceAfter: 4 });
      drawText(book.logline, { font: 'times', size: 11.5, lineHeight: 17, spaceAfter: 12 });
    }
    if (book.themes) {
      drawText('Themes', { size: 9, style: 'bold', color: muted, spaceAfter: 4 });
      drawText(book.themes, { size: 10.5, color: ink, spaceAfter: 12 });
    }
  }

  // Summary block on cover page bottom
  y = Math.max(y + 18, pageHeight - 130);
  pdf.setDrawColor(...rule);
  pdf.line(marginX, y, pageWidth - marginX, y);
  y += 18;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(...muted);
  pdf.text(
    `${world.length} World Entries  ·  ${characters.length} Characters  ·  ${plot.length} Plot Beats  ·  ${scenes.length} Scenes  ·  ${references.length} References`,
    marginX,
    y
  );

  // --- World Building ---
  if (options.includeWorld && world.length > 0) {
    drawSectionHeading('World Building');
    for (const entry of world) {
      ensureSpace(90);
      drawText(entry.title, { font: 'times', style: 'bold', size: 15, spaceAfter: 2 });
      drawText(entry.category, { size: 9, color: muted, spaceAfter: 8 });
      if (entry.imageUrls.length > 0) {
        await tryDrawImage(entry.imageUrls[0], maxWidth * 0.85, 190);
      }
      if (entry.summary) drawText(entry.summary, { size: 10.5, style: 'italic', color: muted, spaceAfter: 6 });
      if (entry.details) drawText(entry.details, { font: 'courier', size: 9, color: ink, lineHeight: 13, spaceAfter: 8 });
      if (entry.notes) drawText(entry.notes, { font: 'times', size: 10.5, lineHeight: 16, spaceAfter: 10 });
      drawDivider(2, 16);
    }
  }

  // --- Characters ---
  if (options.includeCharacters && characters.length > 0) {
    drawSectionHeading('Character Profiles');
    for (const c of characters) {
      ensureSpace(120);
      drawText(c.name, { font: 'times', style: 'bold', size: 15, spaceAfter: 2 });
      const cMeta = [c.role, c.ageOrigin, c.archetype].filter(Boolean).join('  ·  ');
      drawText(cMeta, { size: 9, color: muted, spaceAfter: 8 });
      if (c.portraitUrl) {
        await tryDrawImage(c.portraitUrl, 130, 130);
      }
      if (c.goal) drawText(`Goal: ${c.goal}`, { size: 10, spaceAfter: 4 });
      if (c.flaw) drawText(`Core Flaw: ${c.flaw}`, { size: 10, spaceAfter: 6 });
      if (c.appearance) {
        drawText('Appearance', { size: 9, style: 'bold', color: muted, spaceAfter: 2 });
        drawText(c.appearance, { font: 'times', size: 10.5, lineHeight: 15, spaceAfter: 6 });
      }
      if (c.backstory) {
        drawText('Backstory', { size: 9, style: 'bold', color: muted, spaceAfter: 2 });
        drawText(c.backstory, { font: 'times', size: 10.5, lineHeight: 15, spaceAfter: 6 });
      }
      if (c.relationships) {
        drawText('Relationships', { size: 9, style: 'bold', color: muted, spaceAfter: 2 });
        drawText(c.relationships, { size: 10, lineHeight: 14, spaceAfter: 8 });
      }
      drawDivider(2, 16);
    }
  }

  // --- Plot Outline ---
  if (options.includePlot && plot.length > 0) {
    drawSectionHeading('Plot Outline');
    const acts = ['Act I', 'Act II', 'Act III', 'Epilogue', 'Subplot'];
    for (const act of acts) {
      const beats = plot.filter((b) => b.act === act);
      if (beats.length === 0) continue;
      ensureSpace(60);
      drawText(act, { font: 'times', style: 'bold', size: 16, spaceAfter: 8 });
      beats.forEach((beat, idx) => {
        ensureSpace(70);
        drawText(`${idx + 1}. ${beat.title}`, { size: 11.5, style: 'bold', spaceAfter: 2 });
        drawText(`${beat.beatType}  ·  ${beat.status}`, { size: 9, color: muted, spaceAfter: 5 });
        if (beat.summary) drawText(beat.summary, { size: 10, spaceAfter: 4 });
        if (beat.notes) drawText(beat.notes, { font: 'times', size: 10, color: muted, lineHeight: 15, spaceAfter: 10 });
      });
      drawDivider(0, 14);
    }
  }

  // --- Scenes ---
  if (options.includeScenes && scenes.length > 0) {
    drawSectionHeading('Scenes');
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      ensureSpace(110);
      const num = String(i + 1).padStart(2, '0');
      drawText(`${num}. ${scene.title}`, { font: 'times', style: 'bold', size: 15, spaceAfter: 2 });
      const metaParts = [scene.chapter || 'Unassigned', scene.status, `${scene.wordCount.toLocaleString()} words`];
      if (scene.povName) metaParts.push(`POV: ${scene.povName}`);
      if (scene.setting) metaParts.push(scene.setting);
      drawText(metaParts.join('  ·  '), { size: 9, color: muted, spaceAfter: 8 });
      if (scene.imageUrls.length > 0) {
        await tryDrawImage(scene.imageUrls[0], maxWidth * 0.85, 175);
      }
      if (scene.synopsis) {
        drawText(scene.synopsis, { size: 10, style: 'italic', color: muted, spaceAfter: 8 });
      }
      if (scene.content) {
        drawText(scene.content, { font: 'times', size: 11, lineHeight: 17, spaceAfter: 12 });
      }
      drawDivider(2, 18);
    }
  }

  // --- References ---
  if (options.includeReferences && references.length > 0) {
    drawSectionHeading('References & Research');
    for (const ref of references) {
      ensureSpace(56);
      drawText(ref.title, { size: 11, style: 'bold', spaceAfter: 2 });
      drawText([ref.refType, ref.targetSection, ref.url].filter(Boolean).join('  ·  '), {
        size: 8.5,
        color: muted,
        spaceAfter: 4,
      });
      if (ref.notes) {
        drawText(ref.notes, { font: 'times', size: 10, lineHeight: 14.5, spaceAfter: 10 });
      }
      drawDivider(0, 10);
    }
  }

  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    addRunningHeaderFooter(p);
  }

  pdf.save(`${slugifyFilename(book.title)}.pdf`);
}

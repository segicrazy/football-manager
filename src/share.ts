// Картинка з таблиці, сітки чи підсумків: малюємо на canvas і віддаємо системному «Поділитися».
export interface Block {
  heading?: string;
  /** [ліворуч, праворуч, колір позначки]. */
  lines: [string, string, string?][];
}

const WIDTH = 640;
const LINE = 34;

export async function shareImage(title: string, blocks: Block[], columns = 1) {
  // Блоки розкладаються по колонках, щоб сітка кубка чи довгий список не ставали стрічкою.
  const height = (b: Block) => (b.heading ? LINE : 0) + b.lines.length * LINE + 12;
  const stacks: Block[][] = Array.from({ length: columns }, () => []);
  const heights = stacks.map(() => 0);
  for (const block of blocks) {
    const at = heights.indexOf(Math.min(...heights));
    stacks[at].push(block);
    heights[at] += height(block);
  }
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * columns;
  canvas.height = Math.max(...heights) + 120;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = 'middle';
  const write = (text: string, x: number, y: number, max: number, color: string, font: string, align: CanvasTextAlign = 'left') => {
    ctx.fillStyle = color;
    ctx.font = `${font} system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.fillText(text, x, y, max);
  };
  write(title, 24, 36, canvas.width - 48, '#ffffff', 'bold 30px');
  stacks.forEach((stack, column) => {
    const x = column * WIDTH + 24;
    let y = 80;
    for (const block of stack) {
      if (block.heading) {
        write(block.heading, x, y + LINE / 2, WIDTH - 48, '#34d399', 'bold 22px');
        y += LINE;
      }
      for (const [left, right, mark] of block.lines) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x, y + 1, WIDTH - 48, LINE - 2);
        if (mark) {
          ctx.fillStyle = mark;
          ctx.fillRect(x, y + 1, 6, LINE - 2);
        }
        write(right, x + WIDTH - 60, y + LINE / 2, 300, '#ffffff', 'bold 20px', 'right');
        write(left, x + 16, y + LINE / 2, WIDTH - 100 - ctx.measureText(right).width, '#e2e8f0', '20px');
        y += LINE;
      }
      y += 12;
    }
  });
  write('Футбольний менеджер', canvas.width - 24, canvas.height - 18, 300, '#64748b', '16px', 'right');

  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png'));
  const file = new File([blob], 'football.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

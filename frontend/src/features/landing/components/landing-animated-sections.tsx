import { useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  m,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import {
  ArrowRight,
  Calculator,
  ChartColumn,
  ChefHat,
  CircleCheck,
  Database,
  Eye,
  Flame,
  History,
  LockKeyhole,
  MessagesSquare,
  Percent,
  ReceiptText,
  Scale,
  SlidersHorizontal,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { TakaMiniIcon } from '@/components/brand/taka-mascot';
import { formatInt } from '@/lib/format';
import { cn } from '@/lib/utils';

const ease = [0.22, 1, 0.36, 1] as const;
const section =
  'scroll-mt-[76px] px-4 py-16 font-sans text-[#08140f] lining-nums tabular-nums sm:px-6 sm:py-20 lg:py-28 dark:text-[#e7eee9]';
const paper = 'bg-white dark:bg-[#0a0e0b]';
const hairline = 'inset-ring inset-ring-[#08140f]/8 dark:inset-ring-[#e7eee9]/12';
const surface = cn(hairline, 'bg-white dark:bg-[#172019]');
const float = cn(
  surface,
  'shadow-[0_14px_28px_-18px_rgba(8,20,15,0.32)] dark:shadow-[0_14px_28px_-14px_rgba(4,10,7,0.8)]'
);
const muted = 'text-[#47564f] dark:text-[#9ba69f]';
const mint = 'bg-[#e5f7ec] text-[#05663a] dark:bg-[#153323] dark:text-[#19c46e]';
const accent = 'text-[#08a35b] dark:text-[#19c46e]';
const gradient =
  'bg-[linear-gradient(100deg,#08a35b,#19c46e,#7bd93a)] bg-clip-text text-transparent dark:bg-[linear-gradient(100deg,#19c46e,#7bd93a,#c9f25b)]';
const control =
  'min-h-9 cursor-pointer rounded-full px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08a35b] dark:focus-visible:outline-[#19c46e] motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-[0.98]';

function Intro({
  eyebrow,
  title,
  children,
  danger = false,
}: {
  eyebrow: string;
  title: ReactNode;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <div className="mx-auto mb-10 max-w-[850px] text-center sm:mb-14">
      <span
        className={cn(
          float,
          'inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] leading-[1.38] font-semibold'
        )}
      >
        <span
          className={cn(
            'size-2 rounded-full',
            danger ? 'bg-[#ef4444]' : 'bg-[#08a35b] dark:bg-[#19c46e]'
          )}
        />
        {eyebrow}
      </span>
      <h2 className="mt-5 text-[clamp(2rem,5vw,3.375rem)] leading-[1.06] font-extrabold tracking-[-0.04em] text-balance">
        {title}
      </h2>
      <p
        className={cn(
          muted,
          'mx-auto mt-5 max-w-[640px] text-[15px] leading-[1.6] text-pretty sm:text-[17px]'
        )}
      >
        {children}
      </p>
    </div>
  );
}

interface PainItem {
  id: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  text: ReactNode;
  scatter: { x: number; y: number; rotate: number };
}

const pains: PainItem[] = [
  {
    id: 'yield-loss',
    icon: Flame,
    text: (
      <>
        Susut goreng dan kupas <span className="font-mono font-medium">20%</span> luput dihitung
      </>
    ),
    scatter: { x: -46, y: -22, rotate: -13 },
  },
  {
    id: 'chili-spike',
    icon: TrendingUp,
    text: 'Harga cabai naik, baru sadar saat tutup buku',
    scatter: { x: 18, y: -30, rotate: 9 },
  },
  {
    id: 'hpp-leak',
    icon: Eye,
    text: 'File HPP tersebar, staf dapur ikut lihat modal',
    scatter: { x: 48, y: -16, rotate: -11 },
  },
  {
    id: 'bep-missing',
    icon: Calculator,
    text: 'Harga jual sudah dipatok, BEP belum dihitung',
    scatter: { x: -38, y: 20, rotate: 11 },
  },
  {
    id: 'supplier-chat',
    icon: MessagesSquare,
    text: 'Riwayat harga pemasok tenggelam di chat',
    scatter: { x: 14, y: 28, rotate: -9 },
  },
  {
    id: 'promo-loss',
    icon: Percent,
    text: 'Diskon promo malah bikin menu rugi',
    scatter: { x: 42, y: 18, rotate: 12 },
  },
  {
    id: 'catering-manual',
    icon: Utensils,
    text: 'Tiap pagi hitung ulang porsi katering manual',
    scatter: { x: -18, y: 34, rotate: -8 },
  },
];
const headline = 'Hitung HPP masih tebak-tebakan di spreadsheet';

function PainPill({
  item,
  index,
  progress,
  reduce,
}: {
  item: PainItem;
  index: number;
  progress: MotionValue<number>;
  reduce: boolean;
}) {
  const { icon: Icon, text, scatter } = item;
  // Hold messy scatter as pills first enter the viewport, then smoothly align into crisp straight rows.
  const start = 0.12 + index * 0.025;
  const end = Math.min(0.95, 0.78 + index * 0.025);
  const x = useTransform(progress, [start, end], [scatter.x, 0]);
  const y = useTransform(progress, [start, end], [scatter.y, 0]);
  const rotate = useTransform(progress, [start, end], [scatter.rotate, 0]);

  return (
    <m.li
      style={reduce ? undefined : { x, y, rotate }}
      className="relative w-full max-w-[380px] hover:z-10 sm:w-auto will-change-transform"
    >
      <div
        className={cn(
          surface,
          'flex h-full items-center gap-2.5 rounded-full py-2.5 pr-5 pl-2.5 text-[13px] leading-[1.4] font-semibold shadow-[0_18px_30px_-14px_rgba(8,20,15,0.28)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-[3px] lg:text-[14px] dark:shadow-[0_18px_30px_-14px_rgba(4,10,7,0.8)]'
        )}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-[12px] bg-[#ef4444] text-white">
          <Icon aria-hidden size={17} />
        </span>
        <span>{text}</span>
      </div>
    </m.li>
  );
}

export function PainScatterSection() {
  const reduce = Boolean(useReducedMotion());
  const listRef = useRef<HTMLUListElement>(null);
  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ['start 96%', 'center 56%'],
  });
  const tidyProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 23,
    mass: 0.45,
  });

  return (
    <section
      id="tantangan"
      className={cn(section, 'overflow-x-clip bg-[#f4f6f3] dark:bg-[#111712]')}
    >
      <Intro
        eyebrow="Masalah HPP harian"
        danger
        title={headline.split(' ').map((word, i) => (
          <span key={word}>
            {i > 0 && ' '}
            <m.span
              className="-mb-[0.15em] inline-block overflow-hidden pb-[0.15em] align-bottom"
              initial={reduce ? false : 'hidden'}
              whileInView="visible"
              viewport={{ once: true }}
            >
              <m.span
                className="inline-block"
                variants={{ hidden: { y: '105%' }, visible: { y: '0%' } }}
                transition={{ ease, duration: reduce ? 0 : 0.55, delay: reduce ? 0 : i * 0.04 }}
              >
                {word}
              </m.span>
            </m.span>
          </span>
        ))}
      >
        Ayam menyusut saat digoreng, harga cabai berubah tiap minggu. Kalau angka di resep tetap
        sama, berapa laba yang sebenarnya tersisa?
      </Intro>
      <ul
        ref={listRef}
        className="mx-auto flex max-w-[1120px] flex-wrap justify-center gap-3 md:gap-4 md:py-5"
      >
        {pains.map((item, i) => (
          <PainPill key={item.id} item={item} index={i} progress={tidyProgress} reduce={reduce} />
        ))}
      </ul>
    </section>
  );
}

function FlowPath({ d }: { d: string }) {
  const reduce = useReducedMotion();
  return (
    <>
      <path
        d={d}
        stroke="currentColor"
        strokeWidth="2"
        opacity=".17"
        vectorEffect="non-scaling-stroke"
      />
      <m.path
        d={d}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="5 9"
        vectorEffect="non-scaling-stroke"
        initial={{ strokeDashoffset: 0 }}
        whileInView={
          reduce
            ? undefined
            : {
                strokeDashoffset: -56,
                transition: { duration: 2.6, repeat: Infinity, ease: 'linear' },
              }
        }
        transition={{ duration: 0 }}
      />
    </>
  );
}

function YieldStage() {
  const reduce = useReducedMotion();
  return (
    <m.div
      initial="idle"
      whileInView="scanning"
      className={cn(
        float,
        'relative w-full max-w-[340px] overflow-hidden rounded-[16px] p-4 sm:p-5'
      )}
    >
      <div className="flex items-center gap-3">
        <span className={cn(mint, 'grid size-10 shrink-0 place-items-center rounded-[12px]')}>
          <ReceiptText aria-hidden size={21} />
        </span>
        <div>
          <p className="text-sm font-bold">Dada Ayam Fillet</p>
          <p className={cn(muted, 'mt-0.5 font-mono text-xs')}>Rp 48.000/kg</p>
        </div>
        <CircleCheck aria-hidden className={cn(accent, 'ml-auto')} size={18} />
      </div>
      <div className="my-4 flex h-2 gap-1" aria-hidden>
        <span className="w-4/5 rounded-full bg-[#08a35b] dark:bg-[#19c46e]" />
        <span className="flex-1 rounded-full bg-[#e8ece9] dark:bg-[#243029]" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-medium sm:text-xs">
        <span className="flex items-center gap-1.5">
          1.000g AP <ArrowRight className={accent} aria-label="menjadi" size={14} /> 800g EP
        </span>
        <span className={cn(mint, 'rounded-lg px-2 py-1')}>Rp 60/g</span>
      </div>
      {!reduce && (
        <m.div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgba(8,163,91,0.2))] border-b-2 border-[#08a35b]"
          variants={{
            idle: { y: '-105%', transition: { duration: 0 } },
            scanning: {
              y: '40%',
              transition: { duration: 2.6, repeat: Infinity, repeatDelay: 0.5, ease: 'easeInOut' },
            },
          }}
        />
      )}
    </m.div>
  );
}

const matches = [
  {
    input: 'AYAM +25%',
    output: 'Geprek · Rp 22.000',
    tone: 'bg-[#fdf3e2] text-[#885207] dark:bg-[#f0b45a]/14 dark:text-[#f0b45a]',
  },
  { input: 'CABAI +80%', output: 'Rice Bowl · Aman', tone: mint },
  {
    input: 'MINYAK +15%',
    output: 'Paket · Rugi',
    tone: 'bg-[#fdeceb] text-[#ae3030] dark:bg-[#f39191]/14 dark:text-[#f39191]',
  },
];

function ShockStage() {
  return (
    <div className="grid w-full max-w-[400px] grid-cols-[auto_minmax(20px,1fr)_auto] items-center gap-y-3 font-mono text-[10px] font-medium @[21rem]:text-xs">
      <svg
        aria-hidden
        viewBox="0 0 100 150"
        fill="none"
        preserveAspectRatio="none"
        className={cn(accent, 'col-start-2 row-span-3 row-start-1 h-36 w-full')}
      >
        <FlowPath d="M0 20 H100 M0 75 H100 M0 130 H100" />
        <FlowPath d="M0 20 C60 20 40 130 100 130 M0 130 C60 130 40 20 100 20" />
      </svg>
      {matches.map(({ input, output, tone }) => (
        <div key={input} className="contents">
          <span
            className={cn(
              float,
              'col-start-1 flex h-10 items-center rounded-lg px-2 @[21rem]:px-3'
            )}
          >
            {input}
          </span>
          <span
            className={cn(
              hairline,
              tone,
              'col-start-3 flex h-10 items-center rounded-lg px-2 @[21rem]:px-3'
            )}
          >
            {output}
          </span>
        </div>
      ))}
    </div>
  );
}

const prompts = [
  {
    question: 'Menu rawan rugi?',
    answer: 'Paket Hemat Geprek + Telur',
    metrics: ['HPP Rp 18.938', 'Margin -11,4%'],
  },
  {
    question: 'Estimasi yield udang?',
    answer: 'Perkiraan setelah kepala dan kulit dibuang',
    metrics: ['Yield 65%', '1 kg → 650 g'],
  },
];

function CopilotStage() {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();
  const { answer, metrics } = prompts[index];
  return (
    <div className="w-full max-w-[385px]">
      <div className={cn(float, 'rounded-[16px] p-4')}>
        <div className="flex items-center gap-2 text-[13px] font-bold">
          <TakaMiniIcon size={18} aria-hidden className={accent} />
          Taka Copilot
          <kbd
            className={cn(
              hairline,
              muted,
              'ml-auto rounded-lg px-2 py-1 font-mono text-[11px] font-medium'
            )}
          >
            Ctrl+K
          </kbd>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <m.div
            key={index}
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.18, ease }}
          >
            <p className="my-2 text-[13px] font-medium">{answer}</p>
            <div className="flex flex-wrap gap-1.5">
              {metrics.map((metric, i) => (
                <span
                  key={metric}
                  className={cn(
                    index === 0 && i === 1
                      ? 'bg-[#fdeceb] text-[#ae3030] dark:bg-[#f39191]/14 dark:text-[#f39191]'
                      : mint,
                    'rounded-lg px-2 py-1 font-mono text-[11px] font-medium'
                  )}
                >
                  {metric}
                </span>
              ))}
            </div>
          </m.div>
        </div>
      </div>
      <div
        className="mt-3 flex flex-wrap justify-center gap-2"
        role="group"
        aria-label="Contoh pertanyaan Copilot"
      >
        {prompts.map(({ question }, i) => (
          <button
            key={question}
            type="button"
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className={cn(
              control,
              i === index
                ? 'bg-[#04291a] text-white dark:bg-[#c9f25b] dark:text-[#04291a]'
                : cn(surface, 'hover:inset-ring-[#08a35b]')
            )}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}

function KitchenStage() {
  const [batch, setBatch] = useState(1);
  const reduce = useReducedMotion();
  return (
    <div className={cn(float, 'w-full max-w-[340px] rounded-[16px] p-4 sm:p-5')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[13px] font-bold">
          <ChefHat aria-hidden size={18} className={accent} />
          Dapur
        </span>
        <span
          className={cn(
            mint,
            'flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium'
          )}
        >
          <LockKeyhole aria-hidden size={12} />
          0% HPP Terbuka
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className={cn(muted, 'text-xs font-medium')}>Ayam mentah</span>
        <output aria-live="polite" className="font-mono text-[22px] font-medium tracking-[-0.04em]">
          <m.span
            key={batch}
            className="inline-block"
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.18, ease }}
          >
            {formatInt(batch * 150)}g
          </m.span>
        </output>
      </div>
      <div
        role="group"
        aria-label="Jumlah porsi"
        className="mt-3 grid grid-cols-3 rounded-full bg-[#f4f6f3] p-1 dark:bg-[#111712]"
      >
        {[1, 10, 25].map(n => (
          <button
            key={n}
            type="button"
            aria-label={n + ' porsi'}
            aria-pressed={batch === n}
            onClick={() => setBatch(n)}
            className={cn(
              control,
              'font-mono font-medium',
              batch === n ? cn(surface, 'text-[#05663a] dark:text-[#19c46e]') : muted
            )}
          >
            {n}x
          </button>
        ))}
      </div>
    </div>
  );
}

function Feature({
  icon: Icon,
  category,
  title,
  description,
  children,
}: {
  icon: ComponentType<{
    size?: number;
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
  }>;
  category: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <article
      className={cn(
        surface,
        '@container min-w-0 rounded-[22px] p-3 shadow-[0_20px_40px_-32px_rgba(8,20,15,0.35)] dark:shadow-[0_20px_40px_-28px_rgba(4,10,7,0.8)]'
      )}
    >
      <div
        className={cn(
          hairline,
          'grid min-h-[264px] place-items-center rounded-[16px] bg-[#fafbfa] bg-[radial-gradient(rgba(8,20,15,0.10)_1px,transparent_1px)] [background-size:24px_24px] px-2 py-6 @[22rem]:px-5 dark:bg-[#111712] dark:bg-[radial-gradient(rgba(231,238,233,0.12)_1px,transparent_1px)]'
        )}
      >
        {children}
      </div>
      <div className="px-3 pt-5 pb-3">
        <span
          className={cn(
            mint,
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold'
          )}
        >
          <Icon aria-hidden size={14} />
          {category}
        </span>
        <h3 className="mt-3 text-xl leading-[1.25] font-bold tracking-[-0.02em]">{title}</h3>
        <p className={cn(muted, 'mt-2 max-w-[52ch] text-[15px] leading-[1.55]')}>{description}</p>
      </div>
    </article>
  );
}

export function CapabilityBentoSection() {
  return (
    <section id="fitur" className={cn(section, paper)}>
      <Intro
        eyebrow="Empat mesin inti"
        title={
          <>
            Empat alat. <span className={gradient}>Satu kendali margin.</span>
          </>
        }
      >
        Dari nota belanja sampai takaran di dapur, lihat pengaruh setiap bahan terhadap laba per
        porsi.
      </Intro>
      <div className="mx-auto grid max-w-[1200px] gap-5 md:grid-cols-2">
        <Feature
          icon={Scale}
          category="Biaya bahan"
          title="Yield-Loss AP → EP"
          description="Masukkan berat beli dan berat bersih setelah diolah. Taka menghitung biaya per gram yang benar-benar masuk ke piring."
        >
          <YieldStage />
        </Feature>
        <Feature
          icon={SlidersHorizontal}
          category="Simulasi harga"
          title="Simulator Price-Shock"
          description="Uji kenaikan harga beberapa bahan sekaligus. Lihat menu yang masih aman dan harga jual yang bisa memulihkan margin."
        >
          <ShockStage />
        </Feature>
        <Feature
          icon={TakaMiniIcon}
          category="Asisten pemilik"
          title="Taka Copilot AI"
          description="Tanyakan menu mana yang merugi dari data resep, atau minta estimasi berat bersih sebelum membeli bahan baru."
        >
          <CopilotStage />
        </Feature>
        <Feature
          icon={ChefHat}
          category="Produksi"
          title="Mode Dapur Staff"
          description="Pilih jumlah porsi untuk menyesuaikan takaran bahan. Staf melihat kebutuhan dapur tanpa akses ke HPP dan margin."
        >
          <KitchenStage />
        </Feature>
      </div>
    </section>
  );
}

const modules = [
  { icon: ChartColumn, label: 'Dasbor Margin', position: 'col-start-1 row-start-1' },
  {
    icon: SlidersHorizontal,
    label: 'Simulator Shock',
    position: 'col-start-2 row-start-1 md:col-start-1 md:row-start-2',
  },
  {
    icon: History,
    label: 'Price Ledger ACID',
    position: 'col-start-1 row-start-3 md:col-start-3 md:row-start-1',
  },
  {
    icon: ChefHat,
    label: 'Mode Dapur Staff',
    position: 'col-start-2 row-start-3 md:col-start-3 md:row-start-2',
  },
];
const checks = [
  'Cookie HttpOnly',
  'CSRF Origin Guard',
  'RBAC Owner & Staff',
  'Row Lock FOR UPDATE',
  'Setup Lokal < 5 Menit',
];

export function ArchitectureHubSection() {
  return (
    <section id="keamanan" className={cn(section, paper)}>
      <Intro
        eyebrow="Arsitektur & Keamanan"
        title={
          <>
            Terhubung rapi dari <span className={gradient}>dapur ke database.</span>
          </>
        }
      >
        Pemilik memantau margin dan riwayat harga. Staf membuka resep dan takaran untuk produksi di
        ruang kerja yang sama.
      </Intro>
      <div className="relative isolate mx-auto grid max-w-[960px] grid-cols-2 grid-rows-[96px_196px_96px] items-center gap-x-3 md:grid-cols-[1fr_1.4fr_1fr] md:grid-rows-[132px_132px] md:gap-0">
        <svg
          aria-hidden
          viewBox="0 0 1000 300"
          preserveAspectRatio="none"
          fill="none"
          className={cn(accent, 'absolute inset-0 -z-10 size-full')}
        >
          <g className="hidden md:block">
            <FlowPath d="M250 75 H315 C390 75 355 150 430 150 H500 M250 225 H315 C390 225 355 150 430 150 H500 M750 75 H685 C610 75 645 150 570 150 H500 M750 225 H685 C610 225 645 150 570 150 H500" />
          </g>
          <g className="md:hidden">
            <FlowPath d="M250 40 V78 C250 115 500 80 500 150 M750 40 V78 C750 115 500 80 500 150 M250 260 V222 C250 185 500 220 500 150 M750 260 V222 C750 185 500 220 500 150" />
          </g>
        </svg>
        {modules.map(({ icon: Icon, label, position }) => (
          <div
            key={label}
            className={cn(
              float,
              position,
              'flex h-full flex-col items-center justify-center gap-2 rounded-[18px] px-2 text-center text-[13px] font-bold tracking-[-0.015em] md:h-auto md:flex-row md:justify-start md:gap-3 md:p-4 md:text-left lg:text-[15px]'
            )}
          >
            <span className={cn(mint, 'grid size-10 shrink-0 place-items-center rounded-[12px]')}>
              <Icon aria-hidden size={20} />
            </span>
            {label}
          </div>
        ))}
        <div className="col-span-2 col-start-1 row-start-2 flex flex-col items-center gap-2 justify-self-center rounded-[22px] bg-[#04291a] px-6 py-5 text-white shadow-[0_0_0_7px_rgba(8,163,91,0.09),0_0_0_14px_rgba(8,163,91,0.05),0_16px_44px_-14px_rgba(8,163,91,0.5)] inset-ring inset-ring-[#19c46e]/40 md:col-span-1 md:col-start-2 md:row-span-2 md:row-start-1">
          <Database aria-hidden className="text-[#c9f25b]" size={28} />
          <span className="font-mono text-[13px] font-medium">Go + Neon PostgreSQL</span>
        </div>
      </div>
      <ul className="mx-auto mt-12 flex max-w-[1200px] flex-wrap justify-center gap-2.5">
        {checks.map(check => (
          <li
            key={check}
            className={cn(
              surface,
              'inline-flex items-center gap-2 rounded-full px-3.5 py-2 font-mono text-[11px] font-medium sm:text-xs'
            )}
          >
            <CircleCheck aria-hidden size={15} className={accent} />
            {check}
          </li>
        ))}
      </ul>
    </section>
  );
}

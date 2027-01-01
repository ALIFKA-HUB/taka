import { m } from 'motion/react';
import { TakaLogoMark, TakaMascot } from '@/components/brand/taka-mascot';

export function AuthBrandPanel({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';

  return (
    <div className="order-2 lg:order-1 lg:col-span-5 xl:col-span-6 fy-swirl !rounded-[26px] p-6 sm:p-8 md:p-11 xl:p-14 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <TakaLogoMark size={36} onDark />
          <span className="text-[22px] font-semibold tracking-[-0.035em] text-[#eef6f1]">Taka</span>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-[#eef6f1]/10 pl-1.5 pr-3 py-1 text-[12px] font-medium text-[#b9e6cb]">
          <TakaMascot mood="happy" size={28} onDark label="Maskot Taka" />
          Asisten Taka AI
        </span>
      </div>

      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="my-10 max-w-xl"
      >
        <span className="inline-block rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium text-[#b9e6cb] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.4)] mb-4">
          Kalkulator Modal &amp; Untung Kuliner · UMKM &amp; TEFA SMK
        </span>
        <h1 className="text-[30px] md:text-[36px] xl:text-[42px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#eef6f1]">
          {isRegister
            ? 'Mulai catat modal usahamu dari nol dengan rapi.'
            : 'Ketahui modal asli sebelum untungmu tergerus.'}
        </h1>
        <p className="text-[#b9d4c3] text-[15px] mt-4 leading-[1.6] max-w-[46ch]">
          {isRegister
            ? 'Daftarkan kedai atau usaha kulinermu dalam 1 menit. Setelah masuk, Taka langsung memandumu langkah demi langkah mengenal dasbor.'
            : 'Hitung susut bahan saat dimasak, simulasikan kalau harga pasar naik, dan pisahkan akses dapur tanpa membocorkan modal.'}
        </p>

        <div className="mt-9 grid grid-cols-2 gap-x-7 gap-y-5 border-t border-[#eef6f1]/15 pt-7">
          <div>
            <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
              Hitung Susut Masak
            </p>
            <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
              Otomatis menghitung berat mentah menjadi berat siap saji (AP → EP).
            </p>
          </div>
          <div>
            <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
              Simulasi Harga Naik
            </p>
            <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
              Cek dampak kenaikan ayam atau cabai beserta saran harga jual baru.
            </p>
          </div>
          <div>
            <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
              Asisten Taka AI
            </p>
            <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
              Tanya strategi harga, estimasi susut bahan, atau target balik modal.
            </p>
          </div>
          <div>
            <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
              Mode Dapur Aman
            </p>
            <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
              Staf dapur hanya melihat takaran masak &amp; SOP tanpa info modal/untung.
            </p>
          </div>
        </div>
      </m.div>

      <div className="text-[12.5px] text-[#b9d4c3]/80">
        Golang + PostgreSQL Neon · Dual-AI Copilot (Gemini + Groq) · Data Usaha Terisolasi
      </div>
    </div>
  );
}

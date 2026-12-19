import type { SchoolProfile, Transaction } from '../types/spj';
import {
  STATUS_LABELS,
  buildQrPayload,
  calculateCompleteness,
  formatRupiah,
  formatTanggalIndo,
  getTransactionFinancials,
  terbilang,
} from '../utils/spjLogic';
import { QrCodeImg } from './ui/QrCodeImg';

export function KopSuratBlock({ school }: { school: SchoolProfile }) {
  return (
    <div className="border-b-[3px] border-double border-slate-900 pb-2.5 mb-5">
      <div className="flex items-center justify-between gap-3">
        <div className="w-[68px] h-[68px] flex items-center justify-center shrink-0">
          {school.logoLeftDataUrl ? (
            <img
              src={school.logoLeftDataUrl}
              alt="Logo Kiri"
              className="max-w-[66px] max-h-[66px] object-contain"
            />
          ) : null}
        </div>
        <div className="flex-1 min-w-0">
          {school.kopLines.map((line) => (
            <div
              key={line.id}
              style={{
                fontSize: `${line.fontSizePt}pt`,
                fontWeight: line.bold ? 700 : 400,
                fontStyle: line.italic ? 'italic' : 'normal',
                textAlign: line.align,
                lineHeight: 1.25,
              }}
              className="text-slate-900"
            >
              {line.text}
            </div>
          ))}
        </div>
        <div className="w-[68px] h-[68px] flex items-center justify-center shrink-0">
          {school.logoRightDataUrl ? (
            <img
              src={school.logoRightDataUrl}
              alt="Logo Kanan"
              className="max-w-[66px] max-h-[66px] object-contain"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function VerificationQrStamp({
  tx,
  school,
}: {
  tx: Transaction;
  school: SchoolProfile;
}) {
  if (tx.status !== 'disetujui') return null;
  const payload = buildQrPayload(tx, school.name);
  return (
    <div className="mt-5 pt-3 border-t border-slate-300 flex items-center gap-3 print-avoid-break">
      <QrCodeImg value={payload} size={64} />
      <div className="text-[8.5pt] leading-snug text-slate-700">
        <div className="font-bold text-[#065F46]">
          TERVERIFIKASI INTERNAL · DISETUJUI & TERKUNCI
        </div>
        <div>
          Disetujui oleh: <strong>{tx.approvedBy || school.signatories.kepsek.name}</strong>
          {tx.approvedAt ? ` (${formatTanggalIndo(tx.approvedAt.slice(0, 10))})` : ''}
        </div>
        <div className="font-mono">
          Kode Validasi: {tx.validationCode || '-'} · No. Bukti: {tx.receiptNumber}
        </div>
      </div>
    </div>
  );
}

interface TemplateProps {
  tx: Transaction;
  school: SchoolProfile;
}

// 1. Sampul & Lembar Checklist Bundel SPJ
export function TemplateSampul({ tx, school }: TemplateProps) {
  const fin = getTransactionFinancials(tx);
  const comp = calculateCompleteness(tx);

  const checkItems = [
    { label: 'Sampul & Lembar Checklist Bundel SPJ', ok: true },
    { label: 'Kuitansi Pembayaran Bermeterai (bila wajib)', ok: true },
    { label: 'Model A2 / Tanda Bukti Pengeluaran Kas', ok: true },
    { label: 'Nota / Struk Pembayaran Asli', ok: tx.checklist.notaStruk },
    { label: 'Bukti Transfer / Pengeluaran Kas', ok: tx.checklist.buktiTransfer },
    ...(tx.mode === 'barang_jasa'
      ? [
          { label: 'Surat / Nota Pesanan', ok: tx.checklist.suratPesanan },
          { label: 'Invoice / Faktur Penyedia', ok: tx.checklist.fakturInvoice },
          { label: 'Berita Acara Serah Terima (BAST)', ok: tx.checklist.bast },
        ]
      : []),
    ...(tx.mode === 'honorarium'
      ? [{ label: 'Daftar Tanda Terima Honorarium', ok: tx.checklist.daftarHonor }]
      : []),
    ...(tx.mode === 'sppd'
      ? [{ label: 'Surat Tugas & SPPD Berstempel', ok: tx.checklist.sppdSuratTugas }]
      : []),
    { label: 'Bukti Setor Pajak (SSP / e-Billing / NTPN)', ok: fin.totalTax === 0 ? true : tx.checklist.buktiPajak },
    { label: 'Dokumentasi Foto Kegiatan', ok: tx.photos.length > 0 || tx.checklist.dokumentasiFoto },
  ];

  return (
    <div className="flex flex-col justify-between">
      <div>
        <KopSuratBlock school={school} />

        <div className="text-center border-2 border-[#065F46] rounded-md py-3.5 px-4 my-3 bg-emerald-50/30">
          <div className="text-[10pt] font-bold tracking-wider uppercase text-[#065F46]">
            BUKTI PERTANGGUNGJAWABAN (SPJ) DANA BOSP
          </div>
          <div className="text-[14pt] font-bold text-slate-900 mt-0.5">
            TAHUN ANGGARAN {tx.fiscalYear}
          </div>
          <div className="text-[9.5pt] text-slate-700 mt-0.5">
            Tahap {tx.tahap} · {tx.fundingSource} · {tx.category}
          </div>
        </div>

        <table className="w-full border-collapse border border-slate-800 text-[9pt] mb-3.5">
          <tbody>
            {[
              ['Nomor Bukti SPJ', tx.receiptNumber],
              ['Tanggal Transaksi', formatTanggalIndo(tx.date)],
              ['Kode Rekening', tx.accountCode],
              ['Standar SNP', tx.snpStandard],
              ['Nama Kegiatan', tx.activityName],
              ['Penyedia / Penerima', tx.vendorName],
              ['Nilai Bruto', `${formatRupiah(fin.bruto)} (${terbilang(fin.bruto)})`],
              ['Total Potongan Pajak', formatRupiah(fin.totalTax)],
              ['Nilai Netto Dibayar', formatRupiah(fin.netto)],
              ['Status Pembayaran', `${tx.paidStatus}${tx.paidDate ? ` (${formatTanggalIndo(tx.paidDate)})` : ''}`],
              ['Nomor Map / Ordner', tx.archive.folderNumber || '-'],
              ['Status Verifikasi', `${STATUS_LABELS[tx.status]} (${comp.percent}% Lengkap)`],
            ].map(([k, v]) => (
              <tr key={k}>
                <td className="border border-slate-800 px-2.5 py-1 font-semibold w-[32%] bg-slate-50">
                  {k}
                </td>
                <td className="border border-slate-800 px-2.5 py-1">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mb-3">
          <div className="font-bold text-[9.5pt] mb-1.5 text-slate-900">
            DAFTAR CHECKLIST KELENGKAPAN DOKUMEN SPJ
          </div>
          <table className="w-full border-collapse border border-slate-800 text-[8.8pt]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-2 py-1 w-9 text-center">No</th>
                <th className="border border-slate-800 px-2.5 py-1 text-left">Jenis Dokumen</th>
                <th className="border border-slate-800 px-2 py-1 w-16 text-center">Ada</th>
                <th className="border border-slate-800 px-2 py-1 w-16 text-center">Belum</th>
              </tr>
            </thead>
            <tbody>
              {checkItems.map((it, i) => (
                <tr key={it.label}>
                  <td className="border border-slate-800 px-2 py-0.5 text-center">{i + 1}</td>
                  <td className="border border-slate-800 px-2.5 py-0.5">{it.label}</td>
                  <td className="border border-slate-800 px-2 py-0.5 text-center font-bold">
                    {it.ok ? '✓' : ''}
                  </td>
                  <td className="border border-slate-800 px-2 py-0.5 text-center font-bold">
                    {!it.ok ? '✓' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="signature-block">
        <div className="grid grid-cols-2 gap-8 text-center text-[9.5pt] mt-4">
          <div>
            <div>Mengetahui / Menyetujui,</div>
            <div>{school.signatories.kepsek.roleLabel}</div>
            <div className="h-12" />
            <div className="font-bold underline">{school.signatories.kepsek.name}</div>
            {school.signatories.kepsek.idNumber && (
              <div>
                {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
              </div>
            )}
          </div>
          <div>
            <div>Bekasi, {formatTanggalIndo(tx.date)}</div>
            <div>{school.signatories.bendahara.roleLabel}</div>
            <div className="h-12" />
            <div className="font-bold underline">{school.signatories.bendahara.name}</div>
            {school.signatories.bendahara.idNumber && (
              <div>
                {school.signatories.bendahara.idLabel} {school.signatories.bendahara.idNumber}
              </div>
            )}
          </div>
        </div>
        <VerificationQrStamp tx={tx} school={school} />
      </div>
    </div>
  );
}

// 2. Kuitansi Pembayaran
export function TemplateKuitansi({ tx, school }: TemplateProps) {
  const fin = getTransactionFinancials(tx);

  return (
    <div>
      <KopSuratBlock school={school} />

      <div className="border-2 border-slate-900 p-5">
        <div className="flex items-start justify-between border-b border-slate-900 pb-3 mb-4">
          <div>
            <h2 className="text-[15pt] font-bold tracking-wide uppercase">
              KUITANSI PEMBAYARAN
            </h2>
            <div className="text-[9.5pt] text-slate-700">
              Sumber Dana: {tx.fundingSource} · Tahap {tx.tahap} · TA {tx.fiscalYear}
            </div>
          </div>
          <div className="text-right text-[9.5pt] space-y-0.5 tabular-nums">
            <div>
              <strong>No. Bukti:</strong> {tx.receiptNumber}
            </div>
            <div>
              <strong>Kode Rek:</strong> {tx.accountCode}
            </div>
            <div>
              <strong>Tanggal:</strong> {formatTanggalIndo(tx.date)}
            </div>
          </div>
        </div>

        <table className="w-full text-[10.5pt] border-separate border-spacing-y-2.5">
          <tbody>
            <tr>
              <td className="w-[30%] align-top font-semibold">Sudah Terima Dari</td>
              <td className="w-[3%] align-top">:</td>
              <td className="align-top border-b border-dotted border-slate-700 pb-1">
                Bendahara Dana BOSP {school.name}
              </td>
            </tr>
            <tr>
              <td className="align-top font-semibold">Uang Sejumlah</td>
              <td className="align-top">:</td>
              <td className="align-top bg-slate-100 border border-slate-400 px-3 py-1.5 font-bold italic">
                # {terbilang(fin.bruto)} #
              </td>
            </tr>
            <tr>
              <td className="align-top font-semibold">Untuk Pembayaran</td>
              <td className="align-top">:</td>
              <td className="align-top border-b border-dotted border-slate-700 pb-1 leading-relaxed">
                <strong>{tx.activityName}</strong>
                {tx.description ? ` — ${tx.description}` : ''}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-b border-slate-900 py-3">
          <div className="flex items-center gap-3">
            <span className="font-bold text-[11pt]">JUMLAH :</span>
            <span className="border-2 border-slate-900 px-4 py-1.5 bg-slate-100 font-bold text-[13pt] tabular-nums">
              {formatRupiah(fin.bruto)}
            </span>
          </div>
          <div className="text-[9pt] text-slate-700 text-right tabular-nums">
            <div>Potongan Pajak: {formatRupiah(fin.totalTax)}</div>
            <div>
              <strong>Diterima Bersih (Netto): {formatRupiah(fin.netto)}</strong>
            </div>
          </div>
        </div>

        <div className="signature-block grid grid-cols-3 gap-4 text-center text-[9.5pt] mt-8">
          <div>
            <div>Mengetahui / Setuju Dibayar,</div>
            <div>{school.signatories.kepsek.roleLabel}</div>
            <div className="h-16" />
            <div className="font-bold underline">{school.signatories.kepsek.name}</div>
            {school.signatories.kepsek.idNumber && (
              <div>
                {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
              </div>
            )}
          </div>
          <div>
            <div>Lunas Dibayar, {tx.paidDate ? formatTanggalIndo(tx.paidDate) : '.............'}</div>
            <div>{school.signatories.bendahara.roleLabel}</div>
            <div className="h-16" />
            <div className="font-bold underline">{school.signatories.bendahara.name}</div>
            {school.signatories.bendahara.idNumber && (
              <div>
                {school.signatories.bendahara.idLabel} {school.signatories.bendahara.idNumber}
              </div>
            )}
          </div>
          <div>
            <div>Bekasi, {formatTanggalIndo(tx.date)}</div>
            <div>Yang Menerima,</div>
            <div className="h-16 flex items-center justify-center">
              <span className="text-[8pt] text-slate-400 italic">
                (Tanda tangan & stempel)
              </span>
            </div>
            <div className="font-bold underline">
              {tx.vendorOwner || tx.vendorName || '.......................'}
            </div>
            <div className="text-[8.5pt] text-slate-600">{tx.vendorName}</div>
          </div>
        </div>

        <VerificationQrStamp tx={tx} school={school} />
      </div>
    </div>
  );
}

// 3. Model A2 / Tanda Bukti Pengeluaran
export function TemplateModelA2({ tx, school }: TemplateProps) {
  const fin = getTransactionFinancials(tx);

  return (
    <div>
      <KopSuratBlock school={school} />
      <div className="text-center mb-5">
        <div className="text-[9.5pt] font-semibold uppercase tracking-wide text-slate-600">
          Model A2
        </div>
        <h2 className="text-[13pt] font-bold uppercase underline">
          TANDA BUKTI PENGELUARAN KAS
        </h2>
        <div className="text-[9.5pt] mt-0.5">
          Nomor: {tx.receiptNumber} · Tahun Anggaran {tx.fiscalYear}
        </div>
      </div>

      <table className="w-full text-[10pt] mb-5 border-separate border-spacing-y-1.5">
        <tbody>
          <tr>
            <td className="w-[32%] font-semibold">Satuan Pendidikan</td>
            <td className="w-[3%]">:</td>
            <td>{school.name} (NPSN: {school.npsn})</td>
          </tr>
          <tr>
            <td className="font-semibold">Sumber Dana / Tahap</td>
            <td>:</td>
            <td>{tx.fundingSource} · Tahap {tx.tahap}</td>
          </tr>
          <tr>
            <td className="font-semibold">Kode Rekening Belanja</td>
            <td>:</td>
            <td className="font-mono">{tx.accountCode} ({tx.category})</td>
          </tr>
          <tr>
            <td className="font-semibold">Kegiatan / Standar SNP</td>
            <td>:</td>
            <td>{tx.activityName} ({tx.snpStandard})</td>
          </tr>
          <tr>
            <td className="font-semibold">Dibayarkan Kepada</td>
            <td>:</td>
            <td>{tx.vendorName}{tx.vendorOwner ? ` (u.p. ${tx.vendorOwner})` : ''}</td>
          </tr>
          <tr>
            <td className="font-semibold">Status & Tanggal Lunas</td>
            <td>:</td>
            <td>{tx.paidStatus}{tx.paidDate ? ` — ${formatTanggalIndo(tx.paidDate)}` : ''}</td>
          </tr>
        </tbody>
      </table>

      <table className="w-full border-collapse border border-slate-900 text-[10pt] mb-4">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-900 px-3 py-2 text-left">Uraian Perhitungan</th>
            <th className="border border-slate-900 px-3 py-2 text-center w-24">Tarif</th>
            <th className="border border-slate-900 px-3 py-2 text-right w-40">Jumlah (Rp)</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          <tr>
            <td className="border border-slate-900 px-3 py-2 font-semibold">
              Nilai Bruto Pengeluaran
            </td>
            <td className="border border-slate-900 px-3 py-2 text-center">-</td>
            <td className="border border-slate-900 px-3 py-2 text-right font-semibold">
              {formatRupiah(fin.bruto)}
            </td>
          </tr>
          <tr>
            <td className="border border-slate-900 px-3 py-1.5">Potongan PPN</td>
            <td className="border border-slate-900 px-3 py-1.5 text-center">
              {tx.taxes.ppnEnabled ? `${tx.taxes.ppnPercent}%` : '-'}
            </td>
            <td className="border border-slate-900 px-3 py-1.5 text-right">
              {formatRupiah(fin.ppn)}
            </td>
          </tr>
          <tr>
            <td className="border border-slate-900 px-3 py-1.5">Potongan PPh Pasal 21</td>
            <td className="border border-slate-900 px-3 py-1.5 text-center">
              {tx.taxes.pph21Enabled ? `${tx.taxes.pph21Percent}%` : '-'}
            </td>
            <td className="border border-slate-900 px-3 py-1.5 text-right">
              {formatRupiah(fin.pph21)}
            </td>
          </tr>
          <tr>
            <td className="border border-slate-900 px-3 py-1.5">Potongan PPh Pasal 22</td>
            <td className="border border-slate-900 px-3 py-1.5 text-center">
              {tx.taxes.pph22Enabled ? `${tx.taxes.pph22Percent}%` : '-'}
            </td>
            <td className="border border-slate-900 px-3 py-1.5 text-right">
              {formatRupiah(fin.pph22)}
            </td>
          </tr>
          <tr>
            <td className="border border-slate-900 px-3 py-1.5">Potongan PPh Pasal 23</td>
            <td className="border border-slate-900 px-3 py-1.5 text-center">
              {tx.taxes.pph23Enabled ? `${tx.taxes.pph23Percent}%` : '-'}
            </td>
            <td className="border border-slate-900 px-3 py-1.5 text-right">
              {formatRupiah(fin.pph23)}
            </td>
          </tr>
          <tr className="bg-slate-50 font-semibold">
            <td className="border border-slate-900 px-3 py-1.5" colSpan={2}>
              Jumlah Potongan Pajak
            </td>
            <td className="border border-slate-900 px-3 py-1.5 text-right">
              {formatRupiah(fin.totalTax)}
            </td>
          </tr>
          <tr className="bg-slate-100 font-bold text-[10.5pt]">
            <td className="border border-slate-900 px-3 py-2" colSpan={2}>
              Jumlah Bersih Dibayarkan (Netto)
            </td>
            <td className="border border-slate-900 px-3 py-2 text-right">
              {formatRupiah(fin.netto)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="border border-slate-400 bg-slate-50 px-3 py-2 text-[9.5pt] italic mb-6">
        <strong>Terbilang Netto:</strong> {terbilang(fin.netto)}
      </div>

      <div className="signature-block grid grid-cols-3 gap-4 text-center text-[9.5pt] mt-8">
        <div>
          <div>Disetujui Oleh,</div>
          <div>{school.signatories.kepsek.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.kepsek.name}</div>
          {school.signatories.kepsek.idNumber && (
            <div>
              {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
            </div>
          )}
        </div>
        <div>
          <div>Dibayarkan Oleh,</div>
          <div>{school.signatories.bendahara.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.bendahara.name}</div>
        </div>
        <div>
          <div>Bekasi, {formatTanggalIndo(tx.paidDate || tx.date)}</div>
          <div>Penerima Uang,</div>
          <div className="h-16" />
          <div className="font-bold underline">{tx.vendorOwner || tx.vendorName}</div>
        </div>
      </div>

      <VerificationQrStamp tx={tx} school={school} />
    </div>
  );
}

// 4. Nota / Surat Pesanan
export function TemplateNotaPesanan({ tx, school }: TemplateProps) {
  const fin = getTransactionFinancials(tx);

  return (
    <div>
      <KopSuratBlock school={school} />

      <div className="flex justify-between items-start text-[10pt] mb-5">
        <div>
          <div>
            <strong>Nomor</strong> : {tx.orderNumber || tx.receiptNumber}
          </div>
          <div>
            <strong>Perihal</strong> : Pesanan {tx.procurementType}
          </div>
        </div>
        <div>Bekasi, {formatTanggalIndo(tx.date)}</div>
      </div>

      <div className="text-[10pt] mb-5 leading-relaxed">
        <div>Kepada Yth.</div>
        <div className="font-bold">{tx.vendorName}</div>
        {tx.vendorOwner && <div>u.p. {tx.vendorOwner}</div>}
        {tx.vendorAddress && <div>{tx.vendorAddress}</div>}
      </div>

      <p className="text-[10pt] mb-3 leading-relaxed">
        Dengan hormat, dalam rangka menunjang kegiatan <strong>{tx.activityName}</strong> di {school.name}, kami bermaksud memesan {tx.procurementType.toLowerCase()} dengan rincian sebagai berikut:
      </p>

      <table className="w-full border-collapse border border-slate-900 text-[9.5pt] mb-4">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-900 px-2 py-2 w-10 text-center">No</th>
            <th className="border border-slate-900 px-3 py-2 text-left">Nama Barang / Jasa</th>
            <th className="border border-slate-900 px-2 py-2 w-16 text-center">Vol</th>
            <th className="border border-slate-900 px-2 py-2 w-20 text-center">Satuan</th>
            <th className="border border-slate-900 px-3 py-2 w-32 text-right">Harga Satuan</th>
            <th className="border border-slate-900 px-3 py-2 w-32 text-right">Jumlah</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {tx.items.map((it, idx) => (
            <tr key={it.id}>
              <td className="border border-slate-900 px-2 py-1.5 text-center">{idx + 1}</td>
              <td className="border border-slate-900 px-3 py-1.5">{it.name}</td>
              <td className="border border-slate-900 px-2 py-1.5 text-center">{it.qty}</td>
              <td className="border border-slate-900 px-2 py-1.5 text-center">{it.unit}</td>
              <td className="border border-slate-900 px-3 py-1.5 text-right">
                {formatRupiah(it.unitPrice)}
              </td>
              <td className="border border-slate-900 px-3 py-1.5 text-right">
                {formatRupiah(it.qty * it.unitPrice)}
              </td>
            </tr>
          ))}
          <tr className="font-bold bg-slate-100">
            <td className="border border-slate-900 px-3 py-2 text-right" colSpan={5}>
              TOTAL PESANAN
            </td>
            <td className="border border-slate-900 px-3 py-2 text-right">
              {formatRupiah(fin.bruto)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="text-[9.5pt] leading-relaxed mb-6 space-y-1">
        <div>
          <strong>Catatan Pengiriman:</strong> Mohon {tx.procurementType.toLowerCase()} dikirim/dilaksanakan ke alamat {school.name}, {school.address}, {school.city}, disertai faktur/nota resmi.
        </div>
        <div>
          <strong>Pembayaran:</strong> Melalui transfer/pembayaran bendahara setelah serah terima dinyatakan lengkap dan baik.
        </div>
      </div>

      <div className="signature-block grid grid-cols-2 gap-8 text-center text-[10pt] mt-10">
        <div>
          <div>Penerima Pesanan,</div>
          <div className="font-semibold">{tx.vendorName}</div>
          <div className="h-16" />
          <div className="font-bold underline">{tx.vendorOwner || '.......................'}</div>
        </div>
        <div>
          <div>Pejabat Pemesan,</div>
          <div>{school.signatories.kepsek.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.kepsek.name}</div>
          {school.signatories.kepsek.idNumber && (
            <div>
              {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 5. Invoice / Faktur Penyedia
export function TemplateInvoice({ tx, school }: TemplateProps) {
  const fin = getTransactionFinancials(tx);

  return (
    <div className="border border-slate-400 p-6">
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 mb-5">
        <div>
          <h2 className="text-[16pt] font-bold text-slate-900 uppercase">
            {tx.vendorName}
          </h2>
          {tx.vendorAddress && (
            <div className="text-[9.5pt] text-slate-700 mt-0.5">{tx.vendorAddress}</div>
          )}
          {tx.vendorNpwp && (
            <div className="text-[9pt] text-slate-600">NPWP: {tx.vendorNpwp}</div>
          )}
          {tx.vendorBank && (
            <div className="text-[9pt] text-slate-600">Rekening: {tx.vendorBank}</div>
          )}
        </div>
        <div className="text-right">
          <div className="text-[15pt] font-bold tracking-widest text-[#065F46]">
            INVOICE
          </div>
          <div className="text-[9.5pt] mt-1 tabular-nums">
            <div>No. Faktur: INV-{tx.receiptNumber.split('/')[0]}/{tx.fiscalYear}</div>
            <div>Tanggal: {formatTanggalIndo(tx.date)}</div>
            <div>Ref. Pesanan: {tx.orderNumber || '-'}</div>
          </div>
        </div>
      </div>

      <div className="mb-5 text-[10pt]">
        <div className="text-[8.5pt] uppercase font-bold text-slate-500">Ditagihkan Kepada:</div>
        <div className="font-bold text-[11pt]">{school.name}</div>
        <div>{school.address}, {school.city}</div>
        <div>NPSN: {school.npsn}</div>
      </div>

      <table className="w-full border-collapse border border-slate-800 text-[9.5pt] mb-5">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-800 px-2 py-2 w-10 text-center">No</th>
            <th className="border border-slate-800 px-3 py-2 text-left">Deskripsi Barang / Jasa</th>
            <th className="border border-slate-800 px-2 py-2 w-16 text-center">Qty</th>
            <th className="border border-slate-800 px-2 py-2 w-20 text-center">Satuan</th>
            <th className="border border-slate-800 px-3 py-2 w-32 text-right">Harga Satuan</th>
            <th className="border border-slate-800 px-3 py-2 w-32 text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {tx.items.map((it, idx) => (
            <tr key={it.id}>
              <td className="border border-slate-800 px-2 py-2 text-center">{idx + 1}</td>
              <td className="border border-slate-800 px-3 py-2">{it.name}</td>
              <td className="border border-slate-800 px-2 py-2 text-center">{it.qty}</td>
              <td className="border border-slate-800 px-2 py-2 text-center">{it.unit}</td>
              <td className="border border-slate-800 px-3 py-2 text-right">
                {formatRupiah(it.unitPrice)}
              </td>
              <td className="border border-slate-800 px-3 py-2 text-right">
                {formatRupiah(it.qty * it.unitPrice)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end mb-6">
        <table className="w-72 border-collapse text-[10pt] tabular-nums">
          <tbody>
            <tr>
              <td className="py-1 text-slate-700">Subtotal (Bruto)</td>
              <td className="py-1 text-right font-semibold">{formatRupiah(fin.bruto)}</td>
            </tr>
            {fin.totalTax > 0 && (
              <tr>
                <td className="py-1 text-slate-700">Estimasi Pajak Dipungut</td>
                <td className="py-1 text-right">({formatRupiah(fin.totalTax)})</td>
              </tr>
            )}
            <tr className="border-t-2 border-slate-900 font-bold text-[11pt]">
              <td className="py-2">TOTAL TAGIHAN</td>
              <td className="py-2 text-right">{formatRupiah(fin.bruto)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="border border-slate-300 bg-slate-50 px-3 py-2 text-[9.5pt] italic mb-8">
        Terbilang: {terbilang(fin.bruto)}
      </div>

      <div className="signature-block flex justify-between items-end text-[9.5pt] mt-10">
        <div className="max-w-xs text-slate-600">
          <div className="font-bold text-slate-800 mb-1">Status Pembayaran:</div>
          <div>{tx.paidStatus.toUpperCase()}{tx.paidDate ? ` · ${formatTanggalIndo(tx.paidDate)}` : ''}</div>
          {tx.vendorBank && <div className="mt-1">Tujuan Transfer: {tx.vendorBank}</div>}
        </div>
        <div className="text-center w-56">
          <div>Bekasi, {formatTanggalIndo(tx.date)}</div>
          <div className="font-semibold">{tx.vendorName}</div>
          <div className="h-16" />
          <div className="font-bold underline">{tx.vendorOwner || '.......................'}</div>
        </div>
      </div>
    </div>
  );
}

// 6. Berita Acara Serah Terima (BAST)
export function TemplateBast({ tx, school }: TemplateProps) {
  const isJasa = tx.procurementType === 'Jasa';

  return (
    <div>
      <KopSuratBlock school={school} />

      <div className="text-center mb-5">
        <h2 className="text-[12.5pt] font-bold uppercase underline">
          BERITA ACARA SERAH TERIMA {isJasa ? 'HASIL PEKERJAAN JASA' : 'BARANG'}
        </h2>
        <div className="text-[10pt] mt-0.5">Nomor: {tx.bastNumber || tx.receiptNumber}</div>
      </div>

      <p className="text-[10pt] text-justify leading-relaxed mb-3">
        Pada hari ini, tanggal <strong>{formatTanggalIndo(tx.date)}</strong>, bertempat di {school.name}, yang bertanda tangan di bawah ini:
      </p>

      <table className="w-full text-[10pt] mb-3 border-separate border-spacing-y-1">
        <tbody>
          <tr>
            <td className="w-8 font-bold align-top">1.</td>
            <td className="w-[26%] align-top">Nama</td>
            <td className="w-[3%] align-top">:</td>
            <td className="font-semibold">{tx.vendorOwner || tx.vendorName}</td>
          </tr>
          <tr>
            <td />
            <td>Perusahaan / Toko</td>
            <td>:</td>
            <td>{tx.vendorName}{tx.vendorAddress ? ` — ${tx.vendorAddress}` : ''}</td>
          </tr>
          <tr>
            <td />
            <td colSpan={3} className="italic text-slate-700">
              Selanjutnya disebut sebagai <strong>PIHAK KESATU</strong> (Yang Menyerahkan).
            </td>
          </tr>
          <tr>
            <td className="font-bold align-top pt-2">2.</td>
            <td className="pt-2">Nama</td>
            <td className="pt-2">:</td>
            <td className="font-semibold pt-2">{school.signatories.kepsek.name}</td>
          </tr>
          <tr>
            <td />
            <td>Jabatan</td>
            <td>:</td>
            <td>{school.signatories.kepsek.roleLabel} {school.name}</td>
          </tr>
          <tr>
            <td />
            <td colSpan={3} className="italic text-slate-700">
              Selanjutnya disebut sebagai <strong>PIHAK KEDUA</strong> (Yang Menerima).
            </td>
          </tr>
        </tbody>
      </table>

      <p className="text-[10pt] text-justify leading-relaxed mb-3">
        PIHAK KESATU telah menyerahkan kepada PIHAK KEDUA hasil {isJasa ? 'pekerjaan jasa' : 'pengadaan barang'} untuk kegiatan <strong>{tx.activityName}</strong> sesuai Pesanan Nomor {tx.orderNumber || tx.receiptNumber} dalam keadaan baik, cukup, dan sesuai spesifikasi sebagai berikut:
      </p>

      <table className="w-full border-collapse border border-slate-900 text-[9.5pt] mb-4">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-900 px-2 py-1.5 w-10 text-center">No</th>
            <th className="border border-slate-900 px-3 py-1.5 text-left">
              Uraian {isJasa ? 'Pekerjaan / Jasa' : 'Barang'}
            </th>
            <th className="border border-slate-900 px-2 py-1.5 w-20 text-center">Volume</th>
            <th className="border border-slate-900 px-2 py-1.5 w-20 text-center">Satuan</th>
            <th className="border border-slate-900 px-3 py-1.5 w-32 text-center">Kondisi</th>
          </tr>
        </thead>
        <tbody>
          {tx.items.map((it, idx) => (
            <tr key={it.id}>
              <td className="border border-slate-900 px-2 py-1.5 text-center">{idx + 1}</td>
              <td className="border border-slate-900 px-3 py-1.5">{it.name}</td>
              <td className="border border-slate-900 px-2 py-1.5 text-center tabular-nums">{it.qty}</td>
              <td className="border border-slate-900 px-2 py-1.5 text-center">{it.unit}</td>
              <td className="border border-slate-900 px-3 py-1.5 text-center">Baik / Sesuai</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="text-[10pt] text-justify leading-relaxed mb-8">
        Demikian Berita Acara Serah Terima ini dibuat dengan sebenarnya untuk dipergunakan sebagai kelengkapan administrasi pertanggungjawaban Dana BOSP Tahun Anggaran {tx.fiscalYear}.
      </p>

      <div className="signature-block grid grid-cols-2 gap-8 text-center text-[10pt] mt-8">
        <div>
          <div className="font-bold">PIHAK KESATU</div>
          <div>{tx.vendorName}</div>
          <div className="h-16" />
          <div className="font-bold underline">{tx.vendorOwner || '.......................'}</div>
        </div>
        <div>
          <div className="font-bold">PIHAK KEDUA</div>
          <div>{school.signatories.kepsek.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.kepsek.name}</div>
          {school.signatories.kepsek.idNumber && (
            <div>
              {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
            </div>
          )}
        </div>
      </div>

      <VerificationQrStamp tx={tx} school={school} />
    </div>
  );
}

// 7. Daftar Tanda Terima Honorarium (zig-zag signatures)
export function TemplateDaftarHonor({ tx, school }: TemplateProps) {
  const rows = tx.honorItems.map((hn) => {
    const bruto = hn.volume * hn.rate;
    const pph = tx.taxes.pph21Enabled ? Math.round((bruto * hn.pphPercent) / 100) : 0;
    return { ...hn, bruto, pph, netto: bruto - pph };
  });
  const totalBruto = rows.reduce((s, r) => s + r.bruto, 0);
  const totalPph = rows.reduce((s, r) => s + r.pph, 0);
  const totalNetto = rows.reduce((s, r) => s + r.netto, 0);

  return (
    <div>
      <KopSuratBlock school={school} />

      <div className="text-center mb-5">
        <h2 className="text-[12.5pt] font-bold uppercase underline">
          DAFTAR TANDA TERIMA HONORARIUM
        </h2>
        <div className="text-[10pt] mt-1">{tx.activityName}</div>
        <div className="text-[9.5pt] text-slate-700">
          {tx.fundingSource} · Tahap {tx.tahap} · TA {tx.fiscalYear} · No. Bukti: {tx.receiptNumber}
        </div>
      </div>

      <table className="w-full border-collapse border border-slate-900 text-[9pt] mb-4">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-900 px-2 py-2 w-8 text-center">No</th>
            <th className="border border-slate-900 px-2.5 py-2 text-left">Nama / Jabatan</th>
            <th className="border border-slate-900 px-2 py-2 text-center w-20">Volume</th>
            <th className="border border-slate-900 px-2 py-2 text-right w-24">Tarif</th>
            <th className="border border-slate-900 px-2 py-2 text-right w-24">Bruto</th>
            <th className="border border-slate-900 px-2 py-2 text-right w-20">PPh 21</th>
            <th className="border border-slate-900 px-2 py-2 text-right w-24">Diterima</th>
            <th className="border border-slate-900 px-2 py-2 text-center w-32" colSpan={2}>
              Tanda Tangan
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((r, i) => (
            <tr key={r.id} className="h-12">
              <td className="border border-slate-900 px-2 py-1 text-center">{i + 1}</td>
              <td className="border border-slate-900 px-2.5 py-1">
                <div className="font-semibold">{r.recipientName}</div>
                <div className="text-[8pt] text-slate-600">{r.roleTitle}</div>
              </td>
              <td className="border border-slate-900 px-2 py-1 text-center">
                {r.volume} {r.unitLabel}
              </td>
              <td className="border border-slate-900 px-2 py-1 text-right">
                {formatRupiah(r.rate)}
              </td>
              <td className="border border-slate-900 px-2 py-1 text-right">
                {formatRupiah(r.bruto)}
              </td>
              <td className="border border-slate-900 px-2 py-1 text-right">
                {formatRupiah(r.pph)}
              </td>
              <td className="border border-slate-900 px-2 py-1 text-right font-semibold">
                {formatRupiah(r.netto)}
              </td>
              <td className="border border-slate-900 px-1.5 py-1 text-[8pt] align-top w-16">
                {i % 2 === 0 ? `${i + 1}.` : ''}
              </td>
              <td className="border border-slate-900 px-1.5 py-1 text-[8pt] align-top w-16">
                {i % 2 === 1 ? `${i + 1}.` : ''}
              </td>
            </tr>
          ))}
          <tr className="bg-slate-100 font-bold">
            <td className="border border-slate-900 px-2 py-2 text-right" colSpan={4}>
              JUMLAH TOTAL
            </td>
            <td className="border border-slate-900 px-2 py-2 text-right">
              {formatRupiah(totalBruto)}
            </td>
            <td className="border border-slate-900 px-2 py-2 text-right">
              {formatRupiah(totalPph)}
            </td>
            <td className="border border-slate-900 px-2 py-2 text-right">
              {formatRupiah(totalNetto)}
            </td>
            <td className="border border-slate-900" colSpan={2} />
          </tr>
        </tbody>
      </table>

      <div className="text-[9.5pt] italic mb-8">
        <strong>Terbilang Netto:</strong> {terbilang(totalNetto)}
      </div>

      <div className="signature-block grid grid-cols-2 gap-8 text-center text-[10pt] mt-8">
        <div>
          <div>Mengetahui / Menyetujui,</div>
          <div>{school.signatories.kepsek.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.kepsek.name}</div>
          {school.signatories.kepsek.idNumber && (
            <div>
              {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
            </div>
          )}
        </div>
        <div>
          <div>Bekasi, {formatTanggalIndo(tx.paidDate || tx.date)}</div>
          <div>{school.signatories.bendahara.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.bendahara.name}</div>
        </div>
      </div>

      <VerificationQrStamp tx={tx} school={school} />
    </div>
  );
}

// 8. Surat Tugas & Bukti Tanda Terima SPPD
export function TemplateSppd({ tx, school }: TemplateProps) {
  const totalSppd = tx.sppdItems.reduce(
    (s, it) => s + it.transportCost + it.dailyAllowance + it.lodgingCost,
    0
  );

  return (
    <div>
      <KopSuratBlock school={school} />

      <div className="text-center mb-4">
        <h2 className="text-[12.5pt] font-bold uppercase underline">
          SURAT TUGAS & RINCIAN BIAYA PERJALANAN DINAS (SPPD)
        </h2>
        <div className="text-[10pt] mt-0.5">Nomor: {tx.sppdNumber || tx.receiptNumber}</div>
      </div>

      <p className="text-[10pt] leading-relaxed mb-3">
        Yang bertanda tangan di bawah ini, Kepala {school.name}, menugaskan nama-nama berikut untuk melaksanakan kegiatan <strong>{tx.activityName}</strong>:
      </p>

      <table className="w-full border-collapse border border-slate-900 text-[9.5pt] mb-5">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-900 px-2 py-1.5 w-8 text-center">No</th>
            <th className="border border-slate-900 px-2.5 py-1.5 text-left">Nama & Jabatan</th>
            <th className="border border-slate-900 px-2.5 py-1.5 text-left">Tujuan & Maksud</th>
            <th className="border border-slate-900 px-2.5 py-1.5 text-center w-36">Tanggal</th>
          </tr>
        </thead>
        <tbody>
          {tx.sppdItems.map((sp, i) => (
            <tr key={sp.id}>
              <td className="border border-slate-900 px-2 py-1.5 text-center">{i + 1}</td>
              <td className="border border-slate-900 px-2.5 py-1.5">
                <div className="font-semibold">{sp.personName}</div>
                <div className="text-[8.5pt] text-slate-600">{sp.position}</div>
              </td>
              <td className="border border-slate-900 px-2.5 py-1.5">
                <div className="font-semibold">{sp.destination}</div>
                <div className="text-[8.5pt] text-slate-700">{sp.purpose}</div>
              </td>
              <td className="border border-slate-900 px-2 py-1.5 text-center text-[8.5pt]">
                {formatTanggalIndo(sp.startDate)}
                {sp.endDate && sp.endDate !== sp.startDate ? ` s.d. ${formatTanggalIndo(sp.endDate)}` : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="font-bold text-[10pt] mb-2">
        RINCIAN & TANDA TERIMA BIAYA PERJALANAN DINAS
      </div>
      <table className="w-full border-collapse border border-slate-900 text-[9pt] mb-4">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-900 px-2 py-1.5 w-8 text-center">No</th>
            <th className="border border-slate-900 px-2.5 py-1.5 text-left">Nama Pelaksana</th>
            <th className="border border-slate-900 px-2 py-1.5 text-right">Transport</th>
            <th className="border border-slate-900 px-2 py-1.5 text-right">Uang Harian</th>
            <th className="border border-slate-900 px-2 py-1.5 text-right">Penginapan</th>
            <th className="border border-slate-900 px-2 py-1.5 text-right">Total</th>
            <th className="border border-slate-900 px-2 py-1.5 text-center w-24">Ttd</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {tx.sppdItems.map((sp, i) => {
            const sub = sp.transportCost + sp.dailyAllowance + sp.lodgingCost;
            return (
              <tr key={sp.id} className="h-11">
                <td className="border border-slate-900 px-2 py-1 text-center">{i + 1}</td>
                <td className="border border-slate-900 px-2.5 py-1 font-semibold">
                  {sp.personName}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-right">
                  {formatRupiah(sp.transportCost)}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-right">
                  {formatRupiah(sp.dailyAllowance)}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-right">
                  {formatRupiah(sp.lodgingCost)}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-right font-semibold">
                  {formatRupiah(sub)}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-[8pt] align-top">
                  {i + 1}.
                </td>
              </tr>
            );
          })}
          <tr className="bg-slate-100 font-bold">
            <td className="border border-slate-900 px-2.5 py-2 text-right" colSpan={5}>
              TOTAL BIAYA SPPD
            </td>
            <td className="border border-slate-900 px-2 py-2 text-right">
              {formatRupiah(totalSppd)}
            </td>
            <td className="border border-slate-900" />
          </tr>
        </tbody>
      </table>

      <div className="text-[9.5pt] italic mb-6">
        <strong>Terbilang:</strong> {terbilang(totalSppd)}
      </div>

      <div className="signature-block grid grid-cols-2 gap-8 text-center text-[10pt] mt-8">
        <div>
          <div>Mengetahui / Pemberi Tugas,</div>
          <div>{school.signatories.kepsek.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.kepsek.name}</div>
          {school.signatories.kepsek.idNumber && (
            <div>
              {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
            </div>
          )}
        </div>
        <div>
          <div>Bekasi, {formatTanggalIndo(tx.date)}</div>
          <div>{school.signatories.bendahara.roleLabel}</div>
          <div className="h-16" />
          <div className="font-bold underline">{school.signatories.bendahara.name}</div>
        </div>
      </div>

      <VerificationQrStamp tx={tx} school={school} />
    </div>
  );
}

// 9. Lembar Dokumentasi Kegiatan (2x2 photo grid)
export function TemplateDokumentasi({ tx, school }: TemplateProps) {
  const slots = [0, 1, 2, 3];

  return (
    <div>
      <KopSuratBlock school={school} />

      <div className="text-center mb-5">
        <h2 className="text-[12.5pt] font-bold uppercase underline">
          LEMBAR DOKUMENTASI KEGIATAN
        </h2>
        <div className="text-[10pt] mt-1 font-semibold">{tx.activityName}</div>
        <div className="text-[9.5pt] text-slate-600">
          No. Bukti: {tx.receiptNumber} · Tanggal: {formatTanggalIndo(tx.date)} · TA {tx.fiscalYear}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {slots.map((slotIdx) => {
          const ph = tx.photos[slotIdx];
          return (
            <div key={slotIdx} className="border border-slate-700 p-2 bg-white print-avoid-break">
              <div className="aspect-[4/3] bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden">
                {ph ? (
                  <img
                    src={ph.dataUrl}
                    alt={ph.caption || `Foto ${slotIdx + 1}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[9pt] text-slate-400 italic">
                    Slot Foto Dokumentasi #{slotIdx + 1}
                  </span>
                )}
              </div>
              <div className="mt-2 text-[8.5pt] text-slate-800 leading-snug min-h-[2.4em]">
                <strong>Foto {slotIdx + 1}:</strong>{' '}
                {ph ? ph.caption : 'Belum ada foto terlampir.'}
              </div>
            </div>
          );
        })}
      </div>

      <VerificationQrStamp tx={tx} school={school} />
    </div>
  );
}

// 10. SPTJM Kepala Sekolah (Periode / Rekap)
export function TemplateSptjm({
  school,
  fiscalYear,
  periodLabel,
  transactions,
}: {
  school: SchoolProfile;
  fiscalYear: number;
  periodLabel: string;
  transactions: Transaction[];
}) {
  const totalBruto = transactions.reduce(
    (s, tx) => s + getTransactionFinancials(tx).bruto,
    0
  );
  const totalPajak = transactions.reduce(
    (s, tx) => s + getTransactionFinancials(tx).totalTax,
    0
  );
  const totalNetto = transactions.reduce(
    (s, tx) => s + getTransactionFinancials(tx).netto,
    0
  );

  return (
    <div>
      <KopSuratBlock school={school} />

      <div className="text-center mb-5">
        <h2 className="text-[12.5pt] font-bold uppercase underline">
          SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK (SPTJM)
        </h2>
        <div className="text-[10pt] mt-0.5">
          Periode: {periodLabel} · Tahun Anggaran {fiscalYear}
        </div>
      </div>

      <p className="text-[10pt] mb-3">Yang bertanda tangan di bawah ini:</p>
      <table className="w-full text-[10pt] mb-4 border-separate border-spacing-y-1">
        <tbody>
          <tr>
            <td className="w-[28%] font-semibold">Nama</td>
            <td className="w-[3%]">:</td>
            <td>{school.signatories.kepsek.name}</td>
          </tr>
          <tr>
            <td className="font-semibold">NIY / Identitas</td>
            <td>:</td>
            <td>{school.signatories.kepsek.idNumber || '-'}</td>
          </tr>
          <tr>
            <td className="font-semibold">Jabatan</td>
            <td>:</td>
            <td>{school.signatories.kepsek.roleLabel} {school.name}</td>
          </tr>
          <tr>
            <td className="font-semibold">NPSN</td>
            <td>:</td>
            <td>{school.npsn}</td>
          </tr>
          <tr>
            <td className="font-semibold">Alamat Sekolah</td>
            <td>:</td>
            <td>{school.address}, {school.city}</td>
          </tr>
        </tbody>
      </table>

      <p className="text-[10pt] text-justify leading-relaxed mb-3">
        Dengan ini menyatakan dengan sesungguhnya bahwa saya bertanggung jawab penuh atas kebenaran formal dan material dari seluruh penggunaan dan pertanggungjawaban Dana BOSP periode <strong>{periodLabel} Tahun Anggaran {fiscalYear}</strong> dengan rincian rekapitulasi sebagai berikut:
      </p>

      <table className="w-full border-collapse border border-slate-900 text-[9.5pt] mb-4 tabular-nums">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-900 px-2 py-1.5 w-8 text-center">No</th>
            <th className="border border-slate-900 px-2.5 py-1.5 text-left">No. Bukti & Tanggal</th>
            <th className="border border-slate-900 px-2.5 py-1.5 text-left">Uraian Kegiatan</th>
            <th className="border border-slate-900 px-2 py-1.5 text-right w-28">Bruto</th>
            <th className="border border-slate-900 px-2 py-1.5 text-right w-24">Pajak</th>
            <th className="border border-slate-900 px-2 py-1.5 text-right w-28">Netto</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx, idx) => {
            const fin = getTransactionFinancials(tx);
            return (
              <tr key={tx.id}>
                <td className="border border-slate-900 px-2 py-1 text-center">{idx + 1}</td>
                <td className="border border-slate-900 px-2.5 py-1 text-[8.5pt]">
                  <div>{tx.receiptNumber}</div>
                  <div className="text-slate-600">{formatTanggalIndo(tx.date)}</div>
                </td>
                <td className="border border-slate-900 px-2.5 py-1">
                  {tx.activityName}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-right">
                  {formatRupiah(fin.bruto)}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-right">
                  {formatRupiah(fin.totalTax)}
                </td>
                <td className="border border-slate-900 px-2 py-1 text-right">
                  {formatRupiah(fin.netto)}
                </td>
              </tr>
            );
          })}
          <tr className="bg-slate-100 font-bold">
            <td className="border border-slate-900 px-2.5 py-2 text-right" colSpan={3}>
              TOTAL REALISASI PERIODE INI
            </td>
            <td className="border border-slate-900 px-2 py-2 text-right">
              {formatRupiah(totalBruto)}
            </td>
            <td className="border border-slate-900 px-2 py-2 text-right">
              {formatRupiah(totalPajak)}
            </td>
            <td className="border border-slate-900 px-2 py-2 text-right">
              {formatRupiah(totalNetto)}
            </td>
          </tr>
        </tbody>
      </table>

      <p className="text-[10pt] text-justify leading-relaxed mb-3">
        Total nilai realisasi sebesar <strong>{formatRupiah(totalBruto)}</strong> (<em>{terbilang(totalBruto)}</em>) telah dipergunakan sesuai ketentuan petunjuk teknis Dana BOSP, dan seluruh bukti pengeluaran asli disimpan secara tertib di satuan pendidikan untuk keperluan pemeriksaan sewaktu-waktu.
      </p>

      <p className="text-[10pt] text-justify leading-relaxed mb-6">
        Apabila di kemudian hari terdapat ketidaksesuaian atau kerugian negara akibat kesalahan dalam pengelolaan dana dimaksud, saya bersedia mempertanggungjawabkannya sesuai peraturan perundang-undangan yang berlaku.
      </p>

      <div className="signature-block flex justify-end text-center text-[10pt] mt-8">
        <div className="w-72">
          <div>Bekasi, {formatTanggalIndo(`${fiscalYear}-12-20`)}</div>
          <div>Yang Membuat Pernyataan,</div>
          <div>{school.signatories.kepsek.roleLabel}</div>
          <div className="h-16 flex items-center justify-center">
            <span className="text-[8pt] text-slate-400 italic border border-dashed border-slate-400 px-2 py-1">
              Meterai Rp 10.000
            </span>
          </div>
          <div className="font-bold underline">{school.signatories.kepsek.name}</div>
          {school.signatories.kepsek.idNumber && (
            <div>
              {school.signatories.kepsek.idLabel} {school.signatories.kepsek.idNumber}
            </div>
          )}
        </div>
      </div>

      <div className="signature-block grid grid-cols-2 gap-8 text-center text-[9.5pt] mt-8 pt-4 border-t border-slate-200">
        <div>
          <div>Mengetahui,</div>
          <div>{school.signatories.komite.roleLabel}</div>
          <div className="h-14" />
          <div className="font-bold underline">{school.signatories.komite.name}</div>
        </div>
        <div>
          <div>Mengetahui,</div>
          <div>{school.signatories.yayasan.roleLabel}</div>
          <div className="h-14" />
          <div className="font-bold underline">{school.signatories.yayasan.name}</div>
        </div>
      </div>
    </div>
  );
}

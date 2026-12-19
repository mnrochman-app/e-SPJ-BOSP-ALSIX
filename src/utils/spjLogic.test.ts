import test from 'node:test';
import assert from 'node:assert/strict';
import {
  terbilang,
  formatRupiah,
  formatNumber,
  formatTanggalIndo,
  generateDocNumber,
  calculateTaxBreakdown,
  calculateTransactionBruto,
  parseDelimitedTable,
  parseNumericString,
  inferSpendingCategory,
  autoMatchArkasColumns,
  validateSimBospJson,
  validateBackupJson,
  getRomanMonth,
} from './spjLogic';

test('parseNumericString normalizes Indonesian and international Rupiah formats', () => {
  assert.equal(parseNumericString('Rp 1.500.000,00'), 1500000);
  assert.equal(parseNumericString('Rp 2.750.000'), 2750000);
  assert.equal(parseNumericString('1,500,000.00'), 1500000);
  assert.equal(parseNumericString('125000'), 125000);
  assert.equal(parseNumericString(450000), 450000);
});

test('inferSpendingCategory maps exact kode rekening rules accurately', () => {
  assert.equal(inferSpendingCategory('', '5.1.02.02.01.0013'), 'Belanja Pegawai');
  assert.equal(inferSpendingCategory('', '5.2.02.10.01.0002'), 'Belanja Modal');
  assert.equal(inferSpendingCategory('', '5.1.02.01.01.0024'), 'Belanja Barang & Jasa');
});

test('validateSimBospJson parses 4-key SIM-BOSP ALSIX format with aliases, dedupe, and pagu fallback', () => {
  assert.equal(validateSimBospJson(null).ok, false);

  const payload = {
    profil_sekolah: {
      nama_sekolah: 'SMP Islam Al Azhar 6 Bekasi',
      npsn: '20222930',
      tahun_anggaran: 2027,
      jumlah_siswa: 200,
      satuan_biaya_bosp: 1150000,
      penandatangan: {
        kepala_sekolah: { nama: 'Moch. Nur Rochman, S.Pd', niy: '107000905' },
        bendahara_bosp: { nama: 'Ratna Sari, S.E, M.MSi' },
      },
    },
    data_rapat_rkas: { tanggal_rapat: '2026-11-15', nomor_berita_acara: 'BA-01/RKAS/2026' },
    rapor_pendidikan: { literasi: 'Baik', numerasi: 'Sedang' },
    pemetaan_rkas_bosp_2027: [
      {
        id_program: 'PRG-001',
        kode_rek: '5.1.02.02.01.0013',
        standar_snp: '4. Pengembangan Pendidik & Tendik',
        komponen_bosp: 'Pembayaran Honor',
        program_kegiatan: 'Honor Pembinaan OSN',
        uraian: 'Honor Pembimbing Matematika',
        vol: 4,
        unit: 'Sesi',
        harga: 'Rp 300.000,00',
        tahap_pencairan: 'Tahap 1',
        dana: 'BOSP Reguler',
        bulan_rencana: '2027-02',
        mode_spj_default: 'honorarium',
        ringkasan_keputusan: 'Disetujui dalam rapat RKAS',
      },
      {
        id_program: 'PRG-002',
        kode_rekening: '5.2.05.01.01.0001',
        nama_kegiatan: 'Pengadaan Buku Perpustakaan',
        total_anggaran: 'Rp 3.800.000,00',
        qty: 40,
        satuan: 'Eks',
        periode: 'Tahap 2',
        sumber_dana: 'BOSP Kinerja',
        bulan_rencana: '2027-08',
      },
    ],
  };

  const res = validateSimBospJson(payload, ['PRG-001']);
  assert.equal(res.ok, true);
  assert.equal(res.profileSync?.paguTotalBosp, 230000000);
  assert.equal(res.items?.length, 2);
  assert.equal(res.items?.[0].isDuplicate, true);
  assert.equal(res.items?.[0].category, 'Belanja Pegawai');
  assert.equal(res.items?.[0].date, '2027-02-01');
  assert.equal(res.items?.[0].totalBruto, 1200000);
  assert.equal(res.items?.[0].mode, 'honorarium');

  assert.equal(res.items?.[1].isDuplicate, false);
  assert.equal(res.items?.[1].category, 'Belanja Modal');
  assert.equal(res.items?.[1].fundingSource, 'BOSP Kinerja');
  assert.equal(res.items?.[1].tahap, 2);
  assert.equal(res.items?.[1].date, '2027-08-01');
  assert.equal(res.items?.[1].unitPrice, 95000);

  assert.equal(validateBackupJson({ foo: 'bar' }).ok, false);
});

test('autoMatchArkasColumns matches case-insensitive headers accurately', () => {
  const headers = [
    'no. bukti',
    'tgl',
    'KODE REKENING',
    'Kode Kegiatan',
    'Uraian Kegiatan',
    'VOLUME',
    'satuan',
    'Harga Satuan',
    'TOTAL',
    'Jenis Belanja',
    'tahap',
    'SUMBER DANA',
  ];
  const map = autoMatchArkasColumns(headers);
  assert.equal(map.receiptNumber, 0);
  assert.equal(map.date, 1);
  assert.equal(map.accountCode, 2);
  assert.equal(map.kodeKegiatan, 3);
  assert.equal(map.activity, 4);
  assert.equal(map.qty, 5);
  assert.equal(map.unit, 6);
  assert.equal(map.unitPrice, 7);
  assert.equal(map.total, 8);
  assert.equal(map.category, 9);
  assert.equal(map.tahap, 10);
  assert.equal(map.fundingSource, 11);
});

test('terbilang handles zero, belasan, seratus, seribu, jutaan, and miliaran', () => {
  assert.equal(terbilang(0), 'Nol Rupiah');
  assert.equal(terbilang(11), 'Sebelas Rupiah');
  assert.equal(terbilang(100), 'Seratus Rupiah');
  assert.equal(terbilang(115), 'Seratus Lima Belas Rupiah');
  assert.equal(terbilang(1000), 'Seribu Rupiah');
  assert.equal(terbilang(1500), 'Seribu Lima Ratus Rupiah');
  assert.equal(terbilang(1500000), 'Satu Juta Lima Ratus Ribu Rupiah');
  assert.equal(terbilang(2111250), 'Dua Juta Seratus Sebelas Ribu Dua Ratus Lima Puluh Rupiah');
  assert.equal(terbilang(1250000000), 'Satu Miliar Dua Ratus Lima Puluh Juta Rupiah');
});

test('formatRupiah uses dot thousands separators consistently', () => {
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(1500000), '1.500.000');
  assert.equal(formatRupiah(1500000), 'Rp 1.500.000');
  assert.equal(formatRupiah(-250000), '-Rp 250.000');
});

test('formatTanggalIndo and getRomanMonth format dates cleanly', () => {
  assert.equal(getRomanMonth(1), 'I');
  assert.equal(getRomanMonth(2), 'II');
  assert.equal(getRomanMonth(12), 'XII');
  assert.equal(formatTanggalIndo('2027-02-15'), '15 Februari 2027');
});

test('generateDocNumber substitutes custom tokens accurately', () => {
  const res = generateDocNumber(
    '{NO}/SPJ-BOSP/SMPIA6/{BLN_ROMAWI}/{TAHUN}',
    7,
    '2027-03-10',
    1
  );
  assert.equal(res, '007/SPJ-BOSP/SMPIA6/III/2027');
});

test('calculateTransactionBruto handles barang_jasa, honorarium, and sppd', () => {
  const barang = calculateTransactionBruto({
    mode: 'barang_jasa',
    items: [
      { id: '1', name: 'Kertas A4', qty: 10, unit: 'Rim', unitPrice: 55000 },
      { id: '2', name: 'Tinta', qty: 2, unit: 'Botol', unitPrice: 125000 },
    ],
    honorItems: [],
    sppdItems: [],
  });
  assert.equal(barang, 800000);

  const honor = calculateTransactionBruto({
    mode: 'honorarium',
    items: [],
    honorItems: [
      { id: 'h1', recipientName: 'A', roleTitle: 'Narasumber', volume: 2, unitLabel: 'Jam', rate: 300000, pphPercent: 5 },
      { id: 'h2', recipientName: 'B', roleTitle: 'Moderator', volume: 1, unitLabel: 'Kali', rate: 250000, pphPercent: 5 },
    ],
    sppdItems: [],
  });
  assert.equal(honor, 850000);

  const sppd = calculateTransactionBruto({
    mode: 'sppd',
    items: [],
    honorItems: [],
    sppdItems: [
      {
        id: 's1',
        personName: 'C',
        position: 'Guru',
        destination: 'Bekasi',
        startDate: '2027-04-02',
        endDate: '2027-04-02',
        purpose: 'Rakor',
        transportCost: 150000,
        dailyAllowance: 200000,
        lodgingCost: 0,
      },
    ],
  });
  assert.equal(sppd, 350000);
});

test('calculateTaxBreakdown computes PPN, PPh 21, PPh 22, PPh 23 and netto', () => {
  const res = calculateTaxBreakdown(1000000, {
    ppnEnabled: true,
    ppnPercent: 11,
    pph21Enabled: false,
    pph21Percent: 5,
    pph22Enabled: true,
    pph22Percent: 1.5,
    pph23Enabled: false,
    pph23Percent: 2,
  });
  assert.equal(res.ppn, 110000);
  assert.equal(res.pph22, 15000);
  assert.equal(res.totalTax, 125000);
  assert.equal(res.netto, 875000);
});

test('parseDelimitedTable parses TSV and quoted CSV rows', () => {
  const tsv = 'No\tUraian\tTotal\n001\tKertas A4\t550000';
  const rows = parseDelimitedTable(tsv);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][1], 'Kertas A4');

  const csv = 'No,Uraian,Total\n001,"Kertas, A4",550000';
  const csvRows = parseDelimitedTable(csv);
  assert.equal(csvRows[1][1], 'Kertas, A4');
});

test('validateSimBospJson and validateBackupJson reject bad payloads and accept valid ones', () => {
  assert.equal(validateSimBospJson(null).ok, false);
  const validSim = validateSimBospJson({
    tahunAnggaran: 2027,
    items: [
      {
        kodeRekening: '5.1.02.01.01.0024',
        kategori: 'Belanja Barang & Jasa',
        namaKegiatan: 'Pengadaan ATK',
        uraian: 'Kertas HVS A4',
        volume: 20,
        satuan: 'Rim',
        hargaSatuan: 55000,
      },
    ],
  });
  assert.equal(validSim.ok, true);
  assert.equal(validSim.items?.length, 1);
  assert.equal(validSim.items?.[0].unitPrice, 55000);

  assert.equal(validateBackupJson({ foo: 'bar' }).ok, false);
});

test('validateSimBospJson parses real backup-sim-bosp-alsix JSON file accurately', async () => {
  const fs = await import('node:fs');
  const raw = JSON.parse(
    fs.readFileSync(
      'public/assets/aistudio/backup-sim-bosp-alsix-2026-12-18__1__e13f133b.json',
      'utf8'
    )
  );
  const res = validateSimBospJson(raw);
  assert.equal(res.ok, true);
  assert.equal(res.fiscalYear, 2027);
  assert.equal(res.profileSync?.schoolName, 'SMP Islam Al Azhar 6 Bekasi');
  assert.equal(res.profileSync?.npsn, '20222930');
  assert.equal(res.profileSync?.paguTotalBosp, 250480000);
  assert.equal(res.profileSync?.signatories?.kepsek?.idLabel, 'NIY.');
  assert.equal(res.profileSync?.signatories?.kepsek?.idNumber, '107000905');
  assert.equal(res.items?.length, 11);

  const sumTotal = (res.items || []).reduce((acc, it) => acc + it.totalBruto, 0);
  assert.equal(sumTotal, 250480000);

  const rk4 = res.items?.find((i) => i.refProgramId === 'rk-4');
  assert.equal(rk4?.category, 'Belanja Barang & Jasa');
  assert.equal(rk4?.accountCode, '5.1.02.01.01.0024');

  const rk11 = res.items?.find((i) => i.refProgramId === 'rk-11');
  assert.equal(rk11?.category, 'Belanja Pegawai');
  assert.equal(rk11?.mode, 'honorarium');

  const rk27 = res.items?.find((i) => i.refProgramId === 'rk-27');
  assert.equal(rk27?.tahap, 2);
  assert.equal(rk27?.date, '2027-07-01');

  const rk28 = res.items?.find((i) => i.refProgramId === 'rk-28');
  assert.equal(rk28?.accountCode, '5.1.02.01.01.0026');
  assert.equal(rk28?.category, 'Belanja Barang & Jasa');
  assert.equal(rk28?.tahap, 2);
  assert.equal(rk28?.date, '2027-11-01');
});

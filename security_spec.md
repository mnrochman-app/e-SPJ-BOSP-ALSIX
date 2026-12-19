# Security Specification — e-SPJ BOSP ALSIX (Firestore)

## 1. Data Invariants
1. **Default-Deny & Verified Identity**: Semua akses ditolak secara default. Semua operasi baca/tulis mewajibkan `request.auth != null && request.auth.token.email_verified == true`.
2. **Role-Based Access Control (RBAC) Tanpa Self-Escalation**:
   - Admin awal (*bootstrapped admin*) adalah `mnrochman@gmail.com` dengan `email_verified == true`.
   - Pengguna baru yang login Google tanpa undangan `approvedEmails/{emailKey}` hanya dapat mendaftarkan `members/{uid}` dengan `role == 'pending'` (tidak memiliki akses ke data sekolah).
   - Pengguna tidak dapat mengubah field `role`, `uid`, atau `email` miliknya sendiri setelah dibuat.
3. **PII Isolation (`members` & `approvedEmails`)**:
   - Dokumen `members/{uid}` hanya dapat dibaca (`get`) oleh pemilik (`request.auth.uid == uid`) atau Admin. Operasi `list` hanya untuk Admin.
   - Dokumen `approvedEmails/{emailKey}` hanya dapat dibaca (`get`) oleh Admin atau pemilik email yang cocok dan terverifikasi.
4. **Master Gate & Immutability**:
   - Seluruh subkoleksi di bawah `/schools/{schoolId}` memeriksa keberadaan parent `/schools/{schoolId}` dan mencocokkan `schoolId` dengan path wildcard.
   - Field `ownerId`, `createdBy`, `createdAt`, dan `schoolId` bersifat immutable setelah dibuat.
   - `createdAt == request.time` saat `create`, dan `updatedAt == request.time` saat `create`/`update`.
5. **Terminal State Locking (SPJ Disetujui & Terkunci)**:
   - Transaksi dengan `status == 'disetujui'` tidak dapat diubah atau dihapus oleh `bendahara` biasa; hanya `kepsek` atau `admin` yang berwenang membuka kembali kunci atau mengoreksi status.
6. **Strict Keys & ID Hardening**:
   - Semua path ID divalidasi dengan `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128`).
   - Semua pembuatan dokumen memverifikasi `hasAll(...)` dan `hasOnly(...)`. Semua pembaruan memverifikasi `affectedKeys().hasOnly(...)` dan tetap melewati fungsi `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read** ke `/schools/smpia6-bekasi/transactions/tx-1` → `PERMISSION_DENIED`.
2. **Unverified email spoof**: `token.email == 'mnrochman@gmail.com'` tetapi `email_verified == false` → `PERMISSION_DENIED`.
3. **Self-assigned admin**: User baru membuat `members/{uid}` dengan `{ role: 'admin' }` tanpa undangan `approvedEmails` → `PERMISSION_DENIED`.
4. **Role escalation on update**: User `bendahara` mengubah `members/{uid}.role` menjadi `'admin'` → `PERMISSION_DENIED`.
5. **PII cross-user scrape**: User A melakukan `get` pada `members/{uidB}` atau `list` pada `/members` → `PERMISSION_DENIED`.
6. **Pending user workspace access**: User dengan `role == 'pending'` membaca `/schools/smpia6-bekasi` atau subkoleksi `transactions` → `PERMISSION_DENIED`.
7. **Shadow/ghost field injection**: Membuat transaksi dengan field tambahan `{ isAdminVerified: true }` → `PERMISSION_DENIED`.
8. **ID poisoning**: Membuat dokumen dengan ID 200+ karakter atau karakter khusus `../bad$id` → `PERMISSION_DENIED`.
9. **Spoofed timestamp**: Membuat transaksi dengan `createdAt` dari masa lalu (bukan `request.time`) → `PERMISSION_DENIED`.
10. **Immutable field tampering**: Mengubah `createdBy` atau `schoolId` saat update transaksi → `PERMISSION_DENIED`.
11. **Bendahara altering locked SPJ**: User `bendahara` mengupdate atau menghapus transaksi yang sudah berstatus `status == 'disetujui'` → `PERMISSION_DENIED`.
12. **Blanket list query without scope**: Query `list` pada `transactions` tanpa klausa `where('schoolId', '==', 'smpia6-bekasi')` (atau oleh user non-member) → `PERMISSION_DENIED`.

# Security Specification — SiAjar AI Firestore Rules

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Dokumen `/users/{userId}` hanya boleh dibaca (`get`) oleh pemilik terverifikasi (`request.auth.uid == userId`) atau Admin Pembuat (`isAdmin()`). Daftar pengguna (`list` pada `/users`) dibatasi ketat hanya untuk `isAdmin()` dan tidak pernah terbuka bagi pengguna biasa.
2. **Bootstrapped Creator Admin**: `isAdmin()` memverifikasi `request.auth != null && request.auth.token.email_verified == true` serta mencocokkan email pembuat aplikasi (`awaludinfadilah309@gmail.com`) atau keberadaan dokumen pada `/admins/$(request.auth.uid)`.
3. **Global App Config Protection**: Dokumen `/app_config/global` hanya boleh dibaca secara `get` (non-PII) dan hanya boleh dibuat/diperbarui oleh `isAdmin()` dengan validasi field dan timestamp server `request.time`.
4. **Master Gate pada Dokumen Tersimpan**: Subkoleksi `/users/{userId}/documents/{docId}` hanya boleh diakses jika `userId == request.auth.uid`, dan dokumen induk `/users/{userId}` wajib ada.
5. **Anti-Update-Gap & Bounded Arrays**: Seluruh penulisan memvalidasi tipe, batas panjang string, enum, array terikat (`<= 5` / `<= 8`), `keys().hasAll/hasOnly`, dan `affectedKeys().hasOnly`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write pada `/users/uid1` atau `/admins/uid1`.
2. User biasa mencoba menulis atau memodifikasi `/app_config/global` untuk mengaktifkan mode pemeliharaan palsu.
3. User biasa mencoba mendaftarkan dirinya sendiri ke `/admins/{uid}` (self-assigned privilege escalation).
4. User dengan `email: 'awaludinfadilah309@gmail.com'` tetapi `email_verified == false` mencoba akses admin.
5. User A membaca profil user B (`/users/uidB`) atau memanggil `list` `/users`.
6. Shadow Update pada `/users/uidA` menyisipkan field liar `isAdmin: true`.
7. Identity Spoofing saat `create` `/users/uidA` dengan `ownerId: 'uidB'`.
8. Memodifikasi `createdAt` atau `ownerId` saat `update`.
9. Mengirim timestamp palsu yang bukan `request.time`.
10. Mengirim `jenjang: 'UNIVERSITAS'` atau `alokasiJp: 99999`.
11. Mengirim `dimensiProfil` dengan > 8 item.
12. Mengirim ID dokumen `docId` > 128 karakter atau karakter ilegal.

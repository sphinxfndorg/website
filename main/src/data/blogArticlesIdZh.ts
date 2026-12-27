import type { BlogArticle } from './blog';

export type LocalizedSections = BlogArticle['sections'];

export const BLOG_SECTIONS_ID: Record<string, LocalizedSections> = {
  'post-quantum-signature-architecture-sphincs-and-spxhash': [
    {
      heading: 'Horizon Ancaman yang Dihadapi Buku Besar Klasik',
      paragraphs: [
        'Sebagian besar blockchain produksi saat ini masih bergantung pada tanda tangan digital kurva eliptik seperti ECDSA (secp256k1) atau EdDSA (Ed25519). Meskipun ringkas dan cepat pada prosesor modern, keduanya bertumpu pada masalah logaritma diskrit kurva eliptik. Algoritma Shor membuktikan bahwa komputer kuantum toleran kesalahan yang cukup besar dapat memulihkan kunci privat langsung dari kunci publik yang terekspos, sehingga merusak otoritas tanda tangan secara retroaktif atas identitas jangka panjang dan perbendaharaan yang tidak aktif.',
        'Bahkan sebelum mesin kuantum toleran kesalahan terwujud, infrastruktur yang dirancang untuk kedaulatan digital lintas dekade tidak dapat menunda migrasi kriptografi. Setiap pengenal yang ditujukan untuk mengikat kepengarangan, kontrak, dan cadangan selama dua puluh atau tiga puluh tahun harus mengasumsikan bahwa asumsi kekerasan klasik hari ini akan ditantang selama masa hidup catatan yang dilindunginya.',
      ],
    },
    {
      heading: 'Mengevaluasi Lanskap Tanda Tangan Pasca-Kuantum',
      paragraphs: [
        'Memilih skema tanda tangan untuk protokol layer-one bukan sekadar memilih angka tolok ukur terkecil. Keputusan ini menuntut penimbangan kematangan asumsi matematis, keamanan operasional terhadap kesalahan penggunaan ulang state, latensi penandatanganan, dan biaya bandwidth di seluruh jaringan validator yang tersebar secara global.',
        'Tim rekayasa inti membandingkan empat keluarga utama sebelum menstandarkan lapisan protokol pada SPHINCS+:',
      ],
      codeBlock: `Keluarga Skema       | Asumsi Inti                 | Kebutuhan State   | Profil Kunci / Tanda Tangan
---------------------+-----------------------------+-------------------+-------------------------------------
ECDSA / EdDSA        | Logaritma Diskrit Eliptik   | Stateless         | Sangat kecil (~64 B), rentan kuantum
XMSS / LMS           | Hanya Hash Kriptografis     | Stateful (indeks!)| Ringkas, risiko fatal pakai ulang
ML-DSA / Falcon      | Kekerasan Lattice Terstruktur| Stateless        | Sedang (~2–5 KB), matematika baru
SPHINCS+ (SLH-DSA)   | Hanya Hash Kriptografis     | Stateless         | Lebih besar (~8–50 KB), risiko minimal`,
    },
    {
      heading: 'Mengapa Stateless Mengungguli Tanda Tangan Hash Stateful',
      paragraphs: [
        'Skema berbasis hash stateful seperti XMSS dan LMS menghasilkan tanda tangan ringkas dengan menandatangani setiap pesan menggunakan indeks daun sekali pakai yang selalu dinaikkan secara ketat. Model tersebut bekerja baik di dalam modul keamanan perangkat keras (HSM) yang terkontrol, tetapi sangat tidak pemaaf bagi pengguna sehari-hari dan node terdesentralisasi. Memulihkan cadangan dompet lama, mengkloning mesin virtual, atau menyinkronkan kunci di dua laptop dapat secara tidak sengaja memakai ulang indeks daun—segera membocorkan cukup materi rahasia untuk memalsukan tanda tangan sembarang.',
        'SPHINCS+ menghilangkan seluruh kelas kegagalan katastropik tersebut. Setiap tanda tangan menarik keacakan baru ke dalam hypertree dari instans Few-Time Signature (FORS) dan Winternitz One-Time Signature (WOTS+) tanpa perlu menyimpan atau menyinkronkan penghitung yang berubah di disk. Pengguna dapat memulihkan cadangan dingin dengan aman, menandatangani secara offline di dalam vault air-gapped, atau melakukan pemulihan pada perangkat pengganti tanpa risiko kompromi diri matematis.',
      ],
    },
    {
      heading: 'Mengapa Asumsi Berbasis Hash Menjadi Jangkar Kepercayaan Jangka Panjang',
      paragraphs: [
        'Skema berbasis lattice seperti ML-DSA (Dilithium) dan Falcon adalah opsi pasca-kuantum terstandar yang kuat dengan ukuran tanda tangan lebih kecil, dan berperan penting dalam enkapsulasi kunci hibrida di seluruh ekosistem. Namun, keamanannya bergantung pada masalah lattice terstruktur yang telah melalui lebih sedikit dekade kajian kriptanalisis dibanding fungsi hash kriptografis simetris.',
        'Sebaliknya, SPHINCS+ bertumpu secara ketat pada asumsi konservatif tentang fungsi hash: ketahanan preimage, ketahanan second-preimage, dan ketahanan kolisi. Jika fungsi hash sampai berhasil dipatahkan pada tingkat tersebut, hampir seluruh infrastruktur keamanan modern—termasuk pohon Merkle, header blok, integritas TLS, dan checksum perangkat lunak—juga memerlukan penggantian darurat. Memilih SPHINCS+ menyelaraskan lapisan tanda tangan Sphinx Chain dengan asumsi paling teruji yang tersedia saat ini.',
      ],
    },
    {
      heading: 'SpxHash Hibrida: Melindungi dari Risiko Primitif Tunggal',
      paragraphs: [
        'Untuk memperkuat margin hashing terhadap kriptanalisis klasik maupun percepatan pencarian kuantum kuadratik Grover, Sphinx mendefinisikan SpxHash—konstruksi hibrida yang menggabungkan SHAKE256 (fungsi output extensible berbasis sponge dari keluarga Keccak/SHA-3) dengan SHA-512/256 (konstruksi Merkle–Damgård dari keluarga SHA-2).',
        'Karena SHAKE256 dan SHA-512/256 mengandalkan permutasi internal dan garis keturunan desain yang berbeda, kelemahan struktural pada satu keluarga saja tidak meruntuhkan digest. Digest 32-byte yang dihasilkan masuk dengan rapi ke dalam format alamat identitas berdaulat SPIF yang dapat diverifikasi manusia.',
      ],
      codeBlock: `// Alur digest konseptual di Lapisan Kriptografi Sphinx
Kunci Publik SPHINCS+
  -> Cabang digest SHAKE256
  -> Cabang digest SHA-512/256
  -> SpxHash(SHAKE256 || SHA-512/256) -> Digest 32-byte -> Alamat SPIF`,
    },
    {
      heading: 'Merancang di Sekitar Ukuran Tanda Tangan yang Lebih Besar',
      paragraphs: [
        'Tidak ada pilihan kriptografi yang gratis. SPHINCS+ menukar ukuran tanda tangan dan siklus CPU penandatanganan demi operasi stateless serta keamanan konservatif berbasis hash saja. Memasang tanda tangan 8 KB hingga 50 KB secara paksa ke blockchain lama yang dirancang untuk ECDSA 64-byte akan menciptakan kemacetan propagasi parah, pesan gossip yang membengkak, dan finalitas blok yang tidak terduga.',
        'Sphinx Chain memperhitungkan jejak SPHINCS+ langsung di dalam lapisan jaringan dan konsensus Go miliknya. Pembingkaian pesan, buffer propagasi P2P, validasi pool transaksi, dan ukuran blok PBFT dirancang sejak Fase 0 dengan payload pasca-kuantum sebagai pertimbangan utama. Secara paralel, sesi pertukaran kunci pada lapisan perpesanan mengadopsi Kyber768 + X25519 hibrida sehingga kerahasiaan tetap ringan sementara keaslian tanda tangan tetap berbasis hash yang konservatif.',
      ],
    },
    {
      heading: 'Pemisahan Cakupan: Protokol Chain vs. Autentikasi Portal Web',
      paragraphs: [
        'Komunikasi rekayasa yang jelas juga berarti menyatakan secara jujur di mana SPHINCS+ digunakan hari ini dan di mana belum digunakan. SPHINCS+ dan SpxHash berada pada protokol Sphinx Chain, identitas, serta kriptografi Desktop Wallet / Vault mendatang yang ditulis dalam Go. Portal investor dan admin berbasis web menggunakan kontrol keamanan web standar—Google Sign-In, frasa sandi entropi tinggi yang dilindungi HMAC-SHA-256 dengan pepper sisi server, kode sekali pakai berbasis waktu (TOTP), serta kode pemulihan entropi tinggi—bukan mengklaim verifikasi login SPHINCS+ di sisi browser.',
        'Memisahkan kedua lapisan secara eksplisit memastikan peninjau keamanan dapat mengaudit setiap komponen terhadap mekanisme kriptografi yang sebenarnya melindunginya, tanpa mencampuradukkan tonggak peta jalan tingkat protokol dengan kontrol autentikasi web yang aktif.',
      ],
    },
  ],
  'spx-ico-plan-genesis-supply-and-vesting-architecture': [
    {
      heading: 'Status Saat Ini: Hanya Perencanaan, Belum Ada Penjualan Aktif',
      paragraphs: [
        'Sphinx Protocol menjaga kejujuran operasional secara ketat terkait distribusi token. Tidak ada penjualan token publik yang aktif saat ini, pembayaran checkout dinonaktifkan baik di lingkungan staging maupun produksi, dan tidak ada batch yang dapat dibuka sebelum seluruh gerbang konfigurasi wajib—termasuk pemetaan pool penjual final, angka genesis yang direkonsiliasi, verifikasi dompet watch-only nyata, dan bukti setoran testnet berdana—diselesaikan dan disetujui.',
        'Ringkasan ini mendokumentasikan arsitektur draf di balik rencana distribusi SPX agar peneliti, anggota komunitas, dan calon partisipan dapat memeriksa desain ekonominya sebelum jendela penjualan apa pun dibuka.',
      ],
    },
    {
      heading: 'Arsitektur Pasokan: Batas Tetap dan Emisi Jangka Panjang',
      paragraphs: [
        'SPX adalah koin utilitas asli dari Sphinx Chain, dengan pasokan maksimum tetap sebesar To be announced dan presisi unit dasar To be announced = 10^18 nSPX (nano SPX), yang ditampilkan dalam denominasi nSPX, gSPX, dan SPX. Pada Mainnet Genesis, To be announced (To be announced dari pasokan maksimum) diinisialisasi di berbagai cadangan protokol, yayasan, kontributor, dan komunitas yang terdokumentasi.',
        'Sisa To be announced (To be announced dari pasokan maksimum) dicadangkan untuk emisi pasca-genesis selama 10+ tahun, didistribusikan secara bertahap kepada validator dan partisipan ekosistem dengan jadwal pengurangan menyerupai halving setiap dua tahun. Tidak ada wewenang pencetakan token sembarang pasca-genesis di luar kurva emisi deterministik.',
      ],
      codeBlock: `Pasokan Maksimum SPX:          To be announced (To be announced)
  Pasokan Genesis:             To be announced ( To be announced)
  Pool Tambang Pasca-Genesis:  To be announced ( To be announced, jadwal 10+ thn)
Presisi Dasar:                 To be announced = 1,000,000,000,000,000,000 nSPX`,
    },
    {
      heading: 'Pool Alokasi Genesis dan Gerbang Rekonsiliasi',
      paragraphs: [
        'Tabel alokasi Genesis yang terdokumentasi merinci cadangan inti untuk pengelolaan jangka panjang: SPHINX Foundation (To be announced), Development Fund (To be announced), Public ICO Pool (To be announced), Co-Founders (To be announced), Contributors (To be announced), Community Airdrops (To be announced), Campaigns (To be announced), dan Lead Founder (To be announced).',
        'Sebelum batch penjualan mana pun dapat diaktifkan, sumber pool penjual pasti untuk ketiga batch pendanaan sengaja dibiarkan kosong di backend portal. Pengamanan tersebut memastikan tidak ada alokasi otomatis yang dapat menarik dari pool yang belum terkonfirmasi atau diluncurkan sebelum total genesis terdokumentasi dan batas batch direkonsiliasi secara tertulis oleh Yayasan.',
      ],
    },
    {
      heading: 'Struktur Tiga Batch Pra-Mainnet yang Direncanakan',
      paragraphs: [
        'Alih-alih memusatkan distribusi pada satu peristiwa, draf peta jalan membagi partisipasi pra-mainnet ke dalam tiga batch bertahap yang selaras dengan kemajuan rekayasa protokol, audit keamanan, dan kesiapan jaringan. Seluruh angka di bawah mencerminkan parameter draf yang hanya dikunci saat masing-masing batch dibuka secara resmi.',
      ],
      codeBlock: `Batch                 | Draf Alokasi     | Draf Harga  | Jadwal Vesting
----------------------+------------------+-------------+-----------------------------------------
Batch 1: Angel Round  | To be announced  | To be announced  | Cliff 6 bln + vesting linear 18 bln
Batch 2: Private Sale | To be announced  | To be announced  | Cliff 3 bln + vesting linear 12 bln
Batch 3: Public ICO   | To be announced  | To be announced  | Terbuka saat TGE pasca-mainnet`,
    },
    {
      heading: 'Mengapa Cliff Vesting Melindungi Keselarasan Jaringan',
      paragraphs: [
        'Infrastruktur jangka panjang membutuhkan partisipan yang insentifnya selaras dengan stabilitas Mainnet, bukan spekulasi hari pertama. Alokasi pendiri dan inti mengikuti jadwal vesting 4 tahun dengan cliff 12 bulan. Putaran modal awal—Angel dan Private—menerapkan cliff beberapa bulan diikuti pelepasan linear bertahap agar pasokan yang terbuka meningkat seiring adopsi validator, perangkat pengembang, dan penggunaan registri SPIF.',
        'Seluruh partisipasi pra-mainnet merupakan klaim alokasi kontraktual yang dicatat di dalam buku besar portal. Koin SPX asli sendiri dihasilkan dan dikirimkan secara on-chain secara eksklusif setelah Mainnet Genesis diluncurkan pada Fase 5, dengan alokasi Public ICO Batch 3 menjadi likuid pada Token Generation Event (TGE) pasca-mainnet.',
      ],
    },
    {
      heading: 'Checkout Non-Kustodial & Pengamanan Keamanan',
      paragraphs: [
        'Saat sebuah batch akhirnya dibuka, arsitektur portal dirancang menggunakan derivasi alamat watch-only per pesanan, bukan kunci privat hot wallet di server web. Setiap pesanan mencadangkan indeks derivasi unik secara atomik, mengunci kuotasi berbatas waktu, menerapkan proteksi replay satu-kredit-per-output-transaksi, memantau konfirmasi blockchain, dan memicu penahanan reorg apabila kondisi rantai berubah secara tak terduga.',
        'Aset dan jaringan tanpa alamat perbendaharaan yang terkonfigurasi dan terverifikasi pemilik ditampilkan sebagai tidak tersedia dan langsung menolak kuotasi maupun pesanan. Selain itu, sakelar pemutus pembayaran (kill switch) independen yang tersimpan di D1 memungkinkan operator menghentikan kuotasi, verifikasi, dan peninjauan pesanan seketika tanpa menunggu deployment kode.',
      ],
    },
    {
      heading: 'Utilitas Inti dan Batasan Hukum yang Jelas',
      paragraphs: [
        'Di dalam Sphinx Chain, SPX berfungsi murni sebagai aset utilitas jaringan: mengamankan konsensus PBFT + VDF melalui staking validator, membayar transaksi bertanda tangan pasca-kuantum dan biaya eksekusi SVM OP stack, menambatkan sidik jari identitas digital SPIF dan bukti kepengarangan di on-chain, serta berpartisipasi dalam tata kelola protokol sumber terbuka.',
        'Kepemilikan SPX tidak memberikan ekuitas, kepemilikan perusahaan, dividen, atau hak bagi hasil di Sphinx Foundation maupun entitas kontributor protokol mana pun. Calon partisipan harus mengandalkan eksklusif publikasi resmi di sphinxfnd.org dan meninjau seluruh pengungkapan serta pemberitahuan risiko sebelum mengikuti batch yang diumumkan di masa mendatang.',
      ],
    },
  ],
  'spif-universal-sovereign-identity-address-specification': [
    {
      heading: 'Anatomi Pengenal SPIF',
      paragraphs: [
        'Setiap identitas berdaulat di Sphinx Protocol dimulai dengan awalan ASCII eksplisit SPIF diikuti enam belas kelompok yang dipisahkan spasi, masing-masing terdiri dari empat karakter heksadesimal—mewakili digest 32-byte (256-bit) yang diturunkan dari kunci publik SPHINCS+ milik pemilik melalui SpxHash.',
        'String heksadesimal tradisional sepanjang 64 karakter berurutan sangat rawan kesalahan saat dibacakan, dibandingkan di layar perangkat keras, atau ditempelkan antar aplikasi pesan. Mengelompokkan digest ke dalam blok 4-karakter secara drastis meningkatkan kecepatan pindai visual dan menekan kesalahan transposisi satu karakter pada dompet desktop, cold vault, dan penjelajah blok.',
      ],
      codeBlock: `SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A
 ^    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 |    32 byte (64 karakter hex), dikelompokkan 16 x 4 karakter untuk verifikasi manusia
 +--  Awalan Identitas Berdaulat Universal Eksplisit`,
    },
    {
      heading: 'Mengikat Kunci Publik Melalui SpxHash',
      paragraphs: [
        'Karena kunci publik SPHINCS+ mentah berukuran lebih besar dan dirancang untuk verifikasi kriptografis alih-alih tampilan manusia, SPIF mengompres kunci publik secara deterministik menggunakan SpxHash (menggabungkan SHAKE256 dan SHA-512/256). Awalan eksplisit memberikan pemisahan domain langsung sehingga identitas SPIF tidak mungkin tertukar secara visual dengan alamat EVM klasik, hash transaksi, atau digest berkas sembarang.',
        'Dalam alur verifikasi, perangkat lunak memvalidasi format SPIF, memulihkan atau mengambil komitmen kunci publik terkait, memverifikasi payload tanda tangan atas digest pesan kanonik, dan menampilkan status terverifikasi atau tidak valid yang tidak ambigu kepada pengguna.',
      ],
    },
    {
      heading: 'Dari Saldo Koin Menuju Kepengarangan Berdaulat',
      paragraphs: [
        'Sebagian besar blockchain memperlakukan alamat semata-mata sebagai buku besar saldo token yang dapat dipertukarkan. Sphinx menggeneralisasi primitif tersebut sehingga identitas kriptografis yang persis sama dapat menambatkan artefak digital mentah—foto, rekaman video, PDF riset, perjanjian hukum, manifes rilis perangkat lunak, dan pesan terenkripsi.',
        'Di era media sintetis yang meyakinkan dan serangan peniruan identitas, provenans kriptografis memindahkan kepercayaan dari merek platform ke kepengarangan yang dapat diverifikasi. Alih-alih bertanya apakah tangkapan layar terlihat asli, verifikator memeriksa apakah hash berkas tersebut membawa tanda tangan pasca-kuantum yang sah dan terhubung ke identitas SPIF pembuatnya.',
      ],
    },
    {
      heading: 'Privasi, Rotasi, dan Kebersihan Operasional',
      paragraphs: [
        'Satu identitas berdaulat seharusnya tidak memaksa pengguna membuka seluruh hubungan pribadi atau finansial di bawah satu pengenal. Karena pembuatan pasangan kunci SPHINCS+ baru sepenuhnya bersifat lokal dan tanpa izin, pengguna dan organisasi dapat memelihara identitas SPIF terpisah untuk kepengarangan publik, operasi validator, kustodi perbendaharaan, dan pesan terenkripsi pribadi.',
        'Perangkat desktop di Fase 1 (SPIF Wallet, Sphinx Vault, dan USI Desktop) dirancang membantu operator memberi label identitas, memverifikasi awalan sebelum menandatangani, dan mengarsipkan kredensial pemulihan secara offline tanpa membocorkan materi kunci mentah ke server pihak ketiga.',
      ],
    },
  ],
  'pbft-finality-and-non-rsa-vdf-leader-randomness': [
    {
      heading: 'Finalitas Deterministik di Bawah Kesalahan Bizantin',
      paragraphs: [
        'Rantai Proof-of-Work probabilistik mengandalkan akumulasi kedalaman blok hingga reorganisasi menjadi tidak masuk akal secara ekonomi. Bagi registri identitas, penambatan provenans hukum, dan penyelesaian tingkat institusi, menunggu finalitas heuristik menimbulkan ambiguitas operasional yang tidak perlu.',
        'Sphinx menerapkan mesin replikasi state machine Practical Byzantine Fault Tolerant (PBFT) yang ditulis dalam Go. Untuk jaringan yang menoleransi hingga f validator jahat atau offline, konsensus beroperasi pada setidaknya 3f + 1 node validator. Begitu blok usulan mengumpulkan kuorum supermayoritas 2/3 di kedua fase Prepare dan Commit, blok tersebut mencapai finalitas deterministik—tidak ada cabang pesaing yang dapat menggantikannya secara sah tanpa melanggar sifat irisan kuorum.',
      ],
      codeBlock: `Pengusul Dipilih (Class-Group VDF + Bobot Stake)
  -> Pre-Prepare (siarkan blok kandidat + bukti VDF)
  -> Prepare     (validator verifikasi tanda tangan SPHINCS+ & kuorum >= 2f+1)
  -> Commit      (kuorum finalitas >= 2f+1 mengunci state kanonik)
  -> Blok Disahkan (finalitas deterministik tanpa fork)`,
    },
    {
      heading: 'Masalah Prediktabilitas Pemimpin',
      paragraphs: [
        'Konsensus PBFT menjamin keamanan bahkan terhadap pemimpin yang jahat, namun jadwal pemimpin yang mudah ditebak membuka celah serangan denial-of-service terarah, sensor transaksi, dan manipulasi stake-grinding. Jika penyerang mengetahui sepuluh menit sebelumnya validator mana yang akan mengusulkan blok penting berikutnya, mereka dapat memusatkan banjir jaringan pada titik akhir tunggal tersebut.',
        'Untuk memperkuat kelangsungan hidup jaringan (liveness), pemilihan pemimpin memerlukan sumber keacakan publik yang tidak dapat dibias oleh partisipan sekaligus cepat diverifikasi oleh setiap node jujur.',
      ],
    },
    {
      heading: 'Mengapa VDF Class-Group Non-RSA Menghindari Trusted Setup',
      paragraphs: [
        'Verifiable Delay Functions (VDF) memaksa komputasi berurutan yang tidak dapat diparalelkan di ribuan GPU, sambil menghasilkan bukti ringkas yang dapat diperiksa peer mana pun hampir seketika. Konstruksi VDF awal berbasis grup RSA bergantung pada modulus komposit N = p * q. Membangkitkan modulus tersebut dengan aman menuntut upacara trusted setup multipihak (di mana sisa pengetahuan atas p dan q merusak jaminan penundaan) atau ketergantungan pada asumsi faktorisasi klasik.',
        'Sphinx menghindari kedua risiko tersebut dengan mengadopsi VDF class-group non-RSA di atas medan kuadratik imajiner. Class group tidak membutuhkan faktor rahasia dan tidak membutuhkan upacara trusted setup: parameter publik dapat dibangkitkan secara transparan dari string seed yang dapat diverifikasi. Dipadukan dengan pemilihan validator berbobot stake, VDF menunda output cukup lama untuk mencegah grinding detik terakhir sambil memastikan node jujur memverifikasi bukti pemimpin secara efisien.',
      ],
    },
    {
      heading: 'Ukuran P2P dan Pemulihan Liveness',
      paragraphs: [
        'Karena blok Sphinx membawa tanda tangan SPHINCS+ yang lebih besar dibanding buku besar klasik, batas waktu view-change dan anggaran pembingkaian Prepare/Commit dikalibrasi secara eksplisit terhadap waktu propagasi payload terukur. Jika seorang pemimpin macet, terputus, atau mengusulkan blok tidak valid, validator jujur memicu view change terkoordinasi untuk merotasi kepemimpinan secara bersih tanpa menghentikan keamanan rantai.',
        'Kode konsensus saat ini berada dalam fondasi inti Go sumber terbuka yang diselesaikan pada Fase 0, dengan pengujian validator publik berinsentif dan audit adversarial independen dijadwalkan pada Fase 2 dan Fase 4.',
      ],
    },
  ],
  'hybrid-kyber768-x25519-key-encapsulation-for-messaging': [
    {
      heading: 'Realitas Panen-Sekarang, Dekripsi-Nanti',
      paragraphs: [
        'Berbeda dengan tanda tangan digital—yang hanya perlu tidak dapat dipalsukan pada saat pesan atau blok divalidasi—kerahasiaan harus bertahan lama setelah paket melintasi jaringan. Penyerang pasif dapat merekam lalu lintas peer-to-peer terenkripsi, pesan pribadi, dan payload sinkronisasi vault hari ini lalu menyimpannya tanpa batas waktu hingga kemajuan kriptanalisis atau komputasi kuantum memungkinkan dekripsi.',
        'Asimetri tersebut menjelaskan mengapa enkapsulasi kunci pasca-kuantum tidak bisa menunggu sampai komputer kuantum besar didemonstrasikan secara publik. Melindungi komunikasi sensitif menuntut pembaruan pembentukan kunci sebelum jendela ancaman terbuka.',
      ],
    },
    {
      heading: 'Pertahanan Berlapis Melalui Konstruksi Hibrida',
      paragraphs: [
        'Transisi infrastruktur global ke keluarga matematika baru membawa dua risiko cermin: menunggu terlalu lama mengekspos Diffie–Hellman klasik terhadap serangan kuantum, sementara membuang algoritma klasik terlalu cepat mengekspos lalu lintas jika muncul kelemahan tak terduga pada implementasi lattice yang lebih baru.',
        'Sphinx menyelesaikan kompromi tersebut dengan menggabungkan X25519 (Diffie–Hellman kurva eliptik yang telah teruji) bersama Kyber768 (KEM berbasis lattice pilihan NIST) di dalam penggabung hibrida. Kedua rahasia bersama—beserta hash transkrip konteks sesi—dimasukkan ke fungsi derivasi kunci akhir. Penyerang harus mematahkan X25519 sekaligus Kyber768 secara bersamaan untuk memulihkan kunci sesi.',
      ],
      codeBlock: `// Alur derivasi kunci KEM Hibrida
ss_classical = X25519(ephemeral_priv, peer_x25519_pub)
ss_pq        = Kyber768.Decaps(peer_kyber_ciphertext, kyber_priv)
session_key  = HKDF-SHA256(
  ikm  = ss_classical || ss_pq,
  info = "SPHINX-HYBRID-KEM-V1" || transcript_hash
)`,
    },
    {
      heading: 'Menyeimbangkan Kecepatan, Bandwidth, dan Keragaman Kriptografi',
      paragraphs: [
        'Perhatikan bagaimana memadukan enkripsi hibrida Kyber768 + X25519 dengan tanda tangan berbasis hash SPHINCS+ menciptakan keragaman matematis sejati di seluruh tumpukan protokol. Kerahasiaan bergantung pada lattice dan kurva eliptik, sementara keaslian jangka panjang bertumpu murni pada fungsi hash konservatif. Tidak ada satu terobosan matematis tunggal yang meruntuhkan semua properti keamanan sekaligus.',
        'Selain itu, ciphertext dan kunci publik Kyber768 hanya menambahkan overhead handshake ~2,3 KB per sesi efemeral—sangat ringan di atas koneksi TCP modern—menjadikan kerahasiaan pasca-kuantum hibrida praktis untuk perpesanan validator, tunnel RPC dompet, dan komunikasi berdaulat terenkripsi.',
      ],
    },
    {
      heading: 'Kebersihan Implementasi',
      paragraphs: [
        'Primitif yang kuat tetap dapat gagal akibat manajemen sesi yang buruk. Pasangan kunci efemeral dirotasi secara ketat per sesi demi forward secrecy, buffer rahasia bersama dipisahkan domainnya melalui string konteks eksplisit, dan primitif perbandingan waktu-konstan menjaga jalur dekapsulasi dari serangan timing side-channel. Audit dependensi rutin serta tinjauan pihak ketiga Fase 4 yang direncanakan terus memverifikasi pustaka referensi maupun batas integrasinya.',
      ],
    },
  ],
  'wallet-and-vault-desktop-security-architecture': [
    {
      heading: 'Memisahkan Penandatanganan Harian dari Penyimpanan Jangka Panjang',
      paragraphs: [
        'Tidak semua operasi kriptografis memiliki profil risiko yang sama. Memeriksa saldo, memvalidasi bukti kepengarangan SPIF, dan menyiarkan transaksi devnet menuntut konektivitas jaringan yang responsif. Menyimpan cadangan genesis, kunci penarikan validator, dan akar identitas jangka panjang menuntut isolasi ketat dari browser, klien email, dan lalu lintas internet harian.',
        'Alih-alih menumpuk seluruh tanggung jawab ke dalam satu aplikasi besar, ekosistem desktop Sphinx membagi kustodi secara rapi ke tiga klien khusus untuk Windows (x64), macOS (Apple Silicon dan Intel), serta Linux (AppImage / tar.gz).',
      ],
      codeBlock: `Klien         | Mode Operasi         | Peran Utama
--------------+----------------------+-----------------------------------------------
USI Desktop   | Terhubung / Lokal    | Pembuatan identitas SPIF & RPC protokol
SPIF Wallet   | Hot / Interaktif     | Tanda tangan tx SPHINCS+ & saldo nSPX/SPX
Sphinx Vault  | Offline / Air-Gapped | Pembuatan kunci dingin, cadangan & arsip vault`,
    },
    {
      heading: 'USI Desktop: Fondasi untuk Identitas Berdaulat',
      paragraphs: [
        'USI Desktop menopang fondasi Fase 0 yang dikembangkan bersama protokol inti Go. Klien ini berfokus pada pembuatan kunci SPIF lokal, pemformatan alamat SpxHash, dan konektivitas RPC sehingga pengembang serta penguji awal dapat memeriksa bagaimana Sphinx Chain menyusun komitmen identitas sebelum dompet konsumen penuh diluncurkan.',
      ],
    },
    {
      heading: 'SPIF Wallet dan Sphinx Vault: Dibangun untuk Alur Pasca-Kuantum',
      paragraphs: [
        'SPIF Wallet (saat ini dalam pengembangan Fase 1) menghadirkan pengelolaan saldo nSPX/SPX harian, estimasi biaya transaksi, pemeriksaan alamat hex 4-karakter yang mudah dibaca manusia, dan penandatanganan transaksi SPHINCS+ ke dalam antarmuka desktop yang terfokus. Perluasan Fase 1 menambahkan koordinasi MultiSig agar organisasi tidak pernah bergantung pada satu perangkat saja.',
        'Sphinx Vault melengkapi dompet sebagai alat penyimpanan dingin dan pemulihan khusus yang dirancang bagi mesin air-gapped. Operator vault membuat kunci root secara offline, mengekspor arsip cadangan terenkripsi, dan memverifikasi payload bertanda tangan melalui QR atau media lepas tanpa mengekspos kunci privat ke sistem operasi yang terhubung jaringan.',
      ],
    },
    {
      heading: 'Rilis Bertanda Tangan & Ketersediaan Pra-Rilis yang Jujur',
      paragraphs: [
        'Distribusi biner membawa risiko rantai pasok yang nyata. Hingga pipeline build yang dapat direproduksi, sertifikat code-signing OS, tinjauan keamanan independen, dan manifes checksum SHA-256 rampung, Sphinx tidak memublikasikan tautan installer yang belum terverifikasi atau berkas unduhan placeholder di situs web.',
        'Pusat Rilis Wallet & Vault melacak target versi tepat di Windows, macOS, dan Linux. Begitu build teraudit dirilis, setiap kartu akan otomatis menampilkan unduhan HTTPS langsung, ukuran berkas, tanggal rilis, dan digest SHA-256 yang dapat disalin agar setiap pengguna dapat memverifikasi integritas installer sebelum menjalankannya.',
      ],
    },
  ],
};

export const BLOG_SECTIONS_ZH: Record<string, LocalizedSections> = {
  'post-quantum-signature-architecture-sphincs-and-spxhash': [
    {
      heading: '经典账本面临的威胁地平线',
      paragraphs: [
        '目前绝大多数生产级区块链仍依赖椭圆曲线数字签名，例如 ECDSA (secp256k1) 或 EdDSA (Ed25519)。尽管它们在现有处理器上体积小、速度快，但都依赖椭圆曲线离散对数难题。Shor 算法证明，足够大规模的容错量子计算机可以直接从公开的公钥中恢复私钥，从而溯及既往地摧毁长期身份与休眠国库的签名控制权。',
        '即便在容错量子计算机诞生之前，面向数十年数字主权的基础设施也无法推迟密码学迁移。任何旨在将署名权、合约与资产储备绑定二三十年的标识符，都必须假设当今的经典计算困难性在其所保护记录的生命周期内将面临挑战。',
      ],
    },
    {
      heading: '评估后量子签名方案格局',
      paragraphs: [
        '为一层协议选择签名方案并非单纯挑基准测试最小的数值，而是需要权衡数学假设的成熟度、防止状态复用失误的运维安全性、签名延迟，以及在全球分布式验证者网络中的带宽开销。',
        '核心工程团队在将协议层标准化为 SPHINCS+ 之前，系统对比了四大主流家族：',
      ],
      codeBlock: `方案家族             | 核心假设             | 状态要求          | 密钥 / 签名特征
---------------------+----------------------+-------------------+---------------------------------
ECDSA / EdDSA        | 椭圆曲线离散对数     | 无状态 (Stateless)| 极小 (~64 B)，量子可破解
XMSS / LMS           | 仅密码学哈希         | 有状态 (索引!)    | 紧凑，存在致命密钥复用风险
ML-DSA / Falcon      | 结构化格困难问题     | 无状态 (Stateless)| 中等 (~2–5 KB)，数学假设较新
SPHINCS+ (SLH-DSA)   | 仅密码学哈希         | 无状态 (Stateless)| 较大 (~8–50 KB)，假设风险最低`,
    },
    {
      heading: '为何无状态方案优于有状态哈希签名',
      paragraphs: [
        'XMSS 和 LMS 等有状态哈希签名通过为每条消息严格递增一次性叶节点索引来获得紧凑签名。这种模型在受控的硬件安全模块 (HSM) 中运作良好，但对日常用户和去中心化节点而言容错率极低。恢复旧钱包备份、克隆虚拟机或跨两台电脑同步密钥，都可能意外重复使用叶节点索引——从而立即泄漏足以伪造任意签名的秘密材料。',
        'SPHINCS+ 从根本上消除了这类灾难性失误。每次签名都会为少量签名 (FORS) 与 Winternitz 一次性签名 (WOTS+) 超树注入全新的随机性，无需在磁盘上持久维护或同步可变计数器。用户可以安全恢复冷备份、在物理隔离保险库中离线签名，或在更换硬件后恢复钱包，而无需担心因状态失同步而自我泄密。',
      ],
    },
    {
      heading: '为何哈希假设能锚定长期信任',
      paragraphs: [
        'ML-DSA (Dilithium) 与 Falcon 等格密码方案是经过标准化的优秀后量子选项，签名更小，在生态系统混合密钥封装中发挥重要作用。但其安全性归约于结构化格难题，经受密码分析检验的时间远少于对称密码学哈希函数。',
        '相比之下，SPHINCS+ 严格建立在哈希函数的保守假设之上：抗原型攻击、抗第二原型攻击与抗碰撞性。如果哈希函数在该层面被攻破，几乎所有现代安全基础设施——包括默克尔树、区块头、TLS 完整性以及软件校验和——都必须紧急替换。因此选择 SPHINCS+ 使 Sphinx Chain 的签名层与经过最充分验证的安全基石保持一致。',
      ],
    },
    {
      heading: '混合 SpxHash：对冲单一原语风险',
      paragraphs: [
        '为进一步增强哈希安全边际以应对经典密码分析及 Grover 二次量子搜索加速，Sphinx 定义了 SpxHash——将 SHAKE256（来自 Keccak/SHA-3 家族的海绵结构可扩展输出函数）与 SHA-512/256（来自 SHA-2 家族的 Merkle–Damgård 结构）相结合的混合构造。',
        '由于 SHAKE256 与 SHA-512/256 采用截然不同的内部置换与设计谱系，单一家族出现结构性弱点不会导致摘要整体失效。输出的 32 字节摘要可直接映射至便于人工核验的 SPIF 主权身份地址格式。',
      ],
      codeBlock: `// Sphinx 密码学层概念摘要流程
SPHINCS+ 公钥
  -> SHAKE256 摘要分支
  -> SHA-512/256 摘要分支
  -> SpxHash(SHAKE256 || SHA-512/256) -> 32 字节摘要 -> SPIF 地址`,
    },
    {
      heading: '围绕更大签名体积进行系统设计',
      paragraphs: [
        '任何密码学选择都有权衡。SPHINCS+ 以更大的签名体积与签名 CPU 开销，换取无状态运行与保守的纯哈希安全。若将 8 KB 至 50 KB 签名硬塞进为 64 字节 ECDSA 设计的传统区块链，将导致严重的传播瓶颈、臃肿的 gossip 消息及不可预测的区块终局时间。',
        'Sphinx Chain 在 Go 网络层与共识层中直接针对 SPHINCS+ 载荷进行了架构设计。自阶段 0 起，消息分帧、P2P 传播缓冲、交易池验证与 PBFT 区块容量均以抗量子载荷为前提。同时，消息层密钥交换采用混合 Kyber768 + X25519，使通信保密保持轻量高效，而长期签名认证保持保守的哈希安全。',
      ],
    },
    {
      heading: '范围边界：链上协议 vs. Web 门户身份验证',
      paragraphs: [
        '清晰的工程沟通也要求明确区分 SPHINCS+ 当前的应用边界。SPHINCS+ 与 SpxHash 属于以 Go 编写的 Sphinx Chain 协议、身份体系及即将推出的桌面钱包 / 保险库密码学模块。基于 Web 的投资者与管理员门户采用标准 Web 安全控制——Google 登录、经服务端 pepper 保护的 HMAC-SHA-256 高熵口令、基于时间的一次性密码 (TOTP) 以及高熵恢复码——而非声称浏览器端运行 SPHINCS+ 登录校验。',
        '明确划分这两层可帮助安全审计人员依据实际生效的密码学机制逐项检查，避免将协议层路线图里程碑与当前上线的 Web 认证机制混为一谈。',
      ],
    },
  ],
  'spx-ico-plan-genesis-supply-and-vesting-architecture': [
    {
      heading: '当前状态：仅处于规划阶段，未开启销售',
      paragraphs: [
        'Sphinx Protocol 在代币分发问题上严格保持透明与克制。目前没有任何公开代币销售上线，支付结账功能在预发布与生产环境中均处于禁用状态；在最终卖方池映射、创世数据核对、真实只读钱包验证以及测试网真实充值证明等全部安全门控完成并签署确认前，任何批次都不会开放。',
        '本简报记录了规划中 SPX 分发机制的草案架构，供研究人员、社区成员及潜在参与者在任何销售窗口开启前审查其经济设计。',
      ],
    },
    {
      heading: '供应架构：总量上限与长期释放',
      paragraphs: [
        'SPX 是 Sphinx Chain 的原生效用币，硬性最大供应量为 To be announced，基础精度为 To be announced = 10^18 nSPX（纳 SPX），支持 nSPX、gSPX 与 SPX 三级单位展示。主网创世时将初始化 To be announced（占最大总量 To be announced），用于文档化的协议、基金会、贡献者与社区储备。',
        '剩余 To be announced（占最大总量 To be announced）保留用于创世后 10 年以上的渐进式排放，按每两年类减半的递减曲线分发给验证者与生态参与者。在确定性排放曲线之外，不规划任何随意的创世后增发权限。',
      ],
      codeBlock: `SPX 最大供应量:              To be announced (To be announced)
  创世供应量:                To be announced ( To be announced)
  创世后挖矿奖励池:          To be announced ( To be announced，10+ 年周期)
基础精度:                    To be announced = 1,000,000,000,000,000,000 nSPX`,
    },
    {
      heading: '创世分配池与对账门控',
      paragraphs: [
        '文档化的创世分配表列明了用于长期托管的核心储备：SPHINX Foundation（To be announced）、Development Fund（To be announced）、Public ICO Pool（To be announced）、Co-Founders（To be announced）、Contributors（To be announced）、Community Airdrops（To be announced）、Campaigns（To be announced）与 Lead Founder（To be announced）。',
        '在任何销售批次激活之前，三批融资所对应的确切卖方资金池在门户后端被刻意留空。该保护机制确保自动分配流程不会在基金会正式书面核对创世总额与批次上限之前误扣未经确认的储备池。',
      ],
    },
    {
      heading: '规划中的主网前三批次结构',
      paragraphs: [
        '草案路线图并未将分发集中于单一事件，而是根据协议工程进度、安全审计与网络就绪度将其划分为三个阶段性批次。以下数值均为草案规划参数，仅在各批次正式开启时锁定。',
      ],
      codeBlock: `批次                  | 草案分配额度     | 草案价格    | 解锁安排
----------------------+------------------+-------------+-----------------------------------
Batch 1: 天使轮       | To be announced  | To be announced  | 6 个月悬崖期 + 18 个月线性释放
Batch 2: 私募轮       | To be announced  | To be announced  | 3 个月悬崖期 + 12 个月线性释放
Batch 3: 公开 ICO     | To be announced  | To be announced  | 主网后代币生成事件 (TGE) 解锁`,
    },
    {
      heading: '为何悬崖解锁期能保护网络长期一致性',
      paragraphs: [
        '长期基础设施需要与主网稳定性而非首日投机保持一致的参与者。创始人与核心团队配额遵循 4 年归属期与 12 个月悬崖期。早期资本轮次（天使轮与私募轮）同样设置数月悬崖期及随后的线性释放，使解锁供应量随验证者采用率、开发工具成熟度与 SPIF 注册表使用规模同步增长。',
        '所有主网前参与均仅构成门户账本中记录的合同分配权凭证。原生 SPX 硬币仅在阶段 5 主网创世启动后在链上生成并交付，其中 Batch 3 公开 ICO 额度于主网后代币生成事件 (TGE) 开放流动性。',
      ],
    },
    {
      heading: '非托管结账与安全保护机制',
      paragraphs: [
        '未来批次开启后，门户架构采用按订单派生只读 (watch-only) 收款地址的方式，绝不在 Web 服务器上托管热钱包私钥。每笔订单原子性预留唯一派生索引，锁定限时报价，强制执行每笔交易输出仅入账一次的反重放保护，追踪区块确认数，并在发生链重组异常时自动触发挂起复核。',
        '未配置且未经所有者验证国库地址的资产与网络将直接显示为不可用并拒绝报价及下单。此外，持久化于 D1 的独立支付熔断开关允许运营者立即暂停报价、核验与订单审核，无需等待代码重新部署。',
      ],
    },
    {
      heading: '核心效用与明确法律边界',
      paragraphs: [
        '在 Sphinx Chain 中，SPX 严格作为网络效用资产发挥作用：通过验证者质押保护 PBFT + VDF 共识、结算抗量子签名交易与 SVM OP 栈执行费用、在链上锚定 SPIF 数字身份指纹及署名证明，并参与开源协议治理。',
        '持有 SPX 不赋予对 Sphinx Foundation 或任何协议贡献实体的股权、公司所有权、分红权或利润分成权。潜在参与者应仅信赖 sphinxfnd.org 官方发布，并在参与任何未来公布的批次前仔细阅读全部披露文件与风险提示。',
      ],
    },
  ],
  'spif-universal-sovereign-identity-address-specification': [
    {
      heading: 'SPIF 标识符结构剖析',
      paragraphs: [
        'Sphinx Protocol 上的每个主权身份均以显式 ASCII 前缀 SPIF 开头，后跟十六组由空格分隔的四位十六进制字符——对应通过 SpxHash 从所有者 SPHINCS+ 公钥派生的 32 字节（256 位）摘要。',
        '传统的 64 位连续十六进制字符串在朗读、硬件屏幕比对或跨消息工具粘贴时极易出错。将摘要划分为 4 字符区块可大幅提升视觉扫描效率，并显著降低桌面钱包、冷保险库与区块浏览器中的单字符错位风险。',
      ],
      codeBlock: `SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A
 ^    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 |    32 字节 (64 位十六进制字符)，划分为 16 x 4 字符区块以便人工核验
 +--  显式通用主权身份前缀`,
    },
    {
      heading: '通过 SpxHash 绑定公钥',
      paragraphs: [
        '由于原始 SPHINCS+ 公钥体积较大且面向密码学校验而非人工展示，SPIF 使用 SpxHash（融合 SHAKE256 与 SHA-512/256）对公钥进行确定性压缩。显式前缀提供了清晰的域分离，确保 SPIF 身份在视觉上不会与经典 EVM 地址、交易哈希或任意文件摘要混淆。',
        '在验证流程中，软件首先校验 SPIF 格式，随后恢复或拉取对应的公钥承诺，针对规范消息摘要验证签名载荷，并向用户呈现毫无歧义的“已验证”或“无效”结果。',
      ],
    },
    {
      heading: '从代币余额走向主权署名',
      paragraphs: [
        '多数区块链仅将地址视为同质化代币余额的记账单元。Sphinx 将这一原语扩展至数字内容领域，使同一密码学身份能够锚定原始数字资产——照片、视频、研究 PDF、法律协议、软件发布清单以及加密消息。',
        '在逼真合成媒体与冒充攻击日益普遍的时代，密码学溯源将信任从平台背书转移至可验证署名。验证者无需猜测一张截图是否看似真实，只需校验文件哈希是否附带关联至创作者 SPIF 身份的有效抗量子签名。',
      ],
    },
    {
      heading: '隐私隔离、密钥轮换与操作卫生',
      paragraphs: [
        '单一主权身份不应迫使用户在同一标识下暴露全部个人或财务关联。由于生成新的 SPHINCS+ 密钥对完全在本地且无需许可，个人与组织可为公开署名、验证者运维、国库托管及私密加密通信分别维护独立的 SPIF 身份。',
        '阶段 1 的桌面工具（SPIF Wallet、Sphinx Vault 与 USI Desktop）旨在协助操作者标记身份、在签名前核对前缀，并离线归档恢复凭证，绝不将原始密钥材料泄漏至第三方服务器。',
      ],
    },
  ],
  'pbft-finality-and-non-rsa-vdf-leader-randomness': [
    {
      heading: '拜占庭容错下的确定性终局',
      paragraphs: [
        '概率型工作量证明链依赖区块深度累积，直至重组的经济成本高到不切实际。但对于身份注册表、法律溯源锚定与机构结算而言，等待启发式确认会带来不必要的运维不确定性。',
        'Sphinx 采用以 Go 实现的实用拜占庭容错 (PBFT) 状态机复制引擎。对于最多容忍 f 个恶意或离线验证者的网络，共识在至少 3f + 1 个验证者节点间运行。一旦提议区块在 Prepare 与 Commit 两个阶段均收集到 2/3 超级多数法定人数，区块即获得确定性终局——除非违背法定人数交集性质，否则没有任何分叉能合法替代该区块。',
      ],
      codeBlock: `出块提议者选出 (Class-Group VDF + 质押权重)
  -> Pre-Prepare (广播候选区块 + VDF 证明)
  -> Prepare     (验证者校验 SPHINCS+ 签名且法定人数 >= 2f+1)
  -> Commit      (终局法定人数 >= 2f+1 锁定规范状态)
  -> 区块提交     (确定性、无分叉终局)`,
    },
    {
      heading: '出块者可预测性难题',
      paragraphs: [
        '即便面临恶意出块者，PBFT 共识仍能保证安全性；然而若出块调度可被提前预测，网络将暴露于定向拒绝服务攻击 (DoS)、交易审查与质押研磨操控之下。如果攻击者提前十分钟得知下一个关键区块的提议节点，便可集中流量瘫痪该单一端点。',
        '为加固活性，领导者选举必须依赖一种既无法被参与者操纵偏差、又能被每个诚实节点快速验证的公开随机源。',
      ],
    },
    {
      heading: '为何非 RSA 类群 VDF 可避免可信设置',
      paragraphs: [
        '可验证延迟函数 (VDF) 强制执行无法通过数千块 GPU 并行加速的顺序计算，同时输出任何节点几乎可瞬间校验的简短证明。早期基于 RSA 群的 VDF 依赖合数模数 N = p * q，而安全生成该模数要么需要多方参与的可信设置仪式（一旦 p 和 q 信息留存，延迟保证即被破坏），要么依赖经典大数分解假设。',
        'Sphinx 采用虚二次域上的非 RSA 类群 (Class-Group) VDF 规避了上述两项隐患。类群无需秘密因子，也不需要可信设置仪式：公共参数可从任意可验证种子字符串透明生成。结合质押权重验证者选择机制，VDF 将输出延迟控制到足以阻止压哨研磨，同时保持诚实节点快速校验。',
      ],
    },
    {
      heading: 'P2P 报文规划与活性恢复',
      paragraphs: [
        '由于 Sphinx 区块携带比经典账本更大的 SPHINCS+ 签名，视图切换超时与 Prepare/Commit 消息分帧预算均严格基于实测载荷传播耗时进行标定。若领导者卡顿、掉线或提议无效区块，诚实验证者会触发协同视图切换，在不影响链安全性的前提下平滑轮换领导者。',
        '当前共识代码已包含在阶段 0 完成的开源 Go 核心基础中，公开激励验证者测试与独立对抗性安全审计计划于阶段 2 与阶段 4 开展。',
      ],
    },
  ],
  'hybrid-kyber768-x25519-key-encapsulation-for-messaging': [
    {
      heading: '“先收集、后解密”的现实威胁',
      paragraphs: [
        '数字签名只需在消息或区块被验证的那一刻保持不可伪造，而数据机密性必须在报文穿过网络后长期维持。被动攻击者今天便可记录加密的 P2P 流量、私密消息与保险库同步数据并无限期存储，等待未来密码分析或量子计算突破后再行解密。',
        '这种非对称性决定了后量子密钥封装不能等到大型量子计算机公开亮相后才开始部署。保护敏感通信必须在威胁窗口到来之前提前升级密钥协商机制。',
      ],
    },
    {
      heading: '通过混合构造实现纵深防御',
      paragraphs: [
        '将全球基础设施迁移至新兴数学家族面临两重镜像风险：等待过久会让经典 Diffie–Hellman 暴露于量子攻击；过早舍弃经典算法则可能在新型格密码实现出现意外漏洞时导致流量失守。',
        'Sphinx 将经实战检验的椭圆曲线 Diffie–Hellman (X25519) 与 NIST 选定的格基密钥封装机制 (Kyber768) 组合于混合拼接器中。双方共享密钥连同会话上下文摘要一同输入密钥派生函数。攻击者必须同时攻破 X25519 与 Kyber768 才能恢复会话密钥。',
      ],
      codeBlock: `// 混合 KEM 密钥派生流程
ss_classical = X25519(ephemeral_priv, peer_x25519_pub)
ss_pq        = Kyber768.Decaps(peer_kyber_ciphertext, kyber_priv)
session_key  = HKDF-SHA256(
  ikm  = ss_classical || ss_pq,
  info = "SPHINX-HYBRID-KEM-V1" || transcript_hash
)`,
    },
    {
      heading: '平衡速度、带宽与密码学多样性',
      paragraphs: [
        '将混合 Kyber768 + X25519 加密与基于哈希的 SPHINCS+ 签名相结合，在协议栈内实现了真正的数学多样性。机密性依赖格密码与椭圆曲线的双重保障，而长期真实性纯粹依赖保守的哈希函数。单一数学突破无法同时破坏全部安全属性。',
        '此外，Kyber768 密文与公钥在每次临时会话握手中仅增加约 2.3 KB 开销——在现代 TCP 连接上几乎可忽略不计——从而让混合后量子机密性完全适用于验证者消息传递、钱包 RPC 隧道与主权加密通信。',
      ],
    },
    {
      heading: '实现层安全卫生',
      paragraphs: [
        '再强的密码学原语也可能因会话管理不当而失效。临时密钥对严格按会话轮换以确保前向保密，共享密钥缓冲区通过显式上下文字符串进行域分离，且在解封装路径中使用恒定时间比较原语以抵御时序侧信道攻击。定期依赖审计与计划中的阶段 4 第三方评审将持续核验参考库与集成边界。',
      ],
    },
  ],
  'wallet-and-vault-desktop-security-architecture': [
    {
      heading: '分离日常签名与长期冷存储',
      paragraphs: [
        '并非所有密码学操作都承担相同的风险等级。查询余额、验证 SPIF 署名证明与广播开发网交易需要流畅的网络连接；而保管创世储备、验证者提取密钥与长期身份根密钥则需要与浏览器、邮件客户端及日常互联网流量严格隔离。',
        'Sphinx 桌面生态并未把所有职责塞进单一臃肿应用，而是将托管工作清晰划分为三款独立客户端，覆盖 Windows (x64)、macOS（Apple Silicon 与 Intel）及 Linux (AppImage / tar.gz)。',
      ],
      codeBlock: `客户端        | 运行模式             | 主要职责
--------------+----------------------+--------------------------------------------
USI Desktop   | 联网 / 本地          | SPIF 身份生成与协议 RPC 交互
SPIF Wallet   | 热钱包 / 交互式      | SPHINCS+ 交易签名与 nSPX/SPX 余额管理
Sphinx Vault  | 离线 / 物理隔离      | 冷密钥生成、备份与保险库归档`,
    },
    {
      heading: 'USI Desktop：主权身份基座',
      paragraphs: [
        'USI Desktop 构筑了随 Go 核心协议同步开发的阶段 0 基础。它专注于本地 SPIF 密钥生成、SpxHash 地址格式化及 RPC 连通性，便于开发者与早期测试者在完整消费级钱包推出前审视 Sphinx Chain 如何组织身份承诺。',
      ],
    },
    {
      heading: 'SPIF Wallet 与 Sphinx Vault：为抗量子工作流而生',
      paragraphs: [
        'SPIF Wallet（目前处于阶段 1 开发中）在精简的桌面界面中提供日常 nSPX/SPX 余额管理、手续费估算、易读 4 字符十六进制地址核对及 SPHINCS+ 交易签名功能。阶段 1 扩展规划还将引入 MultiSig 协同机制，使组织不必依赖单一设备。',
        'Sphinx Vault 则作为专为物理隔离机器设计的冷存储与恢复工具。操作者可在离线环境生成根密钥、导出加密备份归档，并通过二维码或可移动介质校验签名载荷，全程绝不向联网系统暴露私钥。',
      ],
    },
    {
      heading: '签名发布与坦诚的预发布状态',
      paragraphs: [
        '二进制分发伴随真实的供应链风险。在可复现构建流水线、操作系统代码签名证书、独立安全审查与 SHA-256 校验清单最终落地前，Sphinx 不会在网站上发布未经验证的安装包链接或占位下载文件。',
        '全新 Wallet & Vault 版本中心实时追踪 Windows、macOS 与 Linux 的目标版本。经审计构建正式发布后，每张卡片将自动展示官方 HTTPS 直链、文件大小、发布日期及可一键复制的 SHA-256 摘要，确保每位用户在启动前均可独立校验安装包完整性。',
      ],
    },
  ],
};

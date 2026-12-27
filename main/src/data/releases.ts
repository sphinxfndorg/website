import type { LanguageCode } from '../context/LanguageContext';

export type SoftwareOs = 'windows' | 'macos' | 'linux' | 'android' | 'ios';
export type ReleaseChannel = 'alpha' | 'beta' | 'stable' | 'planned';
export type ReleaseAvailability = 'available' | 'in_development' | 'planned';

export interface PlatformBuild {
  os: SoftwareOs;
  osLabel: string;
  architecture: string;
  packageFormat: string;
  minOs: string;
  /** Real verified HTTPS binary URL when published. Null while pending audit/build. */
  downloadUrl: string | null;
  /** SHA-256 hex digest published alongside signed builds. */
  sha256: string | null;
  fileSize: string | null;
}

export interface SoftwareRelease {
  id: 'spif-wallet' | 'sphinx-vault' | 'usi-desktop';
  name: string;
  version: string;
  channel: ReleaseChannel;
  availability: ReleaseAvailability;
  targetPhase: string;
  releasedAt: string | null;
  summary: string;
  highlights: string[];
  platforms: PlatformBuild[];
}

/**
 * Dynamic software release registry for Windows, macOS, Linux, Android, and iOS.
 * Set `availability: 'available'`, `downloadUrl`, `sha256`, `fileSize`, and
 * `releasedAt` once audited, signed binaries are published.
 * Never place placeholder URLs or unverified checksums here.
 */
export const SOFTWARE_RELEASES: SoftwareRelease[] = [
  {
    id: 'spif-wallet',
    name: 'SPIF Wallet',
    version: 'v0.1.0-alpha',
    channel: 'alpha',
    availability: 'in_development',
    targetPhase: 'Phase 1 · Desktop & Mobile Wallet',
    releasedAt: null,
    summary:
      'Self-custodial desktop and mobile wallet engineered for post-quantum SPHINCS+ transaction signing, nSPX/SPX balance management, and 4-character grouped SPIF address validation.',
    highlights: [
      'Post-quantum SPHINCS+ signing pipeline',
      'SPIF address verification with visual grouping',
      'Cross-platform releases for desktop and mobile',
    ],
    platforms: [
      {
        os: 'macos',
        osLabel: 'macOS',
        architecture: 'Apple Silicon (arm64) & Intel (x64)',
        packageFormat: 'Universal Disk Image (.dmg)',
        minOs: 'macOS 12 Monterey or newer',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'windows',
        osLabel: 'Windows',
        architecture: 'x64',
        packageFormat: 'Setup (.exe) / Portable (.zip)',
        minOs: 'Windows 10 / 11 (64-bit)',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'linux',
        osLabel: 'Linux',
        architecture: 'x86_64',
        packageFormat: 'AppImage / tar.gz',
        minOs: 'Ubuntu 22.04+, Debian 12+, Fedora 39+',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'android',
        osLabel: 'Android',
        architecture: 'arm64-v8a / armeabi-v7a',
        packageFormat: 'Signed APK / Google Play',
        minOs: 'Android 10 (API 29) or newer',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'ios',
        osLabel: 'iOS',
        architecture: 'arm64 (iPhone & iPad)',
        packageFormat: 'App Store / TestFlight',
        minOs: 'iOS 16.0 or newer',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
    ],
  },
  {
    id: 'sphinx-vault',
    name: 'Sphinx Vault',
    version: 'v0.1.0-alpha',
    channel: 'planned',
    availability: 'planned',
    targetPhase: 'Phase 1 · Cold & Hardware-Isolated Custody',
    releasedAt: null,
    summary:
      'Air-gapped and hardware-isolated vault for generating root SPHINCS+ keys, sealing encrypted cold-storage recovery archives, and verifying offline signing payloads across desktop and mobile devices.',
    highlights: [
      'Offline key generation & air-gapped signing flow',
      'Encrypted recovery backup archiving',
      'Zero telemetry across desktop and mobile builds',
    ],
    platforms: [
      {
        os: 'macos',
        osLabel: 'macOS',
        architecture: 'Apple Silicon (arm64) & Intel (x64)',
        packageFormat: 'Universal Disk Image (.dmg)',
        minOs: 'macOS 12 Monterey or newer',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'windows',
        osLabel: 'Windows',
        architecture: 'x64',
        packageFormat: 'Setup (.exe) / Portable (.zip)',
        minOs: 'Windows 10 / 11 (64-bit)',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'linux',
        osLabel: 'Linux',
        architecture: 'x86_64',
        packageFormat: 'AppImage / tar.gz',
        minOs: 'Ubuntu 22.04+, Debian 12+, Fedora 39+',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'android',
        osLabel: 'Android',
        architecture: 'arm64-v8a (Offline Signer)',
        packageFormat: 'Verifiable APK (.apk)',
        minOs: 'Android 10 (API 29) or newer',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'ios',
        osLabel: 'iOS',
        architecture: 'arm64 (Secure Enclave Companion)',
        packageFormat: 'App Store / TestFlight',
        minOs: 'iOS 16.0 or newer',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
    ],
  },
  {
    id: 'usi-desktop',
    name: 'USI Desktop',
    version: 'v0.1.0-preview',
    channel: 'alpha',
    availability: 'in_development',
    targetPhase: 'Phase 0/1 · Identity Foundation',
    releasedAt: null,
    summary:
      'Desktop identity client built alongside the Go core protocol for local SPIF key generation, SpxHash formatting, and local node RPC testing.',
    highlights: [
      'Local SPIF & SpxHash derivation tooling',
      'Direct Go JSON-RPC integration',
      'Foundation client ahead of full Phase 1 USI rollout',
    ],
    platforms: [
      {
        os: 'macos',
        osLabel: 'macOS',
        architecture: 'Apple Silicon (arm64) & Intel (x64)',
        packageFormat: 'Universal Disk Image (.dmg)',
        minOs: 'macOS 12 Monterey or newer',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'windows',
        osLabel: 'Windows',
        architecture: 'x64',
        packageFormat: 'Setup (.exe) / Portable (.zip)',
        minOs: 'Windows 10 / 11 (64-bit)',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
      {
        os: 'linux',
        osLabel: 'Linux',
        architecture: 'x86_64',
        packageFormat: 'AppImage / tar.gz',
        minOs: 'Ubuntu 22.04+, Debian 12+, Fedora 39+',
        downloadUrl: null,
        sha256: null,
        fileSize: null,
      },
    ],
  },
];

export interface DownloadsI18nCopy {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  noticeTitle: string;
  noticeBody: string;
  filterAll: string;
  detectedOs: string;
  statusAvailable: string;
  statusInDev: string;
  statusPlanned: string;
  architectureLabel: string;
  formatLabel: string;
  requirementsLabel: string;
  checksumLabel: string;
  checksumPending: string;
  downloadBtn: string;
  pendingBtn: string;
  copyHash: string;
  copiedHash: string;
  verifyHeading: string;
  verifyBody: string;
}

export const DOWNLOADS_PAGE_I18N: Record<LanguageCode, DownloadsI18nCopy> = {
  en: {
    metaTitle: 'Wallet & Vault Releases | Sphinx Protocol',
    metaDescription:
      'Software release registry for SPIF Wallet, Sphinx Vault, and USI Desktop across macOS, Windows, Linux, Android, and iOS.',
    eyebrow: 'Software Releases',
    title: 'Wallet & Vault for Desktop & Mobile',
    subtitle:
      'Official client builds for macOS, Windows, Linux, Android, and iOS — engineered for post-quantum SPHINCS+ signing, offline custody, and Universal Sovereign Identity.',
    noticeTitle: 'Signed binaries are not published yet',
    noticeBody:
      'No executable installers or mobile store builds are released yet. Verified download links, file sizes, and SHA-256 checksums will appear here automatically after reproducible builds and security audits complete.',
    filterAll: 'All Platforms',
    detectedOs: 'Detected platform',
    statusAvailable: 'Available',
    statusInDev: 'In Development',
    statusPlanned: 'Planned',
    architectureLabel: 'Architecture',
    formatLabel: 'Package',
    requirementsLabel: 'Minimum OS',
    checksumLabel: 'SHA-256',
    checksumPending: 'Published with signed release',
    downloadBtn: 'Download',
    pendingBtn: 'Pending Audit',
    copyHash: 'Copy SHA-256',
    copiedHash: 'Copied',
    verifyHeading: 'How to Verify Future Releases',
    verifyBody:
      'Once signed binaries ship, always compare the downloaded installer or APK against the published SHA-256 digest before running it on your device.',
  },
  id: {
    metaTitle: 'Rilis Wallet & Vault | Sphinx Protocol',
    metaDescription:
      'Registri rilis perangkat lunak untuk SPIF Wallet, Sphinx Vault, dan USI Desktop di macOS, Windows, Linux, Android, dan iOS.',
    eyebrow: 'Rilis Perangkat Lunak',
    title: 'Wallet & Vault untuk Desktop & Mobile',
    subtitle:
      'Klien resmi untuk macOS, Windows, Linux, Android, dan iOS — dirancang untuk tanda tangan pasca-kuantum SPHINCS+, penyimpanan dingin offline, dan Identitas Berdaulat Universal.',
    noticeTitle: 'Biner bertanda tangan belum dipublikasikan',
    noticeBody:
      'Belum ada installer atau aplikasi mobile yang dirilis. Tautan unduhan terverifikasi, ukuran berkas, dan checksum SHA-256 akan tampil otomatis setelah build terverifikasi dan audit keamanan selesai.',
    filterAll: 'Semua Platform',
    detectedOs: 'Platform terdeteksi',
    statusAvailable: 'Tersedia',
    statusInDev: 'Dalam Pengembangan',
    statusPlanned: 'Direncanakan',
    architectureLabel: 'Arsitektur',
    formatLabel: 'Paket',
    requirementsLabel: 'OS Minimum',
    checksumLabel: 'SHA-256',
    checksumPending: 'Dipublikasikan bersama rilis bertanda tangan',
    downloadBtn: 'Unduh',
    pendingBtn: 'Menunggu Audit',
    copyHash: 'Salin SHA-256',
    copiedHash: 'Tersalin',
    verifyHeading: 'Cara Memverifikasi Rilis Mendatang',
    verifyBody:
      'Setelah biner bertanda tangan tersedia, selalu cocokkan berkas unduhan atau APK dengan digest SHA-256 resmi sebelum menjalankannya.',
  },
  zh: {
    metaTitle: '钱包与保险库版本发布 | Sphinx Protocol',
    metaDescription:
      '面向 macOS、Windows、Linux、Android 与 iOS 的 SPIF Wallet、Sphinx Vault 与 USI Desktop 软件版本目录。',
    eyebrow: '软件发布',
    title: '适用于桌面与移动端的钱包与保险库',
    subtitle: '支持 macOS、Windows、Linux、Android 与 iOS 的官方客户端 —— 专为抗量子 SPHINCS+ 签名、离线冷存储与通用主权身份打造。',
    noticeTitle: '签名安装包尚未发布',
    noticeBody: '目前尚无桌面安装包或移动商店版本开放下载。通过可复现构建与安全审计后，此处将自动显示官方下载链接、文件大小与 SHA-256 校验和。',
    filterAll: '全部平台',
    detectedOs: '检测到的平台',
    statusAvailable: '已发布',
    statusInDev: '开发中',
    statusPlanned: '计划中',
    architectureLabel: '架构',
    formatLabel: '安装包格式',
    requirementsLabel: '最低系统要求',
    checksumLabel: 'SHA-256',
    checksumPending: '随签名版本一并公布',
    downloadBtn: '下载',
    pendingBtn: '等待审计',
    copyHash: '复制 SHA-256',
    copiedHash: '已复制',
    verifyHeading: '如何校验未来发布版本',
    verifyBody: '签名安装包或 APK 上线后，请务必在运行前比对下载文件的 SHA-256 摘要与官方公布值。',
  },
  es: {
    metaTitle: 'Versiones de Wallet y Vault | Sphinx Protocol',
    metaDescription:
      'Registro de versiones para SPIF Wallet, Sphinx Vault y USI Desktop en macOS, Windows, Linux, Android e iOS.',
    eyebrow: 'Lanzamientos de Software',
    title: 'Wallet y Vault para Escritorio y Móvil',
    subtitle:
      'Clientes oficiales para macOS, Windows, Linux, Android e iOS — diseñados para firmas poscuánticas SPHINCS+, custodia en frío e Identidad Soberana Universal.',
    noticeTitle: 'Los binarios firmados aún no están publicados',
    noticeBody:
      'Todavía no hay instaladores ni compilaciones móviles disponibles. Los enlaces verificados, tamaños y sumas SHA-256 aparecerán automáticamente tras completar las auditorías.',
    filterAll: 'Todas las plataformas',
    detectedOs: 'Plataforma detectada',
    statusAvailable: 'Disponible',
    statusInDev: 'En desarrollo',
    statusPlanned: 'Planificado',
    architectureLabel: 'Arquitectura',
    formatLabel: 'Paquete',
    requirementsLabel: 'SO mínimo',
    checksumLabel: 'SHA-256',
    checksumPending: 'Se publicará con el lanzamiento firmado',
    downloadBtn: 'Descargar',
    pendingBtn: 'Pendiente de auditoría',
    copyHash: 'Copiar SHA-256',
    copiedHash: 'Copiado',
    verifyHeading: 'Cómo verificar futuras versiones',
    verifyBody:
      'Cuando se publiquen los binarios firmados, compara siempre el instalador o APK descargado con el resumen SHA-256 oficial antes de ejecutarlo.',
  },
  fr: {
    metaTitle: 'Versions Wallet & Vault | Sphinx Protocol',
    metaDescription:
      'Registre des versions pour SPIF Wallet, Sphinx Vault et USI Desktop sur macOS, Windows, Linux, Android et iOS.',
    eyebrow: 'Versions Logicielles',
    title: 'Wallet & Vault pour Ordinateur et Mobile',
    subtitle:
      'Clients officiels pour macOS, Windows, Linux, Android et iOS — conçus pour les signatures post-quantiques SPHINCS+, le stockage à froid et l’identité souveraine universelle.',
    noticeTitle: 'Les binaires signés ne sont pas encore publiés',
    noticeBody:
      'Aucun programme d’installation ni application mobile n’est encore disponible. Les liens vérifiés, tailles et empreintes SHA-256 apparaîtront ici après les audits de sécurité.',
    filterAll: 'Toutes les plateformes',
    detectedOs: 'Plateforme détectée',
    statusAvailable: 'Disponible',
    statusInDev: 'En développement',
    statusPlanned: 'Planifié',
    architectureLabel: 'Architecture',
    formatLabel: 'Paquet',
    requirementsLabel: 'OS minimum',
    checksumLabel: 'SHA-256',
    checksumPending: 'Publié avec la version signée',
    downloadBtn: 'Télécharger',
    pendingBtn: 'Audit en attente',
    copyHash: 'Copier SHA-256',
    copiedHash: 'Copié',
    verifyHeading: 'Comment vérifier les futures versions',
    verifyBody:
      'Dès la publication des binaires signés, comparez systématiquement l’installeur ou l’APK téléchargé avec l’empreinte SHA-256 officielle avant exécution.',
  },
};

export const SOFTWARE_RELEASE_I18N: Record<
  LanguageCode,
  Partial<Record<SoftwareRelease['id'], { summary: string; highlights: string[]; targetPhase: string }>>
> = {
  en: {},
  id: {
    'spif-wallet': {
      targetPhase: 'Fase 1 · Wallet Desktop & Mobile',
      summary:
        'Dompet desktop dan mobile mandiri untuk penandatanganan transaksi SPHINCS+, pengelolaan saldo nSPX/SPX, dan validasi alamat SPIF 4-karakter.',
      highlights: [
        'Alur penandatanganan pasca-kuantum SPHINCS+',
        'Verifikasi alamat SPIF dengan pengelompokan visual',
        'Rilis lintas platform untuk desktop dan mobile',
      ],
    },
    'sphinx-vault': {
      targetPhase: 'Fase 1 · Penyimpanan Dingin & Terisolasi',
      summary:
        'Vault air-gapped dan terisolasi untuk membuat kunci root SPHINCS+, menyimpan cadangan pemulihan terenkripsi, dan verifikasi tanda tangan offline di desktop dan mobile.',
      highlights: [
        'Pembuatan kunci offline & alur tanda tangan air-gapped',
        'Pengarsipan cadangan pemulihan terenkripsi',
        'Tanpa telemetri di build desktop maupun mobile',
      ],
    },
    'usi-desktop': {
      targetPhase: 'Fase 0/1 · Fondasi Identitas',
      summary:
        'Klien identitas desktop yang dibangun bersama protokol inti Go untuk pembuatan kunci SPIF lokal, pemformatan SpxHash, dan uji RPC node lokal.',
      highlights: [
        'Perangkat derivasi SPIF & SpxHash lokal',
        'Integrasi langsung Go JSON-RPC',
        'Klien fondasi menjelang peluncuran USI Fase 1 penuh',
      ],
    },
  },
  zh: {
    'spif-wallet': {
      targetPhase: '阶段 1 · 桌面与移动钱包',
      summary: '面向抗量子 SPHINCS+ 交易签名、nSPX/SPX 余额管理与 4 字符分组 SPIF 地址校验的自托管桌面与移动钱包。',
      highlights: ['抗量子 SPHINCS+ 签名流程', '可视化分组 SPIF 地址校验', '覆盖桌面与移动端的跨平台版本'],
    },
    'sphinx-vault': {
      targetPhase: '阶段 1 · 冷存储与硬件隔离',
      summary: '用于离线生成 SPHINCS+ 根密钥、封装加密恢复备份并在桌面与移动设备上验证离线签名载荷的隔离式保险库。',
      highlights: ['离线密钥生成与隔离签名流程', '加密恢复备份归档', '桌面与移动构建均零遥测'],
    },
    'usi-desktop': {
      targetPhase: '阶段 0/1 · 身份基础',
      summary: '随 Go 核心协议构建的桌面身份客户端，支持本地 SPIF 密钥生成、SpxHash 格式化与本地节点 RPC 测试。',
      highlights: ['本地 SPIF 与 SpxHash 派生工具', '原生 Go JSON-RPC 集成', '面向阶段 1 完整 USI 集成的基础客户端'],
    },
  },
  es: {
    'spif-wallet': {
      targetPhase: 'Fase 1 · Cartera de Escritorio y Móvil',
      summary:
        'Cartera autocustodial de escritorio y móvil para firmas SPHINCS+, saldos nSPX/SPX y validación visual de direcciones SPIF agrupadas.',
      highlights: [
        'Canal de firma poscuántica SPHINCS+',
        'Verificación visual de direcciones SPIF',
        'Lanzamientos multiplataforma para escritorio y móvil',
      ],
    },
    'sphinx-vault': {
      targetPhase: 'Fase 1 · Custodia en Frío y Aislamiento',
      summary:
        'Bóveda aislada para generar claves raíz SPHINCS+, resguardar copias cifradas y verificar firmas sin conexión en dispositivos de escritorio y móviles.',
      highlights: [
        'Generación de claves offline y firma aislada',
        'Archivo cifrado de copias de recuperación',
        'Sin telemetría en versiones de escritorio o móvil',
      ],
    },
    'usi-desktop': {
      targetPhase: 'Fase 0/1 · Base de identidad',
      summary:
        'Cliente de identidad de escritorio desarrollado junto al núcleo Go para generación local de SPIF, SpxHash y pruebas RPC.',
      highlights: [
        'Derivación local SPIF y SpxHash',
        'Integración directa Go JSON-RPC',
        'Cliente base previo al despliegue USI Fase 1',
      ],
    },
  },
  fr: {
    'spif-wallet': {
      targetPhase: 'Phase 1 · Portefeuille Ordinateur & Mobile',
      summary:
        'Portefeuille auto-hébergé pour ordinateur et mobile dédié aux signatures SPHINCS+, aux soldes nSPX/SPX et à la validation visuelle des adresses SPIF.',
      highlights: [
        'Pipeline de signature post-quantique SPHINCS+',
        'Vérification visuelle des adresses SPIF',
        'Versions multiplateformes ordinateur et mobile',
      ],
    },
    'sphinx-vault': {
      targetPhase: 'Phase 1 · Stockage à froid & Isolation',
      summary:
        'Coffre isolé pour générer les clés racines SPHINCS+, chiffrer les sauvegardes et vérifier les signatures hors ligne sur ordinateur et mobile.',
      highlights: [
        'Génération de clés hors ligne et signature isolée',
        'Archivage chiffré des sauvegardes de récupération',
        'Zéro télémétrie sur ordinateur comme sur mobile',
      ],
    },
    'usi-desktop': {
      targetPhase: 'Phase 0/1 · Fondation d’identité',
      summary:
        'Client d’identité bureau conçu avec le noyau Go pour la génération locale SPIF, le formatage SpxHash et les tests RPC locaux.',
      highlights: [
        'Outils locaux de dérivation SPIF & SpxHash',
        'Intégration directe Go JSON-RPC',
        'Client fondation avant le déploiement USI Phase 1',
      ],
    },
  },
};

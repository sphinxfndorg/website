import type { LanguageCode } from '../context/LanguageContext';
import type { ExplorerLookupResult, NetworkStatusResponse } from '../services/blockchainAdapter';

export const PAGE_META_I18N: Record<
  LanguageCode,
  {
    homeTitle: string;
    homeDescription: string;
    blogTitle: string;
    blogDescription: string;
    portalOwnerTitle: string;
    portalInvestorTitle: string;
    portalAuthDescription: string;
    portalDashboardDescription: string;
  }
> = {
  en: {
    homeTitle: 'Sphinx Protocol | Post-Quantum/AI Blockchain for Universal Sovereign Identity',
    homeDescription:
      'SPHINX FND — A cryptographic tree of kindness for humanity. Post-quantum cryptography and Universal Sovereign Identity (USI) built to safeguard personal data, digital authorship, and human sovereignty.',
    blogTitle: 'Blog & Technical Briefings | Sphinx Protocol',
    blogDescription:
      'Read Sphinx Protocol engineering briefings, cryptography notes, and identity research articles maintained in the codebase.',
    portalOwnerTitle: 'Owner Console | Sphinx Protocol',
    portalInvestorTitle: 'Investor Portal | Sphinx Protocol',
    portalAuthDescription:
      'Hardened account access and step-by-step registration for Sphinx Protocol.',
    portalDashboardDescription:
      'Authenticated ICO management, public key binding, claiming, and security settings.',
  },
  id: {
    homeTitle: 'Sphinx Protocol | Blockchain Pasca-Kuantum/AI untuk Identitas Berdaulat Universal',
    homeDescription:
      'SPHINX FND — Kriptografi pasca-kuantum dan Universal Sovereign Identity (USI) yang dibangun untuk menjaga data pribadi, kepengarangan digital, dan kedaulatan manusia.',
    blogTitle: 'Blog & Ringkasan Teknis | Sphinx Protocol',
    blogDescription:
      'Baca ringkasan rekayasa, catatan kriptografi, dan artikel riset identitas Sphinx Protocol.',
    portalOwnerTitle: 'Konsol Pemilik | Sphinx Protocol',
    portalInvestorTitle: 'Portal Investor | Sphinx Protocol',
    portalAuthDescription:
      'Akses akun yang diperkuat dan pendaftaran bertahap untuk Sphinx Protocol.',
    portalDashboardDescription:
      'Pengelolaan ICO terautentikasi, pengikatan kunci publik, klaim, dan pengaturan keamanan.',
  },
  zh: {
    homeTitle: 'Sphinx Protocol | 面向通用主权身份的抗量子/AI 区块链',
    homeDescription:
      'SPHINX FND — 面向人类的后量子密码学与通用主权身份 (USI)，致力于保护个人数据、数字署名与人类主权。',
    blogTitle: '博客与技术简报 | Sphinx Protocol',
    blogDescription: '阅读 Sphinx Protocol 工程简报、密码学笔记与主权身份研究文章。',
    portalOwnerTitle: '所有者控制台 | Sphinx Protocol',
    portalInvestorTitle: '投资者门户 | Sphinx Protocol',
    portalAuthDescription: 'Sphinx Protocol 安全加固账户访问与分步注册流程。',
    portalDashboardDescription: '经认证的 ICO 管理、公钥绑定、领取与安全设置。',
  },
  es: {
    homeTitle: 'Sphinx Protocol | Blockchain Poscuántica/IA para la Identidad Soberana Universal',
    homeDescription:
      'SPHINX FND — Criptografía poscuántica e Identidad Soberana Universal (USI) diseñadas para proteger datos personales, autoría digital y soberanía humana.',
    blogTitle: 'Blog y Notas Técnicas | Sphinx Protocol',
    blogDescription:
      'Lee notas de ingeniería, apuntes criptográficos e investigación de identidad de Sphinx Protocol.',
    portalOwnerTitle: 'Consola de Propietario | Sphinx Protocol',
    portalInvestorTitle: 'Portal de Inversor | Sphinx Protocol',
    portalAuthDescription:
      'Acceso reforzado a la cuenta y registro paso a paso para Sphinx Protocol.',
    portalDashboardDescription:
      'Gestión autenticada de ICO, vinculación de clave pública, reclamo y ajustes de seguridad.',
  },
  fr: {
    homeTitle: 'Sphinx Protocol | Blockchain Post-Quantique/IA pour l’Identité Souveraine Universelle',
    homeDescription:
      'SPHINX FND — Cryptographie post-quantique et Identité Souveraine Universelle (USI) conçues pour protéger les données personnelles, la paternité numérique et la souveraineté humaine.',
    blogTitle: 'Blog et Notes Techniques | Sphinx Protocol',
    blogDescription:
      'Consultez les notes d’ingénierie, dossiers cryptographiques et recherches d’identité de Sphinx Protocol.',
    portalOwnerTitle: 'Console Propriétaire | Sphinx Protocol',
    portalInvestorTitle: 'Portail Investisseur | Sphinx Protocol',
    portalAuthDescription:
      'Accès compte sécurisé et inscription étape par étape pour Sphinx Protocol.',
    portalDashboardDescription:
      'Gestion ICO authentifiée, liaison de clé publique, réclamation et paramètres de sécurité.',
  },
};

export const QUERY_TYPE_LABELS: Record<
  LanguageCode,
  Record<ExplorerLookupResult['queryType'], string>
> = {
  en: {
    spif_address: 'SPIF Address',
    block_height: 'Block Height',
    hash: 'Hash (64-hex)',
    unknown: 'Unknown',
  },
  id: {
    spif_address: 'Alamat SPIF',
    block_height: 'Tinggi Blok',
    hash: 'Hash (64-hex)',
    unknown: 'Tidak Dikenal',
  },
  zh: {
    spif_address: 'SPIF 地址',
    block_height: '区块高度',
    hash: '哈希值 (64-hex)',
    unknown: '未知',
  },
  es: {
    spif_address: 'Dirección SPIF',
    block_height: 'Altura de bloque',
    hash: 'Hash (64-hex)',
    unknown: 'Desconocido',
  },
  fr: {
    spif_address: 'Adresse SPIF',
    block_height: 'Hauteur de bloc',
    hash: 'Hash (64-hex)',
    unknown: 'Inconnu',
  },
};

export function localizeNetworkNotice(
  status: NetworkStatusResponse,
  lang: LanguageCode
): string {
  if (lang === 'en') return status.notice;
  const msg = status.notice;
  const httpMatch = msg.match(/HTTP (\d+)/);
  if (httpMatch) {
    const code = httpMatch[1];
    if (lang === 'id') return `Endpoint yang dikonfigurasi merespons HTTP ${code}. Telemetri langsung tidak tersedia.`;
    if (lang === 'zh') return `已配置的端点返回 HTTP ${code}。当前无法获取实时状态。`;
    if (lang === 'es') return `El endpoint configurado respondió con HTTP ${code}. Telemetría no disponible.`;
    return `Le point de terminaison configuré a renvoyé HTTP ${code}. Télémétrie indisponible.`;
  }
  if (status.connected) {
    if (lang === 'id') return 'Terhubung ke node Sphinx RPC yang dikonfigurasi.';
    if (lang === 'zh') return '已连接到配置的 Sphinx RPC 节点。';
    if (lang === 'es') return 'Conectado al nodo Sphinx RPC configurado.';
    return 'Connecté au nœud Sphinx RPC configuré.';
  }
  if (msg.includes('could not be reached')) {
    if (lang === 'id') return 'Endpoint RPC yang dikonfigurasi tidak dapat dijangkau dari browser. Menampilkan status protokol statis terverifikasi.';
    if (lang === 'zh') return '浏览器无法访问所配置的 RPC 端点，正在显示经核实的静态协议状态。';
    if (lang === 'es') return 'No se pudo acceder al endpoint RPC desde el navegador. Se muestra el estado estático verificado.';
    return 'Le point de terminaison RPC est inaccessible depuis le navigateur. Affichage de l’état statique vérifié.';
  }
  if (lang === 'id') return 'API Publik RPC / Devnet belum aktif di lingkungan ini. Modul inti protokol dibangun dalam Go dan Devnet publik dijadwalkan pada Fase 2.';
  if (lang === 'zh') return '当前环境尚未上线公共 RPC / Devnet API。核心协议模块以 Go 构建，公共开发网计划于阶段 2 发布。';
  if (lang === 'es') return 'La API pública RPC / Devnet aún no está activa en este entorno. Los módulos centrales están escritos en Go y Devnet está previsto para la Fase 2.';
  return 'L’API publique RPC / Devnet n’est pas encore active dans cet environnement. Les modules centraux sont écrits en Go et le Devnet est prévu en Phase 2.';
}

export function localizeExplorerMessage(
  result: ExplorerLookupResult,
  lang: LanguageCode
): string {
  if (lang === 'en') return result.message;
  const httpMatch = result.message.match(/HTTP (\d+)/);
  if (httpMatch) {
    const code = httpMatch[1];
    if (lang === 'id') return `Endpoint penjelajah mengembalikan HTTP ${code}.`;
    if (lang === 'zh') return `浏览器端点返回 HTTP ${code}。`;
    if (lang === 'es') return `El endpoint del explorador devolvió HTTP ${code}.`;
    return `L’API de l’explorateur a renvoyé HTTP ${code}.`;
  }
  if (!result.isValidFormat) {
    if (lang === 'id') return 'Input tidak cocok dengan alamat SPIF yang valid (SPIF + 64 karakter hex), tinggi blok, atau hash hex 64 karakter.';
    if (lang === 'zh') return '输入不符合有效的 SPIF 地址（SPIF + 64 位十六进制字符）、区块高度或 64 位十六进制哈希格式。';
    if (lang === 'es') return 'La entrada no coincide con una dirección SPIF válida (SPIF + 64 hex), altura de bloque o hash de 64 hex.';
    return 'L’entrée ne correspond pas à une adresse SPIF valide (SPIF + 64 hex), une hauteur de bloc ou un hash de 64 caractères hex.';
  }
  if (result.connected && result.found) {
    if (lang === 'id') return 'Data berhasil diambil dari API Penjelajah Sphinx yang dikonfigurasi.';
    if (lang === 'zh') return '已从配置的 Sphinx 浏览器 API 获取记录。';
    if (lang === 'es') return 'Registro obtenido desde la API del explorador Sphinx configurada.';
    return 'Enregistrement récupéré depuis l’API Explorateur Sphinx configurée.';
  }
  if (result.message.includes('Unable to reach')) {
    if (lang === 'id') return 'Tidak dapat menjangkau endpoint API Penjelajah yang dikonfigurasi. Periksa CORS dan ketersediaan node atau buka blocks.sphinxfnd.org.';
    if (lang === 'zh') return '无法访问所配置的浏览器 API 端点。请检查 CORS 与节点状态，或访问 blocks.sphinxfnd.org。';
    if (lang === 'es') return 'No se puede acceder a la API del explorador. Verifica CORS y disponibilidad del nodo o usa blocks.sphinxfnd.org.';
    return 'Impossible de joindre l’API de l’explorateur. Vérifiez CORS et le nœud ou utilisez blocks.sphinxfnd.org.';
  }
  if (lang === 'id') return 'Format terverifikasi. Tidak ada endpoint Sphinx RPC atau API Penjelajah aktif pada sesi ini; hubungkan node Go lokal atau buka blocks.sphinxfnd.org.';
  if (lang === 'zh') return '格式已验证。当前会话未配置在线 Sphinx RPC 或浏览器 API；请连接本地 Go 节点或访问 blocks.sphinxfnd.org。';
  if (lang === 'es') return 'Formato verificado. No hay un endpoint RPC o API del explorador activo en esta sesión; conecta un nodo Go local o abre blocks.sphinxfnd.org.';
  return 'Format vérifié. Aucun nœud Sphinx RPC ni API d’explorateur n’est configuré ; connectez un nœud Go local ou ouvrez blocks.sphinxfnd.org.';
}

export const GENESIS_EXTRA_I18N: Record<LanguageCode, Record<string, string>> = {
  en: {},
  id: {
    'Community Airdrops': 'Airdrop Komunitas',
    Campaigns: 'Kampanye',
    'Founder (Lead)': 'Pendiri (Utama)',
    'Pending owner batch breakdown': 'Menunggu rincian batch pemilik',
    '0% Sold (Community Distribution)': '0% Terjual (Distribusi Komunitas)',
    'Dedicated to open-source research, grants, and long-term stewardship.':
      'Dikhususkan untuk riset sumber terbuka, hibah, dan pengelolaan jangka panjang.',
    'Module-based protocol engineering, audits, and SDK maintenance.':
      'Rekayasa protokol modular, audit keamanan, dan pemeliharaan SDK.',
    'Original Genesis Public ICO Pool; final 200M/250M/300M seller split awaits owner confirmation.':
      'Pool ICO Publik Genesis awal; pembagian penjual 200M/250M/300M menunggu konfirmasi pemilik.',
    'Subject to 4-year vesting with 12-month cliff.':
      'Tunduk pada vesting 4 tahun dengan cliff 12 bulan.',
    'Core engineering and research contributors.':
      'Kontributor rekayasa inti dan riset.',
    'Testnet participation, early builders, and community rewards.':
      'Partisipasi testnet, pengembang awal, dan imbalan komunitas.',
    'Ecosystem outreach and developer initiatives.':
      'Penjangkauan ekosistem dan inisiatif pengembang.',
  },
  zh: {
    'Community Airdrops': '社区空投',
    Campaigns: '生态活动',
    'Founder (Lead)': '首席创始人',
    'Pending owner batch breakdown': '待所有者确认批次细分',
    '0% Sold (Community Distribution)': '0% 已售（社区分发）',
    'Dedicated to open-source research, grants, and long-term stewardship.':
      '专用于开源研究、资助计划与长期生态托管。',
    'Module-based protocol engineering, audits, and SDK maintenance.':
      '模块化协议工程开发、安全审计与 SDK 维护。',
    'Original Genesis Public ICO Pool; final 200M/250M/300M seller split awaits owner confirmation.':
      '原始创世公开 ICO 池；最终 200M/250M/300M 卖方分配待所有者确认。',
    'Subject to 4-year vesting with 12-month cliff.':
      '适用 4 年归属期与 12 个月悬崖期。',
    'Core engineering and research contributors.': '核心工程与研究贡献者。',
    'Testnet participation, early builders, and community rewards.':
      '测试网参与、早期建设者与社区激励。',
    'Ecosystem outreach and developer initiatives.': '生态拓展与开发者扶持计划。',
  },
  es: {
    'Community Airdrops': 'Airdrops comunitarios',
    Campaigns: 'Campañas',
    'Founder (Lead)': 'Fundador (Principal)',
    'Pending owner batch breakdown': 'Pendiente de desglose del propietario',
    '0% Sold (Community Distribution)': '0% Vendido (Distribución comunitaria)',
    'Dedicated to open-source research, grants, and long-term stewardship.':
      'Dedicado a investigación abierta, subvenciones y custodia a largo plazo.',
    'Module-based protocol engineering, audits, and SDK maintenance.':
      'Ingeniería modular del protocolo, auditorías y mantenimiento del SDK.',
    'Original Genesis Public ICO Pool; final 200M/250M/300M seller split awaits owner confirmation.':
      'Fondo ICO público génesis original; el reparto 200M/250M/300M espera confirmación del propietario.',
    'Subject to 4-year vesting with 12-month cliff.':
      'Sujeto a vesting de 4 años con cliff de 12 meses.',
    'Core engineering and research contributors.':
      'Colaboradores centrales de ingeniería e investigación.',
    'Testnet participation, early builders, and community rewards.':
      'Participación en testnet, primeros constructores y recompensas comunitarias.',
    'Ecosystem outreach and developer initiatives.':
      'Difusión del ecosistema e iniciativas para desarrolladores.',
  },
  fr: {
    'Community Airdrops': 'Airdrops communautaires',
    Campaigns: 'Campagnes',
    'Founder (Lead)': 'Fondateur (Principal)',
    'Pending owner batch breakdown': 'En attente de répartition du propriétaire',
    '0% Sold (Community Distribution)': '0 % Vendu (Distribution communautaire)',
    'Dedicated to open-source research, grants, and long-term stewardship.':
      'Dédié à la recherche open-source, aux subventions et à la gouvernance à long terme.',
    'Module-based protocol engineering, audits, and SDK maintenance.':
      'Ingénierie modulaire du protocole, audits et maintenance du SDK.',
    'Original Genesis Public ICO Pool; final 200M/250M/300M seller split awaits owner confirmation.':
      'Réserve ICO publique genèse d’origine ; la répartition 200M/250M/300M attend confirmation.',
    'Subject to 4-year vesting with 12-month cliff.':
      'Soumis à un vesting de 4 ans avec falaise de 12 mois.',
    'Core engineering and research contributors.':
      'Contributeurs cœur en ingénierie et recherche.',
    'Testnet participation, early builders, and community rewards.':
      'Participation au testnet, premiers développeurs et récompenses communautaires.',
    'Ecosystem outreach and developer initiatives.':
      'Rayonnement de l’écosystème et initiatives développeurs.',
  },
};

export interface LocalizedRoundFields {
  name: string;
  status: string;
  allocationSpx: string;
  pricePerSpx: string;
  minimumParticipation: string;
  sourceBreakdown: string;
  vestingTerms: string;
  useOfFunds: string;
}

export const FUNDING_ROUNDS_I18N: Record<
  LanguageCode,
  Partial<Record<'angel' | 'private' | 'public', LocalizedRoundFields>>
> = {
  en: {},
  id: {
    angel: {
      name: 'Batch 1 — Angel Round',
      status: 'Direncanakan / Pra-Mainnet',
      allocationSpx: '200.000.000 SPX (16,13% dari Genesis)',
      pricePerSpx: '$0.06 USD (Draf / Dikunci saat Buka)',
      minimumParticipation: 'Setara $100 USD',
      sourceBreakdown: 'Menunggu konfirmasi pemilik (pool penjual dikosongkan hingga dikonfirmasi)',
      vestingTerms: 'Cliff 6 bulan + vesting linear 18 bulan (pasca-mainnet)',
      useOfFunds: 'Ekspansi tim inti, pengembangan kontrak pintar, dan audit keamanan',
    },
    private: {
      name: 'Batch 2 — Private Sale',
      status: 'Direncanakan / Pra-Mainnet',
      allocationSpx: '250.000.000 SPX (20,16% dari Genesis)',
      pricePerSpx: '$0.24 USD (Draf / Dikunci saat Buka)',
      minimumParticipation: 'Setara $100 USD',
      sourceBreakdown: 'Menunggu konfirmasi pemilik (pool penjual dikosongkan hingga dikonfirmasi)',
      vestingTerms: 'Cliff 3 bulan + vesting linear 12 bulan (pasca-mainnet)',
      useOfFunds: 'Hibah ekosistem, skalabilitas infrastruktur, kepatuhan, dan kesiapan jaringan',
    },
    public: {
      name: 'Batch 3 — Public ICO',
      status: 'Direncanakan / Pra-Mainnet',
      allocationSpx: '300.000.000 SPX (24,19% dari Genesis)',
      pricePerSpx: '$0.528 USD (Draf / Dikunci saat Buka)',
      minimumParticipation: 'Setara $100 USD',
      sourceBreakdown: 'Menunggu konfirmasi pemilik (pool penjual dikosongkan hingga dikonfirmasi)',
      vestingTerms: 'Tanpa vesting — terbuka saat Token Generation Event (TGE) pasca-mainnet',
      useOfFunds: 'Operasional protokol, infrastruktur likuiditas, dan imbalan komunitas',
    },
  },
  zh: {
    angel: {
      name: '批次 1 — 天使轮',
      status: '规划中 / 主网前',
      allocationSpx: '200,000,000 SPX（占创世 16.13%）',
      pricePerSpx: '$0.06 USD（草案 / 开启时锁定）',
      minimumParticipation: '等值 $100 USD',
      sourceBreakdown: '待所有者确认（确认前卖方池留空）',
      vestingTerms: '6 个月悬崖期 + 18 个月线性释放（主网后）',
      useOfFunds: '核心团队扩充、智能合约开发与安全审计',
    },
    private: {
      name: '批次 2 — 私募轮',
      status: '规划中 / 主网前',
      allocationSpx: '250,000,000 SPX（占创世 20.16%）',
      pricePerSpx: '$0.24 USD（草案 / 开启时锁定）',
      minimumParticipation: '等值 $100 USD',
      sourceBreakdown: '待所有者确认（确认前卖方池留空）',
      vestingTerms: '3 个月悬崖期 + 12 个月线性释放（主网后）',
      useOfFunds: '生态资助、基础设施扩容、合规与网络就绪',
    },
    public: {
      name: '批次 3 — 公开 ICO',
      status: '规划中 / 主网前',
      allocationSpx: '300,000,000 SPX（占创世 24.19%）',
      pricePerSpx: '$0.528 USD（草案 / 开启时锁定）',
      minimumParticipation: '等值 $100 USD',
      sourceBreakdown: '待所有者确认（确认前卖方池留空）',
      vestingTerms: '无锁仓 — 主网后代币生成事件 (TGE) 即刻解锁',
      useOfFunds: '协议运营、流动性基础设施与社区激励',
    },
  },
  es: {
    angel: {
      name: 'Lote 1 — Ronda Ángel',
      status: 'Planificado / Pre-Mainnet',
      allocationSpx: '200.000.000 SPX (16,13% de Génesis)',
      pricePerSpx: '$0.06 USD (Borrador / Fijo al abrir)',
      minimumParticipation: 'Equivalente a $100 USD',
      sourceBreakdown: 'Pendiente de confirmación del propietario',
      vestingTerms: 'Cliff de 6 meses + 18 meses lineal (post-mainnet)',
      useOfFunds: 'Expansión del equipo central, contratos inteligentes y auditorías',
    },
    private: {
      name: 'Lote 2 — Venta Privada',
      status: 'Planificado / Pre-Mainnet',
      allocationSpx: '250.000.000 SPX (20,16% de Génesis)',
      pricePerSpx: '$0.24 USD (Borrador / Fijo al abrir)',
      minimumParticipation: 'Equivalente a $100 USD',
      sourceBreakdown: 'Pendiente de confirmación del propietario',
      vestingTerms: 'Cliff de 3 meses + 12 meses lineal (post-mainnet)',
      useOfFunds: 'Subvenciones, escala de infraestructura, cumplimiento y red',
    },
    public: {
      name: 'Lote 3 — ICO Pública',
      status: 'Planificado / Pre-Mainnet',
      allocationSpx: '300.000.000 SPX (24,19% de Génesis)',
      pricePerSpx: '$0.528 USD (Borrador / Fijo al abrir)',
      minimumParticipation: 'Equivalente a $100 USD',
      sourceBreakdown: 'Pendiente de confirmación del propietario',
      vestingTerms: 'Sin vesting — desbloqueo en TGE post-mainnet',
      useOfFunds: 'Operaciones del protocolo, liquidez y recompensas comunitarias',
    },
  },
  fr: {
    angel: {
      name: 'Lot 1 — Tour Angel',
      status: 'Prévu / Pré-Mainnet',
      allocationSpx: '200 000 000 SPX (16,13 % de la Genèse)',
      pricePerSpx: '$0.06 USD (Provisoire / Fixé à l’ouverture)',
      minimumParticipation: 'Équivalent 100 $ USD',
      sourceBreakdown: 'En attente de confirmation du propriétaire',
      vestingTerms: 'Falaise 6 mois + 18 mois linéaire (post-mainnet)',
      useOfFunds: 'Expansion de l’équipe cœur, contrats intelligents et audits',
    },
    private: {
      name: 'Lot 2 — Vente Privée',
      status: 'Prévu / Pré-Mainnet',
      allocationSpx: '250 000 000 SPX (20,16 % de la Genèse)',
      pricePerSpx: '$0.24 USD (Provisoire / Fixé à l’ouverture)',
      minimumParticipation: 'Équivalent 100 $ USD',
      sourceBreakdown: 'En attente de confirmation du propriétaire',
      vestingTerms: 'Falaise 3 mois + 12 mois linéaire (post-mainnet)',
      useOfFunds: 'Subventions, infrastructure, conformité et préparation réseau',
    },
    public: {
      name: 'Lot 3 — ICO Publique',
      status: 'Prévu / Pré-Mainnet',
      allocationSpx: '300 000 000 SPX (24,19 % de la Genèse)',
      pricePerSpx: '$0.528 USD (Provisoire / Fixé à l’ouverture)',
      minimumParticipation: 'Équivalent 100 $ USD',
      sourceBreakdown: 'En attente de confirmation du propriétaire',
      vestingTerms: 'Sans vesting — déblocage au TGE post-mainnet',
      useOfFunds: 'Opérations du protocole, liquidité et récompenses communautaires',
    },
  },
};

export const DOWNLOADS_EXTRA_I18N: Record<
  LanguageCode,
  {
    checksumTag: string;
    custodyLink: string;
    securityLink: string;
    orNewer: string;
    offlineSigner: string;
    secureEnclave: string;
    portable: string;
    signedApk: string;
    verifiableApk: string;
    universalDmg: string;
    codeCommentWin: string;
    codeCommentUnix: string;
  }
> = {
  en: {
    checksumTag: 'SHA-256 Checksum',
    custodyLink: 'Read the Desktop Custody Blueprint',
    securityLink: 'Review Security & Disclosure Policy',
    orNewer: 'or newer',
    offlineSigner: 'Offline Signer',
    secureEnclave: 'Secure Enclave Companion',
    portable: 'Portable',
    signedApk: 'Signed APK / Google Play',
    verifiableApk: 'Verifiable APK (.apk)',
    universalDmg: 'Universal Disk Image (.dmg)',
    codeCommentWin: '# Windows (PowerShell)',
    codeCommentUnix: '# macOS / Linux / Android APK',
  },
  id: {
    checksumTag: 'Checksum SHA-256',
    custodyLink: 'Baca Cetak Biru Kustodi Desktop',
    securityLink: 'Tinjau Kebijakan Keamanan & Pengungkapan',
    orNewer: 'atau lebih baru',
    offlineSigner: 'Penandatangan Offline',
    secureEnclave: 'Pendamping Secure Enclave',
    portable: 'Portabel',
    signedApk: 'APK Bertanda Tangan / Google Play',
    verifiableApk: 'APK Terverifikasi (.apk)',
    universalDmg: 'Disk Image Universal (.dmg)',
    codeCommentWin: '# Windows (PowerShell)',
    codeCommentUnix: '# macOS / Linux / Android APK',
  },
  zh: {
    checksumTag: 'SHA-256 校验和',
    custodyLink: '阅读桌面托管架构蓝图',
    securityLink: '查看安全与漏洞披露政策',
    orNewer: '或更高版本',
    offlineSigner: '离线签名器',
    secureEnclave: '安全隔区伴侣应用',
    portable: '便携版',
    signedApk: '签名 APK / Google Play',
    verifiableApk: '可校验 APK (.apk)',
    universalDmg: '通用磁盘映像 (.dmg)',
    codeCommentWin: '# Windows (PowerShell)',
    codeCommentUnix: '# macOS / Linux / Android APK',
  },
  es: {
    checksumTag: 'Suma de verificación SHA-256',
    custodyLink: 'Leer el diseño de custodia de escritorio',
    securityLink: 'Revisar política de seguridad y divulgación',
    orNewer: 'o superior',
    offlineSigner: 'Firmante sin conexión',
    secureEnclave: 'Complemento Secure Enclave',
    portable: 'Portátil',
    signedApk: 'APK firmado / Google Play',
    verifiableApk: 'APK verificable (.apk)',
    universalDmg: 'Imagen de disco universal (.dmg)',
    codeCommentWin: '# Windows (PowerShell)',
    codeCommentUnix: '# macOS / Linux / Android APK',
  },
  fr: {
    checksumTag: 'Empreinte SHA-256',
    custodyLink: 'Lire l’architecture de garde bureau',
    securityLink: 'Consulter la politique de sécurité',
    orNewer: 'ou plus récent',
    offlineSigner: 'Signataire hors ligne',
    secureEnclave: 'Compagnon Secure Enclave',
    portable: 'Portable',
    signedApk: 'APK signé / Google Play',
    verifiableApk: 'APK vérifiable (.apk)',
    universalDmg: 'Image disque universelle (.dmg)',
    codeCommentWin: '# Windows (PowerShell)',
    codeCommentUnix: '# macOS / Linux / Android APK',
  },
};

export function localizePlatformText(value: string, lang: LanguageCode): string {
  if (lang === 'en') return value;
  const ex = DOWNLOADS_EXTRA_I18N[lang];
  return value
    .replace('or newer', ex.orNewer)
    .replace('Offline Signer', ex.offlineSigner)
    .replace('Secure Enclave Companion', ex.secureEnclave)
    .replace('Portable', ex.portable)
    .replace('Signed APK / Google Play', ex.signedApk)
    .replace('Verifiable APK (.apk)', ex.verifiableApk)
    .replace('Universal Disk Image (.dmg)', ex.universalDmg);
}

export const FOUNDATION_PREVIEW_BTN_I18N: Record<LanguageCode, string> = {
  en: 'Preview Foundation Page',
  id: 'Pratinjau Halaman Yayasan',
  zh: '预览基金会页面',
  es: 'Vista previa de la Fundación',
  fr: 'Aperçu de la page Fondation',
};

export const PORTAL_TABS_I18N: Record<
  LanguageCode,
  {
    owner: Record<'batches' | 'orders' | 'ledger' | 'treasury' | 'audit', string>;
    investor: Record<'buy' | 'key' | 'orders', string>;
  }
> = {
  en: {
    owner: {
      batches: '3-Batch Sale Manager',
      orders: 'Orders & Verify',
      ledger: 'Investor Key Ledger',
      treasury: 'Treasury & Mainnet',
      audit: 'Audit Log',
    },
    investor: {
      buy: 'Buy SPX (3 Batches)',
      key: 'My Key Binding',
      orders: 'My Orders & Claim',
    },
  },
  id: {
    owner: {
      batches: 'Manajer Penjualan 3-Batch',
      orders: 'Pesanan & Verifikasi',
      ledger: 'Buku Besar Kunci Investor',
      treasury: 'Perbendaharaan & Mainnet',
      audit: 'Log Audit',
    },
    investor: {
      buy: 'Beli SPX (3 Batch)',
      key: 'Pengikatan Kunci Saya',
      orders: 'Pesanan & Klaim Saya',
    },
  },
  zh: {
    owner: {
      batches: '三批次销售管理',
      orders: '订单与核验',
      ledger: '投资者公钥账本',
      treasury: '国库与主网',
      audit: '审计日志',
    },
    investor: {
      buy: '购买 SPX（三批次）',
      key: '我的公钥绑定',
      orders: '我的订单与领取',
    },
  },
  es: {
    owner: {
      batches: 'Gestor de Venta 3-Lotes',
      orders: 'Pedidos y Verificación',
      ledger: 'Registro de Claves',
      treasury: 'Tesorería y Mainnet',
      audit: 'Registro de Auditoría',
    },
    investor: {
      buy: 'Comprar SPX (3 Lotes)',
      key: 'Mi Clave Vinculada',
      orders: 'Mis Pedidos y Reclamo',
    },
  },
  fr: {
    owner: {
      batches: 'Gestion Vente 3-Lots',
      orders: 'Commandes & Vérification',
      ledger: 'Registre des Clés',
      treasury: 'Trésorerie & Mainnet',
      audit: 'Journal d’Audit',
    },
    investor: {
      buy: 'Acheter SPX (3 Lots)',
      key: 'Ma Liaison de Clé',
      orders: 'Mes Commandes & Réclamation',
    },
  },
};

export const COMPONENT_UI_I18N: Record<
  LanguageCode,
  {
    emptyArticlePreview: string;
    refreshStatusAria: string;
    sampleKeypairAria: string;
  }
> = {
  en: {
    emptyArticlePreview: 'Article body preview will appear here as you write.',
    refreshStatusAria: 'Refresh protocol status',
    sampleKeypairAria: 'Show sample SPIF keypair',
  },
  id: {
    emptyArticlePreview: 'Pratinjau isi artikel akan muncul di sini saat Anda menulis.',
    refreshStatusAria: 'Segarkan status protokol',
    sampleKeypairAria: 'Tampilkan contoh pasangan kunci SPIF',
  },
  zh: {
    emptyArticlePreview: '文章正文预览将在您编写时显示于此。',
    refreshStatusAria: '刷新协议状态',
    sampleKeypairAria: '显示示例 SPIF 密钥对',
  },
  es: {
    emptyArticlePreview: 'La vista previa del artículo aparecerá aquí mientras escribes.',
    refreshStatusAria: 'Actualizar estado del protocolo',
    sampleKeypairAria: 'Mostrar par de claves SPIF de ejemplo',
  },
  fr: {
    emptyArticlePreview: 'L’aperçu de l’article apparaîtra ici pendant la rédaction.',
    refreshStatusAria: 'Actualiser l’état du protocole',
    sampleKeypairAria: 'Afficher la paire de clés SPIF exemple',
  },
};

export const TREASURY_DIAGRAM_I18N: Record<
  LanguageCode,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    justNow: string;
    updatedPrefix: string;
    autoSuffix: string;
    connecting: string;
    paused: string;
    refreshing: string;
    refreshNow: string;
    errorText: string;
    loadingBalances: string;
    noData: string;
    kpiValue: string;
    verifiedTxSingular: string;
    verifiedTxPlural: string;
    kpiSold: string;
    ofCap: string;
    kpiPending: string;
    reserved: string;
    kpiStage: string;
    noneOpen: string;
    noStageOpen: string;
    soldShort: string;
    chartTitle: string;
    chartSub: string;
    chartAria: string;
    receivedSuffix: string;
    ofTreasury: string;
    verifiedTotal: string;
    verifiedTxShort: string;
    awaitingDeposits: string;
    notYetAvailable: string;
    pendingLabel: string;
    noDepositsYet: string;
    showRoutes: string;
    hideRoutes: string;
    routesSuffix: string;
    colAssetNetwork: string;
    colDecConfs: string;
    colVerified: string;
    colUsdValue: string;
    colTx: string;
    contractPrefix: string;
    dualSources: string;
    stageTitle: string;
    stageSub: string;
    totalPoolSold: string;
    ofTotalPool: string;
    statVerifiedSpx: string;
    statStageSold: string;
    statPoolShare: string;
    statRaisedUsd: string;
    sellersLabel: string;
    sellersPending: string;
    footerNote: string;
  }
> = {
  en: {
    eyebrow: 'Live Treasury Transparency',
    title: 'Real-Time Treasury Balance & Stage Sales',
    subtitle:
      'Verified cryptocurrency receipts transferred to the official Sphinx treasury and the corresponding SPX allocation sold in each stage. Updates automatically every 15 seconds.',
    justNow: 'Just now',
    updatedPrefix: 'Updated',
    autoSuffix: 'Auto 15s',
    connecting: 'Connecting to ledger...',
    paused: 'Live feed paused',
    refreshing: 'Refreshing...',
    refreshNow: 'Refresh Now',
    errorText: 'Unable to reach the live treasury ledger right now. Retrying automatically.',
    loadingBalances: 'Loading verified treasury balances...',
    noData: 'No treasury data available yet.',
    kpiValue: 'Verified Treasury Value',
    verifiedTxSingular: 'verified transaction',
    verifiedTxPlural: 'verified transactions',
    kpiSold: 'Verified SPX Sold',
    ofCap: 'of',
    kpiPending: 'Pending Verification',
    reserved: 'SPX reserved',
    kpiStage: 'Active Sale Stage',
    noneOpen: 'None Open',
    noStageOpen: 'No stage currently open',
    soldShort: 'sold',
    chartTitle: 'Treasury Receipts by Cryptocurrency',
    chartSub: 'Verified share of treasury',
    chartAria: 'Verified treasury cryptocurrency composition',
    receivedSuffix: 'Received',
    ofTreasury: 'of treasury',
    verifiedTotal: 'Verified Total',
    verifiedTxShort: 'verified tx',
    awaitingDeposits: 'Awaiting deposits',
    notYetAvailable: 'Not yet available',
    pendingLabel: 'Pending',
    noDepositsYet: 'No verified deposits yet',
    showRoutes: 'Show',
    hideRoutes: 'Hide',
    routesSuffix: 'routes',
    colAssetNetwork: 'Asset / Network',
    colDecConfs: 'Dec / Confs',
    colVerified: 'Verified',
    colUsdValue: 'USD Value',
    colTx: 'Tx',
    contractPrefix: 'Contract',
    dualSources: '2 sources',
    stageTitle: 'SPX Sold by Sale Stage',
    stageSub: 'Verified allocations vs stage cap',
    totalPoolSold: 'Total ICO Pool Sold',
    ofTotalPool: 'of total sale pool',
    statVerifiedSpx: 'Verified SPX',
    statStageSold: 'Stage Sold %',
    statPoolShare: 'Pool Share %',
    statRaisedUsd: 'Raised (USD value)',
    sellersLabel: 'Sellers:',
    sellersPending: 'Sellers: Pending owner confirmation',
    footerNote:
      'Accepted treasury cryptocurrencies: ZEC, BTC, ETH, and USDT. Public aggregate view only — zero investor emails, account IDs, or private sender addresses are exposed.',
  },
  id: {
    eyebrow: 'Transparansi Perbendaharaan Langsung',
    title: 'Saldo Perbendaharaan & Penjualan Tahap Real-Time',
    subtitle:
      'Penerimaan kripto terverifikasi ke perbendaharaan resmi Sphinx beserta alokasi SPX yang terjual di tiap tahap. Diperbarui otomatis setiap 15 detik.',
    justNow: 'Baru saja',
    updatedPrefix: 'Diperbarui',
    autoSuffix: 'Otomatis 15 dtk',
    connecting: 'Menghubungkan ke buku besar...',
    paused: 'Umpan langsung dijeda',
    refreshing: 'Menyegarkan...',
    refreshNow: 'Segarkan Sekarang',
    errorText: 'Tidak dapat menjangkau buku besar perbendaharaan saat ini. Mencoba ulang otomatis.',
    loadingBalances: 'Memuat saldo perbendaharaan terverifikasi...',
    noData: 'Belum ada data perbendaharaan.',
    kpiValue: 'Nilai Perbendaharaan Terverifikasi',
    verifiedTxSingular: 'transaksi terverifikasi',
    verifiedTxPlural: 'transaksi terverifikasi',
    kpiSold: 'SPX Terverifikasi Terjual',
    ofCap: 'dari batas',
    kpiPending: 'Menunggu Verifikasi',
    reserved: 'SPX dicadangkan',
    kpiStage: 'Tahap Penjualan Aktif',
    noneOpen: 'Belum Ada yang Buka',
    noStageOpen: 'Tidak ada tahap yang sedang dibuka',
    soldShort: 'terjual',
    chartTitle: 'Penerimaan Perbendaharaan per Kripto',
    chartSub: 'Porsi terverifikasi perbendaharaan',
    chartAria: 'Komposisi kripto perbendaharaan terverifikasi',
    receivedSuffix: 'Diterima',
    ofTreasury: 'dari perbendaharaan',
    verifiedTotal: 'Total Terverifikasi',
    verifiedTxShort: 'tx terverifikasi',
    awaitingDeposits: 'Menunggu setoran',
    notYetAvailable: 'Belum tersedia',
    pendingLabel: 'Tertunda',
    noDepositsYet: 'Belum ada setoran terverifikasi',
    showRoutes: 'Tampilkan',
    hideRoutes: 'Sembunyikan',
    routesSuffix: 'rute',
    colAssetNetwork: 'Aset / Jaringan',
    colDecConfs: 'Des / Konf',
    colVerified: 'Terverifikasi',
    colUsdValue: 'Nilai USD',
    colTx: 'Tx',
    contractPrefix: 'Kontrak',
    dualSources: '2 sumber',
    stageTitle: 'SPX Terjual per Tahap Penjualan',
    stageSub: 'Alokasi terverifikasi dibanding batas tahap',
    totalPoolSold: 'Total Pool ICO Terjual',
    ofTotalPool: 'dari total pool penjualan',
    statVerifiedSpx: 'SPX Terverifikasi',
    statStageSold: '% Tahap Terjual',
    statPoolShare: '% Porsi Pool',
    statRaisedUsd: 'Terkumpul (nilai USD)',
    sellersLabel: 'Penjual:',
    sellersPending: 'Penjual: Menunggu konfirmasi pemilik',
    footerNote:
      'Kripto perbendaharaan yang diterima: ZEC, BTC, ETH, dan USDT. Tampilan agregat publik saja — tanpa menampilkan email investor, ID akun, atau alamat pengirim pribadi.',
  },
  zh: {
    eyebrow: '实时国库透明度',
    title: '实时国库余额与各阶段销售进度',
    subtitle:
      '转入 Sphinx 官方国库的经核实加密货币入账及各阶段已售 SPX 分配情况，每 15 秒自动更新。',
    justNow: '刚刚',
    updatedPrefix: '更新于',
    autoSuffix: '每 15 秒自动',
    connecting: '正在连接账本…',
    paused: '实时源已暂停',
    refreshing: '刷新中…',
    refreshNow: '立即刷新',
    errorText: '暂时无法访问实时国库账本，正在自动重试。',
    loadingBalances: '正在加载已核实国库余额…',
    noData: '暂无国库数据。',
    kpiValue: '已核实国库价值',
    verifiedTxSingular: '笔已核实交易',
    verifiedTxPlural: '笔已核实交易',
    kpiSold: '已核实售出 SPX',
    ofCap: '占上限',
    kpiPending: '待核验金额',
    reserved: 'SPX 已预留',
    kpiStage: '当前开放阶段',
    noneOpen: '暂未开放',
    noStageOpen: '当前没有开放的销售阶段',
    soldShort: '已售',
    chartTitle: '按币种统计的国库入账',
    chartSub: '已核实国库占比',
    chartAria: '已核实国库加密货币构成',
    receivedSuffix: '已收到',
    ofTreasury: '占国库',
    verifiedTotal: '已核实总额',
    verifiedTxShort: '笔已核实',
    awaitingDeposits: '等待入金',
    notYetAvailable: '暂不可用',
    pendingLabel: '待确认',
    noDepositsYet: '暂无已核实入金',
    showRoutes: '展开',
    hideRoutes: '隐藏',
    routesSuffix: '条通道',
    colAssetNetwork: '资产 / 网络',
    colDecConfs: '精度 / 确认',
    colVerified: '已核实',
    colUsdValue: 'USD 估值',
    colTx: '交易数',
    contractPrefix: '合约',
    dualSources: '双源核验',
    stageTitle: '按销售阶段统计已售 SPX',
    stageSub: '已核实分配 vs 阶段上限',
    totalPoolSold: 'ICO 池总已售',
    ofTotalPool: '占总销售池',
    statVerifiedSpx: '已核实 SPX',
    statStageSold: '阶段售出 %',
    statPoolShare: '总池占比 %',
    statRaisedUsd: '筹集金额 (USD)',
    sellersLabel: '卖方池：',
    sellersPending: '卖方池：待所有者确认',
    footerNote:
      '接受的国库币种：ZEC、BTC、ETH 和 USDT。仅公开聚合视图，不披露任何投资者邮箱、账户 ID 或私人发送地址。',
  },
  es: {
    eyebrow: 'Transparencia de Tesorería en Vivo',
    title: 'Saldo de Tesorería y Ventas por Etapa en Tiempo Real',
    subtitle:
      'Ingresos verificados en criptomonedas enviados a la tesorería oficial de Sphinx y la asignación SPX vendida en cada etapa. Actualización automática cada 15 segundos.',
    justNow: 'Ahora mismo',
    updatedPrefix: 'Actualizado',
    autoSuffix: 'Auto 15s',
    connecting: 'Conectando al registro...',
    paused: 'Actualización pausada',
    refreshing: 'Actualizando...',
    refreshNow: 'Actualizar ahora',
    errorText: 'No se puede acceder al registro de tesorería ahora. Reintentando automáticamente.',
    loadingBalances: 'Cargando saldos verificados...',
    noData: 'Aún no hay datos de tesorería disponibles.',
    kpiValue: 'Valor Verificado en Tesorería',
    verifiedTxSingular: 'transacción verificada',
    verifiedTxPlural: 'transacciones verificadas',
    kpiSold: 'SPX Verificados Vendidos',
    ofCap: 'de',
    kpiPending: 'Pendiente de Verificación',
    reserved: 'SPX reservados',
    kpiStage: 'Etapa de Venta Activa',
    noneOpen: 'Ninguna abierta',
    noStageOpen: 'Ninguna etapa abierta actualmente',
    soldShort: 'vendido',
    chartTitle: 'Ingresos de Tesorería por Criptomoneda',
    chartSub: 'Cuota verificada',
    chartAria: 'Composición de criptomonedas verificadas en tesorería',
    receivedSuffix: 'Recibido',
    ofTreasury: 'de tesorería',
    verifiedTotal: 'Total verificado',
    verifiedTxShort: 'tx verificadas',
    awaitingDeposits: 'Esperando depósitos',
    notYetAvailable: 'No disponible aún',
    pendingLabel: 'Pendiente',
    noDepositsYet: 'Aún sin depósitos verificados',
    showRoutes: 'Mostrar',
    hideRoutes: 'Ocultar',
    routesSuffix: 'rutas',
    colAssetNetwork: 'Activo / Red',
    colDecConfs: 'Dec / Confs',
    colVerified: 'Verificado',
    colUsdValue: 'Valor USD',
    colTx: 'Tx',
    contractPrefix: 'Contrato',
    dualSources: '2 fuentes',
    stageTitle: 'SPX Vendidos por Etapa',
    stageSub: 'Asignaciones verificadas frente al límite',
    totalPoolSold: 'Total del Fondo ICO Vendido',
    ofTotalPool: 'del fondo total',
    statVerifiedSpx: 'SPX Verificados',
    statStageSold: '% Etapa Vendido',
    statPoolShare: '% del Fondo',
    statRaisedUsd: 'Recaudado (USD)',
    sellersLabel: 'Vendedores:',
    sellersPending: 'Vendedores: Pendiente de confirmación del propietario',
    footerNote:
      'Criptomonedas aceptadas: ZEC, BTC, ETH y USDT. Vista pública agregada únicamente — no se exponen correos, IDs de cuenta ni direcciones privadas.',
  },
  fr: {
    eyebrow: 'Transparence de Trésorerie en Direct',
    title: 'Solde de Trésorerie & Ventes par Étape en Temps Réel',
    subtitle:
      'Reçus crypto vérifiés transférés vers la trésorerie officielle Sphinx et allocation SPX vendue à chaque étape. Mise à jour automatique toutes les 15 secondes.',
    justNow: 'À l’instant',
    updatedPrefix: 'Mis à jour',
    autoSuffix: 'Auto 15s',
    connecting: 'Connexion au registre...',
    paused: 'Flux en pause',
    refreshing: 'Actualisation...',
    refreshNow: 'Actualiser',
    errorText: 'Impossible d’accéder au registre de trésorerie pour le moment. Nouvelle tentative automatique.',
    loadingBalances: 'Chargement des soldes vérifiés...',
    noData: 'Aucune donnée de trésorerie disponible.',
    kpiValue: 'Valeur Vérifiée en Trésorerie',
    verifiedTxSingular: 'transaction vérifiée',
    verifiedTxPlural: 'transactions vérifiées',
    kpiSold: 'SPX Vérifiés Vendus',
    ofCap: 'sur',
    kpiPending: 'En Attente de Vérification',
    reserved: 'SPX réservés',
    kpiStage: 'Étape Active',
    noneOpen: 'Aucune ouverte',
    noStageOpen: 'Aucune étape ouverte actuellement',
    soldShort: 'vendu',
    chartTitle: 'Reçus par Cryptomonnaie',
    chartSub: 'Part vérifiée de la trésorerie',
    chartAria: 'Répartition des cryptomonnaies vérifiées',
    receivedSuffix: 'Reçu',
    ofTreasury: 'de la trésorerie',
    verifiedTotal: 'Total vérifié',
    verifiedTxShort: 'tx vérifiées',
    awaitingDeposits: 'En attente de dépôts',
    notYetAvailable: 'Pas encore disponible',
    pendingLabel: 'En attente',
    noDepositsYet: 'Aucun dépôt vérifié',
    showRoutes: 'Afficher',
    hideRoutes: 'Masquer',
    routesSuffix: 'routes',
    colAssetNetwork: 'Actif / Réseau',
    colDecConfs: 'Déc / Confs',
    colVerified: 'Vérifié',
    colUsdValue: 'Valeur USD',
    colTx: 'Tx',
    contractPrefix: 'Contrat',
    dualSources: '2 sources',
    stageTitle: 'SPX Vendus par Étape',
    stageSub: 'Allocations vérifiées vs plafond',
    totalPoolSold: 'Total ICO Vendu',
    ofTotalPool: 'du pool total',
    statVerifiedSpx: 'SPX Vérifiés',
    statStageSold: '% Étape Vendue',
    statPoolShare: '% du Pool',
    statRaisedUsd: 'Collecté (USD)',
    sellersLabel: 'Vendeurs :',
    sellersPending: 'Vendeurs : En attente de confirmation',
    footerNote:
      'Cryptomonnaies acceptées : ZEC, BTC, ETH et USDT. Vue publique agrégée uniquement — aucun e-mail, identifiant ni adresse privée n’est exposé.',
  },
};

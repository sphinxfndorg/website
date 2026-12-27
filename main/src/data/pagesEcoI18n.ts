import type { LanguageCode } from '../context/LanguageContext';

export interface EcosystemPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  allFilter: string;
  emptyFilter: string;
}

export const ECOSYSTEM_PAGE_I18N: Record<LanguageCode, EcosystemPageTranslation> = {
  en: {
    metaTitle: 'Ecosystem & Applications | Sphinx Protocol',
    metaDescription:
      'Explore the Sphinx Protocol product ecosystem: USI Desktop, SPIF Wallet, Smart Contracts, Developer SDK, Blockchain Explorer, and Digital Asset Verification.',
    eyebrow: 'Ecosystem Registry',
    title: 'Protocol Applications & Tooling Status',
    subtitle:
      'Every product and developer module in the Sphinx ecosystem is tracked transparently with its verified delivery status—never presenting in-development or research items as shipped downloads.',
    allFilter: 'All',
    emptyFilter: 'No ecosystem items currently match the “{filter}” status filter.',
  },
  id: {
    metaTitle: 'Ekosistem & Aplikasi | Sphinx Protocol',
    metaDescription:
      'Jelajahi ekosistem produk Sphinx Protocol: USI Desktop, Dompet SPIF, Kontrak Pintar, SDK Pengembang, Penjelajah Blockchain, dan Verifikasi Aset Digital.',
    eyebrow: 'Registri Ekosistem',
    title: 'Aplikasi Protokol & Status Perangkat',
    subtitle:
      'Setiap produk dan modul pengembang di ekosistem Sphinx dilacak secara transparan sesuai status pengirimannya yang terverifikasi—tidak pernah menampilkan item pengembangan atau riset sebagai rilis jadi.',
    allFilter: 'Semua',
    emptyFilter: 'Belum ada item ekosistem yang cocok dengan filter status “{filter}”.',
  },
  zh: {
    metaTitle: '生态与应用 | Sphinx Protocol',
    metaDescription: '探索 Sphinx Protocol 产品生态：USI Desktop、SPIF 钱包、智能合约、开发者 SDK、区块链浏览器与数字资产验证。',
    eyebrow: '生态目录',
    title: '协议应用与工具开发状态',
    subtitle: 'Sphinx 生态中的每一项产品与开发者模块均透明追踪已验证交付状态，绝不将开发中或研究项目标榜为已发布下载。',
    allFilter: '全部',
    emptyFilter: '当前没有符合“{filter}”状态筛选条件的生态项目。',
  },
  es: {
    metaTitle: 'Ecosistema y Aplicaciones | Sphinx Protocol',
    metaDescription:
      'Explora el ecosistema de Sphinx Protocol: USI Desktop, Cartera SPIF, Contratos Inteligentes, SDK, Explorador Blockchain y Verificación Digital.',
    eyebrow: 'Registro del Ecosistema',
    title: 'Aplicaciones del Protocolo y Estado de Herramientas',
    subtitle:
      'Cada producto y módulo para desarrolladores se rastrea con transparencia según su estado verificado, sin presentar módulos en desarrollo como lanzamientos finalizados.',
    allFilter: 'Todo',
    emptyFilter: 'Ningún elemento del ecosistema coincide con el filtro “{filter}”.',
  },
  fr: {
    metaTitle: 'Écosystème et Applications | Sphinx Protocol',
    metaDescription:
      'Explorez l’écosystème Sphinx Protocol : USI Desktop, Portefeuille SPIF, Contrats Intelligents, SDK Développeur, Explorateur et Vérification d’Actifs.',
    eyebrow: 'Registre de l’Écosystème',
    title: 'Applications du Protocole et Statut des Outils',
    subtitle:
      'Chaque produit et module développeur est suivi de manière transparente avec son statut vérifié—sans jamais présenter d’éléments en développement comme finalisés.',
    allFilter: 'Tout',
    emptyFilter: 'Aucun élément de l’écosystème ne correspond au filtre « {filter} ».',
  },
};

export interface DevelopersPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  issuesBtn: string;
  cards: Array<{ title: string; body: string }>;
  adapterHeading: string;
  adapterBody: string;
  explorerLink: string;
}

export const DEVELOPERS_PAGE_I18N: Record<LanguageCode, DevelopersPageTranslation> = {
  en: {
    metaTitle: 'Developer Portal | Sphinx Protocol',
    metaDescription:
      'Build with Sphinx Protocol: Go core architecture, SPIF format validation, RPC integration endpoints, and Phase 1 SDK tooling.',
    eyebrow: 'Developer Portal',
    title: 'Open-Source Tooling for Post-Quantum Applications',
    subtitle:
      'Sphinx Core is implemented in Go under the MIT License. Core RPC, P2P, PBFT consensus, and SpxHash modules are available to inspect, while the application SDK and smart contract compiler are under active Phase 1 development.',
    issuesBtn: 'Open Issues & Proposals',
    cards: [
      {
        title: 'Go Protocol & RPC Core',
        body: 'Phase 0 Go modules covering P2P networking, PBFT consensus, VDF randomness, SVM OP stack, and RPC endpoints.',
      },
      {
        title: 'Application SDK & Test Runner',
        body: 'Developer SDK for SPIF identity binding, transaction signing, and contract compiler workflows (Phase 1).',
      },
      {
        title: 'Public Devnet & Faucet',
        body: 'Hosted developer test network with public RPC endpoints and test SPX faucet scheduled for Phase 2.',
      },
    ],
    adapterHeading: 'Environment Adapter Configuration',
    adapterBody:
      'This web platform connects cleanly to external Go RPC and Explorer API nodes via environment variables without hardcoding keys or fabricating telemetry:',
    explorerLink: 'Test endpoint integration in the Explorer view →',
  },
  id: {
    metaTitle: 'Portal Pengembang | Sphinx Protocol',
    metaDescription:
      'Bangun dengan Sphinx Protocol: arsitektur inti Go, validasi format SPIF, endpoint integrasi RPC, dan perangkat SDK Fase 1.',
    eyebrow: 'Portal Pengembang',
    title: 'Perangkat Sumber Terbuka untuk Aplikasi Pasca-Kuantum',
    subtitle:
      'Sphinx Core diimplementasikan dengan bahasa Go di bawah Lisensi MIT. Modul inti RPC, P2P, konsensus PBFT, dan SpxHash dapat ditinjau langsung, sementara SDK aplikasi dan kompiler kontrak pintar sedang dikembangkan aktif di Fase 1.',
    issuesBtn: 'Buka Isu & Proposal',
    cards: [
      {
        title: 'Inti Protokol & RPC Go',
        body: 'Modul Go Fase 0 mencakup jaringan P2P, konsensus PBFT, keacakan VDF, SVM OP stack, dan endpoint RPC.',
      },
      {
        title: 'SDK Aplikasi & Test Runner',
        body: 'SDK pengembang untuk pengikatan identitas SPIF, penandatanganan transaksi, dan alur kompiler kontrak (Fase 1).',
      },
      {
        title: 'Devnet Publik & Faucet',
        body: 'Jaringan uji pengembang terkelola dengan endpoint RPC publik dan faucet uji SPX yang dijadwalkan pada Fase 2.',
      },
    ],
    adapterHeading: 'Konfigurasi Adaptor Lingkungan',
    adapterBody:
      'Platform web ini terhubung rapi ke node Go RPC dan API Penjelajah eksternal melalui variabel lingkungan tanpa kunci tertanam atau telemetri buatan:',
    explorerLink: 'Uji integrasi endpoint di tampilan Penjelajah →',
  },
  zh: {
    metaTitle: '开发者门户 | Sphinx Protocol',
    metaDescription: '基于 Sphinx Protocol 开发：Go 核心架构、SPIF 格式校验、RPC 集成端点与阶段 1 SDK 工具。',
    eyebrow: '开发者门户',
    title: '面向后量子应用的开源开发工具',
    subtitle:
      'Sphinx Core 基于 MIT 许可证使用 Go 语言实现。核心 RPC、P2P、PBFT 共识与 SpxHash 模块已开放审查，应用 SDK 与智能合约编译器正在阶段 1 积极开发中。',
    issuesBtn: '查看 Issues 与提案',
    cards: [
      {
        title: 'Go 协议与 RPC 核心',
        body: '阶段 0 Go 模块涵盖 P2P 网络、PBFT 共识、VDF 随机性、SVM OP 栈及 RPC 接口。',
      },
      {
        title: '应用 SDK 与测试运行器',
        body: '用于 SPIF 身份绑定、交易签名与合约编译工作流的开发者 SDK（阶段 1）。',
      },
      {
        title: '公共开发网与水龙头',
        body: '计划于阶段 2 上线的托管开发者测试网络、公共 RPC 端点及测试 SPX 水龙头。',
      },
    ],
    adapterHeading: '环境变量适配器配置',
    adapterBody: '本 Web 平台通过环境变量连接外部 Go RPC 与浏览器 API 节点，不硬编码密钥，也不伪造遥测数据：',
    explorerLink: '前往浏览器页面测试端点集成 →',
  },
  es: {
    metaTitle: 'Portal para Desarrolladores | Sphinx Protocol',
    metaDescription:
      'Construye con Sphinx Protocol: núcleo en Go, validación SPIF, endpoints RPC y herramientas SDK de Fase 1.',
    eyebrow: 'Portal para Desarrolladores',
    title: 'Herramientas Open Source para Aplicaciones Poscuánticas',
    subtitle:
      'Sphinx Core está implementado en Go bajo licencia MIT. Los módulos RPC, P2P, PBFT y SpxHash ya pueden inspeccionarse, mientras el SDK y compilador avanzan en Fase 1.',
    issuesBtn: 'Issues y Propuestas Abiertas',
    cards: [
      {
        title: 'Núcleo de Protocolo y RPC en Go',
        body: 'Módulos Go de Fase 0 con red P2P, consenso PBFT, aleatoriedad VDF, SVM OP stack y RPC.',
      },
      {
        title: 'SDK de Aplicación y Test Runner',
        body: 'SDK para vinculación de identidad SPIF, firma de transacciones y compilación de contratos (Fase 1).',
      },
      {
        title: 'Devnet Pública y Faucet',
        body: 'Red pública de pruebas con endpoints RPC y faucet de SPX de prueba prevista para Fase 2.',
      },
    ],
    adapterHeading: 'Configuración de Adaptadores de Entorno',
    adapterBody:
      'Esta plataforma web se conecta a nodos Go RPC y API del Explorador mediante variables de entorno sin claves fijas ni telemetría simulada:',
    explorerLink: 'Probar integración del endpoint en el Explorador →',
  },
  fr: {
    metaTitle: 'Portail Développeurs | Sphinx Protocol',
    metaDescription:
      'Développez avec Sphinx Protocol : cœur en Go, validation SPIF, endpoints RPC et SDK Phase 1.',
    eyebrow: 'Portail Développeurs',
    title: 'Outils Open Source pour Applications Post-Quantiques',
    subtitle:
      'Sphinx Core est écrit en Go sous licence MIT. Les modules RPC, P2P, consensus PBFT et SpxHash sont consultables dès maintenant ; le SDK et le compilateur progressent en Phase 1.',
    issuesBtn: 'Tickets & Propositions',
    cards: [
      {
        title: 'Noyau Protocole & RPC Go',
        body: 'Modules Go Phase 0 couvrant réseau P2P, consensus PBFT, aléa VDF, SVM OP stack et RPC.',
      },
      {
        title: 'SDK Applicatif & Test Runner',
        body: 'SDK pour liaison d’identité SPIF, signature de transactions et compilation de contrats (Phase 1).',
      },
      {
        title: 'Devnet Public & Faucet',
        body: 'Réseau de test développeurs avec RPC public et faucet SPX de test prévu en Phase 2.',
      },
    ],
    adapterHeading: 'Configuration des Adaptateurs d’Environnement',
    adapterBody:
      'Cette plateforme se connecte aux nœuds Go RPC et à l’API Explorateur via variables d’environnement sans clé codée en dur ni télémétrie simulée :',
    explorerLink: 'Tester l’intégration dans l’Explorateur →',
  },
};

export interface RoadmapPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  deliverablesHeading: string;
  defaultNotes: string;
}

export const ROADMAP_PAGE_I18N: Record<LanguageCode, RoadmapPageTranslation> = {
  en: {
    metaTitle: 'Development Roadmap | Sphinx Protocol',
    metaDescription:
      'Track Sphinx Protocol engineering milestones from completed Phase 0 Go core modules through Phase 1 tooling and planned Devnet, Testnet, and Mainnet releases.',
    eyebrow: 'Development Roadmap',
    title: 'Protocol Milestones Without Speculative Timelines',
    subtitle:
      'Every phase lists concrete engineering deliverables and verified status labels (Completed, In Progress, Planned) rather than fabricated launch dates.',
    deliverablesHeading: 'Technical Deliverables',
    defaultNotes: 'Milestone tracked in open-source engineering workflow.',
  },
  id: {
    metaTitle: 'Peta Jalan Pengembangan | Sphinx Protocol',
    metaDescription:
      'Pantau tonggak teknik Sphinx Protocol dari modul inti Go Fase 0 yang selesai hingga perangkat Fase 1 serta rencana Devnet, Testnet, dan Mainnet.',
    eyebrow: 'Peta Jalan Pengembangan',
    title: 'Tonggak Protokol Tanpa Linimasa Spekulatif',
    subtitle:
      'Setiap fase mencantumkan hasil teknik yang konkret dan label status terverifikasi (Selesai, Berjalan, Direncanakan) alih-alih tanggal peluncuran rekayasa.',
    deliverablesHeading: 'Deliverable Teknis',
    defaultNotes: 'Tonggak dipantau dalam alur kerja rekayasa sumber terbuka.',
  },
  zh: {
    metaTitle: '开发路线图 | Sphinx Protocol',
    metaDescription: '追踪 Sphinx Protocol 工程里程碑：从已完成的阶段 0 Go 核心模块到阶段 1 工具以及计划中的开发网、测试网和主网。',
    eyebrow: '开发路线图',
    title: '不设投机时间表的务实协议里程碑',
    subtitle: '每个阶段均列出具体工程交付物与经核实的状态标签（已完成、进行中、规划中），而非虚构的上线日期。',
    deliverablesHeading: '技术交付成果',
    defaultNotes: '该里程碑在开源工程工作流中持续追踪。',
  },
  es: {
    metaTitle: 'Hoja de Ruta | Sphinx Protocol',
    metaDescription:
      'Sigue los hitos de ingeniería de Sphinx Protocol desde los módulos Go de Fase 0 completados hasta Fase 1 y el lanzamiento de Devnet, Testnet y Mainnet.',
    eyebrow: 'Hoja de Ruta',
    title: 'Hitos del Protocolo Sin Plazos Especulativos',
    subtitle:
      'Cada fase enumera entregables concretos y estados verificados (Completado, En Progreso, Planificado) en lugar de fechas ficticias.',
    deliverablesHeading: 'Entregables Técnicos',
    defaultNotes: 'Hito rastreado en el flujo de ingeniería de código abierto.',
  },
  fr: {
    metaTitle: 'Feuille de Route | Sphinx Protocol',
    metaDescription:
      'Suivez les jalons techniques de Sphinx Protocol des modules Go Phase 0 achevés jusqu’à la Phase 1, Devnet, Testnet et Mainnet.',
    eyebrow: 'Feuille de Route',
    title: 'Jalons du Protocole Sans Calendrier Spéculatif',
    subtitle:
      'Chaque phase détaille des livrables concrets et des statuts vérifiés (Terminé, En Cours, Prévu) plutôt que des dates fictives.',
    deliverablesHeading: 'Livrables Techniques',
    defaultNotes: 'Jalon suivi dans le flux d’ingénierie open-source.',
  },
};

export interface NetworkPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  protocolStageLabel: string;
  protocolStageNote: string;
  rpcConnLabel: string;
  checking: string;
  connected: string;
  notConnected: string;
  endpointSet: string;
  noEndpoint: string;
  latestHeightLabel: string;
  unavailableHeight: string;
  consensusLabel: string;
  consensusSub: string;
  probeHeading: string;
  probeDescPrefix: string;
  probeDescSuffix: string;
  inputSrLabel: string;
  probeBtn: string;
  ctaHeading: string;
  ctaSubtitle: string;
  openExplorer: string;
}

export const NETWORK_PAGE_I18N: Record<LanguageCode, NetworkPageTranslation> = {
  en: {
    metaTitle: 'Network Status & Node Integration | Sphinx Chain',
    metaDescription:
      'Real-time RPC status adapter and verified development network details for Sphinx Chain.',
    eyebrow: 'Sphinx Network',
    title: 'Network Status & Go Node Adapter',
    subtitle:
      'Inspect verified protocol parameters or connect directly to a running Sphinx Go RPC node endpoint. Static development status is shown whenever no live RPC node is connected.',
    protocolStageLabel: 'Protocol Stage',
    protocolStageNote: 'Phase 1 active; Devnet planned in Phase 2',
    rpcConnLabel: 'RPC Connection',
    checking: 'Checking...',
    connected: 'Connected',
    notConnected: 'Not Connected',
    endpointSet: 'Custom/env endpoint set',
    noEndpoint: 'No endpoint configured',
    latestHeightLabel: 'Latest Block Height',
    unavailableHeight: 'Unavailable (Pre-Devnet)',
    consensusLabel: 'Consensus Engine',
    consensusSub: '2/3 supermajority quorum',
    probeHeading: 'Test Custom Go RPC Endpoint',
    probeDescPrefix:
      'If you are running a local Sphinx Go node or staging RPC service with CORS enabled, enter its base URL below to query',
    probeDescSuffix: '.',
    inputSrLabel: 'Sphinx RPC Base URL',
    probeBtn: 'Probe Endpoint',
    ctaHeading: 'Looking for Block & SPIF Lookups?',
    ctaSubtitle: 'Use the Explorer integration view or visit the official blocks portal.',
    openExplorer: 'Open Explorer',
  },
  id: {
    metaTitle: 'Status Jaringan & Integrasi Node | Sphinx Chain',
    metaDescription:
      'Adaptor status RPC waktu nyata dan detail jaringan pengembangan terverifikasi untuk Sphinx Chain.',
    eyebrow: 'Jaringan Sphinx',
    title: 'Status Jaringan & Adaptor Node Go',
    subtitle:
      'Periksa parameter protokol terverifikasi atau hubungkan langsung ke endpoint node Go RPC Sphinx yang aktif. Status pengembangan statis ditampilkan bila belum ada node RPC langsung yang terhubung.',
    protocolStageLabel: 'Tahap Protokol',
    protocolStageNote: 'Fase 1 aktif; Devnet direncanakan pada Fase 2',
    rpcConnLabel: 'Koneksi RPC',
    checking: 'Memeriksa...',
    connected: 'Terhubung',
    notConnected: 'Tidak Terhubung',
    endpointSet: 'Endpoint kustom/lingkungan disetel',
    noEndpoint: 'Belum ada endpoint terkonfigurasi',
    latestHeightLabel: 'Tinggi Blok Terbaru',
    unavailableHeight: 'Tidak Tersedia (Pra-Devnet)',
    consensusLabel: 'Mesin Konsensus',
    consensusSub: 'Kuorum supermayoritas 2/3',
    probeHeading: 'Uji Endpoint Go RPC Kustom',
    probeDescPrefix:
      'Jika Anda menjalankan node Sphinx Go lokal atau layanan RPC staging dengan CORS aktif, masukkan URL dasarnya di bawah untuk mengueri',
    probeDescSuffix: '.',
    inputSrLabel: 'URL Dasar RPC Sphinx',
    probeBtn: 'Uji Endpoint',
    ctaHeading: 'Mencari Pencarian Blok & SPIF?',
    ctaSubtitle: 'Gunakan tampilan integrasi Penjelajah atau kunjungi portal blok resmi.',
    openExplorer: 'Buka Penjelajah',
  },
  zh: {
    metaTitle: '网络状态与节点集成 | Sphinx Chain',
    metaDescription: 'Sphinx Chain 实时 RPC 状态适配器与经核实的开发网络信息。',
    eyebrow: 'Sphinx 网络',
    title: '网络状态与 Go 节点适配器',
    subtitle:
      '查看已验证的协议参数，或直接连接正在运行的 Sphinx Go RPC 节点。当未连接实时节点时，将显示静态开发状态。',
    protocolStageLabel: '协议阶段',
    protocolStageNote: '阶段 1 进行中；开发网计划于阶段 2',
    rpcConnLabel: 'RPC 连接',
    checking: '检测中...',
    connected: '已连接',
    notConnected: '未连接',
    endpointSet: '已配置自定义/环境端点',
    noEndpoint: '未配置端点',
    latestHeightLabel: '最新区块高度',
    unavailableHeight: '暂不可用（前开发网）',
    consensusLabel: '共识引擎',
    consensusSub: '2/3 绝对多数法定人数',
    probeHeading: '测试自定义 Go RPC 端点',
    probeDescPrefix: '如果您运行了本地 Sphinx Go 节点或开启 CORS 的测试 RPC 服务，请在下方输入基础 URL 以查询',
    probeDescSuffix: '。',
    inputSrLabel: 'Sphinx RPC 基础 URL',
    probeBtn: '探测端点',
    ctaHeading: '需要查询区块与 SPIF 地址？',
    ctaSubtitle: '使用浏览器集成视图或访问官方区块浏览器门户。',
    openExplorer: '打开浏览器',
  },
  es: {
    metaTitle: 'Estado de Red e Integración de Nodos | Sphinx Chain',
    metaDescription: 'Adaptador RPC en tiempo real y detalles verificados de red para Sphinx Chain.',
    eyebrow: 'Red Sphinx',
    title: 'Estado de Red y Adaptador de Nodo Go',
    subtitle:
      'Inspecciona parámetros verificados o conéctate directamente a un nodo Go RPC de Sphinx. Se muestra el estado estático cuando no hay nodo activo.',
    protocolStageLabel: 'Etapa del Protocolo',
    protocolStageNote: 'Fase 1 activa; Devnet prevista en Fase 2',
    rpcConnLabel: 'Conexión RPC',
    checking: 'Comprobando...',
    connected: 'Conectado',
    notConnected: 'Sin Conexión',
    endpointSet: 'Endpoint configurado',
    noEndpoint: 'Sin endpoint configurado',
    latestHeightLabel: 'Última Altura de Bloque',
    unavailableHeight: 'No disponible (Pre-Devnet)',
    consensusLabel: 'Motor de Consenso',
    consensusSub: 'Quórum de supermayoría 2/3',
    probeHeading: 'Probar Endpoint Go RPC Personalizado',
    probeDescPrefix:
      'Si ejecutas un nodo Sphinx Go local o RPC con CORS habilitado, ingresa su URL base abajo para consultar',
    probeDescSuffix: '.',
    inputSrLabel: 'URL Base RPC de Sphinx',
    probeBtn: 'Probar Endpoint',
    ctaHeading: '¿Buscas Consultas de Bloques y SPIF?',
    ctaSubtitle: 'Usa la vista integrada del Explorador o visita el portal oficial de bloques.',
    openExplorer: 'Abrir Explorador',
  },
  fr: {
    metaTitle: 'État du Réseau & Intégration de Nœud | Sphinx Chain',
    metaDescription: 'Adaptateur RPC en temps réel et paramètres vérifiés de Sphinx Chain.',
    eyebrow: 'Réseau Sphinx',
    title: 'État du Réseau & Adaptateur Go',
    subtitle:
      'Consultez les paramètres du protocole ou connectez-vous directement à un nœud Go RPC Sphinx actif. Un état statique s’affiche sans nœud connecté.',
    protocolStageLabel: 'Étape du Protocole',
    protocolStageNote: 'Phase 1 active ; Devnet prévu en Phase 2',
    rpcConnLabel: 'Connexion RPC',
    checking: 'Vérification...',
    connected: 'Connecté',
    notConnected: 'Déconnecté',
    endpointSet: 'Endpoint configuré',
    noEndpoint: 'Aucun endpoint configuré',
    latestHeightLabel: 'Hauteur du Dernier Bloc',
    unavailableHeight: 'Indisponible (Pré-Devnet)',
    consensusLabel: 'Moteur de Consensus',
    consensusSub: 'Quorum supermajoritaire 2/3',
    probeHeading: 'Tester un Endpoint Go RPC Personnalisé',
    probeDescPrefix:
      'Si vous exécutez un nœud Sphinx Go local ou de staging avec CORS activé, saisissez son URL de base ci-dessous pour interroger',
    probeDescSuffix: '.',
    inputSrLabel: 'URL de Base RPC Sphinx',
    probeBtn: 'Tester l’Endpoint',
    ctaHeading: 'Rechercher des Blocs ou Adresses SPIF ?',
    ctaSubtitle: 'Utilisez l’Explorateur intégré ou visitez le portail officiel des blocs.',
    openExplorer: 'Ouvrir l’Explorateur',
  },
};

export interface SpxPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  readTermsBtn: string;
  maxSupplyLabel: string;
  genesisSupplyLabel: string;
  ofMaxSupply: string;
  postGenesisLabel: string;
  over10Years: string;
  baseUnitLabel: string;
  tableTitle: string;
  tableSubtitle: string;
  tableTotal: string;
  cols: {
    category: string;
    amount: string;
    pctGenesis: string;
    pctMax: string;
    status: string;
    notes: string;
  };
  emissionSummary: string;
  roundsHeading: string;
  roundsIntro: string;
  roundLabels: {
    allocation: string;
    price: string;
    minimum: string;
    vesting: string;
    source: string;
    useOfFunds: string;
  };
  utilityHeading: string;
  vestingHeading: string;
  modalContext: string;
  modalTitlePrefix: string;
  modalCloseLabel: string;
  modalAcknowledge: string;
  disclaimers: string[];
  utilities: Array<{ title: string; description: string }>;
  vestingPolicies: string[];
}

export const SPX_PAGE_I18N: Record<LanguageCode, SpxPageTranslation> = {
  en: {
    metaTitle: 'SPX Coin Economics & Utility | Sphinx Protocol',
    metaDescription:
      'Authoritative SPX coin specifications: 5,000,000,000 maximum supply, 1,240,000,000 genesis allocation, vesting schedules, and network utility.',
    eyebrow: 'Native Protocol Asset',
    title: 'SPX Coin Economics & Utility Specification',
    subtitle:
      'SPX is the planned native utility coin of Sphinx Chain. No public coin sale is currently active, and native SPX coins are distributed only after Mainnet Genesis.',
    readTermsBtn: 'Read Full SPX Terms & Disclosures',
    maxSupplyLabel: 'Maximum Supply',
    genesisSupplyLabel: 'Genesis Supply',
    ofMaxSupply: 'of Max Supply',
    postGenesisLabel: 'Post-Genesis Mining',
    over10Years: 'over 10+ years',
    baseUnitLabel: 'Base Unit',
    tableTitle: 'Complete Genesis Supply Allocation',
    tableSubtitle: 'Authoritative breakdown of all 1,240,000,000 SPX mined at Mainnet Genesis.',
    tableTotal: 'Total: 1,240,000,000 SPX (100% Genesis)',
    cols: {
      category: 'Category',
      amount: 'SPX Amount',
      pctGenesis: '% Genesis',
      pctMax: '% Max',
      status: 'Allocation Status',
      notes: 'Notes',
    },
    emissionSummary:
      'The remaining 75.2% (3,760,000,000 SPX) is planned to be mined progressively through network participation, validator staking rewards, and ecosystem incentives over 10+ years with a halving-like reduction every 2 years.',
    roundsHeading: 'Planned Pre-Mainnet Allocation Rounds',
    roundsIntro:
      'Documented funding rounds aligned with protocol milestones. No public coin sale is active today; inquiries for institutional or early rounds are handled solely via',
    roundLabels: {
      allocation: 'Allocation',
      price: 'Price / Reference',
      minimum: 'Minimum',
      vesting: 'Vesting Schedule',
      source: 'Source Breakdown',
      useOfFunds: 'Use of Funds',
    },
    utilityHeading: 'Network Utility',
    vestingHeading: 'Vesting & Release Rules',
    modalContext: 'SPX Economics',
    modalTitlePrefix: 'Terms & Disclosures —',
    modalCloseLabel: 'Close terms modal',
    modalAcknowledge: 'Acknowledge',
    disclaimers: [
      'Pre-mainnet participation provides a contractual representation only; native SPX coins are distributed exclusively after Mainnet Genesis.',
      'Holding SPX does not confer equity, ownership, profit rights, or corporate governance control over the Sphinx Foundation or protocol entities.',
      'SPX is a utility coin intended for staking, transaction fees, and SPIF registration. No guarantees of future value, liquidity, or market performance are made.',
      'No public coin sale is currently live. Official announcements are published exclusively via sphinxfnd.org and verified project channels.',
    ],
    utilities: [],
    vestingPolicies: [],
  },
  id: {
    metaTitle: 'Tokenomik & Utilitas Koin SPX | Sphinx Protocol',
    metaDescription:
      'Spesifikasi resmi koin SPX: suplai maksimum 5.000.000.000, alokasi genesis 1.240.000.000, jadwal vesting, dan utilitas jaringan.',
    eyebrow: 'Aset Protokol Asli',
    title: 'Spesifikasi Tokenomik & Utilitas SPX',
    subtitle:
      'SPX adalah koin utilitas asli yang direncanakan untuk Sphinx Chain. Tidak ada penjualan token publik yang sedang berlangsung saat ini, dan koin SPX asli baru didistribusikan setelah Mainnet Genesis.',
    readTermsBtn: 'Baca Ketentuan & Pengungkapan Lengkap SPX',
    maxSupplyLabel: 'Suplai Maksimum',
    genesisSupplyLabel: 'Suplai Genesis',
    ofMaxSupply: 'dari Suplai Maks',
    postGenesisLabel: 'Penambangan Pasca-Genesis',
    over10Years: 'selama 10+ tahun',
    baseUnitLabel: 'Unit Dasar',
    tableTitle: 'Alokasi Lengkap Suplai Genesis',
    tableSubtitle: 'Rincian resmi seluruh 1.240.000.000 SPX yang ditambang saat Mainnet Genesis.',
    tableTotal: 'Total: 1.240.000.000 SPX (100% Genesis)',
    cols: {
      category: 'Kategori',
      amount: 'Jumlah SPX',
      pctGenesis: '% Genesis',
      pctMax: '% Maks',
      status: 'Status Alokasi',
      notes: 'Catatan',
    },
    emissionSummary:
      'Sisa 75,2% (3.760.000.000 SPX) direncanakan ditambang bertahap melalui partisipasi jaringan, imbalan staking validator, dan insentif ekosistem selama 10+ tahun dengan pengurangan berkala tiap 2 tahun.',
    roundsHeading: 'Putaran Alokasi Pra-Mainnet Terencana',
    roundsIntro:
      'Putaran pendanaan terdokumentasi yang selaras dengan tonggak protokol. Tidak ada penjualan publik aktif saat ini; pertanyaan putaran awal/institusional hanya ditangani melalui',
    roundLabels: {
      allocation: 'Alokasi',
      price: 'Harga / Referensi',
      minimum: 'Minimum',
      vesting: 'Jadwal Vesting',
      source: 'Sumber Alokasi',
      useOfFunds: 'Penggunaan Dana',
    },
    utilityHeading: 'Utilitas Jaringan',
    vestingHeading: 'Aturan Vesting & Rilis',
    modalContext: 'Ekonomi SPX',
    modalTitlePrefix: 'Ketentuan & Pengungkapan —',
    modalCloseLabel: 'Tutup modal ketentuan',
    modalAcknowledge: 'Saya Mengerti',
    disclaimers: [
      'Partisipasi pra-mainnet hanya memberikan representasi kontraktual; koin SPX asli didistribusikan secara eksklusif setelah Mainnet Genesis.',
      'Kepemilikan SPX tidak memberikan ekuitas, kepemilikan saham, hak laba, maupun kendali tata kelola korporasi atas Sphinx Foundation atau entitas protokol.',
      'SPX adalah koin utilitas untuk staking, biaya transaksi, dan registrasi SPIF. Tidak ada jaminan nilai masa depan, likuiditas, atau kinerja pasar.',
      'Saat ini belum ada penjualan token publik yang aktif. Pengumuman resmi hanya diterbitkan melalui sphinxfnd.org dan kanal proyek terverifikasi.',
    ],
    utilities: [
      {
        title: 'Staking Validator',
        description:
          'Amankan jaringan konsensus PBFT + VDF dan peroleh imbalan blok sesuai bobot stake setelah Mainnet diluncurkan.',
      },
      {
        title: 'Registrasi Identitas Berdaulat',
        description:
          'Tambatkan sidik jari kriptografis SPIF dan komitmen Universal Sovereign Identity ke catatan on-chain yang permanen.',
      },
      {
        title: 'Biaya Transaksi & Kontrak Pintar',
        description:
          'Selesaikan transaksi jaringan dan eksekusi SVM OP stack dengan operasi bertanda tangan pasca-kuantum.',
      },
      {
        title: 'Partisipasi Tata Kelola Protokol',
        description:
          'Berpartisipasi dalam proposal parameter dan diskusi pembaruan protokol di ekosistem sumber terbuka.',
      },
      {
        title: 'Penambatan Hak Cipta Digital',
        description:
          'Ikat berkas mentah, dokumen, dan aset kreatif secara kriptografis ke identitas SPIF terverifikasi di rantai.',
      },
    ],
    vestingPolicies: [
      'Pendiri & Alokasi Inti: Jadwal vesting 4 tahun dengan cliff 12 bulan.',
      'Angel Round (Terencana): Cliff 6 bulan diikuti vesting linear 18 bulan.',
      'Private Sale (Terencana): Cliff 3 bulan diikuti vesting linear 12 bulan.',
      'Public ICO (Terencana): Likuiditas langsung saat Token Generation Event (TGE) pasca-mainnet; SPX asli didistribusikan setelah Mainnet Genesis.',
    ],
  },
  zh: {
    metaTitle: 'SPX 代币经济与效用 | Sphinx Protocol',
    metaDescription: 'SPX 权威参数规范：5,000,000,000 最大总量、1,240,000,000 创世分配、归属期安排与网络效用。',
    eyebrow: '原生协议资产',
    title: 'SPX 代币经济学与效用规范',
    subtitle: 'SPX 是规划中的 Sphinx Chain 原生效用币。当前没有任何公开募资在进行，原生 SPX 仅在主网创世后分发。',
    readTermsBtn: '阅读完整 SPX 条款与声明',
    maxSupplyLabel: '最大供应量',
    genesisSupplyLabel: '创世供应量',
    ofMaxSupply: '占最大总量',
    postGenesisLabel: '创世后挖矿产出',
    over10Years: '跨越 10 年以上',
    baseUnitLabel: '基本单位',
    tableTitle: '完整创世供应分配表',
    tableSubtitle: '主网创世铸造的全部 1,240,000,000 SPX 权威明细。',
    tableTotal: '总计：1,240,000,000 SPX（创世 100%）',
    cols: {
      category: '类别',
      amount: 'SPX 数量',
      pctGenesis: '占创世比例',
      pctMax: '占总量比例',
      status: '分配状态',
      notes: '说明',
    },
    emissionSummary:
      '其余 75.2%（3,760,000,000 SPX）计划在 10 年以上周期内通过网络参与、验证者质押奖励和生态激励逐步释放，每 2 年进行类减半缩减。',
    roundsHeading: '规划中的主网前分配轮次',
    roundsIntro: '与协议里程碑一致的文档化融资轮次。当前未开启任何公开销售；机构或早期轮次咨询仅通过以下官方邮箱受理：',
    roundLabels: {
      allocation: '分配额度',
      price: '价格 / 参考',
      minimum: '最低参与额',
      vesting: '解锁安排',
      source: '来源构成',
      useOfFunds: '资金用途',
    },
    utilityHeading: '网络效用',
    vestingHeading: '锁仓与释放规则',
    modalContext: 'SPX 经济模型',
    modalTitlePrefix: '条款与风险声明 —',
    modalCloseLabel: '关闭声明弹窗',
    modalAcknowledge: '我已知晓',
    disclaimers: [
      '主网前参与仅代表合同权利凭证；原生 SPX 硬币仅在主网创世后正式分发。',
      '持有 SPX 不赋予对 Sphinx Foundation 或相关协议实体的股权、所有权、分红权或公司治理控制权。',
      'SPX 是用于质押、交易手续费和 SPIF 注册的效用币，不保证未来价值、流动性或市场表现。',
      '当前无公开代币发售正在进行。官方公告仅通过 sphinxfnd.org 及经认证项目渠道发布。',
    ],
    utilities: [
      { title: '验证者质押', description: '在主网上线后保障 PBFT + VDF 共识网络安全，并按质押权重获取区块奖励。' },
      { title: '主权身份注册', description: '将 SPIF 密码学指纹与通用主权身份承诺永久锚定在链上记录中。' },
      { title: '交易与合约手续费', description: '使用后量子签名操作结算网络交易与 SVM OP 栈执行费用。' },
      { title: '协议治理参与', description: '在开源生态中参与协议参数提案与升级讨论。' },
      { title: '数字版权锚定', description: '将原始文件、文档与创作资产密码学绑定至链上可验证 SPIF 身份。' },
    ],
    vestingPolicies: [
      '创始人及核心分配：4 年归属期，含 12 个月悬崖期。',
      '天使轮（规划）：6 个月悬崖期后 18 个月线性释放。',
      '私募轮（规划）：3 个月悬崖期后 12 个月线性释放。',
      '公开 ICO（规划）：主网后代币生成事件 (TGE) 即刻解锁；原生 SPX 于主网创世后发放。',
    ],
  },
  es: {
    metaTitle: 'Tokenomics y Utilidad de SPX | Sphinx Protocol',
    metaDescription:
      'Especificaciones oficiales de SPX: suministro máximo 5.000.000.000, génesis 1.240.000.000, vesting y utilidad.',
    eyebrow: 'Activo Nativo del Protocolo',
    title: 'Especificación de Tokenomics y Utilidad SPX',
    subtitle:
      'SPX es la moneda de utilidad nativa planificada de Sphinx Chain. No hay ninguna venta pública activa y las monedas nativas se distribuirán tras Mainnet Genesis.',
    readTermsBtn: 'Leer Términos y Divulgaciones SPX',
    maxSupplyLabel: 'Suministro Máximo',
    genesisSupplyLabel: 'Suministro Génesis',
    ofMaxSupply: 'del Suministro Máx.',
    postGenesisLabel: 'Minería Post-Génesis',
    over10Years: 'durante 10+ años',
    baseUnitLabel: 'Unidad Base',
    tableTitle: 'Asignación Completa de Suministro Génesis',
    tableSubtitle: 'Desglose oficial de los 1.240.000.000 SPX minados en Mainnet Genesis.',
    tableTotal: 'Total: 1.240.000.000 SPX (100% Génesis)',
    cols: {
      category: 'Categoría',
      amount: 'Cantidad SPX',
      pctGenesis: '% Génesis',
      pctMax: '% Máx.',
      status: 'Estado de Asignación',
      notes: 'Notas',
    },
    emissionSummary:
      'El 75,2% restante (3.760.000.000 SPX) se minará progresivamente mediante staking, participación en red e incentivos durante más de 10 años con reducciones cada 2 años.',
    roundsHeading: 'Rondas Planificadas Pre-Mainnet',
    roundsIntro:
      'Rondas documentadas alineadas con hitos del protocolo. Hoy no hay venta pública activa; consultas institucionales exclusivamente vía',
    roundLabels: {
      allocation: 'Asignación',
      price: 'Precio / Referencia',
      minimum: 'Mínimo',
      vesting: 'Calendario Vesting',
      source: 'Origen de Fondos',
      useOfFunds: 'Uso de Fondos',
    },
    utilityHeading: 'Utilidad de la Red',
    vestingHeading: 'Reglas de Vesting y Liberación',
    modalContext: 'Economía SPX',
    modalTitlePrefix: 'Términos y Divulgaciones —',
    modalCloseLabel: 'Cerrar ventana de términos',
    modalAcknowledge: 'Entendido',
    disclaimers: [
      'La participación pre-mainnet otorga únicamente una representación contractual; los SPX nativos se distribuyen tras Mainnet Genesis.',
      'Poseer SPX no otorga participación societaria, propiedad ni control de gobierno sobre Sphinx Foundation.',
      'SPX es un activo de utilidad para staking, comisiones y registro SPIF sin garantías de valor o liquidez futura.',
      'No existe ninguna venta pública activa actualmente. Los anuncios oficiales se publican únicamente en sphinxfnd.org.',
    ],
    utilities: [
      { title: 'Staking de Validadores', description: 'Asegura el consenso PBFT + VDF y obtén recompensas tras el lanzamiento de Mainnet.' },
      { title: 'Registro de Identidad Soberana', description: 'Ancla huellas SPIF y compromisos USI de forma inmutable en cadena.' },
      { title: 'Comisiones de Red y Contratos', description: 'Liquida transacciones y ejecución SVM OP con firmas poscuánticas.' },
      { title: 'Participación en Gobernanza', description: 'Participa en propuestas de parámetros y mejoras del protocolo.' },
      { title: 'Anclaje de Derechos Digitales', description: 'Vincula archivos y obras digitales a una identidad SPIF verificable.' },
    ],
    vestingPolicies: [
      'Fundadores y Núcleo: Vesting de 4 años con cliff de 12 meses.',
      'Ronda Ángel (Planificada): Cliff de 6 meses y vesting lineal de 18 meses.',
      'Venta Privada (Planificada): Cliff de 3 meses y vesting lineal de 12 meses.',
      'ICO Pública (Planificada): Desbloqueo en TGE post-mainnet; SPX distribuidos tras Mainnet Genesis.',
    ],
  },
  fr: {
    metaTitle: 'Tokenomics & Utilité SPX | Sphinx Protocol',
    metaDescription:
      'Spécifications officielles SPX : offre maximale 5 000 000 000, genèse 1 240 000 000, vesting et utilité réseau.',
    eyebrow: 'Actif Natif du Protocole',
    title: 'Tokenomics & Spécification d’Utilité SPX',
    subtitle:
      'SPX est la cryptomonnaie utilitaire native prévue de Sphinx Chain. Aucune vente publique n’est active ; les SPX natifs seront distribués après le Mainnet Genesis.',
    readTermsBtn: 'Lire les Conditions et Mentions SPX',
    maxSupplyLabel: 'Offre Maximale',
    genesisSupplyLabel: 'Offre Genèse',
    ofMaxSupply: 'de l’Offre Max',
    postGenesisLabel: 'Minage Post-Genèse',
    over10Years: 'sur 10+ ans',
    baseUnitLabel: 'Unité de Base',
    tableTitle: 'Répartition Complète de l’Offre Genèse',
    tableSubtitle: 'Détail officiel des 1 240 000 000 SPX générés lors du Mainnet Genesis.',
    tableTotal: 'Total : 1 240 000 000 SPX (100 % Genèse)',
    cols: {
      category: 'Catégorie',
      amount: 'Montant SPX',
      pctGenesis: '% Genèse',
      pctMax: '% Max',
      status: 'Statut d’Allocation',
      notes: 'Notes',
    },
    emissionSummary:
      'Les 75,2 % restants (3 760 000 000 SPX) seront émis progressivement sur 10+ ans via le staking des validateurs et les incitations réseau avec réduction tous les 2 ans.',
    roundsHeading: 'Phases d’Allocation Pré-Mainnet Prévues',
    roundsIntro:
      'Tours de financement documentés alignés sur les jalons du protocole. Aucune vente publique n’est ouverte ; demandes institutionnelles uniquement via',
    roundLabels: {
      allocation: 'Allocation',
      price: 'Prix / Référence',
      minimum: 'Minimum',
      vesting: 'Calendrier de Vesting',
      source: 'Provenance',
      useOfFunds: 'Utilisation des Fonds',
    },
    utilityHeading: 'Utilité Réseau',
    vestingHeading: 'Règles de Vesting & Libération',
    modalContext: 'Économie SPX',
    modalTitlePrefix: 'Conditions & Mentions —',
    modalCloseLabel: 'Fermer la fenêtre',
    modalAcknowledge: 'Compris',
    disclaimers: [
      'La participation pré-mainnet fournit uniquement une représentation contractuelle ; les SPX natifs sont distribués après le Mainnet Genesis.',
      'Détenir du SPX ne confère aucune part sociale, propriété ou contrôle sur la Fondation Sphinx.',
      'SPX est un actif utilitaire dédié au staking, aux frais réseau et à l’enregistrement SPIF sans garantie de valeur future.',
      'Aucune vente publique n’est en cours. Les annonces officielles sont publiées uniquement via sphinxfnd.org.',
    ],
    utilities: [
      { title: 'Staking des Validateurs', description: 'Sécurisez le consensus PBFT + VDF et recevez des récompenses dès le Mainnet.' },
      { title: 'Enregistrement d’Identité Souveraine', description: 'Ancrez empreintes SPIF et engagements USI sur la chaîne de manière immuable.' },
      { title: 'Frais de Transaction & Contrats', description: 'Réglez transactions et exécutions SVM OP avec signatures post-quantiques.' },
      { title: 'Gouvernance du Protocole', description: 'Participez aux propositions techniques et évolutions du protocole.' },
      { title: 'Ancrage de Droits Numériques', description: 'Liez fichiers et créations à une identité SPIF vérifiable sur la blockchain.' },
    ],
    vestingPolicies: [
      'Fondateurs & Cœur : Vesting de 4 ans avec falaise de 12 mois.',
      'Tour Angel (Prévu) : Falaise de 6 mois puis vesting linéaire de 18 mois.',
      'Vente Privée (Prévue) : Falaise de 3 mois puis vesting linéaire de 12 mois.',
      'ICO Publique (Prévue) : Déblocage au TGE post-mainnet ; distribution après Mainnet Genesis.',
    ],
  },
};

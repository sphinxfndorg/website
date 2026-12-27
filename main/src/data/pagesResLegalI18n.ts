import type { LanguageCode } from '../context/LanguageContext';

export interface ResourcesPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  emptyState: string;
}

export const RESOURCES_PAGE_I18N: Record<LanguageCode, ResourcesPageTranslation> = {
  en: {
    metaTitle: 'Technical Resources, Releases & Documentation | Sphinx Protocol',
    metaDescription:
      'Access the Sphinx Protocol whitepaper, Wallet & Vault software releases (macOS, Windows, Linux, Android, iOS), developer documentation, SIPS proposals, node guides, and security policy.',
    eyebrow: 'Resources Directory',
    title: 'Whitepaper, Releases & Documentation',
    subtitle:
      'Centralized index of official Sphinx Protocol research publications, cross-platform Wallet & Vault release status, developer guides, network RPC references, and security policies.',
    searchPlaceholder: 'Filter resources...',
    searchAriaLabel: 'Filter resources',
    emptyState: 'No resources matched your filter criteria.',
  },
  id: {
    metaTitle: 'Sumber Daya Teknis, Rilis & Dokumentasi | Sphinx Protocol',
    metaDescription:
      'Akses whitepaper Sphinx Protocol, rilis Wallet & Vault (macOS, Windows, Linux, Android, iOS), dokumentasi pengembang, proposal SIPS, panduan node, dan kebijakan keamanan.',
    eyebrow: 'Direktori Sumber Daya',
    title: 'Whitepaper, Rilis & Dokumentasi',
    subtitle:
      'Indeks terpusat publikasi riset resmi Sphinx Protocol, status rilis Wallet & Vault lintas platform, panduan pengembang, referensi RPC jaringan, dan kebijakan keamanan.',
    searchPlaceholder: 'Saring sumber daya...',
    searchAriaLabel: 'Saring sumber daya',
    emptyState: 'Tidak ada sumber daya yang cocok dengan filter Anda.',
  },
  zh: {
    metaTitle: '技术资源、软件发布与文档 | Sphinx Protocol',
    metaDescription: '访问 Sphinx Protocol 白皮书、Wallet 与 Vault 软件发布（macOS、Windows、Linux、Android、iOS）、开发者文档、SIPS 提案、节点指南与安全政策。',
    eyebrow: '资源目录',
    title: '白皮书、软件发布与文档',
    subtitle: '集中索引 Sphinx Protocol 官方研究出版物、跨平台钱包与保险库发布状态、开发者指南、网络 RPC 参考与安全政策。',
    searchPlaceholder: '筛选资源...',
    searchAriaLabel: '筛选资源',
    emptyState: '没有符合筛选条件的资源。',
  },
  es: {
    metaTitle: 'Recursos Técnicos, Lanzamientos y Documentación | Sphinx Protocol',
    metaDescription:
      'Accede al whitepaper de Sphinx Protocol, versiones de Wallet y Vault (macOS, Windows, Linux, Android, iOS), documentación, propuestas SIPS, guías de nodos y política de seguridad.',
    eyebrow: 'Directorio de Recursos',
    title: 'Whitepaper, Lanzamientos y Documentación',
    subtitle:
      'Índice centralizado de publicaciones de investigación de Sphinx Protocol, lanzamientos multiplataforma de Wallet y Vault, guías de desarrollo y políticas de seguridad.',
    searchPlaceholder: 'Filtrar recursos...',
    searchAriaLabel: 'Filtrar recursos',
    emptyState: 'Ningún recurso coincide con tu búsqueda.',
  },
  fr: {
    metaTitle: 'Ressources Techniques, Versions & Documentation | Sphinx Protocol',
    metaDescription:
      'Accédez au livre blanc Sphinx Protocol, aux versions Wallet & Vault (macOS, Windows, Linux, Android, iOS), à la documentation, aux propositions SIPS et à la politique de sécurité.',
    eyebrow: 'Répertoire des Ressources',
    title: 'Livre Blanc, Versions & Documentation',
    subtitle:
      'Index centralisé des publications de recherche Sphinx Protocol, de l’état des versions Wallet & Vault, des guides développeurs et des politiques de sécurité.',
    searchPlaceholder: 'Filtrer les ressources...',
    searchAriaLabel: 'Filtrer les ressources',
    emptyState: 'Aucune ressource ne correspond à vos critères.',
  },
};

export interface CommunityPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  channels: Array<{ name: string; description: string }>;
  inquiryHeading: string;
  inquirySubtitle: string;
}

export const COMMUNITY_PAGE_I18N: Record<LanguageCode, CommunityPageTranslation> = {
  en: {
    metaTitle: 'Community & Participation | Sphinx Protocol',
    metaDescription:
      'Join official Sphinx Protocol community channels on GitHub, Telegram, and X to contribute code or research.',
    eyebrow: 'Community',
    title: 'Contribute to Open-Source Digital Sovereignty',
    subtitle:
      'Connect through verified Sphinx Foundation channels to collaborate on cryptography research, Go engineering, documentation, and ecosystem tooling.',
    channels: [
      {
        name: 'GitHub',
        description:
          'Inspect Go source code, submit pull requests, and review open engineering issues.',
      },
      {
        name: 'Telegram',
        description: 'Official community updates and ecosystem announcements.',
      },
      {
        name: 'Twitter / X',
        description: 'Official social channel for Sphinx Protocol milestones and briefings.',
      },
    ],
    inquiryHeading: 'Direct Research & Foundation Inquiries',
    inquirySubtitle: 'Reach the core team directly via official Foundation email.',
  },
  id: {
    metaTitle: 'Komunitas & Partisipasi | Sphinx Protocol',
    metaDescription:
      'Bergabunglah dengan kanal resmi komunitas Sphinx Protocol di GitHub, Telegram, dan X untuk berkontribusi pada kode atau riset.',
    eyebrow: 'Komunitas',
    title: 'Berkontribusi pada Kedaulatan Digital Sumber Terbuka',
    subtitle:
      'Terhubung melalui kanal terverifikasi Sphinx Foundation untuk berkolaborasi dalam riset kriptografi, rekayasa Go, dokumentasi, dan perangkat ekosistem.',
    channels: [
      {
        name: 'GitHub',
        description: 'Tinjau kode sumber Go, ajukan pull request, dan tinjau isu teknik terbuka.',
      },
      {
        name: 'Telegram',
        description: 'Pembaruan komunitas resmi dan pengumuman ekosistem.',
      },
      {
        name: 'Twitter / X',
        description: 'Kanal sosial resmi untuk pencapaian dan ringkasan Sphinx Protocol.',
      },
    ],
    inquiryHeading: 'Pertanyaan Riset & Foundation Langsung',
    inquirySubtitle: 'Hubungi tim inti secara langsung melalui email resmi Foundation.',
  },
  zh: {
    metaTitle: '社区与参与 | Sphinx Protocol',
    metaDescription: '加入 GitHub、Telegram 与 X 上的 Sphinx Protocol 官方社区频道，参与代码与研究贡献。',
    eyebrow: '社区',
    title: '为开源数字主权贡献力量',
    subtitle: '通过 Sphinx Foundation 认证渠道联系协作，参与密码学研究、Go 工程、文档撰写及生态工具开发。',
    channels: [
      {
        name: 'GitHub',
        description: '审查 Go 源代码、提交 Pull Request 并参与工程议题讨论。',
      },
      {
        name: 'Telegram',
        description: '官方社区动态与生态公告。',
      },
      {
        name: 'Twitter / X',
        description: 'Sphinx Protocol 里程碑与简报官方社交渠道。',
      },
    ],
    inquiryHeading: '研究与基金会直接咨询',
    inquirySubtitle: '通过基金会官方邮箱直接联系核心团队。',
  },
  es: {
    metaTitle: 'Comunidad y Participación | Sphinx Protocol',
    metaDescription:
      'Únete a los canales oficiales de Sphinx Protocol en GitHub, Telegram y X para aportar código o investigación.',
    eyebrow: 'Comunidad',
    title: 'Contribuye a la Soberanía Digital Open Source',
    subtitle:
      'Conecta mediante los canales verificados de Sphinx Foundation para colaborar en criptografía, ingeniería en Go, documentación y herramientas.',
    channels: [
      {
        name: 'GitHub',
        description: 'Inspecciona el código fuente Go, envía pull requests y revisa issues abiertas.',
      },
      {
        name: 'Telegram',
        description: 'Actualizaciones oficiales de la comunidad y anuncios del ecosistema.',
      },
      {
        name: 'Twitter / X',
        description: 'Canal social oficial para hitos y comunicados de Sphinx Protocol.',
      },
    ],
    inquiryHeading: 'Consultas Directas de Investigación y Fundación',
    inquirySubtitle: 'Contacta directamente con el equipo central por correo oficial.',
  },
  fr: {
    metaTitle: 'Communauté & Participation | Sphinx Protocol',
    metaDescription:
      'Rejoignez les canaux officiels de Sphinx Protocol sur GitHub, Telegram et X pour contribuer au code ou à la recherche.',
    eyebrow: 'Communauté',
    title: 'Contribuer à la Souveraineté Numérique Open Source',
    subtitle:
      'Connectez-vous via les canaux vérifiés de la Fondation Sphinx pour collaborer en cryptographie, ingénierie Go et outillage.',
    channels: [
      {
        name: 'GitHub',
        description: 'Inspectez le code source Go, soumettez des pull requests et suivez les tickets.',
      },
      {
        name: 'Telegram',
        description: 'Actualités officielles de la communauté et annonces de l’écosystème.',
      },
      {
        name: 'Twitter / X',
        description: 'Canal social officiel pour les jalons et notes de Sphinx Protocol.',
      },
    ],
    inquiryHeading: 'Demandes Directes Recherche & Fondation',
    inquirySubtitle: 'Contactez directement l’équipe centrale via l’e-mail officiel.',
  },
};

export interface FoundationPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  missionHeading: string;
  missionBodyPrefix: string;
  missionBodySuffix: string;
  govEyebrow: string;
  govTitle: string;
  govBody: string;
  transEyebrow: string;
  transTitle: string;
  transBody: string;
}

export const FOUNDATION_PAGE_I18N: Record<LanguageCode, FoundationPageTranslation> = {
  en: {
    metaTitle: 'Sphinx Foundation | Open Infrastructure & Governance',
    metaDescription:
      'Learn about the Sphinx Foundation mission, open-source stewardship, research focus, governance principles, and transparency commitments.',
    eyebrow: 'Sphinx Foundation',
    title: 'Building Open Infrastructure for a Sovereign Digital Future',
    subtitle:
      'Sphinx Foundation stewards open-source protocol development, post-quantum cryptography research, and transparent ecosystem coordination under the MIT License.',
    missionHeading: 'Foundation Mission & Stewardship',
    missionBodyPrefix: 'Founded in 2024 (Inventor & Co-Founder:',
    missionBodySuffix:
      '), the Sphinx initiative maintains that cryptographic defense for human identity cannot be proprietary. Open code enables collective verification, independent security review, and broad institutional adoption without vendor lock-in.',
    govEyebrow: 'Governance & Participation',
    govTitle: 'Open Proposal & Maintainer Process',
    govBody:
      'Protocol specifications, consensus parameter adjustments, and improvement proposals are tracked publicly via GitHub repositories and issue discussions. Participation is open to researchers, node operators, and software contributors.',
    transEyebrow: 'Transparency',
    transTitle: 'Allocation & Licensing Commitments',
    transBody:
      'The Foundation allocation (300,000,000 SPX, 24.19% of Genesis Supply) is designated exclusively for ecosystem development, open-source research, and community stewardship—0% sold. Core codebases are released under the permissive MIT License.',
  },
  id: {
    metaTitle: 'Sphinx Foundation | Infrastruktur Terbuka & Tata Kelola',
    metaDescription:
      'Pelajari misi Sphinx Foundation, pengelolaan sumber terbuka, fokus riset, prinsip tata kelola, dan komitmen transparansi.',
    eyebrow: 'Sphinx Foundation',
    title: 'Membangun Infrastruktur Terbuka untuk Masa Depan Digital Berdaulat',
    subtitle:
      'Sphinx Foundation membina pengembangan protokol sumber terbuka, riset kriptografi pasca-kuantum, dan koordinasi ekosistem yang transparan di bawah Lisensi MIT.',
    missionHeading: 'Misi & Pengelolaan Foundation',
    missionBodyPrefix: 'Didirikan pada tahun 2024 (Penemu & Co-Founder:',
    missionBodySuffix:
      '), inisiatif Sphinx berprinsip bahwa pertahanan kriptografis untuk identitas manusia tidak boleh bersifat tertutup. Kode terbuka memungkinkan verifikasi kolektif, tinjauan keamanan independen, dan adopsi luas tanpa ketergantungan vendor.',
    govEyebrow: 'Tata Kelola & Partisipasi',
    govTitle: 'Proses Proposal & Pengelola Terbuka',
    govBody:
      'Spesifikasi protokol, penyesuaian parameter konsensus, dan proposal peningkatan dilacak secara publik melalui repositori GitHub dan diskusi isu. Partisipasi terbuka bagi peneliti, operator node, dan kontributor perangkat lunak.',
    transEyebrow: 'Transparansi',
    transTitle: 'Komitmen Alokasi & Lisensi',
    transBody:
      'Alokasi Foundation (300.000.000 SPX, 24,19% dari Suplai Genesis) dikhususkan bagi pengembangan ekosistem, riset sumber terbuka, dan pengelolaan komunitas—0% dijual. Basis kode inti dirilis di bawah Lisensi MIT permisif.',
  },
  zh: {
    metaTitle: 'Sphinx 基金会 | 开放基础设施与治理',
    metaDescription: '了解 Sphinx Foundation 使命、开源托管、研究重点、治理原则与透明度承诺。',
    eyebrow: 'Sphinx 基金会',
    title: '为主权数字未来构建开放基础设施',
    subtitle: 'Sphinx 基金会依据 MIT 许可证推动开源协议开发、后量子密码研究与透明的生态协作。',
    missionHeading: '基金会使命与托管职责',
    missionBodyPrefix: '成立于 2024 年（发明人与联合创始人：',
    missionBodySuffix:
      '），Sphinx 倡议坚信保护人类数字身份的密码学防御不能是封闭专有的。开源代码支持共同验证、独立安全审计以及无供应商锁定的广泛应用。',
    govEyebrow: '治理与参与',
    govTitle: '公开提案与维护者流程',
    govBody: '协议规范、共识参数调整和改进提案均通过 GitHub 仓库与议题讨论公开追踪，向研究人员、节点运营者与贡献者开放参与。',
    transEyebrow: '透明度',
    transTitle: '分配与开源许可承诺',
    transBody:
      '基金会配额（300,000,000 SPX，占创世供应量的 24.19%）专门用于生态开发、开源研究和社区治理——0% 出售。核心代码库均按 MIT 许可发布。',
  },
  es: {
    metaTitle: 'Sphinx Foundation | Infraestructura Abierta y Gobernanza',
    metaDescription:
      'Conoce la misión de Sphinx Foundation, gestión open-source, enfoque de investigación, gobernanza y transparencia.',
    eyebrow: 'Sphinx Foundation',
    title: 'Construyendo Infraestructura Abierta para un Futuro Digital Soberano',
    subtitle:
      'Sphinx Foundation impulsa el desarrollo del protocolo abierto, la investigación poscuántica y la coordinación transparente bajo licencia MIT.',
    missionHeading: 'Misión y Custodia de la Fundación',
    missionBodyPrefix: 'Fundada en 2024 (Inventor y Cofundador:',
    missionBodySuffix:
      '), Sphinx sostiene que la defensa criptográfica de la identidad humana no puede ser privativa. El código abierto permite verificación colectiva y revisión independiente sin bloqueos de proveedor.',
    govEyebrow: 'Gobernanza y Participación',
    govTitle: 'Propuestas Abiertas y Mantenedores',
    govBody:
      'Las especificaciones, ajustes de consenso y propuestas de mejora se gestionan públicamente en GitHub con participación abierta a investigadores y operadores.',
    transEyebrow: 'Transparencia',
    transTitle: 'Compromisos de Asignación y Licencia',
    transBody:
      'La asignación de la Fundación (300.000.000 SPX, 24,19% del Génesis) se destina exclusivamente a ecosistema e investigación—0% vendida. El núcleo se publica bajo licencia MIT.',
  },
  fr: {
    metaTitle: 'Fondation Sphinx | Infrastructure Ouverte & Gouvernance',
    metaDescription:
      'Découvrez la mission de la Fondation Sphinx, sa gestion open-source, sa recherche, sa gouvernance et sa transparence.',
    eyebrow: 'Fondation Sphinx',
    title: 'Bâtir une Infrastructure Ouverte pour un Avenir Numérique Souverain',
    subtitle:
      'La Fondation Sphinx coordonne le développement open-source du protocole, la recherche post-quantique et l’écosystème sous licence MIT.',
    missionHeading: 'Mission & Gouvernance de la Fondation',
    missionBodyPrefix: 'Fondée en 2024 (Inventeur & Cofondateur :',
    missionBodySuffix:
      '), l’initiative Sphinx affirme que la défense cryptographique de l’identité humaine ne peut être propriétaire. Le code ouvert garantit audit indépendant et adoption sans verrouillage.',
    govEyebrow: 'Gouvernance & Participation',
    govTitle: 'Processus Ouvert de Propositions',
    govBody:
      'Les spécifications du protocole et ajustements de consensus sont suivis publiquement sur GitHub et ouverts aux chercheurs, opérateurs et contributeurs.',
    transEyebrow: 'Transparence',
    transTitle: 'Engagements d’Allocation et de Licence',
    transBody:
      'L’allocation Fondation (300 000 000 SPX, 24,19 % de la Genèse) est dédiée à la recherche ouverte et à l’écosystème—0 % vendue. Le cœur est publié sous licence MIT.',
  },
};

export interface ExplorerPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitlePrefix: string;
  openExternalBtn: string;
  inputLabel: string;
  inputPlaceholder: string;
  searching: string;
  searchBtn: string;
  tryExamples: string;
  sampleSpifLabel: string;
  sampleGenesisLabel: string;
  customApiLabel: string;
  customApiPlaceholder: string;
  detectedType: string;
  formatLabel: string;
  validLabel: string;
  invalidLabel: string;
  liveEndpoint: string;
  devPlaceholder: string;
  normalizedLabel: string;
  policyLabel: string;
  policyBodyPrefix: string;
}

export const EXPLORER_PAGE_I18N: Record<LanguageCode, ExplorerPageTranslation> = {
  en: {
    metaTitle: 'Blockchain Explorer Integration | Sphinx Chain',
    metaDescription:
      'Search SPIF addresses, blocks, and transaction hashes via the Sphinx Go RPC and Explorer API integration interface.',
    eyebrow: 'Explorer Integration',
    title: 'Sphinx Blockchain Explorer',
    subtitlePrefix:
      'Query blocks, transaction hashes, or SPIF identities against a configured Explorer API or open the external Sphinx Explorer at',
    openExternalBtn: 'Open blocks.sphinxfnd.org',
    inputLabel: 'Search SPIF Address, Block Height, or Transaction Hash',
    inputPlaceholder: 'SPIF ... / Block # / 64-character hex hash',
    searching: 'Querying...',
    searchBtn: 'Search',
    tryExamples: 'Try format examples:',
    sampleSpifLabel: 'Sample SPIF Address',
    sampleGenesisLabel: 'Genesis Block Height',
    customApiLabel: 'Optional Explorer API / Go RPC URL (overrides environment default)',
    customApiPlaceholder: 'https://blocks.sphinxfnd.org/api (if enabled)',
    detectedType: 'Detected Type:',
    formatLabel: 'Format:',
    validLabel: 'Valid',
    invalidLabel: 'Invalid',
    liveEndpoint: 'Live Endpoint',
    devPlaceholder: 'Development Placeholder',
    normalizedLabel: 'Normalized:',
    policyLabel: 'Data Integrity Policy:',
    policyBodyPrefix:
      'This explorer view never generates mock block heights, synthetic transactions, or placeholder balances. Live ledger records appear exclusively when connected to a real Sphinx Go RPC or Explorer API endpoint, or on',
  },
  id: {
    metaTitle: 'Integrasi Penjelajah Blockchain | Sphinx Chain',
    metaDescription:
      'Cari alamat SPIF, blok, dan hash transaksi melalui antarmuka integrasi Go RPC dan API Penjelajah Sphinx.',
    eyebrow: 'Integrasi Penjelajah',
    title: 'Penjelajah Blockchain Sphinx',
    subtitlePrefix:
      'Kueri blok, hash transaksi, atau identitas SPIF terhadap API Penjelajah terkonfigurasi atau buka Penjelajah Sphinx eksternal di',
    openExternalBtn: 'Buka blocks.sphinxfnd.org',
    inputLabel: 'Cari Alamat SPIF, Tinggi Blok, atau Hash Transaksi',
    inputPlaceholder: 'SPIF ... / Blok # / hash heksadesimal 64 karakter',
    searching: 'Mencari...',
    searchBtn: 'Cari',
    tryExamples: 'Coba contoh format:',
    sampleSpifLabel: 'Contoh Alamat SPIF',
    sampleGenesisLabel: 'Tinggi Blok Genesis',
    customApiLabel: 'URL API Penjelajah / Go RPC Opsional (mengganti default lingkungan)',
    customApiPlaceholder: 'https://blocks.sphinxfnd.org/api (jika aktif)',
    detectedType: 'Jenis Terdeteksi:',
    formatLabel: 'Format:',
    validLabel: 'Valid',
    invalidLabel: 'Tidak Valid',
    liveEndpoint: 'Endpoint Aktif',
    devPlaceholder: 'Mode Pengembangan',
    normalizedLabel: 'Ternormalisasi:',
    policyLabel: 'Kebijakan Integritas Data:',
    policyBodyPrefix:
      'Tampilan penjelajah ini tidak pernah membuat tinggi blok palsu, transaksi sintetis, atau saldo tiruan. Catatan buku besar langsung hanya muncul bila terhubung ke endpoint Go RPC atau API Penjelajah Sphinx nyata, atau di',
  },
  zh: {
    metaTitle: '区块链浏览器集成 | Sphinx Chain',
    metaDescription: '通过 Sphinx Go RPC 与浏览器 API 集成界面查询 SPIF 地址、区块与交易哈希。',
    eyebrow: '浏览器集成',
    title: 'Sphinx 区块链浏览器',
    subtitlePrefix: '通过已配置的浏览器 API 查询区块、交易哈希或 SPIF 身份，或访问外部 Sphinx 浏览器：',
    openExternalBtn: '打开 blocks.sphinxfnd.org',
    inputLabel: '搜索 SPIF 地址、区块高度或交易哈希',
    inputPlaceholder: 'SPIF ... / 区块高度 / 64 位十六进制哈希',
    searching: '查询中...',
    searchBtn: '查询',
    tryExamples: '尝试格式示例：',
    sampleSpifLabel: '示例 SPIF 地址',
    sampleGenesisLabel: '创世区块高度',
    customApiLabel: '可选浏览器 API / Go RPC 地址（覆盖环境变量默认值）',
    customApiPlaceholder: 'https://blocks.sphinxfnd.org/api（如已启用）',
    detectedType: '识别类型：',
    formatLabel: '格式：',
    validLabel: '有效',
    invalidLabel: '无效',
    liveEndpoint: '实时端点',
    devPlaceholder: '开发占位模式',
    normalizedLabel: '标准化格式：',
    policyLabel: '数据真实性策略：',
    policyBodyPrefix:
      '本浏览器页面绝不虚构区块高度、合成交易或虚假余额。仅当接入真实 Sphinx Go RPC 或浏览器 API 端点时显示实时账本记录，或前往',
  },
  es: {
    metaTitle: 'Integración del Explorador Blockchain | Sphinx Chain',
    metaDescription:
      'Busca direcciones SPIF, bloques y hashes de transacción mediante Go RPC y API del Explorador Sphinx.',
    eyebrow: 'Integración del Explorador',
    title: 'Explorador Blockchain Sphinx',
    subtitlePrefix:
      'Consulta bloques, hashes o identidades SPIF contra la API configurada o abre el Explorador oficial en',
    openExternalBtn: 'Abrir blocks.sphinxfnd.org',
    inputLabel: 'Buscar Dirección SPIF, Bloque o Hash de Transacción',
    inputPlaceholder: 'SPIF ... / Bloque # / hash hex de 64 caracteres',
    searching: 'Consultando...',
    searchBtn: 'Buscar',
    tryExamples: 'Probar ejemplos de formato:',
    sampleSpifLabel: 'Dirección SPIF de Ejemplo',
    sampleGenesisLabel: 'Altura Bloque Génesis',
    customApiLabel: 'URL API / Go RPC Opcional (anula valor por defecto)',
    customApiPlaceholder: 'https://blocks.sphinxfnd.org/api (si está activa)',
    detectedType: 'Tipo Detectado:',
    formatLabel: 'Formato:',
    validLabel: 'Válido',
    invalidLabel: 'Inválido',
    liveEndpoint: 'Endpoint Activo',
    devPlaceholder: 'Modo Desarrollo',
    normalizedLabel: 'Normalizado:',
    policyLabel: 'Política de Integridad de Datos:',
    policyBodyPrefix:
      'Este explorador nunca genera bloques ni saldos ficticios. Los registros reales aparecen únicamente al conectarse a un endpoint Go RPC o API de Sphinx, o en',
  },
  fr: {
    metaTitle: 'Intégration Explorateur Blockchain | Sphinx Chain',
    metaDescription:
      'Recherchez adresses SPIF, blocs et empreintes de transaction via l’interface Go RPC et API Sphinx.',
    eyebrow: 'Intégration Explorateur',
    title: 'Explorateur Blockchain Sphinx',
    subtitlePrefix:
      'Interrogez blocs, transactions ou identités SPIF via l’API configurée ou ouvrez l’explorateur officiel sur',
    openExternalBtn: 'Ouvrir blocks.sphinxfnd.org',
    inputLabel: 'Rechercher Adresse SPIF, Hauteur de Bloc ou Hash',
    inputPlaceholder: 'SPIF ... / Bloc # / hash hex 64 caractères',
    searching: 'Recherche...',
    searchBtn: 'Rechercher',
    tryExamples: 'Exemples de format :',
    sampleSpifLabel: 'Adresse SPIF Exemple',
    sampleGenesisLabel: 'Bloc Genèse',
    customApiLabel: 'URL API / Go RPC Optionnelle',
    customApiPlaceholder: 'https://blocks.sphinxfnd.org/api (si activée)',
    detectedType: 'Type Détecté :',
    formatLabel: 'Format :',
    validLabel: 'Valide',
    invalidLabel: 'Invalide',
    liveEndpoint: 'Endpoint Actif',
    devPlaceholder: 'Mode Développement',
    normalizedLabel: 'Normalisé :',
    policyLabel: 'Politique d’Intégrité :',
    policyBodyPrefix:
      'Cet explorateur ne simule jamais de blocs ni de soldes fictifs. Les données réelles s’affichent uniquement via un nœud Go RPC ou API Sphinx actif, ou sur',
  },
};

export interface LegalPageTranslation {
  privacy: {
    metaTitle: string;
    metaDescription: string;
    eyebrow: string;
    title: string;
    intro: string;
    s1Title: string;
    s1Body: string;
    s2Title: string;
    s2Body: string;
    s3Title: string;
    s3Prefix: string;
  };
  cookies: {
    metaTitle: string;
    metaDescription: string;
    eyebrow: string;
    title: string;
    intro: string;
    stateTitle: string;
    essentialActive: string;
    analyticsLabel: string;
    functionalLabel: string;
    marketingLabel: string;
    allowed: string;
    disabled: string;
    updateBtn: string;
    archTitle: string;
    archBody: string;
  };
  terms: {
    metaTitle: string;
    metaDescription: string;
    eyebrow: string;
    title: string;
    intro: string;
    ossTitle: string;
    ossPrefix: string;
    ossLicense: string;
    ossSuffix: string;
    spxTitle: string;
    spxBody: string;
  };
}

export const LEGAL_PAGE_I18N: Record<LanguageCode, LegalPageTranslation> = {
  en: {
    privacy: {
      metaTitle: 'Privacy Policy | Sphinx Foundation',
      metaDescription: 'Privacy Policy for Sphinx Foundation and Sphinx Protocol web infrastructure.',
      eyebrow: 'Legal & Privacy',
      title: 'Privacy Policy',
      intro:
        'Sphinx Foundation is committed to minimizing data collection across all public documentation and protocol interfaces.',
      s1Title: '1. Local-First Key & Format Operations',
      s1Body:
        'SPIF format checks and local UI preferences (such as dark/light theme selection) execute locally in your browser without transmitting private keys or personal files to Sphinx Foundation servers.',
      s2Title: '2. Optional Analytics',
      s2Body:
        'Optional analytics scripts remain disabled by default and load only after explicit user consent via the Cookie Preferences control. You may withdraw consent at any time.',
      s3Title: '3. Contact',
      s3Prefix: 'Privacy inquiries may be directed to',
    },
    cookies: {
      metaTitle: 'Cookie Policy | Sphinx Foundation',
      metaDescription: 'Cookie Policy, consent categories, and storage security practices for sphinxfnd.org.',
      eyebrow: 'Legal & Privacy',
      title: 'Cookie & Storage Policy',
      intro:
        'We use consent-gated preferences so essential interface features function without loading optional tracking scripts prior to your approval.',
      stateTitle: 'Current Consent State',
      essentialActive: 'Essential: Active',
      analyticsLabel: 'Analytics:',
      functionalLabel: 'Functional:',
      marketingLabel: 'Marketing:',
      allowed: 'Allowed',
      disabled: 'Disabled',
      updateBtn: 'Update Preferences',
      archTitle: 'Cookie Security Architecture',
      archBody:
        'Client-side storage (such as localStorage) stores non-sensitive UI preferences like theme and consent status. Whenever authentication or session cookies are issued by Sphinx backend services, Secure, HttpOnly, and SameSite attributes are enforced on the server side—never simulated in client JavaScript.',
    },
    terms: {
      metaTitle: 'Terms of Use | Sphinx Foundation',
      metaDescription: 'Terms of Use, MIT open-source license notice, and SPX protocol disclosures.',
      eyebrow: 'Legal & Disclosures',
      title: 'Terms of Use',
      intro:
        'Information published on this website is provided for technical documentation and informational purposes only and does not constitute financial, legal, or investment advice.',
      ossTitle: 'Open-Source Software',
      ossPrefix: 'Sphinx Protocol source code is released under the',
      ossLicense: 'MIT License',
      ossSuffix: 'without warranty of any kind.',
      spxTitle: 'SPX Utility Disclosures',
      spxBody:
        'Holding SPX does not confer equity, ownership, voting control, or governance rights over Sphinx Foundation entities. No guarantees of future value or market liquidity are made.',
    },
  },
  id: {
    privacy: {
      metaTitle: 'Kebijakan Privasi | Sphinx Foundation',
      metaDescription: 'Kebijakan Privasi untuk infrastruktur web Sphinx Foundation dan Sphinx Protocol.',
      eyebrow: 'Hukum & Privasi',
      title: 'Kebijakan Privasi',
      intro:
        'Sphinx Foundation berkomitmen meminimalkan pengumpulan data di seluruh dokumentasi publik dan antarmuka protokol.',
      s1Title: '1. Operasi Kunci & Format Lokal',
      s1Body:
        'Pemeriksaan format SPIF dan preferensi UI lokal (seperti pilihan tema gelap/terang) berjalan secara lokal di peramban Anda tanpa mengirimkan kunci privat atau berkas pribadi ke server Sphinx Foundation.',
      s2Title: '2. Analitik Opsional',
      s2Body:
        'Skrip analitik opsional tetap nonaktif secara default dan hanya dimuat setelah persetujuan eksplisit pengguna melalui kontrol Preferensi Cookie. Anda dapat menarik persetujuan kapan saja.',
      s3Title: '3. Kontak',
      s3Prefix: 'Pertanyaan terkait privasi dapat dikirimkan ke',
    },
    cookies: {
      metaTitle: 'Kebijakan Cookie | Sphinx Foundation',
      metaDescription: 'Kebijakan Cookie, kategori persetujuan, dan praktik keamanan penyimpanan untuk sphinxfnd.org.',
      eyebrow: 'Hukum & Privasi',
      title: 'Kebijakan Cookie & Penyimpanan',
      intro:
        'Kami menerapkan preferensi berbasis persetujuan agar fitur antarmuka esensial berjalan tanpa memuat skrip pelacakan opsional sebelum Anda menyetujuinya.',
      stateTitle: 'Status Persetujuan Saat Ini',
      essentialActive: 'Esensial: Aktif',
      analyticsLabel: 'Analitik:',
      functionalLabel: 'Fungsional:',
      marketingLabel: 'Pemasaran:',
      allowed: 'Diizinkan',
      disabled: 'Nonaktif',
      updateBtn: 'Perbarui Preferensi',
      archTitle: 'Arsitektur Keamanan Cookie',
      archBody:
        'Penyimpanan sisi klien (seperti localStorage) menyimpan preferensi UI non-sensitif seperti tema dan status persetujuan. Bila cookie autentikasi atau sesi diterbitkan oleh layanan backend Sphinx, atribut Secure, HttpOnly, dan SameSite diterapkan di sisi server—tidak pernah disimulasikan di JavaScript klien.',
    },
    terms: {
      metaTitle: 'Ketentuan Penggunaan | Sphinx Foundation',
      metaDescription: 'Ketentuan Penggunaan, pemberitahuan lisensi MIT sumber terbuka, dan pengungkapan protokol SPX.',
      eyebrow: 'Hukum & Pengungkapan',
      title: 'Ketentuan Penggunaan',
      intro:
        'Informasi yang dipublikasikan di situs web ini disediakan hanya untuk dokumentasi teknis dan tujuan informasi, bukan nasihat keuangan, hukum, atau investasi.',
      ossTitle: 'Perangkat Lunak Sumber Terbuka',
      ossPrefix: 'Kode sumber Sphinx Protocol dirilis di bawah',
      ossLicense: 'Lisensi MIT',
      ossSuffix: 'tanpa jaminan dalam bentuk apa pun.',
      spxTitle: 'Pengungkapan Utilitas SPX',
      spxBody:
        'Kepemilikan SPX tidak memberikan ekuitas, kepemilikan saham, hak suara, atau hak tata kelola atas entitas Sphinx Foundation. Tidak ada jaminan nilai masa depan atau likuiditas pasar.',
    },
  },
  zh: {
    privacy: {
      metaTitle: '隐私政策 | Sphinx Foundation',
      metaDescription: 'Sphinx Foundation 与 Sphinx Protocol Web 基础设施隐私政策。',
      eyebrow: '法律与隐私',
      title: '隐私政策',
      intro: 'Sphinx Foundation 致力于在所有公开文档与协议界面中最大限度减少数据收集。',
      s1Title: '1. 本地优先的密钥与格式操作',
      s1Body:
        'SPIF 格式校验及本地界面偏好（如深浅色主题）均在您的浏览器本地执行，不会向 Sphinx Foundation 服务器传输私钥或个人文件。',
      s2Title: '2. 可选分析统计',
      s2Body: '可选分析脚本默认保持关闭，仅在您通过 Cookie 偏好设置明确同意后加载。您可随时撤回同意。',
      s3Title: '3. 联系方式',
      s3Prefix: '隐私相关咨询请发送至',
    },
    cookies: {
      metaTitle: 'Cookie 政策 | Sphinx Foundation',
      metaDescription: 'sphinxfnd.org 的 Cookie 政策、同意类别及存储安全实践。',
      eyebrow: '法律与隐私',
      title: 'Cookie 与存储政策',
      intro: '我们采用基于同意的偏好管理机制，确保基础界面功能正常运作且未经同意绝不加载可选跟踪脚本。',
      stateTitle: '当前同意状态',
      essentialActive: '必要组件：已启用',
      analyticsLabel: '分析：',
      functionalLabel: '功能：',
      marketingLabel: '营销：',
      allowed: '已允许',
      disabled: '已禁用',
      updateBtn: '更新偏好设置',
      archTitle: 'Cookie 安全架构',
      archBody:
        '客户端存储（如 localStorage）仅保存主题与同意状态等非敏感 UI 偏好。当后端服务签发认证或会话 Cookie 时，均由服务端强制实施 Secure、HttpOnly 和 SameSite 属性。',
    },
    terms: {
      metaTitle: '使用条款 | Sphinx Foundation',
      metaDescription: '使用条款、MIT 开源许可证声明及 SPX 协议披露。',
      eyebrow: '法律与声明',
      title: '使用条款',
      intro: '本网站发布的信息仅用于技术文档与信息参考目的，不构成任何金融、法律或投资建议。',
      ossTitle: '开源软件',
      ossPrefix: 'Sphinx Protocol 源代码依照',
      ossLicense: 'MIT 许可证',
      ossSuffix: '开源发布，不附带任何形式担保。',
      spxTitle: 'SPX 效用声明',
      spxBody: '持有 SPX 不代表拥有 Sphinx Foundation 实体的股权、所有权、投票权或治理权，亦不对未来价值或市场流动性作出保证。',
    },
  },
  es: {
    privacy: {
      metaTitle: 'Política de Privacidad | Sphinx Foundation',
      metaDescription: 'Política de privacidad de Sphinx Foundation y la web de Sphinx Protocol.',
      eyebrow: 'Legal y Privacidad',
      title: 'Política de Privacidad',
      intro:
        'Sphinx Foundation se compromete a minimizar la recopilación de datos en toda su documentación e interfaces públicas.',
      s1Title: '1. Operaciones Locales de Clave y Formato',
      s1Body:
        'Las verificaciones SPIF y preferencias locales de interfaz se ejecutan en tu navegador sin enviar claves privadas ni archivos personales a servidores de Sphinx Foundation.',
      s2Title: '2. Analítica Opcional',
      s2Body:
        'Los scripts analíticos opcionales permanecen desactivados por defecto y solo se cargan tras tu consentimiento explícito en Preferencias de Cookies.',
      s3Title: '3. Contacto',
      s3Prefix: 'Consultas de privacidad pueden enviarse a',
    },
    cookies: {
      metaTitle: 'Política de Cookies | Sphinx Foundation',
      metaDescription: 'Política de cookies y categorías de consentimiento en sphinxfnd.org.',
      eyebrow: 'Legal y Privacidad',
      title: 'Política de Cookies y Almacenamiento',
      intro:
        'Aplicamos preferencias basadas en consentimiento para que las funciones esenciales operen sin cargar scripts opcionales sin aprobación.',
      stateTitle: 'Estado Actual de Consentimiento',
      essentialActive: 'Esencial: Activo',
      analyticsLabel: 'Analítica:',
      functionalLabel: 'Funcional:',
      marketingLabel: 'Marketing:',
      allowed: 'Permitido',
      disabled: 'Desactivado',
      updateBtn: 'Actualizar Preferencias',
      archTitle: 'Arquitectura de Seguridad de Cookies',
      archBody:
        'El almacenamiento del cliente guarda solo preferencias no sensibles como tema y consentimiento. Las cookies de sesión emitidas por servicios backend aplican Secure, HttpOnly y SameSite en servidor.',
    },
    terms: {
      metaTitle: 'Términos de Uso | Sphinx Foundation',
      metaDescription: 'Términos de Uso, licencia MIT y divulgaciones del protocolo SPX.',
      eyebrow: 'Legal y Divulgaciones',
      title: 'Términos de Uso',
      intro:
        'La información de este sitio tiene fines exclusivamente documentales e informativos y no constituye asesoramiento financiero, legal o de inversión.',
      ossTitle: 'Software de Código Abierto',
      ossPrefix: 'El código fuente de Sphinx Protocol se publica bajo la',
      ossLicense: 'Licencia MIT',
      ossSuffix: 'sin garantía de ningún tipo.',
      spxTitle: 'Divulgaciones de Utilidad SPX',
      spxBody:
        'Poseer SPX no confiere capital, propiedad, derecho de voto ni control sobre las entidades de Sphinx Foundation, ni garantiza valor futuro o liquidez.',
    },
  },
  fr: {
    privacy: {
      metaTitle: 'Politique de Confidentialité | Sphinx Foundation',
      metaDescription: 'Politique de confidentialité de la Fondation Sphinx et de Sphinx Protocol.',
      eyebrow: 'Mentions Légales & Confidentialité',
      title: 'Politique de Confidentialité',
      intro:
        'La Fondation Sphinx s’engage à minimiser toute collecte de données sur l’ensemble des interfaces publiques et de documentation.',
      s1Title: '1. Opérations Locales de Clés & Formats',
      s1Body:
        'Les vérifications SPIF et préférences locales s’exécutent dans votre navigateur sans transmettre vos clés privées ni vos fichiers personnels.',
      s2Title: '2. Mesures d’Audience Optionnelles',
      s2Body:
        'Les scripts analytiques optionnels restent désactivés par défaut et ne se chargent qu’après consentement explicite via les Préférences Cookies.',
      s3Title: '3. Contact',
      s3Prefix: 'Toute question relative à la confidentialité peut être adressée à',
    },
    cookies: {
      metaTitle: 'Politique de Cookies | Sphinx Foundation',
      metaDescription: 'Politique de cookies et gestion du consentement pour sphinxfnd.org.',
      eyebrow: 'Mentions Légales & Confidentialité',
      title: 'Politique de Cookies & Stockage',
      intro:
        'Nous appliquons un consentement granulaire afin que les fonctionnalités essentielles opèrent sans traceurs optionnels sans votre accord.',
      stateTitle: 'État Actuel du Consentement',
      essentialActive: 'Essentiels : Actifs',
      analyticsLabel: 'Analytique :',
      functionalLabel: 'Fonctionnels :',
      marketingLabel: 'Marketing :',
      allowed: 'Autorisé',
      disabled: 'Désactivé',
      updateBtn: 'Mettre à Jour',
      archTitle: 'Architecture de Sécurité des Cookies',
      archBody:
        'Le stockage local conserve uniquement les préférences d’interface non sensibles. Tout cookie de session émis côté serveur applique strictement Secure, HttpOnly et SameSite.',
    },
    terms: {
      metaTitle: 'Conditions d’Utilisation | Sphinx Foundation',
      metaDescription: 'Conditions d’utilisation, licence MIT et mentions SPX.',
      eyebrow: 'Mentions Légales & Informations',
      title: 'Conditions d’Utilisation',
      intro:
        'Les informations publiées sur ce site sont fournies à titre purement documentaire et ne constituent aucun conseil financier, juridique ou d’investissement.',
      ossTitle: 'Logiciel Open Source',
      ossPrefix: 'Le code source de Sphinx Protocol est publié sous',
      ossLicense: 'Licence MIT',
      ossSuffix: 'sans garantie d’aucune sorte.',
      spxTitle: 'Mentions Utilitaires SPX',
      spxBody:
        'Détenir du SPX ne confère aucune action, propriété ou droit de gouvernance sur la Fondation Sphinx, ni aucune garantie de valeur ou de liquidité future.',
    },
  },
};

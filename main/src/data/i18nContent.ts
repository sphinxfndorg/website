import type { LanguageCode } from '../context/LanguageContext';
import type { BlogCategory } from './blog';
import type { ResourceGroup } from './resources';

export const STATUS_LABELS: Record<LanguageCode, Record<string, string>> = {
  en: {
    Completed: 'Completed',
    Implemented: 'Implemented',
    Available: 'Available',
    'In Progress': 'In Progress',
    'In Development': 'In Development',
    'Under Development': 'Under Development',
    Planned: 'Planned',
    Research: 'Research',
  },
  id: {
    Completed: 'Selesai',
    Implemented: 'Diimplementasikan',
    Available: 'Tersedia',
    'In Progress': 'Dalam Proses',
    'In Development': 'Dalam Pengembangan',
    'Under Development': 'Dalam Pengembangan',
    Planned: 'Direncanakan',
    Research: 'Riset',
  },
  zh: {
    Completed: '已完成',
    Implemented: '已实现',
    Available: '可用',
    'In Progress': '进行中',
    'In Development': '开发中',
    'Under Development': '开发中',
    Planned: '规划中',
    Research: '研究中',
  },
  es: {
    Completed: 'Completado',
    Implemented: 'Implementado',
    Available: 'Disponible',
    'In Progress': 'En progreso',
    'In Development': 'En desarrollo',
    'Under Development': 'En desarrollo',
    Planned: 'Planificado',
    Research: 'Investigación',
  },
  fr: {
    Completed: 'Terminé',
    Implemented: 'Implémenté',
    Available: 'Disponible',
    'In Progress': 'En cours',
    'In Development': 'En développement',
    'Under Development': 'En développement',
    Planned: 'Prévu',
    Research: 'Recherche',
  },
};

export interface ProblemCardTranslation {
  title: string;
  summary: string;
  technicalContext: string;
  docLabel: string;
}

export const PROBLEM_CARDS_I18N: Record<LanguageCode, Record<string, ProblemCardTranslation>> = {
  en: {
    'quantum-threats': {
      title: 'Quantum Computing Threats',
      summary:
        'Classical public-key systems such as RSA and ECC rely on integer factorization and discrete logarithm assumptions vulnerable to quantum algorithms.',
      technicalContext:
        'Sphinx addresses long-term cryptographic durability by integrating stateless hash-based signatures (SPHINCS+), hybrid key encapsulation (Kyber768 + X25519), and dual-function hashing (SpxHash).',
      docLabel: 'Read Cryptographic Architecture',
    },
    'ai-impersonation': {
      title: 'Digital Identity & AI Impersonation',
      summary:
        'Generative AI can synthesize faces, clone voices, and fabricate realistic documents—undermining traditional visual and biometric trust assumptions.',
      technicalContext:
        'While synthetic media can imitate appearances, a valid post-quantum signature tied to a SPIF identity cannot be produced without possession of the underlying private key.',
      docLabel: 'Explore SPIF Identity',
    },
    'digital-sovereignty': {
      title: 'Digital Sovereignty & Ownership',
      summary:
        'Modern digital identity and authorship are fragmented across centralized platforms that can revoke access, alter records, or claim custody.',
      technicalContext:
        'Universal Sovereign Identity (USI) anchors authorship, attribution, encrypted storage, and asset transfers to self-custodial keys verifiable across open infrastructure.',
      docLabel: 'Explore Protocol Design',
    },
  },
  id: {
    'quantum-threats': {
      title: 'Ancaman Komputasi Kuantum',
      summary:
        'Sistem kunci publik klasik seperti RSA dan ECC bergantung pada faktorisasi bilangan bulat dan logaritma diskrit yang rentan terhadap algoritma kuantum.',
      technicalContext:
        'Sphinx mengatasi ketahanan kriptografi jangka panjang dengan mengintegrasikan tanda tangan berbasis hash stateless (SPHINCS+), enkapsulasi kunci hibrida (Kyber768 + X25519), dan hashing ganda (SpxHash).',
      docLabel: 'Baca Arsitektur Kriptografi',
    },
    'ai-impersonation': {
      title: 'Identitas Digital & Peniruan AI',
      summary:
        'AI generatif dapat mensintesis wajah, mengkloning suara, dan memalsukan dokumen realistis—melemahkan asumsi kepercayaan visual dan biometrik tradisional.',
      technicalContext:
        'Meskipun media sintetis dapat meniru tampilan, tanda tangan pasca-kuantum yang valid dan terikat pada identitas SPIF tidak dapat dibuat tanpa memiliki kunci privat aslinya.',
      docLabel: 'Jelajahi Identitas SPIF',
    },
    'digital-sovereignty': {
      title: 'Kedaulatan & Kepemilikan Digital',
      summary:
        'Identitas digital dan kepengarangan modern terfragmentasi di platform terpusat yang dapat mencabut akses, mengubah catatan, atau mengklaim kendali.',
      technicalContext:
        'Identitas Berdaulat Universal (USI) menambatkan kepengarangan, atribusi, penyimpanan terenkripsi, dan transfer aset ke kunci mandiri yang dapat diverifikasi secara terbuka.',
      docLabel: 'Jelajahi Desain Protokol',
    },
  },
  zh: {
    'quantum-threats': {
      title: '量子计算威胁',
      summary: 'RSA 和 ECC 等传统公钥体制依赖整数分解和离散对数假设，容易受到量子算法的破解威胁。',
      technicalContext:
        'Sphinx 通过集成无状态哈希签名（SPHINCS+）、混合密钥封装（Kyber768 + X25519）与双重哈希函数（SpxHash）构建长期密码学安全性。',
      docLabel: '阅读密码学架构',
    },
    'ai-impersonation': {
      title: '数字身份与 AI 伪造',
      summary: '生成式 AI 可以合成面孔、克隆声音并伪造逼真文件，动摇了传统的视觉与生物特征信任假设。',
      technicalContext: '虽然合成媒体能模仿外观，但在没有底层私钥的情况下，无法生成绑定到 SPIF 身份的有效抗量子签名。',
      docLabel: '探索 SPIF 身份',
    },
    'digital-sovereignty': {
      title: '数字主权与所有权',
      summary: '现代数字身份与署名分散在中心化平台中，平台可以随时撤销访问、修改记录或接管资产。',
      technicalContext: '通用主权身份（USI）将署名、归属、加密存储与资产转移锚定在可公开验证的自托管密钥之上。',
      docLabel: '探索协议设计',
    },
  },
  es: {
    'quantum-threats': {
      title: 'Amenazas de la computación cuántica',
      summary:
        'Los sistemas clásicos como RSA y ECC dependen de suposiciones matemáticas vulnerables a los algoritmos cuánticos.',
      technicalContext:
        'Sphinx refuerza la seguridad a largo plazo integrando firmas hash sin estado (SPHINCS+), encapsulación híbrida (Kyber768 + X25519) y hash dual (SpxHash).',
      docLabel: 'Leer arquitectura criptográfica',
    },
    'ai-impersonation': {
      title: 'Identidad digital y suplantación con IA',
      summary:
        'La IA generativa puede sintetizar rostros, clonar voces y falsificar documentos realistas, debilitando la confianza visual y biométrica tradicional.',
      technicalContext:
        'Una firma poscuántica válida vinculada a una identidad SPIF no puede falsificarse sin poseer la clave privada correspondiente.',
      docLabel: 'Explorar identidad SPIF',
    },
    'digital-sovereignty': {
      title: 'Soberanía y propiedad digital',
      summary:
        'La identidad y la autoría actuales están fragmentadas en plataformas centralizadas que pueden revocar el acceso o alterar registros.',
      technicalContext:
        'Universal Sovereign Identity (USI) ancla la autoría, el cifrado y los activos en claves de autocustodia verificables.',
      docLabel: 'Explorar diseño del protocolo',
    },
  },
  fr: {
    'quantum-threats': {
      title: 'Menaces de l’informatique quantique',
      summary:
        'Les systèmes classiques tels que RSA et ECC reposent sur des hypothèses vulnérables aux algorithmes quantiques.',
      technicalContext:
        'Sphinx renforce la durabilité cryptographique grâce aux signatures SPHINCS+, à l’encapsulation hybride (Kyber768 + X25519) et au hachage double (SpxHash).',
      docLabel: 'Lire l’architecture cryptographique',
    },
    'ai-impersonation': {
      title: 'Identité numérique et usurpation IA',
      summary:
        'L’IA générative peut synthétiser des visages, cloner des voix et falsifier des documents, fragilisant la confiance visuelle traditionnelle.',
      technicalContext:
        'Une signature post-quantique liée à une identité SPIF ne peut pas être produite sans posséder la clé privée associée.',
      docLabel: 'Explorer l’identité SPIF',
    },
    'digital-sovereignty': {
      title: 'Souveraineté et propriété numérique',
      summary:
        'L’identité et l’authenticité modernes sont fragmentées entre plateformes centralisées capables de révoquer les accès.',
      technicalContext:
        'Universal Sovereign Identity (USI) ancre la paternité, le chiffrement et les actifs sur des clés auto-hébergées vérifiables.',
      docLabel: 'Explorer le protocole',
    },
  },
};

export interface SolutionPillarTranslation {
  title: string;
  description: string;
}

export const SOLUTION_PILLARS_I18N: Record<LanguageCode, Record<string, SolutionPillarTranslation>> = {
  en: {
    pqc: {
      title: 'Post-Quantum Cryptography',
      description:
        'Stateless hash-based SPHINCS+ signatures, hybrid Kyber768 + X25519 key encapsulation, and SpxHash (hybrid SHAKE256 and SHA-512/256) designed for resilience against both classical and quantum adversaries.',
    },
    usi: {
      title: 'Universal Sovereign Identity',
      description:
        'A cryptographic identity layer beyond financial transfers—binding authorship, attribution, authentication, and encrypted communication to self-custodial SPIF addresses.',
    },
    'decentralized-infra': {
      title: 'Decentralized Blockchain Infrastructure',
      description:
        'Implemented in Go with Byzantine Fault Tolerant (PBFT) consensus, Prepare-Commit quorum replication, and non-RSA class-group VDF randomness for stake-weighted leader election.',
    },
    'verifiable-ownership': {
      title: 'Verifiable Digital Ownership',
      description:
        'Bind raw digital assets—images, audio, video, contracts, and source code—to verifiable cryptographic proofs anchored on Sphinx Chain without trusting centralized custodians.',
    },
  },
  id: {
    pqc: {
      title: 'Kriptografi Pasca-Kuantum',
      description:
        'Tanda tangan SPHINCS+ berbasis hash stateless, enkapsulasi kunci hibrida Kyber768 + X25519, serta SpxHash (gabungan SHAKE256 dan SHA-512/256) untuk ketahanan terhadap serangan klasik dan kuantum.',
    },
    usi: {
      title: 'Identitas Berdaulat Universal',
      description:
        'Lapisan identitas kriptografi melampaui transaksi finansial—menghubungkan kepengarangan, atribusi, autentikasi, dan komunikasi terenkripsi ke alamat SPIF mandiri.',
    },
    'decentralized-infra': {
      title: 'Infrastruktur Blockchain Terdesentralisasi',
      description:
        'Diimplementasikan dalam Go dengan konsensus PBFT, replikasi kuorum Prepare-Commit, serta keacakan VDF class-group non-RSA untuk pemilihan pemimpin berbasis stake.',
    },
    'verifiable-ownership': {
      title: 'Kepemilikan Digital Terverifikasi',
      description:
        'Ikatkan aset digital mentah—gambar, audio, video, kontrak, dan kode sumber—ke bukti kriptografi yang terverifikasi di Sphinx Chain tanpa mempercayai kustodian terpusat.',
    },
  },
  zh: {
    pqc: {
      title: '抗量子密码学',
      description:
        '采用无状态哈希签名 SPHINCS+、混合密钥封装 Kyber768 + X25519 与 SpxHash（SHAKE256 与 SHA-512/256 混合），抵御经典与量子对手。',
    },
    usi: {
      title: '通用主权身份',
      description: '超越金融转账的密码学身份层，将署名、归属、身份认证与加密通信绑定到自托管 SPIF 地址。',
    },
    'decentralized-infra': {
      title: '去中心化区块链基础设施',
      description: '以 Go 语言实现，结合 PBFT 拜占庭容错共识、Prepare-Commit 法定人数复制及非 RSA 类群 VDF 随机性选举领导节点。',
    },
    'verifiable-ownership': {
      title: '可验证的数字所有权',
      description: '将图像、音频、视频、合同和源码等原始数字资产绑定到 Sphinx Chain 上的可验证密码学证明，无需依赖中心化托管机构。',
    },
  },
  es: {
    pqc: {
      title: 'Criptografía poscuántica',
      description:
        'Firmas SPHINCS+ basadas en hash sin estado, encapsulación híbrida Kyber768 + X25519 y SpxHash (SHAKE256 y SHA-512/256) resistentes a amenazas clásicas y cuánticas.',
    },
    usi: {
      title: 'Identidad soberana universal',
      description:
        'Una capa de identidad criptográfica que vincula autoría, atribución, autenticación y mensajería cifrada a direcciones SPIF de autocustodia.',
    },
    'decentralized-infra': {
      title: 'Infraestructura blockchain descentralizada',
      description:
        'Implementada en Go con consenso PBFT, quórum Prepare-Commit y aleatoriedad VDF de grupo de clases sin RSA.',
    },
    'verifiable-ownership': {
      title: 'Propiedad digital verificable',
      description:
        'Vincula imágenes, audio, video, contratos y código fuente a pruebas criptográficas ancladas en Sphinx Chain sin custodios centrales.',
    },
  },
  fr: {
    pqc: {
      title: 'Cryptographie post-quantique',
      description:
        'Signatures SPHINCS+ sans état, encapsulation hybride Kyber768 + X25519 et SpxHash (SHAKE256 et SHA-512/256) conçus pour résister aux attaques classiques et quantiques.',
    },
    usi: {
      title: 'Identité souveraine universelle',
      description:
        'Une couche d’identité cryptographique liant paternité, authentification et messagerie chiffrée à des adresses SPIF auto-hébergées.',
    },
    'decentralized-infra': {
      title: 'Infrastructure blockchain décentralisée',
      description:
        'Implémentée en Go avec consensus PBFT, quorum Prepare-Commit et aléa VDF de groupe de classes sans RSA.',
    },
    'verifiable-ownership': {
      title: 'Propriété numérique vérifiable',
      description:
        'Liez images, audio, vidéo, contrats et code source à des preuves cryptographiques ancrées sur Sphinx Chain.',
    },
  },
};

export interface SpifFlowTranslation {
  steps: Array<{ title: string; subtitle: string; detail: string }>;
  checkerTitle: string;
  checkerDesc: string;
  validLabel: string;
  invalidPrefix: string;
}

export const SPIF_FLOW_I18N: Record<LanguageCode, SpifFlowTranslation> = {
  en: {
    steps: [
      {
        title: 'Digital Asset',
        subtitle: 'Raw File, Message, or Transaction',
        detail:
          'Any byte payload—JPEG, PDF, video, contract, or SPX transfer—is prepared locally on the user’s device without uploading plaintext.',
      },
      {
        title: 'Cryptographic Identity',
        subtitle: 'SPIF Keypair & PubKey Hash',
        detail:
          'The user’s SPHINCS+ public key is hashed via SpxHash into a 32-byte digest formatted with the SPIF prefix and 4-character hex groups.',
      },
      {
        title: 'Signature or Proof',
        subtitle: 'SPHINCS+ / Zero-Knowledge Commitment',
        detail:
          'The private key generates a stateless hash-based signature binding the exact payload digest to the creator’s SPIF identity.',
      },
      {
        title: 'Verification',
        subtitle: 'Independent Local or On-Chain Check',
        detail:
          'Anyone can verify the signature against the SPIF address and asset digest mathematically—confirming authorship and detecting any byte alteration.',
      },
    ],
    checkerTitle: 'SPIF Address Format Checker',
    checkerDesc: 'Verify locally whether an identifier conforms to the 32-byte grouped SPIF specification.',
    validLabel: 'Valid SPIF format (32-byte SpxHash digest, 16 hex groups).',
    invalidPrefix: 'Invalid format',
  },
  id: {
    steps: [
      {
        title: 'Aset Digital',
        subtitle: 'File Mentah, Pesan, atau Transaksi',
        detail:
          'Setiap payload byte—JPEG, PDF, video, kontrak, atau transfer SPX—disiapkan secara lokal di perangkat pengguna tanpa mengunggah teks polos.',
      },
      {
        title: 'Identitas Kriptografi',
        subtitle: 'Pasangan Kunci SPIF & Hash Kunci Publik',
        detail:
          'Kunci publik SPHINCS+ pengguna di-hash melalui SpxHash menjadi digest 32-byte dengan awalan SPIF dan kelompok hex 4 karakter.',
      },
      {
        title: 'Tanda Tangan atau Bukti',
        subtitle: 'SPHINCS+ / Komitmen Zero-Knowledge',
        detail:
          'Kunci privat menghasilkan tanda tangan berbasis hash stateless yang mengikat digest payload ke identitas SPIF pembuatnya.',
      },
      {
        title: 'Verifikasi',
        subtitle: 'Pemeriksaan Lokal atau On-Chain Mandiri',
        detail:
          'Siapa pun dapat memverifikasi tanda tangan terhadap alamat SPIF dan digest aset secara matematis untuk mendeteksi perubahan sekecil apa pun.',
      },
    ],
    checkerTitle: 'Pemeriksa Format Alamat SPIF',
    checkerDesc: 'Verifikasi secara lokal apakah pengenal sesuai dengan spesifikasi SPIF 32-byte berkelompok.',
    validLabel: 'Format SPIF valid (digest SpxHash 32-byte, 16 kelompok hex).',
    invalidPrefix: 'Format tidak valid',
  },
  zh: {
    steps: [
      {
        title: '数字资产',
        subtitle: '原始文件、消息或交易',
        detail: '任何字节数据（JPEG、PDF、视频、合同或 SPX 转账）均在用户设备本地处理，无需上传明文。',
      },
      {
        title: '密码学身份',
        subtitle: 'SPIF 密钥对与公钥哈希',
        detail: '用户的 SPHINCS+ 公钥经 SpxHash 计算为 32 字节摘要，并以 SPIF 前缀与 4 字符十六进制分组表示。',
      },
      {
        title: '签名或证明',
        subtitle: 'SPHINCS+ / 零知识承诺',
        detail: '私钥生成无状态哈希签名，将精确的数据摘要绑定到创建者的 SPIF 身份。',
      },
      {
        title: '验证',
        subtitle: '独立本地或链上校验',
        detail: '任何人都可通过数学方式验证签名与 SPIF 地址和资产摘要的一致性，检测任何字节篡改。',
      },
    ],
    checkerTitle: 'SPIF 地址格式检查器',
    checkerDesc: '在本地验证标识符是否符合 32 字节分组 SPIF 规范。',
    validLabel: '有效的 SPIF 格式（32 字节 SpxHash 摘要，16 组十六进制）。',
    invalidPrefix: '格式无效',
  },
  es: {
    steps: [
      {
        title: 'Activo digital',
        subtitle: 'Archivo, mensaje o transacción',
        detail: 'Cualquier archivo o transferencia SPX se prepara localmente en el dispositivo sin subir texto sin cifrar.',
      },
      {
        title: 'Identidad criptográfica',
        subtitle: 'Par de claves SPIF y hash público',
        detail: 'La clave pública SPHINCS+ se convierte mediante SpxHash en un resumen de 32 bytes con prefijo SPIF.',
      },
      {
        title: 'Firma o prueba',
        subtitle: 'SPHINCS+ / Compromiso ZK',
        detail: 'La clave privada genera una firma hash sin estado que vincula el archivo a la identidad SPIF.',
      },
      {
        title: 'Verificación',
        subtitle: 'Comprobación local o en cadena',
        detail: 'Cualquiera puede verificar la firma matemáticamente para confirmar autoría e integridad.',
      },
    ],
    checkerTitle: 'Validador de formato SPIF',
    checkerDesc: 'Comprueba localmente si un identificador cumple con la especificación agrupada SPIF de 32 bytes.',
    validLabel: 'Formato SPIF válido (resumen SpxHash de 32 bytes, 16 grupos hex).',
    invalidPrefix: 'Formato no válido',
  },
  fr: {
    steps: [
      {
        title: 'Actif numérique',
        subtitle: 'Fichier brut, message ou transaction',
        detail: 'Tout fichier ou transfert SPX est préparé localement sur l’appareil sans téléverser le texte clair.',
      },
      {
        title: 'Identité cryptographique',
        subtitle: 'Paire de clés SPIF et hachage public',
        detail: 'La clé publique SPHINCS+ est hachée via SpxHash en un condensat de 32 octets avec préfixe SPIF.',
      },
      {
        title: 'Signature ou preuve',
        subtitle: 'SPHINCS+ / Engagement ZK',
        detail: 'La clé privée produit une signature basée sur hachage liant le contenu à l’identité SPIF.',
      },
      {
        title: 'Vérification',
        subtitle: 'Contrôle local ou sur chaîne',
        detail: 'Chacun peut vérifier mathématiquement la signature pour confirmer l’auteur et l’intégrité.',
      },
    ],
    checkerTitle: 'Vérificateur de format SPIF',
    checkerDesc: 'Vérifiez localement qu’un identifiant respecte la spécification SPIF 32 octets groupés.',
    validLabel: 'Format SPIF valide (condensat SpxHash 32 octets, 16 groupes hex).',
    invalidPrefix: 'Format invalide',
  },
};

export interface ArchitectureTranslation {
  specLabel: string;
  componentsHeading: string;
  inspectRepo: string;
  ariaLabel: string;
  layers: Record<string, { name: string; summary: string }>;
}

export const ARCHITECTURE_I18N: Record<LanguageCode, ArchitectureTranslation> = {
  en: {
    specLabel: 'Layer 0{n} Specification',
    componentsHeading: 'Documented Components',
    inspectRepo: 'Inspect in GitHub Repository',
    ariaLabel: 'Sphinx Protocol architecture layers',
    layers: {},
  },
  id: {
    specLabel: 'Spesifikasi Lapisan 0{n}',
    componentsHeading: 'Komponen Terdokumentasi',
    inspectRepo: 'Lihat di Repositori GitHub',
    ariaLabel: 'Lapisan arsitektur Protokol Sphinx',
    layers: {
      devtools: { name: 'Alat Pengembang', summary: 'SDK integrasi aplikasi, utilitas CLI, dokumentasi, dan test runner otomatis untuk mengintegrasikan SPIF dan Sphinx Chain.' },
      rpc: { name: 'Antarmuka RPC', summary: 'Antarmuka Go RPC inti yang menyediakan status node, kueri blok, pengiriman transaksi, dan pembacaan state.' },
      contracts: { name: 'Runtime Kontrak Pintar', summary: 'Lapisan eksekusi deterministik yang menggabungkan SVM OP stack Fase 0 dengan kompiler, MultiSig, STARK/SNARK, dan FHE.' },
      spif: { name: 'Identitas SPIF', summary: 'Lapisan identitas berdaulat universal yang memetakan kunci publik menjadi alamat SPIF 32-byte berkelompok.' },
      crypto: { name: 'Lapisan Kriptografi', summary: 'Primitif kriptografi pasca-kuantum yang telah diimplementasikan untuk tanda tangan, enkapsulasi kunci, dan hashing tahan tabrakan.' },
      state: { name: 'State Machine', summary: 'Replikasi state machine deterministik untuk menjamin transisi buku besar dan saldo yang identik di seluruh validator.' },
      consensus: { name: 'Mesin Konsensus', summary: 'Konsensus PBFT dengan fase Prepare dan Commit serta kuorum 2/3, dipadukan keacakan VDF class-group non-RSA.' },
      p2p: { name: 'Jaringan Peer-to-Peer', summary: 'Lapisan jaringan Go P2P dasar untuk penemuan node, propagasi blok, gossip transaksi, dan transport pesan konsensus.' },
    },
  },
  zh: {
    specLabel: '第 0{n} 层规范',
    componentsHeading: '已记录组件',
    inspectRepo: '在 GitHub 仓库中查看',
    ariaLabel: 'Sphinx 协议架构层',
    layers: {
      devtools: { name: '开发者工具', summary: '应用集成 SDK、CLI 工具、文档与自动化测试运行器，便于集成 SPIF 与 Sphinx Chain。' },
      rpc: { name: 'RPC 接口', summary: '核心 Go RPC 接口，提供节点状态、区块查询、交易提交与状态读取能力。' },
      contracts: { name: '智能合约运行时', summary: '结合阶段 0 SVM OP 栈与编译器、MultiSig、STARK/SNARK 及 FHE 扩展的确定性执行层。' },
      spif: { name: 'SPIF 身份层', summary: '将公钥映射为可人工校验的 32 字节分组 SPIF 地址的通用主权身份层。' },
      crypto: { name: '密码学层', summary: '覆盖抗量子签名、混合密钥封装与抗碰撞哈希的密码学原语实现。' },
      state: { name: '状态机', summary: '确定性状态机复制，确保所有验证者节点的账本状态与余额转换完全一致。' },
      consensus: { name: '共识引擎', summary: '采用 Prepare/Commit 两阶段 2/3 法定人数 PBFT 共识，并结合非 RSA 类群 VDF 随机性。' },
      p2p: { name: '点对点网络', summary: '基于 Go 的 P2P 网络基础层，负责节点发现、区块传播、交易广播与共识消息传输。' },
    },
  },
  es: {
    specLabel: 'Especificación de capa 0{n}',
    componentsHeading: 'Componentes documentados',
    inspectRepo: 'Ver en GitHub',
    ariaLabel: 'Capas de arquitectura de Sphinx Protocol',
    layers: {
      devtools: { name: 'Herramientas para desarrolladores', summary: 'SDK de integración, CLI, documentación y pruebas automatizadas para Sphinx Chain.' },
      rpc: { name: 'Interfaz RPC', summary: 'Interfaz Go RPC para consultar estado del nodo, bloques, transacciones y estado.' },
      contracts: { name: 'Entorno de contratos inteligentes', summary: 'Ejecución determinista con SVM OP stack, compilador, MultiSig, STARK/SNARK y FHE.' },
      spif: { name: 'Identidad SPIF', summary: 'Capa de identidad soberana que transforma claves públicas en direcciones SPIF de 32 bytes.' },
      crypto: { name: 'Capa criptográfica', summary: 'Primitivas poscuánticas implementadas para firmas, intercambio de claves y hashing.' },
      state: { name: 'Máquina de estados', summary: 'Replicación determinista para garantizar transiciones idénticas en los validadores.' },
      consensus: { name: 'Motor de consenso', summary: 'Consenso PBFT con quórum 2/3 y aleatoriedad VDF de grupo de clases sin RSA.' },
      p2p: { name: 'Red Peer-to-Peer', summary: 'Capa P2P en Go para descubrimiento de nodos, propagación de bloques y mensajería.' },
    },
  },
  fr: {
    specLabel: 'Spécification couche 0{n}',
    componentsHeading: 'Composants documentés',
    inspectRepo: 'Inspecter sur GitHub',
    ariaLabel: 'Couches d’architecture Sphinx Protocol',
    layers: {
      devtools: { name: 'Outils développeurs', summary: 'SDK d’intégration, utilitaires CLI, documentation et tests automatisés.' },
      rpc: { name: 'Interface RPC', summary: 'Interface Go RPC exposant l’état des nœuds, les blocs et les transactions.' },
      contracts: { name: 'Exécution des contrats', summary: 'Couche déterministe combinant SVM OP stack, compilateur, MultiSig et FHE.' },
      spif: { name: 'Identité SPIF', summary: 'Couche d’identité transformant les clés publiques en adresses SPIF 32 octets.' },
      crypto: { name: 'Couche cryptographique', summary: 'Primitives post-quantiques pour signatures, échange de clés et hachage.' },
      state: { name: 'Machine à états', summary: 'Réplication déterministe garantissant la cohérence des transitions de registre.' },
      consensus: { name: 'Moteur de consensus', summary: 'Consensus PBFT à quorum 2/3 couplé à un aléa VDF sans RSA.' },
      p2p: { name: 'Réseau pair-à-pair', summary: 'Couche Go P2P pour découverte des nœuds et propagation des blocs.' },
    },
  },
};

export interface EcosystemTranslation {
  category: string;
  phase: string;
  description: string;
  capabilities?: string[];
  linkLabel?: string;
}

export const ECOSYSTEM_I18N: Record<LanguageCode, Record<string, EcosystemTranslation>> = {
  en: {},
  id: {
    'usi-desktop': {
      category: 'Klien Identitas',
      phase: 'Fase 0 · Fondasi Inti',
      description: 'Fondasi klien desktop yang dikembangkan dan diuji bersama protokol inti untuk mengelola kunci Identitas Berdaulat Universal dan operasi kriptografi lokal.',
      capabilities: [
        'Pembuatan kunci SPIF lokal dan pemformatan SpxHash',
        'Integrasi RPC protokol inti',
        'Integrasi mendalam USI Fase 1 berkelanjutan',
      ],
      linkLabel: 'Lihat Rilis Perangkat Lunak',
    },
    'spif-wallet': {
      category: 'Kustodi Kunci & Aset',
      phase: 'Fase 1 · Perangkat',
      description: 'Dompet mandiri untuk penandatanganan transaksi SPHINCS+, pengelolaan saldo nSPX/SPX, dan verifikasi aset digital SPIF.',
      capabilities: [
        'Penandatanganan transaksi SPHINCS+ pasca-kuantum',
        'Validasi alamat SPIF asli dan pengelolaan vault',
        'Pelacakan rilis macOS, Windows, Linux, Android & iOS dengan verifikasi SHA-256',
      ],
      linkLabel: 'Lihat Rilis Wallet & Vault',
    },
    'smart-contracts': {
      category: 'Lapisan Eksekusi',
      phase: 'Fase 0/1 · SVM OP Stack',
      description: 'Fondasi eksekusi SVM OP stack yang dipadukan dengan kompiler, alat deployment, bukti STARK/SNARK, MultiSig, dan primitif FHE.',
      capabilities: [
        'Inti eksekusi state SVM OP stack telah dibangun',
        'Kompiler dan CLI deployment dalam pengembangan aktif',
        'Dukungan token fungible, NFT, dan kontrak terikat identitas',
      ],
      linkLabel: 'Jelajahi Arsitektur',
    },
    'developer-sdk': {
      category: 'Alat Pengembang',
      phase: 'Fase 1 · Integrasi',
      description: 'SDK integrasi aplikasi, test runner, dan binding Go RPC untuk membangun aplikasi autentikasi dan verifikasi aset pasca-kuantum.',
      capabilities: [
        'Helper verifikasi tanda tangan SPIF klien dan backend',
        'Adaptor integrasi layanan Go RPC',
        'Test runner otomatis dan dokumentasi pengembang',
      ],
      linkLabel: 'Buka Portal Pengembang',
    },
    'blockchain-explorer': {
      category: 'Visibilitas Jaringan',
      phase: 'Fase 2 · Devnet',
      description: 'Antarmuka penjelajah blok, transaksi, dan registri SPIF yang terintegrasi dengan blocks.sphinxfnd.org dan endpoint Go RPC modular.',
      capabilities: [
        'Adaptor Go RPC & API Penjelajah yang dapat dikonfigurasi',
        'Pencarian blok, hash transaksi, dan alamat SPIF',
        'Penjelajah Devnet publik & faucet direncanakan di Fase 2',
      ],
      linkLabel: 'Buka Tampilan Penjelajah',
    },
    'digital-asset-verification': {
      category: 'Kepengarangan & Provenans',
      phase: 'Fase 1/5 · Registri SPIF',
      description: 'Spesifikasi protokol dan alur kriptografi untuk mengikat aset digital mentah (gambar, dokumen, video) ke tanda tangan SPIF terverifikasi.',
      capabilities: [
        'Bukti kepengarangan berbasis hash untuk berkas media mentah',
        'Verifikasi provenans anti-perubahan',
        'Registri sidik jari universal on-chain ditargetkan di Mainnet',
      ],
      linkLabel: 'Pelajari Tentang SPIF',
    },
  },
  zh: {
    'usi-desktop': {
      category: '身份客户端',
      phase: '阶段 0 · 核心基础',
      description: '与核心协议同步开发并测试的桌面客户端基础，用于管理通用主权身份密钥与本地密码学运算。',
      capabilities: [
        '本地 SPIF 密钥生成与 SpxHash 格式化',
        '核心协议 RPC 集成',
        '持续推进阶段 1 深度 USI 集成',
      ],
      linkLabel: '查看软件发布',
    },
    'spif-wallet': {
      category: '密钥与资产托管',
      phase: '阶段 1 · 工具',
      description: '面向 SPHINCS+ 交易签名、nSPX/SPX 余额管理与 SPIF 数字资产验证的自托管钱包。',
      capabilities: [
        '抗量子 SPHINCS+ 交易签名',
        '原生 SPIF 地址校验与保险库管理',
        'macOS、Windows、Linux、Android 与 iOS 版本追踪及 SHA-256 校验',
      ],
      linkLabel: '查看 Wallet & Vault 发布',
    },
    'smart-contracts': {
      category: '执行层',
      phase: '阶段 0/1 · SVM OP 栈',
      description: '基于 SVM OP 栈的执行基础，配合开发中的编译器、部署工具、STARK/SNARK、MultiSig 与 FHE 原语。',
      capabilities: [
        '已构建 SVM OP 栈状态执行核心',
        '编译器与部署 CLI 正在积极开发中',
        '支持同质化代币、NFT 与身份绑定合约',
      ],
      linkLabel: '探索架构',
    },
    'developer-sdk': {
      category: '开发者工具',
      phase: '阶段 1 · 集成',
      description: '应用集成 SDK、测试运行器与 Go RPC 绑定，帮助开发者构建抗量子认证与资产验证应用。',
      capabilities: [
        '客户端与后端 SPIF 签名验证辅助工具',
        'Go RPC 服务集成适配器',
        '自动化测试运行器与开发者文档',
      ],
      linkLabel: '打开开发者门户',
    },
    'blockchain-explorer': {
      category: '网络可视化',
      phase: '阶段 2 · 开发网',
      description: '集成 blocks.sphinxfnd.org 与模块化 Go RPC 节点的区块、交易与 SPIF 注册表浏览器界面。',
      capabilities: [
        '可配置的 Go RPC 与浏览器 API 适配器',
        '支持区块、交易哈希与 SPIF 地址检索',
        '公共开发网浏览器与水龙头计划于阶段 2 上线',
      ],
      linkLabel: '打开浏览器视图',
    },
    'digital-asset-verification': {
      category: '署名与溯源',
      phase: '阶段 1/5 · SPIF 注册表',
      description: '将图片、文档、视频等原始数字资产绑定到可验证 SPIF 签名的协议规范与密码学流程。',
      capabilities: [
        '面向原始媒体文件的基于哈希的署名证明',
        '防篡改溯源校验机制',
        '目标在主网上线的链上通用指纹注册表',
      ],
      linkLabel: '了解 SPIF',
    },
  },
  es: {
    'usi-desktop': {
      category: 'Cliente de identidad',
      phase: 'Fase 0 · Base central',
      description: 'Cliente de escritorio desarrollado junto al protocolo central para gestionar claves USI y operaciones locales.',
      capabilities: [
        'Generación local de claves SPIF y formato SpxHash',
        'Integración RPC con el protocolo central',
        'Integración profunda de USI Fase 1 en curso',
      ],
      linkLabel: 'Ver lanzamientos',
    },
    'spif-wallet': {
      category: 'Custodia de claves',
      phase: 'Fase 1 · Herramientas',
      description: 'Cartera de autocustodia para firmas SPHINCS+, gestión de nSPX/SPX y verificación de activos SPIF.',
      capabilities: [
        'Firma poscuántica de transacciones SPHINCS+',
        'Validación nativa de direcciones SPIF y bóveda',
        'Seguimiento para macOS, Windows, Linux, Android e iOS con SHA-256',
      ],
      linkLabel: 'Ver lanzamientos de Wallet y Vault',
    },
    'smart-contracts': {
      category: 'Capa de ejecución',
      phase: 'Fase 0/1 · SVM OP Stack',
      description: 'Ejecución SVM OP stack combinada con compilador, herramientas de despliegue, STARK/SNARK, MultiSig y FHE.',
      capabilities: [
        'Núcleo de ejecución de estado SVM OP stack construido',
        'Compilador y CLI de despliegue en desarrollo activo',
        'Soporte para tokens fungibles, NFTs y contratos ligados a identidad',
      ],
      linkLabel: 'Explorar arquitectura',
    },
    'developer-sdk': {
      category: 'Herramientas dev',
      phase: 'Fase 1 · Integración',
      description: 'SDK de integración, runner de pruebas y bindings Go RPC para apps poscuánticas.',
      capabilities: [
        'Asistentes de verificación de firma SPIF en cliente y backend',
        'Adaptadores de integración Go RPC',
        'Ejecutor de pruebas automatizado y documentación',
      ],
      linkLabel: 'Abrir portal dev',
    },
    'blockchain-explorer': {
      category: 'Visibilidad de red',
      phase: 'Fase 2 · Devnet',
      description: 'Explorador de bloques, transacciones y registro SPIF integrado con blocks.sphinxfnd.org y Go RPC.',
      capabilities: [
        'Adaptador configurable Go RPC y API del explorador',
        'Búsqueda de bloques, hashes y direcciones SPIF',
        'Explorador Devnet público y faucet planificados en Fase 2',
      ],
      linkLabel: 'Abrir explorador',
    },
    'digital-asset-verification': {
      category: 'Autoría y origen',
      phase: 'Fase 1/5 · Registro SPIF',
      description: 'Especificación para vincular archivos digitales originales a firmas SPIF verificables.',
      capabilities: [
        'Pruebas de autoría basadas en hash para archivos multimedia',
        'Verificación de procedencia a prueba de alteraciones',
        'Registro universal de huellas en cadena previsto en Mainnet',
      ],
      linkLabel: 'Aprender sobre SPIF',
    },
  },
  fr: {
    'usi-desktop': {
      category: 'Client d’identité',
      phase: 'Phase 0 · Socle cœur',
      description: 'Client bureau développé avec le protocole central pour gérer les clés USI et opérations locales.',
      capabilities: [
        'Génération locale de clés SPIF et formatage SpxHash',
        'Intégration RPC avec le protocole cœur',
        'Intégration approfondie USI Phase 1 en cours',
      ],
      linkLabel: 'Voir les versions logicielles',
    },
    'spif-wallet': {
      category: 'Garde des clés',
      phase: 'Phase 1 · Outillage',
      description: 'Portefeuille auto-hébergé pour signatures SPHINCS+, gestion nSPX/SPX et vérification SPIF.',
      capabilities: [
        'Signature de transactions post-quantiques SPHINCS+',
        'Validation native SPIF et gestion du coffre',
        'Suivi macOS, Windows, Linux, Android & iOS avec vérification SHA-256',
      ],
      linkLabel: 'Voir les versions Wallet & Vault',
    },
    'smart-contracts': {
      category: 'Couche d’exécution',
      phase: 'Phase 0/1 · SVM OP Stack',
      description: 'Base SVM OP stack associée au compilateur, STARK/SNARK, MultiSig et primitives FHE.',
      capabilities: [
        'Cœur d’exécution d’état SVM OP stack construit',
        'Compilateur et CLI de déploiement en développement actif',
        'Support jetons fongibles, NFT et contrats liés à l’identité',
      ],
      linkLabel: 'Explorer l’architecture',
    },
    'developer-sdk': {
      category: 'Outils développeurs',
      phase: 'Phase 1 · Intégration',
      description: 'SDK d’intégration, lanceur de tests et liaisons Go RPC pour applications post-quantiques.',
      capabilities: [
        'Outils de vérification de signature SPIF client et serveur',
        'Adaptateurs d’intégration de service Go RPC',
        'Exécuteur de tests automatisé et documentation',
      ],
      linkLabel: 'Portail développeurs',
    },
    'blockchain-explorer': {
      category: 'Visibilité réseau',
      phase: 'Phase 2 · Devnet',
      description: 'Explorateur de blocs, transactions et registre SPIF relié à blocks.sphinxfnd.org et Go RPC.',
      capabilities: [
        'Adaptateur configurable Go RPC et API d’explorateur',
        'Recherche de blocs, hashes et adresses SPIF',
        'Explorateur Devnet public et faucet prévus en Phase 2',
      ],
      linkLabel: 'Ouvrir l’explorateur',
    },
    'digital-asset-verification': {
      category: 'Authenticité',
      phase: 'Phase 1/5 · Registre SPIF',
      description: 'Spécification pour lier fichiers bruts (images, documents, vidéos) à des signatures SPIF.',
      capabilities: [
        'Preuves de paternité par hash pour médias bruts',
        'Vérification d’origine infalsifiable',
        'Registre universel d’empreintes on-chain prévu au Mainnet',
      ],
      linkLabel: 'Découvrir SPIF',
    },
  },
};

export interface RoadmapTranslation {
  phase: string;
  title: string;
  description: string;
  deliverables?: string[];
  releaseNotes?: string;
  docLinkLabel: string;
}

export const ROADMAP_I18N: Record<LanguageCode, Record<string, RoadmapTranslation>> = {
  en: {},
  id: {
    'phase-0': {
      phase: 'Fase 0',
      title: 'Fondasi Protokol',
      description: 'Fungsi inti blockchain yang dikembangkan dan diuji dalam Go, membangun jaringan, konsensus, primitif kriptografi, eksekusi, dan klien identitas desktop.',
      deliverables: [
        'Jaringan Peer-to-Peer (P2P)',
        'Antarmuka Go RPC',
        'Lapisan Kunci Kriptografi & SpxHash',
        'Mesin Konsensus PBFT & Keacakan VDF',
        'SVM OP Stack & Replikasi State Machine',
        'Fondasi USI Desktop',
      ],
      releaseNotes: 'Modul inti dapat diverifikasi di repositori sumber terbuka MIT.',
      docLinkLabel: 'Lihat Arsitektur Protokol',
    },
    'phase-1': {
      phase: 'Fase 1',
      title: 'Dompet & Perangkat Pengembang',
      description: 'Membangun infrastruktur pengguna dan pengembang: Dompet SPIF, integrasi USI lebih dalam, kompiler kontrak pintar, SDK, dan modul kriptografi lanjutan.',
      deliverables: [
        'Pengembangan SPIF Wallet',
        'Integrasi Protokol USI',
        'Kompiler & Alat Deployment Kontrak Pintar',
        'SDK Integrasi Aplikasi & Test Runner',
        'Modul Bukti STARK / SNARK, MultiSig & FHE',
        'Rencana Alokasi Modal Tahap 1 (Angel & Private Rounds)',
      ],
      releaseNotes: 'Fase pengembangan aktif; belum ada penjualan token mainnet yang live.',
      docLinkLabel: 'Buka Portal Pengembang',
    },
    'phase-2': {
      phase: 'Fase 2',
      title: 'Peluncuran Devnet',
      description: 'Jaringan pengembang publik dengan penjelajah blok interaktif, faucet koin uji, panduan instalasi node, dan akses RPC terbuka.',
      deliverables: [
        'Deployment Devnet Publik',
        'Penjelajah Blok & Faucet Devnet',
        'Dokumentasi Penyiapan Full Node',
        'Endpoint RPC Pengembang Publik',
      ],
      docLinkLabel: 'Cek Status Jaringan',
    },
    'phase-3': {
      phase: 'Fase 3',
      title: 'Perencanaan ICO Publik & TGE',
      description: 'Rencana acara pembuatan token komunitas dan kerangka alokasi publik setelah target keamanan dan protokol terpenuhi.',
      deliverables: [
        'Rencana Alokasi Publik (To be announced)',
        'Registri Partisipasi Pra-Mainnet',
        'Verifikasi Alokasi Transparan',
      ],
      releaseNotes: 'Tonggak terencana — ICO saat ini tidak aktif.',
      docLinkLabel: 'Tinjau Tokenomik SPX',
    },
    'phase-4': {
      phase: 'Fase 4',
      title: 'Testnet & Penguatan Keamanan',
      description: 'Testnet publik berinsentif untuk validator eksternal, uji beban jaringan, audit keamanan independen, dan penguatan kriptografi pasca-kuantum.',
      deliverables: [
        'Testnet Validator Berinsentif',
        'Audit Keamanan Independen',
        'Uji Stres Adversarial & Toleransi Kesalahan',
        'Penguatan Akhir Kriptografi PQ',
      ],
      docLinkLabel: 'Baca Kebijakan Keamanan',
    },
    'phase-5': {
      phase: 'Fase 5',
      title: 'Mainnet Genesis',
      description: 'Peluncuran Sphinx Chain dengan registri SPIF dan staking validator. Rincian suplai dan alokasi akan diumumkan.',
      deliverables: [
        'Blok Genesis Mainnet (1,24 Miliar SPX)',
        'Registri Identitas SPIF On-Chain',
        'Staking Validator Berbobot Stake',
        'Penegakan Vesting 4 Tahun dengan Cliff 12 Bulan',
      ],
      docLinkLabel: 'Periksa Suplai Genesis',
    },
    'phase-6': {
      phase: 'Fase 6',
      title: 'Ekspansi & Distribusi Ekosistem',
      description: 'Distribusi pasca-mainnet alokasi genesis SPX ke partisipan terverifikasi beserta insentif penambangan jangka panjang dan hibah ekosistem terbuka.',
      deliverables: [
        'Distribusi Dompet On-Chain Pasca-Mainnet (750J SPX dalam 3 batch)',
        'Jadwal Emisi Pasca-Genesis 10+ Tahun (3,76M SPX)',
        'Hibah Ekosistem & Riset Sphinx Foundation',
      ],
      docLinkLabel: 'Jelajahi Foundation',
    },
  },
  zh: {
    'phase-0': {
      phase: '阶段 0',
      title: '协议基础',
      description: '用 Go 开发并测试的核心区块链功能，涵盖网络、共识、密码学原语、执行层与桌面身份客户端。',
      deliverables: [
        '点对点 (P2P) 网络',
        'Go RPC 接口',
        '密码学密钥与 SpxHash 层',
        'PBFT 共识引擎与 VDF 随机性',
        'SVM OP 栈与状态机复制',
        'USI Desktop 基础客户端',
      ],
      releaseNotes: '核心模块可在开源 MIT 仓库中核验。',
      docLinkLabel: '查看协议架构',
    },
    'phase-1': {
      phase: '阶段 1',
      title: '钱包与开发工具',
      description: '构建用户与开发者基础设施：SPIF 钱包、深度 USI 集成、智能合约编译器、SDK 与高级密码学模块。',
      deliverables: [
        'SPIF Wallet 开发',
        'USI 协议深度集成',
        '智能合约编译器与部署工具',
        '应用集成 SDK 与测试运行器',
        'STARK / SNARK 证明、MultiSig 与 FHE 模块',
        '规划中的阶段 1 资本分配（天使轮与私募轮）',
      ],
      releaseNotes: '活跃开发阶段；目前无主网代币销售上线。',
      docLinkLabel: '打开开发者门户',
    },
    'phase-2': {
      phase: '阶段 2',
      title: '开发网上线',
      description: '提供交互式区块浏览器、测试币水龙头、节点安装指南及开放 RPC API 的公共开发网络。',
      deliverables: [
        '公共开发网部署',
        '开发网区块浏览器与水龙头',
        '全节点搭建文档',
        '公共开发者 RPC 端点',
      ],
      docLinkLabel: '检查网络状态',
    },
    'phase-3': {
      phase: '阶段 3',
      title: '公开 ICO 与代币生成规划',
      description: '在满足协议里程碑与安全标准后规划社区代币生成事件与公开分配框架。',
      deliverables: [
        '规划中的公开分配（To be announced）',
        '主网前参与登记簿',
        '透明分配校验机制',
      ],
      releaseNotes: '规划中里程碑 — ICO 当前未开启。',
      docLinkLabel: '查看 SPX 代币经济',
    },
    'phase-4': {
      phase: '阶段 4',
      title: '测试网与安全加固',
      description: '面向外部验证者的激励测试网、压力测试、第三方安全审计与抗量子加固。',
      deliverables: [
        '激励验证者测试网',
        '独立第三方安全审计',
        '对抗性压力与容错测试',
        '最终后量子密码学加固',
      ],
      docLinkLabel: '阅读安全政策',
    },
    'phase-5': {
      phase: '阶段 5',
      title: '主网创世',
      description: 'Sphinx Chain 创世启动，启用完整 SPIF 身份注册表和 SPX 质押。供应与分配详情将另行公布。',
      deliverables: [
        '主网创世区块 (To be announced)',
        '链上 SPIF 身份注册表',
        '质押权重验证者质押',
        '4 年归属期与 12 个月悬崖期强制执行',
      ],
      docLinkLabel: '查看创世供应',
    },
    'phase-6': {
      phase: '阶段 6',
      title: '生态扩展与分发',
      description: '在主网上线后向经核实参与者分发创世 SPX 额度，并启动长期挖矿激励与开源生态资助。',
      deliverables: [
        '主网后链上钱包分发（三批次共 7.5 亿 SPX）',
        '10+ 年创世后排放计划 (To be announced)',
        'Sphinx 基金会生态与研究资助',
      ],
      docLinkLabel: '探索基金会',
    },
  },
  es: {
    'phase-0': {
      phase: 'Fase 0',
      title: 'Base del protocolo',
      description: 'Funcionalidad central en Go que establece red, consenso, criptografía, ejecución y cliente de escritorio.',
      deliverables: [
        'Red Peer-to-Peer (P2P)',
        'Interfaz Go RPC',
        'Capa criptográfica de claves y SpxHash',
        'Motor de consenso PBFT y aleatoriedad VDF',
        'SVM OP Stack y replicación de máquina de estados',
        'Base de USI Desktop',
      ],
      releaseNotes: 'Módulos centrales verificables en el repositorio abierto MIT.',
      docLinkLabel: 'Ver arquitectura',
    },
    'phase-1': {
      phase: 'Fase 1',
      title: 'Cartera y herramientas dev',
      description: 'Infraestructura de usuario y desarrollo: Cartera SPIF, integración USI, compilador, SDK y módulos avanzados.',
      deliverables: [
        'Desarrollo de SPIF Wallet',
        'Integración del protocolo USI',
        'Compilador y herramientas de despliegue',
        'SDK de integración y ejecutor de pruebas',
        'Pruebas STARK / SNARK, MultiSig y módulos FHE',
        'Asignación de capital Etapa 1 prevista (Ángel y Privada)',
      ],
      releaseNotes: 'Fase de desarrollo activa; no hay venta pública de mainnet en vivo.',
      docLinkLabel: 'Abrir portal dev',
    },
    'phase-2': {
      phase: 'Fase 2',
      title: 'Lanzamiento de Devnet',
      description: 'Red pública de desarrollo con explorador, faucet, guías de nodo y acceso RPC abierto.',
      deliverables: [
        'Despliegue público de Devnet',
        'Explorador de bloques y faucet Devnet',
        'Documentación de nodo completo',
        'Endpoints RPC públicos para desarrolladores',
      ],
      docLinkLabel: 'Estado de la red',
    },
    'phase-3': {
      phase: 'Fase 3',
      title: 'Planificación ICO pública y TGE',
      description: 'Marco planificado de distribución comunitaria una vez cumplidos los hitos de seguridad.',
      deliverables: [
        'Asignación pública planificada (To be announced)',
        'Registro de participación pre-mainnet',
        'Verificación transparente de asignaciones',
      ],
      releaseNotes: 'Hito planificado — la ICO no está activa actualmente.',
      docLinkLabel: 'Revisar tokenomics SPX',
    },
    'phase-4': {
      phase: 'Fase 4',
      title: 'Testnet y refuerzo de seguridad',
      description: 'Testnet incentivada, pruebas de estrés, auditorías independientes y refuerzo poscuántico.',
      deliverables: [
        'Testnet incentivada de validadores',
        'Auditorías de seguridad independientes',
        'Pruebas de estrés adversarial y tolerancia a fallos',
        'Refuerzo criptográfico poscuántico final',
      ],
      docLinkLabel: 'Leer política de seguridad',
    },
    'phase-5': {
      phase: 'Fase 5',
      title: 'Génesis de Mainnet',
      description: 'Lanzamiento de Sphinx Chain con registro SPIF y staking. Los detalles de suministro y asignación se anunciarán.',
      deliverables: [
        'Bloque Génesis de Mainnet (To be announced)',
        'Registro SPIF en cadena',
        'Staking de validadores ponderado',
        'Vesting de 4 años con cliff de 12 meses',
      ],
      docLinkLabel: 'Ver suministro génesis',
    },
    'phase-6': {
      phase: 'Fase 6',
      title: 'Expansión y distribución del ecosistema',
      description: 'Distribución post-mainnet de SPX génesis a participantes verificados junto con incentivos de minería y subvenciones.',
      deliverables: [
        'Distribución en cadena post-mainnet (To be announced en 3 lotes)',
        'Calendario de emisión post-génesis por anunciar (To be announced)',
        'Subvenciones de ecosistema e investigación de la Fundación',
      ],
      docLinkLabel: 'Explorar Fundación',
    },
  },
  fr: {
    'phase-0': {
      phase: 'Phase 0',
      title: 'Fondations du protocole',
      description: 'Cœur blockchain en Go établissant réseau, consensus, cryptographie, exécution et client bureau.',
      deliverables: [
        'Réseau Pair-à-Pair (P2P)',
        'Interface Go RPC',
        'Couche clés cryptographiques & SpxHash',
        'Moteur PBFT & aléa VDF',
        'SVM OP Stack & réplication de machine à états',
        'Fondation USI Desktop',
      ],
      releaseNotes: 'Modules cœur vérifiables dans le dépôt open-source MIT.',
      docLinkLabel: 'Voir l’architecture',
    },
    'phase-1': {
      phase: 'Phase 1',
      title: 'Portefeuille et outils dev',
      description: 'Infrastructure utilisateur et développeur : portefeuille SPIF, USI, compilateur et SDK.',
      deliverables: [
        'Développement de SPIF Wallet',
        'Intégration du protocole USI',
        'Compilateur et outils de déploiement',
        'SDK d’intégration et lanceur de tests',
        'Preuves STARK / SNARK, MultiSig & modules FHE',
        'Allocation de capital Phase 1 prévue (Angel & Privée)',
      ],
      releaseNotes: 'Phase active de développement ; aucune vente mainnet en cours.',
      docLinkLabel: 'Portail développeurs',
    },
    'phase-2': {
      phase: 'Phase 2',
      title: 'Lancement du Devnet',
      description: 'Réseau public de développement avec explorateur, robinet de test, guides et RPC ouvert.',
      deliverables: [
        'Déploiement public du Devnet',
        'Explorateur et robinet Devnet',
        'Documentation de nœud complet',
        'Points d’accès RPC publics',
      ],
      docLinkLabel: 'État du réseau',
    },
    'phase-3': {
      phase: 'Phase 3',
      title: 'Planification ICO publique et TGE',
      description: 'Cadre de distribution communautaire prévu après validation des jalons de sécurité.',
      deliverables: [
        'Allocation publique prévue (To be announced)',
        'Registre de participation pré-mainnet',
        'Vérification transparente des allocations',
      ],
      releaseNotes: 'Jalon planifié — aucune ICO active actuellement.',
      docLinkLabel: 'Tokenomics SPX',
    },
    'phase-4': {
      phase: 'Phase 4',
      title: 'Testnet et durcissement',
      description: 'Testnet incité, tests de charge, audits indépendants et durcissement post-quantique.',
      deliverables: [
        'Testnet incité de validateurs',
        'Audits de sécurité indépendants',
        'Tests de charge adversariaux & tolérance aux fautes',
        'Durcissement cryptographique post-quantique final',
      ],
      docLinkLabel: 'Politique de sécurité',
    },
    'phase-5': {
      phase: 'Phase 5',
      title: 'Genèse Mainnet',
      description: 'Lancement de Sphinx Chain avec registre SPIF complet, staking et offre à annoncer.',
      deliverables: [
        'Bloc Genèse Mainnet (To be announced)',
        'Registre d’identité SPIF on-chain',
        'Staking validateurs pondéré',
        'Application vesting 4 ans / falaise 12 mois',
      ],
      docLinkLabel: 'Inspecter l’offre genèse',
    },
    'phase-6': {
      phase: 'Phase 6',
      title: 'Expansion & distribution de l’écosystème',
      description: 'Distribution post-mainnet des SPX genèse aux participants vérifiés avec incitations minières et subventions ouvertes.',
      deliverables: [
        'Distribution on-chain post-mainnet (To be announced en 3 lots)',
        'Calendrier d’émission post-genèse à annoncer (3,76 Md SPX)',
        'Subventions écosystème & recherche Fondation Sphinx',
      ],
      docLinkLabel: 'Explorer la Fondation',
    },
  },
};

export interface ResourceTranslation {
  title: string;
  description: string;
  linkText: string;
}

export const RESOURCE_GROUP_I18N: Record<LanguageCode, Record<ResourceGroup, string>> = {
  en: { Research: 'Research', Developers: 'Developers', Network: 'Network', Community: 'Community' },
  id: { Research: 'Riset', Developers: 'Pengembang', Network: 'Jaringan', Community: 'Komunitas' },
  zh: { Research: '研究', Developers: '开发者', Network: '网络', Community: '社区' },
  es: { Research: 'Investigación', Developers: 'Desarrolladores', Network: 'Red', Community: 'Comunidad' },
  fr: { Research: 'Recherche', Developers: 'Développeurs', Network: 'Réseau', Community: 'Communauté' },
};

export const RESOURCES_I18N: Record<LanguageCode, Record<string, ResourceTranslation>> = {
  en: {},
  id: {
    whitepaper: { title: 'Whitepaper', description: 'Spesifikasi teknis dasar mengenai Sphinx Protocol, integrasi SPHINCS+, konsensus PBFT + VDF, dan USI.', linkText: 'Baca Whitepaper' },
    'protocol-docs': { title: 'Dokumentasi Protokol', description: 'Ringkasan arsitektur lapisan Sphinx Chain, anatomi alamat SPIF, dan prinsip desain pasca-kuantum.', linkText: 'Buka Ringkasan Protokol' },
    'wallet-vault-releases': { title: 'Rilis Wallet & Vault', description: 'Registri rilis untuk SPIF Wallet, Sphinx Vault, dan USI Desktop di macOS, Windows, Linux, Android, dan iOS beserta rencana verifikasi SHA-256.', linkText: 'Lihat Rilis Perangkat Lunak' },
    'technical-blog': { title: 'Blog & Kajian Teknis', description: 'Artikel rekayasa mendalam tentang alasan Sphinx memilih SPHINCS+, SpxHash hibrida, konsensus PBFT + VDF, dan rencana ICO SPX.', linkText: 'Baca Kajian' },
    'developer-docs': { title: 'Dokumentasi Pengembang', description: 'Portal pengembang yang mencakup arsitektur SDK, validasi format SPIF, dan integrasi runtime kontrak pintar.', linkText: 'Buka Portal Pengembang' },
    sips: { title: 'SIPS / Proposal Protokol', description: 'Isu spesifikasi terbuka dan proposal peningkatan yang dikelola bersama insinyur inti dan kontributor.', linkText: 'Lihat Isu Protokol' },
    'node-guide': { title: 'Panduan Instalasi Node', description: 'Instruksi dan persyaratan konfigurasi untuk menjalankan node Go Sphinx lokal dan adaptor RPC.', linkText: 'Lihat Info Jaringan & Node' },
    'rpc-docs': { title: 'Dokumentasi RPC', description: 'Antarmuka referensi untuk endpoint Go JSON-RPC Sphinx, kueri blok, dan integrasi Explorer.', linkText: 'Periksa RPC & Explorer' },
    'security-policy': { title: 'Kebijakan Keamanan', description: 'Panduan pengungkapan kerentanan secara bertanggung jawab, asumsi kriptografi, dan kontak keamanan.', linkText: 'Baca Kebijakan Keamanan' },
  },
  zh: {
    whitepaper: { title: '白皮书', description: '详细介绍 Sphinx 协议、SPHINCS+ 集成、PBFT + VDF 共识与通用主权身份的技术规范。', linkText: '阅读白皮书' },
    'protocol-docs': { title: '协议文档', description: 'Sphinx Chain 各层架构、SPIF 地址结构与抗量子设计原则概览。', linkText: '打开协议概览' },
    'wallet-vault-releases': { title: '钱包与保险库版本', description: '面向 macOS、Windows、Linux、Android 与 iOS 的 SPIF Wallet、Sphinx Vault 与 USI Desktop 发布目录及计划的 SHA-256 校验。', linkText: '查看软件发布' },
    'technical-blog': { title: '技术博客与简报', description: '深入解析 Sphinx 选择 SPHINCS+、混合 SpxHash、PBFT + VDF 共识与 SPX ICO 计划的技术文章。', linkText: '阅读简报' },
    'developer-docs': { title: '开发者文档', description: '涵盖 SDK 架构、SPIF 格式验证与智能合约运行时集成的开发者门户。', linkText: '打开开发者门户' },
    sips: { title: 'SIPS / 协议提案', description: '由核心工程师与贡献者共同维护的开放规范与改进提案。', linkText: '查看协议议题' },
    'node-guide': { title: '节点安装指南', description: '运行本地 Sphinx Go 节点并连接 RPC 适配器的配置说明。', linkText: '查看网络与节点信息' },
    'rpc-docs': { title: 'RPC 文档', description: 'Sphinx Go JSON-RPC 接口、区块查询与浏览器集成参考。', linkText: '检查 RPC 与浏览器' },
    'security-policy': { title: '安全政策', description: '负责任的漏洞披露指南、密码学假设与安全联系渠道。', linkText: '阅读安全政策' },
  },
  es: {
    whitepaper: { title: 'Whitepaper', description: 'Especificación técnica sobre Sphinx Protocol, SPHINCS+, PBFT + VDF y USI.', linkText: 'Leer whitepaper' },
    'protocol-docs': { title: 'Documentación del protocolo', description: 'Resumen de capas de Sphinx Chain, formato SPIF y principios poscuánticos.', linkText: 'Abrir resumen' },
    'wallet-vault-releases': { title: 'Versiones de Wallet y Vault', description: 'Registro para SPIF Wallet, Sphinx Vault y USI Desktop en macOS, Windows, Linux, Android e iOS con verificación SHA-256 planificada.', linkText: 'Ver lanzamientos' },
    'technical-blog': { title: 'Blog técnico e informes', description: 'Artículos detallados sobre por qué Sphinx eligió SPHINCS+, SpxHash híbrido, consenso PBFT + VDF y el plan ICO SPX.', linkText: 'Leer informes' },
    'developer-docs': { title: 'Documentación para desarrolladores', description: 'Portal con SDK, validación SPIF e integración de contratos inteligentes.', linkText: 'Abrir portal dev' },
    sips: { title: 'SIPS / Propuestas', description: 'Especificaciones abiertas y propuestas colaborativas del protocolo.', linkText: 'Ver propuestas' },
    'node-guide': { title: 'Guía de nodo', description: 'Instrucciones para ejecutar un nodo local Sphinx en Go y adaptadores RPC.', linkText: 'Ver red y nodos' },
    'rpc-docs': { title: 'Documentación RPC', description: 'Referencia de endpoints JSON-RPC, consultas de bloques y explorador.', linkText: 'Inspeccionar RPC' },
    'security-policy': { title: 'Política de seguridad', description: 'Guía de divulgación responsable, supuestos criptográficos y contacto.', linkText: 'Leer política' },
  },
  fr: {
    whitepaper: { title: 'Livre blanc', description: 'Spécification technique de Sphinx Protocol, SPHINCS+, PBFT + VDF et USI.', linkText: 'Lire le livre blanc' },
    'protocol-docs': { title: 'Documentation du protocole', description: 'Aperçu des couches Sphinx Chain, du format SPIF et des principes post-quantiques.', linkText: 'Ouvrir l’aperçu' },
    'wallet-vault-releases': { title: 'Versions Wallet & Vault', description: 'Registre des versions SPIF Wallet, Sphinx Vault et USI Desktop pour macOS, Windows, Linux, Android et iOS avec vérification SHA-256.', linkText: 'Voir les versions' },
    'technical-blog': { title: 'Blog technique & analyses', description: 'Articles approfondis sur le choix de SPHINCS+, SpxHash hybride, PBFT + VDF et le plan ICO SPX.', linkText: 'Lire les analyses' },
    'developer-docs': { title: 'Documentation développeurs', description: 'Portail couvrant le SDK, la validation SPIF et les contrats intelligents.', linkText: 'Portail développeurs' },
    sips: { title: 'SIPS / Propositions', description: 'Spécifications ouvertes et propositions d’amélioration du protocole.', linkText: 'Voir les issues' },
    'node-guide': { title: 'Guide d’installation de nœud', description: 'Instructions pour exécuter un nœud Sphinx Go local et ses adaptateurs RPC.', linkText: 'Infos réseau' },
    'rpc-docs': { title: 'Documentation RPC', description: 'Référence JSON-RPC, requêtes de blocs et intégration de l’explorateur.', linkText: 'Inspecter RPC' },
    'security-policy': { title: 'Politique de sécurité', description: 'Divulgation responsable des vulnérabilités et contact sécurité.', linkText: 'Lire la politique' },
  },
};

export const BLOG_CATEGORIES_I18N: Record<LanguageCode, Record<'All' | BlogCategory, string>> = {
  en: {
    All: 'All',
    'Protocol Updates': 'Protocol Updates',
    Engineering: 'Engineering',
    Research: 'Research',
    Cryptography: 'Cryptography',
    Ecosystem: 'Ecosystem',
    'Foundation Announcements': 'Foundation Announcements',
  },
  id: {
    All: 'Semua',
    'Protocol Updates': 'Pembaruan Protokol',
    Engineering: 'Rekayasa',
    Research: 'Riset',
    Cryptography: 'Kriptografi',
    Ecosystem: 'Ekosistem',
    'Foundation Announcements': 'Pengumuman Yayasan',
  },
  zh: {
    All: '全部',
    'Protocol Updates': '协议更新',
    Engineering: '工程',
    Research: '研究',
    Cryptography: '密码学',
    Ecosystem: '生态',
    'Foundation Announcements': '基金会公告',
  },
  es: {
    All: 'Todo',
    'Protocol Updates': 'Actualizaciones del protocolo',
    Engineering: 'Ingeniería',
    Research: 'Investigación',
    Cryptography: 'Criptografía',
    Ecosystem: 'Ecosistema',
    'Foundation Announcements': 'Anuncios de la fundación',
  },
  fr: {
    All: 'Tout',
    'Protocol Updates': 'Mises à jour du protocole',
    Engineering: 'Ingénierie',
    Research: 'Recherche',
    Cryptography: 'Cryptographie',
    Ecosystem: 'Écosystème',
    'Foundation Announcements': 'Annonces de la fondation',
  },
};

export interface BlogArticleTranslation {
  title: string;
  summary: string;
  publishedLabel: string;
  readingTime: string;
}

export const BLOG_ORIGINAL_NOTICE: Record<LanguageCode, string> = {
  en: '',
  id: 'Catatan: Judul dan ringkasan telah diterjemahkan. Teks lengkap spesifikasi teknis di bawah ini ditampilkan dalam bahasa Inggris asli sesuai repositori sumber.',
  zh: '提示：标题与摘要已翻译。下方完整技术规范正文保留仓库英文原文以确保准确性。',
  es: 'Nota: El título y el resumen están traducidos. El texto técnico completo a continuación se muestra en su inglés original del repositorio.',
  fr: 'Note : Le titre et le résumé sont traduits. Le texte technique complet ci-dessous est affiché dans sa version anglaise d’origine du dépôt.',
};

export const BLOG_ARTICLES_I18N: Record<LanguageCode, Record<string, BlogArticleTranslation>> = {
  en: {},
  id: {
    'post-quantum-signature-architecture-sphincs-and-spxhash': {
      title: 'Mengapa Sphinx Protocol Memilih SPHINCS+ dan SpxHash Hibrida',
      summary: 'Alasan rekayasa di balik pemilihan tanda tangan SPHINCS+ berbasis hash stateless dan digest SpxHash dibanding ECDSA, skema stateful, atau skema lattice tunggal.',
      publishedLabel: 'Ringkasan Teknis',
      readingTime: '10 mnt baca',
    },
    'spx-ico-plan-genesis-supply-and-vesting-architecture': {
      title: 'Rencana ICO SPX: Pasokan Genesis, Struktur Batch & Kontrol Vesting',
      summary: 'Tinjauan transparan atas rencana pasokan koin SPX, desain pendanaan prapemasaran tiga batch, jadwal vesting, dan pengamanan mengapa penjualan masih dijeda.',
      publishedLabel: 'Ringkasan Perencanaan',
      readingTime: '9 mnt baca',
    },
    'spif-universal-sovereign-identity-address-specification': {
      title: 'Memahami SPIF: Format Identitas Berdaulat Universal',
      summary: 'Cara format alamat SPIF menyandikan digest SpxHash 32-byte ke dalam grup hex 4 karakter untuk mengikat koin, kepengarangan, dokumen, dan autentikasi.',
      publishedLabel: 'Catatan Spesifikasi',
      readingTime: '7 mnt baca',
    },
    'pbft-finality-and-non-rsa-vdf-leader-randomness': {
      title: 'Desain Konsensus: Finalitas PBFT dengan VDF Class-Group Non-RSA',
      summary: 'Cara Sphinx Chain memadukan konsensus PBFT deterministik di Go dengan VDF class-group non-RSA untuk mencegah fork dan upacara trusted setup.',
      publishedLabel: 'Catatan Arsitektur',
      readingTime: '8 mnt baca',
    },
    'hybrid-kyber768-x25519-key-encapsulation-for-messaging': {
      title: 'Enkapsulasi Kunci Hibrida: Kyber768 + X25519 di Sphinx',
      summary: 'Menggabungkan KEM lattice Kyber768 dengan X25519 agar komunikasi terenkripsi terlindung dari serangan simpan-sekarang-dekripsi-nanti.',
      publishedLabel: 'Catatan Arsitektur',
      readingTime: '7 mnt baca',
    },
    'wallet-and-vault-desktop-security-architecture': {
      title: 'Cetak Biru Kustodi Desktop: SPIF Wallet, Sphinx Vault & USI Desktop',
      summary: 'Pemisahan alur transaksi harian (SPIF Wallet), penyimpanan dingin offline (Sphinx Vault), dan perangkat identitas (USI Desktop) untuk Windows, macOS, dan Linux.',
      publishedLabel: 'Catatan Kesiapan Rilis',
      readingTime: '6 mnt baca',
    },
  },
  zh: {
    'post-quantum-signature-architecture-sphincs-and-spxhash': {
      title: 'Sphinx 协议为何选择 SPHINCS+ 与混合 SpxHash',
      summary: '从安全假设、无状态安全性、签名体积与分层工程设计全面解析为何选用 SPHINCS+ 与混合 SpxHash，而非 ECDSA、有状态树或单一格密码方案。',
      publishedLabel: '技术简报',
      readingTime: '10 分钟阅读',
    },
    'spx-ico-plan-genesis-supply-and-vesting-architecture': {
      title: 'SPX ICO 计划：创世供应、三阶段批次与归属解锁控制',
      summary: '公开透明地阐述 SPX 供应架构、三阶段预主网融资设计、锁仓释放规则，以及销售仍保持暂停的安全门槛。',
      publishedLabel: '规划简报',
      readingTime: '9 分钟阅读',
    },
    'spif-universal-sovereign-identity-address-specification': {
      title: '理解 SPIF：通用主权身份地址格式',
      summary: '深入解析 SPIF 地址如何将 32 字节 SpxHash 公钥摘要编码为 4 字符十六进制分组，用于绑定资产、署名与文档验证。',
      publishedLabel: '规范说明',
      readingTime: '7 分钟阅读',
    },
    'pbft-finality-and-non-rsa-vdf-leader-randomness': {
      title: '共识设计：PBFT 最终性与非 RSA 类群 VDF 领导者随机性',
      summary: '剖析 Sphinx 如何结合 Go 语言 PBFT 确定性共识与非 RSA 类群 VDF，消除分叉与可信初始化依赖。',
      publishedLabel: '架构说明',
      readingTime: '8 分钟阅读',
    },
    'hybrid-kyber768-x25519-key-encapsulation-for-messaging': {
      title: '混合密钥封装：Sphinx 中的 Kyber768 + X25519',
      summary: '结合 NIST 选定的 Kyber768 格密码 KEM 与 X25519，抵御“先截获后解密”的长期威胁。',
      publishedLabel: '架构说明',
      readingTime: '7 分钟阅读',
    },
    'wallet-and-vault-desktop-security-architecture': {
      title: '桌面托管蓝图：SPIF Wallet、Sphinx Vault 与 USI Desktop',
      summary: '解析面向 Windows、macOS 与 Linux 的日常签名钱包、离线冷存储保险库与身份工具的职责边界与校验规范。',
      publishedLabel: '发布就绪说明',
      readingTime: '6 分钟阅读',
    },
  },
  es: {
    'post-quantum-signature-architecture-sphincs-and-spxhash': {
      title: 'Por qué Sphinx Protocol eligió SPHINCS+ y SpxHash híbrido',
      summary: 'Fundamentos técnicos completos para elegir firmas sin estado SPHINCS+ y SpxHash híbrido frente a ECDSA, esquemas con estado y alternativas de retículo.',
      publishedLabel: 'Informe técnico',
      readingTime: '10 min lectura',
    },
    'spx-ico-plan-genesis-supply-and-vesting-architecture': {
      title: 'Plan ICO de SPX: Suministro Génesis, Lotes y Controles de Vesting',
      summary: 'Descripción transparente del suministro planificado de SPX, la estructura de tres lotes previos a Mainnet, calendarios de vesting y compuertas de seguridad.',
      publishedLabel: 'Informe de planificación',
      readingTime: '9 min lectura',
    },
    'spif-universal-sovereign-identity-address-specification': {
      title: 'Comprendiendo SPIF: Formato de Identidad Soberana Universal',
      summary: 'Cómo las direcciones SPIF codifican resúmenes SpxHash de 32 bytes en grupos hex de 4 caracteres para vincular activos, autoría y documentos.',
      publishedLabel: 'Nota de especificación',
      readingTime: '7 min lectura',
    },
    'pbft-finality-and-non-rsa-vdf-leader-randomness': {
      title: 'Diseño de consenso: Finalidad PBFT y VDF sin RSA',
      summary: 'Cómo Sphinx combina consenso PBFT determinista en Go con VDF de grupos de clase sin RSA para evitar bifurcaciones y ceremonias de confianza.',
      publishedLabel: 'Nota de arquitectura',
      readingTime: '8 min lectura',
    },
    'hybrid-kyber768-x25519-key-encapsulation-for-messaging': {
      title: 'Encapsulación híbrida: Kyber768 + X25519 en Sphinx',
      summary: 'Combinación de Kyber768 y X25519 para proteger sesiones cifradas frente a adversarios que capturan tráfico hoy para descifrarlo mañana.',
      publishedLabel: 'Nota de arquitectura',
      readingTime: '7 min lectura',
    },
    'wallet-and-vault-desktop-security-architecture': {
      title: 'Arquitectura de custodia de escritorio: SPIF Wallet, Sphinx Vault y USI Desktop',
      summary: 'Separación entre operativa diaria (SPIF Wallet), custodia en frío offline (Sphinx Vault) e identidad (USI Desktop) para Windows, macOS y Linux.',
      publishedLabel: 'Nota de lanzamiento',
      readingTime: '6 min lectura',
    },
  },
  fr: {
    'post-quantum-signature-architecture-sphincs-and-spxhash': {
      title: 'Pourquoi Sphinx Protocol a choisi SPHINCS+ et SpxHash hybride',
      summary: 'Analyse technique approfondie du choix des signatures sans état SPHINCS+ et du condensat hybride SpxHash face à ECDSA, aux schémas à état et aux réseaux.',
      publishedLabel: 'Note technique',
      readingTime: '10 min de lecture',
    },
    'spx-ico-plan-genesis-supply-and-vesting-architecture': {
      title: 'Plan ICO SPX : Offre Genesis, Structure en Lots & Contrôles de Vesting',
      summary: 'Présentation transparente de l’offre SPX prévue, de la structure en trois lots pré-Mainnet, des calendriers de vesting et des garde-fous techniques.',
      publishedLabel: 'Note de planification',
      readingTime: '9 min de lecture',
    },
    'spif-universal-sovereign-identity-address-specification': {
      title: 'Comprendre SPIF : format d’identité souveraine universelle',
      summary: 'Comment SPIF encode des condensats SpxHash de 32 octets en groupes hex de 4 caractères pour lier actifs, paternité et documents.',
      publishedLabel: 'Note de spécification',
      readingTime: '7 min de lecture',
    },
    'pbft-finality-and-non-rsa-vdf-leader-randomness': {
      title: 'Consensus : finalité PBFT et VDF de groupe de classes sans RSA',
      summary: 'Comment Sphinx associe consensus PBFT déterministe en Go et VDF sans RSA afin d’éliminer les forks et les cérémonies de confiance.',
      publishedLabel: 'Note d’architecture',
      readingTime: '8 min de lecture',
    },
    'hybrid-kyber768-x25519-key-encapsulation-for-messaging': {
      title: 'Encapsulation hybride : Kyber768 + X25519 dans Sphinx',
      summary: 'Association de Kyber768 et X25519 pour protéger la confidentialité face aux attaques par collecte différée.',
      publishedLabel: 'Note d’architecture',
      readingTime: '7 min de lecture',
    },
    'wallet-and-vault-desktop-security-architecture': {
      title: 'Architecture de garde bureau : SPIF Wallet, Sphinx Vault & USI Desktop',
      summary: 'Séparation entre signatures quotidiennes (SPIF Wallet), stockage à froid hors ligne (Sphinx Vault) et identité (USI Desktop) sur Windows, macOS et Linux.',
      publishedLabel: 'Note de publication',
      readingTime: '6 min de lecture',
    },
  },
};

export interface AuthUiStrings {
  // AuthScreen tabs & left panel
  tabUserAccess: string;
  tabRegister: string;
  unifiedEyebrow: string;
  newAccountEyebrow: string;
  accessHeadline: string;
  adminHeadline: string;
  userHeadline: string;
  accessStep1: string;
  accessStep2: string;
  accessStep3: string;
  startRegisterBtn: string;
  switchToRegister: string;
  switchToAccess: string;
  adminSub: string;
  userSub: string;
  step1Hint: string;
  step2Prefix: string;
  step2Suffix: string;
  step3Hint: string;
  step4Admin: string;
  step4User: string;
  // AuthScreen right panel
  resetTitle: string;
  ownerSignInTitle: string;
  registerTitle: string;
  resetSub: string;
  ownerSignInSub: string;
  userSignInSub: string;
  emailHintLabel: string;
  optionalTag: string;
  emailAddressLabel: string;
  openingGoogle: string;
  redirectFallbackBtn: string;
  policyLabel: string;
  policyBody: string;
  sending: string;
  sendRecoveryEmail: string;
  resetNotice: string;
  sipsSpecLink: string;
  // Firebase errors
  errPopupBlocked: string;
  errPopupClosed: string;
  errUnauthorizedDomain: string;
  errNetwork: string;
  errGenericGoogle: string;
  errResetEmail: string;
  // Wizard extra strings
  generatingPhrase: string;
  fingerprintLabel: string;
  preparingTotp: string;
  totpScanDesc: string;
  manualSetupKey: string;
  sixDigitCode: string;
  verifying: string;
  // LoginGate
  ownerSessionLock: string;
  sessionLock: string;
  unlockTitle: string;
  unlockPasskeyBtn: string;
  tabTotp: string;
  tabRecovery: string;
  tabLost: string;
  recoveryPhraseLabel: string;
  totpCodeLabel: string;
  unlockSessionBtn: string;
  singleUseCodeLabel: string;
  unlockRecoveryBtn: string;
  lostPhraseDesc: string;
  unusedCodeLabel: string;
  genReplacementBtn: string;
  downloadedNewPhrase: string;
  downloadNewPhraseBtn: string;
  confirmNewPhraseChecklist: string;
  confirmAndUnlockBtn: string;
  protectedFooter: string;
  // PortalPage
  loadingAuth: string;
  verifyEmailTitle: string;
  verifyEmailDescPrefix: string;
  verifyEmailDescSuffix: string;
  notVerifiedYet: string;
  verificationResent: string;
  iveVerifiedBtn: string;
  resendVerificationBtn: string;
  checkingSecurity: string;
  serviceUnreachable: string;
  serviceUnreachableDesc: string;
  retry: string;
  ownerDashboard: string;
  userAccount: string;
  sessionTimeout: string;
  hoursUnit: string;
  methodLabel: string;
  verifiedFallback: string;
  expiresLabel: string;
  lockBtn: string;
  signOutBtn: string;
  roleLabel: string;
  roleOwner: string;
  roleUser: string;
  passkeysEnrolled: string;
  recoveryCodesLeft: string;
  ownerVerifiedHeading: string;
  ownerAuthVia: string;
  phishingResistant: string;
  yesPasskey: string;
  noTotp: string;
  storageBackend: string;
  securitySettingsTitle: string;
  // SecuritySettingsPanel
  passkeysHeading: string;
  deviceLabelPlaceholder: string;
  registerPasskeyBtn: string;
  addedPrefix: string;
  removeLabel: string;
  rotatePhraseTitle: string;
  currentFingerprint: string;
  genNewPhraseBtn: string;
  saveTxtBtn: string;
  confirmRotationBtn: string;
  recoveryCodesTitle: string;
  totpPlaceholder: string;
  regenerateBtn: string;
  downloadTxtBtn: string;
  activeSessionTitle: string;
  activeSessionDesc: string;
  signOutAllBtn: string;
  msgPasskeyAdded: string;
  msgPasskeyRemoved: string;
  msgCodesRegen: string;
  msgPhraseRotated: string;
  openAuthenticatorLinkBtn: string;
  copySetupKeyBtn: string;
  copiedSetupKeyBtn: string;
  ownerSetupBadge: string;
  rotateTotpTitle: string;
  rotateTotpDesc: string;
  startRotateTotpBtn: string;
  confirmRotateTotpBtn: string;
  currentPhrasePlaceholder: string;
  newTotpPlaceholder: string;
  msgTotpRotated: string;
}

export const AUTH_UI_I18N: Record<LanguageCode, AuthUiStrings> = {
  en: {
    tabUserAccess: 'User Access',
    tabRegister: 'Register',
    unifiedEyebrow: 'Account Access',
    newAccountEyebrow: 'New Account',
    accessHeadline: 'Sign In to Your Account',
    adminHeadline: 'Step-by-Step Registration',
    userHeadline: 'Step-by-Step Registration',
    accessStep1: 'Verify your identity using your Google account.',
    accessStep2: 'Unlock with your SIPS-0003 phrase + authenticator, recovery code, or passkey.',
    accessStep3: 'Sessions remain strictly in memory with automatic timeout.',
    startRegisterBtn: 'Register with Google',
    switchToRegister: 'New here? Register',
    switchToAccess: 'Already enrolled? User Access',
    adminSub:
      'Owner access is verified strictly on the server against OWNER_EMAIL and requires a 2-hour MFA session with passkey or SIPS-0003 + TOTP verification.',
    userSub:
      'Manual user-chosen passwords are disabled. Verify your identity with Google, then receive a server-generated SIPS-0003 12-word passphrase and authenticator setup.',
    step1Hint: 'Verify identity using Google Sign-In (select account prompt).',
    step2Prefix: 'Receive a server-generated 12-word',
    step2Suffix: 'passphrase (English or Bahasa).',
    step3Hint: 'Link your TOTP authenticator and download 8 single-use recovery codes.',
    step4Admin: 'Add a WebAuthn passkey · 2-hour owner session timeout.',
    step4User: 'Optional WebAuthn passkey · 12-hour memory-only session timeout.',
    resetTitle: 'Legacy account recovery',
    ownerSignInTitle: 'Owner Sign In',
    registerTitle: 'Register with Google account',
    resetSub:
      'Enter your email to request a recovery link. New accounts always use Google Sign-In and server-generated SIPS-0003 passphrases.',
    ownerSignInSub:
      'Sign in with your authorized owner Google account, then unlock with passkey or SIPS-0003 + authenticator.',
    userSignInSub:
      'Continue with Google. If this is your first time, we will generate your SIPS-0003 12-word recovery phrase automatically.',
    emailHintLabel: 'Email hint',
    optionalTag: '(optional)',
    emailAddressLabel: 'Email address',
    openingGoogle: 'Opening Google Sign-In…',
    redirectFallbackBtn: 'Popup blocked? Sign in with redirect',
    policyLabel: 'SIPS-0003 Policy:',
    policyBody:
      'User-created passwords are not permitted. Your 12-word passphrase is generated exclusively on the server using 128-bit cryptographic entropy + 4-bit SHA-256 checksum.',
    sending: 'Sending…',
    sendRecoveryEmail: 'Send recovery email',
    resetNotice: 'If a legacy account exists for that email, a recovery link has been sent.',
    sipsSpecLink: 'SIPS-0003 Spec',
    errPopupBlocked:
      'Your browser blocked the Google sign-in popup. Trying redirect sign-in—if it does not open, click the redirect button below.',
    errPopupClosed: 'Google sign-in popup was closed before completing. Please try again.',
    errUnauthorizedDomain:
      'This domain is not yet authorized in Firebase Authentication settings. Please add it to Authorized Domains.',
    errNetwork: 'Network error while contacting Google Sign-In. Check your connection and retry.',
    errGenericGoogle: 'Google sign-in could not be completed. Please try again.',
    errResetEmail: 'Unable to send recovery email.',
    generatingPhrase: 'Generating your 12-word SIPS-0003 passphrase on the server…',
    fingerprintLabel: 'Fingerprint:',
    preparingTotp: 'Preparing authenticator…',
    totpScanDesc:
      'Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the current 6-digit code to activate MFA.',
    manualSetupKey: 'Manual setup key:',
    sixDigitCode: '6-digit code',
    verifying: 'Verifying…',
    ownerSessionLock: 'Owner Session Lock',
    sessionLock: 'Session Lock',
    unlockTitle: 'Unlock Your Account',
    unlockPasskeyBtn: 'Unlock with Passkey',
    tabTotp: 'Authenticator',
    tabRecovery: 'Recovery Code',
    tabLost: 'Lost Phrase',
    recoveryPhraseLabel: '12-word recovery phrase',
    totpCodeLabel: '6-digit authenticator code',
    unlockSessionBtn: 'Unlock Session',
    singleUseCodeLabel: 'Single-use recovery code',
    unlockRecoveryBtn: 'Unlock with Recovery Code',
    lostPhraseDesc:
      'Lost your SIPS-0003 12-word phrase? Verify with your authenticator app and one unused recovery code to generate a new server-created phrase and revoke old sessions.',
    unusedCodeLabel: 'Unused recovery code',
    genReplacementBtn: 'Generate Replacement SIPS-0003 Phrase',
    downloadedNewPhrase: 'Downloaded sphinx-recovery-phrase-new.txt',
    downloadNewPhraseBtn: 'Download New Phrase (.txt)',
    confirmNewPhraseChecklist:
      'I have downloaded and saved my replacement 12-word phrase offline.',
    confirmAndUnlockBtn: 'Confirm & Unlock',
    protectedFooter: 'Protected by scrypt + TOTP replay guard',
    loadingAuth: 'Loading authentication state…',
    verifyEmailTitle: 'Verify your email',
    verifyEmailDescPrefix: 'We sent a verification link to',
    verifyEmailDescSuffix: 'Click it, then refresh your status below to continue security setup.',
    notVerifiedYet: 'Email is not verified yet. Check your inbox.',
    verificationResent: 'Verification email sent again.',
    iveVerifiedBtn: 'I’ve Verified My Email',
    resendVerificationBtn: 'Resend Verification Email',
    checkingSecurity: 'Checking account security status…',
    serviceUnreachable: 'Authentication service unreachable',
    serviceUnreachableDesc: 'Make sure the server is running and refresh to retry.',
    retry: 'Retry',
    ownerDashboard: 'Owner / Admin Dashboard',
    userAccount: 'User Account',
    sessionTimeout: 'Session timeout:',
    hoursUnit: 'hours',
    methodLabel: 'Method:',
    verifiedFallback: 'verified',
    expiresLabel: 'Expires',
    lockBtn: 'Lock',
    signOutBtn: 'Sign Out',
    roleLabel: 'Role (Server-Verified)',
    roleOwner: 'Owner / Admin',
    roleUser: 'Standard User',
    passkeysEnrolled: 'Passkeys Enrolled',
    recoveryCodesLeft: 'Recovery Codes Left',
    ownerVerifiedHeading: 'Owner Verified Status',
    ownerAuthVia: 'Authenticated via',
    phishingResistant: 'Phishing-resistant:',
    yesPasskey: 'Yes (Passkey)',
    noTotp: 'No (TOTP/Recovery)',
    storageBackend: 'Storage backend:',
    securitySettingsTitle: 'Security Settings',
    passkeysHeading: 'Passkeys',
    deviceLabelPlaceholder: 'Device label',
    registerPasskeyBtn: 'Register Passkey',
    addedPrefix: 'Added',
    removeLabel: 'Remove',
    rotatePhraseTitle: 'Rotate Recovery Phrase',
    currentFingerprint: 'Current fingerprint:',
    genNewPhraseBtn: 'Generate New Phrase',
    saveTxtBtn: 'Save .txt',
    confirmRotationBtn: 'Confirm Rotation',
    recoveryCodesTitle: 'Recovery Codes',
    totpPlaceholder: '6-digit TOTP',
    regenerateBtn: 'Regenerate',
    downloadTxtBtn: 'Download .txt',
    activeSessionTitle: 'Active Session Controls',
    activeSessionDesc: 'Revoke all active hardened sessions across every device immediately.',
    signOutAllBtn: 'Sign Out All Sessions',
    msgPasskeyAdded: 'Passkey registered successfully.',
    msgPasskeyRemoved: 'Passkey removed.',
    msgCodesRegen: 'New recovery codes generated. Download them now.',
    msgPhraseRotated: 'Recovery phrase rotated. Other sessions have been revoked.',
    openAuthenticatorLinkBtn: 'Open in Google Authenticator',
    copySetupKeyBtn: 'Copy key',
    copiedSetupKeyBtn: 'Copied',
    ownerSetupBadge: 'Owner MFA Setup (foundersphinx@gmail.com)',
    rotateTotpTitle: 'Rotate Google Authenticator',
    rotateTotpDesc:
      'Generate a fresh QR code and Google Authenticator link using your current 12-word phrase and current 6-digit code.',
    startRotateTotpBtn: 'Generate New QR & App Link',
    confirmRotateTotpBtn: 'Verify & Link Authenticator',
    currentPhrasePlaceholder: 'Current 12-word recovery phrase',
    newTotpPlaceholder: 'New 6-digit code',
    msgTotpRotated: 'Google Authenticator updated. Other sessions have been revoked.',
  },
  id: {
    tabUserAccess: 'Akses Pengguna',
    tabRegister: 'Daftar',
    unifiedEyebrow: 'Akses Akun',
    newAccountEyebrow: 'Akun Baru',
    accessHeadline: 'Masuk ke Akun Anda',
    adminHeadline: 'Pendaftaran Langkah demi Langkah',
    userHeadline: 'Pendaftaran Langkah demi Langkah',
    accessStep1: 'Verifikasi identitas Anda menggunakan akun Google.',
    accessStep2: 'Buka kunci dengan frasa SIPS-0003 + autentikator, kode pemulihan, atau passkey.',
    accessStep3: 'Sesi disimpan khusus di memori dengan batas waktu otomatis.',
    startRegisterBtn: 'Daftar dengan Google',
    switchToRegister: 'Belum punya akun? Daftar',
    switchToAccess: 'Sudah terdaftar? Akses Pengguna',
    adminSub:
      'Akses pemilik diverifikasi secara ketat di server terhadap OWNER_EMAIL dan memerlukan sesi MFA 2 jam dengan passkey atau verifikasi SIPS-0003 + TOTP.',
    userSub:
      'Kata sandi manual buatan pengguna dinonaktifkan. Verifikasi identitas Anda dengan Google, lalu terima frasa sandi SIPS-0003 12 kata buatan server dan pengaturan autentikator.',
    step1Hint: 'Verifikasi identitas menggunakan Login Google (pilihan akun).',
    step2Prefix: 'Terima frasa sandi 12 kata buatan server',
    step2Suffix: '(Bahasa Inggris atau Indonesia).',
    step3Hint: 'Hubungkan autentikator TOTP dan unduh 8 kode pemulihan sekali pakai.',
    step4Admin: 'Tambahkan passkey WebAuthn · batas sesi pemilik 2 jam.',
    step4User: 'Passkey WebAuthn opsional · batas sesi khusus memori 12 jam.',
    resetTitle: 'Pemulihan akun lama',
    ownerSignInTitle: 'Masuk Pemilik / Admin',
    registerTitle: 'Daftar dengan akun Google',
    resetSub:
      'Masukkan email Anda untuk meminta tautan pemulihan. Akun baru selalu menggunakan Login Google dan frasa sandi SIPS-0003 buatan server.',
    ownerSignInSub:
      'Masuk dengan akun Google pemilik yang berwenang, lalu buka kunci dengan passkey atau SIPS-0003 + autentikator.',
    userSignInSub:
      'Lanjutkan dengan Google. Jika ini pertama kalinya Anda masuk, kami akan membuat frasa pemulihan SIPS-0003 12 kata Anda secara otomatis.',
    emailHintLabel: 'Petunjuk email',
    optionalTag: '(opsional)',
    emailAddressLabel: 'Alamat email',
    openingGoogle: 'Membuka Login Google…',
    redirectFallbackBtn: 'Popup diblokir? Masuk dengan pengalihan (redirect)',
    policyLabel: 'Kebijakan SIPS-0003:',
    policyBody:
      'Kata sandi buatan pengguna tidak diizinkan. Frasa sandi 12 kata Anda dibuat secara eksklusif di server menggunakan entropi kriptografi 128-bit + checksum SHA-256 4-bit.',
    sending: 'Mengirim…',
    sendRecoveryEmail: 'Kirim email pemulihan',
    resetNotice: 'Jika akun lama terdaftar untuk email tersebut, tautan pemulihan telah dikirim.',
    sipsSpecLink: 'Spesifikasi SIPS-0003',
    errPopupBlocked:
      'Browser Anda memblokir jendela popup Google. Mencoba masuk melalui pengalihan (redirect)—jika tidak terbuka otomatis, klik tombol pengalihan di bawah.',
    errPopupClosed: 'Jendela login Google ditutup sebelum selesai. Silakan coba lagi.',
    errUnauthorizedDomain:
      'Domain ini belum diotorisasi di pengaturan Firebase Authentication. Tambahkan domain ini ke Authorized Domains.',
    errNetwork: 'Terjadi gangguan jaringan saat menghubungi Login Google. Periksa koneksi Anda lalu coba lagi.',
    errGenericGoogle: 'Login Google tidak dapat diselesaikan. Silakan coba lagi.',
    errResetEmail: 'Tidak dapat mengirim email pemulihan.',
    generatingPhrase: 'Membuat frasa sandi SIPS-0003 12 kata di server…',
    fingerprintLabel: 'Sidik jari:',
    preparingTotp: 'Menyiapkan autentikator…',
    totpScanDesc:
      'Pindai kode QR ini dengan Google Authenticator, Authy, atau 1Password, lalu masukkan kode 6 digit saat ini untuk mengaktifkan MFA.',
    manualSetupKey: 'Kunci pengaturan manual:',
    sixDigitCode: 'Kode 6 digit',
    verifying: 'Memverifikasi…',
    ownerSessionLock: 'Kunci Sesi Pemilik',
    sessionLock: 'Kunci Sesi',
    unlockTitle: 'Buka Kunci Akun Anda',
    unlockPasskeyBtn: 'Buka Kunci dengan Passkey',
    tabTotp: 'Autentikator',
    tabRecovery: 'Kode Pemulihan',
    tabLost: 'Frasa Hilang',
    recoveryPhraseLabel: 'Frasa pemulihan 12 kata',
    totpCodeLabel: 'Kode autentikator 6 digit',
    unlockSessionBtn: 'Buka Kunci Sesi',
    singleUseCodeLabel: 'Kode pemulihan sekali pakai',
    unlockRecoveryBtn: 'Buka Kunci dengan Kode Pemulihan',
    lostPhraseDesc:
      'Kehilangan frasa SIPS-0003 12 kata Anda? Verifikasi dengan aplikasi autentikator dan satu kode pemulihan yang belum dipakai untuk membuat frasa baru dan mencabut sesi lama.',
    unusedCodeLabel: 'Kode pemulihan yang belum digunakan',
    genReplacementBtn: 'Buat Frasa SIPS-0003 Pengganti',
    downloadedNewPhrase: 'Berhasil diunduh: sphinx-recovery-phrase-new.txt',
    downloadNewPhraseBtn: 'Unduh Frasa Baru (.txt)',
    confirmNewPhraseChecklist:
      'Saya sudah mengunduh dan menyimpan frasa pengganti 12 kata secara offline.',
    confirmAndUnlockBtn: 'Konfirmasi & Buka Kunci',
    protectedFooter: 'Dilindungi scrypt + penjaga replay TOTP',
    loadingAuth: 'Memuat status autentikasi…',
    verifyEmailTitle: 'Verifikasi email Anda',
    verifyEmailDescPrefix: 'Kami telah mengirim tautan verifikasi ke',
    verifyEmailDescSuffix: 'Klik tautan tersebut, lalu perbarui status di bawah untuk melanjutkan pengaturan keamanan.',
    notVerifiedYet: 'Email belum diverifikasi. Periksa kotak masuk Anda.',
    verificationResent: 'Email verifikasi telah dikirim ulang.',
    iveVerifiedBtn: 'Saya Sudah Memverifikasi Email',
    resendVerificationBtn: 'Kirim Ulang Email Verifikasi',
    checkingSecurity: 'Memeriksa status keamanan akun…',
    serviceUnreachable: 'Layanan autentikasi tidak dapat dijangkau',
    serviceUnreachableDesc: 'Pastikan server sedang berjalan lalu muat ulang untuk mencoba lagi.',
    retry: 'Coba Lagi',
    ownerDashboard: 'Dasbor Pemilik / Admin',
    userAccount: 'Akun Pengguna',
    sessionTimeout: 'Batas sesi:',
    hoursUnit: 'jam',
    methodLabel: 'Metode:',
    verifiedFallback: 'terverifikasi',
    expiresLabel: 'Berakhir',
    lockBtn: 'Kunci',
    signOutBtn: 'Keluar',
    roleLabel: 'Peran (Diverifikasi Server)',
    roleOwner: 'Pemilik / Admin',
    roleUser: 'Pengguna Standar',
    passkeysEnrolled: 'Passkey Terdaftar',
    recoveryCodesLeft: 'Sisa Kode Pemulihan',
    ownerVerifiedHeading: 'Status Pemilik Terverifikasi',
    ownerAuthVia: 'Diautentikasi melalui',
    phishingResistant: 'Tahan phishing:',
    yesPasskey: 'Ya (Passkey)',
    noTotp: 'Tidak (TOTP/Pemulihan)',
    storageBackend: 'Backend penyimpanan:',
    securitySettingsTitle: 'Pengaturan Keamanan',
    passkeysHeading: 'Passkey',
    deviceLabelPlaceholder: 'Nama perangkat',
    registerPasskeyBtn: 'Daftarkan Passkey',
    addedPrefix: 'Ditambahkan',
    removeLabel: 'Hapus',
    rotatePhraseTitle: 'Ganti Frasa Pemulihan',
    currentFingerprint: 'Sidik jari saat ini:',
    genNewPhraseBtn: 'Buat Frasa Baru',
    saveTxtBtn: 'Simpan .txt',
    confirmRotationBtn: 'Konfirmasi Pergantian',
    recoveryCodesTitle: 'Kode Pemulihan',
    totpPlaceholder: 'TOTP 6 digit',
    regenerateBtn: 'Buat Ulang',
    downloadTxtBtn: 'Unduh .txt',
    activeSessionTitle: 'Kontrol Sesi Aktif',
    activeSessionDesc: 'Cabut segera semua sesi aktif di seluruh perangkat.',
    signOutAllBtn: 'Keluar dari Semua Sesi',
    msgPasskeyAdded: 'Passkey berhasil didaftarkan.',
    msgPasskeyRemoved: 'Passkey telah dihapus.',
    msgCodesRegen: 'Kode pemulihan baru telah dibuat. Unduh sekarang.',
    msgPhraseRotated: 'Frasa pemulihan berhasil diganti. Sesi lain telah dicabut.',
    openAuthenticatorLinkBtn: 'Buka di Google Authenticator',
    copySetupKeyBtn: 'Salin kunci',
    copiedSetupKeyBtn: 'Disalin',
    ownerSetupBadge: 'Pengaturan MFA Pemilik (foundersphinx@gmail.com)',
    rotateTotpTitle: 'Ganti Google Authenticator',
    rotateTotpDesc:
      'Buat kode QR baru dan tautan Google Authenticator menggunakan frasa 12 kata dan kode 6 digit Anda saat ini.',
    startRotateTotpBtn: 'Buat QR & Tautan Aplikasi Baru',
    confirmRotateTotpBtn: 'Verifikasi & Hubungkan Autentikator',
    currentPhrasePlaceholder: 'Frasa pemulihan 12 kata saat ini',
    newTotpPlaceholder: 'Kode 6 digit baru',
    msgTotpRotated: 'Google Authenticator diperbarui. Sesi lain telah dicabut.',
  },
  zh: {
    tabUserAccess: '用户访问',
    tabRegister: '注册',
    unifiedEyebrow: '账户访问',
    newAccountEyebrow: '新账户',
    accessHeadline: '登录您的账户',
    adminHeadline: '分步注册',
    userHeadline: '分步注册',
    accessStep1: '使用您的 Google 账户验证身份。',
    accessStep2: '使用 SIPS-0003 助记词 + 验证器、恢复码或通行密钥解锁。',
    accessStep3: '会话仅保留在内存中，并自动超时锁定。',
    startRegisterBtn: '使用 Google 注册',
    switchToRegister: '新用户？立即注册',
    switchToAccess: '已注册？用户访问',
    adminSub: '所有者权限由服务器严格依据 OWNER_EMAIL 验证，需要 2 小时 MFA 会话（Passkey 或 SIPS-0003 + TOTP）。',
    userSub: '已禁用用户自选密码。请先通过 Google 验证身份，然后获取服务器生成的 SIPS-0003 12 词助记词并绑定验证器。',
    step1Hint: '使用 Google 登录验证身份（选择账户提示）。',
    step2Prefix: '接收服务器生成的 12 词',
    step2Suffix: '助记词（英语或印尼语）。',
    step3Hint: '绑定 TOTP 验证器并下载 8 个一次性恢复码。',
    step4Admin: '添加 WebAuthn 通行密钥 · 2 小时所有者会话超时。',
    step4User: '可选 WebAuthn 通行密钥 · 12 小时纯内存会话超时。',
    resetTitle: '旧账户找回',
    ownerSignInTitle: '所有者登录',
    registerTitle: '使用 Google 账号注册',
    resetSub: '输入邮箱以请求找回链接。新账户统一使用 Google 登录与服务器生成的 SIPS-0003 助记词。',
    ownerSignInSub: '使用获授权的所有者 Google 账户登录，然后通过通行密钥或 SIPS-0003 + 验证器解锁。',
    userSignInSub: '使用 Google 继续。若是首次登录，系统将自动为您生成 12 词 SIPS-0003 恢复助记词。',
    emailHintLabel: '邮箱提示',
    optionalTag: '（可选）',
    emailAddressLabel: '电子邮箱',
    openingGoogle: '正在打开 Google 登录…',
    redirectFallbackBtn: '弹窗被拦截？改用跳转登录',
    policyLabel: 'SIPS-0003 策略：',
    policyBody: '禁止用户自创密码。您的 12 词助记词完全由服务器使用 128 位密码学熵 + 4 位 SHA-256 校验和生成。',
    sending: '正在发送…',
    sendRecoveryEmail: '发送找回邮件',
    resetNotice: '如果该邮箱关联了旧账户，我们已发送找回链接。',
    sipsSpecLink: 'SIPS-0003 规范',
    errPopupBlocked: '浏览器拦截了 Google 登录弹窗。正在尝试跳转登录——如未跳转，请点击下方跳转按钮。',
    errPopupClosed: 'Google 登录弹窗在完成前已关闭，请重试。',
    errUnauthorizedDomain: '当前域名尚未在 Firebase Authentication 的授权域名中配置。',
    errNetwork: '连接 Google 登录时出现网络错误，请检查网络后重试。',
    errGenericGoogle: '无法完成 Google 登录，请重试。',
    errResetEmail: '无法发送找回邮件。',
    generatingPhrase: '正在服务器生成您的 12 词 SIPS-0003 助记词…',
    fingerprintLabel: '指纹：',
    preparingTotp: '正在准备验证器…',
    totpScanDesc: '使用 Google Authenticator、Authy 或 1Password 扫描此二维码，然后输入当前 6 位验证码以启用 MFA。',
    manualSetupKey: '手动设置密钥：',
    sixDigitCode: '6 位验证码',
    verifying: '正在验证…',
    ownerSessionLock: '所有者会话锁',
    sessionLock: '会话锁',
    unlockTitle: '解锁您的账户',
    unlockPasskeyBtn: '使用通行密钥解锁',
    tabTotp: '验证器',
    tabRecovery: '恢复码',
    tabLost: '助记词丢失',
    recoveryPhraseLabel: '12 词恢复助记词',
    totpCodeLabel: '6 位验证器代码',
    unlockSessionBtn: '解锁会话',
    singleUseCodeLabel: '一次性恢复码',
    unlockRecoveryBtn: '使用恢复码解锁',
    lostPhraseDesc: '丢失了 12 词助记词？通过验证器与一个未使用的恢复码生成新助记词并撤销旧会话。',
    unusedCodeLabel: '未使用的恢复码',
    genReplacementBtn: '生成替换用 SIPS-0003 助记词',
    downloadedNewPhrase: '已下载 sphinx-recovery-phrase-new.txt',
    downloadNewPhraseBtn: '下载新助记词 (.txt)',
    confirmNewPhraseChecklist: '我已下载并离线妥善保存了新的 12 词助记词。',
    confirmAndUnlockBtn: '确认并解锁',
    protectedFooter: '由 scrypt + TOTP 重放防护保护',
    loadingAuth: '正在加载认证状态…',
    verifyEmailTitle: '验证您的邮箱',
    verifyEmailDescPrefix: '我们已将验证链接发送至',
    verifyEmailDescSuffix: '点击链接后在下方刷新状态以继续安全设置。',
    notVerifiedYet: '邮箱尚未验证，请检查收件箱。',
    verificationResent: '验证邮件已重新发送。',
    iveVerifiedBtn: '我已完成邮箱验证',
    resendVerificationBtn: '重新发送验证邮件',
    checkingSecurity: '正在检查账户安全状态…',
    serviceUnreachable: '认证服务不可达',
    serviceUnreachableDesc: '请确认服务器正在运行后刷新重试。',
    retry: '重试',
    ownerDashboard: '所有者 / 管理员控制台',
    userAccount: '用户账户',
    sessionTimeout: '会话超时：',
    hoursUnit: '小时',
    methodLabel: '验证方式：',
    verifiedFallback: '已验证',
    expiresLabel: '过期时间',
    lockBtn: '锁定',
    signOutBtn: '退出',
    roleLabel: '角色（服务器验证）',
    roleOwner: '所有者 / 管理员',
    roleUser: '普通用户',
    passkeysEnrolled: '已注册通行密钥',
    recoveryCodesLeft: '剩余恢复码',
    ownerVerifiedHeading: '所有者已验证状态',
    ownerAuthVia: '认证方式：',
    phishingResistant: '抗钓鱼：',
    yesPasskey: '是（通行密钥）',
    noTotp: '否（TOTP/恢复码）',
    storageBackend: '存储后端：',
    securitySettingsTitle: '安全设置',
    passkeysHeading: '通行密钥',
    deviceLabelPlaceholder: '设备名称',
    registerPasskeyBtn: '注册通行密钥',
    addedPrefix: '添加于',
    removeLabel: '移除',
    rotatePhraseTitle: '轮换恢复助记词',
    currentFingerprint: '当前指纹：',
    genNewPhraseBtn: '生成新助记词',
    saveTxtBtn: '保存 .txt',
    confirmRotationBtn: '确认轮换',
    recoveryCodesTitle: '恢复码',
    totpPlaceholder: '6 位 TOTP',
    regenerateBtn: '重新生成',
    downloadTxtBtn: '下载 .txt',
    activeSessionTitle: '活跃会话控制',
    activeSessionDesc: '立即撤销所有设备上的活跃安全会话。',
    signOutAllBtn: '退出所有会话',
    msgPasskeyAdded: '通行密钥注册成功。',
    msgPasskeyRemoved: '通行密钥已移除。',
    msgCodesRegen: '新恢复码已生成，请立即下载。',
    msgPhraseRotated: '恢复助记词已更新，其他会话已撤销。',
    openAuthenticatorLinkBtn: '在 Google Authenticator 中打开',
    copySetupKeyBtn: '复制密钥',
    copiedSetupKeyBtn: '已复制',
    ownerSetupBadge: '所有者 MFA 设置 (foundersphinx@gmail.com)',
    rotateTotpTitle: '更换 Google Authenticator',
    rotateTotpDesc: '使用当前的 12 词助记词和 6 位验证码生成新的二维码和验证器应用链接。',
    startRotateTotpBtn: '生成新二维码与应用链接',
    confirmRotateTotpBtn: '验证并绑定验证器',
    currentPhrasePlaceholder: '当前 12 词恢复助记词',
    newTotpPlaceholder: '新的 6 位验证码',
    msgTotpRotated: 'Google Authenticator 已更新，其他会话已撤销。',
  },
  es: {
    tabUserAccess: 'Acceso de usuario',
    tabRegister: 'Registrarse',
    unifiedEyebrow: 'Acceso a la cuenta',
    newAccountEyebrow: 'Nueva cuenta',
    accessHeadline: 'Inicia sesión en tu cuenta',
    adminHeadline: 'Registro paso a paso',
    userHeadline: 'Registro paso a paso',
    accessStep1: 'Verifica tu identidad con tu cuenta de Google.',
    accessStep2: 'Desbloquea con tu frase SIPS-0003 + autenticador, código de recuperación o passkey.',
    accessStep3: 'Las sesiones permanecen solo en memoria con expiración automática.',
    startRegisterBtn: 'Registrarse con Google',
    switchToRegister: '¿Nuevo aquí? Registrarse',
    switchToAccess: '¿Ya tienes cuenta? Acceso de usuario',
    adminSub:
      'El acceso de propietario se verifica estrictamente en el servidor contra OWNER_EMAIL y exige sesión MFA de 2 horas.',
    userSub:
      'Las contraseñas creadas manualmente están desactivadas. Verifica tu identidad con Google para recibir tu frase SIPS-0003 de 12 palabras generada en el servidor.',
    step1Hint: 'Verifica tu identidad con Google Sign-In.',
    step2Prefix: 'Recibe una frase de 12 palabras',
    step2Suffix: 'generada en el servidor (inglés o bahasa).',
    step3Hint: 'Vincula tu autenticador TOTP y descarga 8 códigos de recuperación.',
    step4Admin: 'Añade una passkey WebAuthn · sesión de 2 horas.',
    step4User: 'Passkey WebAuthn opcional · sesión en memoria de 12 horas.',
    resetTitle: 'Recuperación de cuenta heredada',
    ownerSignInTitle: 'Inicio de sesión de propietario',
    registerTitle: 'Registrarse con cuenta de Google',
    resetSub:
      'Ingresa tu correo para solicitar un enlace de recuperación. Las cuentas nuevas siempre usan Google y SIPS-0003.',
    ownerSignInSub:
      'Inicia sesión con tu cuenta de Google autorizada y desbloquea con passkey o SIPS-0003 + TOTP.',
    userSignInSub:
      'Continúa con Google. Si es tu primera vez, generaremos tu frase SIPS-0003 automáticamente.',
    emailHintLabel: 'Correo sugerido',
    optionalTag: '(opcional)',
    emailAddressLabel: 'Correo electrónico',
    openingGoogle: 'Abriendo Google Sign-In…',
    redirectFallbackBtn: '¿Ventana bloqueada? Iniciar con redirección',
    policyLabel: 'Política SIPS-0003:',
    policyBody:
      'No se permiten contraseñas manuales. Tu frase de 12 palabras se genera exclusivamente en el servidor con 128 bits de entropía + suma SHA-256 de 4 bits.',
    sending: 'Enviando…',
    sendRecoveryEmail: 'Enviar correo de recuperación',
    resetNotice: 'Si existe una cuenta heredada con ese correo, se ha enviado el enlace.',
    sipsSpecLink: 'Especificación SIPS-0003',
    errPopupBlocked:
      'Tu navegador bloqueó la ventana de Google. Intentando redirección; si no se abre, pulsa el botón de abajo.',
    errPopupClosed: 'La ventana de Google se cerró antes de completar el inicio. Inténtalo de nuevo.',
    errUnauthorizedDomain:
      'Este dominio aún no está autorizado en Firebase Authentication. Agrégalo en Dominios autorizados.',
    errNetwork: 'Error de red al conectar con Google Sign-In. Revisa tu conexión e inténtalo de nuevo.',
    errGenericGoogle: 'No se pudo completar el inicio con Google.',
    errResetEmail: 'No se pudo enviar el correo de recuperación.',
    generatingPhrase: 'Generando tu frase SIPS-0003 de 12 palabras en el servidor…',
    fingerprintLabel: 'Huella:',
    preparingTotp: 'Preparando autenticador…',
    totpScanDesc:
      'Escanea este código QR con Google Authenticator, Authy o 1Password e ingresa el código de 6 dígitos.',
    manualSetupKey: 'Clave manual:',
    sixDigitCode: 'Código de 6 dígitos',
    verifying: 'Verificando…',
    ownerSessionLock: 'Bloqueo de propietario',
    sessionLock: 'Bloqueo de sesión',
    unlockTitle: 'Desbloquea tu cuenta',
    unlockPasskeyBtn: 'Desbloquear con Passkey',
    tabTotp: 'Autenticador',
    tabRecovery: 'Código',
    tabLost: 'Frase perdida',
    recoveryPhraseLabel: 'Frase de recuperación de 12 palabras',
    totpCodeLabel: 'Código de 6 dígitos',
    unlockSessionBtn: 'Desbloquear sesión',
    singleUseCodeLabel: 'Código de un solo uso',
    unlockRecoveryBtn: 'Desbloquear con código',
    lostPhraseDesc:
      '¿Perdiste tu frase SIPS-0003? Verifica con tu autenticador y un código sin usar para generar una nueva frase.',
    unusedCodeLabel: 'Código sin usar',
    genReplacementBtn: 'Generar frase de reemplazo',
    downloadedNewPhrase: 'Descargado sphinx-recovery-phrase-new.txt',
    downloadNewPhraseBtn: 'Descargar nueva frase (.txt)',
    confirmNewPhraseChecklist: 'He descargado y guardado mi nueva frase de 12 palabras sin conexión.',
    confirmAndUnlockBtn: 'Confirmar y desbloquear',
    protectedFooter: 'Protegido con scrypt + guardia TOTP',
    loadingAuth: 'Cargando estado de autenticación…',
    verifyEmailTitle: 'Verifica tu correo',
    verifyEmailDescPrefix: 'Enviamos un enlace de verificación a',
    verifyEmailDescSuffix: 'Haz clic en él y actualiza el estado abajo.',
    notVerifiedYet: 'El correo aún no está verificado. Revisa tu bandeja de entrada.',
    verificationResent: 'Correo de verificación reenviado.',
    iveVerifiedBtn: 'Ya verifiqué mi correo',
    resendVerificationBtn: 'Reenviar correo',
    checkingSecurity: 'Comprobando seguridad de la cuenta…',
    serviceUnreachable: 'Servicio de autenticación inaccesible',
    serviceUnreachableDesc: 'Asegúrate de que el servidor esté en ejecución e inténtalo de nuevo.',
    retry: 'Reintentar',
    ownerDashboard: 'Panel de propietario / admin',
    userAccount: 'Cuenta de usuario',
    sessionTimeout: 'Expiración de sesión:',
    hoursUnit: 'horas',
    methodLabel: 'Método:',
    verifiedFallback: 'verificado',
    expiresLabel: 'Expira',
    lockBtn: 'Bloquear',
    signOutBtn: 'Cerrar sesión',
    roleLabel: 'Rol (Verificado en servidor)',
    roleOwner: 'Propietario / Admin',
    roleUser: 'Usuario estándar',
    passkeysEnrolled: 'Passkeys registradas',
    recoveryCodesLeft: 'Códigos restantes',
    ownerVerifiedHeading: 'Estado verificado de propietario',
    ownerAuthVia: 'Autenticado vía',
    phishingResistant: 'Resistente a phishing:',
    yesPasskey: 'Sí (Passkey)',
    noTotp: 'No (TOTP/Código)',
    storageBackend: 'Almacenamiento:',
    securitySettingsTitle: 'Configuración de seguridad',
    passkeysHeading: 'Passkeys',
    deviceLabelPlaceholder: 'Etiqueta del dispositivo',
    registerPasskeyBtn: 'Registrar Passkey',
    addedPrefix: 'Añadida',
    removeLabel: 'Eliminar',
    rotatePhraseTitle: 'Rotar frase de recuperación',
    currentFingerprint: 'Huella actual:',
    genNewPhraseBtn: 'Generar nueva frase',
    saveTxtBtn: 'Guardar .txt',
    confirmRotationBtn: 'Confirmar rotación',
    recoveryCodesTitle: 'Códigos de recuperación',
    totpPlaceholder: 'TOTP 6 dígitos',
    regenerateBtn: 'Regenerar',
    downloadTxtBtn: 'Descargar .txt',
    activeSessionTitle: 'Controles de sesión activa',
    activeSessionDesc: 'Revoca inmediatamente todas las sesiones activas en cada dispositivo.',
    signOutAllBtn: 'Cerrar todas las sesiones',
    msgPasskeyAdded: 'Passkey registrada correctamente.',
    msgPasskeyRemoved: 'Passkey eliminada.',
    msgCodesRegen: 'Nuevos códigos generados. Descárgalos ahora.',
    msgPhraseRotated: 'Frase rotada. Otras sesiones han sido revocadas.',
    openAuthenticatorLinkBtn: 'Abrir en Google Authenticator',
    copySetupKeyBtn: 'Copiar clave',
    copiedSetupKeyBtn: 'Copiada',
    ownerSetupBadge: 'Configuración MFA de propietario (foundersphinx@gmail.com)',
    rotateTotpTitle: 'Rotar Google Authenticator',
    rotateTotpDesc:
      'Genera un nuevo código QR y enlace de Google Authenticator usando tu frase de 12 palabras y código actual.',
    startRotateTotpBtn: 'Generar nuevo QR y enlace',
    confirmRotateTotpBtn: 'Verificar y vincular',
    currentPhrasePlaceholder: 'Frase de recuperación actual (12 palabras)',
    newTotpPlaceholder: 'Nuevo código de 6 dígitos',
    msgTotpRotated: 'Google Authenticator actualizado. Se revocaron las demás sesiones.',
  },
  fr: {
    tabUserAccess: 'Accès utilisateur',
    tabRegister: 'S’inscrire',
    unifiedEyebrow: 'Accès au compte',
    newAccountEyebrow: 'Nouveau compte',
    accessHeadline: 'Connectez-vous à votre compte',
    adminHeadline: 'Inscription étape par étape',
    userHeadline: 'Inscription étape par étape',
    accessStep1: 'Vérifiez votre identité avec votre compte Google.',
    accessStep2: 'Déverrouillez avec votre phrase SIPS-0003 + authentificateur, code ou passkey.',
    accessStep3: 'Les sessions restent strictement en mémoire avec expiration automatique.',
    startRegisterBtn: 'S’inscrire avec Google',
    switchToRegister: 'Nouveau ici ? S’inscrire',
    switchToAccess: 'Déjà inscrit ? Accès utilisateur',
    adminSub:
      'L’accès propriétaire est vérifié côté serveur via OWNER_EMAIL et exige une session MFA de 2 heures.',
    userSub:
      'Les mots de passe manuels sont désactivés. Vérifiez votre identité via Google pour recevoir une phrase SIPS-0003 générée côté serveur.',
    step1Hint: 'Vérifiez votre identité avec Google Sign-In.',
    step2Prefix: 'Recevez une phrase de 12 mots',
    step2Suffix: 'générée côté serveur (anglais ou bahasa).',
    step3Hint: 'Liez votre application TOTP et téléchargez 8 codes de récupération.',
    step4Admin: 'Ajoutez une passkey WebAuthn · session de 2 heures.',
    step4User: 'Passkey WebAuthn optionnelle · session en mémoire de 12 heures.',
    resetTitle: 'Récupération ancien compte',
    ownerSignInTitle: 'Connexion propriétaire',
    registerTitle: 'S’inscrire avec un compte Google',
    resetSub:
      'Entrez votre e-mail pour recevoir un lien de récupération. Les nouveaux comptes utilisent Google et SIPS-0003.',
    ownerSignInSub:
      'Connectez-vous avec votre compte Google autorisé puis déverrouillez avec passkey ou SIPS-0003 + TOTP.',
    userSignInSub:
      'Continuez avec Google. Lors de votre première connexion, votre phrase SIPS-0003 sera générée automatiquement.',
    emailHintLabel: 'E-mail suggéré',
    optionalTag: '(optionnel)',
    emailAddressLabel: 'Adresse e-mail',
    openingGoogle: 'Ouverture de Google Sign-In…',
    redirectFallbackBtn: 'Popup bloqué ? Utiliser la redirection',
    policyLabel: 'Politique SIPS-0003 :',
    policyBody:
      'Les mots de passe manuels sont interdits. Votre phrase de 12 mots est générée exclusivement côté serveur (entropie 128 bits + somme SHA-256).',
    sending: 'Envoi…',
    sendRecoveryEmail: 'Envoyer l’e-mail',
    resetNotice: 'Si un ancien compte existe, un lien de récupération a été envoyé.',
    sipsSpecLink: 'Spécification SIPS-0003',
    errPopupBlocked:
      'Votre navigateur a bloqué la fenêtre Google. Tentative par redirection ; sinon utilisez le bouton ci-dessous.',
    errPopupClosed: 'La fenêtre Google a été fermée avant la fin. Veuillez réessayer.',
    errUnauthorizedDomain:
      'Ce domaine n’est pas encore autorisé dans Firebase Authentication.',
    errNetwork: 'Erreur réseau lors de la connexion à Google. Réessayez.',
    errGenericGoogle: 'La connexion Google n’a pas pu aboutir.',
    errResetEmail: 'Impossible d’envoyer l’e-mail de récupération.',
    generatingPhrase: 'Génération de votre phrase SIPS-0003 côté serveur…',
    fingerprintLabel: 'Empreinte :',
    preparingTotp: 'Préparation de l’authentificateur…',
    totpScanDesc:
      'Scannez ce QR code avec Google Authenticator, Authy ou 1Password puis saisissez le code à 6 chiffres.',
    manualSetupKey: 'Clé manuelle :',
    sixDigitCode: 'Code à 6 chiffres',
    verifying: 'Vérification…',
    ownerSessionLock: 'Verrouillage propriétaire',
    sessionLock: 'Session verrouillée',
    unlockTitle: 'Déverrouiller votre compte',
    unlockPasskeyBtn: 'Déverrouiller avec Passkey',
    tabTotp: 'Authentificateur',
    tabRecovery: 'Code',
    tabLost: 'Phrase perdue',
    recoveryPhraseLabel: 'Phrase de récupération (12 mots)',
    totpCodeLabel: 'Code à 6 chiffres',
    unlockSessionBtn: 'Déverrouiller la session',
    singleUseCodeLabel: 'Code à usage unique',
    unlockRecoveryBtn: 'Déverrouiller avec un code',
    lostPhraseDesc:
      'Phrase SIPS-0003 perdue ? Vérifiez votre identité via TOTP et un code inutilisé pour en générer une nouvelle.',
    unusedCodeLabel: 'Code inutilisé',
    genReplacementBtn: 'Générer une nouvelle phrase',
    downloadedNewPhrase: 'Téléchargé : sphinx-recovery-phrase-new.txt',
    downloadNewPhraseBtn: 'Télécharger la nouvelle phrase (.txt)',
    confirmNewPhraseChecklist: 'J’ai téléchargé et sauvegardé ma nouvelle phrase de 12 mots hors ligne.',
    confirmAndUnlockBtn: 'Confirmer et déverrouiller',
    protectedFooter: 'Protégé par scrypt + anti-rejeu TOTP',
    loadingAuth: 'Chargement de l’authentification…',
    verifyEmailTitle: 'Vérifiez votre e-mail',
    verifyEmailDescPrefix: 'Un lien de vérification a été envoyé à',
    verifyEmailDescSuffix: 'Cliquez dessus puis actualisez votre statut ci-dessous.',
    notVerifiedYet: 'E-mail non vérifié. Vérifiez votre boîte de réception.',
    verificationResent: 'E-mail de vérification renvoyé.',
    iveVerifiedBtn: 'J’ai vérifié mon e-mail',
    resendVerificationBtn: 'Renvoyer l’e-mail',
    checkingSecurity: 'Vérification de la sécurité du compte…',
    serviceUnreachable: 'Service d’authentification inaccessible',
    serviceUnreachableDesc: 'Assurez-vous que le serveur fonctionne puis réessayez.',
    retry: 'Réessayer',
    ownerDashboard: 'Tableau de bord propriétaire / admin',
    userAccount: 'Compte utilisateur',
    sessionTimeout: 'Expiration :',
    hoursUnit: 'heures',
    methodLabel: 'Méthode :',
    verifiedFallback: 'vérifié',
    expiresLabel: 'Expire à',
    lockBtn: 'Verrouiller',
    signOutBtn: 'Déconnexion',
    roleLabel: 'Rôle (Vérifié serveur)',
    roleOwner: 'Propriétaire / Admin',
    roleUser: 'Utilisateur standard',
    passkeysEnrolled: 'Passkeys enregistrées',
    recoveryCodesLeft: 'Codes restants',
    ownerVerifiedHeading: 'Statut propriétaire vérifié',
    ownerAuthVia: 'Authentifié via',
    phishingResistant: 'Anti-phishing :',
    yesPasskey: 'Oui (Passkey)',
    noTotp: 'Non (TOTP/Code)',
    storageBackend: 'Stockage :',
    securitySettingsTitle: 'Paramètres de sécurité',
    passkeysHeading: 'Passkeys',
    deviceLabelPlaceholder: 'Nom de l’appareil',
    registerPasskeyBtn: 'Enregistrer une Passkey',
    addedPrefix: 'Ajoutée le',
    removeLabel: 'Supprimer',
    rotatePhraseTitle: 'Changer la phrase de récupération',
    currentFingerprint: 'Empreinte actuelle :',
    genNewPhraseBtn: 'Générer une nouvelle phrase',
    saveTxtBtn: 'Enregistrer .txt',
    confirmRotationBtn: 'Confirmer',
    recoveryCodesTitle: 'Codes de récupération',
    totpPlaceholder: 'TOTP 6 chiffres',
    regenerateBtn: 'Régénérer',
    downloadTxtBtn: 'Télécharger .txt',
    activeSessionTitle: 'Contrôle des sessions actives',
    activeSessionDesc: 'Révoquez immédiatement toutes les sessions actives sur chaque appareil.',
    signOutAllBtn: 'Déconnecter toutes les sessions',
    msgPasskeyAdded: 'Passkey enregistrée avec succès.',
    msgPasskeyRemoved: 'Passkey supprimée.',
    msgCodesRegen: 'Nouveaux codes générés. Téléchargez-les maintenant.',
    msgPhraseRotated: 'Phrase remplacée. Les autres sessions ont été révoquées.',
    openAuthenticatorLinkBtn: 'Ouvrir dans Google Authenticator',
    copySetupKeyBtn: 'Copier la clé',
    copiedSetupKeyBtn: 'Copiée',
    ownerSetupBadge: 'Configuration MFA propriétaire (foundersphinx@gmail.com)',
    rotateTotpTitle: 'Changer Google Authenticator',
    rotateTotpDesc:
      'Générez un nouveau QR code et lien Google Authenticator avec votre phrase de 12 mots et code actuel.',
    startRotateTotpBtn: 'Générer un nouveau QR et lien',
    confirmRotateTotpBtn: 'Vérifier et lier',
    currentPhrasePlaceholder: 'Phrase de récupération actuelle (12 mots)',
    newTotpPlaceholder: 'Nouveau code à 6 chiffres',
    msgTotpRotated: 'Google Authenticator mis à jour. Les autres sessions ont été révoquées.',
  },
};

export function localizeFirebaseAuthError(
  lang: LanguageCode,
  code: string | null,
  fallbackMessage: string | null
): string | null {
  if (!code && !fallbackMessage) return null;
  const strings = AUTH_UI_I18N[lang];
  switch (code) {
    case 'auth/popup-blocked':
      return strings.errPopupBlocked;
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return strings.errPopupClosed;
    case 'auth/unauthorized-domain':
      return strings.errUnauthorizedDomain;
    case 'auth/network-request-failed':
      return strings.errNetwork;
    default:
      return fallbackMessage || strings.errGenericGoogle;
  }
}

export const EXPLORER_UI_I18N: Record<
  LanguageCode,
  { queryType: string; liveNode: string; integrationReady: string }
> = {
  en: { queryType: 'Query Type:', liveNode: 'Live Node', integrationReady: 'Integration Ready' },
  id: { queryType: 'Jenis Kueri:', liveNode: 'Node Aktif', integrationReady: 'Siap Integrasi' },
  zh: { queryType: '查询类型：', liveNode: '在线节点', integrationReady: '就绪待接' },
  es: { queryType: 'Tipo de consulta:', liveNode: 'Nodo activo', integrationReady: 'Listo para integrar' },
  fr: { queryType: 'Type de requête :', liveNode: 'Nœud actif', integrationReady: 'Prêt à intégrer' },
};

export const GENESIS_STATUS_I18N: Record<LanguageCode, Record<string, string>> = {
  en: {},
  id: {
    'SPHINX Foundation': 'Yayasan SPHINX',
    'Development Fund': 'Dana Pengembangan',
    'Public ICO Pool': 'Pool ICO Publik',
    'Public ICO (Planned Round)': 'ICO Publik (Rencana)',
    'Co-Founders (4)': 'Pendiri Bersama (4)',
    Contributors: 'Kontributor',
    'sale status to be announced (Ecosystem Reserve)': '0% Terjual (Cadangan Ekosistem)',
    '25% Allocated to Rounds / 75% Kept': '25% Dialokasikan / 75% Disimpan',
    '50% Allocated to Sales / 50% Kept': '50% Dialokasikan / 50% Disimpan',
    'Planned (Phase 3)': 'Direncanakan (Fase 3)',
    '10.5% Allocated / 89.5% Vesting': '10,5% Dialokasikan / 89,5% Vesting',
    '16.7% Allocated / 83.3% Kept': '16,7% Dialokasikan / 83,3% Disimpan',
  },
  zh: {
    'SPHINX Foundation': 'SPHINX 基金会',
    'Development Fund': '开发基金',
    'Public ICO Pool': '公开 ICO 池',
    'Public ICO (Planned Round)': '公开 ICO（规划轮）',
    'Co-Founders (4)': '联合创始人 (4)',
    Contributors: '贡献者',
    'sale status to be announced (Ecosystem Reserve)': '0% 已售（生态储备）',
    '25% Allocated to Rounds / 75% Kept': '25% 已分配 / 75% 保留',
    '50% Allocated to Sales / 50% Kept': '50% 已分配 / 50% 保留',
    'Planned (Phase 3)': '规划中（阶段 3）',
    '10.5% Allocated / 89.5% Vesting': '10.5% 已分配 / 89.5% 锁仓归属',
    '16.7% Allocated / 83.3% Kept': '16.7% 已分配 / 83.3% 保留',
  },
  es: {
    'SPHINX Foundation': 'Fundación SPHINX',
    'Development Fund': 'Fondo de desarrollo',
    'Public ICO Pool': 'Fondo ICO público',
    'Public ICO (Planned Round)': 'ICO público (Planificado)',
    'Co-Founders (4)': 'Cofundadores (4)',
    Contributors: 'Colaboradores',
    'sale status to be announced (Ecosystem Reserve)': '0% Vendido (Reserva)',
    '25% Allocated to Rounds / 75% Kept': '25% Asignado / 75% Reservado',
    '50% Allocated to Sales / 50% Kept': '50% Asignado / 50% Reservado',
    'Planned (Phase 3)': 'Planificado (Fase 3)',
    '10.5% Allocated / 89.5% Vesting': '10,5% Asignado / 89,5% Vesting',
    '16.7% Allocated / 83.3% Kept': '16,7% Asignado / 83,3% Reservado',
  },
  fr: {
    'SPHINX Foundation': 'Fondation SPHINX',
    'Development Fund': 'Fonds de développement',
    'Public ICO Pool': 'Réserve ICO publique',
    'Public ICO (Planned Round)': 'ICO publique (Prévue)',
    'Co-Founders (4)': 'Cofondateurs (4)',
    Contributors: 'Contributeurs',
    'sale status to be announced (Ecosystem Reserve)': '0 % Vendu (Réserve)',
    '25% Allocated to Rounds / 75% Kept': '25 % Alloué / 75 % Conservé',
    '50% Allocated to Sales / 50% Kept': '50 % Alloué / 50 % Conservé',
    'Planned (Phase 3)': 'Prévu (Phase 3)',
    '10.5% Allocated / 89.5% Vesting': '10,5 % Alloué / 89,5 % Vesting',
    '16.7% Allocated / 83.3% Kept': '16,7 % Alloué / 83,3 % Conservé',
  },
};

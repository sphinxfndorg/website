import type { LanguageCode } from '../context/LanguageContext';

export interface ProtocolPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  readWhitepaper: string;
  inspectArchitecture: string;
  visionLabel: string;
  visionTitle: string;
  visionBody: string;
  missionLabel: string;
  missionTitle: string;
  missionBody: string;
  challengesHeading: string;
  pillarPrefix: string;
}

export const PROTOCOL_PAGE_I18N: Record<LanguageCode, ProtocolPageTranslation> = {
  en: {
    metaTitle: 'Protocol Vision & Design Principles | Sphinx Protocol',
    metaDescription:
      'Explore the vision, design principles, and cryptographic foundations of Sphinx Protocol for post-quantum digital sovereignty.',
    eyebrow: 'Protocol Overview',
    title: 'Privacy Mathematically Enforced. Ownership Cryptographically Proven.',
    subtitle:
      'Sphinx Protocol is an open-source Go blockchain infrastructure designed to protect identity, digital authorship, and financial sovereignty in a landscape shaped by generative AI and emerging quantum computing capabilities.',
    readWhitepaper: 'Read Whitepaper',
    inspectArchitecture: 'Inspect Architecture',
    visionLabel: 'Vision',
    visionTitle: 'An Open Internet Where Every Digital Asset Carries Verifiable Proof',
    visionBody:
      'Whether an asset is currency, photography, video, legal documentation, or an identity claim, it should carry a cryptographic fingerprint that cannot be forged or replicated—proving authorship and ownership without relying on centralized platforms.',
    missionLabel: 'Mission',
    missionTitle: 'Post-Quantum Defense Built in the Open',
    missionBody:
      'A face can be synthesized, a voice cloned, and a visual signature imitated. Yet a valid post-quantum signature anchored to a self-custodial key cannot be fabricated without access to the private key. Defense of human digital identity must remain open-source under the MIT License.',
    challengesHeading: 'Core Challenges & Protocol Pillars',
    pillarPrefix: 'Pillar',
  },
  id: {
    metaTitle: 'Visi Protokol & Prinsip Desain | Sphinx Protocol',
    metaDescription:
      'Jelajahi visi, prinsip desain, dan fondasi kriptografi Sphinx Protocol untuk kedaulatan digital pasca-kuantum.',
    eyebrow: 'Ringkasan Protokol',
    title: 'Privasi Ditegakkan Secara Matematis. Kepemilikan Terbukti Secara Kriptografis.',
    subtitle:
      'Sphinx Protocol adalah infrastruktur blockchain Go sumber terbuka yang dirancang untuk melindungi identitas, kepenulisan digital, dan kedaulatan finansial di tengah perkembangan AI generatif dan komputasi kuantum.',
    readWhitepaper: 'Baca Whitepaper',
    inspectArchitecture: 'Tinjau Arsitektur',
    visionLabel: 'Visi',
    visionTitle: 'Internet Terbuka Tempat Setiap Aset Digital Memiliki Bukti Terverifikasi',
    visionBody:
      'Baik berupa mata uang, foto, video, dokumen hukum, maupun klaim identitas, setiap aset harus membawa sidik jari kriptografis yang tidak dapat dipalsukan—membuktikan kepenulisan dan kepemilikan tanpa bergantung pada platform terpusat.',
    missionLabel: 'Misi',
    missionTitle: 'Pertahanan Pasca-Kuantum yang Dibangun Secara Terbuka',
    missionBody:
      'Wajah dapat disintesis, suara dapat dikloning, dan tanda tangan visual dapat ditiru. Namun tanda tangan pasca-kuantum yang terikat pada kunci mandiri tidak dapat dipalsukan tanpa kunci privatnya. Perlindungan identitas digital manusia harus tetap sumber terbuka di bawah Lisensi MIT.',
    challengesHeading: 'Tantangan Utama & Pilar Protokol',
    pillarPrefix: 'Pilar',
  },
  zh: {
    metaTitle: '协议愿景与设计原则 | Sphinx Protocol',
    metaDescription: '探索 Sphinx 协议在后量子数字主权领域的愿景、设计原则与密码学基础。',
    eyebrow: '协议概览',
    title: '以数学强制保障隐私。以密码学确证所有权。',
    subtitle:
      'Sphinx Protocol 是一套开源 Go 区块链基础设施，旨在生成式 AI 与新兴量子计算迅速发展的时代保护身份、数字创作归属与金融主权。',
    readWhitepaper: '阅读白皮书',
    inspectArchitecture: '查看架构',
    visionLabel: '愿景',
    visionTitle: '让每一项数字资产都具备可验证证明的开放互联网',
    visionBody:
      '无论是货币、摄影作品、视频、法律文件还是身份声明，都应携带不可伪造、不可复制的密码学指纹——无需依赖中心化平台即可证明创作归属与所有权。',
    missionLabel: '使命',
    missionTitle: '以开放协作构建后量子防御',
    missionBody:
      '人脸可以合成、声音可以克隆、视觉签名可以模仿，但绑定到自托管密钥的有效后量子签名若无私钥绝不可能伪造。人类数字身份的防御必须在 MIT 许可证下保持开源。',
    challengesHeading: '核心挑战与协议支柱',
    pillarPrefix: '支柱',
  },
  es: {
    metaTitle: 'Visión del Protocolo y Principios | Sphinx Protocol',
    metaDescription:
      'Explora la visión, los principios de diseño y los fundamentos criptográficos de Sphinx Protocol para la soberanía digital poscuántica.',
    eyebrow: 'Resumen del Protocolo',
    title: 'Privacidad Aplicada Matemáticamente. Propiedad Probada Criptográficamente.',
    subtitle:
      'Sphinx Protocol es una infraestructura blockchain de código abierto en Go diseñada para proteger la identidad, la autoría digital y la soberanía financiera frente a la IA generativa y la computación cuántica.',
    readWhitepaper: 'Leer Whitepaper',
    inspectArchitecture: 'Inspeccionar Arquitectura',
    visionLabel: 'Visión',
    visionTitle: 'Un Internet Abierto Donde Cada Activo Digital Lleva Prueba Verificable',
    visionBody:
      'Ya sea moneda, fotografía, video, documentación legal o identidad, todo activo debe portar una huella criptográfica infalsificable que demuestre autoría y propiedad sin plataformas centralizadas.',
    missionLabel: 'Misión',
    missionTitle: 'Defensa Poscuántica Construida en Abierto',
    missionBody:
      'Un rostro puede sintetizarse y una voz clonarse, pero una firma poscuántica vinculada a una clave autocustodiada no puede fabricarse sin la clave privada. Esta defensa debe seguir siendo código abierto bajo licencia MIT.',
    challengesHeading: 'Desafíos Centrales y Pilares del Protocolo',
    pillarPrefix: 'Pilar',
  },
  fr: {
    metaTitle: 'Vision du Protocole et Principes | Sphinx Protocol',
    metaDescription:
      'Découvrez la vision, les principes de conception et les fondations cryptographiques de Sphinx Protocol pour la souveraineté numérique post-quantique.',
    eyebrow: 'Aperçu du Protocole',
    title: 'Confidentialité Mathématique. Propriété Prouvée Cryptographiquement.',
    subtitle:
      'Sphinx Protocol est une infrastructure blockchain open-source en Go conçue pour protéger l’identité, la paternité numérique et la souveraineté financière face à l’IA générative et à l’informatique quantique.',
    readWhitepaper: 'Lire le Livre Blanc',
    inspectArchitecture: 'Explorer l’Architecture',
    visionLabel: 'Vision',
    visionTitle: 'Un Internet Ouvert Où Chaque Actif Numérique Porte une Preuve Vérifiable',
    visionBody:
      'Qu’il s’agisse de monnaie, photo, vidéo, document juridique ou identité, chaque actif doit porter une empreinte cryptographique infalsifiable prouvant paternité et propriété sans plateforme centralisée.',
    missionLabel: 'Mission',
    missionTitle: 'Défense Post-Quantique Bâtie en Open Source',
    missionBody:
      'Un visage peut être synthétisé et une voix clonée, mais une signature post-quantique liée à une clé auto-hébergée est impossible à forger sans la clé privée. Cette protection doit rester open-source sous licence MIT.',
    challengesHeading: 'Défis Clés et Piliers du Protocole',
    pillarPrefix: 'Pilier',
  },
};

export interface CryptoPrimitiveTranslation {
  name: string;
  tag: string;
  description: string;
  status: string;
}

export interface TechnologyPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  inspectRepo: string;
  stackHeading: string;
  stackSubtitle: string;
  primitivesHeading: string;
  primitives: CryptoPrimitiveTranslation[];
}

export const TECHNOLOGY_PAGE_I18N: Record<LanguageCode, TechnologyPageTranslation> = {
  en: {
    metaTitle: 'Technology & Architecture | Sphinx Protocol',
    metaDescription:
      'Inspect the Sphinx Protocol Go architecture: PBFT consensus, non-RSA class-group VDF, SPHINCS+, Kyber768 + X25519 hybrid KEM, and SpxHash.',
    eyebrow: 'Technical Architecture',
    title: 'Post-Quantum Cryptography & Consensus Stack',
    subtitle:
      'Sphinx Protocol is engineered in Go with modular networking, deterministic PBFT replication, non-RSA VDF leader election, and hash-based post-quantum primitives.',
    inspectRepo: 'Inspect Go Repository',
    stackHeading: 'Interactive 8-Layer Protocol Stack',
    stackSubtitle:
      'Select or hover over any layer below to inspect its documented responsibilities and current engineering status.',
    primitivesHeading: 'Cryptographic & Consensus Primitives',
    primitives: [
      {
        name: 'PBFT Consensus Engine',
        tag: 'BFT · 2/3 Supermajority Quorum',
        description:
          'Byzantine Fault Tolerant state machine replication executing Prepare and Commit phases with deterministic finality and O(n²) validator messaging.',
        status: 'Implemented (Phase 0)',
      },
      {
        name: 'VDF-Randomness',
        tag: 'Non-RSA Class-Group VDF',
        description:
          'Verifiable Delay Function without RSA trusted setup ceremonies, supplying unpredictable stake-weighted randomness for validator leader election.',
        status: 'Implemented (Phase 0)',
      },
      {
        name: 'SPHINCS+ Signatures',
        tag: 'Stateless Hash-Based · 128-bit PQ',
        description:
          'Stateless hash-based digital signatures whose security relies solely on collision and preimage resistance rather than lattice or elliptic-curve hardness.',
        status: 'Implemented (Phase 0)',
      },
      {
        name: 'Kyber768 + X25519 KEM',
        tag: 'Hybrid Key Encapsulation',
        description:
          'Combines NIST-selected Kyber768 with classical X25519 key exchange for dual-layer confidentiality across peer and end-to-end encrypted channels.',
        status: 'Implemented (Phase 0)',
      },
      {
        name: 'SpxHash Function',
        tag: 'SHAKE256 + SHA-512/256',
        description:
          'Hybrid cryptographic hash construction yielding 128+128 bits of combined security margin under Grover’s algorithm.',
        status: 'Implemented (Phase 0)',
      },
      {
        name: 'SVM OP Stack & ZK Extensions',
        tag: 'Execution & Privacy Roadmap',
        description:
          'Core SVM OP stack execution implemented in Phase 0, with smart contract compiler, STARK/SNARK proofs, MultiSig, and FHE modules in Phase 1.',
        status: 'Core Implemented · Tooling In Development',
      },
    ],
  },
  id: {
    metaTitle: 'Teknologi & Arsitektur | Sphinx Protocol',
    metaDescription:
      'Tinjau arsitektur Go Sphinx Protocol: konsensus PBFT, VDF class-group non-RSA, SPHINCS+, KEM hibrida Kyber768 + X25519, dan SpxHash.',
    eyebrow: 'Arsitektur Teknis',
    title: 'Tumpukan Kriptografi Pasca-Kuantum & Konsensus',
    subtitle:
      'Sphinx Protocol dibangun dengan bahasa Go menggunakan jaringan modular, replikasi PBFT deterministik, pemilihan pemimpin VDF non-RSA, dan primitif pasca-kuantum berbasis hash.',
    inspectRepo: 'Tinjau Repositori Go',
    stackHeading: 'Tumpukan Protokol 8-Lapisan Interaktif',
    stackSubtitle:
      'Pilih atau arahkan kursor ke lapisan mana pun di bawah ini untuk melihat tanggung jawab dan status pengembangannya.',
    primitivesHeading: 'Primitif Kriptografi & Konsensus',
    primitives: [
      {
        name: 'Mesin Konsensus PBFT',
        tag: 'BFT · Kuorum Supermayoritas 2/3',
        description:
          'Replikasi state machine Byzantine Fault Tolerant yang menjalankan fase Prepare dan Commit dengan finalitas deterministik dan pesan validator O(n²).',
        status: 'Diimplementasikan (Fase 0)',
      },
      {
        name: 'Keacakan VDF',
        tag: 'VDF Class-Group Non-RSA',
        description:
          'Verifiable Delay Function tanpa upacara trusted setup RSA, menghasilkan keacakan berbobot stake yang tak terduga untuk pemilihan pemimpin validator.',
        status: 'Diimplementasikan (Fase 0)',
      },
      {
        name: 'Tanda Tangan SPHINCS+',
        tag: 'Berbasis Hash Tanpa State · 128-bit PQ',
        description:
          'Tanda tangan digital berbasis hash tanpa state yang keamanannya hanya bergantung pada ketahanan tabrakan dan preimage, bukan kurva eliptik.',
        status: 'Diimplementasikan (Fase 0)',
      },
      {
        name: 'Kyber768 + X25519 KEM',
        tag: 'Enkapsulasi Kunci Hibrida',
        description:
          'Menggabungkan Kyber768 pilihan NIST dengan pertukaran kunci X25519 klasik untuk kerahasiaan dua lapis di kanal terenkripsi ujung-ke-ujung.',
        status: 'Diimplementasikan (Fase 0)',
      },
      {
        name: 'Fungsi SpxHash',
        tag: 'SHAKE256 + SHA-512/256',
        description:
          'Konstruksi hash kriptografis hibrida yang memberikan margin keamanan gabungan 128+128 bit terhadap algoritma Grover.',
        status: 'Diimplementasikan (Fase 0)',
      },
      {
        name: 'SVM OP Stack & Ekstensi ZK',
        tag: 'Peta Jalan Eksekusi & Privasi',
        description:
          'Eksekusi inti SVM OP stack telah selesai pada Fase 0, disertai kompiler kontrak pintar, bukti STARK/SNARK, MultiSig, dan modul FHE di Fase 1.',
        status: 'Inti Selesai · Perangkat dalam Pengembangan',
      },
    ],
  },
  zh: {
    metaTitle: '技术与架构 | Sphinx Protocol',
    metaDescription: '查看 Sphinx 协议 Go 架构：PBFT 共识、非 RSA 类群 VDF、SPHINCS+、Kyber768 + X25519 混合 KEM 与 SpxHash。',
    eyebrow: '技术架构',
    title: '后量子密码学与共识技术栈',
    subtitle: 'Sphinx Protocol 采用 Go 语言工程化实现，具备模块化网络、确定性 PBFT 复制、非 RSA VDF 领导者选举及基于哈希的后量子原语。',
    inspectRepo: '查看 Go 代码仓库',
    stackHeading: '交互式 8 层协议栈',
    stackSubtitle: '点击或悬停下方任意层级，查看其职责说明与当前工程进展。',
    primitivesHeading: '密码学与共识原语',
    primitives: [
      {
        name: 'PBFT 共识引擎',
        tag: 'BFT · 2/3 绝对多数法定人数',
        description: '执行 Prepare 与 Commit 两阶段的拜占庭容错状态机复制，具备确定性最终性与 O(n²) 验证者通信。',
        status: '已实现（阶段 0）',
      },
      {
        name: 'VDF 随机性',
        tag: '非 RSA 类群 VDF',
        description: '无需 RSA 可信初始化仪式的可验证延迟函数，为验证者领导选举提供不可预测的质押加权随机数。',
        status: '已实现（阶段 0）',
      },
      {
        name: 'SPHINCS+ 签名',
        tag: '无状态哈希签名 · 128 位后量子安全',
        description: '无状态基于哈希的数字签名，其安全性仅依赖抗碰撞与抗前像性，不依赖格或椭圆曲线假设。',
        status: '已实现（阶段 0）',
      },
      {
        name: 'Kyber768 + X25519 KEM',
        tag: '混合密钥封装',
        description: '将 NIST 选定的 Kyber768 与经典 X25519 密钥交换结合，为点对点及端到端加密通道提供双层机密性。',
        status: '已实现（阶段 0）',
      },
      {
        name: 'SpxHash 哈希函数',
        tag: 'SHAKE256 + SHA-512/256',
        description: '混合密码学哈希结构，在 Grover 算法威胁下提供 128+128 位的组合安全边际。',
        status: '已实现（阶段 0）',
      },
      {
        name: 'SVM OP 栈与零知识扩展',
        tag: '执行与隐私路线图',
        description: '阶段 0 已实现核心 SVM OP 栈执行引擎，阶段 1 正在开发智能合约编译器、STARK/SNARK、MultiSig 与 FHE 模块。',
        status: '核心已实现 · 工具开发中',
      },
    ],
  },
  es: {
    metaTitle: 'Tecnología y Arquitectura | Sphinx Protocol',
    metaDescription:
      'Inspecciona la arquitectura Go de Sphinx Protocol: consenso PBFT, VDF sin RSA, SPHINCS+, KEM híbrido Kyber768 + X25519 y SpxHash.',
    eyebrow: 'Arquitectura Técnica',
    title: 'Pila de Criptografía Poscuántica y Consenso',
    subtitle:
      'Sphinx Protocol está desarrollado en Go con redes modulares, replicación PBFT determinista, elección de líderes VDF sin RSA y primitivas basadas en hash.',
    inspectRepo: 'Inspeccionar Repositorio Go',
    stackHeading: 'Pila Interactiva de 8 Capas',
    stackSubtitle:
      'Selecciona o pasa el cursor sobre cualquier capa para revisar sus responsabilidades y estado de ingeniería.',
    primitivesHeading: 'Primitivas Criptográficas y de Consenso',
    primitives: [
      {
        name: 'Motor de Consenso PBFT',
        tag: 'BFT · Quórum 2/3',
        description:
          'Replicación tolerante a fallos bizantinos con fases Prepare y Commit, finalidad determinista y mensajería O(n²).',
        status: 'Implementado (Fase 0)',
      },
      {
        name: 'Aleatoriedad VDF',
        tag: 'VDF de Grupo de Clases sin RSA',
        description:
          'Función de Retardo Verificable sin ceremonia de configuración confiable RSA para selección impredecible de líderes.',
        status: 'Implementado (Fase 0)',
      },
      {
        name: 'Firmas SPHINCS+',
        tag: 'Basadas en Hash · 128-bit PQ',
        description:
          'Firmas digitales sin estado cuya seguridad depende únicamente de resistencia a colisiones y preimagen.',
        status: 'Implementado (Fase 0)',
      },
      {
        name: 'Kyber768 + X25519 KEM',
        tag: 'Encapsulación Híbrida de Claves',
        description:
          'Combina Kyber768 (NIST) con X25519 clásico para confidencialidad de doble capa en canales cifrados de extremo a extremo.',
        status: 'Implementado (Fase 0)',
      },
      {
        name: 'Función SpxHash',
        tag: 'SHAKE256 + SHA-512/256',
        description:
          'Construcción hash híbrida que aporta un margen combinado de 128+128 bits frente al algoritmo de Grover.',
        status: 'Implementado (Fase 0)',
      },
      {
        name: 'SVM OP Stack y Extensiones ZK',
        tag: 'Hoja de Ruta de Ejecución y Privacidad',
        description:
          'Ejecución central SVM OP implementada en Fase 0, con compilador, pruebas STARK/SNARK, MultiSig y FHE en Fase 1.',
        status: 'Núcleo Implementado · Herramientas en Desarrollo',
      },
    ],
  },
  fr: {
    metaTitle: 'Technologie et Architecture | Sphinx Protocol',
    metaDescription:
      'Explorez l’architecture Go de Sphinx Protocol : consensus PBFT, VDF sans RSA, SPHINCS+, KEM hybride Kyber768 + X25519 et SpxHash.',
    eyebrow: 'Architecture Technique',
    title: 'Pile Cryptographique Post-Quantique & Consensus',
    subtitle:
      'Sphinx Protocol est conçu en Go avec mise en réseau modulaire, réplication PBFT déterministe, VDF sans RSA et primitives post-quantiques basées sur le hachage.',
    inspectRepo: 'Inspecter le Dépôt Go',
    stackHeading: 'Pile Protocolaire Interactive à 8 Couches',
    stackSubtitle:
      'Sélectionnez ou survolez une couche pour consulter ses responsabilités et son avancement.',
    primitivesHeading: 'Primitives Cryptographiques et de Consensus',
    primitives: [
      {
        name: 'Moteur de Consensus PBFT',
        tag: 'BFT · Quorum 2/3',
        description:
          'Réplication tolérante aux fautes byzantines avec phases Prepare et Commit, finalité déterministe et messagerie O(n²).',
        status: 'Implémenté (Phase 0)',
      },
      {
        name: 'Aléa VDF',
        tag: 'VDF de Groupe de Classes sans RSA',
        description:
          'Fonction à Délai Vérifiable sans cérémonie de confiance RSA fournissant un aléa imprévisible pour l’élection des validateurs.',
        status: 'Implémenté (Phase 0)',
      },
      {
        name: 'Signatures SPHINCS+',
        tag: 'Sans État · 128 bits PQ',
        description:
          'Signatures numériques basées sur le hachage dont la sécurité repose uniquement sur la résistance aux collisions.',
        status: 'Implémenté (Phase 0)',
      },
      {
        name: 'Kyber768 + X25519 KEM',
        tag: 'Encapsulation Hybride de Clés',
        description:
          'Combine Kyber768 (NIST) et X25519 classique pour une confidentialité à double couche sur les canaux chiffrés.',
        status: 'Implémenté (Phase 0)',
      },
      {
        name: 'Fonction SpxHash',
        tag: 'SHAKE256 + SHA-512/256',
        description:
          'Construction de hachage hybride offrant une marge de sécurité combinée de 128+128 bits face à l’algorithme de Grover.',
        status: 'Implémenté (Phase 0)',
      },
      {
        name: 'SVM OP Stack & Extensions ZK',
        tag: 'Feuille de Route Exécution & Confidentialité',
        description:
          'Exécution SVM OP implémentée en Phase 0, avec compilateur, preuves STARK/SNARK, MultiSig et FHE en Phase 1.',
        status: 'Noyau Implémenté · Outils en Développement',
      },
    ],
  },
};

export interface SpifCapabilityTranslation {
  title: string;
  summary: string;
  individualUse?: string;
  businessUse?: string;
  developerUse?: string;
}

export interface SpifPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  capabilitiesTitle: string;
  capabilitiesSubtitle: string;
  tabs: Record<'all' | 'individual' | 'business' | 'developer', string>;
  roleLabels: Record<'individual' | 'business' | 'developer', string>;
  capabilities: Record<string, SpifCapabilityTranslation>;
}

export const SPIF_PAGE_I18N: Record<LanguageCode, SpifPageTranslation> = {
  en: {
    metaTitle: 'SPIF & Universal Sovereign Identity | Sphinx Protocol',
    metaDescription:
      'Learn how SPIF addresses bind digital assets, authorship, private messaging, and authentication to post-quantum cryptographic keys.',
    eyebrow: 'Universal Sovereign Identity (USI)',
    title: 'Your Identity. Your Ownership. Your Sovereignty.',
    subtitle:
      'SPIF (Sphinx Protocol Identity Fingerprint) extends cryptographic ownership beyond currency transfers—providing an unforgeable format for raw file signatures, encrypted storage, private messaging, and passwordless authentication.',
    capabilitiesTitle: 'What You Can Do With a Self-Custodial Key',
    capabilitiesSubtitle:
      'Filter documented capabilities across individual, business, and developer workflows. Note that wallet, SDK, and on-chain registry tooling are in Phase 1/5 development.',
    tabs: { all: 'All', individual: 'Individual', business: 'Business', developer: 'Developer' },
    roleLabels: { individual: 'Individual', business: 'Business', developer: 'Developer' },
    capabilities: {},
  },
  id: {
    metaTitle: 'SPIF & Identitas Berdaulat Universal | Sphinx Protocol',
    metaDescription:
      'Pelajari cara alamat SPIF mengikat aset digital, kepenulisan, pesan privat, dan autentikasi ke kunci kriptografi pasca-kuantum.',
    eyebrow: 'Identitas Berdaulat Universal (USI)',
    title: 'Identitas Anda. Kepemilikan Anda. Kedaulatan Anda.',
    subtitle:
      'SPIF (Sphinx Protocol Identity Fingerprint) memperluas kepemilikan kriptografis melampaui transfer mata uang—menghadirkan format anti-pemalsuan untuk penandatanganan berkas mentah, penyimpanan terenkripsi, pesan privat, dan autentikasi tanpa kata sandi.',
    capabilitiesTitle: 'Hal yang Dapat Dilakukan dengan Kunci Mandiri',
    capabilitiesSubtitle:
      'Saring kapabilitas terdokumentasi di alur kerja individu, bisnis, dan pengembang. Perlu dicatat bahwa dompet, SDK, dan registri on-chain sedang dalam pengembangan Fase 1/5.',
    tabs: { all: 'Semua', individual: 'Individu', business: 'Bisnis', developer: 'Pengembang' },
    roleLabels: { individual: 'Individu', business: 'Bisnis', developer: 'Pengembang' },
    capabilities: {
      '01': {
        title: 'Tandatangani & Transfer SPX',
        summary:
          'Gunakan kunci pasca-kuantum untuk menandatangani dan memverifikasi transfer SPX peer-to-peer tanpa perantara, tertambat ke brankas atau dompet SPIF Anda.',
        individualUse: 'Kirim SPX langsung ke alamat SPIF mana pun dengan transaksi bertanda tangan yang diverifikasi konsensus.',
        businessUse: 'Otomatiskan penggajian, penyelesaian vendor, dan pencairan on-chain yang dapat diaudit.',
      },
      '02': {
        title: 'Tandatangani Aset Digital Apa Pun',
        summary:
          'Sematkan tanda tangan pasca-kuantum ke berkas mentah—JPEG, PNG, PDF, DOCX, MOV, MP4—mengikat kepenulisan dan asal langsung ke alamat SPIF Anda.',
        individualUse: 'Kreator menandatangani media asli saat dibuat untuk membuktikan kepenulisan melawan sintesis AI.',
        businessUse: 'Tandatangani perjanjian hukum, faktur, dan dokumen kepatuhan dengan bukti pasca-kuantum anti-ubah.',
      },
      '03': {
        title: 'Enkripsi & Lindungi Data Lokal',
        summary:
          'Enkripsi berkas lokal, arsip, dan basis data dengan kunci pasca-kuantum agar payload dapat disimpan di cloud atau media luring dengan asumsi zero-trust.',
        individualUse: 'Enkripsi rekam medis, arsip finansial, dan media pribadi tanpa mempercayai penyedia penyimpanan.',
        businessUse: 'Lindungi kode sumber hak milik, data klien, dan kekayaan intelektual untuk kerahasiaan jangka panjang.',
      },
      '04': {
        title: 'Pesan Privat Ujung-ke-Ujung',
        summary:
          'Bertukar pesan terenkripsi dengan kunci publik penerima melalui KEM Hibrida Kyber768 + X25519 sehingga hanya kunci privat tujuan yang dapat mendekripsi.',
        individualUse: 'Berkomunikasi secara privat dengan jurnalis, penasihat hukum, atau keluarga tanpa paparan teks biasa.',
        businessUse: 'Lakukan komunikasi eksekutif, M&A, dan mitra yang rahasia dengan kerahasiaan pasca-kuantum.',
      },
      '05': {
        title: 'Kontrak & Tokenisasi',
        summary:
          'Sebarkan kontrak pintar di Sphinx Chain melalui SVM OP stack untuk membangun token, NFT, dan perjanjian otomatis yang diamankan tanda tangan pasca-kuantum.',
        businessUse: 'Tokenisasi ekuitas, komoditas, atau alur perbendaharaan terprogram dengan penyelesaian terverifikasi.',
        developerUse: 'Bangun dan jalankan aplikasi terdesentralisasi serta registri aset di runtime L1 pasca-kuantum.',
      },
      '06': {
        title: 'Identitas Terdesentralisasi',
        summary:
          'Lakukan autentikasi lintas aplikasi menggunakan tanda tangan kriptografis dan bukti tanpa pengetahuan (ZK) tanpa kata sandi atau perantara identitas terpusat.',
        individualUse: 'Akses layanan yang kompatibel dengan SPIF menggunakan satu kredensial mandiri.',
        businessUse: 'Terapkan autentikasi karyawan dan pelanggan tanpa kata sandi untuk mengurangi risiko pencurian kredensial.',
        developerUse: 'Integrasikan verifikasi berbasis tanda tangan dan alur masuk ZK melalui Sphinx SDK.',
      },
    },
  },
  zh: {
    metaTitle: 'SPIF 与通用主权身份 | Sphinx Protocol',
    metaDescription: '了解 SPIF 地址如何将数字资产、创作归属、私密消息与无密码认证绑定至后量子密码学密钥。',
    eyebrow: '通用主权身份 (USI)',
    title: '你的身份，你的资产，你的主权。',
    subtitle:
      'SPIF（Sphinx 协议身份指纹）将密码学所有权延伸至货币转账之外——为原始文件签名、加密存储、私密通信和无密码认证提供不可伪造的格式。',
    capabilitiesTitle: '使用自托管密钥可实现的能力',
    capabilitiesSubtitle:
      '按个人、企业与开发者场景筛选已记录能力。请注意，钱包、SDK 与链上注册表工具处于阶段 1/5 开发中。',
    tabs: { all: '全部', individual: '个人', business: '企业', developer: '开发者' },
    roleLabels: { individual: '个人', business: '企业', developer: '开发者' },
    capabilities: {
      '01': {
        title: '签名与转账 SPX',
        summary: '使用后量子密钥签名并验证点对点 SPX 转账，无需中介，直接锚定您的 SPIF 保险库或钱包。',
        individualUse: '直接向任意 SPIF 地址发送由共识验证的签名 SPX 交易。',
        businessUse: '自动化薪资发放、供应商结算以及可审计的链上拨付。',
      },
      '02': {
        title: '签署任意数字资产',
        summary: '为 JPEG、PNG、PDF、DOCX、MOV、MP4 等原始文件附加后量子签名，将创作归属直接绑定至您的 SPIF 地址。',
        individualUse: '创作者在作品生成时签名以确立真实归属，抵御 AI 伪造。',
        businessUse: '以防篡改的后量子证明签署法律合同、发票与合规文件。',
      },
      '03': {
        title: '加密与保护本地数据',
        summary: '使用后量子密钥加密本地文件、档案与数据库，在零信任前提下安全存放在任意云端或离线介质。',
        individualUse: '加密医疗记录、财务档案和个人媒体，无需信任存储提供商。',
        businessUse: '保护专有源代码、客户记录与知识产权的长期机密性。',
      },
      '04': {
        title: '端到端私密消息',
        summary: '通过 Kyber768 + X25519 混合 KEM 使用接收方公钥加密消息，确保仅对应私钥可解密。',
        individualUse: '与记者、法律顾问或家人私密沟通，不暴露任何明文。',
        businessUse: '为高管沟通、并购及合作伙伴往来提供后量子前向保密通信。',
      },
      '05': {
        title: '智能合约与资产代币化',
        summary: '通过 SVM OP 栈在 Sphinx Chain 上部署智能合约，构建受后量子签名保护的同质化代币、NFT 与自动化协议。',
        businessUse: '将股权、大宗商品或可编程资金流代币化并实现可验证结算。',
        developerUse: '在后量子 L1 运行时上构建和部署去中心化应用及资产注册表。',
      },
      '06': {
        title: '去中心化身份认证',
        summary: '跨应用使用密码学签名与零知识证明进行身份认证，无需密码或中心化身份代理。',
        individualUse: '使用单一自托管凭证访问所有兼容 SPIF 的服务。',
        businessUse: '部署无密码员工与客户认证流程，大幅降低凭证窃取风险。',
        developerUse: '通过 Sphinx SDK 集成基于签名与零知识证明的登录流程。',
      },
    },
  },
  es: {
    metaTitle: 'SPIF e Identidad Soberana Universal | Sphinx Protocol',
    metaDescription:
      'Aprende cómo SPIF vincula activos digitales, autoría, mensajería privada y autenticación con claves poscuánticas.',
    eyebrow: 'Identidad Soberana Universal (USI)',
    title: 'Tu Identidad. Tu Propiedad. Tu Soberanía.',
    subtitle:
      'SPIF extiende la propiedad criptográfica más allá de transferencias monetarias, brindando un formato infalsificable para firmas de archivos, almacenamiento cifrado, mensajería privada y autenticación sin contraseñas.',
    capabilitiesTitle: 'Qué Puedes Hacer con una Clave Autocustodiada',
    capabilitiesSubtitle:
      'Filtra capacidades por flujos individuales, empresariales y de desarrollador. Cartera, SDK y registro on-chain están en desarrollo (Fase 1/5).',
    tabs: { all: 'Todo', individual: 'Individual', business: 'Empresa', developer: 'Desarrollador' },
    roleLabels: { individual: 'Individual', business: 'Empresa', developer: 'Desarrollador' },
    capabilities: {
      '01': {
        title: 'Firmar y Transferir SPX',
        summary: 'Firma y verifica transferencias SPX P2P sin intermediarios con claves poscuánticas vinculadas a tu dirección SPIF.',
        individualUse: 'Envía SPX directamente a cualquier dirección SPIF con verificación por consenso.',
        businessUse: 'Automatiza nóminas, pagos a proveedores y desembolsos auditables on-chain.',
      },
      '02': {
        title: 'Firmar Cualquier Activo Digital',
        summary: 'Adjunta firmas poscuánticas a archivos JPEG, PNG, PDF, DOCX, MOV o MP4 para demostrar autoría y origen.',
        individualUse: 'Creadores firman obras originales al crearlas frente a suplantación con IA.',
        businessUse: 'Firma contratos legales, facturas y auditorías con pruebas poscuánticas inmutables.',
      },
      '03': {
        title: 'Cifrar y Proteger Datos Locales',
        summary: 'Cifra archivos, respaldos y bases de datos locales con claves poscuánticas bajo modelo zero-trust.',
        individualUse: 'Protege historiales médicos, finanzas y archivos personales sin confiar en la nube.',
        businessUse: 'Resguarda código fuente, datos de clientes y propiedad intelectual a largo plazo.',
      },
      '04': {
        title: 'Mensajería Privada E2E',
        summary: 'Intercambia mensajes cifrados con Kyber768 + X25519 para que solo la clave privada destinataria pueda leerlos.',
        individualUse: 'Comunícate de forma privada con periodistas, abogados o familiares.',
        businessUse: 'Protege comunicaciones ejecutivas y de socios con secreto poscuántico.',
      },
      '05': {
        title: 'Contratos y Tokenización',
        summary: 'Despliega contratos inteligentes en Sphinx Chain sobre SVM OP stack para tokens, NFTs y acuerdos verificables.',
        businessUse: 'Tokeniza activos o tesorerías programables con liquidación verificable.',
        developerUse: 'Desarrolla aplicaciones descentralizadas en un entorno L1 poscuántico.',
      },
      '06': {
        title: 'Identidad Descentralizada',
        summary: 'Autentícate mediante firmas criptográficas y pruebas ZK sin contraseñas ni proveedores centrales.',
        individualUse: 'Accede a servicios compatibles con SPIF con una sola credencial autocustodiada.',
        businessUse: 'Implementa acceso sin contraseñas para empleados y clientes.',
        developerUse: 'Integra inicio de sesión criptográfico y ZK con el SDK de Sphinx.',
      },
    },
  },
  fr: {
    metaTitle: 'SPIF & Identité Souveraine Universelle | Sphinx Protocol',
    metaDescription:
      'Découvrez comment SPIF associe actifs numériques, paternité, messagerie privée et authentification aux clés post-quantiques.',
    eyebrow: 'Identité Souveraine Universelle (USI)',
    title: 'Votre Identité. Votre Propriété. Votre Souveraineté.',
    subtitle:
      'SPIF étend la propriété cryptographique au-delà des transferts monétaires—offrant un format infalsifiable pour la signature de fichiers, le stockage chiffré, la messagerie privée et l’accès sans mot de passe.',
    capabilitiesTitle: 'Ce Que Permet une Clé Auto-Hébergée',
    capabilitiesSubtitle:
      'Filtrez les capacités selon les usages individuels, entreprise ou développeur. Le portefeuille, le SDK et le registre on-chain sont en Phase 1/5.',
    tabs: { all: 'Tout', individual: 'Individuel', business: 'Entreprise', developer: 'Développeur' },
    roleLabels: { individual: 'Individuel', business: 'Entreprise', developer: 'Développeur' },
    capabilities: {
      '01': {
        title: 'Signer et Transférer des SPX',
        summary: 'Signez et vérifiez des transferts SPX pair-à-pair sans intermédiaire avec des clés post-quantiques.',
        individualUse: 'Envoyez des SPX vers toute adresse SPIF avec vérification par consensus.',
        businessUse: 'Automatisez paie, règlements fournisseurs et décaissements auditables.',
      },
      '02': {
        title: 'Signer Tout Actif Numérique',
        summary: 'Liez des signatures post-quantiques aux fichiers JPEG, PNG, PDF, DOCX, MOV ou MP4 pour prouver l’origine.',
        individualUse: 'Les créateurs signent leurs œuvres dès la création contre l’usurpation par IA.',
        businessUse: 'Signez contrats, factures et documents réglementaires avec preuve infalsifiable.',
      },
      '03': {
        title: 'Chiffrer les Données Locales',
        summary: 'Chiffrez fichiers, archives et bases de données locales sous modèle zéro-confiance.',
        individualUse: 'Protégez dossiers médicaux et archives personnelles sans faire confiance au cloud.',
        businessUse: 'Sécurisez code source, dossiers clients et propriété intellectuelle durablement.',
      },
      '04': {
        title: 'Messagerie Privée de Bout en Bout',
        summary: 'Échangez des messages chiffrés via Kyber768 + X25519 lisibles uniquement par la clé privée du destinataire.',
        individualUse: 'Communiquez en toute confidentialité avec journalistes, juristes ou proches.',
        businessUse: 'Sécurisez les échanges stratégiques avec confidentialité post-quantique.',
      },
      '05': {
        title: 'Contrats & Tokenisation',
        summary: 'Déployez des contrats sur Sphinx Chain via SVM OP stack pour jetons, NFT et accords vérifiables.',
        businessUse: 'Tokenisez actifs ou flux de trésorerie programmables avec règlement auditable.',
        developerUse: 'Construisez des applications décentralisées sur un L1 post-quantique.',
      },
      '06': {
        title: 'Identité Décentralisée',
        summary: 'Authentifiez-vous par signature cryptographique et preuve ZK sans mot de passe ni tiers central.',
        individualUse: 'Accédez aux services SPIF avec un seul justificatif auto-hébergé.',
        businessUse: 'Déployez une authentification sans mot de passe pour équipes et clients.',
        developerUse: 'Intégrez l’authentification cryptographique et ZK via le SDK Sphinx.',
      },
    },
  },
};

export interface SecurityPageTranslation {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  assumptionsTitle: string;
  assumptionsBody: string;
  auditTitle: string;
  auditBody: string;
  reportTitle: string;
  reportBody: string;
  reportSteps: [string, string, string];
  contactBtn: string;
}

export const SECURITY_PAGE_I18N: Record<LanguageCode, SecurityPageTranslation> = {
  en: {
    metaTitle: 'Security & Vulnerability Disclosure | Sphinx Protocol',
    metaDescription:
      'Security posture, cryptographic assumptions, responsible vulnerability disclosure process, and audit status for Sphinx Protocol.',
    eyebrow: 'Security & Trust',
    title: 'Cryptographic Posture & Responsible Disclosure',
    subtitle:
      'Sphinx Protocol is engineered with conservative post-quantum primitives and open-source transparency. Independent third-party security audits are planned prior to Mainnet Genesis (Phase 4).',
    assumptionsTitle: 'Cryptographic Design Assumptions',
    assumptionsBody:
      'Sphinx employs SPHINCS+ stateless hash-based signatures, Kyber768 + X25519 hybrid key encapsulation, and SpxHash (SHAKE256 + SHA-512/256) to mitigate Shor-class and Grover-class quantum threat vectors. No cryptographic system is claimed to be infallible; all primitives remain open to peer review in the public repository.',
    auditTitle: 'Audit Status Transparency',
    auditBody:
      'Formal third-party security audits are scheduled during Phase 4 (Testnet) before Mainnet Genesis. The codebase is currently published under the MIT License for continuous open-source security inspection.',
    reportTitle: 'Reporting a Vulnerability',
    reportBody:
      'If you discover a security vulnerability in Sphinx Core, cryptographic libraries, or official web infrastructure, please report it privately before public disclosure:',
    reportSteps: [
      'Email detailed reproduction steps to',
      'Include affected module paths, commit hashes, or proof-of-concept details.',
      'Allow reasonable remediation time prior to publishing advisories.',
    ],
    contactBtn: 'Contact Security Team',
  },
  id: {
    metaTitle: 'Keamanan & Pengungkapan Kerentanan | Sphinx Protocol',
    metaDescription:
      'Postur keamanan, asumsi kriptografi, proses pengungkapan kerentanan yang bertanggung jawab, dan status audit Sphinx Protocol.',
    eyebrow: 'Keamanan & Kepercayaan',
    title: 'Postur Kriptografi & Pengungkapan Bertanggung Jawab',
    subtitle:
      'Sphinx Protocol dibangun dengan primitif pasca-kuantum konservatif dan transparansi sumber terbuka. Audit keamanan pihak ketiga independen dijadwalkan sebelum Mainnet Genesis (Fase 4).',
    assumptionsTitle: 'Asumsi Desain Kriptografi',
    assumptionsBody:
      'Sphinx menggunakan tanda tangan berbasis hash SPHINCS+, enkapsulasi kunci hibrida Kyber768 + X25519, serta SpxHash (SHAKE256 + SHA-512/256) untuk memitigasi ancaman kuantum kelas Shor dan Grover. Tidak ada sistem kriptografi yang diklaim kebal sepenuhnya; seluruh primitif terbuka untuk tinjauan sejawat di repositori publik.',
    auditTitle: 'Transparansi Status Audit',
    auditBody:
      'Audit keamanan resmi pihak ketiga dijadwalkan pada Fase 4 (Testnet) sebelum Mainnet Genesis. Basis kode saat ini diterbitkan di bawah Lisensi MIT agar dapat diaudit secara terbuka oleh komunitas.',
    reportTitle: 'Melaporkan Kerentanan',
    reportBody:
      'Jika Anda menemukan celah keamanan pada Sphinx Core, pustaka kriptografi, atau infrastruktur web resmi, harap laporkan secara privat sebelum pengungkapan publik:',
    reportSteps: [
      'Kirimkan langkah reproduksi terperinci ke email',
      'Sertakan jalur modul terdampak, hash commit, atau detail proof-of-concept.',
      'Berikan waktu perbaikan yang wajar sebelum mempublikasikan pemberitahuan kerentanan.',
    ],
    contactBtn: 'Hubungi Tim Keamanan',
  },
  zh: {
    metaTitle: '安全与漏洞披露 | Sphinx Protocol',
    metaDescription: 'Sphinx Protocol 的安全态势、密码学假设、负责任漏洞披露流程与审计状态。',
    eyebrow: '安全与信任',
    title: '密码学安全态势与负责任漏洞披露',
    subtitle:
      'Sphinx Protocol 采用稳健保守的后量子密码原语并坚持开源透明。第三方独立安全审计计划于主网创世前（阶段 4）开展。',
    assumptionsTitle: '密码学设计假设',
    assumptionsBody:
      'Sphinx 采用 SPHINCS+ 无状态哈希签名、Kyber768 + X25519 混合密钥封装以及 SpxHash（SHAKE256 + SHA-512/256），以抵御 Shor 与 Grover 等量子威胁向量。任何密码学系统均不宣称绝对无懈可击；所有原语均在公开仓库接受同行评审。',
    auditTitle: '审计状态透明度',
    auditBody:
      '正式第三方安全审计安排在阶段 4（测试网）主网创世之前。代码库目前基于 MIT 许可证公开发布，供社区持续进行开源安全审查。',
    reportTitle: '报告安全漏洞',
    reportBody: '如果您在 Sphinx Core、密码学库或官方 Web 基础设施中发现安全漏洞，请在公开披露前私密报告：',
    reportSteps: [
      '将详细复现步骤发送至',
      '附上受影响模块路径、Commit 哈希或概念验证（PoC）详情。',
      '在发布安全公告前留出合理的修复时间窗口。',
    ],
    contactBtn: '联系安全团队',
  },
  es: {
    metaTitle: 'Seguridad y Divulgación de Vulnerabilidades | Sphinx Protocol',
    metaDescription:
      'Postura de seguridad, supuestos criptográficos, divulgación responsable y estado de auditorías de Sphinx Protocol.',
    eyebrow: 'Seguridad y Confianza',
    title: 'Postura Criptográfica y Divulgación Responsable',
    subtitle:
      'Sphinx Protocol está diseñado con primitivas poscuánticas conservadoras y transparencia de código abierto. Las auditorías independientes están planificadas antes del Mainnet Genesis (Fase 4).',
    assumptionsTitle: 'Supuestos de Diseño Criptográfico',
    assumptionsBody:
      'Sphinx emplea firmas SPHINCS+, encapsulación híbrida Kyber768 + X25519 y SpxHash (SHAKE256 + SHA-512/256) para mitigar vectores cuánticos tipo Shor y Grover. Todas las primitivas permanecen abiertas a revisión pública en el repositorio.',
    auditTitle: 'Transparencia de Auditorías',
    auditBody:
      'Las auditorías formales de terceros están programadas durante la Fase 4 (Testnet) antes de Mainnet Genesis. El código está publicado bajo licencia MIT para revisión continua.',
    reportTitle: 'Reportar una Vulnerabilidad',
    reportBody:
      'Si descubres una vulnerabilidad en Sphinx Core, librerías criptográficas o infraestructura web oficial, repórtala de forma privada antes de hacerla pública:',
    reportSteps: [
      'Envía pasos detallados de reproducción a',
      'Incluye rutas afectadas, hashes de commit o prueba de concepto.',
      'Concede un plazo razonable de corrección antes de publicar avisos.',
    ],
    contactBtn: 'Contactar al Equipo de Seguridad',
  },
  fr: {
    metaTitle: 'Sécurité et Divulgation de Vulnérabilités | Sphinx Protocol',
    metaDescription:
      'Posture de sécurité, hypothèses cryptographiques, divulgation responsable et statut des audits de Sphinx Protocol.',
    eyebrow: 'Sécurité & Confiance',
    title: 'Posture Cryptographique & Divulgation Responsable',
    subtitle:
      'Sphinx Protocol repose sur des primitives post-quantiques éprouvées et une transparence open-source. Des audits indépendants sont prévus avant le Mainnet Genesis (Phase 4).',
    assumptionsTitle: 'Hypothèses de Conception Cryptographique',
    assumptionsBody:
      'Sphinx utilise les signatures SPHINCS+, l’encapsulation hybride Kyber768 + X25519 et SpxHash (SHAKE256 + SHA-512/256) contre les attaques quantiques de type Shor et Grover. Toutes les primitives sont ouvertes à l’examen dans le dépôt public.',
    auditTitle: 'Transparence sur les Audits',
    auditBody:
      'Des audits de sécurité formels sont planifiés durant la Phase 4 (Testnet) avant le lancement du Mainnet. Le code est publié sous licence MIT pour inspection continue.',
    reportTitle: 'Signaler une Vulnérabilité',
    reportBody:
      'Si vous découvrez une faille dans Sphinx Core, les bibliothèques cryptographiques ou l’infrastructure web officielle, merci de la signaler en privé avant toute publication :',
    reportSteps: [
      'Envoyez les étapes détaillées de reproduction à',
      'Incluez les chemins de modules concernés, commits ou preuves de concept.',
      'Accordez un délai raisonnable de correction avant publication d’avis.',
    ],
    contactBtn: 'Contacter l’Équipe Sécurité',
  },
};

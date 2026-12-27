import React, { createContext, useContext, useEffect, useState } from 'react';

export type LanguageCode = 'en' | 'id' | 'zh' | 'es' | 'fr';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  shortLabel: string;
  nativeName: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', label: 'English', shortLabel: 'EN', nativeName: 'English' },
  { code: 'id', label: 'Indonesian', shortLabel: 'ID', nativeName: 'Bahasa Indonesia' },
  { code: 'zh', label: 'Chinese', shortLabel: 'ZH', nativeName: '中文' },
  { code: 'es', label: 'Spanish', shortLabel: 'ES', nativeName: 'Español' },
  { code: 'fr', label: 'French', shortLabel: 'FR', nativeName: 'Français' },
];

export interface TranslationStrings {
  nav: {
    technology: string;
    ecosystem: string;
    resources: string;
    blog: string;
    github: string;
    explorer: string;
    signIn: string;
    joinWhitelist: string;
    language: string;
    protocolOverview: string;
    protocolOverviewDesc: string;
    protocolArchitecture: string;
    protocolArchitectureDesc: string;
    spifIdentity: string;
    spifIdentityDesc: string;
    securityCrypto: string;
    securityCryptoDesc: string;
    productsApps: string;
    productsAppsDesc: string;
    developerPortal: string;
    developerPortalDesc: string;
    roadmap: string;
    roadmapDesc: string;
    networkStatus: string;
    networkStatusDesc: string;
    spxTokenomics: string;
    spxTokenomicsDesc: string;
    walletVault: string;
    walletVaultDesc: string;
    blogBriefings: string;
    blogBriefingsDesc: string;
    docsWhitepaper: string;
    docsWhitepaperDesc: string;
    community: string;
    communityDesc: string;
    foundation: string;
    foundationDesc: string;
    githubRepo: string;
    githubRepoDesc: string;
    lightTheme: string;
    darkTheme: string;
  };
  hero: {
    title: string;
    subtitle: string;
    exploreProtocol: string;
    readWhitepaper: string;
    exploreTech: string;
    openExplorer: string;
    spifDemoLabel: string;
    spifInputLabel: string;
    spifOutputLabel: string;
  };
  statusStrip: {
    protocolStatus: string;
    networkStatus: string;
    checkingEndpoint: string;
    rpcConnected: string;
    preDevnet: string;
    latestBlock: string;
    awaitingDevnet: string;
    consensus: string;
    openSource: string;
    githubRepo: string;
  };
  home: {
    problemEyebrow: string;
    problemTitle: string;
    problemSubtitle: string;
    solutionEyebrow: string;
    solutionTitle: string;
    solutionSubtitle: string;
    spifEyebrow: string;
    spifTitle: string;
    spifSubtitle: string;
    exploreSpif: string;
    readDocs: string;
    archEyebrow: string;
    archTitle: string;
    archSubtitle: string;
    exploreArch: string;
    ecosystemEyebrow: string;
    ecosystemTitle: string;
    ecosystemSubtitle: string;
    viewEcosystem: string;
    explorerEyebrow: string;
    explorerTitle: string;
    explorerSubtitle: string;
    explorerPlaceholder: string;
    explorerLookup: string;
    explorerChecking: string;
    latestBlocks: string;
    latestBlocksDesc: string;
    addressLookup: string;
    addressLookupDesc: string;
    externalExplorer: string;
    roadmapEyebrow: string;
    roadmapTitle: string;
    roadmapSubtitle: string;
    viewRoadmap: string;
    spxEyebrow: string;
    spxTitle: string;
    spxSubtitle: string;
    maxSupply: string;
    genesisSupply: string;
    baseUnit: string;
    saleStatus: string;
    plannedPreMainnet: string;
    exploreSpx: string;
    disclosuresTerms: string;
    genesisDistTitle: string;
    allocationCol: string;
    amountCol: string;
    percentCol: string;
    statusCol: string;
    genesisNote: string;
    viewAllAllocations: string;
    foundationEyebrow: string;
    foundationTitle: string;
    foundationSubtitle: string;
    openResearch: string;
    openResearchDesc: string;
    transparentGov: string;
    transparentGovDesc: string;
    aboutFoundation: string;
    governance: string;
    transparency: string;
    resourcesEyebrow: string;
    resourcesTitle: string;
    filterAll: string;
    filterResearch: string;
    filterDevelopers: string;
    filterNetwork: string;
    filterCommunity: string;
    blogEyebrow: string;
    blogTitle: string;
    browseAllArticles: string;
    read: string;
    communityEyebrow: string;
    communityTitle: string;
    communitySubtitle: string;
    joinEcosystem: string;
    contributeSphinx: string;
    telegramSub: string;
    securityResearch: string;
    securityResearchSub: string;
  };
  footer: {
    tagline: string;
    protocolCol: string;
    vision: string;
    ecosystemCol: string;
    walletUsi: string;
    resourcesCol: string;
    whitepaper: string;
    documentation: string;
    foundationCol: string;
    mission: string;
    governance: string;
    transparency: string;
    contact: string;
    privacyPolicy: string;
    cookiePolicy: string;
    cookiePreferences: string;
    terms: string;
    security: string;
  };
  cookies: {
    title: string;
    body: string;
    findOutMore: string;
    cookiePolicy: string;
    privacyPolicy: string;
    andWord: string;
    essential: string;
    essentialDesc: string;
    analytics: string;
    analyticsDesc: string;
    functional: string;
    functionalDesc: string;
    marketing: string;
    marketingDesc: string;
    alwaysOn: string;
    optional: string;
    acceptAll: string;
    rejectOptional: string;
    customize: string;
    settingsTitle: string;
    closeSettings: string;
    savePreferences: string;
  };
  blog: {
    eyebrow: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    readBriefing: string;
    allBriefings: string;
    emptyState: string;
    notFoundTitle: string;
    notFoundBody: string;
    backToBlog: string;
  };
  auth: {
    userPortal: string;
    adminPortal: string;
    signIn: string;
    register: string;
    welcomeBack: string;
    createAccount: string;
    continueGoogle: string;
    forgotPassword: string;
    backToSignIn: string;
    stepOf: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    downloadPassphraseBtn: string;
    downloadPassphraseDone: string;
    passphraseWarning: string;
    passphraseChecklist: string;
    downloadCodesBtn: string;
    downloadCodesDone: string;
    codesWarning: string;
    codesChecklist: string;
    continueToTotp: string;
    verifyAndGenCodes: string;
    enterPortal: string;
    regeneratePhrase: string;
    signOut: string;
    wordlistLabel: string;
  };
}

const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: {
    nav: {
      technology: 'Technology',
      ecosystem: 'Ecosystem',
      resources: 'Resources',
      blog: 'Blog',
      github: 'GitHub',
      explorer: 'Explorer',
      signIn: 'Access',
      joinWhitelist: 'Join Whitelist',
      language: 'Language',
      protocolOverview: 'Protocol Overview',
      protocolOverviewDesc: 'The Sphinx protocol, its principles, and design goals',
      protocolArchitecture: 'Protocol Architecture',
      protocolArchitectureDesc: 'PBFT consensus, non-RSA VDF, and 8-layer stack',
      spifIdentity: 'SPIF Sovereign Identity',
      spifIdentityDesc: 'Universal identity format and verification flow',
      securityCrypto: 'Security & Cryptography',
      securityCryptoDesc: 'SPHINCS+, Kyber768 + X25519, and disclosure policy',
      productsApps: 'Products & Applications',
      productsAppsDesc: 'USI Desktop, SPIF Wallet, SDK, and contracts',
      developerPortal: 'Developer Portal',
      developerPortalDesc: 'SDK tooling, Go RPC adapters, and specs',
      roadmap: 'Roadmap',
      roadmapDesc: 'Phase 0 to Phase 6 protocol milestones',
      networkStatus: 'Network Status',
      networkStatusDesc: 'Network architecture, nodes, and operating status',
      spxTokenomics: 'SPX Coin Economics',
      spxTokenomicsDesc: 'Coin utility, allocation, and economics',
      walletVault: 'Wallet & Vault Releases',
      walletVaultDesc: 'macOS, Windows, Linux, Android & iOS builds with checksums',
      blogBriefings: 'Technical Blog & Briefings',
      blogBriefingsDesc: 'Deep dives on SPHINCS+, SpxHash, consensus, and ICO plan',
      docsWhitepaper: 'Documentation & Whitepaper',
      docsWhitepaperDesc: 'Research papers, SIPS, and node guides',
      community: 'Community',
      communityDesc: 'Telegram, X, and open-source contributor channels',
      foundation: 'Foundation',
      foundationDesc: 'The foundation’s mission, governance, and work',
      githubRepo: 'GitHub Repository',
      githubRepoDesc: 'Open-source Go implementation (MIT License)',
      lightTheme: 'Light Theme',
      darkTheme: 'Dark Theme',
    },
    hero: {
      title: 'Universal Sovereign Identity',
      subtitle:
        'A cryptographic tree of kindness for humanity — It forms a resilient shield for both personal and financial data crucial in a digital landscape where security threats constantly evolve.',
      exploreProtocol: 'Explore the Protocol',
      readWhitepaper: 'Read Whitepaper',
      exploreTech: 'Explore the Technology',
      openExplorer: 'Open Block Explorer',
      spifDemoLabel: 'SPIF Format Specification Demo',
      spifInputLabel: 'SPHINCS+ Public Key (Sample Input)',
      spifOutputLabel: 'SpxHash → SPIF Identity Address (32-Byte Grouped Hex)',
    },
    statusStrip: {
      protocolStatus: 'Protocol Status',
      networkStatus: 'Network Status',
      checkingEndpoint: 'Checking endpoint...',
      rpcConnected: 'RPC Connected',
      preDevnet: 'Pre-Devnet (Go Core)',
      latestBlock: 'Latest Block',
      awaitingDevnet: 'Awaiting Devnet',
      consensus: 'Consensus',
      openSource: 'Open Source',
      githubRepo: 'GitHub Repository',
    },
    home: {
      problemEyebrow: 'The Problem',
      problemTitle: 'Structural Threats to Digital Trust',
      problemSubtitle:
        'Legacy cryptographic assumptions, synthetic AI media, and platform-controlled custody expose identity and digital property to systemic failure.',
      solutionEyebrow: 'The Sphinx Solution',
      solutionTitle: 'Four Foundational Engineering Pillars',
      solutionSubtitle:
        'Privacy and ownership must be mathematically enforced across identity, communication, and ledger consensus—never left to institutional promises.',
      spifEyebrow: 'SPIF & Universal Sovereign Identity',
      spifTitle: 'Your Identity. Your Ownership. Your Sovereignty.',
      spifSubtitle:
        'SPIF is Sphinx Protocol’s cryptographic identity fingerprint specification—linking authorship, attribution, encrypted messaging, and asset custody to self-custodial post-quantum keys.',
      exploreSpif: 'Explore SPIF',
      readDocs: 'Read Technical Documentation',
      archEyebrow: 'Technology Architecture',
      archTitle: 'Layered Go Protocol Stack',
      archSubtitle:
        'Inspect each layer of Sphinx Chain—from Peer-to-Peer networking and PBFT + VDF consensus through SPHINCS+ cryptography and developer tooling.',
      exploreArch: 'Explore Technical Architecture',
      ecosystemEyebrow: 'Protocol Ecosystem',
      ecosystemTitle: 'Applications & Infrastructure Modules',
      ecosystemSubtitle:
        'Each ecosystem component displays its verified engineering status—distinguishing completed foundations from modules currently in development or research.',
      viewEcosystem: 'View Full Ecosystem Registry',
      explorerEyebrow: 'Blockchain Explorer',
      explorerTitle: 'Verify Blocks, Transactions & SPIF Identities',
      explorerSubtitle:
        'Integrate directly with a configured Sphinx Go RPC endpoint or connect to the external Sphinx Explorer portal. No synthetic block records are ever fabricated when an RPC node is offline.',
      explorerPlaceholder: 'Enter SPIF address, block height, or 64-char hash...',
      explorerLookup: 'Lookup',
      explorerChecking: 'Checking...',
      latestBlocks: 'Latest Blocks',
      latestBlocksDesc: 'Awaiting Devnet RPC connection (Phase 2)',
      addressLookup: 'Address Lookup',
      addressLookupDesc: 'Supports grouped SPIF 32-byte format validation',
      externalExplorer: 'External Explorer',
      roadmapEyebrow: 'Development Roadmap',
      roadmapTitle: 'Path from Protocol Core to Mainnet Genesis',
      roadmapSubtitle:
        'Milestones follow verified engineering stages—from completed Phase 0 Go core modules to active Phase 1 wallet/SDK tooling and planned Devnet, Testnet, and Mainnet launches.',
      viewRoadmap: 'View Full Roadmap',
      spxEyebrow: 'SPX Coin Economics',
      spxTitle: 'Native Utility & Supply Architecture',
      spxSubtitle:
        'SPX is the planned native utility coin of Sphinx Chain—powering validator staking, post-quantum transaction settlement, and on-chain SPIF identity registration. No public sale is currently active.',
      maxSupply: 'Maximum Supply',
      genesisSupply: 'Genesis Supply',
      baseUnit: 'Base Unit',
      saleStatus: 'Sale Status',
      plannedPreMainnet: 'Planned (Pre-Mainnet)',
      exploreSpx: 'Explore SPX Tokenomics',
      disclosuresTerms: 'Disclosures & Terms',
      genesisDistTitle: 'Genesis Supply Distribution (24.8% of Max Supply)',
      allocationCol: 'Allocation',
      amountCol: 'Amount (SPX)',
      percentCol: '% Genesis',
      statusCol: 'Status',
      genesisNote: 'Showing primary allocations. Remaining 75.2% mined post-genesis over 10+ years.',
      viewAllAllocations: 'View all 11 allocations',
      foundationEyebrow: 'Sphinx Foundation',
      foundationTitle: 'Building Open Infrastructure for a Sovereign Digital Future',
      foundationSubtitle:
        'The defense of human digital identity cannot be proprietary. Sphinx Foundation stewards open-source protocol development, post-quantum cryptography research, transparent reserve stewardship, and public participation under the MIT License.',
      openResearch: 'Open Research',
      openResearchDesc:
        'Advancing hash-based signatures, class-group VDFs, and sovereign identity standards.',
      transparentGov: 'Transparent Governance',
      transparentGovDesc:
        'Open GitHub proposals, auditable MIT codebases, and verifiable allocation policies.',
      aboutFoundation: 'About the Foundation',
      governance: 'Governance',
      transparency: 'Transparency',
      resourcesEyebrow: 'Technical Resources',
      resourcesTitle: 'Specifications, Repositories & Guides',
      filterAll: 'All',
      filterResearch: 'Research',
      filterDevelopers: 'Developers',
      filterNetwork: 'Network',
      filterCommunity: 'Community',
      blogEyebrow: 'Engineering & Research Notes',
      blogTitle: 'Latest Technical Briefings',
      browseAllArticles: 'Browse All Articles',
      read: 'Read',
      communityEyebrow: 'Open-Source Community',
      communityTitle: 'Collaborate on Post-Quantum Identity Infrastructure',
      communitySubtitle:
        'Audit the Go protocol source code, review cryptographic primitives, open technical issues, or join researchers and builders across official Sphinx channels.',
      joinEcosystem: 'Join the Ecosystem',
      contributeSphinx: 'Contribute to Sphinx',
      telegramSub: 'Official protocol community',
      securityResearch: 'Security & Research',
      securityResearchSub: 'Disclosure policy & review',
    },
    footer: {
      tagline: 'MIT Open Source · Go Implementation',
      protocolCol: 'Protocol',
      vision: 'Vision',
      ecosystemCol: 'Ecosystem',
      walletUsi: 'Wallet & USI',
      resourcesCol: 'Resources',
      whitepaper: 'Whitepaper',
      documentation: 'Documentation',
      foundationCol: 'Foundation',
      mission: 'Mission',
      governance: 'Governance',
      transparency: 'Transparency',
      contact: 'Contact',
      privacyPolicy: 'Privacy Policy',
      cookiePolicy: 'Cookie Policy',
      cookiePreferences: 'Cookie Preferences',
      terms: 'Terms',
      security: 'Security',
    },
    cookies: {
      title: 'Cookie Notice',
      body: 'This website uses cookies to offer you a better browsing experience.',
      findOutMore: 'Find out more on how we use cookies',
      cookiePolicy: 'Cookie Policy',
      privacyPolicy: 'Privacy Policy',
      andWord: 'and',
      essential: 'Essential',
      essentialDesc:
        'Always active for core navigation, theme state, language selection, and storing your consent choice.',
      analytics: 'Analytics',
      analyticsDesc:
        'Aggregated usage measurement (Google Analytics). Never loaded prior to consent.',
      functional: 'Functional',
      functionalDesc:
        'Remembers optional Explorer RPC endpoint preferences and documentation filters.',
      marketing: 'Marketing',
      marketingDesc:
        'Optional campaign attribution tags. Currently unused on core protocol documentation.',
      alwaysOn: 'Always On',
      optional: 'Optional',
      acceptAll: 'Accept',
      rejectOptional: 'Opt-out',
      customize: 'Details',
      settingsTitle: 'Cookie Details & Preferences',
      closeSettings: 'Close cookie details',
      savePreferences: 'Save Preferences',
    },
    blog: {
      eyebrow: 'Blog & Engineering Notes',
      title: 'Protocol Briefings & Cryptography Research',
      subtitle:
        'Version-controlled technical briefings published directly from the Sphinx repository covering post-quantum signatures, SPIF address design, PBFT consensus, and hybrid key encapsulation.',
      searchPlaceholder: 'Search articles...',
      readBriefing: 'Read Briefing',
      allBriefings: 'All Technical Briefings',
      emptyState: 'No articles match your current filter or search query.',
      notFoundTitle: 'Article Not Found',
      notFoundBody: 'The requested briefing could not be found in the repository.',
      backToBlog: 'Back to Blog',
    },
    auth: {
      userPortal: 'User Access',
      adminPortal: 'Owner / Admin',
      signIn: 'Sign In',
      register: 'Register',
      welcomeBack: 'Welcome back',
      createAccount: 'Create your account',
      continueGoogle: 'Continue with Google',
      forgotPassword: 'Forgot password?',
      backToSignIn: 'Back to sign in',
      stepOf: 'Account Security Setup · Step {step} of 3',
      step1Title: 'Save Your SIPS-0003 Passphrase',
      step2Title: 'Link Google Authenticator',
      step3Title: 'Download Recovery Codes',
      downloadPassphraseBtn: 'Download Passphrase (.txt)',
      downloadPassphraseDone: 'Downloaded sphinx-recovery-phrase.txt',
      passphraseWarning:
        'Important: Download this 12-word SIPS-0003 passphrase as a .txt file and store it offline. It is shown only once and cannot be recovered by the server.',
      passphraseChecklist:
        'I have manually downloaded sphinx-recovery-phrase.txt and saved it safely offline.',
      downloadCodesBtn: 'Download Recovery Codes (.txt)',
      downloadCodesDone: 'Downloaded sphinx-recovery-codes.txt',
      codesWarning:
        'Important: Save all 8 single-use recovery codes as a .txt file now. They are required if you lose your authenticator app or passphrase and will never be displayed again.',
      codesChecklist:
        'I have manually downloaded sphinx-recovery-codes.txt and stored it safely offline.',
      continueToTotp: 'Continue to Google Authenticator',
      verifyAndGenCodes: 'Verify & Generate Recovery Codes',
      enterPortal: 'Enter Portal',
      regeneratePhrase: 'Regenerate server phrase',
      signOut: 'Sign out',
      wordlistLabel: 'Wordlist:',
    },
  },
  id: {
    nav: {
      technology: 'Teknologi',
      ecosystem: 'Ekosistem',
      resources: 'Sumber Daya',
      blog: 'Blog',
      github: 'GitHub',
      explorer: 'Penjelajah',
      signIn: 'Akses',
      joinWhitelist: 'Gabung Whitelist',
      language: 'Bahasa',
      protocolOverview: 'Ringkasan Protokol',
      protocolOverviewDesc: 'Prinsip, visi, dan tujuan desain protokol Sphinx',
      protocolArchitecture: 'Arsitektur Protokol',
      protocolArchitectureDesc: 'Konsensus PBFT, VDF non-RSA, dan arsitektur 8 lapis',
      spifIdentity: 'Identitas Berdaulat SPIF',
      spifIdentityDesc: 'Format identitas universal dan alur verifikasi',
      securityCrypto: 'Keamanan & Kriptografi',
      securityCryptoDesc: 'SPHINCS+, Kyber768 + X25519, dan kebijakan keamanan',
      productsApps: 'Produk & Aplikasi',
      productsAppsDesc: 'USI Desktop, Dompet SPIF, SDK, dan kontrak',
      developerPortal: 'Portal Pengembang',
      developerPortalDesc: 'Perangkat SDK, adaptor Go RPC, dan spesifikasi',
      roadmap: 'Peta Jalan',
      roadmapDesc: 'Tahapan pengembangan protokol Fase 0 hingga Fase 6',
      networkStatus: 'Status Jaringan',
      networkStatusDesc: 'Arsitektur jaringan, node, dan status operasional',
      spxTokenomics: 'Ekonomi Koin SPX',
      spxTokenomicsDesc: 'Utilitas koin, alokasi, dan ekonomi',
      walletVault: 'Rilis Wallet & Vault',
      walletVaultDesc: 'Rilis macOS, Windows, Linux, Android & iOS dengan checksum',
      blogBriefings: 'Blog & Kajian Teknis',
      blogBriefingsDesc: 'Artikel mendalam tentang SPHINCS+, SpxHash, konsensus, dan rencana ICO',
      docsWhitepaper: 'Dokumentasi & Whitepaper',
      docsWhitepaperDesc: 'Makalah riset, SIPS, dan panduan node',
      community: 'Komunitas',
      communityDesc: 'Telegram, X, dan kanal kontributor sumber terbuka',
      foundation: 'Yayasan',
      foundationDesc: 'Misi, tata kelola, dan transparansi yayasan',
      githubRepo: 'Repositori GitHub',
      githubRepoDesc: 'Implementasi Go sumber terbuka (Lisensi MIT)',
      lightTheme: 'Tema Terang',
      darkTheme: 'Tema Gelap',
    },
    hero: {
      title: 'Identitas Berdaulat Universal',
      subtitle:
        'Pohon kriptografi kebaikan bagi kemanusiaan — Membentuk perisai tangguh bagi data pribadi dan keuangan yang sangat penting di lanskap digital saat ancaman keamanan terus berkembang.',
      exploreProtocol: 'Jelajahi Protokol',
      readWhitepaper: 'Baca Whitepaper',
      exploreTech: 'Jelajahi Teknologi',
      openExplorer: 'Buka Block Explorer',
      spifDemoLabel: 'Demo Spesifikasi Format SPIF',
      spifInputLabel: 'Kunci Publik SPHINCS+ (Contoh Input)',
      spifOutputLabel: 'SpxHash → Alamat Identitas SPIF (Hex 32-Byte)',
    },
    statusStrip: {
      protocolStatus: 'Status Protokol',
      networkStatus: 'Status Jaringan',
      checkingEndpoint: 'Memeriksa endpoint...',
      rpcConnected: 'RPC Terhubung',
      preDevnet: 'Pra-Devnet (Go Core)',
      latestBlock: 'Blok Terbaru',
      awaitingDevnet: 'Menunggu Devnet',
      consensus: 'Konsensus',
      openSource: 'Sumber Terbuka',
      githubRepo: 'Repositori GitHub',
    },
    home: {
      problemEyebrow: 'Permasalahan',
      problemTitle: 'Ancaman Struktural terhadap Kepercayaan Digital',
      problemSubtitle:
        'Asumsi kriptografi lama, media AI sintetis, dan kontrol platform terpusat membuat identitas serta aset digital rentan terhadap kegagalan sistemik.',
      solutionEyebrow: 'Solusi Sphinx',
      solutionTitle: 'Empat Pilar Rekayasa Utama',
      solutionSubtitle:
        'Privasi dan kepemilikan harus dijamin secara matematis pada lapisan identitas, komunikasi, dan konsensus buku besar—bukan sekadar janji institusi.',
      spifEyebrow: 'SPIF & Identitas Berdaulat Universal',
      spifTitle: 'Identitas Anda. Kepemilikan Anda. Kedaulatan Anda.',
      spifSubtitle:
        'SPIF adalah spesifikasi sidik jari identitas kriptografi Sphinx Protocol yang menghubungkan kepengarangan, pesan terenkripsi, dan penyimpanan aset ke kunci pasca-kuantum mandiri.',
      exploreSpif: 'Jelajahi SPIF',
      readDocs: 'Baca Dokumentasi Teknis',
      archEyebrow: 'Arsitektur Teknologi',
      archTitle: 'Tumpukan Protokol Go Berlapis',
      archSubtitle:
        'Pelajari setiap lapisan Sphinx Chain—mulai dari jaringan P2P dan konsensus PBFT + VDF hingga kriptografi SPHINCS+ dan alat pengembang.',
      exploreArch: 'Jelajahi Arsitektur Teknis',
      ecosystemEyebrow: 'Ekosistem Protokol',
      ecosystemTitle: 'Modul Aplikasi & Infrastruktur',
      ecosystemSubtitle:
        'Setiap komponen ekosistem menampilkan status rekayasa yang terverifikasi—membedakan modul yang selesai, sedang dikembangkan, dan dalam riset.',
      viewEcosystem: 'Lihat Semua Modul Ekosistem',
      explorerEyebrow: 'Penjelajah Blockchain',
      explorerTitle: 'Verifikasi Blok, Transaksi & Identitas SPIF',
      explorerSubtitle:
        'Terintegrasi langsung dengan endpoint Go RPC Sphinx atau portal Sphinx Explorer eksternal. Tidak ada data blok palsu saat node RPC sedang luring.',
      explorerPlaceholder: 'Masukkan alamat SPIF, tinggi blok, atau hash 64 karakter...',
      explorerLookup: 'Cari',
      explorerChecking: 'Memeriksa...',
      latestBlocks: 'Blok Terbaru',
      latestBlocksDesc: 'Menunggu koneksi RPC Devnet (Fase 2)',
      addressLookup: 'Pencarian Alamat',
      addressLookupDesc: 'Mendukung validasi format SPIF 32-byte berkelompok',
      externalExplorer: 'Penjelajah Eksternal',
      roadmapEyebrow: 'Peta Jalan Pengembangan',
      roadmapTitle: 'Jalur dari Inti Protokol ke Mainnet Genesis',
      roadmapSubtitle:
        'Tahapan mengikuti progres rekayasa nyata—dari modul inti Go Fase 0 hingga dompet/SDK Fase 1 serta rencana Devnet, Testnet, dan Mainnet.',
      viewRoadmap: 'Lihat Peta Jalan Lengkap',
      spxEyebrow: 'Ekonomi Koin SPX',
      spxTitle: 'Utilitas Native & Arsitektur Suplai',
      spxSubtitle:
        'SPX adalah koin utilitas native Sphinx Chain untuk staking validator, penyelesaian transaksi pasca-kuantum, dan registrasi identitas SPIF. Belum ada penjualan publik yang aktif.',
      maxSupply: 'Suplai Maksimum',
      genesisSupply: 'Suplai Genesis',
      baseUnit: 'Unit Dasar',
      saleStatus: 'Status Penjualan',
      plannedPreMainnet: 'Direncanakan (Pra-Mainnet)',
      exploreSpx: 'Jelajahi Tokenomik SPX',
      disclosuresTerms: 'Pengungkapan & Ketentuan',
      genesisDistTitle: 'Distribusi Suplai Genesis (24,8% dari Suplai Maks)',
      allocationCol: 'Alokasi',
      amountCol: 'Jumlah (SPX)',
      percentCol: '% Genesis',
      statusCol: 'Status',
      genesisNote: 'Menampilkan alokasi utama. Sisa 75,2% ditambang pasca-genesis selama 10+ tahun.',
      viewAllAllocations: 'Lihat semua 11 alokasi',
      foundationEyebrow: 'Yayasan Sphinx',
      foundationTitle: 'Membangun Infrastruktur Terbuka untuk Masa Depan Digital Berdaulat',
      foundationSubtitle:
        'Perlindungan identitas digital manusia tidak boleh tertutup. Yayasan Sphinx mengelola pengembangan protokol sumber terbuka, riset kriptografi pasca-kuantum, dan partisipasi publik berlisensi MIT.',
      openResearch: 'Riset Terbuka',
      openResearchDesc:
        'Mengembangkan tanda tangan berbasis hash, VDF class-group, dan standar identitas berdaulat.',
      transparentGov: 'Tata Kelola Transparan',
      transparentGovDesc:
        'Proposal GitHub terbuka, basis kode MIT yang dapat diaudit, dan kebijakan alokasi terverifikasi.',
      aboutFoundation: 'Tentang Yayasan',
      governance: 'Tata Kelola',
      transparency: 'Transparansi',
      resourcesEyebrow: 'Sumber Daya Teknis',
      resourcesTitle: 'Spesifikasi, Repositori & Panduan',
      filterAll: 'Semua',
      filterResearch: 'Riset',
      filterDevelopers: 'Pengembang',
      filterNetwork: 'Jaringan',
      filterCommunity: 'Komunitas',
      blogEyebrow: 'Catatan Rekayasa & Riset',
      blogTitle: 'Artikel Teknis Terbaru',
      browseAllArticles: 'Lihat Semua Artikel',
      read: 'Baca',
      communityEyebrow: 'Komunitas Sumber Terbuka',
      communityTitle: 'Berkolaborasi pada Infrastruktur Identitas Pasca-Kuantum',
      communitySubtitle:
        'Audit kode sumber protokol Go, tinjau primitif kriptografi, ajukan isu teknis, atau bergabunglah bersama peneliti dan pembangun di kanal resmi Sphinx.',
      joinEcosystem: 'Gabung ke Ekosistem',
      contributeSphinx: 'Kontribusi ke Sphinx',
      telegramSub: 'Komunitas resmi protokol',
      securityResearch: 'Keamanan & Riset',
      securityResearchSub: 'Kebijakan pengungkapan & tinjauan',
    },
    footer: {
      tagline: 'Sumber Terbuka MIT · Implementasi Go',
      protocolCol: 'Protokol',
      vision: 'Visi',
      ecosystemCol: 'Ekosistem',
      walletUsi: 'Dompet & USI',
      resourcesCol: 'Sumber Daya',
      whitepaper: 'Whitepaper',
      documentation: 'Dokumentasi',
      foundationCol: 'Yayasan',
      mission: 'Misi',
      governance: 'Tata Kelola',
      transparency: 'Transparansi',
      contact: 'Kontak',
      privacyPolicy: 'Kebijakan Privasi',
      cookiePolicy: 'Kebijakan Cookie',
      cookiePreferences: 'Preferensi Cookie',
      terms: 'Ketentuan',
      security: 'Keamanan',
    },
    cookies: {
      title: 'Pemberitahuan Cookie',
      body: 'Situs web ini menggunakan cookie untuk memberikan pengalaman penelusuran yang lebih baik.',
      findOutMore: 'Pelajari lebih lanjut cara kami menggunakan cookie',
      cookiePolicy: 'Kebijakan Cookie',
      privacyPolicy: 'Kebijakan Privasi',
      andWord: 'dan',
      essential: 'Esensial',
      essentialDesc:
        'Selalu aktif untuk navigasi inti, pengaturan tema, pilihan bahasa, dan menyimpan status persetujuan Anda.',
      analytics: 'Analitik',
      analyticsDesc:
        'Pengukuran penggunaan teragregasi (Google Analytics). Tidak pernah dimuat sebelum Anda menyetujuinya.',
      functional: 'Fungsional',
      functionalDesc:
        'Mengingat preferensi endpoint Go RPC Penjelajah dan filter dokumentasi opsional.',
      marketing: 'Pemasaran',
      marketingDesc:
        'Tag atribusi kampanye opsional. Saat ini tidak digunakan pada dokumentasi protokol inti.',
      alwaysOn: 'Selalu Aktif',
      optional: 'Opsional',
      acceptAll: 'Terima',
      rejectOptional: 'Tolak',
      customize: 'Detail',
      settingsTitle: 'Detail & Preferensi Cookie',
      closeSettings: 'Tutup detail cookie',
      savePreferences: 'Simpan Preferensi',
    },
    blog: {
      eyebrow: 'Blog & Catatan Teknik',
      title: 'Ringkasan Protokol & Riset Kriptografi',
      subtitle:
        'Artikel teknis yang dikelola langsung di dalam kode repositori Sphinx tentang tanda tangan pasca-kuantum, format alamat SPIF, konsensus PBFT, dan enkapsulasi kunci hibrida.',
      searchPlaceholder: 'Cari artikel...',
      readBriefing: 'Baca Artikel',
      allBriefings: 'Semua Artikel Teknis',
      emptyState: 'Tidak ada artikel yang cocok dengan filter atau pencarian Anda.',
      notFoundTitle: 'Artikel Tidak Ditemukan',
      notFoundBody: 'Artikel yang Anda cari tidak ditemukan di dalam repositori.',
      backToBlog: 'Kembali ke Blog',
    },
    auth: {
      userPortal: 'Akses Pengguna',
      adminPortal: 'Pemilik / Admin',
      signIn: 'Masuk',
      register: 'Daftar',
      welcomeBack: 'Selamat datang kembali',
      createAccount: 'Buat akun Anda',
      continueGoogle: 'Lanjutkan dengan Google',
      forgotPassword: 'Lupa kata sandi?',
      backToSignIn: 'Kembali ke halaman masuk',
      stepOf: 'Pengaturan Keamanan Akun · Langkah {step} dari 3',
      step1Title: 'Simpan Frasa Sandi SIPS-0003',
      step2Title: 'Hubungkan Google Authenticator',
      step3Title: 'Unduh Kode Pemulihan',
      downloadPassphraseBtn: 'Unduh Frasa Sandi (.txt)',
      downloadPassphraseDone: 'Berhasil diunduh: sphinx-recovery-phrase.txt',
      passphraseWarning:
        'Penting: Unduh 12 kata frasa sandi SIPS-0003 ini dalam format .txt dan simpan secara offline. Frasa ini hanya ditampilkan sekali dan tidak dapat dipulihkan oleh server.',
      passphraseChecklist:
        'Saya sudah mengunduh file sphinx-recovery-phrase.txt secara manual dan menyimpannya dengan aman secara offline.',
      downloadCodesBtn: 'Unduh Kode Pemulihan (.txt)',
      downloadCodesDone: 'Berhasil diunduh: sphinx-recovery-codes.txt',
      codesWarning:
        'Penting: Simpan semua 8 kode pemulihan sekali pakai ini dalam file .txt sekarang. Kode ini diperlukan jika Anda kehilangan aplikasi autentikator atau frasa sandi.',
      codesChecklist:
        'Saya sudah mengunduh file sphinx-recovery-codes.txt secara manual dan menyimpannya dengan aman secara offline.',
      continueToTotp: 'Lanjutkan ke Google Authenticator',
      verifyAndGenCodes: 'Verifikasi & Buat Kode Pemulihan',
      enterPortal: 'Masuk ke Portal',
      regeneratePhrase: 'Buat ulang frasa dari server',
      signOut: 'Keluar',
      wordlistLabel: 'Daftar kata:',
    },
  },
  zh: {
    nav: {
      technology: '技术',
      ecosystem: '生态',
      resources: '资源',
      blog: '博客',
      github: 'GitHub',
      explorer: '区块浏览器',
      signIn: '访问',
      joinWhitelist: '加入白名单',
      language: '语言',
      protocolOverview: '协议概览',
      protocolOverviewDesc: 'Sphinx 协议的核心原则与设计目标',
      protocolArchitecture: '协议架构',
      protocolArchitectureDesc: 'PBFT 共识、非 RSA VDF 与 8 层协议栈',
      spifIdentity: 'SPIF 主权身份',
      spifIdentityDesc: '通用身份指纹格式与验证流程',
      securityCrypto: '安全与密码学',
      securityCryptoDesc: 'SPHINCS+、Kyber768 + X25519 与漏洞披露政策',
      productsApps: '产品与应用',
      productsAppsDesc: 'USI 桌面端、SPIF 钱包、SDK 与合约',
      developerPortal: '开发者门户',
      developerPortalDesc: 'SDK 工具、Go RPC 适配器与规范',
      roadmap: '路线图',
      roadmapDesc: '从阶段 0 到阶段 6 的协议里程碑',
      networkStatus: '网络状态',
      networkStatusDesc: '网络架构、节点与运行状态',
      spxTokenomics: 'SPX 币经济学',
      spxTokenomicsDesc: '币用途、分配与经济模型',
      walletVault: '钱包与保险库版本',
      walletVaultDesc: '覆盖 macOS、Windows、Linux、Android 与 iOS 的客户端与校验和',
      blogBriefings: '技术博客与深度简报',
      blogBriefingsDesc: '关于 SPHINCS+、SpxHash、共识与 ICO 计划的深度解析',
      docsWhitepaper: '文档与白皮书',
      docsWhitepaperDesc: '研究论文、SIPS 与节点指南',
      community: '社区',
      communityDesc: 'Telegram、X 与开源贡献者渠道',
      foundation: '基金会',
      foundationDesc: '基金会的使命、治理与透明工作',
      githubRepo: 'GitHub 仓库',
      githubRepoDesc: '开源 Go 实现（MIT 许可）',
      lightTheme: '浅色主题',
      darkTheme: '深色主题',
    },
    hero: {
      title: '通用主权数字身份',
      subtitle:
        '为全人类栽下的善意密码学之树 — 在安全威胁不断演变的数字世界中，它为个人隐私与金融资产数据构筑坚韧可靠的防护屏障，成为守护未来数字身份与主权安全不可或缺的核心加密防线。',
      exploreProtocol: '探索协议',
      readWhitepaper: '阅读白皮书',
      exploreTech: '探索技术架构',
      openExplorer: '打开区块浏览器',
      spifDemoLabel: 'SPIF 格式规范演示',
      spifInputLabel: 'SPHINCS+ 公钥（示例输入）',
      spifOutputLabel: 'SpxHash → SPIF 身份地址（32 字节分组十六进制）',
    },
    statusStrip: {
      protocolStatus: '协议状态',
      networkStatus: '网络状态',
      checkingEndpoint: '正在检查节点...',
      rpcConnected: 'RPC 已连接',
      preDevnet: '预开发网（Go 核心）',
      latestBlock: '最新区块',
      awaitingDevnet: '等待开发网',
      consensus: '共识机制',
      openSource: '开源许可',
      githubRepo: 'GitHub 仓库',
    },
    home: {
      problemEyebrow: '核心问题',
      problemTitle: '数字信任面临的结构性威胁',
      problemSubtitle: '传统密码学假设、AI 合成媒体与平台托管模式，使身份与数字资产暴露于系统性风险之中。',
      solutionEyebrow: 'Sphinx 解决方案',
      solutionTitle: '四大核心工程支柱',
      solutionSubtitle: '隐私与所有权必须在身份、通信与账本共识层以数学方式保障，而非依赖机构承诺。',
      spifEyebrow: 'SPIF 与通用主权身份',
      spifTitle: '你的身份，你的所有权，你的主权。',
      spifSubtitle: 'SPIF 是 Sphinx 协议的密码学身份指纹规范，将署名、加密消息与资产托管绑定到自托管抗量子密钥。',
      exploreSpif: '探索 SPIF',
      readDocs: '阅读技术文档',
      archEyebrow: '技术架构',
      archTitle: '分层 Go 协议栈',
      archSubtitle: '浏览 Sphinx Chain 的每一层——从 P2P 网络与 PBFT + VDF 共识到 SPHINCS+ 密码学与开发工具。',
      exploreArch: '探索技术架构',
      ecosystemEyebrow: '协议生态',
      ecosystemTitle: '应用与基础设施模块',
      ecosystemSubtitle: '每个生态组件均标明经过验证的工程状态，清晰区分已完成、开发中与研究中的模块。',
      viewEcosystem: '查看完整生态目录',
      explorerEyebrow: '区块浏览器',
      explorerTitle: '验证区块、交易与 SPIF 身份',
      explorerSubtitle: '直接接入 Sphinx Go RPC 节点或跳转至外部浏览器。节点离线时绝不伪造区块数据。',
      explorerPlaceholder: '输入 SPIF 地址、区块高度或 64 位哈希...',
      explorerLookup: '查询',
      explorerChecking: '查询中...',
      latestBlocks: '最新区块',
      latestBlocksDesc: '等待开发网 RPC 连接（阶段 2）',
      addressLookup: '地址查询',
      addressLookupDesc: '支持 32 字节分组 SPIF 格式校验',
      externalExplorer: '外部浏览器',
      roadmapEyebrow: '发展路线图',
      roadmapTitle: '从核心协议到主网创世',
      roadmapSubtitle: '按已验证的工程阶段推进，从阶段 0 Go 核心到阶段 1 钱包/SDK，再到开发网、测试网与主网。',
      viewRoadmap: '查看完整路线图',
      spxEyebrow: 'SPX 代币经济',
      spxTitle: '原生实用性与供应架构',
      spxSubtitle: 'SPX 是 Sphinx Chain 规划中的原生实用代币，用于验证者质押、抗量子交易结算与链上身份注册。当前无公开发售。',
      maxSupply: '最大供应量',
      genesisSupply: '创世供应量',
      baseUnit: '基础单位',
      saleStatus: '销售状态',
      plannedPreMainnet: '规划中（主网前）',
      exploreSpx: '探索 SPX 代币经济',
      disclosuresTerms: '披露与条款',
      genesisDistTitle: '创世供应分配（占总供应量 24.8%）',
      allocationCol: '分配类别',
      amountCol: '数量 (SPX)',
      percentCol: '创世占比',
      statusCol: '状态',
      genesisNote: '展示主要分配项目，其余 75.2% 将在创世后 10 余年内逐步挖出。',
      viewAllAllocations: '查看全部 11 项分配',
      foundationEyebrow: 'Sphinx 基金会',
      foundationTitle: '为主权数字未来构建开放基础设施',
      foundationSubtitle: '人类数字身份的防御不能私有化。Sphinx 基金会在 MIT 许可下推动开源协议开发、抗量子密码学研究与透明治理。',
      openResearch: '开放研究',
      openResearchDesc: '推进基于哈希的签名、类群 VDF 与主权身份标准研究。',
      transparentGov: '透明治理',
      transparentGovDesc: '公开 GitHub 提案、可审计的 MIT 代码库与可验证分配政策。',
      aboutFoundation: '关于基金会',
      governance: '治理结构',
      transparency: '透明度',
      resourcesEyebrow: '技术资源',
      resourcesTitle: '规范、代码库与指南',
      filterAll: '全部',
      filterResearch: '研究',
      filterDevelopers: '开发者',
      filterNetwork: '网络',
      filterCommunity: '社区',
      blogEyebrow: '工程与研究笔记',
      blogTitle: '最新技术简报',
      browseAllArticles: '浏览全部文章',
      read: '阅读',
      communityEyebrow: '开源社区',
      communityTitle: '共建抗量子身份基础设施',
      communitySubtitle: '审计 Go 协议源码、评审密码学原语、提交技术问题，或加入 Sphinx 官方频道与研究者交流。',
      joinEcosystem: '加入生态',
      contributeSphinx: '参与贡献',
      telegramSub: '官方协议社区',
      securityResearch: '安全与研究',
      securityResearchSub: '披露政策与安全评审',
    },
    footer: {
      tagline: 'MIT 开源 · Go 语言实现',
      protocolCol: '协议',
      vision: '愿景',
      ecosystemCol: '生态',
      walletUsi: '钱包与 USI',
      resourcesCol: '资源',
      whitepaper: '白皮书',
      documentation: '文档',
      foundationCol: '基金会',
      mission: '使命',
      governance: '治理',
      transparency: '透明度',
      contact: '联系我们',
      privacyPolicy: '隐私政策',
      cookiePolicy: 'Cookie 政策',
      cookiePreferences: 'Cookie 偏好',
      terms: '条款',
      security: '安全',
    },
    cookies: {
      title: 'Cookie 通知',
      body: '本网站使用 Cookie 以为您提供更好的浏览体验。',
      findOutMore: '进一步了解我们如何使用 Cookie',
      cookiePolicy: 'Cookie 政策',
      privacyPolicy: '隐私政策',
      andWord: '与',
      essential: '必要',
      essentialDesc: '始终开启，用于核心导航、主题状态、语言选择及保存您的同意选择。',
      analytics: '分析',
      analyticsDesc: '汇总使用情况统计（Google Analytics）。未经您同意绝不会加载。',
      functional: '功能',
      functionalDesc: '记住可选的浏览器 RPC 端点偏好与文档筛选设置。',
      marketing: '营销',
      marketingDesc: '可选活动归因标签。目前核心协议文档未使用。',
      alwaysOn: '始终开启',
      optional: '可选',
      acceptAll: '接受',
      rejectOptional: '退出选择',
      customize: '详情',
      settingsTitle: 'Cookie 详情与偏好设置',
      closeSettings: '关闭 Cookie 详情',
      savePreferences: '保存偏好设置',
    },
    blog: {
      eyebrow: '博客与工程笔记',
      title: '协议简报与密码学研究',
      subtitle:
        '直接由 Sphinx 代码库维护发布的技术简报，涵盖抗量子签名、SPIF 地址规范、PBFT 共识与混合密钥封装。',
      searchPlaceholder: '搜索文章...',
      readBriefing: '阅读全文',
      allBriefings: '全部技术简报',
      emptyState: '没有符合当前筛选或搜索条件的文章。',
      notFoundTitle: '未找到文章',
      notFoundBody: '代码库中未找到请求的简报文章。',
      backToBlog: '返回博客',
    },
    auth: {
      userPortal: '用户入口',
      adminPortal: '所有者 / 管理员',
      signIn: '登录',
      register: '注册',
      welcomeBack: '欢迎回来',
      createAccount: '创建您的账户',
      continueGoogle: '使用 Google 继续',
      forgotPassword: '忘记密码？',
      backToSignIn: '返回登录',
      stepOf: '账户安全设置 · 第 {step} 步（共 3 步）',
      step1Title: '保存 SIPS-0003 助记词',
      step2Title: '绑定 Google 验证器',
      step3Title: '下载恢复码',
      downloadPassphraseBtn: '下载助记词 (.txt)',
      downloadPassphraseDone: '已下载 sphinx-recovery-phrase.txt',
      passphraseWarning: '重要提示：请将此 12 词 SIPS-0003 助记词下载为 .txt 并离线保存。它仅显示一次，服务器无法找回。',
      passphraseChecklist: '我已手动下载 sphinx-recovery-phrase.txt 并已安全离线保存。',
      downloadCodesBtn: '下载恢复码 (.txt)',
      downloadCodesDone: '已下载 sphinx-recovery-codes.txt',
      codesWarning: '重要提示：请立即将这 8 个一次性恢复码下载为 .txt 文件。丢失验证器或助记词时需要用到它们。',
      codesChecklist: '我已手动下载 sphinx-recovery-codes.txt 并已安全离线保存。',
      continueToTotp: '继续绑定 Google 验证器',
      verifyAndGenCodes: '验证并生成恢复码',
      enterPortal: '进入门户',
      regeneratePhrase: '由服务器重新生成',
      signOut: '退出登录',
      wordlistLabel: '词库：',
    },
  },
  es: {
    nav: {
      technology: 'Tecnología',
      ecosystem: 'Ecosistema',
      resources: 'Recursos',
      blog: 'Blog',
      github: 'GitHub',
      explorer: 'Explorador',
      signIn: 'Acceso',
      joinWhitelist: 'Unirse a la lista',
      language: 'Idioma',
      protocolOverview: 'Resumen del protocolo',
      protocolOverviewDesc: 'El protocolo Sphinx, sus principios y metas de diseño',
      protocolArchitecture: 'Arquitectura del protocolo',
      protocolArchitectureDesc: 'Consenso PBFT, VDF sin RSA y pila de 8 capas',
      spifIdentity: 'Identidad soberana SPIF',
      spifIdentityDesc: 'Formato universal de identidad y flujo de verificación',
      securityCrypto: 'Seguridad y criptografía',
      securityCryptoDesc: 'SPHINCS+, Kyber768 + X25519 y política de divulgación',
      productsApps: 'Productos y aplicaciones',
      productsAppsDesc: 'USI Desktop, Cartera SPIF, SDK y contratos',
      developerPortal: 'Portal de desarrolladores',
      developerPortalDesc: 'Herramientas SDK, adaptadores Go RPC y guías',
      roadmap: 'Hoja de ruta',
      roadmapDesc: 'Hitos del protocolo de la Fase 0 a la Fase 6',
      networkStatus: 'Estado de la red',
      networkStatusDesc: 'Arquitectura de red, nodos y estado operativo',
      spxTokenomics: 'Economía de Monedas SPX',
      spxTokenomicsDesc: 'Utilidad, asignación y economía de la moneda',
      walletVault: 'Versiones Wallet y Vault',
      walletVaultDesc: 'Builds para macOS, Windows, Linux, Android e iOS con sumas',
      blogBriefings: 'Blog Técnico e Informes',
      blogBriefingsDesc: 'Artículos sobre SPHINCS+, SpxHash, consenso y plan ICO',
      docsWhitepaper: 'Documentación y whitepaper',
      docsWhitepaperDesc: 'Artículos de investigación, SIPS y guías de nodo',
      community: 'Comunidad',
      communityDesc: 'Telegram, X y canales para colaboradores',
      foundation: 'Fundación',
      foundationDesc: 'Misión, gobernanza y labor de la fundación',
      githubRepo: 'Repositorio GitHub',
      githubRepoDesc: 'Implementación Go de código abierto (Licencia MIT)',
      lightTheme: 'Tema claro',
      darkTheme: 'Tema oscuro',
    },
    hero: {
      title: 'Identidad Soberana Universal',
      subtitle:
        'Un árbol criptográfico de bondad para la humanidad — Forma una barrera resiliente para los datos personales y financieros, esencial en un entorno digital con amenazas en evolución constante.',
      exploreProtocol: 'Explorar el protocolo',
      readWhitepaper: 'Leer whitepaper',
      exploreTech: 'Explorar la tecnología',
      openExplorer: 'Abrir explorador',
      spifDemoLabel: 'Demostración del formato SPIF',
      spifInputLabel: 'Clave pública SPHINCS+ (Entrada de ejemplo)',
      spifOutputLabel: 'SpxHash → Dirección SPIF (Hex agrupado de 32 bytes)',
    },
    statusStrip: {
      protocolStatus: 'Estado del protocolo',
      networkStatus: 'Estado de la red',
      checkingEndpoint: 'Comprobando nodo...',
      rpcConnected: 'RPC conectado',
      preDevnet: 'Pre-Devnet (Núcleo Go)',
      latestBlock: 'Último bloque',
      awaitingDevnet: 'Esperando Devnet',
      consensus: 'Consenso',
      openSource: 'Código abierto',
      githubRepo: 'Repositorio GitHub',
    },
    home: {
      problemEyebrow: 'El problema',
      problemTitle: 'Amenazas estructurales a la confianza digital',
      problemSubtitle: 'La criptografía heredada, la IA sintética y la custodia centralizada exponen la identidad y la propiedad digital a fallos sistémicos.',
      solutionEyebrow: 'La solución Sphinx',
      solutionTitle: 'Cuatro pilares de ingeniería',
      solutionSubtitle: 'La privacidad y la propiedad deben garantizarse matemáticamente en la identidad, la comunicación y el consenso.',
      spifEyebrow: 'SPIF e Identidad Soberana Universal',
      spifTitle: 'Tu identidad. Tu propiedad. Tu soberanía.',
      spifSubtitle: 'SPIF es la especificación criptográfica de huellas de identidad de Sphinx Protocol vinculada a claves poscuánticas de autocustodia.',
      exploreSpif: 'Explorar SPIF',
      readDocs: 'Leer documentación técnica',
      archEyebrow: 'Arquitectura tecnológica',
      archTitle: 'Pila de protocolo Go en capas',
      archSubtitle: 'Inspecciona cada capa de Sphinx Chain, desde red P2P y consenso PBFT + VDF hasta SPHINCS+.',
      exploreArch: 'Explorar arquitectura técnica',
      ecosystemEyebrow: 'Ecosistema del protocolo',
      ecosystemTitle: 'Módulos de aplicaciones e infraestructura',
      ecosystemSubtitle: 'Cada componente muestra su estado de ingeniería verificado.',
      viewEcosystem: 'Ver registro completo',
      explorerEyebrow: 'Explorador de bloques',
      explorerTitle: 'Verifica bloques, transacciones e identidades SPIF',
      explorerSubtitle: 'Conecta directamente con un nodo Go RPC de Sphinx o el explorador externo. Nunca se fabrican bloques falsos.',
      explorerPlaceholder: 'Ingresa dirección SPIF, altura de bloque o hash de 64 caracteres...',
      explorerLookup: 'Buscar',
      explorerChecking: 'Buscando...',
      latestBlocks: 'Últimos bloques',
      latestBlocksDesc: 'Esperando conexión RPC de Devnet (Fase 2)',
      addressLookup: 'Consulta de dirección',
      addressLookupDesc: 'Valida formato agrupado SPIF de 32 bytes',
      externalExplorer: 'Explorador externo',
      roadmapEyebrow: 'Hoja de ruta',
      roadmapTitle: 'Camino del núcleo del protocolo a Mainnet',
      roadmapSubtitle: 'Hitos verificados desde la Fase 0 hasta Devnet, Testnet y Mainnet.',
      viewRoadmap: 'Ver hoja de ruta completa',
      spxEyebrow: 'Economía de SPX',
      spxTitle: 'Utilidad nativa y arquitectura de suministro',
      spxSubtitle: 'SPX es la moneda de utilidad planificada de Sphinx Chain. No hay venta pública activa actualmente.',
      maxSupply: 'Suministro máximo',
      genesisSupply: 'Suministro génesis',
      baseUnit: 'Unidad base',
      saleStatus: 'Estado de venta',
      plannedPreMainnet: 'Planificado (Pre-Mainnet)',
      exploreSpx: 'Explorar tokenomics SPX',
      disclosuresTerms: 'Divulgaciones y términos',
      genesisDistTitle: 'Distribución génesis (24,8 % del máximo)',
      allocationCol: 'Asignación',
      amountCol: 'Cantidad (SPX)',
      percentCol: '% Génesis',
      statusCol: 'Estado',
      genesisNote: 'Mostrando asignaciones principales. El 75,2 % restante se mina durante más de 10 años.',
      viewAllAllocations: 'Ver las 11 asignaciones',
      foundationEyebrow: 'Fundación Sphinx',
      foundationTitle: 'Infraestructura abierta para un futuro digital soberano',
      foundationSubtitle: 'La Fundación Sphinx custodia el desarrollo abierto bajo licencia MIT, la investigación poscuántica y la gobernanza transparente.',
      openResearch: 'Investigación abierta',
      openResearchDesc: 'Firmas basadas en hash, VDF de grupo de clases y estándares soberanos.',
      transparentGov: 'Gobernanza transparente',
      transparentGovDesc: 'Propuestas abiertas en GitHub y código auditable bajo MIT.',
      aboutFoundation: 'Sobre la Fundación',
      governance: 'Gobernanza',
      transparency: 'Transparencia',
      resourcesEyebrow: 'Recursos técnicos',
      resourcesTitle: 'Especificaciones, repositorios y guías',
      filterAll: 'Todo',
      filterResearch: 'Investigación',
      filterDevelopers: 'Desarrolladores',
      filterNetwork: 'Red',
      filterCommunity: 'Comunidad',
      blogEyebrow: 'Notas de ingeniería e investigación',
      blogTitle: 'Últimos informes técnicos',
      browseAllArticles: 'Ver todos los artículos',
      read: 'Leer',
      communityEyebrow: 'Comunidad de código abierto',
      communityTitle: 'Colabora en infraestructura poscuántica',
      communitySubtitle: 'Audita el código fuente en Go, revisa la criptografía o únete a los canales oficiales.',
      joinEcosystem: 'Unirse al ecosistema',
      contributeSphinx: 'Contribuir a Sphinx',
      telegramSub: 'Comunidad oficial del protocolo',
      securityResearch: 'Seguridad e investigación',
      securityResearchSub: 'Política de divulgación',
    },
    footer: {
      tagline: 'Código abierto MIT · Implementación Go',
      protocolCol: 'Protocolo',
      vision: 'Visión',
      ecosystemCol: 'Ecosistema',
      walletUsi: 'Cartera y USI',
      resourcesCol: 'Recursos',
      whitepaper: 'Whitepaper',
      documentation: 'Documentación',
      foundationCol: 'Fundación',
      mission: 'Misión',
      governance: 'Gobernanza',
      transparency: 'Transparencia',
      contact: 'Contacto',
      privacyPolicy: 'Política de privacidad',
      cookiePolicy: 'Política de cookies',
      cookiePreferences: 'Preferencias de cookies',
      terms: 'Términos',
      security: 'Seguridad',
    },
    cookies: {
      title: 'Aviso de Cookies',
      body: 'Este sitio web utiliza cookies para ofrecerte una mejor experiencia de navegación.',
      findOutMore: 'Obtén más información sobre cómo usamos las cookies',
      cookiePolicy: 'Política de cookies',
      privacyPolicy: 'Política de privacidad',
      andWord: 'y',
      essential: 'Esenciales',
      essentialDesc:
        'Siempre activas para la navegación principal, estado del tema, idioma y guardar tu elección de consentimiento.',
      analytics: 'Analítica',
      analyticsDesc:
        'Medición de uso agregada (Google Analytics). Nunca se carga sin consentimiento previo.',
      functional: 'Funcional',
      functionalDesc:
        'Recuerda preferencias opcionales de endpoint RPC del Explorador y filtros de documentación.',
      marketing: 'Marketing',
      marketingDesc:
        'Etiquetas opcionales de atribución. Actualmente no utilizadas en documentación principal.',
      alwaysOn: 'Siempre activas',
      optional: 'Opcional',
      acceptAll: 'Aceptar',
      rejectOptional: 'Rechazar',
      customize: 'Detalles',
      settingsTitle: 'Detalles y Preferencias de Cookies',
      closeSettings: 'Cerrar detalles de cookies',
      savePreferences: 'Guardar preferencias',
    },
    blog: {
      eyebrow: 'Blog y notas técnicas',
      title: 'Informes del protocolo e investigación criptográfica',
      subtitle:
        'Publicaciones técnicas versionadas directamente en el código fuente de Sphinx sobre firmas poscuánticas, direcciones SPIF, consenso PBFT y encapsulación híbrida.',
      searchPlaceholder: 'Buscar artículos...',
      readBriefing: 'Leer informe',
      allBriefings: 'Todos los informes',
      emptyState: 'Ningún artículo coincide con el filtro actual.',
      notFoundTitle: 'Artículo no encontrado',
      notFoundBody: 'El informe solicitado no existe en el repositorio.',
      backToBlog: 'Volver al blog',
    },
    auth: {
      userPortal: 'Acceso usuario',
      adminPortal: 'Propietario / Admin',
      signIn: 'Iniciar sesión',
      register: 'Registrarse',
      welcomeBack: 'Bienvenido de nuevo',
      createAccount: 'Crea tu cuenta',
      continueGoogle: 'Continuar con Google',
      forgotPassword: '¿Olvidaste tu contraseña?',
      backToSignIn: 'Volver a iniciar sesión',
      stepOf: 'Configuración de seguridad · Paso {step} de 3',
      step1Title: 'Guarda tu frase SIPS-0003',
      step2Title: 'Vincula Google Authenticator',
      step3Title: 'Descarga tus códigos de recuperación',
      downloadPassphraseBtn: 'Descargar frase (.txt)',
      downloadPassphraseDone: 'Descargado: sphinx-recovery-phrase.txt',
      passphraseWarning: 'Importante: Descarga esta frase SIPS-0003 de 12 palabras en .txt y guárdala sin conexión. Solo se muestra una vez.',
      passphraseChecklist: 'He descargado manualmente sphinx-recovery-phrase.txt y lo guardé sin conexión.',
      downloadCodesBtn: 'Descargar códigos (.txt)',
      downloadCodesDone: 'Descargado: sphinx-recovery-codes.txt',
      codesWarning: 'Importante: Guarda los 8 códigos de recuperación de un solo uso en .txt ahora. No se mostrarán de nuevo.',
      codesChecklist: 'He descargado manualmente sphinx-recovery-codes.txt y lo guardé de forma segura.',
      continueToTotp: 'Continuar a Google Authenticator',
      verifyAndGenCodes: 'Verificar y generar códigos',
      enterPortal: 'Entrar al portal',
      regeneratePhrase: 'Regenerar frase del servidor',
      signOut: 'Cerrar sesión',
      wordlistLabel: 'Lista de palabras:',
    },
  },
  fr: {
    nav: {
      technology: 'Technologie',
      ecosystem: 'Écosystème',
      resources: 'Ressources',
      blog: 'Blog',
      github: 'GitHub',
      explorer: 'Explorateur',
      signIn: 'Accès',
      joinWhitelist: 'Liste d’attente',
      language: 'Langue',
      protocolOverview: 'Aperçu du protocole',
      protocolOverviewDesc: 'Le protocole Sphinx, ses principes et objectifs',
      protocolArchitecture: 'Architecture du protocole',
      protocolArchitectureDesc: 'Consensus PBFT, VDF sans RSA et pile 8 couches',
      spifIdentity: 'Identité souveraine SPIF',
      spifIdentityDesc: 'Format universel d’identité et vérification',
      securityCrypto: 'Sécurité et cryptographie',
      securityCryptoDesc: 'SPHINCS+, Kyber768 + X25519 et divulgation',
      productsApps: 'Produits et applications',
      productsAppsDesc: 'USI Desktop, portefeuille SPIF, SDK et contrats',
      developerPortal: 'Portail développeurs',
      developerPortalDesc: 'Outils SDK, adaptateurs Go RPC et specs',
      roadmap: 'Feuille de route',
      roadmapDesc: 'Jalons du protocole de la Phase 0 à la Phase 6',
      networkStatus: 'État du réseau',
      networkStatusDesc: 'Architecture réseau, nœuds et statut',
      spxTokenomics: 'Économie des Pièces SPX',
      spxTokenomicsDesc: 'Utilité, allocation et économie de la pièce',
      walletVault: 'Versions Wallet & Vault',
      walletVaultDesc: 'Builds macOS, Windows, Linux, Android & iOS avec empreintes',
      blogBriefings: 'Blog Technique & Analyses',
      blogBriefingsDesc: 'Articles détaillés sur SPHINCS+, SpxHash, consensus et plan ICO',
      docsWhitepaper: 'Documentation et livre blanc',
      docsWhitepaperDesc: 'Articles de recherche, SIPS et guides nœuds',
      community: 'Communauté',
      communityDesc: 'Telegram, X et canaux contributeurs',
      foundation: 'Fondation',
      foundationDesc: 'Mission, gouvernance et travail de la fondation',
      githubRepo: 'Dépôt GitHub',
      githubRepoDesc: 'Implémentation Go open source (Licence MIT)',
      lightTheme: 'Thème clair',
      darkTheme: 'Thème sombre',
    },
    hero: {
      title: 'Identité Souveraine Universelle',
      subtitle:
        'Un arbre cryptographique de bienveillance pour l’humanité — Il forme une protection résiliente pour vos données personnelles et financières face à des menaces numériques en constante évolution.',
      exploreProtocol: 'Explorer le protocole',
      readWhitepaper: 'Lire le livre blanc',
      exploreTech: 'Explorer la technologie',
      openExplorer: 'Ouvrir l’explorateur',
      spifDemoLabel: 'Démonstration du format SPIF',
      spifInputLabel: 'Clé publique SPHINCS+ (Exemple)',
      spifOutputLabel: 'SpxHash → Adresse SPIF (Hex 32 octets groupés)',
    },
    statusStrip: {
      protocolStatus: 'État du protocole',
      networkStatus: 'État du réseau',
      checkingEndpoint: 'Vérification...',
      rpcConnected: 'RPC connecté',
      preDevnet: 'Pré-Devnet (Go Core)',
      latestBlock: 'Dernier bloc',
      awaitingDevnet: 'En attente de Devnet',
      consensus: 'Consensus',
      openSource: 'Open source',
      githubRepo: 'Dépôt GitHub',
    },
    home: {
      problemEyebrow: 'Le problème',
      problemTitle: 'Menaces structurelles sur la confiance numérique',
      problemSubtitle: 'La cryptographie héritée, l’IA synthétique et la garde centralisée exposent les identités à des défaillances systémiques.',
      solutionEyebrow: 'La solution Sphinx',
      solutionTitle: 'Quatre piliers d’ingénierie',
      solutionSubtitle: 'La confidentialité et la propriété doivent être garanties mathématiquement.',
      spifEyebrow: 'SPIF et Identité Souveraine Universelle',
      spifTitle: 'Votre identité. Votre propriété. Votre souveraineté.',
      spifSubtitle: 'SPIF relie l’authenticité, la messagerie chiffrée et la garde des actifs à des clés post-quantiques.',
      exploreSpif: 'Explorer SPIF',
      readDocs: 'Lire la documentation',
      archEyebrow: 'Architecture technique',
      archTitle: 'Pile protocolaire Go en couches',
      archSubtitle: 'Découvrez chaque couche de Sphinx Chain, du réseau P2P et PBFT + VDF à SPHINCS+.',
      exploreArch: 'Explorer l’architecture',
      ecosystemEyebrow: 'Écosystème du protocole',
      ecosystemTitle: 'Modules applicatifs et infrastructure',
      ecosystemSubtitle: 'Chaque composant affiche son statut d’ingénierie vérifié.',
      viewEcosystem: 'Voir tout l’écosystème',
      explorerEyebrow: 'Explorateur de blocs',
      explorerTitle: 'Vérifier les blocs, transactions et identités SPIF',
      explorerSubtitle: 'Connexion directe à un nœud Go RPC Sphinx ou à l’explorateur externe.',
      explorerPlaceholder: 'Adresse SPIF, hauteur de bloc ou hash 64 caractères...',
      explorerLookup: 'Rechercher',
      explorerChecking: 'Recherche...',
      latestBlocks: 'Derniers blocs',
      latestBlocksDesc: 'En attente du RPC Devnet (Phase 2)',
      addressLookup: 'Recherche d’adresse',
      addressLookupDesc: 'Validation du format SPIF 32 octets',
      externalExplorer: 'Explorateur externe',
      roadmapEyebrow: 'Feuille de route',
      roadmapTitle: 'Du noyau protocolaire au réseau principal',
      roadmapSubtitle: 'Étapes vérifiées de la Phase 0 jusqu’au Devnet, Testnet et Mainnet.',
      viewRoadmap: 'Voir la feuille de route',
      spxEyebrow: 'Économie SPX',
      spxTitle: 'Utilité native et offre',
      spxSubtitle: 'SPX est la monnaie utilitaire prévue de Sphinx Chain. Aucune vente publique active.',
      maxSupply: 'Offre maximale',
      genesisSupply: 'Offre genèse',
      baseUnit: 'Unité de base',
      saleStatus: 'Statut de vente',
      plannedPreMainnet: 'Prévu (Pré-Mainnet)',
      exploreSpx: 'Explorer les tokenomics SPX',
      disclosuresTerms: 'Mentions et conditions',
      genesisDistTitle: 'Distribution genèse (24,8 % du max)',
      allocationCol: 'Allocation',
      amountCol: 'Montant (SPX)',
      percentCol: '% Genèse',
      statusCol: 'Statut',
      genesisNote: 'Allocations principales affichées. Les 75,2 % restants sont minés sur 10+ ans.',
      viewAllAllocations: 'Voir les 11 allocations',
      foundationEyebrow: 'Fondation Sphinx',
      foundationTitle: 'Une infrastructure ouverte pour une souveraineté numérique',
      foundationSubtitle: 'La Fondation Sphinx soutient le développement open source sous licence MIT et la recherche post-quantique.',
      openResearch: 'Recherche ouverte',
      openResearchDesc: 'Signatures basées sur hachage, VDF et standards d’identité.',
      transparentGov: 'Gouvernance transparente',
      transparentGovDesc: 'Propositions GitHub ouvertes et code MIT auditable.',
      aboutFoundation: 'À propos de la fondation',
      governance: 'Gouvernance',
      transparency: 'Transparence',
      resourcesEyebrow: 'Ressources techniques',
      resourcesTitle: 'Spécifications, dépôts et guides',
      filterAll: 'Tout',
      filterResearch: 'Recherche',
      filterDevelopers: 'Développeurs',
      filterNetwork: 'Réseau',
      filterCommunity: 'Communauté',
      blogEyebrow: 'Notes d’ingénierie et recherche',
      blogTitle: 'Dernières notes techniques',
      browseAllArticles: 'Tous les articles',
      read: 'Lire',
      communityEyebrow: 'Communauté open source',
      communityTitle: 'Collaborer sur l’identité post-quantique',
      communitySubtitle: 'Auditez le code Go, examinez la cryptographie ou rejoignez les canaux officiels.',
      joinEcosystem: 'Rejoindre l’écosystème',
      contributeSphinx: 'Contribuer à Sphinx',
      telegramSub: 'Communauté officielle du protocole',
      securityResearch: 'Sécurité et recherche',
      securityResearchSub: 'Politique de divulgation',
    },
    footer: {
      tagline: 'Open Source MIT · Implémentation Go',
      protocolCol: 'Protocole',
      vision: 'Vision',
      ecosystemCol: 'Écosystème',
      walletUsi: 'Portefeuille et USI',
      resourcesCol: 'Ressources',
      whitepaper: 'Livre blanc',
      documentation: 'Documentation',
      foundationCol: 'Fondation',
      mission: 'Mission',
      governance: 'Gouvernance',
      transparency: 'Transparence',
      contact: 'Contact',
      privacyPolicy: 'Politique de confidentialité',
      cookiePolicy: 'Politique de cookies',
      cookiePreferences: 'Préférences de cookies',
      terms: 'Conditions',
      security: 'Sécurité',
    },
    cookies: {
      title: 'Avis sur les Cookies',
      body: 'Ce site web utilise des cookies pour vous offrir une meilleure expérience de navigation.',
      findOutMore: 'En savoir plus sur notre utilisation des cookies',
      cookiePolicy: 'Politique de cookies',
      privacyPolicy: 'Politique de confidentialité',
      andWord: 'et',
      essential: 'Essentiels',
      essentialDesc:
        'Toujours actifs pour la navigation principale, le thème, la langue et la sauvegarde de votre consentement.',
      analytics: 'Analytique',
      analyticsDesc:
        'Mesure d’audience agrégée (Google Analytics). Jamais chargée sans consentement préalable.',
      functional: 'Fonctionnel',
      functionalDesc:
        'Mémorise les préférences optionnelles de nœud RPC et les filtres de documentation.',
      marketing: 'Marketing',
      marketingDesc:
        'Balises d’attribution optionnelles. Actuellement inutilisées sur la documentation centrale.',
      alwaysOn: 'Toujours actifs',
      optional: 'Optionnel',
      acceptAll: 'Accepter',
      rejectOptional: 'Refuser',
      customize: 'Détails',
      settingsTitle: 'Détails & Préférences des Cookies',
      closeSettings: 'Fermer les détails des cookies',
      savePreferences: 'Enregistrer',
    },
    blog: {
      eyebrow: 'Blog et notes d’ingénierie',
      title: 'Notes de protocole et recherche cryptographique',
      subtitle:
        'Notes techniques publiées directement depuis le code source Sphinx sur les signatures post-quantiques, le format SPIF, le consensus PBFT et l’encapsulation hybride.',
      searchPlaceholder: 'Rechercher des articles...',
      readBriefing: 'Lire la note',
      allBriefings: 'Toutes les notes',
      emptyState: 'Aucun article ne correspond à votre recherche.',
      notFoundTitle: 'Article introuvable',
      notFoundBody: 'La note demandée est introuvable dans le dépôt.',
      backToBlog: 'Retour au blog',
    },
    auth: {
      userPortal: 'Accès utilisateur',
      adminPortal: 'Propriétaire / Admin',
      signIn: 'Connexion',
      register: 'Inscription',
      welcomeBack: 'Bon retour',
      createAccount: 'Créer votre compte',
      continueGoogle: 'Continuer avec Google',
      forgotPassword: 'Mot de passe oublié ?',
      backToSignIn: 'Retour à la connexion',
      stepOf: 'Sécurité du compte · Étape {step} sur 3',
      step1Title: 'Sauvegarder la phrase SIPS-0003',
      step2Title: 'Lier Google Authenticator',
      step3Title: 'Télécharger les codes de récupération',
      downloadPassphraseBtn: 'Télécharger la phrase (.txt)',
      downloadPassphraseDone: 'Téléchargé : sphinx-recovery-phrase.txt',
      passphraseWarning: 'Important : Téléchargez cette phrase SIPS-0003 de 12 mots en .txt et conservez-la hors ligne. Elle n’est affichée qu’une seule fois.',
      passphraseChecklist: 'J’ai téléchargé manuellement sphinx-recovery-phrase.txt et je l’ai enregistré hors ligne.',
      downloadCodesBtn: 'Télécharger les codes (.txt)',
      downloadCodesDone: 'Téléchargé : sphinx-recovery-codes.txt',
      codesWarning: 'Important : Téléchargez ces 8 codes à usage unique en .txt maintenant. Ils ne seront plus affichés.',
      codesChecklist: 'J’ai téléchargé manuellement sphinx-recovery-codes.txt et je l’ai stocké en lieu sûr.',
      continueToTotp: 'Continuer vers Google Authenticator',
      verifyAndGenCodes: 'Vérifier et générer les codes',
      enterPortal: 'Entrer dans le portail',
      regeneratePhrase: 'Régénérer la phrase serveur',
      signOut: 'Déconnexion',
      wordlistLabel: 'Liste de mots :',
    },
  },
};

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationStrings;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);
const STORAGE_KEY = 'sphinx_lang';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
      if (saved && saved in TRANSLATIONS) return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'en';
  });

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage write errors
    }
  }, [language]);

  const setLanguage = (next: LanguageCode) => setLanguageState(next);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: TRANSLATIONS[language] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}

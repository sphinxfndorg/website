import type { LanguageCode } from '../context/LanguageContext';

export interface PolicySubSection {
  title: string;
  body: string;
  highlightLabel?: string;
}

export interface PolicySection {
  id: string;
  title: string;
  intro?: string;
  subsections?: PolicySubSection[];
  bullets?: string[];
  paragraphs?: string[];
  links?: Array<{ label: string; url: string }>;
  includeCookieControls?: boolean;
  includeEmailLink?: boolean;
}

export interface CookieCategoryDetail {
  name: string;
  statusKey: 'essential' | 'analytics' | 'functional' | 'marketing';
  purpose: string;
  examples: string;
  retention: string;
}

export interface RichLegalPolicyTranslation {
  privacy: {
    metaTitle: string;
    metaDescription: string;
    eyebrow: string;
    title: string;
    lastModified: string;
    introParagraphs: string[];
    contentsLabel: string;
    sections: PolicySection[];
  };
  cookies: {
    metaTitle: string;
    metaDescription: string;
    eyebrow: string;
    title: string;
    lastModified: string;
    intro: string;
    stateTitle: string;
    essentialActive: string;
    analyticsLabel: string;
    functionalLabel: string;
    marketingLabel: string;
    allowed: string;
    disabled: string;
    optOutBtn: string;
    acceptBtn: string;
    detailsBtn: string;
    categoriesTitle: string;
    categoriesHeaders: {
      category: string;
      status: string;
      purpose: string;
      examples: string;
      retention: string;
    };
    categories: CookieCategoryDetail[];
    techTitle: string;
    techItems: PolicySubSection[];
    archTitle: string;
    archBody: string;
    choicesTitle: string;
    choicesBody: string;
    privacyLinkLabel: string;
  };
}

export const RICH_LEGAL_I18N: Record<LanguageCode, RichLegalPolicyTranslation> = {
  en: {
    privacy: {
      metaTitle: 'Privacy Policy | Sphinx Foundation',
      metaDescription:
        'Comprehensive Privacy Policy explaining how Sphinx Foundation collects, uses, and protects information across sphinxfnd.org.',
      eyebrow: 'Legal & Privacy',
      title: 'Privacy Policy',
      lastModified: 'Last modified date: December 26, 2026',
      introParagraphs: [
        'This privacy policy ("Privacy Policy") explains how Sphinx Foundation ("Sphinx," "our," "we," or "us") collects, uses, and discloses information about you when you visit sphinxfnd.org and associated Sphinx web interfaces (collectively, the "Website"), contact our team, engage with our community channels, or otherwise interact with us.',
        'We may update this Privacy Policy from time to time. When we make changes, we will revise the date at the top of this policy and, where appropriate, provide additional notice on the Website. We encourage you to review this Privacy Policy regularly to stay informed about our data practices and the privacy choices available to you.',
      ],
      contentsLabel: 'Contents',
      sections: [
        {
          id: 'collection',
          title: 'Collection of Information',
          subsections: [
            {
              title: 'Information You Provide to Us',
              body: 'We collect information you provide directly to us, such as when you submit a developer portal or whitelist registration, contact us by email, participate in community feedback or research programs, or request technical support. Depending on the interaction, this may include your name or alias, email address, project details, public SPIF or wallet identifiers, and any other information you choose to provide.',
            },
            {
              title: 'Device and Usage Information',
              body: 'When optional analytics are enabled with your consent or when standard server logs process HTTP requests, information about how you access the Website may be recorded, including browser type, operating system version, screen resolution, referring URL, pages viewed, and timestamps.',
            },
            {
              title: 'Local-First Key & Cryptographic Operations',
              body: 'Client-side utilities on Sphinx web interfaces—such as SPIF address format validation, theme state, and language selection—execute locally in your browser. Private keys, mnemonic passphrases, and local files are never transmitted to Sphinx Foundation servers.',
            },
            {
              title: 'Information Collected by Cookies and Similar Technologies',
              body: 'We use browser storage and consent-gated cookies to preserve essential preferences, remember your consent decision, and—only where you opt in—measure aggregated traffic via analytics tools. Web beacons or pixel tags are not used to bypass cookie consent controls.',
            },
            {
              title: 'Information We Collect from Other Sources',
              body: 'Where applicable, we may receive public or aggregated ecosystem telemetry from open-source repository hosts, Sphinx network RPC nodes, or security audit partners when diagnosing infrastructure health.',
            },
          ],
        },
        {
          id: 'use',
          title: 'Use of Information',
          intro: 'We use the information we collect to:',
          bullets: [
            'Provide, maintain, and improve the Website, documentation, and protocol developer tools;',
            'Personalize local preferences such as language selection, color theme, and optional RPC settings;',
            'Send technical notices, security advisories, and administrative responses when requested;',
            'Respond to community, developer, and grant-program inquiries;',
            'Monitor and analyze aggregated Website trends and documentation usage (strictly after cookie consent);',
            'Detect, investigate, and prevent security incidents, fraud, or malicious activity affecting Sphinx infrastructure;',
            'Debug and repair technical errors across web and portal interfaces; and',
            'Comply with applicable legal, security, and operational obligations.',
          ],
        },
        {
          id: 'sharing',
          title: 'Sharing of Information',
          intro:
            'Sphinx Foundation does not sell your personal information. We share information only in the limited circumstances described below:',
          bullets: [
            'With infrastructure, hosting, authentication, and consent-approved analytics service providers bound by confidentiality and security obligations;',
            'If disclosure is required by applicable law, regulation, subpoena, or lawful public-authority request;',
            'Where necessary to protect the security, integrity, rights, and safety of Sphinx Foundation, contributors, users, or the public;',
            'With legal, security audit, and professional advisors where required to manage governance or compliance obligations;',
            'With your explicit consent or at your direction; and',
            'In aggregated or de-identified form that cannot reasonably be used to identify an individual.',
          ],
        },
        {
          id: 'analytics',
          title: 'Analytics',
          paragraphs: [
            'Optional analytics services (including Google Analytics) remain disabled by default and load only after you click Accept or enable Analytics in Cookie Details. These tools use cookies to understand aggregated page visits and content usefulness without accessing private wallet data.',
            'You may withdraw consent at any time using the Cookie Details dialog on this Website, or install the Google Analytics Opt-out Browser Add-on.',
          ],
          links: [
            {
              label: 'Google Analytics Cookie Usage Documentation',
              url: 'https://developers.google.com/analytics/devguides/collection/analyticsjs/cookie-usage',
            },
            {
              label: 'Google Analytics Opt-out Browser Add-on',
              url: 'https://tools.google.com/dlpage/gaoptout?hl=en',
            },
          ],
        },
        {
          id: 'transfers',
          title: 'Transfer of Information to Other Countries',
          paragraphs: [
            'Sphinx Foundation collaborates with open-source contributors and infrastructure providers across multiple jurisdictions. Where information is processed outside your country of residence, we apply appropriate contractual and technical safeguards designed to protect your privacy.',
          ],
        },
        {
          id: 'choices',
          title: 'Your Choices',
          includeCookieControls: true,
          subsections: [
            {
              title: 'Cookies & Consent Preferences',
              body: 'Most browsers allow you to block, inspect, or delete cookies through browser privacy settings. In addition, Sphinx enforces opt-in consent: you can click Opt-out, Accept, or open Details at any time below to modify your choices immediately. Blocking essential browser storage may affect theme persistence or consent memory.',
            },
            {
              title: 'Communications Preferences',
              body: 'You may opt out of receiving non-essential announcements or mailing communications from Sphinx Foundation at any time by following unsubscribe instructions or contacting us.',
            },
          ],
        },
        {
          id: 'california',
          title: 'Your California Privacy Rights',
          paragraphs: [
            'Under the California Consumer Privacy Act ("CCPA"), California residents have specific rights regarding personal information, including the right to know what categories of personal information may be collected (such as basic identifiers when voluntarily submitted and consent-approved internet activity metrics), the right to request deletion of personal information, and the right not to be discriminated against for exercising privacy rights.',
            'Sphinx Foundation does not sell personal information and does not share personal information for cross-context behavioral advertising. California residents may submit privacy requests by emailing hi@sphinxfnd.org.',
          ],
        },
        {
          id: 'europe',
          title: 'Additional Disclosures for Individuals in Europe',
          subsections: [
            {
              title: 'Legal Basis for Processing',
              body: 'If you are located in the European Economic Area ("EEA"), the United Kingdom, or Switzerland, we process personal data only where a lawful basis applies: (1) with your explicit consent (such as optional analytics cookies), (2) to fulfill a request or service you initiated, (3) for legitimate security and infrastructure reliability interests that do not override your rights, or (4) to comply with legal obligations.',
            },
            {
              title: 'Data Retention',
              body: 'We retain personal data only for as long as necessary to fulfill the purposes outlined in this Privacy Policy, maintain security records, or satisfy legal obligations.',
            },
            {
              title: 'Data Subject Requests & Supervisory Authorities',
              body: 'You have the right to request access, correction, portability, restriction, objection, or erasure of personal data held about you, and to withdraw consent at any time. You may contact us directly or lodge a complaint with your local Data Protection Authority:',
            },
          ],
          links: [
            {
              label: 'European Data Protection Board (EEA Authorities)',
              url: 'https://edpb.europa.eu/about-edpb/board/members_en',
            },
            {
              label: 'UK Information Commissioner’s Office (ICO)',
              url: 'https://ico.org.uk/global/contact-us/',
            },
            {
              label: 'Swiss Federal Data Protection Commissioner (FDPIC)',
              url: 'https://www.edoeb.admin.ch/edoeb/en/home/the-fdpic/contact.html',
            },
          ],
        },
        {
          id: 'contact',
          title: 'Contact Us',
          includeEmailLink: true,
          paragraphs: [
            'If you have any questions about this Privacy Policy or wish to exercise your privacy rights, please contact Sphinx Foundation at',
          ],
        },
      ],
    },
    cookies: {
      metaTitle: 'Cookie Policy | Sphinx Foundation',
      metaDescription:
        'How Sphinx Foundation uses cookies and local storage on sphinxfnd.org, with instant Opt-out, Accept, and Details controls.',
      eyebrow: 'Legal & Privacy',
      title: 'Cookie Policy',
      lastModified: 'Last modified date: December 26, 2026',
      intro:
        'This Cookie Policy explains how Sphinx Foundation uses cookies, browser storage, and similar technologies on sphinxfnd.org to deliver reliable navigation while honoring your privacy choices.',
      stateTitle: 'Your Current Cookie Status',
      essentialActive: 'Essential: Always On',
      analyticsLabel: 'Analytics:',
      functionalLabel: 'Functional:',
      marketingLabel: 'Marketing:',
      allowed: 'Accepted',
      disabled: 'Opted-out',
      optOutBtn: 'Opt-out',
      acceptBtn: 'Accept',
      detailsBtn: 'Details',
      categoriesTitle: 'Cookie Categories & Storage Breakdown',
      categoriesHeaders: {
        category: 'Category',
        status: 'Default / Mode',
        purpose: 'Purpose',
        examples: 'Storage Keys / Providers',
        retention: 'Duration',
      },
      categories: [
        {
          name: 'Essential',
          statusKey: 'essential',
          purpose: 'Stores your cookie consent decision, dark/light UI theme, and active interface language.',
          examples: 'sphinx_cookie_consent_v1, sphinx_theme, sphinx_lang',
          retention: 'Persistent (Local Browser)',
        },
        {
          name: 'Analytics',
          statusKey: 'analytics',
          purpose: 'Measures anonymized page views and documentation reach strictly after you accept.',
          examples: 'Google Analytics (_ga, _ga_*)',
          retention: 'Consent-gated / Up to 2 years',
        },
        {
          name: 'Functional',
          statusKey: 'functional',
          purpose: 'Remembers optional Explorer Go RPC endpoint overrides and filter selections.',
          examples: 'Explorer RPC endpoint preference',
          retention: 'Session / Local Preference',
        },
        {
          name: 'Marketing',
          statusKey: 'marketing',
          purpose: 'Reserved for optional campaign attribution tags; currently unused on core docs.',
          examples: 'None active by default',
          retention: 'Opt-out by default',
        },
      ],
      techTitle: 'How We Use Cookies & Tracking Technologies',
      techItems: [
        {
          title: 'Browser Cookies & Local Storage',
          body: 'Small data files and localStorage entries help keep core site preferences working smoothly without transmitting unnecessary state across the network.',
        },
        {
          title: 'Consent-First Loading',
          body: 'Third-party analytics scripts (Google Analytics) are never injected into the page prior to explicit acceptance. Clicking Opt-out immediately disables optional categories.',
        },
      ],
      archTitle: 'Cookie Security Architecture',
      archBody:
        'Client-side storage holds strictly non-sensitive UI preferences (theme, language, consent status). Whenever session or authentication cookies are issued by Sphinx backend services, Secure, HttpOnly, and SameSite flags are enforced on the server side.',
      choicesTitle: 'Managing Cookies in Your Browser',
      choicesBody:
        'You can also configure Chrome, Firefox, Safari, or Edge to block third-party cookies or notify you before cookies are stored. For full details on personal data rights, please review our',
      privacyLinkLabel: 'Privacy Policy',
    },
  },
  id: {
    privacy: {
      metaTitle: 'Kebijakan Privasi | Sphinx Foundation',
      metaDescription:
        'Kebijakan Privasi lengkap mengenai cara Sphinx Foundation mengumpulkan, menggunakan, dan melindungi informasi di sphinxfnd.org.',
      eyebrow: 'Hukum & Privasi',
      title: 'Kebijakan Privasi',
      lastModified: 'Terakhir diperbarui: 26 Desember 2026',
      introParagraphs: [
        'Kebijakan privasi ini ("Kebijakan Privasi") menjelaskan bagaimana Sphinx Foundation ("Sphinx", "kami") mengumpulkan, menggunakan, dan mengungkapkan informasi tentang Anda saat Anda mengakses sphinxfnd.org beserta antarmuka web Sphinx terkait ("Situs Web"), menghubungi tim kami, atau berinteraksi dengan kanal komunitas kami.',
        'Kami dapat memperbarui Kebijakan Privasi ini dari waktu ke waktu dengan merevisi tanggal pembaruan di bagian atas halaman ini. Kami menganjurkan Anda meninjau kebijakan ini secara berkala untuk memahami praktik data dan pilihan privasi yang tersedia.',
      ],
      contentsLabel: 'Daftar Isi',
      sections: [
        {
          id: 'collection',
          title: 'Pengumpulan Informasi',
          subsections: [
            {
              title: 'Informasi yang Anda Berikan Secara Langsung',
              body: 'Kami mengumpulkan informasi yang Anda kirimkan langsung, misalnya saat mengisi formulir portal pengembang atau daftar tunggu, menghubungi kami melalui email, mengikuti program riset komunitas, atau meminta dukungan teknis (seperti nama/alias, alamat email, detail proyek, atau pengenal publik SPIF).',
            },
            {
              title: 'Informasi Perangkat dan Penggunaan',
              body: 'Saat analitik opsional diaktifkan dengan persetujuan Anda atau ketika log server memproses permintaan HTTP standar, data teknis seperti jenis peramban, sistem operasi, URL perujuk, halaman yang dikunjungi, dan waktu akses dapat tercatat.',
            },
            {
              title: 'Operasi Kunci & Kriptografi Lokal',
              body: 'Utilitas sisi klien di situs Sphinx—seperti validasi format alamat SPIF, status tema, dan pilihan bahasa—berjalan lokal di peramban Anda. Kunci privat, frasa sandi, dan berkas pribadi tidak pernah dikirimkan ke server Sphinx Foundation.',
            },
            {
              title: 'Informasi dari Cookie dan Teknologi Serupa',
              body: 'Kami menggunakan penyimpanan peramban dan cookie berbasis persetujuan untuk menjaga preferensi esensial, menyimpan pilihan persetujuan Anda, dan—hanya jika Anda menyetujui—mengukur trafik teragregasi melalui analitik.',
            },
            {
              title: 'Informasi dari Sumber Lain',
              body: 'Bila relevan, kami dapat menerima telemetri jaringan publik dari repositori sumber terbuka, node Go RPC Sphinx, atau mitra audit keamanan guna memelihara keandalan infrastruktur.',
            },
          ],
        },
        {
          id: 'use',
          title: 'Penggunaan Informasi',
          intro: 'Kami menggunakan informasi yang dikumpulkan untuk:',
          bullets: [
            'Menyediakan, memelihara, dan meningkatkan Situs Web, dokumentasi, dan alat pengembang protokol;',
            'Menyimpan preferensi lokal seperti bahasa, tema tampilan, dan pengaturan RPC opsional;',
            'Mengirimkan pemberitahuan teknis, peringatan keamanan, serta tanggapan dukungan;',
            'Menanggapi pertanyaan komunitas, pengembang, dan program hibah;',
            'Menganalisis tren penggunaan dokumentasi secara agregat (hanya setelah persetujuan cookie);',
            'Mendeteksi, menyelidiki, dan mencegah insiden keamanan atau aktivitas penipuan;',
            'Men-debug serta memperbaiki gangguan teknis pada antarmuka web; dan',
            'Memenuhi kewajiban hukum serta operasional yang berlaku.',
          ],
        },
        {
          id: 'sharing',
          title: 'Pembagian Informasi',
          intro:
            'Sphinx Foundation tidak menjual data pribadi Anda. Kami hanya membagikan informasi dalam kondisi terbatas berikut:',
          bullets: [
            'Dengan penyedia infrastruktur, hosting, autentikasi, dan analitik yang disetujui serta terikat kewajiban kerahasiaan;',
            'Jika diwajibkan oleh hukum yang berlaku, proses pengadilan, atau permintaan otoritas resmi;',
            'Untuk melindungi keamanan, integritas, hak, dan keselamatan Sphinx Foundation, pengguna, maupun publik;',
            'Dengan penasihat hukum atau auditor keamanan profesional bila diperlukan;',
            'Berdasarkan persetujuan eksplisit atau arahan langsung Anda; dan',
            'Dalam bentuk teragregasi atau terdeidentifikasi yang tidak dapat mengidentifikasi individu.',
          ],
        },
        {
          id: 'analytics',
          title: 'Analitik',
          paragraphs: [
            'Layanan analitik opsional (termasuk Google Analytics) nonaktif secara default dan hanya dimuat setelah Anda menekan Terima atau mengaktifkan Analitik di Detail Cookie. Layanan ini membantu kami memahami kunjungan halaman secara agregat tanpa mengakses data dompet privat.',
            'Anda dapat menarik persetujuan kapan saja melalui dialog Detail Cookie di situs ini atau memasang pengaya peramban Google Analytics Opt-out.',
          ],
          links: [
            {
              label: 'Dokumentasi Penggunaan Cookie Google Analytics',
              url: 'https://developers.google.com/analytics/devguides/collection/analyticsjs/cookie-usage',
            },
            {
              label: 'Add-on Browser Opt-out Google Analytics',
              url: 'https://tools.google.com/dlpage/gaoptout?hl=id',
            },
          ],
        },
        {
          id: 'transfers',
          title: 'Transfer Informasi ke Negara Lain',
          paragraphs: [
            'Sphinx Foundation bekerja sama dengan kontributor sumber terbuka dan penyedia infrastruktur di berbagai yurisdiksi. Bila informasi diproses lintas negara, kami menerapkan perlindungan teknis dan kontraktual yang memadai untuk menjaga privasi Anda.',
          ],
        },
        {
          id: 'choices',
          title: 'Pilihan Anda',
          includeCookieControls: true,
          subsections: [
            {
              title: 'Cookie & Preferensi Persetujuan',
              body: 'Sebagian besar peramban memungkinkan Anda memblokir atau menghapus cookie melalui pengaturan privasi. Selain itu, Sphinx menerapkan persetujuan opt-in: Anda dapat langsung menekan Tolak (Opt-out), Terima, atau Detail di bawah ini kapan saja.',
            },
            {
              title: 'Preferensi Komunikasi',
              body: 'Anda dapat berhenti berlangganan komunikasi non-esensial dari Sphinx Foundation kapan saja melalui tautan berhenti berlangganan atau menghubungi kami.',
            },
          ],
        },
        {
          id: 'california',
          title: 'Hak Privasi California (CCPA)',
          paragraphs: [
            'Berdasarkan California Consumer Privacy Act ("CCPA"), penduduk California berhak mengetahui kategori data pribadi yang dikumpulkan, meminta penghapusan data pribadi, dan tidak menerima perlakuan diskriminatif atas penggunaan hak privasi tersebut.',
            'Sphinx Foundation tidak menjual informasi pribadi. Permintaan hak privasi dapat dikirimkan melalui email ke hi@sphinxfnd.org.',
          ],
        },
        {
          id: 'europe',
          title: 'Pengungkapan Tambahan bagi Penduduk Eropa',
          subsections: [
            {
              title: 'Dasar Hukum Pemrosesan',
              body: 'Bagi pengguna di EEA, Inggris, dan Swiss, kami memproses data pribadi hanya berdasarkan dasar hukum yang sah: persetujuan eksplisit (cookie opsional), pelaksanaan layanan yang diminta, kepentingan sah keamanan infrastruktur, atau kepatuhan hukum.',
            },
            {
              title: 'Retensi Data & Hak Subjek Data',
              body: 'Kami menyimpan data hanya selama diperlukan dan Anda berhak meminta akses, koreksi, portabilitas, pembatasan, atau penghapusan data, serta mengajukan keluhan ke otoritas perlindungan data setempat:',
            },
          ],
          links: [
            {
              label: 'European Data Protection Board (EEA)',
              url: 'https://edpb.europa.eu/about-edpb/board/members_en',
            },
            {
              label: 'UK Information Commissioner’s Office (ICO)',
              url: 'https://ico.org.uk/global/contact-us/',
            },
            {
              label: 'Swiss FDPIC',
              url: 'https://www.edoeb.admin.ch/edoeb/en/home/the-fdpic/contact.html',
            },
          ],
        },
        {
          id: 'contact',
          title: 'Hubungi Kami',
          includeEmailLink: true,
          paragraphs: [
            'Jika Anda memiliki pertanyaan mengenai Kebijakan Privasi ini atau ingin menggunakan hak privasi Anda, silakan hubungi Sphinx Foundation melalui',
          ],
        },
      ],
    },
    cookies: {
      metaTitle: 'Kebijakan Cookie | Sphinx Foundation',
      metaDescription:
        'Penjelasan penggunaan cookie dan penyimpanan lokal di sphinxfnd.org beserta kontrol Tolak, Terima, dan Detail.',
      eyebrow: 'Hukum & Privasi',
      title: 'Kebijakan Cookie',
      lastModified: 'Terakhir diperbarui: 26 Desember 2026',
      intro:
        'Kebijakan Cookie ini menjelaskan cara Sphinx Foundation menggunakan cookie dan penyimpanan peramban di sphinxfnd.org untuk menjaga keandalan navigasi sekaligus menghormati pilihan privasi Anda.',
      stateTitle: 'Status Cookie Anda Saat Ini',
      essentialActive: 'Esensial: Selalu Aktif',
      analyticsLabel: 'Analitik:',
      functionalLabel: 'Fungsional:',
      marketingLabel: 'Pemasaran:',
      allowed: 'Diterima',
      disabled: 'Ditolak',
      optOutBtn: 'Tolak',
      acceptBtn: 'Terima',
      detailsBtn: 'Detail',
      categoriesTitle: 'Rincian Kategori Cookie & Penyimpanan',
      categoriesHeaders: {
        category: 'Kategori',
        status: 'Status Default',
        purpose: 'Tujuan',
        examples: 'Kunci / Penyedia',
        retention: 'Durasi',
      },
      categories: [
        {
          name: 'Esensial',
          statusKey: 'essential',
          purpose: 'Menyimpan pilihan persetujuan cookie, tema gelap/terang, dan bahasa aktif situs.',
          examples: 'sphinx_cookie_consent_v1, sphinx_theme, sphinx_lang',
          retention: 'Persisten (Peramban Lokal)',
        },
        {
          name: 'Analitik',
          statusKey: 'analytics',
          purpose: 'Mengukur kunjungan halaman secara anonim hanya setelah Anda menyetujui.',
          examples: 'Google Analytics (_ga, _ga_*)',
          retention: 'Berdasarkan persetujuan / Maks. 2 tahun',
        },
        {
          name: 'Fungsional',
          statusKey: 'functional',
          purpose: 'Mengingat preferensi endpoint Go RPC Penjelajah dan filter dokumentasi opsional.',
          examples: 'Preferensi endpoint RPC Penjelajah',
          retention: 'Sesi / Preferensi Lokal',
        },
        {
          name: 'Pemasaran',
          statusKey: 'marketing',
          purpose: 'Disiapkan untuk atribusi kampanye opsional; saat ini tidak aktif di dokumentasi inti.',
          examples: 'Tidak ada secara default',
          retention: 'Nonaktif secara default',
        },
      ],
      techTitle: 'Cara Kami Menggunakan Cookie & Teknologi Pelacakan',
      techItems: [
        {
          title: 'Cookie & Penyimpanan Lokal Peramban',
          body: 'Berkas kecil dan entri localStorage menjaga preferensi antarmuka tetap konsisten tanpa mengirim data berlebih ke jaringan.',
        },
        {
          title: 'Pemuatan Berbasis Persetujuan',
          body: 'Skrip analitik pihak ketiga (Google Analytics) tidak pernah dimuat sebelum Anda menekan Terima. Menekan Tolak menonaktifkan seluruh kategori opsional.',
        },
      ],
      archTitle: 'Arsitektur Keamanan Cookie',
      archBody:
        'Penyimpanan sisi klien hanya menyimpan preferensi UI non-sensitif. Setiap cookie sesi yang diterbitkan layanan backend Sphinx menerapkan flag Secure, HttpOnly, dan SameSite di sisi server.',
      choicesTitle: 'Mengelola Cookie di Peramban Anda',
      choicesBody:
        'Anda juga dapat mengatur peramban Chrome, Firefox, Safari, atau Edge untuk memblokir cookie. Untuk detail lengkap hak data pribadi, baca',
      privacyLinkLabel: 'Kebijakan Privasi',
    },
  },
  zh: {
    privacy: {
      metaTitle: '隐私政策 | Sphinx Foundation',
      metaDescription: '说明 Sphinx Foundation 如何在 sphinxfnd.org 上收集、使用和保护信息的完整隐私政策。',
      eyebrow: '法律与隐私',
      title: '隐私政策',
      lastModified: '最后更新日期：2026年12月26日',
      introParagraphs: [
        '本隐私政策（“隐私政策”）说明 Sphinx Foundation（“Sphinx”、“我们”）在您访问 sphinxfnd.org 及相关 Sphinx 网页界面（统称“本网站”）、联系我们或参与社区活动时如何收集、使用和披露您的信息。',
        '我们可能不时更新本隐私政策，并在页面顶部更新修改日期。建议您定期查阅本隐私政策以了解我们的数据实践和您享有的隐私选择。',
      ],
      contentsLabel: '目录',
      sections: [
        {
          id: 'collection',
          title: '信息收集',
          subsections: [
            {
              title: '您直接提供的信息',
              body: '当您提交开发者门户或白名单申请、通过电子邮件联系我们、参与社区研究或请求技术支持时，我们会收集您主动提供的信息，包括姓名或代号、电子邮箱、项目信息或公开 SPIF 地址等。',
            },
            {
              title: '设备与使用信息',
              body: '当您同意启用可选分析统计或标准服务器处理 HTTP 请求时，系统可能记录浏览器类型、操作系统版本、来源页面、浏览页面和访问时间戳等基础技术信息。',
            },
            {
              title: '本地优先的密钥与密码学操作',
              body: 'Sphinx 网页端工具（如 SPIF 地址格式验证、深浅色主题与语言选择）完全在您的浏览器本地执行。私钥、助记词与本地文件绝不会发送至 Sphinx Foundation 服务器。',
            },
            {
              title: 'Cookie 及类似技术收集的信息',
              body: '我们使用浏览器本地存储与需经同意的 Cookie 保存核心偏好、记住您的隐私决定，并仅在您明确接受后通过分析工具统计汇总流量。',
            },
            {
              title: '来自其他来源的信息',
              body: '在维护基础设施健康状况时，我们可能从开源代码托管平台、Sphinx 网络 Go RPC 节点或安全审计合作伙伴获取公开或汇总遥测信息。',
            },
          ],
        },
        {
          id: 'use',
          title: '信息使用',
          intro: '我们将收集的信息用于：',
          bullets: [
            '提供、维护并改进本网站、技术文档与协议开发工具；',
            '保存语言、主题及可选 RPC 端点等本地界面偏好；',
            '发送技术通告、安全警报与支持回复；',
            '回复社区、开发者与资助项目咨询；',
            '仅在您同意 Cookie 后汇总分析文档与站点使用趋势；',
            '检测、调查并防范安全事件或恶意滥用行为；',
            '调试并修复网页及门户接口的技术错误；以及',
            '履行适用的法律与合规义务。',
          ],
        },
        {
          id: 'sharing',
          title: '信息共享',
          intro: 'Sphinx Foundation 不会出售您的个人信息，仅在以下有限情况共享：',
          bullets: [
            '与受保密和安全义务约束的基础设施、托管、身份验证及经同意启用的分析服务提供商共享；',
            '依据适用法律法规、传票或主管机关合法要求必须披露时；',
            '为保护 Sphinx Foundation、贡献者、用户或公众的安全、权利与基础设施完整性；',
            '向法律或安全审计专业顾问寻求合规意见时；',
            '获得您的明确同意或按您的指示；以及',
            '以无法合理识别个人身份的汇总或去标识化形式共享。',
          ],
        },
        {
          id: 'analytics',
          title: '分析统计',
          paragraphs: [
            '可选分析服务（包括 Google Analytics）默认关闭，仅在您点击“接受”或在 Cookie 详情中启用“分析”后加载，用于衡量汇总页面访问量而不会访问任何私人钱包信息。',
            '您可随时通过本站 Cookie 详情弹窗撤回同意，或安装 Google Analytics 停用浏览器插件。',
          ],
          links: [
            {
              label: 'Google Analytics Cookie 使用说明',
              url: 'https://developers.google.com/analytics/devguides/collection/analyticsjs/cookie-usage',
            },
            {
              label: 'Google Analytics 停用浏览器扩展程序',
              url: 'https://tools.google.com/dlpage/gaoptout?hl=zh-CN',
            },
          ],
        },
        {
          id: 'transfers',
          title: '跨境信息传输',
          paragraphs: [
            'Sphinx Foundation 与来自不同司法管辖区的开源贡献者及基础设施提供商协作。如需跨境处理数据，我们将采取适当的技术与合同保障措施保护您的隐私。',
          ],
        },
        {
          id: 'choices',
          title: '您的选择',
          includeCookieControls: true,
          subsections: [
            {
              title: 'Cookie 与同意偏好设置',
              body: '大多数浏览器支持在隐私设置中禁用或清除 Cookie。此外，Sphinx 默认禁止非必要跟踪：您可随时点击下方的“退出选择”、“接受”或“详情”立即更新偏好。',
            },
            {
              title: '通信偏好',
              body: '您可随时通过邮件退订说明或联系我们取消非必要通知。',
            },
          ],
        },
        {
          id: 'california',
          title: '加州隐私权 (CCPA)',
          paragraphs: [
            '根据《加州消费者隐私法案》(CCPA)，加州居民有权了解个人信息的收集类别、请求删除个人信息，且不会因行使隐私权而受到歧视。',
            'Sphinx Foundation 不出售个人信息。加州居民可发送请求至 hi@sphinxfnd.org。',
          ],
        },
        {
          id: 'europe',
          title: '欧洲地区个人补充披露 (EEA / UK / 瑞士)',
          subsections: [
            {
              title: '处理的法律依据',
              body: '对于欧洲经济区、英国和瑞士居民，我们仅在以下合法依据下处理数据：明确同意（如可选分析 Cookie）、履行您请求的事务、保障基础设施安全的合法利益或履行法定义务。',
            },
            {
              title: '数据保留与数据主体权利',
              body: '您有权请求访问、更正、导出、限制或删除个人数据，并可向当地数据保护监管机构投诉：',
            },
          ],
          links: [
            { label: '欧洲数据保护委员会 (EEA)', url: 'https://edpb.europa.eu/about-edpb/board/members_en' },
            { label: '英国信息专员办公室 (ICO)', url: 'https://ico.org.uk/global/contact-us/' },
            { label: '瑞士联邦数据保护专员 (FDPIC)', url: 'https://www.edoeb.admin.ch/edoeb/en/home/the-fdpic/contact.html' },
          ],
        },
        {
          id: 'contact',
          title: '联系我们',
          includeEmailLink: true,
          paragraphs: ['如对本隐私政策有任何疑问或需行使隐私权，请联系 Sphinx Foundation：'],
        },
      ],
    },
    cookies: {
      metaTitle: 'Cookie 政策 | Sphinx Foundation',
      metaDescription: '说明 Sphinx Foundation 如何在 sphinxfnd.org 上使用 Cookie 与本地存储，并提供即时退出与详情控制。',
      eyebrow: '法律与隐私',
      title: 'Cookie 政策',
      lastModified: '最后更新日期：2026年12月26日',
      intro:
        '本 Cookie 政策说明 Sphinx Foundation 如何在 sphinxfnd.org 使用 Cookie 与浏览器存储，以提供可靠浏览体验并尊重您的隐私偏好。',
      stateTitle: '您当前的 Cookie 状态',
      essentialActive: '必要组件：始终开启',
      analyticsLabel: '分析：',
      functionalLabel: '功能：',
      marketingLabel: '营销：',
      allowed: '已接受',
      disabled: '已退出',
      optOutBtn: '退出选择',
      acceptBtn: '接受',
      detailsBtn: '详情',
      categoriesTitle: 'Cookie 类别与存储详情',
      categoriesHeaders: {
        category: '类别',
        status: '默认状态',
        purpose: '用途',
        examples: '存储键 / 提供方',
        retention: '保留期限',
      },
      categories: [
        {
          name: '必要',
          statusKey: 'essential',
          purpose: '保存您的 Cookie 同意选择、深浅色主题和界面语言。',
          examples: 'sphinx_cookie_consent_v1, sphinx_theme, sphinx_lang',
          retention: '持久（本地浏览器）',
        },
        {
          name: '分析',
          statusKey: 'analytics',
          purpose: '仅在您点击接受后匿名统计页面访问和文档阅读情况。',
          examples: 'Google Analytics (_ga, _ga_*)',
          retention: '需先同意 / 最长 2 年',
        },
        {
          name: '功能',
          statusKey: 'functional',
          purpose: '记住可选浏览器 Go RPC 节点设置及文档筛选选项。',
          examples: '浏览器 RPC 节点偏好',
          retention: '会话 / 本地偏好',
        },
        {
          name: '营销',
          statusKey: 'marketing',
          purpose: '预留用于可选活动归因；核心协议文档当前未启用。',
          examples: '默认无活跃标签',
          retention: '默认关闭',
        },
      ],
      techTitle: '我们如何使用 Cookie 与跟踪技术',
      techItems: [
        {
          title: '浏览器 Cookie 与本地存储',
          body: '小型数据文件和 localStorage 帮助稳定保留基础站点偏好，无需向服务器传送不必要状态。',
        },
        {
          title: '先同意后加载机制',
          body: '未经您明确点击“接受”，第三方分析脚本（Google Analytics）绝不会注入页面。点击“退出选择”将立即禁用所有可选项。',
        },
      ],
      archTitle: 'Cookie 安全架构',
      archBody:
        '客户端存储仅记录非敏感界面偏好。若 Sphinx 后端签发会话或认证 Cookie，服务端均严格配置 Secure、HttpOnly 和 SameSite 属性。',
      choicesTitle: '在浏览器中管理 Cookie',
      choicesBody: '您也可在 Chrome、Firefox、Safari 或 Edge 设置中拦截或删除 Cookie。更多个人数据权利请参阅我们的',
      privacyLinkLabel: '隐私政策',
    },
  },
  es: {
    privacy: {
      metaTitle: 'Política de Privacidad | Sphinx Foundation',
      metaDescription:
        'Política de Privacidad completa sobre cómo Sphinx Foundation recopila, utiliza y protege la información en sphinxfnd.org.',
      eyebrow: 'Legal y Privacidad',
      title: 'Política de Privacidad',
      lastModified: 'Última actualización: 26 de diciembre de 2026',
      introParagraphs: [
        'Esta política de privacidad ("Política de Privacidad") explica cómo Sphinx Foundation ("Sphinx", "nosotros") recopila, usa y divulga información cuando visitas sphinxfnd.org y las interfaces web asociadas de Sphinx (el "Sitio Web"), contactas a nuestro equipo o participas en nuestros canales comunitarios.',
        'Podemos actualizar esta Política de Privacidad periódicamente revisando la fecha superior. Te recomendamos consultarla regularmente para conocer nuestras prácticas y tus opciones de privacidad.',
      ],
      contentsLabel: 'Contenido',
      sections: [
        {
          id: 'collection',
          title: 'Recopilación de Información',
          subsections: [
            {
              title: 'Información que Nos Proporcionas',
              body: 'Recopilamos la información que envías directamente al registrarte en portales para desarrolladores, escribirnos por correo o solicitar soporte técnico (nombre o alias, correo electrónico, detalles de proyecto o identificadores públicos SPIF).',
            },
            {
              title: 'Información de Dispositivo y Uso',
              body: 'Cuando habilitas la analítica opcional o los servidores procesan solicitudes HTTP estándar, pueden registrarse datos técnicos como navegador, sistema operativo, URL de referencia, páginas visitadas y marcas de tiempo.',
            },
            {
              title: 'Operaciones Criptográficas Locales',
              body: 'Las utilidades del lado cliente en Sphinx—como verificación de direcciones SPIF, tema e idioma—se ejecutan localmente en tu navegador. Nunca enviamos claves privadas ni archivos personales a servidores de Sphinx Foundation.',
            },
            {
              title: 'Cookies y Tecnologías Similares',
              body: 'Utilizamos almacenamiento del navegador y cookies sujetas a consentimiento para recordar tu idioma, tema y decisión de privacidad, y solo medir tráfico agregado si otorgas tu consentimiento.',
            },
          ],
        },
        {
          id: 'use',
          title: 'Uso de la Información',
          intro: 'Utilizamos la información recopilada para:',
          bullets: [
            'Proporcionar, mantener y mejorar el Sitio Web, la documentación y las herramientas para desarrolladores;',
            'Recordar preferencias locales de idioma, tema y configuración opcional de RPC;',
            'Enviar avisos técnicos, alertas de seguridad y respuestas de soporte;',
            'Analizar tendencias agregadas de uso únicamente tras consentimiento explícito;',
            'Detectar y prevenir incidentes de seguridad o actividades maliciosas; y',
            'Cumplir con obligaciones legales y operativas aplicables.',
          ],
        },
        {
          id: 'sharing',
          title: 'Compartición de Información',
          intro: 'Sphinx Foundation no vende tu información personal. Solo la compartimos cuando:',
          bullets: [
            'Trabajamos con proveedores de infraestructura, alojamiento y analítica autorizada sujetos a confidencialidad;',
            'Lo exige la ley aplicable o una autoridad competente;',
            'Sea necesario para proteger la seguridad y los derechos de Sphinx Foundation y sus usuarios;',
            'Contemos con tu consentimiento directo; o',
            'Se trate de datos agregados o anonimizados.',
          ],
        },
        {
          id: 'analytics',
          title: 'Analítica',
          paragraphs: [
            'Los servicios analíticos opcionales (Google Analytics) permanecen desactivados por defecto y solo se cargan tras hacer clic en Aceptar o activarlos en Detalles de Cookies.',
            'Puedes retirar tu consentimiento en cualquier momento o instalar el complemento de inhabilitación de Google Analytics.',
          ],
          links: [
            {
              label: 'Uso de Cookies de Google Analytics',
              url: 'https://developers.google.com/analytics/devguides/collection/analyticsjs/cookie-usage',
            },
            {
              label: 'Complemento de inhabilitación de Google Analytics',
              url: 'https://tools.google.com/dlpage/gaoptout?hl=es',
            },
          ],
        },
        {
          id: 'transfers',
          title: 'Transferencia Internacional de Información',
          paragraphs: [
            'Sphinx Foundation colabora con infraestructura distribuida globalmente y aplica garantías contractuales y técnicas adecuadas para proteger tus datos.',
          ],
        },
        {
          id: 'choices',
          title: 'Tus Opciones',
          includeCookieControls: true,
          subsections: [
            {
              title: 'Cookies y Preferencias',
              body: 'Puedes configurar tu navegador para bloquear cookies o usar los controles Opt-out / Aceptar / Detalles a continuación en cualquier momento.',
            },
          ],
        },
        {
          id: 'california',
          title: 'Derechos de Privacidad de California (CCPA)',
          paragraphs: [
            'Los residentes de California tienen derecho a conocer las categorías de datos recopilados, solicitar su eliminación y no sufrir discriminación. Sphinx Foundation no vende datos personales. Solicitudes: hi@sphinxfnd.org.',
          ],
        },
        {
          id: 'europe',
          title: 'Divulgaciones para Europa (EEE, Reino Unido y Suiza)',
          subsections: [
            {
              title: 'Base Legal y Derechos',
              body: 'Procesamos datos personales únicamente con consentimiento explícito, ejecución de solicitudes, interés legítimo de seguridad u obligación legal. Puedes solicitar acceso, rectificación o eliminación o acudir a tu autoridad de protección de datos:',
            },
          ],
          links: [
            { label: 'Comité Europeo de Protección de Datos (EDPB)', url: 'https://edpb.europa.eu/about-edpb/board/members_en' },
            { label: 'ICO (Reino Unido)', url: 'https://ico.org.uk/global/contact-us/' },
            { label: 'FDPIC (Suiza)', url: 'https://www.edoeb.admin.ch/edoeb/en/home/the-fdpic/contact.html' },
          ],
        },
        {
          id: 'contact',
          title: 'Contacto',
          includeEmailLink: true,
          paragraphs: ['Si tienes preguntas sobre esta Política de Privacidad, contáctanos en'],
        },
      ],
    },
    cookies: {
      metaTitle: 'Política de Cookies | Sphinx Foundation',
      metaDescription: 'Cómo utiliza Sphinx Foundation las cookies y el almacenamiento local en sphinxfnd.org.',
      eyebrow: 'Legal y Privacidad',
      title: 'Política de Cookies',
      lastModified: 'Última actualización: 26 de diciembre de 2026',
      intro:
        'Esta Política de Cookies explica cómo Sphinx Foundation utiliza cookies y almacenamiento del navegador en sphinxfnd.org respetando tus preferencias.',
      stateTitle: 'Tu Estado Actual de Cookies',
      essentialActive: 'Esenciales: Siempre activas',
      analyticsLabel: 'Analítica:',
      functionalLabel: 'Funcional:',
      marketingLabel: 'Marketing:',
      allowed: 'Aceptadas',
      disabled: 'Rechazadas',
      optOutBtn: 'Rechazar',
      acceptBtn: 'Aceptar',
      detailsBtn: 'Detalles',
      categoriesTitle: 'Categorías de Cookies y Almacenamiento',
      categoriesHeaders: {
        category: 'Categoría',
        status: 'Modo por defecto',
        purpose: 'Finalidad',
        examples: 'Claves / Proveedores',
        retention: 'Duración',
      },
      categories: [
        {
          name: 'Esenciales',
          statusKey: 'essential',
          purpose: 'Guarda tu consentimiento de cookies, tema claro/oscuro e idioma.',
          examples: 'sphinx_cookie_consent_v1, sphinx_theme, sphinx_lang',
          retention: 'Persistente (Local)',
        },
        {
          name: 'Analítica',
          statusKey: 'analytics',
          purpose: 'Mide tráfico agregado solo después de hacer clic en Aceptar.',
          examples: 'Google Analytics (_ga, _ga_*)',
          retention: 'Con consentimiento / Hasta 2 años',
        },
        {
          name: 'Funcional',
          statusKey: 'functional',
          purpose: 'Recuerda preferencias opcionales de endpoint Go RPC del Explorador.',
          examples: 'Preferencia RPC del Explorador',
          retention: 'Sesión / Preferencia Local',
        },
        {
          name: 'Marketing',
          statusKey: 'marketing',
          purpose: 'Reservada para atribución de campañas; sin uso en documentación principal.',
          examples: 'Ninguna activa por defecto',
          retention: 'Desactivada por defecto',
        },
      ],
      techTitle: 'Uso de Cookies y Tecnologías Similares',
      techItems: [
        {
          title: 'Cookies y Almacenamiento Local',
          body: 'Conservan las preferencias de interfaz localmente sin transmitir estado innecesario.',
        },
        {
          title: 'Carga Tras Consentimiento',
          body: 'Los scripts analíticos nunca se cargan antes de tu aceptación explícita.',
        },
      ],
      archTitle: 'Arquitectura de Seguridad de Cookies',
      archBody:
        'El almacenamiento en cliente solo guarda preferencias UI no sensibles. Toda cookie de sesión emitida por backend aplica atributos Secure, HttpOnly y SameSite.',
      choicesTitle: 'Gestión en tu Navegador',
      choicesBody: 'Puedes gestionar cookies desde tu navegador o revisar nuestra',
      privacyLinkLabel: 'Política de Privacidad',
    },
  },
  fr: {
    privacy: {
      metaTitle: 'Politique de Confidentialité | Sphinx Foundation',
      metaDescription:
        'Politique de Confidentialité complète décrivant la collecte, l’utilisation et la protection des données sur sphinxfnd.org.',
      eyebrow: 'Mentions Légales & Confidentialité',
      title: 'Politique de Confidentialité',
      lastModified: 'Dernière mise à jour : 26 décembre 2026',
      introParagraphs: [
        'La présente politique de confidentialité (« Politique de Confidentialité ») explique comment la Fondation Sphinx (« Sphinx », « nous ») collecte, utilise et protège vos informations lorsque vous consultez sphinxfnd.org et les interfaces web associées (« le Site ») ou contactez notre équipe.',
        'Nous pouvons mettre à jour cette politique périodiquement en modifiant la date ci-dessus. Nous vous invitons à la consulter régulièrement afin de rester informé de nos pratiques.',
      ],
      contentsLabel: 'Sommaire',
      sections: [
        {
          id: 'collection',
          title: 'Collecte des Informations',
          subsections: [
            {
              title: 'Informations Fournies Directement',
              body: 'Nous collectons les informations que vous transmettez volontairement via nos formulaires, candidatures ou échanges par courriel (nom ou pseudonyme, adresse e-mail, détails techniques ou identifiants publics SPIF).',
            },
            {
              title: 'Données Techniques et d’Usage',
              body: 'Lorsque l’analytique optionnelle est autorisée ou lors des requêtes HTTP standard, des données techniques (navigateur, système, URL référente, pages consultées et horodatages) peuvent être enregistrées.',
            },
            {
              title: 'Opérations Cryptographiques Locales',
              body: 'Les outils côté client sur Sphinx—validation SPIF, thème et langue—s’exécutent localement dans votre navigateur. Vos clés privées et fichiers personnels ne quittent jamais votre appareil.',
            },
            {
              title: 'Cookies et Technologies Similaires',
              body: 'Nous utilisons le stockage navigateur et des cookies soumis à consentement afin de préserver vos préférences et mesurer l’audience agrégée uniquement après votre accord.',
            },
          ],
        },
        {
          id: 'use',
          title: 'Utilisation des Informations',
          intro: 'Nous utilisons ces données pour :',
          bullets: [
            'Fournir, maintenir et améliorer le Site, la documentation et les outils développeurs ;',
            'Mémoriser vos préférences locales (langue, thème, paramètres RPC) ;',
            'Répondre aux demandes techniques, communautaires et de support ;',
            'Analyser les tendances d’usage agrégées uniquement après consentement ;',
            'Prévenir les incidents de sécurité ou activités malveillantes ; et',
            'Respecter nos obligations légales et opérationnelles.',
          ],
        },
        {
          id: 'sharing',
          title: 'Partage des Informations',
          intro: 'La Fondation Sphinx ne vend jamais vos données personnelles. Le partage est limité aux cas suivants :',
          bullets: [
            'Prestataires d’infrastructure, d’hébergement et d’analytique approuvée soumis à confidentialité ;',
            'Obligations légales ou demandes légitimes d’autorités publiques ;',
            'Protection de la sécurité et de l’intégrité de la Fondation Sphinx et de ses utilisateurs ;',
            'Avec votre consentement explicite ; ou',
            'Sous forme strictement agrégée ou anonymisée.',
          ],
        },
        {
          id: 'analytics',
          title: 'Mesure d’Audience (Analytique)',
          paragraphs: [
            'Les traceurs analytiques optionnels (Google Analytics) restent désactivés par défaut et ne se chargent qu’après acceptation explicite.',
            'Vous pouvez retirer votre consentement à tout moment via Détails des Cookies ou utiliser le module complémentaire de désactivation Google Analytics.',
          ],
          links: [
            {
              label: 'Documentation Cookies Google Analytics',
              url: 'https://developers.google.com/analytics/devguides/collection/analyticsjs/cookie-usage',
            },
            {
              label: 'Module de désactivation Google Analytics',
              url: 'https://tools.google.com/dlpage/gaoptout?hl=fr',
            },
          ],
        },
        {
          id: 'transfers',
          title: 'Transferts Internationaux',
          paragraphs: [
            'La Fondation Sphinx collabore avec des contributeurs et hébergeurs internationaux et applique des garanties techniques et contractuelles appropriées.',
          ],
        },
        {
          id: 'choices',
          title: 'Vos Choix',
          includeCookieControls: true,
          subsections: [
            {
              title: 'Cookies & Consentement',
              body: 'Vous pouvez bloquer les cookies depuis votre navigateur ou utiliser immédiatement les boutons Refuser / Accepter / Détails ci-dessous.',
            },
          ],
        },
        {
          id: 'california',
          title: 'Droits de Confidentialité en Californie (CCPA)',
          paragraphs: [
            'Les résidents californiens disposent d’un droit d’accès, de suppression et de non-discrimination. La Fondation Sphinx ne vend aucune donnée personnelle. Contact : hi@sphinxfnd.org.',
          ],
        },
        {
          id: 'europe',
          title: 'Dispositions Européennes (EEE, Royaume-Uni, Suisse)',
          subsections: [
            {
              title: 'Base Légale & Droits',
              body: 'Nous traitons les données sur la base du consentement explicite, de l’exécution d’une demande, de l’intérêt légitime de sécurité ou d’une obligation légale. Vous pouvez exercer vos droits ou contacter votre autorité locale :',
            },
          ],
          links: [
            { label: 'Comité Européen de la Protection des Données (CEPD)', url: 'https://edpb.europa.eu/about-edpb/board/members_en' },
            { label: 'ICO (Royaume-Uni)', url: 'https://ico.org.uk/global/contact-us/' },
            { label: 'PFPDT (Suisse)', url: 'https://www.edoeb.admin.ch/edoeb/en/home/the-fdpic/contact.html' },
          ],
        },
        {
          id: 'contact',
          title: 'Contact',
          includeEmailLink: true,
          paragraphs: ['Pour toute question concernant cette politique, contactez la Fondation Sphinx à l’adresse'],
        },
      ],
    },
    cookies: {
      metaTitle: 'Politique de Cookies | Sphinx Foundation',
      metaDescription: 'Utilisation des cookies et du stockage local sur sphinxfnd.org.',
      eyebrow: 'Mentions Légales & Confidentialité',
      title: 'Politique de Cookies',
      lastModified: 'Dernière mise à jour : 26 décembre 2026',
      intro:
        'Cette Politique de Cookies explique comment la Fondation Sphinx utilise les cookies et le stockage navigateur sur sphinxfnd.org dans le respect de vos choix.',
      stateTitle: 'État Actuel de Vos Cookies',
      essentialActive: 'Essentiels : Toujours actifs',
      analyticsLabel: 'Analytique :',
      functionalLabel: 'Fonctionnels :',
      marketingLabel: 'Marketing :',
      allowed: 'Acceptés',
      disabled: 'Refusés',
      optOutBtn: 'Refuser',
      acceptBtn: 'Accepter',
      detailsBtn: 'Détails',
      categoriesTitle: 'Catégories de Cookies & Stockage',
      categoriesHeaders: {
        category: 'Catégorie',
        status: 'Mode par défaut',
        purpose: 'Finalité',
        examples: 'Clés / Fournisseurs',
        retention: 'Durée',
      },
      categories: [
        {
          name: 'Essentiels',
          statusKey: 'essential',
          purpose: 'Enregistre votre choix de consentement, le thème et la langue active.',
          examples: 'sphinx_cookie_consent_v1, sphinx_theme, sphinx_lang',
          retention: 'Persistant (Local)',
        },
        {
          name: 'Analytique',
          statusKey: 'analytics',
          purpose: 'Mesure l’audience agrégée uniquement après votre acceptation.',
          examples: 'Google Analytics (_ga, _ga_*)',
          retention: 'Après accord / Jusqu’à 2 ans',
        },
        {
          name: 'Fonctionnel',
          statusKey: 'functional',
          purpose: 'Mémorise les paramètres optionnels de nœud Go RPC de l’Explorateur.',
          examples: 'Préférence RPC Explorateur',
          retention: 'Session / Préférence Locale',
        },
        {
          name: 'Marketing',
          statusKey: 'marketing',
          purpose: 'Réservée à l’attribution optionnelle ; inutilisée sur la documentation centrale.',
          examples: 'Aucun actif par défaut',
          retention: 'Refusé par défaut',
        },
      ],
      techTitle: 'Utilisation des Cookies & Traceurs',
      techItems: [
        {
          title: 'Cookies & Stockage Local',
          body: 'Maintiennent les préférences d’interface localement sans transfert réseau superflu.',
        },
        {
          title: 'Chargement Soumis à Consentement',
          body: 'Les scripts tiers ne sont jamais chargés avant votre accord explicite.',
        },
      ],
      archTitle: 'Architecture de Sécurité des Cookies',
      archBody:
        'Le stockage client ne conserve que des préférences non sensibles. Tout cookie de session émis côté serveur applique Secure, HttpOnly et SameSite.',
      choicesTitle: 'Gestion dans Votre Navigateur',
      choicesBody: 'Vous pouvez configurer votre navigateur à tout moment ou consulter notre',
      privacyLinkLabel: 'Politique de Confidentialité',
    },
  },
};

import type { LocalizedSections } from './blogArticlesIdZh';

export const BLOG_SECTIONS_ES: Record<string, LocalizedSections> = {
  'post-quantum-signature-architecture-sphincs-and-spxhash': [
    {
      heading: 'El horizonte de amenazas frente a los libros mayores clásicos',
      paragraphs: [
        'La mayoría de las cadenas de bloques en producción todavía dependen de firmas digitales de curva elíptica como ECDSA (secp256k1) o EdDSA (Ed25519). Aunque son compactas y rápidas en procesadores actuales, ambas se basan en el problema del logaritmo discreto sobre curvas elípticas. El algoritmo de Shor demuestra que una computadora cuántica tolerante a fallos lo suficientemente grande puede recuperar claves privadas directamente a partir de claves públicas expuestas, rompiendo retroactivamente la autoridad de firma sobre identidades duraderas y tesorerías inactivas.',
        'Incluso antes de que existan máquinas cuánticas tolerantes a fallos, una infraestructura diseñada para décadas de soberanía digital no puede postergar la migración criptográfica. Cualquier identificador destinado a vincular autoría, contratos y reservas durante veinte o treinta años debe asumir que las suposiciones clásicas de dificultad se verán desafiadas durante la vida útil de los registros que protege.',
      ],
    },
    {
      heading: 'Evaluación del panorama de firmas poscuánticas',
      paragraphs: [
        'Elegir un esquema de firma para un protocolo de capa uno no consiste simplemente en seleccionar la métrica más pequeña. Exige ponderar la madurez de los supuestos matemáticos, la seguridad operativa frente a errores de reutilización de estado, la latencia de firma y el costo de ancho de banda en un conjunto de validadores distribuido globalmente.',
        'El equipo central de ingeniería comparó cuatro familias principales antes de estandarizar la capa de protocolo en SPHINCS+:',
      ],
      codeBlock: `Familia de esquema   | Supuesto principal          | Requisito de estado| Perfil clave / firma
---------------------+-----------------------------+--------------------+-----------------------------------
ECDSA / EdDSA        | Logaritmo discreto elíptico | Sin estado         | Diminuto (~64 B), vulnerable cuánt.
XMSS / LMS           | Solo hash criptográfico     | Con estado (índice)| Compacto, riesgo fatal de reúso
ML-DSA / Falcon      | Dureza en retículos (lattice)| Sin estado        | Moderado (~2–5 KB), matemática nueva
SPHINCS+ (SLH-DSA)   | Solo hash criptográfico     | Sin estado         | Mayor (~8–50 KB), riesgo mínimo`,
    },
    {
      heading: 'Por qué las firmas sin estado superan a las firmas hash con estado',
      paragraphs: [
        'Los esquemas basados en hash con estado como XMSS y LMS logran firmas compactas firmando cada mensaje con un índice de hoja de un solo uso estrictamente incrementado. Ese modelo funciona bien dentro de módulos de seguridad de hardware (HSM) controlados, pero resulta implacable para usuarios cotidianos y nodos descentralizados. Restaurar una copia antigua de la cartera, clonar una máquina virtual o sincronizar claves entre dos portátiles puede reutilizar accidentalmente un índice y exponer de inmediato material secreto suficiente para falsificar firmas arbitrarias.',
        'SPHINCS+ elimina toda esa categoría de fallos catastróficos. Cada firma incorpora aleatoriedad fresca en un hiperárbol de instancias FORS (Few-Time Signature) y WOTS+ (Winternitz One-Time Signature) sin necesidad de persistir ni sincronizar un contador mutable en disco. Los usuarios pueden restaurar copias en frío con seguridad, firmar sin conexión en una bóveda aislada o recuperarse en otro dispositivo sin riesgo de comprometerse matemáticamente.',
      ],
    },
    {
      heading: 'Por qué los supuestos basados en hash sostienen la confianza a largo plazo',
      paragraphs: [
        'Los esquemas basados en retículos como ML-DSA (Dilithium) y Falcon son opciones poscuánticas sólidas y estandarizadas con firmas más pequeñas, y cumplen un papel valioso en el encapsulamiento híbrido de claves del ecosistema. Sin embargo, su seguridad se reduce a problemas de retículos estructurados sometidos a muchas menos décadas de criptoanálisis que las funciones hash simétricas.',
        'En cambio, SPHINCS+ descansa estrictamente en supuestos conservadores sobre funciones hash: resistencia a preimagen, segunda preimagen y colisiones. Si las funciones hash se rompieran a ese nivel, casi toda la infraestructura moderna de seguridad —incluidos árboles de Merkle, cabeceras de bloque, integridad TLS y sumas de verificación— también requeriría sustitución de emergencia. Elegir SPHINCS+ alinea la capa de firma de Sphinx Chain con el supuesto más ampliamente probado disponible.',
      ],
    },
    {
      heading: 'SpxHash híbrido: cobertura frente al riesgo de una primitiva única',
      paragraphs: [
        'Para reforzar aún más el margen de hash frente al criptoanálisis clásico y la aceleración cuadrática cuántica de Grover, Sphinx define SpxHash: una construcción híbrida que combina SHAKE256 (función de salida extensible basada en esponja de la familia Keccak/SHA-3) con SHA-512/256 (construcción Merkle–Damgård de la familia SHA-2).',
        'Dado que SHAKE256 y SHA-512/256 emplean permutaciones internas y linajes de diseño distintos, una falla estructural en una sola familia no colapsa el resumen. El hash resultante de 32 bytes alimenta de forma limpia el formato legible de dirección soberana SPIF.',
      ],
      codeBlock: `// Flujo conceptual de digest en la Capa Criptográfica de Sphinx
Clave Pública SPHINCS+
  -> Rama de resumen SHAKE256
  -> Rama de resumen SHA-512/256
  -> SpxHash(SHAKE256 || SHA-512/256) -> Digest 32 bytes -> Dirección SPIF`,
    },
    {
      heading: 'Diseñando para firmas de mayor tamaño',
      paragraphs: [
        'Ninguna decisión criptográfica es gratuita. SPHINCS+ intercambia tamaño de firma y ciclos de CPU por operación sin estado y seguridad conservadora basada únicamente en hash. Adaptar firmas de 8 KB a 50 KB en una cadena heredada pensada para ECDSA de 64 bytes genera graves cuellos de botella de propagación, mensajes gossip inflados y finalidad impredecible.',
        'Sphinx Chain contempla el tamaño de SPHINCS+ directamente en sus capas de red y consenso en Go. El entramado de mensajes, los búferes de propagación P2P, la validación del pool de transacciones y el dimensionamiento de bloques PBFT se arquitectan desde la Fase 0 considerando cargas poscuánticas. En paralelo, las sesiones de intercambio de claves de mensajería adoptan Kyber768 + X25519 híbrido para mantener ligera la confidencialidad mientras la autenticidad permanece basada en hash.',
      ],
    },
    {
      heading: 'Distinción de alcance: protocolo de cadena vs. autenticación del portal web',
      paragraphs: [
        'Una comunicación de ingeniería clara también implica señalar dónde se usa SPHINCS+ hoy y dónde no. SPHINCS+ y SpxHash pertenecen al protocolo Sphinx Chain, la identidad y la futura criptografía de escritorio de Wallet / Vault escrita en Go. Los portales web de inversores y administradores emplean controles estándar de seguridad web —Google Sign-In, contraseña de alta entropía protegida mediante HMAC-SHA-256 con pepper del servidor, TOTP y códigos de recuperación— en lugar de afirmar verificación SPHINCS+ en el navegador.',
        'Mantener explícitas ambas capas permite a los revisores de seguridad auditar cada componente frente a los mecanismos exactos que lo protegen, sin confundir hitos de protocolo con controles web activos.',
      ],
    },
  ],
  'spx-ico-plan-genesis-supply-and-vesting-architecture': [
    {
      heading: 'Estado actual: solo planificación, sin venta activa',
      paragraphs: [
        'Sphinx Protocol mantiene una estricta honestidad operativa sobre la distribución de tokens. No existe ninguna venta pública activa actualmente, los pagos de checkout están deshabilitados tanto en staging como en producción y ningún lote puede abrirse hasta que cada puerta de configuración —incluidos los fondos vendedores finales, cifras génesis reconciliadas, verificación real de carteras watch-only y pruebas de depósito en testnet— sea completada y aprobada.',
        'Esta nota documenta la arquitectura borrador de la distribución planificada de SPX para que investigadores, comunidad y posibles participantes puedan inspeccionar el diseño económico antes de que abra cualquier ventana.',
      ],
    },
    {
      heading: 'Arquitectura de suministro: límite fijo y emisión prolongada',
      paragraphs: [
        'SPX es la moneda de utilidad nativa de Sphinx Chain, con un suministro máximo estricto de To be announced y precisión base To be announced = 10^18 nSPX (nano SPX), mostrada en denominaciones nSPX, gSPX y SPX. En Mainnet Genesis se inicializan To be announced (To be announced del suministro máximo) en reservas documentadas de protocolo, fundación, colaboradores y comunidad.',
        'Los restantes To be announced (To be announced del máximo) se reservan para emisión post-génesis durante más de 10 años, distribuidos progresivamente a validadores y participantes del ecosistema con una reducción similar al halving cada dos años. No se contempla acuñación arbitraria fuera de la curva determinista.',
      ],
      codeBlock: `Suministro Máximo SPX:         To be announced (To be announced)
  Suministro Génesis:          To be announced ( To be announced)
  Fondo Minero Post-Génesis:   To be announced ( To be announced, ciclo 10+ años)
Precisión Base:                To be announced = 1,000,000,000,000,000,000 nSPX`,
    },
    {
      heading: 'Fondos de asignación génesis y puerta de reconciliación',
      paragraphs: [
        'La tabla documentada de asignación Génesis detalla las reservas centrales: SPHINX Foundation (To be announced), Development Fund (To be announced), Public ICO Pool (To be announced), Co-Founders (To be announced), Contributors (To be announced), Community Airdrops (To be announced), Campaigns (To be announced) y Lead Founder (To be announced).',
        'Antes de activar cualquier lote de venta, las fuentes exactas del fondo vendedor permanecen intencionadamente en blanco en el backend del portal. Esa salvaguarda impide que una asignación automática descuente de un fondo no confirmado antes de la reconciliación escrita de la Fundación.',
      ],
    },
    {
      heading: 'Estructura planificada de tres lotes pre-mainnet',
      paragraphs: [
        'En lugar de concentrar la distribución en un solo evento, la hoja de ruta divide la participación pre-mainnet en tres lotes escalonados alineados con el avance técnico, las auditorías y la madurez de la red. Las cifras siguientes reflejan parámetros borrador que solo se bloquean al abrir cada lote formalmente.',
      ],
      codeBlock: `Lote                  | Asignación Borr. | Precio Borr.| Calendario de Vesting
----------------------+------------------+-------------+-----------------------------------
Batch 1: Angel Round  | To be announced  | To be announced  | Cliff 6 meses + 18 meses lineal
Batch 2: Private Sale | To be announced  | To be announced  | Cliff 3 meses + 12 meses lineal
Batch 3: Public ICO   | To be announced  | To be announced  | Desbloqueo en TGE post-mainnet`,
    },
    {
      heading: 'Por qué los cliffs de vesting protegen la alineación de la red',
      paragraphs: [
        'La infraestructura duradera necesita participantes cuyos incentivos se alineen con la estabilidad de Mainnet y no con la especulación del primer día. Las asignaciones de fundadores y núcleo siguen un vesting de 4 años con cliff de 12 meses. Las rondas iniciales —Ángel y Privada— aplican cliffs de varios meses seguidos de liberación lineal gradual para acompañar la adopción real de validadores y del registro SPIF.',
        'Toda participación pre-mainnet representa un derecho contractual registrado en el libro mayor del portal. Las monedas SPX nativas se generan y entregan en cadena exclusivamente tras el lanzamiento de Mainnet Genesis en la Fase 5, y el Batch 3 de ICO pública obtiene liquidez en el TGE post-mainnet.',
      ],
    },
    {
      heading: 'Checkout sin custodia y salvaguardas de seguridad',
      paragraphs: [
        'Cuando se abra un lote, la arquitectura del portal derivará direcciones watch-only por pedido en lugar de almacenar claves privadas en servidores web. Cada orden reserva atómicamente un índice único, fija una cotización temporal, aplica protección antirrepetición de un crédito por salida de transacción, supervisa confirmaciones y activa una retención por reorganización ante cambios inesperados en cadena.',
        'Los activos o redes sin dirección de tesorería configurada y verificada por el propietario aparecen como no disponibles y rechazan cotizaciones y pedidos. Además, un interruptor de apagado de pagos persistido en D1 permite detener operaciones al instante sin esperar un despliegue de código.',
      ],
    },
    {
      heading: 'Utilidad central y límites legales claros',
      paragraphs: [
        'Dentro de Sphinx Chain, SPX funciona estrictamente como activo de utilidad de red: asegura el consenso PBFT + VDF mediante staking, liquida transacciones con firma poscuántica y ejecución SVM OP stack, ancla huellas SPIF y pruebas de autoría en cadena y permite participar en la gobernanza de código abierto.',
        'Poseer SPX no confiere capital social, propiedad corporativa, dividendos ni derechos de reparto de beneficios en la Fundación Sphinx. Los interesados deben confiar únicamente en publicaciones oficiales en sphinxfnd.org y revisar todas las divulgaciones y avisos de riesgo antes de participar.',
      ],
    },
  ],
  'spif-universal-sovereign-identity-address-specification': [
    {
      heading: 'Anatomía de un identificador SPIF',
      paragraphs: [
        'Cada identidad soberana en Sphinx Protocol comienza con el prefijo ASCII explícito SPIF seguido de dieciséis grupos separados por espacios de cuatro caracteres hexadecimales, representando un resumen de 32 bytes (256 bits) derivado de la clave pública SPHINCS+ del titular mediante SpxHash.',
        'Las cadenas hexadecimales tradicionales de 64 caracteres continuos son propensas a errores al dictarse, compararse en pantallas de hardware o pegarse entre aplicaciones. Agrupar el digest en bloques de 4 caracteres mejora drásticamente la lectura visual y reduce errores de transposición en carteras, bóvedas y exploradores.',
      ],
      codeBlock: `SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A
 ^    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 |    32 bytes (64 caracteres hex) en 16 bloques de 4 para verificación humana
 +--  Prefijo explícito de Identidad Soberana Universal`,
    },
    {
      heading: 'Vinculación de claves públicas mediante SpxHash',
      paragraphs: [
        'Como las claves públicas SPHINCS+ sin procesar son más grandes y están optimizadas para verificación criptográfica y no para lectura humana, SPIF comprime la clave de forma determinista con SpxHash (SHAKE256 y SHA-512/256). El prefijo explícito aporta separación de dominio inmediata para evitar confusiones visuales con direcciones EVM, hashes de transacción o sumas de archivos.',
        'En los flujos de verificación, el software valida el formato SPIF, recupera el compromiso de clave pública correspondiente, verifica la firma sobre el resumen canónico y muestra un estado claro de verificado o inválido.',
      ],
    },
    {
      heading: 'De saldos de monedas a autoría soberana',
      paragraphs: [
        'La mayoría de las blockchains tratan las direcciones solo como registros de saldos fungibles. Sphinx generaliza esa primitiva para que la misma identidad criptográfica pueda anclar artefactos digitales originales: fotografías, vídeos, PDFs de investigación, contratos legales, manifiestos de software y mensajes cifrados.',
        'En una época de medios sintéticos convincentes e intentos de suplantación, la procedencia criptográfica traslada la confianza desde la marca de una plataforma hacia la autoría verificable. El verificador comprueba directamente si el hash del archivo lleva una firma poscuántica válida ligada al SPIF del creador.',
      ],
    },
    {
      heading: 'Privacidad, rotación e higiene operativa',
      paragraphs: [
        'Una identidad soberana no debería obligar a exponer todas las relaciones personales o financieras bajo un solo identificador. Dado que generar un par de claves SPHINCS+ es totalmente local y sin permisos, usuarios y organizaciones pueden mantener identidades SPIF independientes para autoría pública, validación, tesorería y mensajería privada.',
        'Las herramientas de escritorio de la Fase 1 (SPIF Wallet, Sphinx Vault y USI Desktop) ayudan a etiquetar identidades, comprobar prefijos antes de firmar y archivar respaldos sin conexión sin filtrar material de claves a servidores de terceros.',
      ],
    },
  ],
  'pbft-finality-and-non-rsa-vdf-leader-randomness': [
    {
      heading: 'Finalidad determinista ante fallos bizantinos',
      paragraphs: [
        'Las cadenas Proof-of-Work probabilísticas dependen de acumular profundidad de bloque hasta que una reorganización resulte inviable económicamente. Para registros de identidad, anclaje legal y liquidación institucional, esperar finalidad heurística introduce ambigüedad operativa innecesaria.',
        'Sphinx implementa un motor de replicación de máquina de estados PBFT escrito en Go. Para tolerar hasta f validadores maliciosos o fuera de línea, el consenso opera con al menos 3f + 1 nodos. Cuando un bloque propuesto reúne un quórum de 2/3 en las fases Prepare y Commit, alcanza finalidad determinista: ninguna rama competidora puede reemplazarlo sin violar la intersección de quórums.',
      ],
      codeBlock: `Proponente elegido (Class-Group VDF + peso de stake)
  -> Pre-Prepare (difunde bloque candidato + prueba VDF)
  -> Prepare     (validadores verifican firmas SPHINCS+ y quórum >= 2f+1)
  -> Commit      (quórum de finalidad >= 2f+1 fija el estado canónico)
  -> Bloque confirmado (finalidad determinista sin bifurcaciones)`,
    },
    {
      heading: 'El problema de la previsibilidad del líder',
      paragraphs: [
        'PBFT garantiza seguridad incluso frente a un líder adversario, pero cronogramas predecibles abren la puerta a ataques DoS dirigidos, censura de transacciones y manipulación de selección. Si un atacante sabe con antelación qué validador propondrá el siguiente bloque crítico, puede concentrar el ataque en ese nodo.',
        'Para fortalecer la vitalidad de la red, la elección del líder requiere una fuente pública de aleatoriedad imposible de sesgar y rápida de verificar por cualquier nodo honesto.',
      ],
    },
    {
      heading: 'Por qué los VDF de grupo de clases no RSA evitan configuraciones de confianza',
      paragraphs: [
        'Las Funciones de Retardo Verificables (VDF) obligan a un cómputo secuencial no paralelizable en GPUs mientras producen una prueba compacta verificable al instante. Los primeros VDF basados en RSA dependen de un módulo compuesto N = p * q que exige ceremonias multiparte de confianza o supuestos clásicos de factorización.',
        'Sphinx evita ambos riesgos adoptando un VDF de grupo de clases no RSA sobre campos cuadráticos imaginarios. No requiere factores secretos ni ceremonia de confianza: los parámetros públicos derivan transparentemente de cualquier semilla verificable. Junto con la selección ponderada por stake, frena el grinding de último segundo manteniendo verificaciones ágiles.',
      ],
    },
    {
      heading: 'Dimensionamiento P2P y recuperación de vitalidad',
      paragraphs: [
        'Dado que los bloques de Sphinx transportan firmas SPHINCS+ más grandes, los tiempos de espera de cambio de vista y los presupuestos Prepare/Commit se calibran sobre tiempos reales de propagación. Si un líder falla o propone un bloque inválido, los validadores honestos coordinan un cambio de vista sin comprometer la seguridad.',
        'El código actual reside en la base abierta en Go completada en la Fase 0; las pruebas públicas incentivadas y auditorías independientes están previstas para las Fases 2 y 4.',
      ],
    },
  ],
  'hybrid-kyber768-x25519-key-encapsulation-for-messaging': [
    {
      heading: 'La realidad de recolectar ahora y descifrar después',
      paragraphs: [
        'A diferencia de las firmas digitales —que solo deben ser infalsificables al validarse—, la confidencialidad perdura mucho tiempo después del tránsito. Adversarios pasivos pueden almacenar hoy tráfico P2P cifrado, mensajes privados y sincronizaciones de bóveda hasta que avances cuánticos o criptoanalíticos permitan descifrarlos.',
        'Esa asimetría explica por qué el encapsulamiento poscuántico no puede esperar hasta que existan computadoras cuánticas públicas de gran escala.',
      ],
    },
    {
      heading: 'Defensa en profundidad mediante construcción híbrida',
      paragraphs: [
        'Migrar infraestructura global hacia nuevas familias matemáticas conlleva dos riesgos simétricos: esperar demasiado expone Diffie–Hellman clásico a ataques cuánticos, y descartar algoritmos clásicos prematuramente expone tráfico si surge una debilidad inesperada en implementaciones de retículos recientes.',
        'Sphinx resuelve ese equilibrio combinando X25519 (elíptico probado en batalla) con Kyber768 (KEM de retículos seleccionado por NIST) en un combinador híbrido. Ambos secretos compartidos y el hash de transcripción alimentan la derivación final: un atacante debe romper ambos algoritmos simultáneamente.',
      ],
      codeBlock: `// Flujo híbrido de derivación de clave KEM
ss_classical = X25519(ephemeral_priv, peer_x25519_pub)
ss_pq        = Kyber768.Decaps(peer_kyber_ciphertext, kyber_priv)
session_key  = HKDF-SHA256(
  ikm  = ss_classical || ss_pq,
  info = "SPHINX-HYBRID-KEM-V1" || transcript_hash
)`,
    },
    {
      heading: 'Equilibrio entre velocidad, ancho de banda y diversidad',
      paragraphs: [
        'Combinar cifrado híbrido Kyber768 + X25519 con firmas hash SPHINCS+ aporta auténtica diversidad matemática en toda la pila: confidencialidad por retículos y curvas elípticas, y autenticidad a largo plazo basada solo en funciones hash conservadoras.',
        'Además, Kyber768 añade únicamente ~2,3 KB de sobrecarga por sesión efímera, un costo despreciable sobre TCP moderno, haciendo práctica la confidencialidad poscuántica para validadores, túneles RPC y mensajería soberana.',
      ],
    },
    {
      heading: 'Higiene de implementación',
      paragraphs: [
        'Incluso primitivas sólidas fallan con una mala gestión de sesiones. Las claves efímeras rotan estrictamente por sesión para secreto hacia adelante, los búferes se separan por dominio con cadenas de contexto explícitas y las comparaciones de tiempo constante protegen la desencapsulación frente a ataques de temporización. Auditorías continuas y la revisión externa de la Fase 4 verifican bibliotecas y puntos de integración.',
      ],
    },
  ],
  'wallet-and-vault-desktop-security-architecture': [
    {
      heading: 'Separar la firma diaria del almacenamiento a largo plazo',
      paragraphs: [
        'No toda operación criptográfica implica el mismo riesgo. Consultar saldos, comprobar autoría SPIF y enviar transacciones en devnet requiere conectividad; custodiar reservas génesis, claves de retiro de validadores y raíces de identidad exige aislamiento estricto frente a navegadores, correo y tráfico cotidiano.',
        'En lugar de concentrarlo todo en una sola aplicación, el ecosistema de escritorio Sphinx divide la custodia en tres clientes dedicados para Windows (x64), macOS (Apple Silicon e Intel) y Linux (AppImage / tar.gz).',
      ],
      codeBlock: `Cliente       | Modo operativo       | Función principal
--------------+----------------------+--------------------------------------------
USI Desktop   | Conectado / Local    | Generación de identidad SPIF y RPC
SPIF Wallet   | Activo / Interactivo | Firmas tx SPHINCS+ y gestión nSPX/SPX
Sphinx Vault  | Offline / Aislado    | Claves en frío, copias y archivo cifrado`,
    },
    {
      heading: 'USI Desktop: base para la identidad soberana',
      paragraphs: [
        'USI Desktop respalda la base de la Fase 0 desarrollada junto al núcleo Go. Se enfoca en la generación local de claves SPIF, formato SpxHash y conectividad RPC para que desarrolladores y evaluadores comprendan cómo estructura Sphinx los compromisos de identidad.',
      ],
    },
    {
      heading: 'SPIF Wallet y Sphinx Vault: diseñados para flujos poscuánticos',
      paragraphs: [
        'SPIF Wallet (en desarrollo en Fase 1) reúne gestión diaria de nSPX/SPX, estimación de comisiones, verificación visual de bloques hex de 4 caracteres y firma SPHINCS+. La expansión de Fase 1 añade coordinación MultiSig para evitar puntos únicos de fallo.',
        'Sphinx Vault complementa la cartera como herramienta dedicada de almacenamiento en frío para equipos aislados (air-gapped). Permite generar claves raíz sin conexión, exportar respaldos cifrados y verificar cargas mediante QR o medios extraíbles.',
      ],
    },
    {
      heading: 'Lanzamientos firmados y disponibilidad honesta',
      paragraphs: [
        'La distribución de binarios conlleva riesgos reales de cadena de suministro. Hasta completar compilaciones reproducibles, certificados de firma del sistema operativo, auditorías independientes y manifiestos SHA-256, Sphinx no publica instaladores sin verificar ni enlaces ficticios.',
        'El centro de lanzamientos Wallet & Vault rastrea versiones objetivo para Windows, macOS y Linux. Cuando se publiquen binarios auditados, cada tarjeta ofrecerá enlaces HTTPS directos, tamaños, fechas y sumas SHA-256 copiables para verificar integridad antes de ejecutar.',
      ],
    },
  ],
};

export const BLOG_SECTIONS_FR: Record<string, LocalizedSections> = {
  'post-quantum-signature-architecture-sphincs-and-spxhash': [
    {
      heading: 'L’horizon des menaces face aux registres classiques',
      paragraphs: [
        'La majorité des blockchains en production reposent encore sur des signatures sur courbes elliptiques comme ECDSA (secp256k1) ou EdDSA (Ed25519). Bien que compactes et rapides sur nos processeurs actuels, elles dépendent toutes deux du problème du logarithme discret elliptique. L’algorithme de Shor prouve qu’un ordinateur quantique tolérant aux fautes suffisamment grand peut retrouver les clés privées depuis les clés publiques exposées, compromettant rétroactivement les identités durables et trésoreries dormantes.',
        'Même avant l’arrivée de telles machines, une infrastructure conçue pour plusieurs décennies de souveraineté numérique ne peut reporter sa migration cryptographique. Tout identifiant destiné à lier paternité, contrats et réserves sur vingt ou trente ans doit supposer que les hypothèses classiques seront contestées au cours de la durée de vie des données protégées.',
      ],
    },
    {
      heading: 'Évaluer le paysage des signatures post-quantiques',
      paragraphs: [
        'Choisir un schéma de signature pour un protocole de couche 1 ne revient pas à retenir le plus petit benchmark. Il faut peser la maturité mathématique, la sécurité opérationnelle contre la réutilisation d’état, la latence de signature et la bande passante sur un ensemble mondial de validateurs.',
        'L’équipe d’ingénierie a comparé quatre grandes familles avant de standardiser le protocole sur SPHINCS+ :',
      ],
      codeBlock: `Famille de schéma    | Hypothèse centrale          | État requis       | Profil clé / signature
---------------------+-----------------------------+-------------------+-------------------------------------
ECDSA / EdDSA        | Logarithme discret ellipt.  | Sans état         | Très petit (~64 o), cassé quantique
XMSS / LMS           | Hash cryptographique seul   | Avec état (index!)| Compact, risque fatal de réemploi
ML-DSA / Falcon      | Réseaux euclidiens (lattice)| Sans état         | Modéré (~2–5 Ko), mathématique neuve
SPHINCS+ (SLH-DSA)   | Hash cryptographique seul   | Sans état         | Plus grand (~8–50 Ko), risque minime`,
    },
    {
      heading: 'Pourquoi le sans-état l’emporte sur les signatures à état',
      paragraphs: [
        'Les schémas basés sur le hash avec état tels que XMSS et LMS obtiennent des signatures compactes grâce à un index de feuille strictement incrémenté. Ce modèle convient aux HSM contrôlés, mais reste redoutable pour un usage quotidien décentralisé : restaurer une vieille sauvegarde, cloner une VM ou synchroniser deux machines peut réutiliser un index et révéler assez de secret pour forger des signatures.',
        'SPHINCS+ supprime entièrement ce risque catastrophique. Chaque signature puise un nouvel aléa dans un hyper-arbre d’instances FORS et WOTS+ sans aucun compteur mutable à synchroniser sur disque. Il est possible de restaurer une sauvegarde froide, signer hors ligne ou changer de matériel sans risque d’auto-compromission mathématique.',
      ],
    },
    {
      heading: 'Pourquoi le hash ancre la confiance à long terme',
      paragraphs: [
        'Les schémas à réseaux euclidiens comme ML-DSA (Dilithium) et Falcon sont de solides standards post-quantiques aux signatures plus compactes, très utiles pour l’encapsulation de clés hybride. Toutefois, leurs problèmes structurés bénéficient de moins de décennies de cryptanalyse que les fonctions de hachage symétriques.',
        'À l’inverse, SPHINCS+ repose uniquement sur des hypothèses conservatrices : résistance à la préimage, à la seconde préimage et aux collisions. Si les fonctions de hash cédaient à ce niveau, presque toute la sécurité moderne — arbres de Merkle, en-têtes de blocs, TLS et sommes de contrôle — devrait être remplacée d’urgence.',
      ],
    },
    {
      heading: 'SpxHash hybride : se prémunir du risque d’une primitive unique',
      paragraphs: [
        'Pour renforcer encore les marges face à la cryptanalyse classique et à l’accélération quadratique de Grover, Sphinx définit SpxHash : une construction hybride combinant SHAKE256 (famille éponge Keccak/SHA-3) et SHA-512/256 (construction Merkle–Damgård SHA-2).',
        'Leurs permutations internes et lignées étant distinctes, une faille structurelle dans une seule famille ne compromet pas le condensat. L’empreinte de 32 octets obtenue alimente directement le format lisible d’adresse souveraine SPIF.',
      ],
      codeBlock: `// Flux conceptuel dans la couche cryptographique Sphinx
Clé publique SPHINCS+
  -> Branche SHAKE256
  -> Branche SHA-512/256
  -> SpxHash(SHAKE256 || SHA-512/256) -> Condensat 32 octets -> Adresse SPIF`,
    },
    {
      heading: 'Concevoir autour d’empreintes de signature plus volumineuses',
      paragraphs: [
        'Aucun choix cryptographique n’est gratuit. SPHINCS+ échange taille de signature et cycles CPU contre l’absence d’état et une sécurité conservatrice. Greffer des signatures de 8 à 50 Ko sur une chaîne pensée pour ECDSA (64 octets) créerait des goulots d’étranglement majeurs et une finalité imprévisible.',
        'Sphinx Chain intègre la taille SPHINCS+ directement dans ses couches réseau et consensus en Go dès la Phase 0. En parallèle, la messagerie adopte l’échange hybride Kyber768 + X25519 pour conserver une confidentialité légère tandis que l’authenticité demeure purement basée sur le hash.',
      ],
    },
    {
      heading: 'Séparation des périmètres : protocole vs. portail web',
      paragraphs: [
        'Une communication rigoureuse précise où SPHINCS+ est employé aujourd’hui. SPHINCS+ et SpxHash relèvent du protocole Sphinx Chain, de l’identité et des futurs clients bureau Wallet / Vault en Go. Les portails web investisseur et administrateur utilisent des contrôles web éprouvés — Google Sign-In, phrase secrète protégée par HMAC-SHA-256 poivré côté serveur, TOTP et codes de récupération — sans prétendre à une vérification SPHINCS+ dans le navigateur.',
        'Cette séparation nette permet aux auditeurs de vérifier chaque composant selon les mécanismes exacts qui le sécurisent.',
      ],
    },
  ],
  'spx-ico-plan-genesis-supply-and-vesting-architecture': [
    {
      heading: 'Statut actuel : planification uniquement, aucune vente ouverte',
      paragraphs: [
        'Sphinx Protocol observe une transparence stricte sur la distribution des jetons. Aucune vente publique n’est active aujourd’hui, les paiements sont désactivés en staging comme en production, et aucun lot ne peut ouvrir tant que chaque jalon requis — affectation finale des pools vendeurs, réconciliation des chiffres genèse, vérification des adresses watch-only et preuves de dépôt testnet — n’est pas validé.',
        'Cette note détaille l’architecture provisoire de la distribution SPX afin que chercheurs et communauté puissent en inspecter la logique économique avant toute ouverture.',
      ],
    },
    {
      heading: 'Architecture d’offre : plafond fixe et émission longue',
      paragraphs: [
        'SPX est la cryptomonnaie utilitaire native de Sphinx Chain, plafonnée à To be announced avec une précision de To be announced = 10^18 nSPX (nano SPX), affichée en nSPX, gSPX et SPX. Au Mainnet Genesis, To be announced (To be announced) sont initialisés entre réserves protocole, fondation, contributeurs et communauté.',
        'Les To be announced restants (To be announced) sont réservés à l’émission post-genèse sur plus de 10 ans, avec une réduction progressive de type halving tous les deux ans. Aucune émission arbitraire hors courbe déterministe n’est prévue.',
      ],
      codeBlock: `Offre Maximale SPX:            To be announced (To be announced)
  Offre Genèse:                To be announced ( To be announced)
  Réserve Minage Post-Genèse:  To be announced ( To be announced, sur 10+ ans)
Précision de base:             To be announced = 1,000,000,000,000,000,000 nSPX`,
    },
    {
      heading: 'Pools d’allocation genèse et contrôle de réconciliation',
      paragraphs: [
        'Le tableau documenté répartit les réserves : SPHINX Foundation (To be announced), Development Fund (To be announced), Public ICO Pool (To be announced), Co-Founders (To be announced), Contributors (To be announced), Community Airdrops (To be announced), Campaigns (To be announced) et Lead Founder (To be announced).',
        'Avant activation d’un lot, les pools sources exacts restent volontairement vierges côté serveur afin d’empêcher toute allocation automatique avant réconciliation écrite par la Fondation.',
      ],
    },
    {
      heading: 'Structure prévue en trois lots pré-mainnet',
      paragraphs: [
        'Plutôt que de concentrer la distribution en une fois, la feuille de route prévoit trois lots alignés sur l’avancement technique, les audits et la maturité du réseau. Les paramètres ci-dessous demeurent provisoires jusqu’à ouverture officielle.',
      ],
      codeBlock: `Lot                   | Allocation prov. | Prix prov.  | Calendrier de Vesting
----------------------+------------------+-------------+-----------------------------------
Batch 1: Angel Round  | To be announced  | To be announced  | Falaise 6 mois + 18 mois linéaire
Batch 2: Private Sale | To be announced  | To be announced  | Falaise 3 mois + 12 mois linéaire
Batch 3: Public ICO   | To be announced  | To be announced  | Débloqué au TGE post-mainnet`,
    },
    {
      heading: 'Pourquoi les falaises de vesting protègent l’alignement',
      paragraphs: [
        'Une infrastructure pérenne requiert des intérêts alignés sur la stabilité du Mainnet plutôt que sur la spéculation immédiate. Les parts fondateurs et cœur suivent un vesting de 4 ans avec falaise de 12 mois. Les tours initiaux Angel et Privé appliquent des falaises plurimensuelles puis une libération linéaire.',
        'Toute participation pré-mainnet constitue une créance contractuelle enregistrée dans le portail. Les SPX natifs sont émis et livrés on-chain uniquement après le Mainnet Genesis (Phase 5), le Batch 3 devenant liquide au TGE post-mainnet.',
      ],
    },
    {
      heading: 'Paiement non dépositaire et garde-fous de sécurité',
      paragraphs: [
        'À l’ouverture éventuelle d’un lot, le portail dérivera une adresse watch-only unique par commande sans stocker de clés privées sur le serveur web. Chaque ordre réserve atomiquement son index, verrouille un devis limité dans le temps, applique une protection anti-rejeu par sortie de transaction, suit les confirmations et suspend en cas de réorganisation imprévue.',
        'Les actifs sans adresse de trésorerie vérifiée apparaissent indisponibles. Un coupe-circuit persistant dans D1 permet également d’interrompre instantanément devis et vérifications sans redéploiement.',
      ],
    },
    {
      heading: 'Utilité centrale et limites juridiques',
      paragraphs: [
        'SPX agit strictement comme actif utilitaire : staking des validateurs PBFT + VDF, frais de transactions post-quantiques et d’exécution SVM OP stack, ancrage d’identités SPIF et participation à la gouvernance ouverte.',
        'Détenir du SPX ne confère aucune action, propriété, dividende ou part de bénéfice dans la Fondation Sphinx. Référez-vous exclusivement aux publications officielles sur sphinxfnd.org.',
      ],
    },
  ],
  'spif-universal-sovereign-identity-address-specification': [
    {
      heading: 'Anatomie d’un identifiant SPIF',
      paragraphs: [
        'Chaque identité souveraine Sphinx débute par le préfixe ASCII explicite SPIF suivi de seize groupes de quatre caractères hexadécimaux séparés par des espaces — représentant un condensat de 32 octets (256 bits) dérivé de la clé publique SPHINCS+ via SpxHash.',
        'Les chaînes hexadécimales continues de 64 caractères favorisent les erreurs lors de la lecture ou du copier-coller. Le découpage par blocs de 4 améliore nettement la vérification visuelle sur portefeuilles, coffres froids et explorateurs.',
      ],
      codeBlock: `SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A
 ^    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 |    32 octets (64 caractères hex), en 16 blocs de 4 pour contrôle humain
 +--  Préfixe explicite d’Identité Souveraine Universelle`,
    },
    {
      heading: 'Liaison des clés publiques via SpxHash',
      paragraphs: [
        'Les clés publiques brutes SPHINCS+ étant volumineuses, SPIF les compresse de manière déterministe avec SpxHash (SHAKE256 et SHA-512/256). Le préfixe explicite assure une séparation de domaine immédiate pour éviter toute confusion avec une adresse EVM ou un hash de transaction.',
        'Lors d’une vérification, le logiciel valide le format, récupère l’engagement de clé publique, contrôle la signature sur le digest canonique et affiche un verdict clair.',
      ],
    },
    {
      heading: 'Des soldes de jetons à la paternité souveraine',
      paragraphs: [
        'La plupart des blockchains réduisent les adresses à des soldes fongibles. Sphinx généralise cette primitive pour ancrer aussi des œuvres et fichiers bruts : photos, vidéos, PDF scientifiques, contrats juridiques, manifestes logiciels et messages chiffrés.',
        'À l’ère des médias synthétiques, la provenance cryptographique déplace la confiance vers la paternité vérifiable : on contrôle directement la signature post-quantique liée au SPIF de l’auteur.',
      ],
    },
    {
      heading: 'Confidentialité, rotation et hygiène opérationnelle',
      paragraphs: [
        'La création d’une nouvelle paire SPHINCS+ étant locale et libre, chacun peut séparer ses identités SPIF entre publications publiques, validation, trésorerie et messagerie privée.',
        'Les outils bureau de la Phase 1 (SPIF Wallet, Sphinx Vault, USI Desktop) permettent d’étiqueter les identités, contrôler les préfixes avant signature et archiver les sauvegardes hors ligne sans fuite vers des serveurs tiers.',
      ],
    },
  ],
  'pbft-finality-and-non-rsa-vdf-leader-randomness': [
    {
      heading: 'Finalité déterministe sous fautes byzantines',
      paragraphs: [
        'Les chaînes Proof-of-Work probabilistes attendent l’empilement des blocs pour rendre la réorganisation improbable. Pour les registres d’identité et preuves juridiques, cette attente heuristique crée une ambiguïté inutile.',
        'Sphinx implémente un moteur PBFT en Go. Pour tolérer f validateurs fautifs ou hors ligne, le réseau fonctionne avec au moins 3f + 1 nœuds. Dès qu’un bloc réunit un quorum de 2/3 aux phases Prepare et Commit, sa finalité est déterministe et irréversible.',
      ],
      codeBlock: `Proposeur choisi (Class-Group VDF + poids de stake)
  -> Pre-Prepare (diffusion bloc candidat + preuve VDF)
  -> Prepare     (vérification SPHINCS+ et quorum >= 2f+1)
  -> Commit      (quorum de finalité >= 2f+1 verrouille l’état)
  -> Bloc validé (finalité déterministe sans fork)`,
    },
    {
      heading: 'Le problème de la prévisibilité du leader',
      paragraphs: [
        'Même si PBFT garantit la sûreté face à un leader malveillant, un calendrier prévisible expose le prochain proposeur aux attaques DoS ciblées, à la censure et au stake-grinding.',
        'La vivacité exige donc un aléa public infalsifiable et rapidement vérifiable par tous les nœuds honnêtes.',
      ],
    },
    {
      heading: 'Pourquoi les VDF de groupe de classes non-RSA évitent toute cérémonie de confiance',
      paragraphs: [
        'Les fonctions de délai vérifiables (VDF) imposent un calcul séquentiel non parallélisable tout en générant une preuve compacte rapide à vérifier. Les constructions RSA exigent un module N = p * q nécessitant une cérémonie de confiance multiparte.',
        'Sphinx évite ce risque avec un VDF sur groupe de classes quadratique imaginaire : aucun facteur secret ni cérémonie requise, les paramètres dérivent de façon transparente d’une graine publique vérifiable.',
      ],
    },
    {
      heading: 'Dimensionnement P2P et reprise de vivacité',
      paragraphs: [
        'Les signatures SPHINCS+ étant plus volumineuses, les délais de changement de vue et budgets Prepare/Commit sont calibrés sur les temps réels de propagation. Si un leader échoue, les validateurs honnêtes déclenchent un changement de vue coordonné sans compromettre la sûreté.',
        'Le code actuel appartient au cœur Go open-source finalisé en Phase 0 ; tests incités et audits indépendants suivront aux Phases 2 et 4.',
      ],
    },
  ],
  'hybrid-kyber768-x25519-key-encapsulation-for-messaging': [
    {
      heading: 'La réalité « collecter maintenant, déchiffrer plus tard »',
      paragraphs: [
        'Contrairement aux signatures, la confidentialité doit résister longtemps après la transmission. Des adversaires passifs peuvent enregistrer aujourd’hui les échanges chiffrés pour les déchiffrer lorsque l’informatique quantique progressera.',
        'C’est pourquoi la mise à niveau de l’échange de clés ne peut attendre l’avènement public d’ordinateurs quantiques géants.',
      ],
    },
    {
      heading: 'Défense en profondeur par construction hybride',
      paragraphs: [
        'Attendre expose Diffie–Hellman au risque quantique ; abandonner trop tôt les algorithmes classiques expose à une éventuelle faille dans une implémentation récente de réseaux euclidiens.',
        'Sphinx associe X25519 et Kyber768 (sélectionné par le NIST) au sein d’un combineur hybride. Les deux secrets partagés et le contexte de session entrent dans la dérivation : un attaquant doit casser les deux simultanément.',
      ],
      codeBlock: `// Pipeline hybride de dérivation de clé KEM
ss_classical = X25519(ephemeral_priv, peer_x25519_pub)
ss_pq        = Kyber768.Decaps(peer_kyber_ciphertext, kyber_priv)
session_key  = HKDF-SHA256(
  ikm  = ss_classical || ss_pq,
  info = "SPHINX-HYBRID-KEM-V1" || transcript_hash
)`,
    },
    {
      heading: 'Équilibre vitesse, bande passante et diversité',
      paragraphs: [
        'Associer le chiffrement hybride Kyber768 + X25519 aux signatures SPHINCS+ crée une véritable diversité mathématique : confidentialité par réseaux et courbes elliptiques, authenticité durable par hash conservateur.',
        'Kyber768 n’ajoute qu’environ 2,3 Ko par poignée de main éphémère, ce qui reste négligeable sur TCP moderne.',
      ],
    },
    {
      heading: 'Hygiène d’implémentation',
      paragraphs: [
        'Les clés éphémères tournent à chaque session (confidentialité persistante), les domaines sont séparés explicitement et les comparaisons à temps constant protègent contre les attaques temporelles. Audits réguliers et revue Phase 4 complètent le dispositif.',
      ],
    },
  ],
  'wallet-and-vault-desktop-security-architecture': [
    {
      heading: 'Séparer la signature quotidienne du stockage froid',
      paragraphs: [
        'Consulter des soldes et signer sur devnet demande de la connectivité ; garder des réserves genèse et clés racines exige une isolation stricte loin des navigateurs et courriels.',
        'L’écosystème bureau Sphinx sépare donc la garde en trois clients dédiés pour Windows (x64), macOS (Apple Silicon & Intel) et Linux (AppImage / tar.gz).',
      ],
      codeBlock: `Client        | Mode opératoire      | Rôle principal
--------------+----------------------+--------------------------------------------
USI Desktop   | Connecté / Local     | Génération d’identité SPIF & RPC
SPIF Wallet   | Actif / Interactif   | Signatures tx SPHINCS+ & soldes nSPX/SPX
Sphinx Vault  | Hors ligne / Isolé   | Clés à froid, sauvegardes & archive chiffrée`,
    },
    {
      heading: 'USI Desktop : socle de l’identité souveraine',
      paragraphs: [
        'USI Desktop soutient la fondation Phase 0 conçue avec le noyau Go : génération locale SPIF, formatage SpxHash et connexion RPC pour tester la structure des engagements d’identité.',
      ],
    },
    {
      heading: 'SPIF Wallet et Sphinx Vault : prêts pour le post-quantique',
      paragraphs: [
        'SPIF Wallet (Phase 1 en cours) réunit gestion nSPX/SPX, estimation de frais, contrôle visuel par blocs hex de 4 caractères et signature SPHINCS+, avec coordination MultiSig prévue.',
        'Sphinx Vault assure le stockage froid sur machine isolée (air-gapped) : génération de clés racines hors ligne, sauvegardes chiffrées et vérification par QR ou support amovible.',
      ],
    },
    {
      heading: 'Versions signées et transparence pré-lancement',
      paragraphs: [
        'Tant que les builds reproductibles, certificats de signature OS, audits indépendants et manifestes SHA-256 ne sont pas achevés, aucun installeur non vérifié n’est publié.',
        'Le portail Wallet & Vault suit les versions cibles Windows, macOS et Linux. Dès publication auditée, chaque fiche affichera le lien HTTPS direct, la taille, la date et le hash SHA-256 copiable.',
      ],
    },
  ],
};
